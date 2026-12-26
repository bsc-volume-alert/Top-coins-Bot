// Read-only Flap graduation audit. No signing, writes or purchase authorisation.
// From bnb/: node grad.mjs <number of recent graduations> <stake in wei>
// Imports are inert. Run separately from the feed. The simulation uses a fresh
// address and sim.mjs's "latest" state, so it is diagnostic evidence only.
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { A, T, DATA, CHAIN_ID } from "./config.mjs";
import { rpc, hex } from "./rpc.mjs";
import { sellCheck } from "./sim.mjs";

const zero = "0x" + "0".repeat(40);
const address = x => typeof x === "string" && /^0x[0-9a-f]{40}$/i.test(x)
  ? x.toLowerCase() : null;
const hash = x => typeof x === "string" && /^0x[0-9a-f]{64}$/i.test(x)
  && BigInt(x) !== 0n;
const pad = x => x.slice(2).padStart(64, "0");
const readRpc = (method, params) => rpc(method, params, { pub: false });
const blocked = (reason, evidence = {}) => ({ ...evidence, reason, canBuy: false });

function abiAddress(value) {
  if (typeof value !== "string" || !/^0x0{24}[0-9a-f]{40}$/i.test(value))
    throw new Error("invalid address response");
  return "0x" + value.slice(-40).toLowerCase();
}

async function header(read, tag) {
  const b = await read("eth_getBlockByNumber", [tag, false]);
  if (!hash(b?.hash) || !/^0x[0-9a-f]+$/i.test(b.number) ||
      (tag !== "latest" && b.number !== tag)) throw new Error("invalid header");
  return b;
}

// Re-read the canonical Portal log. SQLite has the height but no migration
// block hash or tx hash. Never infer a migration from an existing pair alone.
async function migration(read, token, pool, height) {
  const b = await header(read, hex(height));
  const logs = await read("eth_getLogs", [{
    blockHash: b.hash, address: A.FLAP, topics: [[T.flapDex, T.flapCLPool]]
  }]);
  if (!Array.isArray(logs)) return null;
  let tx = null;
  for (const l of logs) {
    if (l.removed || address(l.address) !== A.FLAP || l.blockHash !== b.hash ||
        l.blockNumber !== b.number || !hash(l.transactionHash) ||
        !Array.isArray(l.topics) || l.topics.length !== 1 ||
        !/^0x[0-9a-f]{64,}$/i.test(l.data)) return null;
    if (abiAddress(l.data.slice(0, 66)) !== token) continue;
    if (tx || l.topics[0] !== T.flapDex || l.data.length !== 258 ||
        abiAddress("0x" + l.data.slice(66, 130)) !== pool) return null;
    tx = l.transactionHash;
  }
  return tx && { migrationHash: b.hash, migrationTx: tx };
}

// Input is a tokens row from state.mjs. No verified pre-graduation mapping
// exists yet for dexpref/migrator/version. Do not guess one from past frequency.
export async function checkGraduation(row, { wallet, stakeWei, read = readRpc,
  simulate = sellCheck } = {}) {
  const token = address(row?.token), pool = address(row?.pool);
  if (!token || token === zero || token === A.WBNB) return blocked("invalid token");
  if (row.cl_pool_id != null) return blocked("unsupported CL destination");
  if (row.graduated !== 1) return blocked("curve destination unproven");
  if (!pool || pool === zero || !Number.isSafeInteger(row.grad_n) || row.grad_n <= 0)
    return blocked("missing migration evidence");

  let evidence = { token, pool };
  try {
    if (BigInt(await read("eth_chainId", [])) !== BigInt(CHAIN_ID))
      return blocked("wrong chain");
    const event = await migration(read, token, pool, row.grad_n);
    if (!event) return blocked("missing or conflicting Portal event");
    const head = await header(read, "latest");
    if (BigInt(head.number) < BigInt(row.grad_n)) return blocked("provider behind");
    const at = { blockHash: head.hash, requireCanonical: true };
    const get = async (to, data) => abiAddress(await read("eth_call", [{ to, data }, at]));
    const pair = await get(A.V2_FACTORY, "0xe6a43905" + pad(token) + pad(A.WBNB));
    if (pair !== pool) return blocked("destination is not the factory WBNB pair");
    const [factory, t0, t1] = await Promise.all([
      get(pool, "0xc45a0155"), get(pool, "0x0dfe1681"), get(pool, "0xd21220a7")
    ]);
    if (factory !== A.V2_FACTORY) return blocked("wrong pair factory");
    const [first, second] = [token, A.WBNB].sort();
    if (t0 !== first || t1 !== second) return blocked("wrong pair assets or order");
    if ((await header(read, hex(row.grad_n))).hash !== event.migrationHash)
      return blocked("migration changed");
    evidence = { ...evidence, ...event, checkedHash: head.hash, tokenIs0: t0 === token,
      destinationVerified: true };
    if (!address(wallet) || address(wallet) === zero || typeof stakeWei !== "bigint" ||
        stakeWei <= 0n || stakeWei >= 2n ** 256n)
      return blocked("simulation inputs required", evidence);
    const s = await simulate({ route: "v2", wallet, token, stakeWei, expectedHash: head.hash, blockNumber: head.number });
    if ((await header(read, head.number)).hash !== head.hash)
      return blocked("snapshot changed");
    if (s?.ok !== true || s.route !== "v2" || s.sameBlock !== true || s.nextBlock !== true ||
        !/^[1-9][0-9]*$/.test(s.tokensOut) || !Number.isFinite(s.lossPct) ||
        s.lossPct >= 100 || s.lossPct < 0 || !Number.isSafeInteger(s.gasUnits) || s.gasUnits <= 0)
      return blocked("V2 simulation failed or inconclusive", evidence);
    return blocked("diagnostic only, live checks outstanding", {
      ...evidence, simulationPassed: true, lossPct: s.lossPct, gasUnits: s.gasUnits
    });
  } catch {
    // Provider errors may contain credentials.
    return blocked("RPC or simulation unavailable or malformed", evidence);
  }
}

async function main() {
  const limit = Number(process.argv[2]);
  if (!Number.isSafeInteger(limit) || limit < 1 || !/^[1-9][0-9]{0,77}$/.test(process.argv[3]))
    throw new Error("invalid arguments");
  const stakeWei = BigInt(process.argv[3]);
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true });
  let rows;
  try {
    rows = db.prepare("SELECT * FROM tokens WHERE graduated=1 ORDER BY grad_n DESC, token LIMIT ?").all(limit);
  } finally { db.close(); }
  const wallet = "0x" + randomBytes(20).toString("hex");
  const reasons = new Map();
  let verified = 0, passed = 0;
  for (const row of rows) {
    const result = await checkGraduation(row, { wallet, stakeWei });
    if (result.destinationVerified) verified++;
    if (result.simulationPassed) passed++;
    reasons.set(result.reason, (reasons.get(result.reason) || 0) + 1);
    console.log(JSON.stringify({ ticker: row.symbol, ...result }));
  }
  console.log(JSON.stringify({ scanned: rows.length, verified, passed,
    stakeWei: String(stakeWei), reasons: Object.fromEntries(reasons) }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {
    console.error("Check read-only database and arguments: node grad.mjs <limit> <stakeWei>");
    process.exitCode = 1;
  });
}

// Passive evidence for the live books. All inputs are already received feed data.
// A wallet's first observation here says nothing about its creation time on chain.
import { b58 } from "./jdlive.mjs";

export const HISTORY_RULE = Object.freeze({ establishedMinutes: 30, otherMints: 2, priorMinutes: 5 });
const MINUTE = 60_000;
const HISTORY = 6 * 60 * MINUTE;
const MAX_COHORT = 8;
const MAX_COBUYS = 12;
const MAX_BUYERS = 1024;
const SYSTEM_PROGRAM = Buffer.alloc(32);
const MAX_U64 = (1n << 64n) - 1n;

function amount(raw) {
  if (typeof raw === "string" && !/^[0-9]{1,20}$/.test(raw)) return null;
  if (typeof raw !== "bigint" && typeof raw !== "string" && !Number.isSafeInteger(raw)) return null;
  const value = BigInt(raw);
  return value < 0n || value > MAX_U64 ? null : value;
}

function held(rows, owner, mint) {
  if (!Array.isArray(rows)) return null;
  let total = 0n;
  const indices = new Set();
  for (const b of rows) {
    if (b.mint !== mint) continue;
    if (!b.owner) return null;
    if (b.owner !== owner) continue;
    if (b.ai != null) {
      if (indices.has(b.ai)) return null;
      indices.add(b.ai);
    }
    const value = amount(b.raw);
    // The normalizer defaults a missing raw amount to "0".
    if (value == null || (value === 0n && b.ui > 0)) return null;
    total += value;
  }
  return total;
}

// Changes in the signer's token accounts touched by this transaction only.
// Other accounts, transfers outside this feed and total mint holders are unobserved.
export function holderChange(n, s) {
  if (!n || !s?.owner || !s.mint || typeof s.buy !== "boolean") return null;
  if (n.signers && !n.signers.includes(s.owner)) return null;
  const before = held(n.preTok, s.owner, s.mint);
  const after = held(n.postTok, s.owner, s.mint);
  if (before == null || after == null || before === after || (after > before) !== s.buy) return null;
  return before === 0n ? 1 : after === 0n ? -1 : 0;
}

// Size-bounded insertion order with no full-history scans in the receiver.
function remember(map, key, value, limit) {
  map.delete(key);
  map.set(key, value);
  if (map.size > limit) {
    // Repeatedly opening an iterator on a large churning Map scans its deleted
    // prefix each time. Amortize that cost over a small batch of evictions.
    const oldest = map.keys();
    const count = Math.max(1, Math.floor(limit / 128));
    for (let i = 0; i < count; i++) map.delete(oldest.next().value);
  }
}

function active(at, now) {
  return at <= now && now - at < HISTORY;
}

export class WalletEvidence {
  constructor({ maxWallets = 50_000, maxBatches = 1024, maxFunding = 12_000 } = {}) {
    this.maxWallets = maxWallets;
    this.maxBatches = maxBatches;
    this.maxFunding = maxFunding;
    this.wallets = new Map();
    this.batches = new Map();
    this.sources = new Map();
    this.recipients = new Map();
  }

  // Call once per clean, deduplicated swap, before scoring the candidate.
  observe({ owner, mint, slot, buy, t, sol }) {
    if (!owner || !mint || !Number.isFinite(t) || !Number.isFinite(sol) || sol < 0.05) return;
    let p = this.wallets.get(owner);
    if (p && p.last > t) return;
    if (!p || !active(p.last, t)) p = { first: t, coins: [], events: [] };
    p.last = t;
    // Three distinct mints suffice to prove two earlier ones other than the candidate.
    if (p.coins.length < 3 && !p.coins.some(c => c.mint === mint)) p.coins.push({ mint, t });
    remember(this.wallets, owner, p, this.maxWallets);
    if (!buy || !Number.isSafeInteger(slot) || slot <= 0) return;

    const key = mint + ":" + slot;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { event: { mint, slot, t, crowded: false }, owners: [] };
      remember(this.batches, key, batch, this.maxBatches);
    }
    const { event, owners } = batch;
    if (event.crowded || owners.includes(owner)) return;
    if (owners.length >= MAX_COHORT) {
      event.crowded = true; // Also invalidates this event for the first eight buyers.
      return;
    }
    owners.push(owner);
    if (owners.length < 2) return;
    // Keep shared event references only for actual co-buys. Singletons cost no history.
    const save = profile => {
      if (!profile) return;
      profile.events.push(event);
      if (profile.events.length > MAX_COBUYS) profile.events.shift();
    };
    if (owners.length === 2) save(this.wallets.get(owners[0]));
    save(p);
  }

  // Explicit direct native transfers only. Sharing a source is weak evidence and
  // can reflect a service. Ignore sources seen with >8 payees and mixed sources.
  funding(source, owner, t, lamports) {
    if (!source || !owner || source === owner || !Number.isFinite(t)) return false;
    const value = amount(lamports);
    if (value == null || value < 50_000_000n) return false;
    let fund = this.sources.get(source);
    if (fund && t < fund.last) return false;
    if (!fund || !active(fund.last, t)) fund = { source, payees: new Set() };
    fund.last = t;
    remember(this.sources, source, fund, this.maxFunding);
    if (fund.payees) {
      fund.payees.add(owner);
      if (fund.payees.size > MAX_COHORT) fund.payees = null;
    }
    const prev = this.recipients.get(owner);
    if (prev && t < prev.t) return false;
    const mixed = prev && active(prev.t, t) && prev.fund !== fund;
    remember(this.recipients, owner, { fund: mixed ? null : fund, t }, this.maxFunding);
    return true;
  }

  // Yellowstone compiled instructions. An account reference or a net SOL delta
  // alone is insufficient. Non-signers must be funded from zero and retain
  // exactly the transfer. They matter only if subsequently seen signing buys.
  observeFunding(u, n, now) {
    const tx = u?.transaction?.transaction;
    const msg = tx?.transaction?.message, meta = tx?.meta;
    if (!n?.signers?.length || !msg?.instructions || !meta || meta.err) return 0;
    const keys = msg.accountKeys;
    const keyAt = i => keys[i] ?? meta.loadedWritableAddresses?.[i - keys.length]
      ?? meta.loadedReadonlyAddresses?.[i - keys.length - (meta.loadedWritableAddresses?.length ?? 0)];
    let count = 0;
    for (const ix of msg.instructions) {
      if (ix.data?.length !== 12 || ix.accounts?.length !== 2 || ix.data[0] !== 2) continue;
      const program = keyAt(ix.programIdIndex);
      if (program?.length !== 32 || !SYSTEM_PROGRAM.equals(program)) continue;
      const data = Buffer.from(ix.data);
      if (data.readUInt32LE() !== 2) continue;
      const lamports = data.readBigUInt64LE(4);
      const [src, dst] = ix.accounts;
      if (!n.signers[src] || src === dst || lamports < 50_000_000n) continue;
      if (msg.instructions.some(x => x.programIdIndex === dst)
        || n.preTok.some(b => b.ai === dst) || n.postTok.some(b => b.ai === dst)) continue;
      let owner = n.signers[dst];
      if (!owner) {
        const key = keyAt(dst);
        if (key?.length !== 32 || n.pre[dst] !== 0 || amount(n.post[dst]) !== lamports) continue;
        owner = b58(key);
      }
      if (this.funding(n.signers[src], owner, now, lamports)) count++;
    }
    return count;
  }

  // Groups are an upper estimate of independent demand. Only the same individual
  // address with both prior history and a retained entry can qualify a component.
  // A process restart or cache eviction discards evidence and must warm up again.
  assess(buys, now, mint, retained) {
    const buyers = buys.size;
    if (buyers > MAX_BUYERS || !Number.isFinite(now)
      || [...buys].some(([owner, sol]) => !owner || !Number.isFinite(sol) || sol <= 0)) {
      // Fail closed on oversized or incomplete bursts.
      return { buyers, groups: 0, establishedGroups: 0, establishedRetainedGroups: 0,
        largestShare: 1, established: 0,
        newlySeen: 0, unknown: buyers, linked: 0, fundingObserved: 0, fundingLinked: 0,
        coBuyLinked: 0, truncated: true };
    }
    const owners = [...buys.keys()], parent = owners.map((_, i) => i);
    const root = i => {
      while (parent[i] !== i) {
        parent[i] = parent[parent[i]];
        i = parent[i];
      }
      return i;
    };
    const join = (i, j, set) => {
      parent[root(i)] = root(j);
      set.add(i);
      set.add(j);
    };
    const established = new Set(), fundingLinked = new Set(), coBuyLinked = new Set();
    const bySource = new Map(), byEvent = new Map();
    let newlySeen = 0, fundingObserved = 0; const seenNew = new Set();
    for (const [i, owner] of owners.entries()) {
      const p = this.wallets.get(owner);
      if (p && active(p.last, now)) {
        const age = now - p.first;
        if (age < HISTORY_RULE.priorMinutes * MINUTE) { newlySeen++; seenNew.add(i); }
        else if (age >= HISTORY_RULE.establishedMinutes * MINUTE && p.coins.filter(c =>
          c.mint !== mint && now - c.t >= HISTORY_RULE.priorMinutes * MINUTE).length >= (mint ? HISTORY_RULE.otherMints : HISTORY_RULE.otherMints + 1)) {
          established.add(i);
        }

        // Only earlier, non-crowded events. Without an explicit mint, leave
        // the entire current five-minute experiment window out of the history.
        const prior = new Map();
        for (const ev of p.events) {
          if (ev.crowded || ev.mint === mint || !active(ev.t, now)
            || now - ev.t < (mint ? 2000 : 5 * MINUTE)) continue;
          let others = byEvent.get(ev);
          if (!others) byEvent.set(ev, others = []);
          for (const j of others) {
            const earlier = prior.get(j);
            if (!earlier) prior.set(j, [ev]);
            else if (earlier.some(x => x.mint !== ev.mint && x.slot !== ev.slot)) join(i, j, coBuyLinked);
            else earlier.push(ev);
          }
          others.push(i);
        }
      }
      const funding = this.recipients.get(owner);
      const fund = funding?.fund;
      if (fund?.payees && active(funding.t, now) && this.sources.get(fund.source) === fund) {
        fundingObserved++;
        if (bySource.has(fund)) join(i, bySource.get(fund), fundingLinked);
        else bySource.set(fund, i);
      }
    }

    const totals = new Map(), strong = new Set(), holding = new Set();
    let gross = 0, largest = 0;
    for (const [i, owner] of owners.entries()) {
      const group = root(i), sol = buys.get(owner);
      const sum = (totals.get(group) || 0) + sol;
      totals.set(group, sum);
      gross += sol;
      largest = Math.max(largest, sum);
      if (established.has(i)) {
        strong.add(group);
        if (retained?.has(owner)) holding.add(group);
      }
    }
    const out = { buyers, groups: totals.size, establishedGroups: strong.size, establishedRetainedGroups: holding.size,
      largestShare: gross > 0 ? Math.min(1, largest / gross) : 0, established: established.size,
      newlySeen, unknown: buyers - newlySeen - established.size,
      linked: new Set([...fundingLinked, ...coBuyLinked]).size, fundingObserved,
      fundingLinked: fundingLinked.size, coBuyLinked: coBuyLinked.size, truncated: false };
    // 16 Dec 18:00 OWNER (record-only): the same flags per wallet, so each buyer can be studied one by one. Hidden from JSON (not enumerable).
    Object.defineProperty(out, "members", { enumerable: false, value: owners.map((w, i) => ({ w, est: established.has(i) ? 1 : 0, ns: seenNew.has(i) ? 1 : 0,
      cob: coBuyLinked.has(i) ? 1 : 0, fund: fundingLinked.has(i) ? 1 : 0, g: root(i) })) });
    return out;
  }
}

// WALLET AGE (owner 17 Dec 2026 03:40, "fully live"): when each wallet first did anything on-chain — one Helius call (getTransactionsForAddress,
// oldest first, limit 1), asked in the background as soon as a first-time buyer of a coin we hold appears, rate-limited, cached (saved across restarts).
// get(w): a time in ms = known · null = lookup failed (unknown) · undefined = not asked / still waiting. Never blocks anything.
import { readFileSync, writeFileSync } from "node:fs";
export class WalletAge {
  constructor({ rpc, now = () => Date.now(), rps = 4, file = null, max = 300000 } = {}) { Object.assign(this, { rpc, now, gap: 1000 / rps, file, max, C: new Map(), Q: [], busy: false, n: { asked: 0, ok: 0, fail: 0 } });
    if (file) try { for (const [w, t] of Object.entries(JSON.parse(readFileSync(file, "utf8")))) this.C.set(w, t); } catch {} }
  get(w) { return this.C.get(w); }
  want(w) { if (!w || this.C.has(w) || this.Q.includes(w)) return; this.Q.push(w); if (this.Q.length > 2000) this.Q.shift(); this.pump(); }
  async pump() { if (this.busy) return; this.busy = true;
    while (this.Q.length) { const w = this.Q.shift(); if (this.C.has(w)) continue; this.n.asked++; let t = null;
      try { const r = await this.rpc("getTransactionsForAddress", [w, { transactionDetails: "signatures", limit: 1, sortOrder: "asc" }]); const b = r?.data?.[0]?.blockTime; if (Number.isSafeInteger(b) && b > 0) { t = b * 1000; this.n.ok++; } else this.n.fail++; } catch { this.n.fail++; }
      this.C.set(w, t); if (this.C.size > this.max) this.C.delete(this.C.keys().next().value); await new Promise((r) => setTimeout(r, this.gap)); }
    this.busy = false; }
  save() { if (!this.file) return; try { const o = {}; for (const [w, t] of this.C) if (t) o[w] = t; writeFileSync(this.file, JSON.stringify(o)); } catch {} }
  status() { return { cached: this.C.size, queue: this.Q.length, ...this.n }; }
}

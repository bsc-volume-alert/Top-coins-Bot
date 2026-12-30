// HOW OLD IS THIS TRADE? (written 12 Dec 2026 after the GPT-6.3 Astra review found the first version could learn a slow feed as "normal").
// Nothing here adapts. A trade's age is measured in BLOCKS against the chain head, and the head comes from TWO places: the feed's own block
// updates and an independent RPC asked once a second. head = the higher of (the feed's latest block) and (the RPC's latest block advanced at one
// block per 200 ms since it was read, by at most 3 s). age = (head − the trade's block) × 200 ms. If the RPC head has not advanced for 5 s there is no
// independent clock and the answer is "unknown" — the runner then blocks new buys. A feed that is uniformly behind therefore shows as late trades.
export class Fresh { constructor({ slotMs = 200, rpcMaxAgeMs = 5000, coastMs = 3000 } = {}) { Object.assign(this, { slotMs, rpcMaxAgeMs, coastMs, fs: 0, rs: 0, rat: 0, rseen: 0 }); }
  feedSlot(slot) { if (Number.isSafeInteger(slot) && slot > this.fs) this.fs = slot; }
  rpcHead(slot, at) { if (Number.isSafeInteger(slot) && slot > this.rs) { this.rseen = at; this.rs = slot; this.rat = at; } }
  head(now) { if (!this.rs || now - this.rseen > this.rpcMaxAgeMs) return null; return Math.max(this.fs, this.rs + Math.floor(Math.min(now - this.rat, this.coastMs) / this.slotMs)); }
  /** ms this trade is behind the chain head; null = no independent clock right now */
  age(txSlot, now) { const h = this.head(now); return h == null ? null : Math.max(0, h - txSlot) * this.slotMs; }
  /** ms the feed's own block updates are behind the independent head; null = unknown */
  feedBehind(now) { const h = this.head(now); return h == null || !this.fs ? null : Math.max(0, h - this.fs) * this.slotMs; } }

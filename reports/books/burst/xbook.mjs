// EXIT BOOKS — 18 Dec 2026 (owner + ChatGPT 20:59): three real-money SELLING strategies on the same 2.1 buying.
//   A  PROTECT CAPITAL  — 2.1 exits + one check at the 2-minute mark: price below 1.10× our entry → sell everything.
//   B  PROTECT PROFITS  — 2.1 exits, but the 35% trailing stop arms at 2× instead of 3×.
//   C  BIG RUNNERS      — 2.1 exits + the first time the price reaches 2× our entry, sell 25% of the coins once; 75% rides the 2.1 exits.
// Each real (book-signal, not hand) buy is given ONE exit book before its transaction is sent: balanced randomisation in shuffled blocks of
// three (every three buys contain one A, one B and one C, in random order), saved to disk before use so a restart never reshuffles. A buy that
// is never sent gives its book back (the next buy takes it), so refusals do not unbalance the books. Hand buys get no exit book (2.1 exits).
import { readFileSync, writeFileSync, renameSync } from "node:fs";
export const XBOOKS = Object.freeze(["A", "B", "C"]);
export const XB_NAMES = Object.freeze({ A: "A — PROTECT CAPITAL", B: "B — PROTECT PROFITS", C: "C — BIG RUNNERS" });
export const XB_CFG = Object.freeze({ aMin: 1.1, bTrailFrom: 2, cAt: 2, cFrac: 0.25 });
export class XBook {
  constructor(file, rnd = Math.random) { this.file = file; this.rnd = rnd; this.s = { block: [], back: [], n: 0 }; if (file) { try { const s = JSON.parse(readFileSync(file, "utf8")); if (Array.isArray(s.block) && Array.isArray(s.back)) this.s = s; } catch {} } }
  save() { if (!this.file) return true; try { writeFileSync(this.file + ".tmp", JSON.stringify(this.s)); renameSync(this.file + ".tmp", this.file); return true; } catch { return false; } }
  /** next exit book; throws if the choice cannot be saved (the buy is then not sent) */
  next() { const s = this.s, prev = JSON.stringify(s); let x;
    if (s.back.length) x = s.back.shift();
    else { if (!s.block.length) { const b = [...XBOOKS]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } s.block = b; } x = s.block.shift(); }
    s.n = (s.n || 0) + 1; if (!this.save()) { this.s = JSON.parse(prev); throw new Error("could not save the exit-book allocation"); } return x; }
  /** a buy that was never sent returns its book to the front of the queue */
  giveBack(x) { if (!XBOOKS.includes(x)) return; this.s.back.unshift(x); this.s.n = Math.max(0, (this.s.n || 1) - 1); this.save(); }
}

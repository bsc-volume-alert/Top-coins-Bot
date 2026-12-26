// JACK DUVAL PAPER BOOKS — the engine (fresh code, 10 Dec 2026, owner's go 17:43 UK; reports/books/JACKDUVAL.md).
// PAPER ONLY: nothing here holds a wallet, signs or sends anything. It listens to the chain (Helius enhanced socket), keeps each watched
// coin's bonding-curve state from the transactions it RECEIVES, and fills three paper books on that state at fixed delays after the moment
// the bot saw each event — so the page shows what a real bot on this server could have done, timing included.
//
// BOOK A  launch baseline     an eligible launcher creates a coin → buy 0.1 SOL landing 1.6 s after we saw the create (latest 2.4 s) — the tested
//                             slot +5 allowing ~0.4 s for the create to reach us; every trade records the real slot gap so this can be tuned;
//                             skip if the cluster is already seen; sell when the cluster is seen, or 16 s after the create; sale lands 0.8 s later.
// BOOK B  outside buying      as A, but only once 3 different outside wallets (not launcher, launch wallets, bundle, Jack) have bought
//                             within 1.6 s of the create; buy lands 0.8 s after the third (not before 1.6 s, latest 2.4 s).
// BOOK D  dip after cluster   any creator: when the cluster is seen save the 0.1 SOL quote; 8–15 s later buy if the quote gives ≥10% more
//                             tokens; cancel if Jack bought or a group-B wallet sold first; sell at the first group-B sale, 5 s after
//                             Jack's buy, or 30 s after entry; each order lands 0.8 s after its decision.
// CLUSTER = 3 different bundle wallets buying the coin in the same slot (or 2 of the three group-B wallets when only their feed is seen).
// LAUNCHERS (rule E): a creator is eligible once the cluster has hit 3 of its coins within 24 h; dropped after 24 h without a hit.
//   GUARD: a launcher whose last 10 launches drew no cluster is COLD — books A and B skip it until the cluster hits one of its coins again.
// FILLS: curve state = the curve account's token balance in the latest transaction received (virtual tokens = balance + 73M; k = 30 SOL ×
//   1.073bn), read 0.4 s after the landing time (end of that slot). Fee 1.25% a leg, 0.001 SOL a leg for priority and network.
export const CFG = { stake: 0.1, fee: 0.0125, tip: 0.001, K: 30 * 1.073e9, VOFF: 73e6, slot: 400, aLand: 1600, aLatest: 2400, bWindow: 1600, land: 800, timeout: 16000, dFrom: 8000, dTo: 15000, dBetter: 1.1, dJack: 5000, dMax: 30000, watchMs: 45000, eligHits: 3, eligMs: 86400e3, coldN: 10 };
export const WSOL = "So11111111111111111111111111111111111111112";
export const MAP = {
  jack: "BAr5csYtpWoNpwhUjixX7ZPHXkUciFZzjBp9uNxZXJPh",
  A: ["HSeCG7T2KCTuVAARGXZuxBNZg6pas1EdJdjn7Xyy1ENB", "6QGRJVuAGg9AGLLSf5HvFd7KCYV1Hfb43xkGjo8eHcYx", "ENGkTtUanFtqD5avHk5jJARwZNz5DX1AZ8TGQqASw8CT", "5m1GCXJqvYv9wC5qf8njetG39pBwCSTb11XwY3sQkW7a"],
  B: ["HUVgCACkyBREwS2NcCWKvPHiMEX6ifV4SQ27QGjK1qV4", "ENmPKafBRwEkXoApr3zDoZMbr3LQmo1DigxX8ib9ynHS", "BUNCsjq3mTPho1cnBqsz8F3tZNRewhJft5oD38m1rsEP"],
  launchWallets: ["8KqruPiEAxr8prTSVkP14XG95WAVwpgey1nndpZEY4wW", "55zWLAZpsDUxGHRv1DifTUz6yBb4ZBWzJnoZRLMys6Af", "EVNLe3KYV55MAm4DCnrYk5dxr873fmoPosrGxSsp3qWy", "gP9rFwXWk6imyzeCQ3HGFjSUam1H7aMrmrUBJU46PwH", "E2tQsWbCmCDcZi8VKYxodb4Dimq1snkd13hnPVASRsce"],
  seedLaunchers: ["DHr6UAXDTjY7rwdqWZy6c6mPWzeHs94btnbbNQ3v1qRr"],
};
export const buyQ = (T, sol = CFG.stake) => { const v0 = T + CFG.VOFF, s0 = CFG.K / v0; return v0 - CFG.K / (s0 + sol * (1 - CFG.fee)); };
export const sellQ = (T, tok) => { const v1 = T + CFG.VOFF; return (CFG.K / v1 - CFG.K / (v1 + tok)) * (1 - CFG.fee); };
export const vsol = (T) => CFG.K / (T + CFG.VOFF);

export class Engine {
  constructor({ now = () => Date.now(), later = (f, ms) => setTimeout(f, ms), onTrade = () => {}, onAlert = () => {}, subMint = () => {}, unsubMint = () => {}, setWallets = () => {}, creatorOf = async () => null, symOf = async () => null, log = () => {}, state = null } = {}) {
    Object.assign(this, { now, later, onTrade, onAlert, subMint, unsubMint, setWallets, creatorOf, symOf, log });
    this.seven = new Set([...MAP.A, ...MAP.B]); this.B = new Set(MAP.B); this.inside = new Set([...this.seven, MAP.jack, ...MAP.launchWallets]);
    this.coins = new Map(); this.launchers = new Map(); this.st = { creates: 0, clusters: 0, txs: 0, dup: 0, noState: 0 };
    for (const l of MAP.seedLaunchers) this.launchers.set(l, { since: this.now(), hits: [], recent: [], seed: true });
    if (state?.launchers) for (const [k, v] of Object.entries(state.launchers)) this.launchers.set(k, { recent: [], hits: [], ...v });
    this.cand = new Map(Object.entries(state?.cand || {})); // creators with cluster hits, not yet eligible
  }
  snapshot() { return { launchers: Object.fromEntries(this.launchers), cand: Object.fromEntries(this.cand) }; }
  walletFeed() { return [MAP.A[0], MAP.A[1], MAP.A[3], ...MAP.B, ...this.launchers.keys()]; } // A3 left out: it is referenced by thousands of other transactions; its buys are seen on the coin feed
  eligible(c) { const l = this.launchers.get(c); if (!l) return null; const r = l.recent || []; if (r.length >= CFG.coldN && !r.slice(-CFG.coldN).some(Boolean)) return "cold"; return "ok"; }
  coin(mint) { let c = this.coins.get(mint); if (!c) { c = { mint, t0: null, slot0: null, creator: null, curve: null, T: null, sigs: new Set(), seven: new Map(), outs: new Set(), cluster: null, jack: null, bSell: null, lwSell: null, book: {}, first: this.now(), n: 0 }; this.coins.set(mint, c); this.later(() => this.retire(mint), CFG.watchMs + CFG.dMax + 5000); } return c; }
  retire(mint) { const c = this.coins.get(mint); if (!c) return; if (Object.values(c.book).some((b) => b.open) || c.dWatch || (c.cluster && !c.book.D && this.now() - c.cluster.t < CFG.dTo + 1000)) { this.later(() => this.retire(mint), 5000); return; } this.unsubMint(mint); this.coins.delete(mint); (this.gone ||= new Map()).set(mint, this.now()); if (this.gone.size > 3000) for (const [k, v] of this.gone) { if (this.now() - v > 3600e3) this.gone.delete(k); } } // a coin is followed once: its later trades never start it again
  /** one received transaction (jsonParsed message + meta), from the wallet feed or a coin feed */
  onTx({ signature, slot, message, meta }) {
    if (!meta || meta.err) return; this.st.txs++; const ks = message.accountKeys || [], keys = ks.map((k) => (typeof k === "string" ? k : k.pubkey)), signer = new Set(ks.filter((k) => k.signer).map((k) => k.pubkey)), t = this.now();
    const pre = new Map(), post = new Map(), ws = new Map(), mints = new Set();
    for (const b of meta.preTokenBalances || []) { if (b.mint === WSOL) { ws.set(b.owner, (ws.get(b.owner) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); continue; } mints.add(b.mint); pre.set(b.mint + b.owner, Number(b.uiTokenAmount.uiAmount || 0)); }
    for (const b of meta.postTokenBalances || []) { if (b.mint === WSOL) { ws.set(b.owner, (ws.get(b.owner) || 0) + Number(b.uiTokenAmount.uiAmount || 0)); continue; } mints.add(b.mint); post.set(b.mint + b.owner, Number(b.uiTokenAmount.uiAmount || 0)); }
    for (const mint of mints) {
      if (this.gone?.has(mint)) continue;
      const known = this.coins.get(mint), owners = new Set(); let top = null, topBal = 0, hadPre = false;
      for (const b of meta.postTokenBalances || []) if (b.mint === mint) { owners.add(b.owner); const v = Number(b.uiTokenAmount.uiAmount || 0); if (!signer.has(b.owner) && v > topBal) { topBal = v; top = b.owner; } }
      for (const b of meta.preTokenBalances || []) if (b.mint === mint) { owners.add(b.owner); hadPre = true; }
      const isCreate = !hadPre && topBal >= 7e8, payer = keys[0];
      const mine = [...owners].filter((o) => signer.has(o)).map((o) => { const d = (post.get(mint + o) || 0) - (pre.get(mint + o) || 0), i = keys.indexOf(o), sol = (meta.postBalances[i] - meta.preBalances[i]) / 1e9 + (ws.get(o) || 0); return { o, d, sol, buy: d > 1e-9 && sol < -0.0005, sell: d < -1e-9 && sol > 0.0005 }; }).filter((x) => x.buy || x.sell);
      const tracked = mine.some((x) => this.seven.has(x.o));
      if (!known && !(isCreate && this.launchers.has(payer)) && !tracked) continue; // not a coin we follow
      const c = this.coin(mint); if (c.sigs.has(signature)) { this.st.dup++; continue; } c.sigs.add(signature); c.n++;
      if (c.curve == null && top && topBal >= 2e8) c.curve = top; if (c.curve && post.has(mint + c.curve)) { c.T = post.get(mint + c.curve); c.Tt = t; c.Tslot = slot; }
      if (isCreate && c.t0 == null) { c.t0 = t; c.slot0 = slot; c.creator = payer; this.st.creates++; this.subMint(mint); this.symOf(mint).then((s) => { if (s) c.sym = s; }).catch(() => {}); this.onCreate(c); }
      else if (c.t0 == null && c.sub == null) { c.sub = true; this.subMint(mint); if (!c.creator) this.creatorOf(mint).then((cr) => { if (cr) { c.creator = cr; if (c.cluster) this.hit(c); } }).catch(() => {}); this.symOf(mint).then((s) => { if (s) c.sym = s; }).catch(() => {}); }
      for (const x of mine) {
        if (x.buy && this.seven.has(x.o) && !c.seven.has(x.o)) { c.seven.set(x.o, slot); this.checkCluster(c, slot, t); }
        if (x.buy && x.o === MAP.jack && c.jack == null) { c.jack = t; this.onJackLate(c); }
        if (x.sell && this.B.has(x.o) && c.bSell == null) { c.bSell = t; this.onBSell(c); }
        if (x.sell && (MAP.launchWallets.includes(x.o) || x.o === c.creator) && c.lwSell == null) c.lwSell = t;
        if (x.buy && !this.inside.has(x.o) && x.o !== c.creator && c.t0 != null && t - c.t0 <= CFG.bWindow && !c.outs.has(x.o)) { c.outs.add(x.o); if (c.outs.size === 3) this.onThirdOutsider(c, t); }
      }
      if (c.dWatch) this.dCheck(c);
    }
  }
  checkCluster(c, slot, t) { if (c.cluster) return; const same = [...c.seven].filter(([, s]) => s === slot).map(([w]) => w); if (same.length >= 3 || same.filter((w) => this.B.has(w)).length >= 2) { c.cluster = { t, slot, n: same.length }; this.st.clusters++; if (c.creator) this.hit(c); this.onCluster(c); } }
  hit(c) { if (c.hitDone) return; c.hitDone = true; const now = this.now(), cr = c.creator, l = this.launchers.get(cr);
    if (l) { l.hits.push(now); l.hits = l.hits.filter((x) => now - x < CFG.eligMs); if (c.launchIdx != null) l.recent[c.launchIdx] = true; return; }
    const k = this.cand.get(cr) || { hits: [], first: now }; k.hits.push(now); k.hits = k.hits.filter((x) => now - x < CFG.eligMs); this.cand.set(cr, k);
    if (k.hits.length === 1) this.onAlert({ t: now, kind: "new creator", text: `the cluster bought a coin from a creator not on the list: ${cr} (${c.sym || c.mint})` });
    if (k.hits.length >= CFG.eligHits) { this.launchers.set(cr, { since: now, hits: k.hits, recent: [] }); this.cand.delete(cr); this.setWallets(this.walletFeed()); this.onAlert({ t: now, kind: "launcher added", text: `creator ${cr} is now an eligible launcher (cluster hit ${k.hits.length} of its coins in 24 h)` }); } }
  expire() { const now = this.now(); for (const [k, l] of this.launchers) { const last = Math.max(l.since || 0, ...(l.hits.length ? l.hits : [0])); if (now - last > CFG.eligMs) { this.launchers.delete(k); this.setWallets(this.walletFeed()); this.onAlert({ t: now, kind: "launcher dropped", text: `launcher ${k} dropped: no cluster hit for 24 h` }); } } for (const [k, v] of this.cand) { v.hits = v.hits.filter((x) => now - x < CFG.eligMs); if (!v.hits.length) this.cand.delete(k); } }
  // ---------- fills ----------
  fill(c, at, cb) { this.later(() => { if (c.T == null) { this.st.noState++; cb(null); } else cb({ T: c.T, age: this.now() - c.Tt, t: this.now() }); }, Math.max(0, at + CFG.slot - this.now())); }
  open(c, name, landAt, extra = {}) { const b = (c.book[name] = { name, open: true, decided: this.now(), ...extra }); try { this.onLiveOpen?.(c, b); } catch {} this.fill(c, landAt, (s) => { if (!s) return this.close(c, b, "no curve state at entry", null); b.landed = landAt; b.tok = buyQ(s.T); b.entryV = vsol(s.T); b.stateAge = s.age; b.entrySlot = c.Tslot; if (!(b.tok > 0)) return this.close(c, b, "no quote", null); b.filled = true; this.afterFill(c, b); }); return b; }
  exit(c, b, why) { if (!b.open || b.exiting) return; if (!b.liveExit) { b.liveExit = true; try { this.onLiveExit?.(c, b, why); } catch {} } if (!b.filled) { b.pendingExit = why; return; } b.exiting = true; const land = Math.max(this.now(), b.landed) + CFG.land; this.fill(c, land, (s) => { if (!s) return this.close(c, b, why + " (no curve state at exit)", null); b.out = sellQ(s.T, b.tok); b.exitLanded = land; b.exitSlot = c.Tslot; b.exitV = vsol(s.T); this.close(c, b, why, b.out - CFG.stake - 2 * CFG.tip); }); }
  close(c, b, why, pnl) { b.open = false; if (b.decided && !b.liveExit) { b.liveExit = true; try { this.onLiveExit?.(c, b, why); } catch {} } const t0 = c.t0 ?? c.cluster?.t ?? c.first; this.onTrade({ book: b.name, mint: c.mint, sym: c.sym || null, creator: c.creator, t: b.decided, skip: pnl == null, why, pnl, pct: pnl == null ? null : (100 * pnl) / CFG.stake, entryMs: b.landed != null ? Math.round(b.landed - t0) : null, holdMs: b.exitLanded != null ? Math.round(b.exitLanded - b.landed) : null, entryV: b.entryV ?? null, exitV: b.exitV ?? null, out: b.out ?? null, better: b.better ?? null, slot0: c.slot0, entrySlots: b.entrySlot != null ? b.entrySlot - (c.slot0 ?? c.cluster?.slot) : null, exitSlots: b.exitSlot != null ? b.exitSlot - (c.slot0 ?? c.cluster?.slot) : null, launcher: c.t0 != null, stateAgeMs: b.stateAge ?? null, clusterMs: c.cluster ? Math.round(c.cluster.t - t0) : null, clusterN: c.cluster?.n ?? null, jackMs: c.jack ? Math.round(c.jack - t0) : null, bSellMs: c.bSell ? Math.round(c.bSell - t0) : null, launchSellMs: c.lwSell ? Math.round(c.lwSell - t0) : null, outsiders: c.outs.size, txs: c.n }); }
  skip(c, name, why) { const b = { name, open: false, decided: this.now() }; c.book[name] = b; this.close(c, b, why, null); }
  // ---------- books A and B ----------
  onCreate(c) { const l = this.launchers.get(c.creator), el = this.eligible(c.creator); if (l) { c.launchIdx = l.recent.length; l.recent.push(false); if (l.recent.length > 200) { l.recent.splice(0, 100); c.launchIdx -= 100; } }
    if (el === "cold") { this.skip(c, "A", "launcher cold (no cluster on its last 10 launches)"); this.skip(c, "B", "launcher cold (no cluster on its last 10 launches)"); return; }
    this.later(() => { if (c.cluster) return this.skip(c, "A", "cluster already seen before the buy"); this.open(c, "A", c.t0 + CFG.aLand); }, CFG.aLand - CFG.land); // decided 0.8 s after the create was seen, lands at 1.6 s
    this.later(() => { if (!c.book.B) this.skip(c, "B", `under 3 outside buyers within ${CFG.bWindow / 1000} s (saw ${c.outs.size})`); }, CFG.bWindow + 50);
    this.later(() => { for (const n of ["A", "B"]) { const b = c.book[n]; if (b?.open && !b.exiting) this.exit(c, b, "16 s timeout"); } }, CFG.timeout); }
  onThirdOutsider(c, t) { if (c.book.B || this.eligible(c.creator) !== "ok") return; if (c.cluster) return this.skip(c, "B", "cluster already seen before the buy"); const land = Math.max(t + CFG.land, c.t0 + CFG.aLand); if (land > c.t0 + CFG.aLatest) return this.skip(c, "B", "third outside buyer came too late to land by 2.4 s"); this.open(c, "B", land); }
  afterFill(c, b) { if (b.name === "D") { if (c.bSell && c.bSell >= b.landed) return this.exit(c, b, "group B sold"); if (c.jack) this.later(() => this.exit(c, b, "5 s after Jack's buy"), Math.max(0, c.jack + CFG.dJack - this.now())); else b.waitJack = true; this.later(() => this.exit(c, b, "30 s limit"), CFG.dMax); return; }
    if (c.cluster) this.exit(c, b, "cluster seen"); else if (b.pendingExit) this.exit(c, b, b.pendingExit); }
  // ---------- cluster: exits for A/B, entry watch for D ----------
  onCluster(c) { for (const n of ["A", "B"]) { const b = c.book[n]; if (b?.open) this.exit(c, b, "cluster seen"); }
    this.later(() => { if (c.T == null) return this.skip(c, "D", "no curve state at the cluster"); c.dRef = buyQ(c.T); c.dRefV = vsol(c.T); }, CFG.slot);
    this.later(() => { if (c.book.D) return; if (c.dRef == null) return; if (c.jack) return this.skip(c, "D", "Jack bought first"); if (c.bSell) return this.skip(c, "D", "group B sold first"); c.dWatch = true; this.dCheck(c); }, CFG.dFrom);
    this.later(() => { if (c.dWatch && !c.book.D) { c.dWatch = false; this.skip(c, "D", "price never 10% better in 8–15 s"); } }, CFG.dTo); }
  dCheck(c) { if (!c.dWatch || c.book.D || c.T == null) return; if (c.jack) { c.dWatch = false; return this.skip(c, "D", "Jack bought first"); } if (c.bSell) { c.dWatch = false; return this.skip(c, "D", "group B sold first"); } if (buyQ(c.T) >= CFG.dBetter * c.dRef) { c.dWatch = false; this.open(c, "D", this.now() + CFG.land, { better: buyQ(c.T) / c.dRef }); } }
  onBSell(c) { const b = c.book.D; if (b?.open && b.filled) this.exit(c, b, "group B sold"); }
  onJackLate(c) { const b = c.book.D; if (b?.open && b.waitJack) { b.waitJack = false; this.later(() => this.exit(c, b, "5 s after Jack's buy"), CFG.dJack); } }
}

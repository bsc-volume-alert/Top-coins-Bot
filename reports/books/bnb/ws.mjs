// JSON-RPC websocket (Node 22 built-in): subscription must be acknowledged; silence watchdog; reconnect.
export class Ws {
  constructor(name, url, subs, onNote, silentMs = 3000) { Object.assign(this, { name, url, subs, onNote, silentMs, notes: 0, drops: 0, stalls: 0, ackFail: 0, ids: {}, ws: null, closed: false, last: Date.now(), downSince: 0, downMs: [] }); this.open(); this.wd = setInterval(() => { if (this.closed) return; if (this.ws?.readyState === 1 && Date.now() - this.last > this.silentMs) { this.stalls++; this.drop(); } else if (this.ws && this.ws.readyState !== 1 && Date.now() - this.openedAt > 5000) { this.connectFails = (this.connectFails || 0) + 1; this.drop(); } }, 500); } // a connection attempt can hang in CONNECTING forever (seen on Node 22) → abandon after 5 s
  get healthy() { return !this.closed && this.ws?.readyState === 1 && Object.keys(this.ids).length === this.subs.length && Date.now() - this.last < this.silentMs; }
  open() { if (this.closed) return; let ws; try { ws = new WebSocket(this.url); } catch { return setTimeout(() => this.open(), 1000); } this.ws = ws; this.last = Date.now(); this.openedAt = Date.now();
    ws.onopen = () => { this.subs.forEach((s, i) => ws.send(JSON.stringify({ jsonrpc: "2.0", id: 100 + i, method: "eth_subscribe", params: s }))); setTimeout(() => { if (ws === this.ws && Object.keys(this.ids).length < this.subs.length) { this.ackFail++; this.drop(); } }, 5000); };
    ws.onmessage = (ev) => { if (ws !== this.ws) return; let j; try { j = JSON.parse(typeof ev.data === "string" ? ev.data : ""); } catch { return; }
      if (j.id >= 100 && j.id < 100 + this.subs.length) { if (j.result) { this.ids[j.result] = this.subs[j.id - 100][0]; if (this.downSince) { this.downMs.push(Date.now() - this.downSince); if (this.downMs.length > 20) this.downMs.shift(); this.downSince = 0; } } else this.ackFail++; return; }
      if (j.method !== "eth_subscription") return; this.last = Date.now(); this.notes++; this.onNote(this.ids[j.params.subscription], j.params.result, Date.now()); };
    ws.onclose = () => { if (ws === this.ws && !this.closed) this.drop(); }; ws.onerror = () => {}; }
  drop() { if (!this.downSince) this.downSince = Date.now(); this.drops++; this.ids = {}; const old = this.ws; this.ws = null; try { old?.close(); } catch {} if (!this.closed) setTimeout(() => this.open(), 500); }
  stop() { this.closed = true; clearInterval(this.wd); try { this.ws?.close(); } catch {} }
}

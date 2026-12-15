// 14 Dec rules. Inputs are ordered economic observations, grouped by completed block.
export const books = [
  ['Independent Growth','Momentum plus 80% independent groups, largest group ≤25%, 3 established groups holding, 60% retained and 50% net holder growth.'],
  ['Momentum','6 buyers in 3s with positive flow and rising price. 10 buyers, $1,140 net and +10% in 3, 10, 30 or 60s.'],
  ['Classic','10 buyers, $855 net and +10% in 10s. No separate trigger.'],
  ['Slow Climb','Under 24h old. 3 buyers in a rising, net-positive 3s, then 10 buyers, $855 net and +10% within 5m.'],
  ['Momentum 5','3 buyers in a rising, net-positive 3s, then 5 buyers, $1,140 net and +10% in 3, 10, 30 or 60s.']
];
export const ageBands = ['30m–6h','6–24h','1–7d','7d+'];
export const band = age => ageBands[age < 21600 ? 0 : age < 86400 ? 1 : age < 604800 ? 2 : 3];
const positive = n => Number.isFinite(n) && n > 0;
function independent(e, w) {
  return e?.complete === true && e.seconds === w.seconds && e.historyMinutes >= 30 &&
    e.otherCoins >= 2 && e.groups / w.buyers >= .8 && e.groups <= w.buyers &&
    e.largestShare >= 0 && e.largestShare <= .25 && e.establishedHolding >= 3 &&
    e.retained >= .6*w.buyers && e.holderGrowth >= .5*w.buyers;
}
export function evaluate(rows, {now, created, readyFrom, evidence, depthUsd}) {
  const age = (now-created)/1000;
  if (!positive(created) || !Number.isFinite(age) || age < 1800 || !Number.isFinite(readyFrom)) return null;
  const last = rows.at(-1);
  if (!last || last.ts_ms !== now || !last.live || !positive(last.price_usd)) return null;
  const hits = new Map();
  let trigger = 0;
  for (const seconds of [3,10,30,60,300]) {
    const from = now-seconds*1000;
    if (from < readyFrom) break;
    const window = rows.filter(r => r.ts_ms >= from && r.ts_ms <= now);
    if (window.some(r => !positive(r.price_usd) || !positive(r.usd) || !r.trader ||
      !['buy','sell'].includes(r.side))) break;
    const trades = window.filter(r => r.usd >= 2.85);
    if (!trades.length) continue;
    const buys = trades.filter(r => r.side === 'buy');
    const buyers = new Set(buys.map(r=>r.trader)).size;
    const net = trades.reduce((a,r)=>a+(r.side==='buy'?r.usd:-r.usd),0);
    const move = last.price_usd/trades[0].price_usd-1;
    if (seconds===3 && net>0 && move>0) trigger=buyers;
    if (move < .1-1e-12) continue;
    const w = {seconds,buyers,net,move,flowDepth:positive(depthUsd)?net/depthUsd:null};
    const add = i => { if (!hits.has(i)) hits.set(i,w); };
    if (seconds<=60 && trigger>=3 && net>=1140 && buyers>=5) {
      if (trigger>=6 && buyers>=10) {
        if (independent(evidence,w)) add(0);
        add(1);
      }
      add(4);
    }
    if (seconds===10 && buyers>=10 && net>=855) add(2);
    if (seconds===300 && trigger>=3 && age<86400 && buyers>=10 && net>=855) add(3);
  }
  if (!hits.size) return null;
  const ids = [...hits.keys()].sort((a,b)=>a-b);
  return {book:books[ids[0]][0], overlaps:ids.slice(1).map(i=>books[i][0]), age:band(age),
    ...hits.get(ids[0]), price:last.price_usd};
}
export function filterReasons(ageSeconds, data={}) {
  const reasons=[];
  for (const [key,min,max] of [['top10',ageSeconds<86400?14:9,100],
    ...(ageSeconds<86400?[['bundlers',5,100]]:[]),['buyTax',0,3],['sellTax',0,3]]) {
    if (!Number.isFinite(data[key])) reasons.push(key+' unavailable');
    else if (data[key]<min || data[key]>max) reasons.push(key+' outside limits');
  }
  if (data.twitter !== true) reasons.push('X link unverified');
  return reasons;
}
// Persist the returned state with the position. A pending exit is sticky.
export function exitState(position, trades, now, healthySince) {
  const p={...position, prices:[...(position.prices||[])]};
  if (p.exit) return p;
  for (const t of trades) {
    if (t.own !== false || !positive(t.price_usd) || !(t.usd>=2.85) ||
        t.ts_ms<p.fillMs || t.ts_ms>now || !(t.n>p.n || (t.n===p.n && t.li>p.li))) continue;
    p.n=t.n; p.li=t.li; p.lastMs=t.ts_ms;
    p.prices.push(t.price_usd);
    p.prices=p.prices.slice(-5);
    if (p.prices.length<3) continue;
    p.reference=[...p.prices].sort((a,b)=>a-b)[Math.floor(p.prices.length/2)];
    p.high=Math.max(p.high??p.entry,p.reference);
    if (p.reference<=.65*p.high) {p.exit='35% trailing stop'; break;}
  }
  if (!p.exit && positive(healthySince) && now-Math.max(healthySince,p.lastMs??p.fillMs)>=60000)
    p.exit='60s inactivity';
  return p;
}

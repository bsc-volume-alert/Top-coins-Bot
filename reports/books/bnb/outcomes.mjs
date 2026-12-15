// Per-signal observations, never used for execution. Sample only after the signal block.
export const checkpoints=[10,30,60,120,300,600,900,1800,3600,7200,14400,21600,86400];
export function follow(state, row) {
  if (row.n<=state.startBlock || row.ts_ms<=state.at || row.ts_ms>state.at+86400000 ||
      !(row.price_usd>0) || !Number.isFinite(row.price_usd) || !row.trader || !row.tx ||
      !(row.usd>=2.85) || row.own || row.n<state.lastBlock ||
      (row.n===state.lastBlock && row.li<=state.lastIndex)) return;
  state.lastBlock=row.n; state.lastIndex=row.li;
  const window=(state.window||[]).filter(x=>x.ms>=row.ts_ms-5000 && x.tx!==row.tx);
  window.push({tx:row.tx,n:row.n,w:row.trader,p:row.price_usd,ms:row.ts_ms,s:row.side==='sell'});
  state.window=window;
  const multiple=row.price_usd/state.price;
  state.points??={};
  for(const seconds of checkpoints) {
    if(row.ts_ms>=state.at+seconds*1000 && row.ts_ms<=state.at+seconds*1000+5000)
      state.points[seconds]??=multiple;
  }
  if(window.length<3 || new Set(window.map(x=>x.n)).size<2 || new Set(window.map(x=>x.w)).size<2) return;
  const values=window.map(x=>x.p).sort((a,b)=>a-b);
  const m=values[Math.floor(values.length/2)]/state.price;
  state.low=Math.min(state.low??1,m);
  state.dd=Math.max(state.dd??0,1-m/Math.max(state.peak??1,1));
  if(!state.peak || m>state.peak){
    state.peak=m; state.peakAt=row.ts_ms;state.lowBeforePeak=state.low;state.ddBeforePeak=state.dd;
    state.saleSeen=window.some(x=>x.s);
  }
}

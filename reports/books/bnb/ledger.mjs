// Persistent disarmed order journal. No signer, transaction transport or HTTP mutation API.
export const ukDay = t => new Date(t).toLocaleDateString('en-GB',{timeZone:'Europe/London'});
export function journal(db) {
  db.exec(`PRAGMA busy_timeout=2000;
    CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, token TEXT, side TEXT,
      nonce INTEGER UNIQUE, created INTEGER, state TEXT, payload TEXT);
    CREATE TABLE IF NOT EXISTS attempts(hash TEXT PRIMARY KEY, id TEXT, gasPrice TEXT, at INTEGER);
    CREATE TABLE IF NOT EXISTS positions(id TEXT PRIMARY KEY, token TEXT UNIQUE, payload TEXT);
    CREATE TABLE IF NOT EXISTS results(id TEXT PRIMARY KEY, payload TEXT);
    CREATE TABLE IF NOT EXISTS costs(id TEXT PRIMARY KEY, at INTEGER, usd REAL, bnb REAL);
    CREATE TABLE IF NOT EXISTS signals(id TEXT PRIMARY KEY, at INTEGER, payload TEXT);
    CREATE INDEX IF NOT EXISTS signals_at ON signals(at);`);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const payloads=table=>all('SELECT payload FROM '+table).map(r=>JSON.parse(r.payload));
  function atomic(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {const v=fn(); db.exec('COMMIT'); return v;}
    catch(e){db.exec('ROLLBACK');throw e;}
  }
  const pending=()=>all("SELECT * FROM orders WHERE state IN ('reserved','pending') ORDER BY nonce");
  function reserve(order, state) {
    return atomic(()=>{
      const {side,token,id,created,nonce}=order;
      if (!['buy','sell'].includes(side) || !id || !/^0x[a-f0-9]{40}$/.test(token) ||
          !Number.isSafeInteger(nonce) || nonce<0 || !Number.isSafeInteger(created) ||
          nonce!==state.confirmed || nonce!==state.pending || pending().length) throw Error('Reconcile nonce');
      const held=payloads('positions');
      if (side==='sell') {
        if (!held.some(p=>p.token===token && p.id===order.positionId) || ![50,100].includes(order.percent))
          throw Error('Unknown holding or sale size');
      } else {
        if (held.length || state.walletKnown!==true || state.feedReady!==true ||
            state.gasReserved!==true || state.exitWaiting!==false || state.checksPassed!==true)
          throw Error('Entry blocked');
        if (order.usd!==3 || !Number.isFinite(state.lossUsd) || state.lossUsd<0 ||
            state.lossUsd+order.usd>6) throw Error('Daily risk budget');
        const buys=all("SELECT * FROM orders WHERE side='buy' AND created>=?",created-26*3600000);
        if (buys.filter(x=>x.created>created-3600000).length>=3 ||
            buys.filter(x=>x.token===token && ukDay(x.created)===ukDay(created)).length>=2)
          throw Error('Purchase limit');
      }
      db.prepare("INSERT INTO orders VALUES(?,?,?,?,?,'reserved',?)").run(id,token,side,nonce,created,JSON.stringify(order));
    });
  }
  function attempt(id,nonce,hash,price,cap) {
    atomic(()=>{
      const o=pending().find(x=>x.id===id && x.nonce===nonce);
      const prev=all('SELECT gasPrice FROM attempts WHERE id=? ORDER BY rowid DESC LIMIT 1',id)[0];
      if (!o || !/^0x[a-f0-9]{64}$/.test(hash) || typeof cap!=='bigint' || typeof price!=='bigint' ||
          price>cap || price<=BigInt(prev?.gasPrice??0)) throw Error('Invalid attempt');
      db.prepare('INSERT INTO attempts VALUES(?,?,?,?)').run(hash,id,String(price),Date.now());
      db.prepare("UPDATE orders SET state='pending' WHERE id=?").run(id);
    });
  }
  // Only the future receipt reconciler may call this after checking balances and chain finality.
  function reconcile({hash,confirmed,balanceVerified,success,position,result,cost}) {
    atomic(()=>{
      const o=all("SELECT o.* FROM orders o JOIN attempts a USING(id) WHERE a.hash=? AND state='pending'",hash)[0];
      if (!o || !Number.isSafeInteger(confirmed) || confirmed<=o.nonce || balanceVerified!==true ||
          typeof success!=='boolean') throw Error('Unresolved transaction');
      const intent=JSON.parse(o.payload);
      if (!success) {
        if (![cost?.usd,cost?.bnb].every(x=>Number.isFinite(x)&&x>=0)) throw Error('Missing gas');
        db.prepare('INSERT INTO costs VALUES(?,?,?,?)').run(hash,cost.at,cost.usd,cost.bnb);
      } else {
        if (o.side==='sell') {
          if (result?.positionId!==intent.positionId || result.token!==o.token ||
            ![result.at,result.usd,result.bnb].every(Number.isFinite)) throw Error('Invalid settlement');
          if (!db.prepare('DELETE FROM positions WHERE id=? AND token=?').run(intent.positionId,o.token).changes)
            throw Error('Position missing');
          db.prepare('INSERT INTO results VALUES(?,?)').run(hash,JSON.stringify({...result,id:hash}));
        }
        if (o.side==='buy'||intent.percent===50) {
          if (position?.token!==o.token || position.id!==(o.side==='buy'?hash:intent.positionId) ||
            !/^[1-9][0-9]*$/.test(position.raw)) throw Error('Invalid balance');
          db.prepare('INSERT INTO positions VALUES(?,?,?)').run(position.id,o.token,JSON.stringify(position));
        } else if (position) throw Error('Residual balance');
      }
      db.prepare('UPDATE orders SET state=? WHERE id=?').run(success?'confirmed':'failed',o.id);
    });
  }
  return {reserve,attempt,reconcile,pending,payloads};
}

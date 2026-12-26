// READ-ONLY: which data centre is this server in? Asks the DigitalOcean metadata service (only reachable from inside the droplet).
// usage: node burst_where.mjs <database (unused)>
const get = async (p) => { try { const r = await fetch("http://169.254.169.254/metadata/v1/" + p, { signal: AbortSignal.timeout(3000) }); return r.ok ? (await r.text()).trim() : "HTTP " + r.status; } catch (e) { return "unreachable"; } };
console.log("time " + new Date().toISOString() + " · region " + (await get("region")) + " · cpu/size: see burst_mem.mjs");

import test from "node:test"; import assert from "node:assert/strict"; import { parseLink, score, Hype } from "./hype.mjs";
test("GMGN link kinds", () => {
  assert.deepEqual(parseLink("DreggNet"), { kind: "account", id: null, h: "DreggNet", url: "https://x.com/DreggNet" });
  assert.equal(parseLink("https://x.com/DreggNet").h, "DreggNet");
  assert.deepEqual(parseLink("https://twitter.com/abc/status/123"), { kind: "post", id: "123", h: "abc", url: "https://x.com/abc/status/123" });
  assert.equal(parseLink("https://x.com/i/communities/1999").kind, "community");
  assert.equal(parseLink("https://x.com/i/communities/1999").h, null);
  assert.equal(parseLink(""), null);
});
test("score stays 0–100 and rewards spread + big accounts", () => {
  const quiet = score({ acct: { fol: 2500, ageD: 170 }, own: { n30: 3, engHr: 3 }, men: { authors: 1, big: 1, botShare: 0 } });
  const loud = score({ acct: { fol: 50000, ageD: 400 }, own: { n30: 5, engHr: 2000 }, men: { authors: 40, big: 4, botShare: 0.1 } });
  assert.ok(quiet.score < loud.score); assert.ok(loud.score <= 100 && quiet.score >= 0);
  assert.ok(score({ men: { authors: 30, big: 0, botShare: 1 } }).score < score({ men: { authors: 30, big: 0, botShare: 0 } }).score);
});
test("watches held coins, then 60 min after sale, never prints the key", async () => {
  let t = 1_800_000_000_000; const held = [{ mint: "M1", entry: 1 }], calls = [];
  const fetchFn = async (url) => { calls.push(url); return { status: 200, json: async () => url.includes("user/info") ? { data: { userName: "abc", followers: 1000, createdAt: new Date(t - 90 * 864e5).toISOString() } } : { tweets: [{ createdAt: new Date(t - 60e3).toISOString(), likeCount: 5, author: { userName: "big", followers: 20000, createdAt: "2020-01-01" } }] } }; };
  const h = new Hype({ dir: "/tmp", keyFile: "/nonexistent", envKey: "SECRETKEY", held: () => held, getCoin: () => ({ sym: "ABC", twitter: "https://x.com/abc" }), fetchFn, now: () => t });
  await h.tick(); const g = h.get("M1"); assert.ok(g.score > 0); assert.equal(g.men.big, 1); assert.equal(h.status().held, 1);
  held.length = 0; t += 1000; await h.tick(); assert.equal(h.w.get("M1").src, "after");
  t += 3700e3; await h.tick(); assert.equal(h.w.has("M1"), false);
  assert.ok(!JSON.stringify(h.status()).includes("SECRETKEY"));
});
// 14 Dec 20:50 incident: a deploy reloaded SANTAHAT and HOMELESS without their HOLD setting and sold them. Every reload path must carry hold + trailHigh.
import { readFileSync } from "node:fs";
test("every position reload in trader.mjs carries HOLD and the trail", () => {
  const src = readFileSync(new URL("./trader.mjs", import.meta.url), "utf8"), calls = src.match(/\b(?:E|this\.engine)\.restore\(\{[^}]*/g) || [];
  assert.ok(calls.length >= 4); for (const c of calls) { assert.match(c, /hold: p\.hold/); assert.match(c, /trailHigh: p\.trailHigh/); }
});

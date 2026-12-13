import { test } from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { activate, settings } from "./release.mjs";

function setup(t) {
  const dir = mkdtempSync(tmpdir()+"/nb-release-");
  t.after(() => rmSync(dir, { recursive:true, force:true }));
  mkdirSync(dir+"/data");
  writeFileSync(dir+"/COMMIT","1abcdef\n");
  const marker = at => writeFileSync(dir+"/ACTIVATION.json",JSON.stringify({ sha:"1abcdef", at, usd:90, usdAt:99999 }));
  marker(100000);
  const rules = settings({ mode:"all", capacity:10, f624:{top10:.14,bundle:.05, fees:3, key:"secret"}, dataCap:50, key:"secret" });
  return {dir,rules,marker};
}
test("restart preserves the original quote, timestamp, rules and attribution", t => {
  const {dir,rules} = setup(t);
  const first = activate(dir,rules,100001);
  const again = activate(dir,rules,500000);
  assert.deepEqual(again,first);
  assert.equal(first.release.at,100000);
  assert.equal(first.release.usd,90);
  assert.equal(first.release.rules.f624.fees,3);
  assert.equal(JSON.stringify(first).includes("secret"),false);
});
test("changed settings record before and after values, deployment and rules are separate",t => {
  const {dir,rules,marker} = setup(t);
  const a = activate(dir,rules,100001).release;
  const next = { ...rules, capacity:7 };
  const b = activate(dir,next,200000).release;
  assert.notEqual(a.ruleId,b.ruleId);
  assert.equal(b.usd,null);
  assert.deepEqual(b.changes,["capacity 10 → 7"]);
  marker(400000);
  const {release:c, releases} = activate(dir,next,400020);
  assert.equal(releases.length,3);
  assert.equal(b.ruleId,c.ruleId);
  assert.notEqual(b.id,c.id);
  assert.equal(c.usd,null);
});
test("mismatched deployment or corrupted history cannot silently reset the journal", t => {
  const {dir,rules} = setup(t);
  const path = dir+"/data/releases.jsonl";
  writeFileSync(path,"{torn");
  assert.throws(()=>activate(dir,rules));
  assert.equal(readFileSync(path,"utf8"),"{torn");
  writeFileSync(dir+"/COMMIT","aaaaaaa");
  assert.throws(()=>activate(dir,rules),/marker/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {Wallet,id} from 'ethers';
import {mkdtempSync,readFileSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {installVault,verifyVault} from './wallet.mjs';
test('public deterministic fixture only: encrypted, private mode, no overwrite, wrong pass refused',async()=>{
 const file=mkdtempSync(tmpdir()+'/bnb-fixture-')+'/test.json';
 const fixture=new Wallet(id('PUBLIC BNB UNIT TEST ONLY NEVER FUND'));
 const pass='public unit test password';
 assert.equal(await installVault(file,fixture,pass),fixture.address);
 const json=readFileSync(file,'utf8');
 assert.equal(statSync(file).mode&0o777,0o600);
 assert.ok(!json.includes(fixture.privateKey.slice(2)));
 await assert.rejects(installVault(file,fixture,pass));
 await assert.rejects(verifyVault(json,pass+'x'));
 assert.equal(await verifyVault(json,pass),fixture.address);
});

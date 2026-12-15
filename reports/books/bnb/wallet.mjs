// Offline provisioning only. No RPC, transaction signing, key export or HTTP endpoint.
// Run interactively from a private server console, never via jobs or bnb_remote.
import { Wallet, getAddress } from 'ethers';
import { randomBytes } from 'node:crypto';
import { lstatSync, mkdirSync, openSync, closeSync, writeFileSync, fsyncSync,
  readFileSync, linkSync, unlinkSync, existsSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

const root='/root/bnb-burst', dir=root+'/vault', path=dir+'/keystore.json';

export async function verifyVault(json,password) {
  const wallet=await Wallet.fromEncryptedJson(json,password);
  if(getAddress('0x'+JSON.parse(json).address)!==wallet.address) throw Error('Address mismatch');
  return wallet.address;
}

export async function installVault(file,wallet,password) {
  if (existsSync(file)) throw Error('Already exists');
  if(typeof password!=='string'||password.length<20) throw Error('Weak passphrase');
  const json=await wallet.encrypt(password);
  const tmp=file+'.'+randomBytes(16).toString('hex');
  const fd=openSync(tmp,'wx',0o600);
  try {
    try {writeFileSync(fd,json); fsyncSync(fd);} finally {closeSync(fd);}
    const address=await verifyVault(readFileSync(tmp,'utf8'),password);
    if(address!==wallet.address) throw Error('Verification failed');
    linkSync(tmp,file); // Atomic and cannot replace an existing keystore.
    return address;
  } finally {unlinkSync(tmp);}
}

async function main(){
  const action=process.argv[2];
  if(process.argv.length!==3||!['init','verify'].includes(action)||
     !process.stdin.isTTY||!process.stderr.isTTY||!process.stdout.isTTY||
     process.getuid?.()!==0||realpathSync(root)!==root||
     !realpathSync(process.argv[1]).startsWith(root+'/repo/reports/books/bnb/'))
    throw Error('Wrong environment');
  const parent=lstatSync(root);
  if(parent.uid!==0 || (parent.mode&0o022)) throw Error('Insecure parent');
  process.umask(0o077);
  if(action==='init'&&!existsSync(dir)) mkdirSync(dir,{mode:0o700});
  const d=lstatSync(dir);
  if(!d.isDirectory()||d.uid!==0||(d.mode&0o077)) throw Error('Insecure vault');
  if(action==='verify'){
    const s=lstatSync(path);
    if(!s.isFile()||s.uid!==0||(s.mode&0o077)) throw Error('Insecure keystore');
  }else if(existsSync(path)) throw Error('Already provisioned');
  const rl=createInterface({input:process.stdin,output:new Writable({write(_c,_e,cb){cb();}}),
    terminal:true,historySize:0});
  const prompt=async msg=>{process.stderr.write(msg);const answer=await rl.question('');process.stderr.write('\n');return answer;};
  try{
    const pass=await prompt('Private passphrase (hidden, 20+ characters): ');
    if(action==='verify') return console.log(await verifyVault(readFileSync(path,'utf8'),pass));
    if(pass.length<20 || pass!==await prompt('Confirm passphrase: ')) throw Error('Mismatch');
    if(await prompt('Confirm dedicated BNB droplet by typing CREATE BNB VAULT: ')!=='CREATE BNB VAULT') return;
    console.log(await installVault(path,new Wallet("0x"+randomBytes(32).toString("hex")),pass));
  } finally {rl.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(()=>{console.error('Vault operation failed. Check console, host path, permissions, existing vault and passphrase.');process.exitCode=1;});

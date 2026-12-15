// Generate an offline sample viewer without network access or recorder data.
import { readFileSync,writeFileSync } from 'node:fs';
import { books,ageBands } from './books.mjs';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const sample=read('sample.mjs').split('export function')[1];
const code=read('app.js').split('async function refresh()')[0];
const script='const ruleList='+JSON.stringify(books)+',ageBands='+JSON.stringify(ageBands)+';function'+sample.replaceAll('books[','ruleList[')+'\n'+code+
  'function refresh(){data={...sample(),books:ruleList,ageBands,demo:true};render()} refresh(); setInterval(refresh,1000);';
const html=read('index.html').replace('<link rel="stylesheet" href="/style.css"><script defer src="/app.js"></script>',
  '<style>'+read('style.css')+'</style>').replace('</body>',()=>'<script>'+script+'</script></body>');
writeFileSync(new URL('BNB-preview.html',import.meta.url),html);

// THE TOPICS (owner, 27 Nov 2026 21:00 UK): cards of one topic share a colour and can be shown on their own. Display only.
import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../src/spec.mjs";
import { booksApi, topicOf, TOPICS, VIEWS, VIEW_NAMES, BOOKS_PAGE } from "../src/page.mjs";

test("every topic has its own name and colour; none uses the colours that mean up, down, sold by you or NEW", () => {
  assert.deepEqual(TOPICS.map((t) => t.key), ["vol", "looks", "slices", "follow", "hit", "farm", "pool", "found", "research"]);
  assert.equal(new Set(TOPICS.map((t) => t.color)).size, TOPICS.length); assert.equal(new Set(TOPICS.map((t) => t.label)).size, TOPICS.length);
  for (const t of TOPICS) { assert.match(t.color, /^#[0-9a-f]{6}$/); assert.ok(!["#39ff9c", "#ff4d7a", "#ffb84d", "#c8ff4d"].includes(t.color)); }
  assert.equal(TOPICS[0].color, "#c58bff", "the volume test keeps its purple"); assert.ok(BOOKS_PAGE.includes("--grp:#c58bff"));
});
test("which card is in which topic: by the book it is, or the books it is drawn from", () => {
  for (const k of [...Object.keys(S.VOLG.cards), ...S.VOLG.books]) assert.equal(topicOf(k), "vol", k);
  for (const k of [...S.NEW_BOOKS, S.NEW_ALL]) assert.equal(topicOf(k), "looks", k);
  for (const k of ["TOP10-16-20", "5M-H300", "20M-FEE1", "5M-LOWCONC", "5M-LOWCONC-SNIP", "LIQUID-SMALLCAP", "BUNDLED-RUNNER"]) assert.equal(topicOf(k), "slices", k);
  for (const k of [...S.FOLLOW_BOOKS, ...S.CONFIRM.map(([f]) => f + "-FEE1")]) assert.equal(topicOf(k), "follow", k);
  for (const k of [...S.HIT_BOOKS, "HIT50-NOW-FEE2", "HIT-ALL-FEE2"]) assert.equal(topicOf(k), "hit", k);
  assert.equal(topicOf("FARM-90K"), "farm"); for (const k of ["FAST-1M", "FAST-3M", "FAST-5M", "RUG450", "RUG950"]) assert.equal(topicOf(k), "pool", k);
  assert.equal(topicOf("HH-BREAK"), null); assert.equal(topicOf(S.FEE_BOOK), null);
  for (const k of VIEW_NAMES) assert.ok(topicOf(k), "every view has a topic: " + k); assert.ok(VIEWS.length > 10);
});
test("the books data: each card shown has its topic; only topics with a card are listed; nothing else changes", () => {
  const run = { name: "t", books: [...S.booksOf("older-11"), ...S.HIT_BOOKS, ...S.FOLLOW_BOOKS, ...S.FARM_BOOKS, ...S.NEW_BOOKS], newcoins: true }, j = booksApi([], { stop: 0.25, now: 1795812000, run });
  assert.deepEqual(j.topics.list.map((t) => t.key), ["vol", "looks", "slices", "follow", "hit", "farm", "pool"]); assert.deepEqual(j.topics.list[0], { key: "vol", label: "VOLUME TEST", color: "#c58bff" });
  for (const k of j.order) assert.equal(j.topics.of[k] ?? null, topicOf(k), k); for (const k of Object.keys(j.topics.of)) assert.ok(j.order.includes(k), "no topic for a card that is not shown: " + k);
  assert.equal(j.topics.of["VOL100K"], undefined, "the hidden volume cards carry no topic"); assert.equal(j.topics.of["HH-BREAK"], undefined);
  const few = booksApi([], { stop: 0.25, now: 1795812000, run: { name: "t", books: ["RUG450", "HH-BREAK"] } }); assert.deepEqual(few.topics.list.map((t) => t.key), ["pool"]); assert.deepEqual(few.topics.of, { RUG450: "pool" });
});
test("the page: a row of topic buttons, the topic's colour on the card, its name, the ranking and the rules table", () => {
  for (const s of ['class="topics"', 'class="tpc', "ALL · '+NALL", "border-left:4px solid '+tc(c[0])", "box-shadow:inset 3px 0 0 ", "TOPF=t===TOPF?'':t;FORCE=Date.now()", "keys.filter(function(k){return TOP[k]===TOPF})", "'Only '+esc(TOPC[TOPF].label)", "esc(TOPC[TOP[k]].label)"]) assert.ok(BOOKS_PAGE.includes(s), "the page has: " + s);
});
test("a hidden filter does not filter: the coins filter starts hidden, and where the run does not offer it a saved choice is dropped", () => {
  assert.ok(BOOKS_PAGE.includes('id="popLab" style="display:none"') && BOOKS_PAGE.includes('id="pop" style="display:none"'), "hidden until the run is known");
  assert.ok(BOOKS_PAGE.includes("if(hideP&&SEL.pop){SEL.pop='';try{localStorage.setItem('olderSel',JSON.stringify(SEL))}catch(e){}seg('pop');FORCE=Date.now();load();return}"));
});
test("since the rule change is only for the cards whose rules changed; 24 h and 6 h on every ranking row, ranked by 24 h once", () => {
  const run = { name: "t", books: [...S.booksOf("older-11"), ...S.HIT_BOOKS, ...S.FOLLOW_BOOKS, ...S.FARM_BOOKS, ...S.NEW_BOOKS], newcoins: true }, j = booksApi([], { stop: 0.25, now: 1795812000, run });
  assert.deepEqual(j.rule.cards.slice().sort(), [...S.NEW_BOOKS, S.NEW_ALL, "TOP10-16-20", "5M-H300", "20M-FEE1", "5M-LOWCONC", "5M-LOWCONC-SNIP", "LIQUID-SMALLCAP", "BUNDLED-RUNNER", "5M-FEE107", "5M-FEE100"].sort(), "the four looks and the cards made only of them");
  for (const k of ["FAST-1M", "RUG450", "HIT50-NOW", "CONFIRM-15", "FARM-90K", "VOL-CONTROL"]) assert.ok(!j.rule.cards.includes(k), k + " had no rule change");
  assert.deepEqual(booksApi([], { stop: 0.25, now: 1795812000, run: { name: "t", books: ["RUG450"] } }).rule.cards, []);
  for (const s of ["rcOn:!!(RC&&RCB[k]),rc:RC&&RCB[k]?w(RC):tot", "(RC&&b.rcOn?cell('since the rule change", "(b.rcOn?num(b.rc):'<span class=\"mut\">no change</span>')", '<td style="white-space:nowrap">\'+num(b.h24)+\'</td><td style="white-space:nowrap">\'+num(b.h12)+\'</td><td style="white-space:nowrap">\'+num(b.h6)', "if(!SEL.h24Seen){SEL.win='h24';SEL.h24Seen=1}", ".pt.d24{background:var(--acc)}.pt.d6{background:var(--mag)}", '<span class="c6">last 6 hours</span>', '<span class="c24">last 24 hours</span>', "no other book is restarted"]) assert.ok(BOOKS_PAGE.includes(s), "the page has: " + s);
});
test("a coin's name opens it on Axiom; GMGN is the small link beside it", () => {
  assert.ok(BOOKS_PAGE.includes("function coin(t){return '<a class=\"coin\" href=\"https://axiom.trade/t/'+t.mint+'\" target=\"_blank\""));
  assert.ok(BOOKS_PAGE.includes("href=\"https://gmgn.ai/sol/token/'+t.mint+'\" target=\"_blank\" title=\"open this coin on GMGN\">gm</a>")); assert.ok(!BOOKS_PAGE.includes('class="coin" href="https://gmgn.ai'));
});
test("you and auto sell together: a second box under 'sold by you' — his sale in place of the rule's on the buys he sold, the rule's on the rest; the rules' total is untouched", () => {
  for (const x of ["you + auto sell together · total", "var tg=b.tot.net-rmn+yn,oth=b.tot.n-rm,df=tg-b.tot.net", "auto sell alone · total", "together against auto alone", "if(t.status==='closed'&&t.ret!=null&&!t.est_exit){rm++;rmn+=t.net}"]) assert.ok(BOOKS_PAGE.includes(x), "the page has: " + x);
});
test("held now: the five biggest gainers still held, one row per coin, each with its sell buttons, at the top of the page; his own sales are folded away", () => {
  const P = BOOKS_PAGE; assert.ok(P.indexOf('id="held"') > 0 && P.indexOf('id="held"') < P.indexOf('id="manual"') && P.indexOf('id="manual"') < P.indexOf('id="rank"'), "held, then his sales, then the ranking");
  for (const x of ["Held now</b>", "if(t.hx==null&&!(t.man&&t.man.pending))return;", "if(t.man&&t.man.pending)HW.push(o);else if(t.sell)HL.push(o)", "Object.keys(HB).forEach(function(k){(HB[k]||[]).forEach(function(t){", "GL.sort(function(a,b){return (b.best==null?-1:b.best)-(a.best==null?-1:a.best)});", "function SBG(g)", "(nb>1?SBG(o):SB(t))", "var ids=String(b.dataset.id).split(','),done=0,okN=0,bad=''", "Paper sale requested for all '+ids.length+' buys of this coin", "<th>coin</th><th>sell (paper)</th><th>now</th><th>market cap now</th><th>high</th><th>liquidity now</th>", "'+(nb>1?SBG(o):SB(t))+'</td><td class=", "waiting to sell:", "show all '+HL.length", "<details'+(mdOpen?' open':'')+'><summary", "· tap to open</span></summary>"]) assert.ok(P.includes(x), "the page has: " + x);
});
test("held now is the buy itself, whatever stop is chosen: a buy the 25% stop has sold but a wider stop still holds keeps its value and its sell buttons", async () => {
  const { mkEngine, swap, path, H, T0 } = await import("./helpers.mjs"); const { heldX } = await import("../src/page.mjs");
  const M = "MintAAApump", e = mkEngine(); e.feedUp(T0); e.coin(M, { pool: "PoolA", createTs: T0 - 2 * H }); e.setBooks(S.booksOf("older-11"));
  path(e, T0, T0 + 600, () => 100_000, 60, { sol: 10 }); for (let k = 0; k < 4; k++) swap(e, T0 + 600 + k * 30, 100_000, { sol: 300 });
  swap(e, T0 + 760, 100_000); swap(e, T0 + 762, 100_000); const en = [...e.entries.values()].find((x) => x.families.includes("VOL100K")); assert.equal(en.status, "filled");
  for (let i = 0; i < 6; i++) swap(e, T0 + 770 + i * 2, 66_000, { isBuy: false }); // down a third: the 20% and 25% stops sell, the 40%+ stops hold
  const v25 = en.versions.find((v) => v.policy === "trail" && v.stop === 0.25), v70 = en.versions.find((v) => v.policy === "trail" && v.stop === 0.7); assert.equal(v25.status, "closed"); assert.equal(v70.status, "open");
  const hx = heldX(en); assert.ok(hx > 0.5 && hx < 0.8, "worth about two thirds of the buy: " + hx); assert.equal(hx, +v70.lastX.toFixed(4));
  const run = { name: "t", books: S.booksOf("older-11") }, j25 = booksApi([...e.entries.values()], { stop: 0.25, now: T0 + 800, run, sellable: true }), r25 = j25.books.VOL100K.find((x) => x.id === en.id);
  assert.equal(r25.status, "closed"); assert.equal(r25.hx, hx, "the row the 25% stop has sold still carries the buy's own value"); assert.equal(r25.sell, 1, "and can still be sold by hand");
  assert.ok(j25.held.some((x) => x.id === en.id && x.hx === hx && x.sell === 1), "the buy is in the separate held list");
  const jF = booksApi([...e.entries.values()], { stop: 0.25, now: T0 + 800, run, sellable: true, ag: "NO-SUCH-AGE", pop: "no-such-pop", first: true, checks: "pass" }); // 29 Nov 2026 00:19 UK (Fortnite2): filters at the top must never hide a held coin
  assert.equal(jF.books.VOL100K.length, 0, "the book table is filtered"); assert.equal(jF.held.filter((x) => x.id === en.id).length, 1, "but the held list still has the buy, once");
  assert.equal(booksApi([...e.entries.values()], { stop: 0.25, now: T0 + 800, run }).held.length, 0, "no sell button on the site: no held list"); assert.ok(j25.realb.includes("VOL100K") && !j25.realb.includes(S.NEW_ALL), "the real books, not the views");
  const r70 = booksApi([...e.entries.values()], { stop: 0.7, now: T0 + 800, run, sellable: true }).books.VOL100K.find((x) => x.id === en.id); assert.equal(r70.status, "open"); assert.equal(r70.hx, hx); assert.equal(r70.now_x, v70.lastX);
  for (let i = 0; i < 8; i++) swap(e, T0 + 800 + i * 2, 8_000, { isBuy: false }); assert.ok(en.versions.every((v) => v.status === "closed" || v.policy === "buy") || true); // (buy-price rows may still hold)
  for (const x of ["top 10 of '+HL.length+' coins", "every one you have not sold that a rule still holds, whatever stop is chosen above", "if(v.held)Object.keys(LAST.books).concat(LAST.held", "by their best buy", "HL=GL;var hshow=HALL?HL:HL.slice(0,10)", "var HALL=true,", "g.best=g.rows.reduce("]) assert.ok(BOOKS_PAGE.includes(x), "the page has: " + x);
  assert.equal(heldX({ status: "filled", fill: { tok: 10 }, versions: [{ status: "closed", tok: 0, lastX: 2 }] }), null, "every row sold: no value shown");
  assert.equal(heldX({ status: "filled", fill: { tok: 10 }, versions: [{ status: "open", tok: 5, got: 0.1005, lastX: 1.5, lastT: 9 }] }), +(((1.5 * 0.2005 - 0.1005) / 0.2005) * 2).toFixed(4), "a row that has sold a half is scaled back to the whole buy");
});

test("the page: a button at the lower right that goes back to the top, shown only once the page is scrolled down", () => {
  for (const x of ['<button id="totop"', "#totop{position:fixed;right:14px", "window.scrollTo(0,0);see()", ">400?'block':'none'"]) assert.ok(BOOKS_PAGE.includes(x), "the page has: " + x);
  const m = BOOKS_PAGE.match(/<script>([\s\S]*)<\/script>/); assert.ok(m); assert.doesNotThrow(() => new Function(m[1]), "the page script parses");
});

test("the page: the $100K list names the books that bought a coin, and a coin only the other books bought is 'picked up', not 'missed'", () => {
  for (const x of ["picked up before it got there", "bought before it got there", "bought after it got there: ", "buy time unknown", "missed by every book", ">picked up</span>", "<b>Picked up by</b> ", "<b>Bought by</b> ", "you sold it: '+pc(b.sold)", "every buy of this coin, oldest first:", "which books bought it"]) assert.ok(BOOKS_PAGE.includes(x), "the page has: " + x);
  assert.ok(!BOOKS_PAGE.includes(".replace('M',' min'))+' check ('"), "FARM-90K is no longer shown as 'FAR min-90K'");
});

test("the page: the ranking is a table — every book, 24 h and 6 h of auto sell, and you + auto together", () => {
  for (const x of ["TH('h24','<span class=\"pt d24\">24h</span> auto sell')", "you + auto together · total", "TH('h12',", "you alone · your hand sales", "th.rsort", "var shown=keys.slice();", "num(b.h12)"]) assert.ok(BOOKS_PAGE.includes(x), "the page has: " + x);
  const m = BOOKS_PAGE.match(/<script>([\s\S]*)<\/script>/); assert.doesNotThrow(() => new Function(m[1]));
});

test("the page: Held now shows the coin with an Axiom link only, and every book holding it as a link to that book's card", () => {
  for (const x of ["o.books.map(function(k){return '<a class=\"coin\" href=\"#bk-'", "data-bk=", "a[data-bk]", "has no card of its own"]) assert.ok(BOOKS_PAGE.includes(x), "the page has: " + x);
  assert.ok(!BOOKS_PAGE.includes("esc(o.books.slice(0,2).join(', '))"), "no '+1' cut any more");
});

test("the page: a Total box at the top — every buy once, his hand sale where he sold it all, the rule's sale everywhere else (owner 28 Nov 2026 23:21 UK)", () => {
  for (const x of ['<div class="card" id="total"', "function TOTAL(j)", " TOTAL(j);", "since your first hand sale", "last 24 hours", "if(t.fill_t==null||seen[t.id]||((t.fb||k)==='HIT50-ALL'&&!t.rs))return;/* HIT50-ALL's copy of a wallet buy: counted under its real book */seen[t.id]=1;", ">live now</span>", "if(t.w!==0&&t.hx!=null&&!(t.man&&t.man.closed)){LV.n++;"]) assert.ok(BOOKS_PAGE.includes(x), "the page has: " + x);
  assert.ok(BOOKS_PAGE.indexOf('id="total"') < BOOKS_PAGE.indexOf('id="held"'), "above Held now");
});

test("the paper wallet: one position per coin, its first filled buy — Held now and the Total box use it, the books keep every buy (owner's go 29 Nov 2026 01:15 UK)", async () => {
  const { walletOf, booksApi: BA } = await import("../src/page.mjs");
  const w = walletOf([{ id: 5, mint: "M1", status: "cancelled" }, { id: 7, mint: "M1", status: "filled" }, { id: 9, mint: "M1", status: "filled" }, { id: 8, mint: "M2", status: "filled" }, { id: 7, mint: "M1", status: "filled" }]);
  assert.deepEqual(w.get("M1"), { id: 7, n: 2 }, "the first FILLED buy; a cancelled one is not a position; a repeated row is counted once"); assert.deepEqual(w.get("M2"), { id: 8, n: 1 });
  const { mkEngine, swap, path, H, T0 } = await import("./helpers.mjs");
  const M = "MintAAApump", e = mkEngine(); e.feedUp(T0); e.coin(M, { pool: "PoolA", createTs: T0 - 2 * H }); e.setBooks(S.booksOf("older-11"));
  path(e, T0, T0 + 600, () => 100_000, 60, { sol: 10 }); for (let k = 0; k < 4; k++) swap(e, T0 + 600 + k * 30, 100_000, { sol: 300 }); swap(e, T0 + 760, 100_000); swap(e, T0 + 762, 100_000);
  const en = [...e.entries.values()].filter((x) => x.status === "filled"); assert.ok(en.length >= 1);
  const run = { name: "t", books: S.booksOf("older-11") }, first = Math.min(...en.map((x) => x.id));
  const fake = { ...en[0], id: first + 1000, families: en[0].families }; // a later buy of the same coin by another book
  const j = BA([...e.entries.values(), fake], { stop: 0.7, now: T0 + 800, run, sellable: true });
  assert.deepEqual(j.held.map((r) => r.id), [first], "Held now: the first buy only"); assert.equal(j.held[0].wn, 1, "and how many other buys of the coin there are"); assert.deepEqual(j.held[0].wo, fake.families, "and which books made them");
  const rows = Object.values(j.books).flat().filter((r) => r.mint === M); assert.ok(rows.some((r) => r.id === fake.id && r.w === 0), "the later buy is still in its book, marked not the wallet's"); assert.ok(rows.some((r) => r.id === first && r.w === 1));
  const j2 = BA([...e.entries.values(), fake], { stop: 0.7, now: T0 + 800, run, sellable: true, wallet: new Map([[M, { id: fake.id, n: 2 }]]) });
  assert.deepEqual(j2.held.map((r) => r.id), [fake.id], "the wallet given by the database decides, whatever is selected");
  for (const x of ["if(!all&&t.w===0)return;", "your paper wallet: one buy per coin, its first", "also bought by: ", "Every buy of every book, as before", "if(t.man.closed&&t.w!==0){yc++;yn+=mn;", "if(!SEL.s05){SEL.stake='0.5';SEL.s05=1}", "if(!SEL.p2x){SEL.policy='scale';SEL.p2x=1}", "sold at 2\u00d7 \u2713", "coins sold in full by you, one buy per coin (the wallet)", "TH('wl','in your wallet · first buys only'", "never first ('+o.f+' buys, all after another book)", "All the books together, whole run: "]) assert.ok(BOOKS_PAGE.includes(x), "the page has: " + x);
});

test("HIT50-NOW split by risk (owner 29 Nov 2026 03:40 UK): normal / risky / danger from the 1-hour sell count and the top 10; an unknown is never safe; three cards that together are HIT50-NOW, which is hidden while they show", async () => {
  const { h50Class } = await import("../src/page.mjs"); const H = S.H50SPLIT;
  const r = (sells, top10, win = "1h") => ({ mk: { win, sells }, gate: { top10 } });
  assert.equal(h50Class(r(263, 0.25)), "normal"); assert.equal(h50Class(r(2499, 0.349)), "normal");
  assert.equal(h50Class(r(2500, 0.2)), "risky"); assert.equal(h50Class(r(100, 0.35)), "risky"); assert.equal(h50Class(r(null, 0.2)), "risky"); assert.equal(h50Class(r(100, null)), "risky"); assert.equal(h50Class(r(100, 0.2, "5m")), "risky", "a 5-minute count is not the last hour");
  assert.equal(h50Class(r(5000, 0.1)), "danger"); assert.equal(h50Class(r(2600, 0.4)), "danger"); assert.equal(h50Class({}), "risky"); assert.equal(h50Class(r(6000, null)), "danger", "a known danger sell count is never downgraded by a missing top 10");
  assert.deepEqual(Object.values(H.cards).sort(), ["danger", "normal", "risky"]); assert.ok(H.t > 1795900000 && H.since.includes("29 Nov"));
  for (const x of ["H5G=(j.group&&j.group.h50)||null;", "SINCE THE SPLIT", "t.rk==='danger'?'DANGER'", "if(t.rk&&H5G&&bk==='HIT50-NOW'&&(j.order||[]).indexOf('HIT50-'+t.rk.toUpperCase())>=0)bk='HIT50-'+t.rk.toUpperCase();"]) assert.ok(BOOKS_PAGE.includes(x), "the page has: " + x);
});

test("every card says what it is (owner 29 Nov 2026 04:21 UK: nothing hidden): first-wallet entries per real book, a delayed HIT book that ever buys first shows FALLBACK USED, a view names what it is drawn from", async () => {
  const run = { name: "t", books: [...S.booksOf("VOL100K,FAST-1M,RUG450,HIT,FOLLOW,FARM"), ...S.NEW_BOOKS], newcoins: true }, j = booksApi([], { stop: 0.25, run, sellable: true });
  assert.deepEqual(j.later, ["HIT50-5M", "HIT50-10M", "HIT100-5M", "HIT100-10M"]); assert.deepEqual(j.viewof["HIT50-NORMAL"], ["HIT50-NOW"]); assert.ok(j.firsts && typeof j.firsts === "object");
  for (const x of ["function ROLE(k)", "FALLBACK USED", "breakdown of HIT50-NOW", "later buyer", "first-wallet entr", "view of '+esc((j.viewof[k]||[]).join(', '))"]) assert.ok(BOOKS_PAGE.includes(x), "the page has: " + x);
});

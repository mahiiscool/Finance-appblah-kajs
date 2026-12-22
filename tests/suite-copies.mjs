// The copy saved on the phone, updates that never mix versions, the app open twice, purchases that already changed a balance, screenshots, and bill types left behind.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { start, ev, nav, check, click, text, saved, fresh, finish, day, today, sleep } from './cdp.mjs';
const C = createRequire(import.meta.url)('../core.js');
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Item ' + id, account: 'chk', source: 'manual' }, extra || {});
const acc = () => [{ id: 'chk', name: 'Checking', type: 'checking', balance: 100 }, { id: 'c1', name: 'Quicksilver', type: 'card', balance: 50 }];
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, extrasV: 2, extras: {}, trackV: 1, askInit: true, accounts: acc(), lastAccount: 'chk', expenses: [X('old', day(-60), 5)] }, extra || {});
const is = (got, want, msg) => check(JSON.stringify(got) === JSON.stringify(want), msg + (JSON.stringify(got) === JSON.stringify(want) ? '' : ' ' + JSON.stringify(got)));
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

// 1. Every file carries the newest version, or phones would never get it
const top = Math.max(...JSON.parse(read('changelog.json')).map((x) => x.v));
for (const f of ['sw.js', 'index.html', 'styles.css', 'core.js', 'app.js']) check(read(f).includes('money-v' + top), f + ' carries version ' + top + ' (node tests/set-version.mjs fixes it)');

await start();
// 2. Updates: an update with an old file in it waits, a whole one goes in, and the app opens with no internet
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let mode = 'now', hits = 0;
const srv = http.createServer((q, r) => {
  if (mode === 'off') { r.destroy(); return; }
  hits++; let p = new URL(q.url, 'http://x').pathname; if (p === '/') p = '/index.html'; const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  let b = fs.readFileSync(f);
  if (mode !== 'now' && !(mode === 'half' && p === '/app.js') && /\.(js|css|html|json)$/.test(p)) b = b.toString().replace('money-v' + top, 'money-v999').replace(`"v": ${top},`, '"v": 999,');
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'text/plain', 'Cache-Control': 'max-age=600' }); r.end(b);
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const url = `http://127.0.0.1:${srv.address().port}/index.html`;
const ver = () => ev(`Promise.all([Core.VERSION, fetch('app.js').then((r) => r.text()).then((t) => t.match(/money-v\\d+/)[0]), document.querySelector('meta[name=version]').content, caches.keys().then((k) => k.join())])`);
const old = 'money-v' + top, look = () => ev(`navigator.serviceWorker.getRegistration().then((r) => r.update()).catch(() => {})`);
await nav(url); await sleep(1000); await nav(url); is(await ver(), [old, old, old, old], 'the whole app is saved as one version');
mode = 'half'; await look(); await sleep(1200); await nav(url); is(await ver(), [old, old, old, old], 'an update with an old file in it is not used');
mode = 'new'; await look(); await sleep(1500); await nav(url); is(await ver(), Array(4).fill('money-v999'), 'once every file is new, the next open has the new version, all of it');
mode = 'off'; await nav(url + '?x=1'); is((await ver())[0], 'money-v999', 'it opens with no internet'); check((await text()).length > 50, 'and shows the first screen'); srv.close();

// 3. Open twice: this copy picks up what the other one saved, and saving here keeps it
await fresh(base());
await ev(`(async()=>{const s=await Vault.unlockAuto(); s.expenses.push(${JSON.stringify(X('other', today, 12.34))}); await Vault.save(s); new BroadcastChannel('money').postMessage('saved');})()`); await sleep(400);
await click('.tabbar [data-t=home]'); check(/12\.34/.test(await text()), 'a purchase logged in the other copy shows up here');
await click('[data-act=add]'); await ev(`(()=>{const f=document.querySelector('#sheet form'); f.elements.amount.value='7'; f.elements.cat.value='food'; f.requestSubmit();})()`);
let S = await saved(); check(S.expenses.some((e) => e.id === 'other') && S.expenses.some((e) => e.amount === 7), 'saving here keeps what the other copy logged');

// 4. A purchase that already changed a balance still does after you edit it, with balances off, or turned on again later
const editNote = async (amt) => { await ev(`(()=>{const b=document.createElement('button'); b.dataset.act='editExp'; b.dataset.id='b'; document.querySelector('.screen').append(b); b.click(); const f=document.querySelector('#sheet form'); f.elements.note.value='New name'; f.elements.amount.value='${amt}'; f.requestSubmit();})()`); return (await saved()).accounts.map((a) => a.balance); };
for (const [name, extra] of [['off', { extras: { cards: false } }], ['on again later', { extras: { cards: true }, autoBal: true, balSince: today }]]) {
  const st = () => base(Object.assign({ expenses: [X('b', day(-9), 20, { account: 'c1', bal: { id: 'c1', d: 20 } })] }, extra));
  await fresh(st()); is(await editNote('20'), [100, 50], 'balances ' + name + ': a new note does not change the card');
  is(await editNote('25'), [100, 55], 'balances ' + name + ': a higher price adds only the difference');
}

// 5. Screenshots
const shot = (t) => C.parseOcr(t, [{ match: 'aldi', cat: 'food' }], '2026-12-22').map((r) => [r.date, r.desc, r.amount, r.refund]);
is(shot('Current balance $1,234.56\nAvailable credit $3,000.00\nDec 18, 2026\nALDI 7001 $20.11\nTARGET -$5.00\nYesterday\nCHIPOTLE $12.40\nTotal $30.00'), [['2026-12-18', 'ALDI 7001', 20.11, false], ['2026-12-18', 'TARGET', 5, true], ['2026-12-21', 'CHIPOTLE', 12.4, false]], 'a card screen: balances and totals are skipped, a minus is a refund');
is(shot('Today\nALDI\nGrocery\n-$20.11\nVENMO -$5.00\nPAYROLL +$300.00\n12/17 SHELL OIL -$30.00 $812.20'), [['2026-12-22', 'ALDI', 20.11, false], ['2026-12-22', 'VENMO', 5, false], ['2026-12-22', 'PAYROLL', 300, true], ['2026-12-17', 'SHELL OIL', 30, false]], 'a checking screen: a minus is spending, a plus is money in, and names above the amount are used');

// 6. A deleted bill takes the type it made with it, but never one with payments
await fresh(base({ bills: [] })); const cats = (await saved()).cats.length; await ev('window.confirm=()=>true');
const addBill = async () => { await click('.tabbar [data-t=more]'); await click('[data-act=openMore][data-v=bills]'); await click('[data-act=addBill]'); await ev(`(()=>{const f=document.querySelector('#sheet form'); f.elements.name.value='Storage'; f.elements.amount.value='30'; f.elements.cat.value='__new'; f.requestSubmit();})()`); };
await addBill(); check((await saved()).cats.length === cats + 1, 'a new bill makes its own type');
await click('[data-act=editBill]'); await click('#sheet [data-act=delBill]'); S = await saved(); check(S.cats.length === cats && !S.bills.length, 'deleting it takes the type away');
await addBill(); await click('[data-act=billPaid]'); check((await saved()).expenses.length === 2, 'the bill is checked off'); await click('[data-act=editBill]'); await click('#sheet [data-act=delBill]'); S = await saved(); check(S.cats.length === cats + 1 && S.expenses.length === 2, 'a type with a payment stays');

// 7. Same day purchases list the last one logged first, wherever they show
await fresh(base({ expenses: [X('z', today, 1), X('a', today, 2), X('m', today, 3)] }));
const order = (sel) => ev(`(document.querySelector('${sel}').textContent.match(/Item \\w/g) || []).join()`);
await click('.tabbar [data-t=budget]'); is(await order('.screen'), 'Item m,Item a,Item z', 'the week lists the last one first');
await click('[data-act=bview][data-v=hist]'); is(await order('#histlist'), 'Item m,Item a,Item z', 'so does the history');
await click('.tabbar [data-t=more]'); await click('[data-act=openMore][data-v=recap]'); is(await order('.rlist'), 'Item m,Item a,Item z', 'so does the report');

// 8. The phone cut the app off from its saved data while it was in the background: coming back opens it again, so saving works
const back = (broken) => ev(`(()=>{window.before=1; ${broken ? "IDBDatabase.prototype.transaction=()=>{throw new DOMException('Connection to Indexed Database server lost','InvalidStateError')};" : ''} document.dispatchEvent(new Event('visibilitychange'));})()`);
await fresh(base()); await back(false); await sleep(800); check(await ev('window.before === 1'), 'coming back normally changes nothing');
await back(true); await sleep(1500); check(await ev(`window.before === undefined && document.body.textContent.includes('Spending money this week')`), 'a lost connection to the saved data fixes itself');
finish();

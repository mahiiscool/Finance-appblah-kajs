// The Dec 22 2026 bug hunt (version 71): yearly costs and General savings, a first partial month, autopay and small purchases,
// setup leftovers, balances that follow savings, starting over, and opening the app on a connection that never answers.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { start, ev, send, nav, check, click, text, toastText, saved, fresh, setVal, finish, sleep } from './cdp.mjs';
const X = (id, date, amount, cat, extra) => Object.assign({ id, date, amount, cat: cat || 'food', note: 'Item ' + id, account: 'chk', source: 'manual' }, extra || {});
const P = (id, date, amount) => ({ id, date, amount, v: 2, goals: [] });
let now = '', script = null;
const at = async (d) => {
  now = d; if (script) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script });
  const src = `(() => { const O = Date, b = new O('${d}T12:00:00').getTime() - O.now(); window.Date = class extends O { constructor(...a) { if (a.length) super(...a); else super(O.now() + b); } static now() { return O.now() + b; } }; window.confirm = (m) => { window.asked = m; return true; }; })()`;
  script = (await send('Page.addScriptToEvaluateOnNewDocument', { source: src })).result.identifier;
};
const reload = async (d) => { await saved(); await at(d); const u = await ev('location.href'); await nav(u); await sleep(400); };
const bud = (o) => ({ school: Object.assign({ amounts: { gas: 100 }, foodWeek: 60, income: 1300, savings: { mom: 0, trip: 0, gen: 0 } }, o || {}), summer: { amounts: { gas: 100 }, foodWeek: 60, pay: 0, freq: 'biweekly', savings: { mom: 0, trip: 0, gen: 0 } } });
const goals = (gen, o) => Object.assign({ mom: { name: 'Payback', target: 0, contribs: [] }, ins: { name: 'Insurance', target: 0, contribs: [] }, trip: { name: 'Trip', target: 0, contribs: [] }, gen: { name: 'General savings', target: 0, contribs: gen ? [{ id: 'g0', date: '2027-01-02', amount: gen, note: '' }] : [] } }, o || {});
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: now, mode: 'school', payFreq: 'biweekly', bills: [], askInit: true, extrasV: 2, extras: {}, trackV: 1, handSince: '2026-12', handAuto: '2026-12',
  leftover: { start: '2027-02', before: 0, moved: {} }, overCarry: true, overCarryInit: true, overSince: '2027-01-03', crossSince: '2026-12-20', budget: bud(), goals: goals(500), expenses: [X('old', '2027-01-15', 5)] }, extra);
const flat = async () => (await text()).replace(/\s+/g, ' ');
const card = (label) => ev(`(() => { const c = [...document.querySelectorAll('.screen .card')].find((x) => { const l = x.querySelector('.label'); return l && l.textContent === ${JSON.stringify(label)}; }); return c ? c.textContent.replace(/\\s+/g, ' ') : ''; })()`);
const fill = (o) => ev(`(()=>{const f=document.querySelector('#sheet form'); const o=${JSON.stringify(o)}; Object.keys(o).forEach(k=>{const e=f[k]; if (e.type==='checkbox') e.checked=o[k]; else e.value=o[k];});})()`);
const send1 = () => click('#sheet button[type=submit]');
const tab = (t) => click(`.tabbar [data-t=${t}]`);
const more = async (v) => { await tab('more'); await click(`[data-act=openMore][data-v=${v}]`); };
const gen = async () => { await tab('goals'); return card('General savings'); };
const bal = (S, id) => S.accounts.find((a) => a.id === id).balance;
await start();

// 1. A yearly cost paid before it was all set aside: the rest leaves General savings
await at('2027-03-10');
const yr = (o) => Object.assign({ id: 'y1', name: 'Car registration', amount: 120, due: '2027-03-20', repeat: true, saved: [{ id: 's1', date: '2027-02-10', amount: 40 }] }, o || {});
await fresh(base({ yearly: [yr()], paychecks: [P('p1', '2027-02-05', 1300)] }));
check(/\$500\.00/.test(await gen()), 'General savings starts at 500');
await more('yearly'); await click('[data-act=yrPay]'); await send1();
check(/\$80\.00 more than you set aside came from savings/.test(await toastText()), 'it says 80 came from savings');
let c = await gen(); check(/\$420\.00/.test(c) && /\$80\.00 for yearly costs you had not fully set aside/.test(c), 'and General savings goes down by 80');
let S = await saved(); const pay = S.expenses.find((e) => e.fromYearly === 'y1');
// changing the amount of that payment changes what came from savings, never leaves the pot below zero
await ev(`document.querySelector('.tabbar [data-t=budget]').click()`); await click('[data-act=bview][data-v=hist]');
await click(`[data-act=editExp][data-id="${pay.id}"]`); await fill({ amount: '150' }); await send1();
check(/\$390\.00/.test(await gen()), 'the payment was really 150, so 110 came from savings');
S = await saved(); check(Math.abs(S.yearly[0].saved.reduce((t, x) => t + x.amount, 0) - 150) < 0.005 && S.yearly[0].from === S.yearly[0].saved.length, 'the yearly cost sits at zero, ready for next year');
await tab('budget'); await click('[data-act=bview][data-v=hist]'); await click(`[data-act=editExp][data-id="${pay.id}"]`); await fill({ amount: '30' }); await send1();
check(/\$500\.00/.test(await gen()), 'a payment of 30 needed nothing from savings');
await tab('budget'); await click('[data-act=bview][data-v=hist]'); await click(`[data-act=editExp][data-id="${pay.id}"]`); await click('#sheet [data-act=delExp]');
S = await saved(); check(S.yearly[0].due === '2027-03-20' && S.yearly[0].saved.length === 1 && /\$500\.00/.test(await gen()), 'deleting the payment puts everything back');

// 2. Taking money back out has a button, and an amount below what is there only
await more('yearly'); await click('[data-act=yrSave]');
await ev(`document.querySelector('#yd_out').checked=true`); await fill({ amount: '15' }); await send1();
S = await saved(); check(S.yearly[0].saved[1].amount === -15 && /taken back/.test(await toastText()), 'Take back out works with no minus sign');
await click('[data-act=yrSave]'); await ev(`document.querySelector('#yd_out').checked=true`); await fill({ amount: '99' }); await send1();
check(/more than you have/.test(await toastText()), 'it never takes out more than there is'); await click('#sheet [data-act=closeSheet]');

// 3. Deleting a yearly cost: the money goes to General savings and the closed month stays closed
await fresh(base({ yearly: [yr({ due: '2027-08-01' })], paychecks: [P('p1', '2027-02-05', 1300)], leftover: { start: '2027-02', before: 0, moved: { '2027-02': 1260 } }, goals: goals(500, {}) }));
check(!/February left|February 2027 left/.test(await flat()), 'February is closed');
await more('yearly'); await click('[data-act=yrSheet][data-id=y1]'); await click('#sheet [data-act=yrDel]');
check(/\$40\.00 you set aside goes to General savings/.test(await ev('window.asked')), 'deleting says where the money goes');
check(/\$540\.00/.test(await gen()), 'General savings gets the 40');
await tab('home'); check(!/February/.test(await card('To do')), 'and nothing asks to move it a second time');
// one that was already paid from
await fresh(base({ yearly: [yr({ saved: [{ id: 's1', date: '2027-02-10', amount: 40 }, { id: 'cv', date: '2027-03-01', amount: 80, note: 'Covered from savings' }, { id: 's2', date: '2027-03-05', amount: 10 }], from: 2, due: '2028-03-20' })], expenses: [X('yp', '2027-03-01', 120, 'other', { fromYearly: 'y1', yr: { cover: 'cv', due: '2027-03-20', amount: 120, from: 0, next: '2028-03-20' } })] }));
check(/\$420\.00/.test(await gen()), 'before: 500 minus the 80 it covered');
await more('yearly'); await click('[data-act=yrSheet][data-id=y1]'); await click('#sheet [data-act=yrDel]');
check(/\$430\.00/.test(await gen()), 'after: only the 10 that was still set aside comes back');
S = await saved(); check(S.expenses[0].paidFromSavings && !S.expenses[0].fromYearly, 'the old payment still comes out of exactly one place');

// 4. With Card balances on, money moved to savings moves the balances, and undoing it moves them back
const acc = [{ id: 'chk', name: 'Checking', type: 'checking', balance: 1000 }, { id: 'sav', name: 'Savings', type: 'savings', balance: 200 }];
await fresh(base({ extras: { cards: true }, autoBal: true, balSince: '2027-03-01', accounts: acc, yearly: [yr({ due: '2027-05-20', saved: [] })], budget: bud({ savings: { mom: 0, trip: 0, gen: 130 } }) }));
await more('yearly'); await click('[data-act=yrAll]'); S = await saved();
check(bal(S, 'chk') === 940 && bal(S, 'sav') === 260, 'I set it all aside moves 60 from checking to savings');
await tab('home'); await click('[data-act=paycheck]'); await fill({ amount: '600' }); await setVal('#sheet input[name=amount]', '600', 'input'); await fill({ toChk: true, toGoals: true }); await send1();
S = await saved(); const moved = S.goals.gen.contribs.filter((x) => x.fromPay).reduce((t, x) => t + x.amount, 0);
check(moved > 0 && Math.abs(bal(S, 'chk') - (1540 - moved)) < 0.005 && Math.abs(bal(S, 'sav') - (260 + moved)) < 0.005, 'the savings part of a paycheck does too');
await tab('budget'); await click('[data-act=bview][data-v=month]'); await click('[data-act=delPay]');
S = await saved(); check(bal(S, 'chk') === 940 && bal(S, 'sav') === 260, 'deleting the paycheck puts both back');

// 5. Something small of the same type does not cancel an autopay bill. Close to the bill does.
const gym = { id: 'bg', name: 'Gym', amount: 25, day: 20, cat: 'gym', auto: true, autoSince: '2027-01', asked: true };
for (const [amt, want] of [[10, 2], [24, 1]]) {
  await at('2027-03-10'); await fresh(base({ bills: [gym], budget: bud({ amounts: { gas: 100, gym: 25 } }), expenses: [X('g1', '2027-01-20', 25, 'gym', { billId: 'bg' }), X('g2', '2027-02-20', 25, 'gym', { billId: 'bg' }), X('sn', '2027-03-05', amt, 'gym')] }));
  await reload('2027-03-21'); S = await saved();
  check(S.expenses.filter((e) => e.cat === 'gym' && e.date >= '2027-03-01').length === want, amt + ' logged at the gym ' + (want === 2 ? 'does not stop the 25 autopay' : 'is the gym bill, so autopay does not count it again'));
}

// 6. Someone new who starts on the 20th: tracking starts with the first full month, and the 1st does not nag about the old one
await at('2027-03-20'); await fresh({ persona: 'blank' });
S = await saved(); check(S.leftover.start === '2027-04', 'starting on the 20th tracks from the next month');
await click('#sheet [data-act=setupSkip]'); await sleep(700); if (await ev(`!!document.querySelector('#sheet [data-act=tourEnd]')`)) await click('#sheet [data-act=tourEnd]');
await tab('home'); check(!/on track to save/.test(await flat()), 'no on track number for a month that is only partly logged');
await reload('2027-04-01'); check(!/Close out March/.test(await flat()), 'the 1st does not ask to close out the partial month');
await at('2027-03-03'); await fresh({ persona: 'blank' }); S = await saved(); check(S.leftover.start === '2027-03', 'starting in the first week still tracks this month');
// People who already use the app keep the start they had.
await at('2027-03-20'); await fresh(base()); S = await saved(); check(S.leftover.start === '2027-02', 'an existing start never moves');

// 7. Add a bill in setup, left empty, leaves nothing behind
await fresh({ persona: 'blank', bills: [] });
for (let i = 0; i < 6 && !(await ev(`!!document.querySelector('#sheet [data-act=wizAddBill]')`)); i++) await send1();
await click('#sheet [data-act=wizAddBill]'); check((await saved()).bills.length === 1, 'Add a bill shows an empty bill');
await send1(); check((await saved()).bills.length === 0, 'an empty New bill is not kept');
// goal amounts are whole cents
await fill({ sv_gen: '33.335', gt_trip: '100.555' }); await send1(); S = await saved();
check(S.budget.school.savings.gen === 33.34 && S.goals.trip.target === 100.56, 'goal amounts are whole cents');

// 8. January: the Savings card names the year it shows
await at('2028-01-05'); await fresh(base({ leftover: { start: '2027-12', before: 0, moved: { '2027-12': 100 } }, paychecks: [P('p', '2027-12-10', 100)], expenses: [X('d', '2027-11-10', 5)] }));
await tab('home'); let sv = await card('Savings'); check(/In 2027/.test(sv) && !/This year/.test(sv), 'in January it says In 2027, not This year');

// 9. Starting over with a blank budget leaves finished weeks and months alone
await at('2027-03-10');
await fresh(base({ monthNotes: { '2027-02': { mode: 'school', freq: 'biweekly', pay: 1300, amounts: { gas: 100 } } }, fwHist: { school: [{ until: '2027-02-07', v: 45 }] } }));
await ev(`(()=>{const b=document.createElement('button'); b.dataset.act='setupNew'; document.querySelector('.screen').append(b); b.click();})()`);
S = await saved(); check(S.budget.school.foodWeek === 0 && JSON.stringify(S.fwHist.school) === '[{"until":"2027-02-07","v":45},{"until":"2027-03-07","v":60}]', 'past weeks keep their 45 and 60 limits');
check(S.extrasV === 2 && S.handSince === '2026-12' && !!S.monthNotes && !S.extras.ious && !S.extras.cards, 'rules and notes for past months stay, and no extra turns itself on');

// 10. A redraw never swaps a button out between pressing and letting go
await fresh(base()); await more('import');
await ev(`(()=>{const t=document.querySelector('#csvfile'); const dt=new DataTransfer(); dt.items.add(new File(['Date,Description,Amount\\n03/08/2027,TARGET,-12.00\\n03/09/2027,ALDI,-20.00\\n'],'a.csv',{type:'text/csv'})); t.files=dt.files; t.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(300);
if (await ev(`!!document.querySelector('form[data-form=csvmap]')`)) await click('form[data-form=csvmap] button[type=submit]');
const spot = (sel) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
const mouse = (type, p) => send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
const tap = async (sel) => { const p = await spot(sel); await mouse('mousePressed', p); await sleep(80); await mouse('mouseReleased', p); await sleep(200); };
await ev(`(()=>{const e=document.querySelector('[data-ri="0"][data-f=amount]'); e.focus(); e.select();})()`); await send('Input.insertText', { text: '13.50' });
await tap('[data-act=impSave]');
S = await saved(); check(S.expenses.some((e) => e.amount === 13.5) && S.expenses.some((e) => e.amount === 20), 'fix an amount on the import screen, then Save works on the first tap');
await more('budgetEdit'); await ev(`(()=>{const e=document.querySelector('[data-path$="amounts.gas"]'); e.focus(); e.select();})()`); await send('Input.insertText', { text: '90' });
await tap('.tabbar [data-t=goals]');
S = await saved(); check(S.budget.school.amounts.gas === 90 && /General savings/.test(await flat()), 'the same for a budget box and a tab');

// 11. Small ones: refunds in Trends, a card plan made after its due day, IOU checks while Trackers is off
await fresh(base({ expenses: ['2026-09', '2026-10', '2026-11'].map((m, i) => X('a' + i, m + '-02', 50, 'gas')).concat(['2026-12', '2027-01', '2027-02'].map((m, i) => X('b' + i, m + '-05', -20, 'shop'))) }));
await more('trends'); check(!/Infinity|NaN/.test(await flat()), 'more refunds than purchases never shows Infinity');
await fresh(base({ extras: { cards: true }, accounts: acc.concat({ id: 'cc', name: 'Visa', type: 'card', balance: 300, dueDay: 2, plan: 'payoff', payStart: '2027-03', payMonths: 6, planAt: '2027-03-10' }), ious: [{ id: 'i', person: 'Sam', dir: 'owedToMe', amount: 10, date: '2027-01-01', payments: [{ date: '2027-01-02', amount: 30 }] }] }));
c = await flat(); check(!/payment is due since/.test(c), 'a due day from before the plan is not overdue'); check(!/Check my numbers found/.test(c), 'IOU notes are not checked while Trackers is off');

// 12. A connection that never answers: the app opens from the copy on the phone
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let stuck = false; const held = [];
const srv = http.createServer((q, r) => { if (stuck) { held.push(r); return; } let p = new URL(q.url, 'http://x').pathname; if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const url = `http://127.0.0.1:${srv.address().port}/index.html`;
await nav(url); await sleep(1200); await nav(url); check(await ev('!!navigator.serviceWorker.controller'), 'the offline copy is ready');
await ev('window.before = 1'); stuck = true; send('Page.reload'); let opened = false; const t0 = Date.now();
while (Date.now() - t0 < 12000 && !opened) { await sleep(500); try { opened = await Promise.race([ev(`!window.before && !!document.querySelector('#app') && document.querySelector('#app').textContent.length > 10`), sleep(400).then(() => false)]); } catch (e) { /* the page is still loading */ } }
check(opened, 'it opens even when the internet never answers'); held.forEach((r) => r.destroy()); srv.close();
finish();

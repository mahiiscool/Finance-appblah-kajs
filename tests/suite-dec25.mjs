// The Dec 25 2026 bug hunt (version 74): cancelled bills, two bills at the same price, a typed month total, buying exactly what is left,
// weeks where money came back or that start below zero, bills on the last day of a month in a bank file, and boxes left empty.
import { start, ev, send, nav, check, click, text, saved, fresh, setVal, finish, sleep } from './cdp.mjs';
const X = (id, date, amount, cat, extra) => Object.assign({ id, date, amount, cat: cat || 'food', note: 'Item ' + id, account: 'chk', source: 'manual' }, extra || {});
const P = (id, date, amount) => ({ id, date, amount, v: 2, goals: [] });
let now = '', script = null;
const at = async (d) => {
  now = d; if (script) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script });
  const src = `(() => { const O = Date, b = new O('${d}T12:00:00').getTime() - O.now(); window.Date = class extends O { constructor(...a) { if (a.length) super(...a); else super(O.now() + b); } static now() { return O.now() + b; } }; window.confirm = () => true; })()`;
  script = (await send('Page.addScriptToEvaluateOnNewDocument', { source: src })).result.identifier;
};
const bud = (o) => ({ school: Object.assign({ amounts: { gas: 150 }, foodWeek: 60, income: 1300, savings: { mom: 0, trip: 0, gen: 0 } }, o || {}), summer: { amounts: { gas: 150 }, foodWeek: 60, pay: 0, freq: 'biweekly', savings: { mom: 0, trip: 0, gen: 0 } } });
const acc = () => [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: 1000 }, { id: 'c1', name: 'Card', last4: '', type: 'card', balance: 0 }];
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: now, mode: 'school', payFreq: 'biweekly', bills: [], askInit: true, billsTidy: true, extrasV: 2, extras: {}, trackV: 1, handSince: '2026-12', handAuto: '2026-12', accounts: acc(), lastAccount: 'chk',
  leftover: { start: '2027-01', before: 0, moved: {} }, overCarry: true, overCarryInit: true, overSince: '2027-01-03', crossSince: '2026-12-20', budget: bud(), paychecks: [P('p1', '2027-03-04', 600)], expenses: [X('old', '2027-01-15', 5)] }, extra || {});
const card = (label) => ev(`(() => { const c = [...document.querySelectorAll('.screen .card')].find((x) => { const l = x.querySelector('.label'); return l && l.textContent === ${JSON.stringify(label)}; }); return c ? c.textContent.replace(/\\s+/g, ' ') : ''; })()`);
const tab = (t) => click(`.tabbar [data-t=${t}]`);
const more = async (v) => { await tab('more'); await click(`[data-act=openMore][data-v=${v}]`); };
const onTrack = async () => { await tab('home'); return ((await card('Savings')).match(/on track to save(\$[\d,.]+\d( short)?)/) || [])[1]; };
await start(); await at('2027-03-10');

// 1. Cancelling a subscription that already came out this month does not hide the ones still to come
const sub = (id, name, amount, d) => ({ id, name, amount, day: d, cat: 'subs', auto: true, autoSince: '2027-03', reviewed: '2026-10-01', asked: true });
await fresh(base({ bills: [sub('a', 'Netflix', 10, 5), sub('b', 'Spotify', 13, 20)] }));
const was = await onTrack(); await more('bills'); await click('[data-act=subCancel][data-id=a]');
const is = await onTrack(); check(was && was === is, `cancelling a sub you already paid changes nothing this month (${was}, then ${is})`);
// the same bill added back by hand still counts once
await fresh(base({ bills: [{ id: 'n2', name: 'Netflix', amount: 10, day: 5, cat: 'subs', added: '2027-03-10', asked: true, reviewed: '2027-03-10' }], expenses: [X('n', '2027-03-05', 10, 'subs', { note: 'Netflix', billId: 'gone', source: 'bill' })] }));
const once = await onTrack(); await more('bills'); await click('[data-act=billPaid][data-id=n2]'); check(once === await onTrack(), 'a bill added back by hand is not planned a second time');

// 2. Two subscriptions at the same price: a cancelled one never stands in for the other
await fresh(base({ bills: [sub('h', 'Hulu', 10, 8)], expenses: [X('n', '2027-03-05', 10, 'subs', { note: 'Netflix', billId: 'gone', source: 'bill', autoPay: true, autoMk: '2027-03' })] }));
let S = await saved(); check(S.expenses.length === 2 && S.expenses.some((e) => e.billId === 'h' && e.note === 'Hulu'), 'Hulu still counts after cancelling Netflix at the same price');

// 3. Deleting a paycheck brings back the month total it replaced
await fresh(base({ incomeFix: { '2027-03': 900 } }));
await tab('home'); await click('[data-act=paycheck]'); await setVal('#sheet input[name=amount]', '550', 'input'); await click('#sheet button[type=submit]');
S = await saved(); check(S.incomeFix['2027-03'] === undefined, 'more paychecks than the typed total: the paychecks count');
const pid = S.paychecks.find((p) => p.amount === 550).id; await tab('budget'); await click('[data-act=bview][data-v=month]'); await click(`[data-act=delPay][data-id="${pid}"]`);
S = await saved(); check(S.incomeFix['2027-03'] === 900, 'deleting that paycheck puts the 900 back');

// 4. Buying exactly what is left is not over budget
await fresh(base({ expenses: [X('g', '2027-03-02', 128.9, 'gas')] }));
await more('afford'); await setVal('select[name=cat]', 'gas'); await setVal('input[name=price]', '21.10', 'input');
let tx = await text(); check(/It fits/.test(tx) && !/over budget/.test(tx), 'exactly what is left of gas fits');

// 5. Money coming back in a quiet week says back, everywhere it shows
await fresh(base({ expenses: [X('o', '2027-03-01', 30), X('r', '2027-03-08', -20)] }));
let c = await card('Spending money this week'); check(/\$20\.00 back/.test(c) && !/\$20\.00 of \$60\.00 spent/.test(c), 'a week with only a refund does not look like spending');
await more('recap'); c = await card('Total spent'); check(/^Total spent\$20\.00 back/.test(c), 'the report says back too');
await ev(`window.shared=''; navigator.share=(o)=>{window.shared=o.text; return Promise.resolve();}`); await click('[data-act=shareReport]');
tx = await ev('window.shared'); check(/Spent: \$20\.00 back/.test(tx) && /Food: \$20\.00 back/.test(tx), 'and so does the summary you share');

// 6. A week that starts below zero, and a week spent to the exact dollar
await fresh(base({ expenses: [X('b', '2027-03-02', 135)] }));
c = await card('Spending money this week'); check(/\$15\.00over/.test(c) && /\$0\.00 of \$0\.00 spent/.test(c) && /\$75\.00 taken out/.test(c), 'a big overspend leaves nothing to spend, not 15');
await fresh(base({ expenses: [X('b', '2027-03-08', 60)] }));
c = await card('Spending money this week'); check(!/\$0\.00 over/.test(c) && /all of it/i.test(c), 'spending exactly the limit is not called over');

// 7. A bill on the last day of a month that the bank posts in the next one is a duplicate
await at('2027-04-02');
await fresh(base({ paychecks: [], bills: [{ id: 'rent', name: 'Rent', amount: 400, day: 31, cat: 'phone', auto: true, autoSince: '2027-03', asked: true }] }));
S = await saved(); check(S.expenses.some((e) => e.billId === 'rent' && e.date === '2027-03-31'), 'rent was checked off on Mar 31');
await more('import'); await ev(`(()=>{const i=document.getElementById('csvfile'); const dt=new DataTransfer(); dt.items.add(new File(['Date,Description,Amount\\n04/02/2027,RENT CO,-400.00\\n04/01/2027,TARGET,-9.00\\n'],'b.csv',{type:'text/csv'})); i.files=dt.files; i.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(400);
await click('form[data-form=csvmap] button[type=submit]');
const on = await ev(`[...document.querySelectorAll('.rev [data-f=on]')].map((x)=>x.checked).join()`); check(on === 'false,true', 'the bank posting it on Apr 2 is the same payment (' + on + ')');

// 8. A spending type with its name erased keeps the name it had
await fresh(base()); await more('budgetEdit');
const names = () => ev(`JSON.stringify([...document.querySelectorAll('input[data-path^="cats."]')].map((x)=>x.value))`), before = await names();
await setVal('input[data-path^="cats."]', '  '); await sleep(300); S = await saved();
check(S.cats.every((x) => x.name.trim()) && before === await names(), 'an empty name is not saved');

// 9. Editing a purchase from an account you deleted does not move it to checking
await fresh(base({ extras: { cards: true }, autoBal: true, balSince: '2027-03-01', expenses: [X('z', '2027-03-20', 40, 'food', { account: 'gone', bal: { id: 'gone', d: 40 } })] }));
await tab('budget'); await click('[data-act=bview][data-v=hist]'); await click('[data-act=editExp][data-id=z]'); await setVal('#sheet input[name=note]', 'New note'); await click('#sheet button[type=submit]');
S = await saved(); check(S.expenses[0].note === 'New note' && S.expenses[0].account === 'gone' && S.accounts[0].balance === 1000, 'changing its note leaves checking alone (' + S.accounts[0].balance + ')');

// 10. Tapping outside setup after Add a bill leaves no empty bill behind
await fresh(base()); await tab('more'); await click('[data-act=quickSetup]'); await click('[data-act=setupMahi]');
for (let i = 0; i < 6 && !(await ev(`!!document.querySelector('[data-act=wizAddBill]')`)); i++) await click('#sheet button[type=submit]');
await click('[data-act=wizAddBill]'); await click('#sheet .overlay'); S = await saved();
check(!S.bills.length && !(await ev(`!!document.querySelector('#sheet form')`)), 'no New bill for $0.00 is left');
finish();

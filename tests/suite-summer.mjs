// A pretend summer: switching in and out in the middle of a month, no weekly limit while following paychecks,
// savings moved on payday, and an early paycheck. The clock is set to a date in 2027 for each part.
import { start, ev, send, check, click, text, saved, fresh, setVal, finish } from './cdp.mjs';
const X = (id, date, amount, cat) => ({ id, date, amount, cat: cat || 'food', note: 'Item ' + id, account: 'chk', source: 'manual' });
const P = (id, date, amount) => ({ id, date, amount, v: 2, goals: [] });
const bud = (s) => ({ school: { amounts: { gas: 150 }, foodWeek: 60, income: 1300, savings: { mom: 0, gen: 0 } }, summer: Object.assign({ amounts: { gas: 150 }, foodWeek: 100, pay: 1500, freq: 'biweekly', savings: { mom: 0, trip: 0, gen: 0 } }, s || {}) });
let now = '', script = null;
const at = async (d) => {
  now = d; if (script) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script });
  const src = `(() => { const O = Date, b = new O('${d}T12:00:00').getTime() - O.now(); window.Date = class extends O { constructor(...a) { if (a.length) super(...a); else super(O.now() + b); } static now() { return O.now() + b; } }; })()`;
  script = (await send('Page.addScriptToEvaluateOnNewDocument', { source: src })).result.identifier;
};
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: now, mode: 'school', payFreq: 'biweekly', bills: [], leftover: { start: '2027-05', before: 0, moved: {} },
  overCarry: true, overCarryInit: true, overSince: '2027-01-03', crossSince: '2026-12-20', budget: bud() }, extra);
const inSummer = [{ mk: '0000-00', mode: 'school' }, { mk: '2027-05', mode: 'summer', d: '2027-05-16' }];
const card = (label) => ev(`(() => { const c = [...document.querySelectorAll('.screen > .card')].find((x) => { const l = x.querySelector('.label'); return l && l.textContent === ${JSON.stringify(label)}; }); return c ? c.textContent : ''; })()`);
const pick = async (m) => { await click('[data-act=modeSheet]'); await click(`#sheet [data-act=modePick][data-m=${m}]`); };
const budgetTab = (v) => click('.tabbar [data-t=budget]').then(() => click(`.seg [data-act=bview][data-v=${v}]`));
await start();

// 1. Back to school: a summer with no weekly limit does not cut the first school week
await at('2027-08-23');
await fresh(base({ mode: 'summer', modeLog: inSummer, paychecks: [P('a', '2027-08-06', 1500), P('b', '2027-08-20', 1500)], expenses: [X('x', '2027-08-10', 400), X('y', '2027-08-17', 380)] }));
await pick('school');
let c = await card('Spending money this week');
check(/\$60\.00left this week/.test(c) && !/taken out/.test(c), 'first week back at school has its full 60');
let S = await saved(); check(S.modeLog.some((x) => x.mode === 'school' && x.d === '2027-08-23'), 'the switch remembers its day');
c = await card('Recent weeks'); check(/\$380\.00/.test(c) && !/over|under/.test(c), 'summer weeks are never over or under');
await budgetTab('month'); c = await card('Savings pull'); check(!/Pay missed|usually about/.test(c), 'the month you change jobs has no usual pay to miss');

// 2. School overspending still carries, as before
await at('2027-05-19');
const may = { paychecks: [P('a', '2027-05-05', 600), P('b', '2027-05-19', 600)], expenses: [X('x', '2027-05-04', 80), X('y', '2027-05-12', 50)] };
await fresh(base(may)); check(/\$50\.00left this week/.test(await card('Spending money this week')), 'in school, May 2 went 20 over and May 9 10 over, so this week is 50');
// 3. Switching in the middle of May keeps the weeks before it
await pick('summer');
c = await card('Recent weeks'); check(/0 of 2 weeks/.test(c) && /\$20\.00 over/.test(c) && /\$10\.00 over/.test(c), 'weeks before the switch keep their school limits');
check(/This paycheck/.test(await text()), 'Home follows the paycheck');
await pick('school'); S = await saved();
check(!S.modeLog.some((x) => x.mk === '2027-05') && /\$50\.00left this week/.test(await card('Spending money this week')), 'switching back the same month undoes it');

// 4. Following paychecks: nothing talks about a weekly limit
await at('2027-06-20');
const june = { mode: 'summer', modeLog: inSummer, paychecks: [P('c', '2027-06-11', 1500)], expenses: [X('x', '2027-06-12', 250), X('y', '2027-06-15', 300)] };
await fresh(base(june));
c = await card('Sunday review'); check(/Last week: \$300\.00/.test(c) && !/over/.test(c), 'Sunday review shows what was spent');
await budgetTab('week'); let t = await text();
check(/No weekly limit/.test(t) && !/spend nothing/.test(t) && !/Cover \$/.test(t) && !/under the limit/.test(t), 'Budget, Week has no limit');
// 5. Turning the weekly limit on starts clean
await click('.tabbar [data-t=home]'); await click('[data-act=summerWeekly]');
check(/\$100\.00left this week/.test(await card('Spending money this week')), 'a weekly limit in summer starts at the full 100');
S = await saved(); check(S.summerWeekSince === '2027-06-20', 'and remembers when it started');

// 6. Savings moved on payday come out of what is left. 200 a month to the trip fund is 92.31 a check.
await fresh(base(Object.assign({}, june, { budget: bud({ savings: { mom: 0, trip: 200, gen: 0 } }), paychecks: [P('o', '2027-06-04', 1500)], expenses: [X('x', '2027-06-20', 100)] })));
await click('[data-act=paycheck]'); await setVal('#sheet [name=amount]', '1500', 'input'); await click('#sheet form button[type=submit]');
c = await card('This paycheck');
check(/\$1,307\.69left of this paycheck/.test(c) && /Moved to savings\$92\.31/.test(c), '1500 minus 100 spent minus 92.31 saved leaves 1307.69');
check(!/a week on spending money so far/.test(c), 'no weekly pace on the first day');
await click('[data-act=payHistory]'); check(/moved \$92\.31 to savings/.test(await text()) && /\$1,400\.00 kept/.test(await text()), 'past paychecks show it as kept');

// 7. A check one day before the payday you typed is that payday
await at('2027-06-11');
await fresh(base(Object.assign({}, june, { nextPay: '2027-06-12', expenses: [] })));
check(/Payday in 14 days/.test(await card('This paycheck')), 'an early check does not make payday tomorrow');
await fresh(base(Object.assign({}, june, { nextPay: '2027-06-24', expenses: [] })));
check(/Payday in 13 days/.test(await card('This paycheck')), 'a payday you typed still counts');

// 8. Afford and the pay reminder
await fresh(base(Object.assign({}, june, { expenses: [X('x', '2027-06-11', 300)], budget: bud({ pay: 0 }) })));
check(/summer pay is not set/.test(await card('This paycheck')), 'asks for summer pay when it is missing');
await click('.screen [data-act=openMore][data-v=afford]'); await setVal('[name=price]', '50', 'input'); t = await ev(`document.querySelector('#affout').textContent`);
check(/This paycheckNow\$1,200\.00 left/.test(t) && !/This week/.test(t), 'Can I afford this uses the paycheck');
finish();

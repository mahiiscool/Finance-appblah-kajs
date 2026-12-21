// Dec 21 full review, part 1: running setup again, bills left off for a month, bills and the monthly budget, bill dates.
import { start, ev, check, click, text, toastText, fresh, finish, saved, setVal, mAgo, today } from './cdp.mjs';
const cur = today.slice(0, 7), lastMk = mAgo(1, 1).slice(0, 7);
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Lunch ' + id, account: 'chk', source: 'manual' }, extra || {});
const bud = (extra) => ({ school: Object.assign({ amounts: { gas: 0, phone: 54 }, foodWeek: 60, income: 1300, savings: { mom: 0, gen: 0 } }, extra), summer: { amounts: { phone: 54 }, foodWeek: 60, pay: 0, freq: 'biweekly', savings: { mom: 0, trip: 0, gen: 0 } } });
const phone = (extra) => Object.assign({ id: 'b1', name: 'Phone', amount: 54, day: null, cat: 'phone', asked: true, added: mAgo(3, 1) }, extra);
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, budget: bud(), bills: [phone()], expenses: [X('ok', today, 10)] }, extra);
const more = async (v) => { await click('[data-act=tab][data-t=more]'); await click(`[data-act=openMore][data-v=${v}]`); };
const flat = async () => (await text()).replace(/\s+/g, ' ');
await start();

// 1. Run setup again never wipes the budget by accident
await fresh(base());
await click('[data-act=tab][data-t=more]'); await click('[data-act=quickSetup]');
let tx = await ev(`document.querySelector('#sheet').textContent`);
check(!/I am Mahi/.test(tx) && /Keep my numbers/.test(tx), 'run setup again offers to keep your numbers');
await ev('window.confirm=()=>false'); await click('#sheet [data-act=setupNew]');
let S = await saved(); check(S.bills.length === 1 && S.budget.school.income === 1300, 'starting over asks first, and saying no keeps everything');
await ev('window.confirm=()=>true'); await click('#sheet [data-act=setupNew]');
S = await saved(); check(S.bills.length === 0 && S.budget.school.income === 0 && S.expenses.length === 1, 'saying yes starts a blank budget and keeps what you logged');

// 2. Going through setup without changing anything changes nothing
{
  const b = bud({ income: 1250 }); b.summer.foodWeek = 100;
  await fresh(base({ budget: b }));
  await click('[data-act=tab][data-t=more]'); await click('[data-act=quickSetup]'); await click('#sheet [data-act=setupMahi]');
  for (let i = 0; i < 3; i++) await click('#sheet button[type=submit]');
  check(/Recurring bills/.test(await ev(`document.querySelector('#sheet h2').textContent`)), 'went through pay, accounts, and spending plan');
  S = await saved();
  check(S.budget.school.income === 1250, 'monthly income stays to the cent (' + S.budget.school.income + ')');
  check(S.budget.summer.foodWeek === 100, 'a different summer weekly amount is kept (' + S.budget.summer.foodWeek + ')');
}

// 3. An autopay bill left off this month is not called late, still to pay, or due
if (+today.slice(8) > 1) {
  await fresh(base({ bills: [phone({ auto: true, autoSince: cur, day: 1 })], autoSkip: { ['b1|' + cur]: true } }));
  tx = await flat();
  check(!/was due .* is not checked off/.test(tx), 'a bill you left off is not nagged as past due');
  check(!/Overdue since/.test(tx), 'and not overdue in Next bill due');
  check(!/\$54\.00 still to pay/.test(tx), 'and not still to pay');
  await more('bills'); check(!(await ev(`!!document.querySelector('.item .t.r')`)) && /Left off this month/.test(await text()), 'bills list shows it left off, not late');
}

// 4. A bill checked off because you logged it yourself says so when you tap it
await fresh(base({ expenses: [X('p', today, 60, { cat: 'phone', note: 'Verizon' })] }));
await more('bills'); await click('[data-act=billPaid][data-id=b1]');
check(/you logged/i.test(await toastText()), 'tapping it explains why it is checked off');
await fresh(base({ bills: [phone({ auto: true, autoSince: cur })], expenses: [X('p', today, 60, { cat: 'phone', note: 'Verizon' })] }));
await more('bills'); await click('[data-act=billPaid][data-id=b1]');
S = await saved(); check(/you logged/i.test(await toastText()) && !(S.autoSkip || {})['b1|' + cur], 'an autopay one does not claim it was unchecked');

// 5. The monthly budget follows a bill down, not only up
await fresh(base());
await more('bills'); await click('[data-act=editBill][data-id=b1]'); await setVal('#sheet input[name=amount]', '40'); await click('#sheet button[type=submit]');
S = await saved(); check(S.budget.school.amounts.phone === 40 && S.budget.summer.amounts.phone === 40, 'a cheaper bill lowers the budget it made (' + S.budget.school.amounts.phone + ')');
await ev('window.confirm=()=>false'); await click('[data-act=editBill][data-id=b1]'); await click('#sheet [data-act=delBill]');
S = await saved(); check(S.bills.length === 1, 'deleting a bill asks first');
await ev('window.confirm=()=>true'); await click('#sheet [data-act=delBill]');
S = await saved(); check(S.bills.length === 0 && S.budget.school.amounts.phone === 0, 'a deleted bill leaves the budget');
{ const b = bud(); b.school.amounts.phone = 80; await fresh(base({ budget: b })); }
await more('bills'); await click('[data-act=editBill][data-id=b1]'); await setVal('#sheet input[name=amount]', '40'); await click('#sheet button[type=submit]');
S = await saved(); check(S.budget.school.amounts.phone === 80, 'a bigger budget you typed yourself stays');

// 6. An autopay payment moved to the last day of the month before still pays this month's bill
{
  const d = mAgo(0, 0);
  await fresh(base({ bills: [phone({ auto: true, autoSince: cur, day: 1 })], expenses: [X('a', d, 54, { cat: 'phone', note: 'Phone', billId: 'b1', source: 'bill', autoPay: true, autoMk: cur })] }));
  S = await saved(); tx = await flat();
  check(S.expenses.length === 1 && /1 of 1 paid/.test(tx) && !/is not checked off/.test(tx), 'paid a day early still counts for this month');
  await more('bills'); await click('[data-act=bnav][data-d="-1"]');
  check(!(await ev(`document.querySelector('[data-act=billPaid][data-id=b1]').checked`)), 'and does not check off the month before');
}

// 7. Checking off a bill in a past month uses its due day
await fresh(base({ bills: [phone({ day: 20 })] }));
await more('bills'); await click('[data-act=bnav][data-d="-1"]'); await click('[data-act=billPaid][data-id=b1]');
S = await saved(); { const e = S.expenses.find((x) => x.billId === 'b1'); check(e && e.date === lastMk + '-20', 'a past month bill lands on its due day (' + (e && e.date) + ')'); }
finish();

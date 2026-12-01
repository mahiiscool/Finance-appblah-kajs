// Less digging: Home asks about bills, budget items with no bill, late bills, and payday. Mahi gets no bill questions.
import { start, ev, sleep, check, click, text, saved, fresh, setVal, finish, day, today, nav } from './cdp.mjs';
const cur = today.slice(0, 7), dd = +today.slice(8);
const chk = [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: 500 }];
const card = { id: 'qs', name: 'Quicksilver', last4: '', type: 'card', balance: 0 };
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, autoBal: true, accounts: chk, paychecks: [{ id: 'p0', date: day(-2), amount: 600 }], expenses: [{ id: 'x', date: day(0), amount: 5, cat: 'food', note: 'Snack', account: 'chk', source: 'manual' }] }, extra);
const phone = (extra) => Object.assign({ id: 'b1', name: 'Phone', amount: 54, day: null, cat: 'phone' }, extra || {});
const billExp = (S, id) => S.expenses.filter((e) => e.billId === (id || 'b1'));
const has = (sel) => ev(`!!document.querySelector(${JSON.stringify(sel)})`);
await start();

// A bill with no answer gets one question on Home. Yes makes it autopay and counts it once.
let u = await fresh(base({ bills: [phone()] }));
check(/does Phone \(\$54\.00\) come out by itself/.test(await text()), 'Home asks about the bill');
await click('[data-act=billAsk][data-id=b1][data-v=yes]');
let S = await saved();
check(S.bills[0].auto && S.bills[0].asked && S.bills[0].autoSince === cur && billExp(S).length === 1, 'yes: autopay on and counted this month');
check(!(await has('[data-act=billAsk]')), 'question is gone');
await nav(u); await sleep(900); S = await saved(); check(billExp(S).length === 1 && !(await has('[data-act=billAsk]')), 'reopening: no repeat, no double count');

// No: asked once, nothing counted
await fresh(base({ bills: [phone()] }));
await click('[data-act=billAsk][data-id=b1][data-v=no]');
S = await saved(); check(!S.bills[0].auto && S.bills[0].asked && billExp(S).length === 0 && !(await has('[data-act=billAsk]')), 'no: stays manual and never asks again');

// With a credit card it asks where it comes out of
await fresh(base({ accounts: chk.concat([card]), bills: [phone()] }));
await click('[data-act=billAsk][data-id=b1][data-v=yes]');
check(await has('#sheet [data-act=billAskAcct][data-a=qs]'), 'asks which account when there is a card');
await click('#sheet [data-act=billAskAcct][data-a=qs]');
S = await saved(); check(S.bills[0].auto && S.bills[0].account === 'qs' && billExp(S)[0].account === 'qs', 'autopay on the card');

// Bills already on autopay, or added on purpose, are never asked about
await fresh(base({ bills: [phone({ auto: true, autoSince: cur })] }));
check(!(await has('[data-act=billAsk]')), 'autopay bill not asked');
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=bills]'); await click('[data-act=addBill]');
await setVal('#sheet input[name=name]', 'Gym'); await setVal('#sheet input[name=amount]', '25'); await click('#sheet button[type=submit]');
await click('[data-act=tab][data-t=home]');
check(!/does Gym/.test(await text()), 'bill added by hand not asked');

// Budget item with no bill: one tap makes it an autopay bill. Gas is never asked.
const bud = { school: { amounts: { gas: 150, phone: 54 }, foodWeek: 50, income: 1300, savings: {} }, summer: { amounts: {}, foodWeek: 0, pay: 0, freq: 'biweekly', savings: {} } };
await fresh(base({ budget: bud, bills: [] }));
let tx = await text();
check(/\$54\.00 a month for Phone/.test(tx) && !/a month for Gas/.test(tx), 'asks about Phone, not gas');
await click('[data-act=nbAuto][data-id=phone]');
S = await saved(); const ph = S.bills.find((b) => b.cat === 'phone');
check(ph && ph.auto && ph.asked && ph.amount === 54 && billExp(S, ph.id).length === 1 && S.budget.school.amounts.phone === 54, 'phone is an autopay bill, budget unchanged');
check(!(await has('[data-act=nbAuto]')) && !(await has('[data-act=billAsk]')), 'nothing more to ask');
await fresh(base({ budget: bud, bills: [] }));
await click('[data-act=nbSkip][data-id=phone]');
check(!(await has('[data-act=nbAuto]')), 'no: left to log by hand');

// Late bill: Paid it right on Home, once
if (dd > 1) {
  await fresh(base({ bills: [phone({ day: 1, asked: true, added: day(-40) })] }));
  check(/Phone.*was due/.test(await text()) && await has('[data-act=billPayNow][data-id=b1]'), 'late bill shows Paid it on Home');
  await click('[data-act=billPayNow][data-id=b1]');
  S = await saved(); check(billExp(S).length === 1 && S.accounts[0].balance === 446, 'Paid it checks it off once');
  check(!(await has('[data-act=billPayNow]')), 'and it is gone');
}

// Payday: no paycheck yet asks for the date, then reminds that day
await fresh(base({ paychecks: [], bills: [] }));
check(/When do you get paid next/.test(await text()), 'asks for payday before the first paycheck');
await click('[data-act=askPayday]'); await setVal('#sheet input[name=d]', today); await click('#sheet button[type=submit]');
S = await saved(); check(S.nextPay === today, 'payday saved');
check(/Payday was today/.test(await text()), 'reminds on payday');
await click('[data-act=payLater]'); S = await saved(); check(S.nextPay === day(1) && !/Payday was/.test(await text()), 'Not paid yet waits a day');
await fresh(base({ bills: [] }));
check(!/When do you get paid next/.test(await text()), 'not asked once a paycheck is logged');

// Quick setup: payday question and Autopay ticked on new bills
await fresh(base({ paychecks: [], bills: [] }));
await click('[data-act=tab][data-t=more]'); await click('[data-act=quickSetup]'); await click('#sheet [data-act=setupMahi]');
check(await has('#sheet input[name=np]'), 'setup asks for next payday');
await setVal('#sheet input[name=np]', day(3)); await click('#sheet form[data-form=wiz] button[type=submit]');
S = await saved(); check(S.nextPay === day(3), 'setup saves payday');
for (let i = 0; i < 6 && !(await has('#sheet [data-act=wizAddBill]')); i++) await click('#sheet form[data-form=wiz] button[type=submit]');
await click('#sheet [data-act=wizAddBill]');
check(await ev(`[...document.querySelectorAll('#sheet input[name^=bp_]')].every((c) => c.checked)`), 'new setup bill has Autopay ticked');

// Mahi: no bill questions, ever
await fresh({ persona: 'mahi', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, paychecks: [{ id: 'p', date: day(-1), amount: 600 }], expenses: [{ id: 'm', date: day(0), amount: 5, cat: 'food', note: 'x', account: 'chk', source: 'manual' }] });
S = await saved();
check(S.askInit && S.bills.every((b) => b.asked) && !(await has('[data-act=billAsk]')) && !(await has('[data-act=nbAuto]')), 'Mahi gets no bill questions');
finish();

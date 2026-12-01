// Money safety: Paid from, Check my numbers, whole cents, balance check, imports during a trip.
import { start, ev, sleep, shot, check, click, text, toastText, saved, fresh, setVal, finish, day, mAgo, today } from './cdp.mjs';
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Lunch ' + id, account: 'chk', source: 'manual' }, extra || {});
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, expenses: [X('ok', day(-2), 10)] }, extra);
await start();
// Paid from: one choice only
await fresh(base({}));
await click('.addtab');
check(await ev(`document.querySelectorAll('#sheet input[name=src]').length`) === 4 && await ev(`document.querySelector('#sheet input[name=src][value=budget]').checked`), 'new purchase: 4 choices, My budget picked');
check(!(await ev(`!!document.querySelector('#sheet input[name=oneTime], #sheet input[name=trip], #sheet input[name=household]')`)), 'old separate boxes are gone');
await ev(`document.querySelector('#sheet input[name=amount]').value='25'`); await click('#sheet input[name=src][value=sav]'); await click('#sheet button[type=submit]');
let S = await saved(); let e = S.expenses.find((x) => x.amount === 25);
check(e.paidFromSavings && !e.fromTrip && !e.household && !e.fromFund && !e.fromYearly, 'savings saves only savings');
await click(`[data-act=tab][data-t=budget]`); await click('[data-act=bview][data-v=hist]'); await click(`[data-act=editExp][data-id="${e.id}"]`);
check(await ev(`document.querySelector('#sheet input[name=src][value=sav]').checked`), 'edit shows the saved choice');
await click('#sheet input[name=src][value=hh]'); await click('#sheet button[type=submit]');
S = await saved(); e = S.expenses.find((x) => x.id === e.id); check(e.household && !e.paidFromSavings && e.takeout === false, 'switching to household clears savings and takeout');
await shot('paidfrom');
// Insurance fund only for the insurance type
await fresh(base({ expenses: [X('ins', day(-3), 300, { cat: 'insurance', note: 'Insurance bill', fromFund: true })] }));
await click(`[data-act=tab][data-t=budget]`); await click('[data-act=bview][data-v=hist]'); await click(`[data-act=editExp][data-id="ins"]`);
check(await ev(`document.querySelector('#sheet input[name=src][value=fund]').checked`), 'insurance fund choice shown and picked');
await click('#sheet input#c_food'); await click('#sheet button[type=submit]');
check(/only for the Car insurance type/.test(await toastText()) && await ev(`!!document.querySelector('#sheet form')`), 'fund with a non insurance type is refused');
// Check my numbers: problems, fixes, It is fine
const bad = base({ expenses: [
  X('two', day(-1), 40, { paidFromSavings: true, fromTrip: true }),
  X('dupA', day(-3), 9.5), X('dupB', day(-3), 9.5, { note: 'Lunch dupA' }),
  X('fut', day(40), 15),
  X('zero', day(-4), 0)],
  paychecks: [{ id: 'p1', date: day(-5), amount: 800 }, { id: 'p2', date: day(-5), amount: 800 }],
  ious: [{ id: 'i1', person: 'Sam', dir: 'owedToMe', amount: 20, reason: 'Pizza', date: day(-6), payments: [{ amount: 20, date: day(-2) }, { amount: 20, date: day(-1) }], settled: true }] });
await fresh(bad);
let tx = await text(); check(/Check my numbers found 3 problems/.test(tx), 'To do card reports problems');
await click('[data-act=openMore][data-v=check]'); tx = await text(); await shot('check');
check(/marked as paid from savings and the trip fund/.test(tx), 'finds purchase taken out twice');
check(/has no real amount/.test(tx), 'finds zero amount');
check(/paid back \$20\.00 more than the IOU/.test(tx), 'finds overpaid IOU');
check(/2 purchases look the same/.test(tx), 'finds possible duplicate');
check(/dated in the future/.test(tx), 'finds future date');
check(/paycheck is logged 2 times/.test(tx), 'finds double paycheck');
check(await ev(`document.querySelectorAll('.item p.r').length`) === 3 && await ev(`document.querySelectorAll('.item p.y').length`) === 5, '3 red, 5 yellow');
check(/Trip fund is \$40\.00 below zero/.test(tx) && /General savings is \$40\.00 below zero/.test(tx), 'also sees both funds pushed below zero by it');
await click('[data-act=editExp][data-id=two]'); check(await ev(`document.querySelector('#sheet input[name=src][value=trip]').checked`), 'fix opens the purchase with one choice');
await click('#sheet input[name=src][value=budget]'); await click('#sheet button[type=submit]');
S = await saved(); e = S.expenses.find((x) => x.id === 'two'); check(!e.paidFromSavings && !e.fromTrip, 'saving fixes it');
tx = await text(); check(!/marked as paid from savings and the trip fund/.test(tx) && !/below zero/.test(tx), 'problem and both fund warnings gone');
await click('[data-act=chkOk][data-k^=fut]'); check(!/dated in the future/.test(await text()), 'It is fine hides a yellow one');
S = await saved(); check(Object.keys(S.dismissed).some((k) => k.startsWith('chkfut')), 'It is fine is saved');
await click('[data-act=chkFind]'); check(await ev(`document.getElementById('hq').value`) === 'Lunch dupA' && /^2 found/.test(await ev(`document.getElementById('histlist').innerText`)), 'Show them opens search on that day');
// a bill paid twice on different days in one month: Show them finds both
await fresh(base({ bills: [{ id: 'b1', name: 'Phone', amount: 54, day: 5, cat: 'phone' }], expenses: [X('bA', mAgo(1, 3), 54, { cat: 'phone', note: 'Phone', billId: 'b1' }), X('bB', mAgo(1, 20), 54, { cat: 'phone', note: 'VERIZON WIRELESS', billId: 'b1' })] }));
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=check]'); check(/Phone was paid 2 times/.test(await text()), 'finds bill paid twice');
await click('[data-act=chkFind]'); check(/^2 found/.test(await ev(`document.getElementById('histlist').innerText`)), 'Show them finds both bill payments');
await fresh(base({}));
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=check]'); check(/Everything checks out/.test(await text()), 'clean data says all good');
check(!/Check my numbers found/.test(await (async () => { await click('[data-act=tab][data-t=home]'); return text(); })()), 'no To do item when clean');
// Whole cents cleanup
await fresh(base({ expenses: [X('c1', day(-1), 12.3456), X('c2', day(-2), '7.5'), X('c3', day(-3), 4.2)], accounts: [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: 100.004 }] }));
S = await saved(); const am = (id) => S.expenses.find((x) => x.id === id).amount;
check(am('c1') === 12.35 && am('c2') === 7.5 && typeof am('c2') === 'number' && am('c3') === 4.2 && S.accounts[0].balance === 100, 'amounts cleaned to exact cents, good ones untouched');
// Balance check
await fresh(base({ autoBal: true, balSince: mAgo(1, 1), accounts: [{ id: 'chk', name: 'Checking', last4: '1234', type: 'checking', balance: 100 }, { id: 'cc', name: 'Visa', last4: '9', type: 'card', balance: 50 }], expenses: [X('r1', day(-2), 10, { account: 'chk' })] }));
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=reconcile]');
await setVal('input[data-rc=chk]', '90', 'input'); tx = await ev(`document.getElementById('rcd_chk').textContent`);
check(/Off by \$10\.00/.test(tx) && /less than the app knows/.test(tx), 'checking off by $10 explained');
await setVal('input[data-rc=cc]', '50', 'input'); check(/Matches/.test(await ev(`document.getElementById('rcd_cc').textContent`)), 'card matches');
check(/Lunch r1/.test(await text()), 'recent purchases listed to find the gap');
await shot('reconcile');
await click('[data-act=rcSave]'); S = await saved();
check(S.accounts[0].balance === 90 && S.accounts[1].balance === 50 && S.balLog.length === 2 && S.balCheck === today.slice(0, 7), 'save uses the bank numbers and logs the check');
check(/Off by \$10\.00/.test(await text()) && /Matched/.test(await text()), 'past checks shown');
// End of month reminder opens the balance check (only shows from the 25th)
if (+today.slice(8) >= 25) { await fresh(base({ accounts: [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: 1 }] })); check(/Check balances/.test(await text()), 'month end reminder points to balance check'); }
// A bank import dated during a trip counts as trip spending
await fresh(base({ trips: [{ id: 't', name: 'Trip', start: day(-3), end: day(2), budget: 300, seen: false }], accounts: [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: 0 }] }));
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=import]');
const csv = `Date,Description,Amount\n${day(-1)},TACO SHOP,-18.25\n${day(-9)},GAS STATION,-30.00\n`;
await ev(`(()=>{const i=document.getElementById('csvfile'); const dt=new DataTransfer(); dt.items.add(new File([${JSON.stringify(csv)}],'b.csv',{type:'text/csv'})); i.files=dt.files; i.dispatchEvent(new Event('change',{bubbles:true}));})()`);
await sleep(700);
if (await ev(`!!document.querySelector('form[data-form=csvmap]')`)) { await click('form[data-form=csvmap] button[type=submit]'); await sleep(500); }
await ev(`document.querySelectorAll('[data-f=on]').forEach(c=>{ if(!c.checked){ c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); } })`); await sleep(300);
await click('[data-act=impSave]'); S = await saved();
const taco = S.expenses.find((x) => /TACO/.test(x.note)), gas = S.expenses.find((x) => /GAS/.test(x.note));
check(taco && taco.fromTrip && gas && !gas.fromTrip, 'imported purchase during the trip is trip spending, one before it is not');
finish();

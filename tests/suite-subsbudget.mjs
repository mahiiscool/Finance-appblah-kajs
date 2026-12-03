// Subscriptions list on the budget screen, and new autopay bills checked off right away.
import { start, ev, sleep, check, click, text, saved, fresh, finish, day, mAgo, today } from './cdp.mjs';
const cur = today.slice(0, 7), dd = +today.slice(8);
const chk = [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: 500 }];
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, autoBal: true, balSince: mAgo(1, 1), accounts: chk, expenses: [], bills: [] }, extra);
const open = async () => { await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=budgetEdit]'); };
await start();

// No subscriptions yet: the box stays, with Add a subscription and Edit list
await fresh(base({}));
await open();
check(!!(await ev(`!!document.querySelector('[data-act=addSub]') && !!document.querySelector('[data-act=openMore][data-v=bills]')`)), 'budget screen has Add a subscription and Edit list with no subscriptions');

// Adding one there starts on Autopay and is checked off right away, even if its day already passed
await click('[data-act=addSub]');
check(await ev(`document.querySelector('#sheet [name=auto]').checked && document.querySelector('#sheet [name=cat]').value === 'subs'`), 'new subscription form starts on Autopay and Subscriptions');
await ev(`(()=>{const f=document.querySelector('#sheet form'); f.name.value='Netflix'; f.amount.value='15.49'; f.day.value='${dd > 1 ? 1 : ''}'; f.requestSubmit();})()`);
let S = await saved();
const nb = S.bills.find((b) => b.name === 'Netflix');
const ex = S.expenses.filter((e) => e.billId === (nb && nb.id));
check(nb && nb.auto && nb.cat === 'subs', 'subscription saved as autopay');
check(ex.length === 1 && ex[0].amount === 15.49 && ex[0].autoMk === cur && ex[0].date <= today, 'checked off this month right away');
check(S.budget.school.amounts.subs === 15.49, 'subscriptions budget is the list total');

// With subscriptions, the budget screen lists them with the total
await open();
const t = await text();
check(/Netflix/.test(t) && /Total/.test(t) && !!(await ev(`!!document.querySelector('[data-act=editBill]')`)), 'budget screen lists each subscription and the total');
S = await saved(); check(S.expenses.filter((e) => e.billId === nb.id).length === 1, 'never counted twice');
finish();

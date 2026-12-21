// Dec 21 full review, part 2: past months keep their own budget, funds below zero, yearly payments, summer refunds,
// and card tools that stay quiet while they are off.
import { start, ev, check, click, text, fresh, finish, saved, day, mAgo, today } from './cdp.mjs';
const cur = today.slice(0, 7), lastMk = mAgo(1, 1).slice(0, 7);
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Lunch ' + id, account: 'chk', source: 'manual' }, extra || {});
const bud = () => ({ school: { amounts: { gas: 150 }, foodWeek: 60, income: 1300, savings: { mom: 0, gen: 0 } }, summer: { amounts: { gas: 300 }, foodWeek: 60, pay: 1000, freq: 'biweekly', savings: { mom: 0, trip: 0, gen: 0 } } });
const goals = (over) => Object.assign({ mom: { name: 'Payback', target: 0, contribs: [] }, ins: { name: 'Insurance fund', target: 0, due: '', start: '', contribs: [] }, trip: { name: 'Trip fund', target: 0, contribs: [] }, gen: { name: 'General savings', target: 0, contribs: [] } }, over);
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, budget: bud(), expenses: [X('ok', today, 10)] }, extra);
const more = async (v) => { await click('[data-act=tab][data-t=more]'); await click(`[data-act=openMore][data-v=${v}]`); };
const flat = async () => (await text()).replace(/\s+/g, ' ');
await start();

// 1. A past month is compared with the budget it had
await fresh(base({ mode: 'school', modeLog: [{ mk: '0000-00', mode: 'summer' }, { mk: cur, mode: 'school' }], expenses: [X('g', lastMk + '-10', 200, { cat: 'gas' }), X('ok', today, 10)] }));
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]'); await click('[data-act=mnav][data-d="-1"]');
let tx = await flat(); check(/\$200\.00 of \$300\.00/.test(tx) && !/\$200\.00 of \$150\.00/.test(tx), 'last month shows its summer gas budget');
await more('recap'); await click('[data-act=rper][data-v=month]'); await click('[data-act=rnav][data-d="-1"]');
tx = await flat(); check(/\$200\.00 of \$300\.00/.test(tx), 'the monthly report uses it too');

// 2. A fund below zero never looks like money you have
await fresh(base({ goals: goals(), expenses: [X('s', today, 40, { paidFromSavings: true }), X('t', today, 25, { fromTrip: true })] }));
await click('[data-act=tab][data-t=goals]'); tx = await flat();
check(/\$40\.00 below zero/.test(tx) && /\$25\.00 below zero/.test(tx), 'Goals says below zero for savings and the trip fund');

// 3. Paying a yearly cost starts next year clean, and deleting that payment puts it back
{
  const due = today, y = (saved) => [{ id: 'y1', name: 'Registration', amount: 120, due, repeat: true, saved }];
  await fresh(base({ yearly: y([]) }));
  await more('yearly'); await click('[data-act=yrPay]'); await click('#sheet button[type=submit]');
  tx = await flat(); check(/This month ?\$10\.00 to set aside/.test(tx), 'next year is $10 a month (' + (tx.match(/This month ?\$[\d.]+/) || [''])[0] + ')');
  let S = await saved(); const e = S.expenses.find((x) => x.fromYearly === 'y1');
  await click('[data-act=yrSave]'); await click('#sheet button[type=submit]');
  tx = await flat(); check(/All set aside for this month/.test(tx), 'setting aside the $10 finishes the month');
  await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=hist]'); await click(`[data-act=editExp][data-id="${e.id}"]`); await click('#sheet [data-act=delExp]');
  S = await saved(); const r = S.yearly[0];
  check(r.due === due && r.saved.length === 1 && r.saved[0].amount === 10, 'deleting the payment brings back the due date and undoes the cover (' + r.due + ')');
}

// 4. Summer: a refund goes back into the paycheck it landed in
await fresh(base({ mode: 'summer', paychecks: [{ id: 'p', date: day(-3), amount: 500 }], expenses: [X('a', day(-2), 100), X('r', day(-1), -40)] }));
tx = await flat(); check(/\$440\.00 ?left of this paycheck/.test(tx), 'refund counts in what is left of the paycheck (' + (tx.match(/\$[\d.,]+ ?left of this paycheck/) || [''])[0] + ')');

// 5. With Card balances off, nothing asks about balances
{
  const card = { id: 'cc', name: 'Visa', last4: '', type: 'card', balance: 200, plan: 'full', dueDay: +today.slice(8) };
  const st = { extrasV: 2, extras: { cards: false, ious: false }, autoBal: true, accounts: [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: 0 }, card] };
  await fresh(base(st));
  tx = await flat(); check(!/payment is due/.test(tx), 'no card payment reminder while Card balances is off');
  if (+today.slice(8) >= 25) check(!/Check balances/.test(tx), 'no month end balance reminder while it is off');
  await click('[data-act=paycheck]'); check(!(await ev(`!!document.querySelector('#sheet input[name=toChk]')`)), 'I got paid does not ask about the checking balance');
  await click('#sheet button[type=submit]'); let S = await saved(); check(S.accounts[0].balance === 0, 'and leaves the hidden balance alone');
  await more('security'); check(!(await ev(`!!document.querySelector('[data-act=openMore][data-v=reconcile]')`)), 'Settings hides Balance check');
  await fresh(base(Object.assign({}, st, { extras: { cards: true } })));
  check(/payment is due/.test(await flat()), 'the reminder is there when it is on');
}

// 6. A save that fails is tried again instead of being forgotten
await fresh(base());
await ev(`(()=>{const o=Vault.save; let n=0; Vault.save=(s)=>{ if(!n++) return Promise.reject(new Error('x')); return o(s); };})()`);
await click('[data-act=add]'); await ev(`document.querySelector('#sheet input[name=amount]').value='7'`); await click('#sheet button[type=submit]');
await new Promise((r) => setTimeout(r, 700));
await ev(`window.dispatchEvent(new Event('pagehide'))`); await new Promise((r) => setTimeout(r, 300));
{ const S = await ev('Vault.unlockAuto()'); check(S.expenses.some((x) => x.amount === 7), 'purchase is saved on the next try'); }

// 7. Deleting a refund puts back what a friend owes you
await fresh(base({ extrasV: 2, extras: { ious: true }, expenses: [X('t', day(-4), 50, { forOther: 'Sam', refundPending: true, pendSince: day(-3) })], ious: [{ id: 'i1', person: 'Sam', dir: 'owedToMe', amount: 50, reason: 'Tickets', date: day(-4), payments: [], settled: false, expenseId: 't' }] }));
await click('[data-act=refundCame]'); await click('#sheet button[type=submit]');
{
  let S = await saved(); check(S.ious[0].settled && S.ious[0].amount === 0, 'a full refund clears the IOU');
  const r = S.expenses.find((x) => x.amount < 0);
  await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=hist]'); await click(`[data-act=editExp][data-id="${r.id}"]`); await click('#sheet [data-act=delExp]');
  S = await saved(); check(!S.ious[0].settled && S.ious[0].amount === 50, 'deleting that refund opens the IOU again for $50');
}

// 8. Pulling from savings for a short month lowers General savings, and Undo puts it back
{
  const g = goals(); g.gen.contribs = [{ id: 'c1', date: mAgo(2, 5), amount: 500, note: 'Start' }];
  await fresh(base({ goals: g, leftover: { start: lastMk, before: 0, moved: {} }, paychecks: [{ id: 'p', date: lastMk + '-15', amount: 200 }], expenses: [X('f', lastMk + '-10', 350), X('ok', today, 10)] }));
  await click('[data-act=pullSav]');
  let S = await saved(); check(S.pulled[lastMk] === 150, 'pulled $150 for last month');
  await click('[data-act=tab][data-t=goals]'); tx = await flat();
  check(/\$350\.00/.test(tx) && /\$150\.00 pulled for short months/.test(tx), 'General savings goes from $500 to $350');
  await click('[data-act=goalHist][data-k=gen]'); await ev('window.confirm=()=>true'); await click('#sheet [data-act=unpull]');
  S = await saved(); check(!S.pulled[lastMk] && /\$500\.00/.test(await flat()), 'Undo puts it back to $500');
  await fresh(base({ goals: goals(), pulled: { [lastMk]: 150 } }));
  check(!/Check my numbers found/.test(await flat()), 'pulling is not reported as a mistake');
  await click('[data-act=tab][data-t=goals]'); check(/\$150\.00 below zero/.test(await flat()) && /what you already had in savings/.test(await text()), 'below zero says how to fix it');
}
finish();

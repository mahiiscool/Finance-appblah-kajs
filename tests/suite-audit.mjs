// Fixes from the December backup audit: whole cent totals, report averages and comparisons, calendar month totals, paydays, gas.
import { start, ev, check, click, text, fresh, finish, day, mAgo, today, ymd } from './cdp.mjs';
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Lunch ' + id, account: 'chk', source: 'manual' }, extra || {});
const bud = (extra) => ({ school: { amounts: Object.assign({ gas: 52.98 }, extra || {}), foodWeek: 60, income: 1300, savings: {} }, summer: { amounts: {}, foodWeek: 0, pay: 0, freq: 'biweekly', savings: {} } });
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, budget: bud() }, extra);
const mk = today.slice(0, 7), first = mk + '-01';
await start();
// Costs that add up to exactly the budget are not "over" (14.99 + 2 + 12.99 + 5 + 18 is 52.980000000000004 without rounding)
await fresh(base({ expenses: [14.99, 2, 12.99, 5, 18].map((a, i) => X('s' + i, first, a, { cat: 'gas', note: 'Fill ' + i })) }));
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]');
let tx = await text(); check(/\$52\.98of\$52\.98\$0\.00left/.test(tx.replace(/\s+/g, '')) && !/\$0\.00 over/.test(tx), 'costs right on budget say $0.00 left, not over');
// Month totals follow the calendar: plan is a seventh of the weekly money for every day of the month
const dm = new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate(), plan = Math.round(60 * dm / 7 * 100) / 100;
check(tx.includes(dm + ' days at $60.00 a week') && tx.includes('of $' + plan.toFixed(2)), 'spending money plan covers every day of the month');
// Flex spending dated this month counts this month even when its week started last month
await fresh(base({ expenses: [X('f1', first, 25)] }));
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]');
check(/\$25\.00 of \$/.test((await text()).split('Spending money')[1] || ''), 'spending on the 1st counts in this month');
// Weekly report: bills are left out of the week to week comparison and the average skips weeks before you started
const lw = (n) => day(-7 * n);
await fresh(base({ expenses: [X('b', lw(1), 500, { cat: 'subs', note: 'Bill', billId: 'x' }), X('l', lw(1), 20), X('t', today, 30)] }));
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=recap]');
tx = await text();
check(/\$10\.00 more than last week, not counting bills/.test(tx), 'week comparison leaves bills out');
check(/Average of the 1 before this one: \$20\.00/.test(tx), 'average only uses weeks since you started logging, without bills');
// Paydays follow the latest paycheck, so one holiday check does not shift the schedule
const A = day(-29), B = day(-7), exp = [];
for (let d = new Date(B + 'T12:00'); ymd(d) <= today; d.setDate(d.getDate() + 7)) { const s = ymd(d); if (s >= first && s >= A) exp.push(s); }
{ let d = new Date(B + 'T12:00'); for (;;) { d.setDate(d.getDate() - 7); const s = ymd(d); if (s < first || s < A) break; exp.push(s); } }
await fresh(base({ payFreq: 'weekly', paychecks: [{ id: 'p1', date: A, amount: 300 }, { id: 'p2', date: B, amount: 300 }], expenses: [X('e', today, 1)] }));
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]');
tx = await text();
check(exp.length ? tx.includes(exp.length + ' payday' + (exp.length === 1 ? '' : 's') + ' so far') : !/paydays? so far/.test(tx) || /0 paydays so far/.test(tx), 'paydays line up with the latest paycheck (' + exp.length + ')');
// Gas: a month where tracking started partway does not claim savings
const startDay = mAgo(1, 20);
await fresh(base({ budget: bud({ gas: 150 }), expenses: [X('g', startDay, 68.06, { cat: 'gas', note: '' }), X('n', today, 1)] }));
tx = await text();
check(/\$68\.06\s*from /.test(tx) && !/\$81\.94 saved/.test(tx), 'gas month that started partway shows the start date, not savings');
// Logging a haircut yourself checks off the Haircut bill on Home, even when it cost more than usual
await fresh(base({ bills: [{ id: 'hb', name: 'Haircut', amount: 42, day: null, cat: 'haircut', added: mAgo(1, 1) }], expenses: [X('h', today, 45, { cat: 'haircut', note: 'Haircut' })] }));
tx = await text(); check(/1 of 1 paid/.test(tx) && /All paid/.test(tx), 'a logged haircut checks off the Haircut bill');
finish();

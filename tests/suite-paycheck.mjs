// Summer mode follows each paycheck. Mode tag on Home. Way back to the weekly limit.
import { start, ev, check, click, text, saved, fresh, finish, day, today } from './cdp.mjs';
const X = (id, date, amount, cat) => ({ id, date, amount, cat: cat || 'food', note: 'Item ' + id, account: 'chk', source: 'manual' });
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, mode: 'summer' }, extra);
await start();
await fresh(base({ paychecks: [{ id: 'p1', date: day(-16), amount: 900, v: 2, goals: [] }, { id: 'p2', date: day(-3), amount: 1000, v: 2, goals: [] }], expenses: [X('a', day(-10), 200), X('b', day(-2), 100), X('c', day(-1), 50, 'phone')] }));
let t = await text();
check(/This paycheck/.test(t) && /\$850\.00/.test(t), 'summer Home shows what is left of this paycheck (1000 minus 150)');
check(!/Spending money this week/.test(t), 'no weekly limit card in summer by paycheck');
check(/Summer/.test(await ev(`document.querySelector('.modechip').textContent`)), 'Home has a Summer tag');
check(/How this works/.test(t) && /Use a weekly limit instead/.test(t), 'explanation and the way back are on Home');
await click('[data-act=payHistory]'); t = await text();
check(/\$900\.00/.test(t) && /\$700\.00 kept/.test(t), 'past paychecks lists the earlier one (900 minus 200 kept 700)');
await click('#sheet [data-act=closeSheet]');
await click('[data-act=summerWeekly]'); t = await text();
check(/Spending money this week/.test(t) && /Follow each paycheck instead/.test(t), 'switching back gives the weekly limit, with a way to return');
let S = await saved(); check(S.summerByPay === false, 'choice is saved');
await click('[data-act=summerByPay]'); check(/This paycheck/.test(await text()), 'and back to following paychecks');
// Mode tag switches the budget
await click('[data-act=modeSheet]'); await click('#sheet [data-act=modePick][data-m=school]');
S = await saved(); check(S.mode === 'school' && /School year/.test(await ev(`document.querySelector('.modechip').textContent`)), 'tag switches to school year');
// No paychecks yet
await fresh(base({ paychecks: [], expenses: [] }));
check(/Log your first paycheck/.test(await text()), 'asks for the first paycheck');
finish();

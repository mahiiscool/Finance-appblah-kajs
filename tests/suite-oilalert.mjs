// The oil check alert: pops up on open when a check is due, stays pinned on Home, clears only on a logged check or when the car is deleted.
import { start, ev, check, click, text, saved, fresh, finish, today, day } from './cdp.mjs';
await start();
const car = { id: 'car1', name: 'Civic', spec: '', vol: 'qt', dist: 'mi', everyDays: 14, everyDist: 0, perWeek: 0, chgDays: 0, chgDist: 0, capMl: 0, burnMl: 0, start: day(-30) };
const base = (logs, extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, extrasV: 2, extras: { oil: true },
  expenses: [{ id: 'e', date: today, amount: 5, cat: 'food', note: 'Lunch', account: 'chk', source: 'manual' }], oil: { cars: [car], logs } }, extra || {});
const pop = () => ev(`(document.querySelector('#sheet').textContent||'')`);
const pinned = () => ev(`(()=>{const c=document.querySelector('.screen .card.warn'); return c ? c.textContent : '';})()`);

// Not due yet: no pop up, no pinned alert
await fresh(base([{ id: 'l1', car: 'car1', date: day(-3), kind: 'check', ml: 0, odo: null, level: '', cost: 0, note: '' }]));
check(!/Time to check your oil/.test(await pop()), 'no pop up when the check is not due');
check(!/Check your oil/.test(await pinned()), 'no pinned alert when the check is not due');

// Due: pops up on open and is pinned on Home
const dueState = base([{ id: 'l1', car: 'car1', date: day(-14), kind: 'check', ml: 0, odo: null, level: '', cost: 0, note: '' }]);
await fresh(dueState);
check(/Time to check your oil/.test(await pop()) && /Civic/.test(await pop()), 'pop up shows on open when the check is due');
await click('#sheet [data-act=closeSheet]');
check(/Time to check the oil in your Civic/.test(await pinned()), 'alert pinned on Home after closing the pop up');
check(!(await ev(`!!document.querySelector('.screen .card.warn [data-act=todoLater]')`)), 'pinned alert has no Later button');
check(!/Check the oil in your Civic/.test(await text()), 'no duplicate oil item in To do');
// Hiding the Oil card in the Home layout does not hide the alert
await fresh(Object.assign({}, dueState, { homeLayout: { order: [], hidden: ['oil', 'todo'] } }));
await click('#sheet [data-act=closeSheet]');
check(/Time to check the oil in your Civic/.test(await pinned()), 'alert shows even with the Oil card hidden');
// Leaving and coming back (new open) shows it again
await fresh(dueState);
check(/Time to check your oil/.test(await pop()), 'pop up comes back on the next open');

// Logging a check clears it
await click('#sheet [data-act=oilLog][data-kind=check]');
await click('#sheet button[type=submit]');
let S = await saved();
check(S.oil.logs.some((l) => l.kind === 'check' && l.date === today), 'check is logged for today');
check(!/Check your oil/.test(await pinned()), 'logging a check clears the pinned alert');

// Logging a top off clears it too
await fresh(dueState);
await click('#sheet [data-act=oilLog][data-kind=add]');
await ev(`document.querySelector('#sheet input[name=amount]').value='0.5'`);
await click('#sheet button[type=submit]');
check(!/Check your oil/.test(await pinned()), 'logging a top off clears the pinned alert');

// Deleting the car clears it
await fresh(dueState);
await click('#sheet [data-act=closeSheet]');
await ev(`window.confirm = () => true`);
await click('[data-act=oilOpen][data-id=car1]');
await click('[data-act=oilCarSheet][data-id=car1]');
await click('#sheet [data-act=oilCarDel]');
await click('[data-act=tab][data-t=home]');
check(!/Check your oil/.test(await pinned()), 'deleting the car clears the pinned alert');

// Oil extra off: no alert
await fresh(Object.assign({}, dueState, { extras: {} }));
check(!/Time to check your oil/.test(await pop()) && !/Check your oil/.test(await pinned()), 'no alert when oil tracking is off');
finish();

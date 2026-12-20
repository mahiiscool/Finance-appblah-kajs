// Gas: pick the day you got gas when logging, and change the day of a fill up you already logged.
import { start, ev, check, click, fresh, finish, saved, day, today } from './cdp.mjs';
const bud = () => ({ school: { amounts: { gas: 150 }, foodWeek: 60, income: 1300, savings: {} }, summer: { amounts: {}, foodWeek: 0, pay: 0, freq: 'biweekly', savings: {} } });
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, budget: bud() }, extra);
const G = (id, date, amount) => ({ id, date, amount, cat: 'gas', note: '', account: 'chk', source: 'manual', addedAt: new Date().toISOString() });
await start();

// 1. Logging a fill up shows the day up top, and Yesterday sets it
await fresh(base({ expenses: [] }));
await click('[data-act=logGas]');
check(await ev(`(()=>{const i=document.querySelector('#sheet input[name=date]'); return !!i && !i.closest('details');})()`), 'gas date is shown up top, not hidden in More options');
check(await ev(`document.querySelectorAll('#sheet [data-act=gasDay]').length`) === 4, 'quick day buttons are shown');
await ev(`document.querySelector('#sheet input[name=amount]').value='40'`);
await click(`#sheet [data-act=gasDay][data-v="${day(-1)}"]`);
await click('#sheet button[type=submit]');
let S = await saved();
check(S.expenses.length === 1 && S.expenses[0].date === day(-1) && S.expenses[0].cat === 'gas', 'fill up saved on yesterday (' + (S.expenses[0] && S.expenses[0].date) + ')');

// 2. A fill up logged on the wrong day can be moved back, and it becomes the last fill up on that day
await fresh(base({ expenses: [G('old', day(-6), 35), G('g1', today, 42)] }));
check(await ev(`!!document.querySelector('[data-act=editExp][data-id=g1]')`), 'Gas card offers to change the day of the last fill up');
await click('[data-act=editExp][data-id=g1]');
await ev(`document.querySelector('#sheet input[name=date]').value='${day(-2)}'`);
await click('#sheet button[type=submit]');
S = await saved();
check(S.expenses.find((e) => e.id === 'g1').date === day(-2), 'last fill up moved to two days ago');
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=gas]');
const last = await ev(`(()=>{const b=[...document.querySelectorAll('.card')].find(c=>/Last fill up/.test(c.textContent)); return b ? b.textContent : '';})()`);
check(/2 days ago/.test(last), 'Last fill up now says 2 days ago');
check(await ev(`!!document.querySelector('[data-act=editExp][data-id=g1]')`), 'Change the date button is on Last fill up');

// 3. Other spending keeps its date inside More options
await fresh(base({ expenses: [] }));
await click('[data-act=tab][data-t=home]');
await ev(`(()=>{const b=document.querySelector('[data-act=add]')||document.querySelector('[data-act=addExp]'); if(b) b.click();})()`);
await new Promise((r) => setTimeout(r, 300));
const inDet = await ev(`(()=>{const i=document.querySelector('#sheet input[name=date]'); return i ? !!i.closest('details') : null;})()`);
check(inDet === true, 'normal expense date stays under More options');
finish();

// Fixes from the Dec 21 bug hunt: coming back to the app redraws it, today's payday is not missed yet,
// the Add sheet date row follows the category, and the Gas card picks the newest fill up on a day.
import { start, ev, check, click, text, fresh, finish, saved, sleep, day, today } from './cdp.mjs';
const bud = () => ({ school: { amounts: { gas: 150 }, foodWeek: 60, income: 1300, savings: {} }, summer: { amounts: {}, foodWeek: 0, pay: 0, freq: 'biweekly', savings: {} } });
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, budget: bud() }, extra);
const X = (id, date, amount, cat, addedAt) => ({ id, date, amount, cat: cat || 'food', note: '', account: 'chk', source: 'manual', addedAt: addedAt || new Date().toISOString() });
const flat = async () => (await text()).replace(/\s+/g, ' ');
await start();

// 1. Coming back the next day with no PIN redraws Home for the new day, and a due oil check pops up
{
  const car = { id: 'car1', name: 'Civic', spec: '', vol: 'qt', dist: 'mi', everyDays: 2, everyDist: 0, perWeek: 0, chgDays: 0, chgDist: 0, capMl: 0, burnMl: 0, start: day(-30) };
  await fresh(base({ expenses: [X('e', today, 5)], extrasV: 2, extras: { oil: true }, oil: { cars: [car], logs: [{ id: 'l1', car: 'car1', date: today, kind: 'check', ml: 0, odo: null, level: '', cost: 0, note: '' }] } }));
  check(!(await ev(`!!document.querySelector('#sheet').innerHTML`)), 'no oil pop up while the check is not due');
  const before = await ev(`document.querySelector('.sub').textContent`);
  await ev(`Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange'));`);
  await ev(`(()=>{const R=Date, off=3*86400e3; class D extends R{constructor(...a){if(a.length) super(...a); else super(R.now()+off);} static now(){return R.now()+off;}} window.Date=D;})()`);
  await ev(`Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); document.dispatchEvent(new Event('visibilitychange'));`);
  await sleep(400);
  const after = await ev(`document.querySelector('.sub').textContent`), want = await ev(`Core.longDate(Core.today())`);
  check(after !== before && after === want, 'Home shows the new day after coming back (' + after + ')');
  check(/Time to check your oil/.test(await ev(`document.querySelector('#sheet').textContent`)), 'oil check pops up after coming back');
}

// 2. Today's payday is not counted as missed before you log it
{
  const pays = [day(-7), day(-14), day(-21)].map((d, i) => ({ id: 'p' + i, date: d, amount: 300 }));
  await fresh(base({ payFreq: 'weekly', paychecks: pays, expenses: [X('e', today, 5)] }));
  await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]');
  check(!/Pay missed/.test(await flat()), 'no Pay missed on the month on a payday not logged yet');
  await fresh(base({ payFreq: 'weekly', paychecks: pays.slice(1), expenses: [X('e', today, 5)] }));
  await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]');
  const tx = await flat();
  if (day(-7).slice(0, 7) === today.slice(0, 7)) check(/Pay missed/.test(tx), 'a payday that went by with no paycheck still shows as missed');
  else check(true, 'missed payday check skipped this early in the month');
}

// 3. The Add sheet date row follows the category
{
  await fresh(base({ expenses: [] }));
  await click('[data-act=add]');
  const pick = (c) => ev(`(()=>{const r=document.querySelector('#sheet #c_${c}'); r.checked=true; r.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const where = () => ev(`(()=>{const i=document.querySelector('#sheet input[name=date]'); return i ? (i.closest('details') ? 'more' : 'top') : 'none';})()`);
  check(await where() === 'more', 'date is in More options for spending money');
  await ev(`document.querySelector('#sheet input[name=date]').value='${day(-2)}'`);
  await pick('gas');
  check(await where() === 'top' && await ev(`document.querySelectorAll('#sheet [data-act=gasDay]').length`) === 4, 'switching to Gas moves the date up top with the day buttons');
  check(await ev(`document.querySelector('#sheet input[name=date]').value`) === day(-2), 'the date you picked stays when switching to Gas');
  check(/Day you got gas/.test(await ev(`document.querySelector('#sheet').textContent`)), 'label says Day you got gas');
  await pick('food');
  check(await where() === 'more' && await ev(`document.querySelectorAll('#sheet [data-act=gasDay]').length`) === 0, 'switching back moves the date into More options');
  check(!/Day you got gas/.test(await ev(`document.querySelector('#sheet').textContent`)) && !(await ev(`document.querySelector('#sheet input[name=date]').max`)), 'label is Date again and future dates are allowed');
  await ev(`document.querySelector('#sheet input[name=amount]').value='7'`);
  await click('#sheet button[type=submit]');
  const S = await saved();
  check(S.expenses.length === 1 && S.expenses[0].date === day(-2) && S.expenses[0].cat === 'food', 'purchase saved with the picked date');
}

// 4. Two fill ups on the same day: the Gas card edits the one added last
{
  const t0 = new Date(Date.now() - 3600e3).toISOString(), t1 = new Date().toISOString();
  await fresh(base({ expenses: [X('newer', today, 20, 'gas', t1), X('older', today, 30, 'gas', t0)] }));
  check(await ev(`!!document.querySelector('[data-act=editExp][data-id=newer]')`) && !(await ev(`!!document.querySelector('[data-act=editExp][data-id=older]')`)), 'Gas card change button opens the newest fill up');
}
finish();

// Trackers: IOUs and time off are only notes. Also what the one time change on Dec 22 2026 did to data saved before it.
import { start, ev, check, click, text, toastText, saved, fresh, setVal, shot, finish, day, mAgo, today } from './cdp.mjs';
const mk = today.slice(0, 7), lastMk = mAgo(1, 1).slice(0, 7), dow = new Date().getDay();
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Lunch ' + id, account: 'chk', source: 'manual' }, extra || {});
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, extrasV: 2, extras: { ious: true }, expenses: [X('ok', mAgo(2, 2), 10)] }, extra);
const flat = async () => (await text()).replace(/\s+/g, ' ');
const fill = (o) => ev(`(()=>{const f=document.querySelector('#sheet form'); const o=${JSON.stringify(o)}; Object.keys(o).forEach(k=>{f[k].value=o[k];});})()`);
const month = async () => { await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]'); return (await ev(`document.querySelector('.screen').textContent`)).replace(/\s+/g, ' '); };
await start();

// 1. Time off is written down and changes nothing on the Month screen
const pay = { budget: { school: { amounts: { gas: 100 }, foodWeek: 60, income: 1300, savings: {} }, summer: { amounts: {}, foodWeek: 60, pay: 0, freq: 'biweekly', savings: {} } }, paychecks: [{ id: 'p', date: today, amount: 300 }] };
await fresh(base(pay));
const before = await month(); check(!/Plan time off|Time off plan/.test(before), 'no time off button or card on Month');
await click('[data-act=tab][data-t=ious]');
let tx = await flat(); check(/Trackers/.test(tx) && /IOUs/.test(tx) && /Time off/.test(tx) && /Nothing here changes your budget/.test(tx), 'one tab with IOUs and time off');
await click('[data-act=offSheet]'); await fill({ mk, income: '400', note: 'Florida' }); await click('#sheet button[type=submit]');
let S = await saved(); check(S.timeOff[mk].income === 400 && S.timeOff[mk].note === 'Florida', 'time off saved');
tx = await flat(); check(/Expecting \$400\.00, about \$900\.00 less than usual\. Paychecks logged: \$300\.00/.test(tx), 'it shows what you expect and what came in');
check((await month()) === before, 'the Month screen is exactly the same with time off');
await click('[data-act=tab][data-t=ious]');
await click('[data-act=offSheet]:not([data-mk])'); await fill({ mk, income: '5' }); await click('#sheet button[type=submit]');
check(/already has time off/.test(await toastText()) && (await saved()).timeOff[mk].income === 400, 'a second one for the same month never overwrites the first');
await click('#sheet [data-act=closeSheet]');
await click(`[data-act=offSheet][data-mk="${mk}"]`); await fill({ mk: lastMk }); await click('#sheet button[type=submit]');
S = await saved(); check(!S.timeOff[mk] && S.timeOff[lastMk].income === 400, 'moving it to another month leaves no copy behind');
await click(`[data-act=offSheet][data-mk="${lastMk}"]`); await click('#sheet [data-act=offDel]'); check(!Object.keys((await saved()).timeOff).length, 'time off can be removed');

// 2. IOUs: add, pay, forgive, delete. No purchase, balance, or budget ever moves
await click('[data-act=addIou]'); await fill({ dir: 'iOwe', person: 'Mom', amount: '100' }); await click('#sheet button[type=submit]');
await click('[data-act=addIou]'); await fill({ dir: 'owedToMe', person: 'Sam', amount: '20' }); await click('#sheet button[type=submit]');
S = await saved(); const n = S.expenses.length, [mom, sam] = S.ious; await shot('trackers');
await click(`[data-act=payIou][data-id="${mom.id}"]`); check(!(await ev(`!!document.querySelector('#sheet input[name=spend], #sheet select[name=account]')`)), 'paying someone back no longer offers to log a purchase');
await fill({ amount: '40' }); await click('#sheet button[type=submit]');
check(/\$60\.00/.test(await flat()), 'the IOU goes down by the payment');
await ev('window.confirm=()=>true'); await click(`[data-act=forgive][data-id="${sam.id}"]`);
S = await saved(); check(S.expenses.length === n && S.ious[1].settled && S.ious[1].forgiven === 20, 'forgiving only closes the IOU');
check((await month()) === before, 'the Month screen is exactly the same with IOUs');
await click('.addtab'); check(!(await ev(`!!document.querySelector('#sheet input[name=forOther]')`)), 'a new purchase has no Bought for someone else, even with Trackers on');
await click('#sheet [data-act=closeSheet]');

// 3. A purchase marked for someone before the change stays out of the budget, until you say it was yours
await fresh(base({ expenses: [X('f', today, 50, { forOther: 'Sam' })], ious: [{ id: 'i', person: 'Sam', dir: 'owedToMe', amount: 50, reason: 'Tickets', date: today, payments: [], settled: false, expenseId: 'f' }] }));
const hist = async () => { await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=hist]'); };
await click('[data-act=tab][data-t=ious]'); await ev('window.confirm=()=>true'); await click('[data-act=delIou]');
S = await saved(); check(!S.ious.length && S.expenses[0].forOther === 'Sam', 'deleting its IOU does not change the purchase');
await hist(); await click('[data-act=editExp][data-id=f]'); await fill({ note: 'Concert' }); await click('#sheet button[type=submit]');
S = await saved(); check(S.expenses[0].forOther === 'Sam' && S.expenses[0].note === 'Concert' && !S.ious.length, 'editing it keeps it out of the budget and makes no IOU');
await click('[data-act=editExp][data-id=f]'); await click('#sheet input[name=forOther]'); await click('#sheet button[type=submit]');
check((await saved()).expenses[0].forOther === '', 'unticking it makes it your own spending');

// 4. Savings already moved for time off stays moved, once, however many times the app opens
{
  const gen = { goals: { mom: { name: 'Payback', target: 0, contribs: [] }, ins: { name: 'Insurance fund', target: 0, due: '', start: '', contribs: [] }, trip: { name: 'Trip fund', target: 0, contribs: [] }, gen: { name: 'General savings', target: 0, contribs: [{ id: 'g', date: mAgo(2, 1), amount: 500 }] } } };
  const u = await fresh(base(Object.assign({ extras: {}, timeOffOn: true, timeOff: { [mk]: { income: 400, note: 'Trip', moved: 120 }, [lastMk]: { income: 250, note: '', moved: 0 } }, pulled: { [mk]: 30 } }, gen)));
  S = await saved(); check(S.pulled[mk] === 150 && S.timeOff[mk].moved === undefined && S.timeOff[mk].income === 400 && S.timeOffOn === undefined && S.extras.ious === true, 'money moved for time off becomes money pulled, and the notes stay');
  check(S.incomeFix[lastMk] === 250, 'a finished month with no paycheck keeps the income it was using');
  await ev('location.reload()'); await new Promise((r) => setTimeout(r, 1800));
  S = await saved(); check(S.pulled[mk] === 150, 'opening the app again changes nothing');
  await click('[data-act=tab][data-t=goals]'); check(/\$350\.00/.test(await flat()), 'General savings is $500 minus $150, the same as before');
}

// 5. Mahi gets the Trackers tab even with the old IOUs switch off. Someone else with it off does not.
await fresh(base({ persona: 'mahi', extras: { ious: false } })); check((await saved()).extras.ious === true, 'the tab is on for Mahi');
await fresh(base({ extras: { ious: false } })); check((await saved()).extras.ious === false, 'and stays off for anyone who had it off');

// 6. Trip fund as a way to pay: only once it has money, and an old trip purchase keeps it
await fresh(base({ expenses: [X('t', day(-1), 25, { fromTrip: true })] }));
await click('.addtab'); check(!(await ev(`!!document.querySelector('#sheet input[name=src][value=trip]')`)), 'no trip fund choice with an empty fund'); await click('#sheet [data-act=closeSheet]');
await hist(); await click('[data-act=editExp][data-id=t]'); check(await ev(`document.querySelector('#sheet input[name=src][value=trip]').checked`), 'an old trip purchase still says trip fund');
await click('#sheet button[type=submit]'); check((await saved()).expenses[0].fromTrip === true, 'and saving it keeps it there');
finish();

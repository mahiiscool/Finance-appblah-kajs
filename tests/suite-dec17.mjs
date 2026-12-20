// Fixes from the Dec 17 backup audit: missed paydays, trends pace, partly tracked months, spread history,
// rollover at a month end, saved last year in January, rollover counted once, insurance autopay, due day nag.
import { start, ev, check, click, text, fresh, finish, saved, setVal, day, mAgo, today, ymd } from './cdp.mjs';
const T = new Date(), dow = T.getDay(), dom = T.getDate();
const mk = today.slice(0, 7), first = mk + '-01', last = mAgo(1, 1).slice(0, 7);
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Lunch ' + id, account: 'chk', source: 'manual' }, extra || {});
const bud = () => ({ school: { amounts: { gas: 0 }, foodWeek: 60, income: 1300, savings: {} }, summer: { amounts: {}, foodWeek: 0, pay: 0, freq: 'biweekly', savings: {} } });
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, budget: bud() }, extra);
const flat = async () => (await text()).replace(/\s+/g, ' ');
const onTrack = async () => { await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]'); const m = (await flat()).match(/On track to save.*?\$([\d,.]+)/); return m ? parseFloat(m[1].replace(/,/g, '')) : null; };
await start();

// 1. A payday that went by with no paycheck is not counted as money still coming
{
  const paid = [first]; for (let d = 7; d < dom; d += 7) paid.push(mk + '-' + String(1 + d).padStart(2, '0'));
  const passed = paid.filter((d) => d < today);
  if (passed.length >= 2) {
    await fresh(base({ payFreq: 'weekly', paychecks: [{ id: 'p0', date: first, amount: 300 }], expenses: [X('e', today, 5)] }));
    const lo = await onTrack(); const tx = await flat();
    check(/had no paycheck logged, so (it is|they are) not counted/.test(tx), 'missed payday is named on the month result');
    await fresh(base({ payFreq: 'weekly', paychecks: paid.filter((d) => d <= today).map((d, i) => ({ id: 'p' + i, date: d, amount: 300 })), expenses: [X('e', today, 5)] }));
    const hi = await onTrack();
    check(lo !== null && hi !== null && lo < hi, 'on track to save is lower when a payday was missed (' + lo + ' vs ' + hi + ')');
  } else check(true, 'missed payday check skipped this early in the month');
}

// 2. Trends: a once a month bill is not stretched across the month
if (dom >= 5) {
  await fresh(base({ bills: [], expenses: [X('b', first, 200, { cat: 'subs', note: 'Bill', billId: 'x' })] }));
  await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=trends]');
  check(/On pace for ?\$200\.00/.test(await flat()), 'a $200 bill is on pace for $200, not more');
} else check(true, 'pace check skipped before the 5th');

// 3. Monthly report: a month you started partway is not compared against
await fresh(base({ expenses: [X('a', mAgo(1, 20), 50), X('b', today, 30)] }));
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=recap]'); await click('[data-act=rper][data-v=month]');
let tx = await flat();
check(/Last month was only partly tracked/.test(tx) && !/more than last month/.test(tx), 'partly tracked last month is not compared');

// 4. Changing Pay it back over keeps past weeks as they were
{
  const w1 = day(-dow - 14), w2 = day(-dow - 7);
  await fresh(base({ overCarryInit: true, overCarry: true, overSettle: false, overSince: w1, overSpread: 1, expenses: [X('a', w1, 120)] }));
  await click('[data-act=tab][data-t=more]');
  await ev(`(()=>{const b=[...document.querySelectorAll('[data-act=openMore]')].find(e=>e.dataset.v==='budgetEdit'); if(b) b.click();})()`);
  await new Promise((r) => setTimeout(r, 300));
  const hasSel = await ev(`!!document.querySelector('select[data-path=overSpread]')`);
  if (hasSel) {
    await setVal('select[data-path=overSpread]', '3');
    const S = await saved();
    check(S.overSpread === 3 && Array.isArray(S.spreadHist) && S.spreadHist.some((h) => h.v === 1 && h.until === day(-dow)), 'old spread is remembered for past weeks');
    await click('[data-act=tab][data-t=home]');
    tx = await flat();
    check(/\$0\.00 under/.test(tx) && !/\$40\.00 under/.test(tx), 'last week keeps the limit it had (paid back in one week)');
  } else check(false, 'Pay it back over choice not found');
}

// 5. Rollover does not carry into the new month days of a week (only checkable when this week started last month)
{
  const ws = day(-dow);
  if (ws.slice(0, 7) !== mk) {
    await fresh(base({ rollover: true, rollSince: day(-dow - 14), expenses: [X('a', day(-dow - 7), 1)] }));
    tx = await flat();
    check(/stopped when the new month started/.test(tx), 'unspent rollover stays with last month');
  } else check(true, 'month end rollover check skipped (this week started this month)');
}

// 6. Savings shows the year of the last finished month, so January still shows December
await fresh(base({ leftover: { start: last, before: 0, moved: {} }, paychecks: [{ id: 'p', date: mAgo(1, 2), amount: 1300 }], expenses: [X('a', mAgo(1, 3), 100), X('b', today, 1)] }));
tx = await flat();
check(tx.includes('Saved in ' + last.slice(0, 4)) && tx.includes(new Date(+last.slice(0, 4), +last.slice(5) - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })), 'last month shows in Saved in its own year');

// 7. Recent weeks: rollover is not counted as under twice
await fresh(base({ rollover: true, rollSince: day(-dow - 21), expenses: [X('a', day(-dow - 21), 1), X('b', today, 1)] }));
// Only the Recent weeks card: on a Sunday the weekly review also shows last week's limit with rollover in it.
tx = (await flat()).replace(/^.*?Recent weeks/, '').replace(/Bills this month.*$/, '');
check(!/\$1[12]\d\.\d\d under/.test(tx) && /\$60\.00 under/.test(tx), 'a week with nothing spent is $60 under, not $120');

// 8. Insurance fund: autopay is counted toward the target
{
  const due = ymd(new Date(T.getFullYear(), T.getMonth() + 5, 15));
  await fresh(base({ bills: [{ id: 'ib', name: 'Car insurance', amount: 200, day: 1, cat: 'insurance', added: mAgo(2, 1), auto: true, autoSince: last }], goals: { mom: { name: 'Mom payback', target: 0, contribs: [] }, ins: { name: 'Insurance fund', target: 1200, due, start: mAgo(2, 1), contribs: [] }, trip: { name: 'Trip fund', target: 0, contribs: [] }, gen: { name: 'General savings', target: 0, contribs: [] } } }));
  await click('[data-act=tab][data-t=goals]');
  check(/Autopay adds \$200\.00 a month/.test(await flat()), 'insurance fund counts the autopay');
}

// 9. Autopay bills with no due day are not flagged as missing a due day
await fresh(base({ bills: [{ id: 'a1', name: 'Phone', amount: 54, day: null, cat: 'phone', added: mAgo(1, 1), auto: true, autoSince: last }], expenses: [X('e', today, 1)] }));
check(!/has no due day|have no due day/.test(await flat()), 'autopay bill with no due day is not nagged');
finish();

// Month end numbers: what still has to come in agrees with on track, overspending follows the month it was spent in,
// covers come out of savings once, and a month that was never closed out keeps its reminder.
import { start, ev, check, click, text, fresh, finish, saved, day, mAgo, today, ymd } from './cdp.mjs';
const cur = today.slice(0, 7), m1 = mAgo(1, 1).slice(0, 7), m2 = mAgo(2, 1).slice(0, 7);
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Lunch ' + id, account: 'chk', source: 'manual' }, extra || {});
const bud = () => ({ school: { amounts: { gas: 150, haircut: 42 }, foodWeek: 60, income: 1300, savings: { mom: 0, gen: 0 } }, summer: { amounts: { gas: 150, haircut: 42 }, foodWeek: 60, pay: 1000, freq: 'biweekly', savings: { mom: 0, trip: 0, gen: 0 } } });
const goals = (g) => ({ mom: { name: 'Payback', target: 0, contribs: [] }, ins: { name: 'Insurance fund', target: 0, due: '', start: '', contribs: [] }, trip: { name: 'Trip fund', target: 0, contribs: [] }, gen: { name: 'General savings', target: 0, contribs: g } });
const base = (extra) => Object.assign({ persona: 'blank', mode: 'school', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, budget: bud(), bills: [], overCarryInit: true, overCarry: true, overSince: day(-120), leftover: { start: cur, before: 0, moved: {} }, expenses: [] }, extra);
const flat = async () => (await text()).replace(/\s+/g, ' ');
const month = async () => { await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]'); };
const cash = (s) => parseFloat(s.replace(/,/g, ''));
const near = (a, b) => Math.abs(a - b) < 0.02;
await start();
await ev('window.confirm = () => true');

// 1. Still has to come in and On track use the same costs, with the haircut and the week both over
await fresh(base({ incomeFix: { [cur]: 100 }, expenses: [X('h', today, 92, { cat: 'haircut' }), X('w', today, 400)] }));
await month();
let tx = await flat(), still = tx.match(/Still has to come in ?\$([\d,.]+)/), short = tx.match(/On track to be short.*?\$([\d,.]+)/);
check(still && short && near(cash(still[1]), cash(short[1])), 'still has to come in equals on track to be short (' + (still || [])[1] + ', ' + (short || [])[1] + ')');
check(/more than your plan of \$/.test(tx), 'says how far over the plan the month is headed');

// 2. The month is still going, so it never says stayed under the plan
await fresh(base({ expenses: [X('w', today, 1)] })); await month(); tx = await flat();
check(/under the plan so far|Under the plan so far/.test(tx) && !/stayed under the plan/.test(tx), 'mid month says so far, not stayed');

// 3. A week that runs into a new month: overspending from the new days carries, overspending from the old days does not
{
  const T = new Date(), add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  let first = new Date(T.getFullYear(), T.getMonth(), 1);
  const next = (f) => add(f, 7 - f.getDay());
  while (first.getDay() === 0 || ymd(next(first)) > today) first = new Date(first.getFullYear(), first.getMonth() - 1, 1);
  const sun = add(first, -first.getDay()), after = next(first), back = Math.round((add(T, -T.getDay()) - after) / 6048e5);
  const limit = async (spendOn, extra) => {
    await fresh(base(Object.assign({ overSince: ymd(sun), crossSince: ymd(sun), overSpread: 1, leftover: { start: '2020-01', before: 0, moved: {} }, expenses: [X('z', ymd(spendOn), 100)] }, extra)));
    await click('[data-act=tab][data-t=budget]');
    for (let i = 0; i < back; i++) await click('[data-act=wnav][data-d="-1"]');
    const t = await flat(), m = t.match(/of \$([\d,.]+) spent/); return { v: m ? cash(m[1]) : null, t };
  };
  let r = await limit(first); check(near(r.v, 20), 'spent on the 1st: the $40 over carries into the next week (' + r.v + ')');
  check(!/does not carry into this month/.test(r.t), 'and nothing says it was last month');
  r = await limit(add(first, -1)); check(near(r.v, 60) && /does not carry into this month/.test(r.t), 'spent the day before the 1st: it stays with last month (' + r.v + ')');
  r = await limit(first, { crossSince: ymd(after) }); check(near(r.v, 60), 'weeks from before this change keep their limit (' + r.v + ')');
}
await fresh(base({})); check((await saved()).crossSince === '2026-12-20', 'the start week is saved on the first open');

// 4. A cover comes out of General savings and counts toward the pull
{
  const c = { id: 'c1', ws: m1 + '-08', amount: 30, date: m1 + '-10' }, g = [{ id: 'g', date: m1 + '-01', amount: 500, note: 'Start' }];
  const st = (x) => base(Object.assign({ goals: goals(g), covers: [c], leftover: { start: m1, before: 0, moved: {} }, incomeFix: { [m1]: 100 }, expenses: [X('a', m1 + '-10', 200)] }, x));
  await fresh(st()); await ev('window.confirm = () => true'); tx = await flat();
  check(/Pull \$70\.00 from savings\. That counts the \$30\.00 you already took/.test(tx), 'short $100 with $30 covered asks for $70');
  await click('[data-act=pullSav]'); await click('[data-act=tab][data-t=goals]'); tx = await flat();
  check(/\$400\.00/.test(tx) && /\$30\.00 used to cover weeks/.test(tx), 'General savings goes from $500 to $400, the real shortfall');
  await click('[data-act=goalHist][data-k=gen]'); await click('[data-act=uncover][data-id=c1]'); tx = await flat();
  check(/\$430\.00/.test(tx) && !(await saved()).covers.length, 'Undo in History puts the cover back');
  // A good month: the covered money is still in checking, so it goes back with the leftover
  await fresh(st({ incomeFix: { [m1]: 300 } })); tx = await flat(); check(/left you \$130\.00/.test(tx), '$100 left plus the $30 cover');
  await click('[data-act=moveLeftover]'); await click('[data-act=tab][data-t=goals]'); check(/\$600\.00/.test(await flat()), 'savings ends up $100 higher, what the month really saved');
  // Balances follow only when Card balances is on, and undo puts back only what moved
  const acc = [{ id: 'chk', name: 'Checking', type: 'checking', balance: 100 }, { id: 'sav', name: 'Savings', type: 'savings', balance: 500 }], ws = day(-new Date().getDay());
  await fresh(base({ accounts: acc, autoBal: true, balSince: today, extras: { oil: false, ious: false, cards: true }, extrasV: 2, expenses: [X('b', today, 160, { noBal: true })] }));
  await ev('window.confirm = () => true'); await click('[data-act=coverSheet]'); await click('#sheet button[type=submit]');
  let S = await saved(); check(S.covers[0].ws === ws && near(S.accounts[0].balance, 100 + S.covers[0].amount) && near(S.accounts[1].balance, 500 - S.covers[0].amount), 'a cover moves savings to checking');
  await click('[data-act=tab][data-t=goals]'); await click('[data-act=goalHist][data-k=gen]'); await click('[data-act=uncover]');
  S = await saved(); check(near(S.accounts[0].balance, 100) && near(S.accounts[1].balance, 500), 'undo moves it back');
}

// 5. Two finished months never closed out: both still show
await fresh(base({ leftover: { start: m2, before: 0, moved: {} }, incomeFix: { [m2]: 100, [m1]: 300 }, expenses: [X('a', m2 + '-10', 150), X('b', m1 + '-10', 200)] }));
check(await ev(`!!document.querySelector('[data-act=pullSav][data-mk="${m2}"]') && !!document.querySelector('[data-act=moveLeftover][data-mk="${m1}"]')`), 'a pull from two months ago and last month both wait on Home');
await click(`[data-act=pullSav][data-mk="${m2}"]`);
check(await ev(`!document.querySelector('[data-act=pullSav][data-mk="${m2}"]') && !!document.querySelector('[data-act=moveLeftover][data-mk="${m1}"]')`), 'tapping one clears only that one');
finish();

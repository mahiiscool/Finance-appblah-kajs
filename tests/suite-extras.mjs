// IOUs and Card balances and payoff are extras: off for new setups, on for anyone who set up before.
import { start, ev, check, click, text, saved, fresh, finish, today, day } from './cdp.mjs';
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Lunch ' + id, account: 'chk', source: 'manual' }, extra || {});
await start();
// Someone who already uses the app keeps both
await fresh({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, expenses: [X('a', today, 5)], ious: [{ id: 'i', person: 'Sam', dir: 'owedToMe', amount: 20, reason: 'Pizza', date: day(-20), payments: [], settled: false }] });
let S = await saved();
check(S.extras.ious === true && S.extras.cards === true && S.extrasV === 2, 'existing setup keeps IOUs and cards on');
check(await ev(`!!document.querySelector('[data-act=tab][data-t=ious]')`) && !/Owed to me|Unpaid for over/.test(await text()), 'the Trackers tab shows, and IOUs stay off Home');
// A brand new install starts without them
await fresh({});
S = await saved();
check(S.extrasV === 2 && !S.extras.ious && !S.extras.cards, 'new install starts with IOUs and cards off');
// Off: no IOUs tab, no Bought for someone else, no card tools in More, purchases do not move balances
const off = { persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, extrasV: 2, extras: {}, autoBal: true, balSince: day(-5), expenses: [X('b', today, 5)],
  ious: [{ id: 'i', person: 'Sam', dir: 'owedToMe', amount: 20, reason: 'Pizza', date: day(-20), payments: [], settled: false }], accounts: [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: 100 }] };
await fresh(off);
let tx = await text();
check(!(await ev(`!!document.querySelector('[data-act=tab][data-t=ious]')`)) && !/Owed to me|Unpaid for over 2 weeks/.test(tx), 'IOUs hidden when off');
await click('.addtab'); check(!(await ev(`!!document.querySelector('#sheet input[name=forOther]')`)), 'no Bought for someone else on a new purchase');
await ev(`document.querySelector('#sheet input[name=amount]').value='12'`); await click('#sheet button[type=submit]');
S = await saved(); check(S.accounts[0].balance === 100, 'logging does not change balances when cards are off');
await click('[data-act=tab][data-t=more]'); tx = await text();
check(!/Cards and balances|Card payoff|Balance check/.test(tx), 'card tools hidden from More');
// Turning IOUs on brings the tab back
await click('[data-act=openMore][data-v=security]'); await click('[data-act=toggleExtra][data-id=ious]');
check(await ev(`!!document.querySelector('[data-act=tab][data-t=ious]')`), 'turning IOUs on shows the tab');
finish();

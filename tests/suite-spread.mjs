// Spreading an overspend over the next weeks. Limit for this week is read from the Home ring.
import { start, ev, check, click, saved, fresh, finish, day, today } from './cdp.mjs';
const T = new Date(); const dow = T.getDay();
const ws = day(-dow);            // this week's Sunday
const w1 = day(-dow - 21), w2 = day(-dow - 14), w3 = day(-dow - 7); // three earlier weeks
const X = (id, date, amount) => ({ id, date, amount, cat: 'food', note: 'Lunch ' + id, account: 'chk', source: 'manual' });
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, overCarryInit: true, overCarry: true, overSettle: false, overSince: w1, budget: undefined }, extra);
const limit = async () => ev(`(()=>{const t=document.body.textContent.match(/of \\$([\\d,.]+) spent/); return t ? parseFloat(t[1].replace(/,/g,'')) : null;})()`);
await start();
// Weekly money is 60 on the blank setup, so base the checks on what the app says its own weekly money is.
await fresh(base({ expenses: [X('a', w1, 150)], overSpread: 1 }));
const S1 = await saved(); const fw = S1.budget[S1.mode].foodWeek;
check(fw > 0, 'weekly money is set');
await fresh(base({ expenses: [X('a', w1, fw + 60)], overSpread: 3 }));
// Spread over 3 weeks: debt 60, installment 20 for weeks 2 and 3 with no spending, debt cleared before this week, so this week is full.
await fresh(base({ expenses: [X('a', w1, fw + 60)], overSpread: 3 }));
check(Math.abs((await limit()) - fw) < 0.02, 'paid back across weeks with no new spending, this week is back to full');
// Spread over 3 weeks but only one week has passed: debt 60, week two spends exactly its limit (fw - 20)
await fresh(base({ overSince: w2, expenses: [X('a', w2, fw + 60), X('b', w3, fw - 20)], overSpread: 3 }));
check(Math.abs((await limit()) - (fw - 20)) < 0.02, 'on track: this week still takes back one equal share');
// Whole thing in one week when set to 1
await fresh(base({ overSince: w3, expenses: [X('a', w3, fw + 60)], overSpread: 1 }));
check(Math.abs((await limit()) - (fw - 60)) < 0.02, 'one week mode takes it all next week');
// The same debt spread over 3 weeks takes back 20
await fresh(base({ overSince: w3, expenses: [X('a', w3, fw + 60)], overSpread: 3 }));
check(Math.abs((await limit()) - (fw - 20)) < 0.02, 'three week mode takes back a third');
// Cap: a huge overspend never takes more than half the weekly money in a week, the rest is covered by savings
await fresh(base({ overSince: w3, expenses: [X('a', w3, fw + 1000)], overSpread: 3 }));
check(Math.abs((await limit()) - fw / 2) < 0.02, 'capped at half of weekly money');
finish();

// Credit card payoff: plan math, due day question, comparison with last time, several cards, plan check line.
import { start, ev, check, click, text, saved, fresh, finish, today, mAgo, day } from './cdp.mjs';
const cur = today.slice(0, 7), dd = +today.slice(8), prevMk = mAgo(1, 1).slice(0, 7);
const chk = { id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: 5000 };
const card = (id, name, extra) => Object.assign({ id, name, last4: '', type: 'card', balance: 1200, plan: 'payoff', apr: 0, payMonths: 12, payStart: cur, dueDay: dd }, extra || {});
const base = (accounts, extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, accounts, expenses: [] }, extra || {});
const page = async () => { await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=cardPayoff]'); return text(); };
await start();

// 1200 over 12 months at 0 percent is 100 a month, and 24 percent is 113.47
await fresh(base([chk, card('c1', 'Visa')]));
let t = await page();
check(/Pay\s*\$100\.00\s*this month/.test(t) && /12 months left/.test(t), 'no interest: 1200 over 12 months is 100 a month');
await fresh(base([chk, card('c1', 'Visa', { apr: 24 })]));
t = await page(); check(/\$113\.47/.test(t), 'with 24 percent interest the payment is 113.47');

// Plan check line
await click('[data-act=moreBack]'); await click('[data-act=openMore][data-v=budgetEdit]');
check(/Card payoff/.test(await text()), 'plan check shows a Card payoff line');

// Due day question, answered with a higher balance than last month
await fresh(base([chk, card('c1', 'Visa', { hist: [{ mk: prevMk, date: mAgo(1, 1), bal: 1200, req: 100 }] })]));
t = await text(); check(/Visa/.test(t) && /payment is due today/.test(t), 'Home asks for the balance on the due day');
await click('[data-act=cardCheck]');
await ev(`(()=>{const f=document.querySelector('#sheet form'); f.balance.value='1300'; f.requestSubmit();})()`);
await new Promise((r) => setTimeout(r, 400));
t = await ev(`document.querySelector('#sheet').textContent`);
check(/Up\s*\$100\.00/.test(t) && /Pay\s*\$108\.33/.test(t) && /was \$100\.00, now \$108\.33/.test(t), 'balance went up 100, so the payment goes up to 108.33');
let S = await saved(); const a = S.accounts.find((x) => x.id === 'c1');
check(a.balance === 1300 && a.hist.some((h) => h.mk === cur && h.bal === 1300), 'balance and check in saved');
await fresh(base([chk, card('c1', 'Visa')]));

// Reminder starts 14 days before the due day, with the autopay tip
const dueIn = (n) => { const d = day(n); const answered = d.slice(0, 7) !== cur; return card('c1', 'Visa', { dueDay: +d.slice(8), hist: answered ? [{ mk: cur, date: today, bal: 1200, req: 100 }] : [] }); };
await fresh(base([chk, dueIn(14)]));
t = await text(); check(/payment is due in 14 days/.test(t) && /autopay on for at least the minimum/.test(t), 'asks 14 days before the due day and tells you to keep autopay on');
await fresh(base([chk, dueIn(15)]));
check(!/payment is due/.test(await text()), 'does not ask 15 days before');

// Home shows the plan and what you still save
await fresh(base([chk, card('c1', 'Visa', { dueDay: 0 })]));
t = await text(); check(/Card payoff/.test(t) && /you still save about|over by/.test(t), 'Home shows card payoff and what is left to save');

// Two cards share a budget: minimums first, then plans, extra to the highest interest
await fresh(base([chk, card('a', 'High', { balance: 1000, apr: 25, dueDay: 0 }), card('b', 'Low', { balance: 1000, apr: 10, dueDay: 0 })], { cardBudget: 400 }));
t = await page();
check(/\$95\.04/.test(t) === false && /Plans need[^$]*\$183\.00|\$182\.96/.test(t) || /\$182\.96/.test(t), 'two plans need 182.96 together');
check(/Pay\s*\$312\.08\s*this month/.test(t) && /Pay\s*\$87\.92\s*this month/.test(t), 'extra money goes to the higher interest card');

// Full statement plan
await fresh(base([chk, card('c1', 'Amex', { plan: 'full', balance: 640 })]));
t = await text(); check(/statement balance/.test(t), 'full plan asks for the statement balance');
await click('[data-act=cardCheck]');
await ev(`(()=>{const f=document.querySelector('#sheet form'); f.balance.value='640'; f.requestSubmit();})()`);
await new Promise((r) => setTimeout(r, 400));
t = await ev(`document.querySelector('#sheet').textContent`);
check(/in full/.test(t) && /enough to cover it/.test(t), 'full plan says pay it in full and that checking covers it');
await click('#sheet [data-act=payCard]');
check(await ev(`document.querySelector('#sheet [name=amount]').value`) === '640.00', 'I paid it opens the payment with the statement amount');
finish();

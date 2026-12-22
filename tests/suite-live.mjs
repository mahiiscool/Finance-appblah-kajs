// Living in the app like a person: closing a month and then remembering a purchase or a paycheck, a bill that cost less than usual,
// overspending near the end of a month, typing one total for the month, and getting a raise later. All numbers are made up.
import { start, ev, send, check, click, text, saved, fresh, setVal, finish, nav } from './cdp.mjs';
const X = (id, date, amount, cat, extra) => Object.assign({ id, date, amount, cat: cat || 'food', note: 'Item ' + id, account: 'chk', source: 'manual' }, extra || {});
const P = (id, date, amount) => ({ id, date, amount, v: 2, goals: [] });
let script = null, url = '';
const at = async (d) => {
  if (script) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script });
  const src = `(() => { const O = Date, b = new O('${d}T12:00:00').getTime() - O.now(); window.Date = class extends O { constructor(...a) { if (a.length) super(...a); else super(O.now() + b); } static now() { return O.now() + b; } }; window.confirm = () => true; })()`;
  script = (await send('Page.addScriptToEvaluateOnNewDocument', { source: src })).result.identifier;
};
// Same saved data, another day
const later = async (d) => { await saved(); await at(d); await nav(url); await new Promise((r) => setTimeout(r, 900)); };
const GYM = { id: 'gym', name: 'Gym', amount: 30, day: 1, cat: 'gym', auto: true, autoSince: '2026-12', asked: true }, CUT = { id: 'cut', name: 'Haircut', amount: 40, day: null, cat: 'haircut', asked: true };
const mode = (o) => Object.assign({ amounts: { gas: 100, gym: 30, haircut: 40 }, foodWeek: 70, savings: { mom: 0, trip: 0, gen: 0 } }, o);
const goals = () => ({ mom: { name: 'Payback', target: 0, contribs: [] }, ins: { name: 'Insurance fund', target: 0, due: '', start: '', contribs: [] }, trip: { name: 'Trip fund', target: 0, contribs: [] }, gen: { name: 'General savings', target: 0, contribs: [{ id: 'g0', date: '2026-11-01', amount: 1000, note: 'Start' }] } });
const base = (extra) => Object.assign({ persona: 'blank', mode: 'school', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: '2026-12-31', payFreq: 'weekly', handSince: '2026-12', budget: { school: mode({ income: 1300 }), summer: mode({ pay: 1000, freq: 'biweekly' }) }, bills: [GYM, CUT], goals: goals(),
  overCarryInit: true, overCarry: true, overSince: '2026-11-29', crossSince: '2026-11-29', leftover: { start: '2026-12', before: 0, moved: {} }, paychecks: [], expenses: [] }, extra);
const card = (label) => ev(`(() => { const c = [...document.querySelectorAll('.screen > .card')].find((x) => { const l = x.querySelector('.label'); return l && l.textContent === ${JSON.stringify(label)}; }); return c ? c.textContent.replace(/\\s+/g, ' ') : ''; })()`);
const home = () => click('.tabbar [data-t=home]');
const december = async () => { await click('.tabbar [data-t=budget]'); await click('.seg [data-act=bview][data-v=month]'); for (let i = 0; i < 3 && !/December 2026/.test(await ev(`document.querySelector('[data-act=mnav]').parentElement.textContent`)); i++) await click('[data-act=mnav][data-d="-1"]'); };
const buy = async (amount, cat, date) => { await click('.tabbar [data-act=add]'); await setVal('#sheet input[name=amount]', String(amount)); await ev(`document.querySelector('#c_${cat}').click()`); await setVal('#sheet input[name=date]', date); await click('#sheet button[type=submit]'); };
const paid = async (amount, date) => { await home(); await click('[data-act=paycheck]'); await setVal('#sheet input[name=amount]', String(amount)); await setVal('#sheet input[name=date]', date); await click('#sheet button[type=submit]'); await home(); };
const onTrack = async () => { await home(); const m = (await card('Savings')).match(/on track to (save|be short)\s*\$([\d,.]+)/); return m ? +m[2].replace(/,/g, '') * (m[1] === 'save' ? 1 : -1) : null; };
// General savings the way Goals counts it: put in, minus pulled
const gen = async () => { const s = await saved(); return Math.round((s.goals.gen.contribs.reduce((a, c) => a + c.amount, 0) - Object.values(s.pulled || {}).reduce((a, v) => a + v, 0)) * 100) / 100; };
const near = (a, b) => a !== null && Math.abs(a - b) < 0.011;
// December: 5 paychecks of 250 is 1250. Gym 30, gas 100, haircut 40, food 80 is 250. Saved 1000.
const dec = (n) => base({ paychecks: ['02', '09', '16', '23', '30'].slice(0, n === undefined ? 5 : n).map((d, i) => P('p' + i, '2026-12-' + d, 250)), expenses: [X('a', '2026-12-10', 80), X('b', '2026-12-11', 100, 'gas'), X('c', '2026-12-12', 40, 'haircut')] });
await start();

// 1. Moved the leftover, then remembered a purchase, then another
await at('2027-01-02'); url = await fresh(dec());
check(/December 2026 left you \$1,000\.00/.test(await card('To do')), 'December left 1000');
await click('[data-act=moveLeftover]'); check(await gen() === 2000 && !/December 2026/.test(await card('To do')), 'moved, and Home stops asking');
await buy(45, 'fun', '2026-12-31'); await home(); let c = await card('To do');
check(/December 2026 changed after you moved \$1,000\.00 to savings/.test(c) && /pull \$45\.00 back/.test(c), 'a late 45 purchase asks for 45 back');
await december(); c = await card('Savings pull'); check(/Moved to savings after/.test(c) && /Pull back from savings.*\$45\.00/.test(c), 'the Month screen says the same');
await home(); await click('[data-act=pullSav]'); check(await gen() === 1955 && !/December 2026/.test(await card('To do')), 'pulled back, and savings is exactly what December saved');
await december(); c = await card('Savings pull'); check(/Savings is right for this month/.test(c) && !/Still to pull/.test(c), 'the Month screen is settled');

// 2. Deleting the Left over entry opens the month again
url = await fresh(dec()); await click('[data-act=moveLeftover]');
await saved(); await ev(`(() => { const b = document.createElement('button'); b.dataset.act = 'delContrib'; b.dataset.k = 'gen'; b.dataset.id = ''; b.id = 'dc'; document.querySelector('.screen').append(b); })()`);
let S = await saved(); const id = S.goals.gen.contribs.find((x) => x.left === '2026-12').id; await ev(`document.querySelector('#dc').dataset.id = ${JSON.stringify(id)}`); await click('#dc');
await home(); check(await gen() === 1000 && /December 2026 left you \$1,000\.00/.test(await card('To do')), 'deleting what December left asks about December again');

// 3. Short month pulled, then the missing paychecks get logged
const short = dec(1); short.paychecks[0].amount = 100; url = await fresh(short);
check(/Pull \$150\.00 from savings/.test(await card('To do')), 'December was 150 short'); await click('[data-act=pullSav]'); check(await gen() === 850, 'pulled 150');
await paid(250, '2026-12-30'); c = await card('To do'); check(/December 2026 left you \$250\.00/.test(c) && /counts the \$150\.00 you already took from savings/.test(c), 'the late paycheck puts back what was pulled too');
await click('[data-act=moveLeftover]'); check(await gen() === 1100, 'savings is up by the 100 December really saved');
await paid(250, '2026-12-23'); c = await card('To do'); check(/changed after you moved/.test(c) && /\$250\.00 more/.test(c), 'and one more paycheck asks for just that one');
await click('[data-act=moveLeftover]'); check(await gen() === 1350, 'savings is right again');

// 4. Bills that cost less, were left off, or were barely started
await at('2026-12-15'); const mid = (ex, more) => base(Object.assign({ paychecks: [P('p', '2026-12-02', 300), P('q', '2026-12-09', 300)], expenses: ex }, more));
url = await fresh(mid([])); const plain = await onTrack();
url = await fresh(mid([X('h', '2026-12-14', 25, 'haircut')])); check(near(await onTrack(), plain + 15), 'a 25 haircut instead of 40 is 15 more saved');
url = await fresh(mid([X('h', '2026-12-14', 52, 'haircut')])); check(near(await onTrack(), plain - 12), 'a 52 haircut is 12 less');
url = await fresh(mid([X('h', '2026-12-14', 8, 'haircut')])); check(near(await onTrack(), plain), 'an 8 tip is not the haircut, so the rest is still planned');
url = await fresh(mid([], { autoSkip: { 'gym|2026-12': true } })); check(near(await onTrack(), plain + 30), 'a gym month left off is 30 more saved');
url = await fresh(mid([X('g', '2026-12-14', 40, 'gas')])); check(near(await onTrack(), plain), 'gas so far does not change anything, the rest is still planned');
// A small purchase of the same type never stops autopay
const LATE = Object.assign({}, GYM, { day: 14 }); url = await fresh(mid([X('s', '2026-12-05', 6, 'gym')], { bills: [LATE, CUT] })); S = await saved();
check(S.expenses.some((e) => e.billId === 'gym' && e.amount === 30), 'a 6 dollar locker at the gym does not stop the 30 membership from counting');

// 5. Overspending shows in on track right away, not on Sunday
await at('2026-12-19'); url = await fresh(mid([X('w', '2026-12-18', 100)])); const sat = await onTrack(); await later('2026-12-20'); const sun = await onTrack();
check(near(sat, sun), `on track does not jump on Sunday after overspending (${sat}, ${sun})`);

// 6. One total typed for the month
await at('2027-01-02'); url = await fresh(Object.assign(dec(0), { incomeFix: { '2026-12': 1300 } })); await december();
check(!/Pay missed/.test(await card('Savings pull')) && /Income\s*The income you typed\s*\$1,300\.00/.test(await card('Month result')), 'a typed total is the pay, so nothing is missed'); await home();
check(!/paycheck was due around Dec/.test(await card('To do')), 'and Home does not ask for a December paycheck');
url = await fresh(Object.assign(dec(3), { incomeFix: { '2026-12': 900 } })); await paid(250, '2026-12-30'); S = await saved();
check((S.incomeFix || {})['2026-12'] === undefined && /left you \$750\.00/.test(await card('To do')), 'paychecks that pass the typed total win: 1000 made, 250 spent');

// 7. A raise and a cancelled bill later leave December alone
await at('2026-12-31'); url = await fresh(Object.assign(dec(), { paychecks: ['02', '09', '16', '23', '30'].map((d, i) => P('p' + i, '2026-12-' + d, 260)) }));
await later('2027-01-02'); await december(); const was = [await card('Savings pull'), await card('Month result'), await card('Spent vs budget')];
S = await saved(); check(S.monthNotes['2026-12'].pay === 1300 && S.monthNotes['2026-12'].amounts.gym === 30, 'December wrote down its own pay and budget');
S.budget.school.income = 2600; S.budget.school.amounts.gym = 0; S.budget.school.amounts.gas = 60; S.bills = S.bills.filter((b) => b.id !== 'gym'); url = await fresh(S); await december();
const now = [await card('Savings pull'), await card('Month result'), await card('Spent vs budget')];
check(was[0] && was[1] && was.every((x, i) => x.replace(/\. Autopay/g, '') === now[i].replace(/\. Autopay/g, '')), 'double the pay and no gym from January on, and December reads the same');
finish();

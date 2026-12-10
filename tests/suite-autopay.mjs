// Autopay bills and the month math: paychecks minus bills minus everything you logged. Nothing can be counted twice.
import { start, ev, sleep, check, click, text, saved, fresh, setVal, finish, day, mAgo, today, nav } from './cdp.mjs';
const cur = today.slice(0, 7), lastMk = mAgo(1, 1).slice(0, 7), dd = +today.slice(8);
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Lunch ' + id, account: 'chk', source: 'manual' }, extra || {});
const chk = (bal) => [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: bal }];
const phone = (extra) => Object.assign({ id: 'b1', name: 'Phone', amount: 54, day: null, cat: 'phone', auto: true, autoSince: cur }, extra || {});
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, autoBal: true, balSince: mAgo(1, 1), accounts: chk(500), expenses: [X('ok', day(0), 10)] }, extra);
const billExp = (S, id) => S.expenses.filter((e) => e.billId === (id || 'b1'));
await start();

// Counted on the 1st, once, and the balance follows
let u = await fresh(base({ bills: [phone()] }));
let S = await saved(); let be = billExp(S);
check(be.length === 1 && be[0].amount === 54 && be[0].date === cur + '-01' && be[0].autoMk === cur && be[0].source === 'bill' && be[0].cat === 'phone', 'autopay bill checked off on the 1st by itself');
check(S.accounts[0].balance === 446, 'checking balance goes down once');
await click('[data-act=tab][data-t=budget]'); await click('[data-act=tab][data-t=home]'); await nav(u); await sleep(900);
S = await saved(); check(billExp(S).length === 1 && S.accounts[0].balance === 446, 'reopening the app never adds it again');

// Unchecking it is remembered for that month, checking it again counts it once
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=bills]');
check(/Autopay/.test(await text()) && /counted on the 1st/.test(await text()), 'bills list shows Autopay');
await click('[data-act=billPaid][data-id=b1]');
S = await saved(); check(billExp(S).length === 0 && S.autoSkip && S.autoSkip['b1|' + cur] && S.accounts[0].balance === 500, 'unchecking takes it out and remembers');
await nav(u); await sleep(900); S = await saved(); check(billExp(S).length === 0, 'stays off after reopening');
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=bills]'); check(/Left off this month/.test(await text()), 'says it was left off');
await click('[data-act=billPaid][data-id=b1]');
S = await saved(); check(billExp(S).length === 1 && !S.autoSkip['b1|' + cur] && S.accounts[0].balance === 446, 'checking it again counts it once');

// A bank charge already logged is matched, not doubled
await fresh(base({ bills: [phone()], expenses: [X('v', day(0), 54, { cat: 'other', note: 'VERIZON PHONE' })] }));
S = await saved(); be = billExp(S);
check(be.length === 1 && be[0].id === 'v' && be[0].cat === 'phone' && S.expenses.length === 1, 'existing bank charge matched instead of a second one');

// Deleting the autopay purchase is remembered
u = await fresh(base({ bills: [phone()] }));
S = await saved(); const aid = billExp(S)[0].id;
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=hist]'); await click(`[data-act=editExp][data-id="${aid}"]`);
await ev(`window.confirm=()=>true`); await click('#sheet [data-act=delExp]');
S = await saved(); check(billExp(S).length === 0 && S.autoSkip['b1|' + cur], 'deleted autopay purchase remembered');
await nav(u); await sleep(900); S = await saved(); check(billExp(S).length === 0, 'and not added back');

// Months missed while the app was closed are filled in, each once
u = await fresh(base({ bills: [phone({ autoSince: lastMk })] }));
S = await saved(); be = billExp(S);
check(be.length === 2 && be.some((e) => e.autoMk === lastMk && e.date === lastMk + '-01') && be.some((e) => e.autoMk === cur), 'last month and this month both counted');
await nav(u); await sleep(900); S = await saved(); check(billExp(S).length === 2, 'still two after reopening');

// A due day later this month waits for that day
if (dd < 28) {
  await fresh(base({ bills: [phone({ day: 28 })] }));
  S = await saved(); check(billExp(S).length === 0, 'not counted before its due day');
  await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]');
  check(/Phone autopay on/.test(await text()), 'month view says when autopay comes');
}
// Autopay off: nothing happens by itself
await fresh(base({ bills: [phone({ auto: false })] }));
S = await saved(); check(billExp(S).length === 0, 'a bill without autopay is never checked off by itself');

// Adding a bill with Autopay ticked
await fresh(base({ bills: [] }));
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=bills]'); await click('[data-act=addBill]');
await setVal('#sheet input[name=name]', 'Gym'); await setVal('#sheet input[name=amount]', '25');
await click('#sheet input[name=auto]'); await click('#sheet button[type=submit]');
S = await saved(); let g = S.bills.find((b) => b.name === 'Gym');
check(g && g.auto === true && g.autoSince === cur && billExp(S, g.id).length === 1, 'new autopay bill saved and counted');
await click(`[data-act=editBill][data-id="${g.id}"]`); check(await ev(`document.querySelector('#sheet input[name=auto]').checked`), 'edit shows Autopay ticked');
await click('#sheet input[name=auto]'); await click('#sheet button[type=submit]');
S = await saved(); g = S.bills.find((b) => b.name === 'Gym'); check(g.auto === false && !g.autoSince && billExp(S, g.id).length === 1, 'turning Autopay off keeps what was already counted');

// Bank import of the same charge is flagged as already logged
await fresh(base({ bills: [phone()] }));
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=import]');
const csv = `Date,Description,Amount\n${day(0)},VERIZON WIRELESS,-54.00\n`;
await ev(`(()=>{const i=document.getElementById('csvfile'); const dt=new DataTransfer(); dt.items.add(new File([${JSON.stringify(csv)}],'b.csv',{type:'text/csv'})); i.files=dt.files; i.dispatchEvent(new Event('change',{bubbles:true}));})()`);
await sleep(700);
if (await ev(`!!document.querySelector('form[data-form=csvmap]')`)) { await click('form[data-form=csvmap] button[type=submit]'); await sleep(500); }
check(await ev(`document.querySelectorAll('[data-f=on]').length`) === 1 && await ev(`![...document.querySelectorAll('[data-f=on]')].some(c=>c.checked)`), 'import leaves the matching charge unchecked');

// Month math for a finished month: paychecks minus bills minus what you logged
const done = (pay, extra) => base(Object.assign({ leftover: { start: lastMk, before: 0, moved: {} }, accounts: chk(0),
  paychecks: [{ id: 'p', date: lastMk + '-15', amount: pay }],
  bills: [{ id: 'bi', name: 'Car insurance fund', amount: 200, day: null, cat: 'insurance', auto: true, autoSince: lastMk }],
  expenses: [X('f', lastMk + '-10', 100), X('gs', lastMk + '-12', 50, { cat: 'gas', note: 'Shell' })] }, extra));
await fresh(done(1000));
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]'); await click('[data-act=mnav][data-d="-1"]');
let tx = await text();
check(/Savedthismonth\$650\.00/.test(tx.replace(/\s+/g, '')), 'saved = 1000 paycheck minus 200 autopay minus 150 logged');
check(/The month cost/.test(tx) && /Bills \$200\.00 plus what you logged \$150\.00/.test(tx), 'savings pull shows what the month cost');
check(/Nothing to pull from savings/.test(tx), 'nothing to pull when paychecks covered it');
await fresh(done(200));
tx = await text(); check(/spent \$350\.00\. Pull \$150\.00 from savings/.test(tx), 'short month: To do says pull the difference');
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]'); await click('[data-act=mnav][data-d="-1"]');
tx = (await text()).replace(/\s+/g, ''); check(/Pullfromsavings\$150\.00/.test(tx) && /Overyourincome\$150\.00/.test(tx), 'month view agrees: pull 150');
// A bill that was never checked off is pointed out, not guessed
await fresh(done(1000, { bills: [{ id: 'bi', name: 'Car insurance fund', amount: 200, day: null, cat: 'insurance', auto: true, autoSince: lastMk }, { id: 'bg', name: 'Gym', amount: 25, day: null, cat: 'gym' }] }));
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]'); await click('[data-act=mnav][data-d="-1"]');
check(/Not checked off: Gym \$25\.00/.test(await text()), 'unchecked bill in a finished month is pointed out');
// Typical month comparison
const bud = { school: { amounts: { gas: 150 }, foodWeek: 50, income: 1300, savings: {} }, summer: { amounts: {}, foodWeek: 0, pay: 0, freq: 'biweekly', savings: {} } };
await fresh(done(1000, { budget: bud }));
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]'); await click('[data-act=mnav][data-d="-1"]');
tx = await text(); const dys = await ev(`document.body.textContent.match(/plus (\\d+) days of weekly money/)[1]`);
const typ = Math.round((1300 - 150 - Math.round(50 * +dys / 7 * 100) / 100) * 100) / 100, diff = Math.round((650 - typ) * 100) / 100;
check(/Usually saves/.test(tx) && tx.replace(/\s+/g, '').includes('Usuallysaves$' + typ.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')), 'typical month = usual income minus whole budget');
check(tx.includes('$' + Math.abs(diff).toFixed(2) + ' ' + (diff > 0 ? 'more' : 'less') + ' than a typical month'), 'compares this month to a typical one');
// This month: on track line
await click('[data-act=mnav][data-d="1"]'); check(/On track to (save|be short)/.test(await text()), 'current month shows where it is headed');

// Mahi's one time switch: autopay on, Amazon Prime added, all only once
u = await fresh({ persona: 'mahi', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, expenses: [X('m', day(0), 5)] });
S = await saved();
const autos = S.bills.filter((b) => b.auto).map((b) => b.cat).sort().join(',');
check(S.bills.filter((b) => /prime/i.test(b.name)).length === 1 && S.bills.find((b) => /prime/i.test(b.name)).amount === 14.99, 'Amazon Prime added once at 14.99');
check(autos === 'flexpay,gym,insurance,mompay,phone,subs,subs,subs,subs,subs', 'fixed bills and subscriptions are autopay');
check(S.bills.some((b) => b.cat === 'haircut' && !b.auto), 'haircut is a bill you check off yourself');
check(S.budget.school.amounts.subs === 52.98, 'subscriptions budget includes Prime');
const nB = S.expenses.filter((e) => e.billId).length;
check(nB === 10, 'every autopay bill counted this month (' + nB + ')');
await nav(u); await sleep(900); S = await saved();
check(S.expenses.filter((e) => e.billId).length === 10 && S.bills.filter((b) => /prime/i.test(b.name)).length === 1, 'reopening adds nothing twice');
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=check]'); check(/Everything checks out/.test(await text()), 'Check my numbers finds nothing wrong');
// Help explains it
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=guide]');
tx = await text(); check(/How your month adds up/.test(tx) && /Autopay bills/.test(tx), 'help has both new pages');
// Blank setup gets no autopay by itself
await fresh(base({}));
S = await saved(); check(!S.bills.some((b) => b.auto) && !S.bills.some((b) => /prime/i.test(b.name)) && !S.autoPayInit, 'blank setup is untouched');
// Autopay on a credit card: the card owes more, checking is untouched
const card = { id: 'qs', name: 'Quicksilver', last4: '', type: 'card', balance: 100 };
await fresh(base({ accounts: chk(500).concat([card]), bills: [{ id: 'sn', name: 'Snapchat', amount: 5, day: null, cat: 'subs', auto: true, autoSince: cur, account: 'qs' }] }));
S = await saved(); be = billExp(S, 'sn');
check(be.length === 1 && be[0].account === 'qs', 'card autopay is logged on the card');
check(S.accounts[0].balance === 500 && S.accounts[1].balance === 105, 'card balance goes up, checking stays the same');
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=bills]');
check(/on Quicksilver/.test(await text()), 'bills list says which card');
await click('[data-act=editBill][data-id=sn]'); check(await ev(`document.querySelector('#sheet select[name=account]').value`) === 'qs', 'edit shows the card picked');
await setVal('#sheet select[name=account]', 'chk'); await click('#sheet button[type=submit]');
S = await saved(); check(S.bills[0].account === 'chk', 'paid from can be changed');
// A bill pointing at a deleted card falls back to checking and is flagged
await fresh(base({ bills: [{ id: 'sn', name: 'Snapchat', amount: 5, day: null, cat: 'subs', auto: true, autoSince: cur, account: 'gone' }] }));
S = await saved(); check(billExp(S, 'sn')[0].account === 'chk', 'missing card falls back to checking');
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=check]'); check(/account that was deleted/.test(await text()), 'Check my numbers points it out');

// Budget items with no bill can be made a bill in one tap, or skipped
const bud2 = { school: { amounts: { gas: 150, phone: 54 }, foodWeek: 50, income: 1300, savings: {} }, summer: { amounts: {}, foodWeek: 0, pay: 0, freq: 'biweekly', savings: {} } };
await fresh(base({ budget: bud2, bills: [] }));
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=bills]');
tx = await text(); check(/not a bill yet/.test(tx) && !(await ev(`!!document.querySelector('[data-act=nbSkip][data-id=gas]')`)), 'lists budget items with no bill, never gas');
await click('[data-act=nbMake][data-id=phone]');
check(await ev(`document.querySelector('#sheet input[name=amount]').value`) === '54' && await ev(`document.querySelector('#sheet input[name=auto]').checked`), 'make it a bill fills in the amount with Autopay ticked');
await click('#sheet button[type=submit]');
S = await saved(); const ph = S.bills.find((b) => b.cat === 'phone');
check(ph && ph.auto && billExp(S, ph.id).length === 1, 'phone is now an autopay bill');
check(!/not a bill yet/.test(await text()), 'nothing left in that list');

// One time tidy for Mahi: duplicate Gym merged, missing bills added, Snapchat on the card
const dupState = { persona: 'mahi', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, autoPayInit: true, momStrict: true, budgetNov2026: true, noDadPay: true, poolSpend: true, spendTypes: true, overCarryInit: true,
  accounts: chk(500).concat([card]),
  cats: [{ id: 'gas', name: 'Gas', kind: 'fixed' }, { id: 'insurance', name: 'Car insurance', kind: 'fixed' }, { id: 'phone', name: 'Phone', kind: 'fixed' }, { id: 'gym', name: 'Gym', kind: 'fixed' }, { id: 'haircut', name: 'Haircut', kind: 'fixed' }, { id: 'mompay', name: 'Mom payback', kind: 'fixed' }, { id: 'subs', name: 'Subscriptions', kind: 'fixed' }, { id: 'g2', name: 'Gym', kind: 'fixed', custom: true }, { id: 'food', name: 'Food', kind: 'flex' }, { id: 'other', name: 'Other', kind: 'flex' }],
  budget: { school: { amounts: { gas: 150, insurance: 200, phone: 54, gym: 0, haircut: 42, mompay: 150, subs: 5, g2: 25 }, foodWeek: 60, income: 1300, savings: { mom: 150, gen: 0 } }, summer: { amounts: { gym: 25, g2: 25 }, foodWeek: 60, pay: 0, freq: 'biweekly', savings: { mom: 0 } } },
  bills: [{ id: 'gy', name: 'Gym', amount: 25, day: null, cat: 'g2', auto: true, autoSince: cur }, { id: 'sn', name: 'Snapchat', amount: 5, day: null, cat: 'subs' }],
  expenses: [X('m', day(0), 5)] };
u = await fresh(dupState);
S = await saved();
check(!S.cats.some((c) => c.id === 'g2') && S.bills.find((b) => b.id === 'gy').cat === 'gym' && S.budget.school.amounts.gym === 25 && S.budget.summer.amounts.gym === 25 && !('g2' in S.budget.school.amounts), 'duplicate Gym merged into the real one');
const byCat = (c) => S.bills.filter((b) => b.cat === c);
check(['insurance', 'phone', 'mompay'].every((c) => byCat(c).length === 1 && byCat(c)[0].auto) && byCat('haircut').length === 1 && !byCat('haircut')[0].auto && !byCat('gas').length, 'missing bills added: autopay ones, haircut by hand, no gas bill');
const sn = S.bills.find((b) => b.id === 'sn'); check(sn.auto && sn.account === 'qs' && billExp(S, 'sn')[0].account === 'qs', 'Snapchat autopays on Quicksilver');
check(S.budget.school.savings.mom === 0, 'Mom payback is not planned twice');
await nav(u); await sleep(900); const S2 = await saved();
check(S2.bills.length === S.bills.length && S2.expenses.length === S.expenses.length, 'running again changes nothing');
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=bills]'); check(!/not a bill yet/.test(await text()), 'Mahi has nothing left without a bill');
finish();

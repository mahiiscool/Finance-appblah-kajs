// Trip mode, wishlist, yearly costs, search, trends, help, backup, older saved data.
import { start, ev, sleep, shot, check, click, text, toastText, saved, fresh, setVal, finish, day, mAgo, today } from './cdp.mjs';
let ex = [], k = 0;
const E = (date, amount, cat, note, extra) => ex.push(Object.assign({ id: 'e' + (++k), date, amount, cat, note, account: 'chk', source: 'manual' }, extra || {}));
for (let m = 6; m >= 1; m--) { E(mAgo(m, 3), 40 + (6 - m) * 25, 'food', 'Groceries'); E(mAgo(m, 10), 30, 'fun', 'Movies'); E(mAgo(m, 15), 150, 'gas', 'Shell'); E(mAgo(m, 20), 20 + (m > 3 ? 40 : 0), 'shop', 'Target'); }
E(day(-1), 35, 'food', 'Beach lunch', { fromTrip: true });
E(today, 12, 'food', 'Coffee', { fromTrip: true });
const state = { persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 0, expenses: ex,
  goals: { mom: { name: 'Payback', target: 0, contribs: [] }, ins: { name: 'Insurance fund', target: 0, due: '', start: '', contribs: [] }, trip: { name: 'Trip fund', target: 0, contribs: [{ id: 'c1', date: mAgo(2, 1), amount: 600 }] }, gen: { name: 'General savings', target: 0, contribs: [{ id: 'g1', date: mAgo(1, 5), amount: 150 }, { id: 'g2', date: mAgo(2, 5), amount: 90 }] } },
  trips: [{ id: 't1', name: 'Florida', start: day(-2), end: day(4), budget: 700, seen: false }, { id: 't0', name: 'Chicago', start: mAgo(3, 1), end: mAgo(3, 3), budget: 200, seen: true }],
  wish: [{ id: 'w1', name: 'Headphones', price: 89.99, wait: 3, note: 'Best Buy', added: day(-5), status: 'wait' }, { id: 'w2', name: 'Jacket', price: 60, wait: 7, added: day(-1), status: 'wait' }],
  yearly: [{ id: 'y1', name: 'Registration', amount: 120, due: day(10), repeat: true, saved: [{ id: 's1', date: mAgo(1, 2), amount: 50 }] }, { id: 'y2', name: 'Costco membership', amount: 65, due: mAgo(-5, 15), repeat: true, saved: [] }] };
await start();
await fresh(state);
let tx = await text();
check(/left today/.test(tx) && /Florida/.test(tx), 'trip card on Home');
check(/New in the app/.test(tx), 'news card on Home');
check(/Still want Headphones/.test(tx), 'wishlist to do item');
check(!/Still want Jacket/.test(tx), 'jacket still waiting');
check(/for yearly costs/.test(tx) && /Registration is due/.test(tx), 'yearly to do items');
check(tx.indexOf('Florida') < tx.indexOf('Spending money this week'), 'trip card above weekly card');
check(/\$121\.00\s*left today/.test(tx), 'daily trip math: $121 left today');
await shot('home');
await click('[data-act=newsHide]'); check(!/New in the app/.test(await text()), 'news hide works');
await click('[data-act=tripAdd]');
check(/Trip mode is on/.test(await text()) && await ev(`document.querySelector('#sheet input[name=src][value=trip]').checked`), 'trip add sheet picks trip');
await ev(`document.querySelector('#sheet input[name=amount]').value='20'`); await click('#sheet button[type=submit]');
let S = await saved(); check(S.expenses.some((e) => e.amount === 20 && e.fromTrip && !e.paidFromSavings && !e.household), 'trip expense saved as trip spending only');
check(/\$101\.00\s*left today/.test(await text()), 'trip card updates after logging');
await click('.addtab'); check(await ev(`document.querySelector('#sheet input[name=src][value=trip]').checked`), 'plain Add during trip picks trip'); await click('#sheet [data-act=closeSheet]');
await click('[data-act=openMore][data-v=trip]'); tx = await text(); check(/Day by day/.test(tx) && /All trips/.test(tx) && /Chicago/.test(tx), 'trip view'); await shot('trip');
await click('[data-act=tripSheet][data-id=""]'); await ev(`(()=>{const f=document.querySelector('#sheet form'); f.name.value='Overlap'; f.start.value='${day(3)}'; f.end.value='${day(6)}'; f.budget.value='100';})()`); await click('#sheet button[type=submit]');
check(await ev(`!!document.querySelector('#sheet form')`) && /overlap/.test(await toastText()), 'overlapping trip rejected');
await ev(`(()=>{const f=document.querySelector('#sheet form'); f.name.value='NYC'; f.start.value='${day(20)}'; f.end.value='${day(18)}';})()`); await click('#sheet button[type=submit]');
check(/before the first day/.test(await toastText()), 'end before start rejected');
await ev(`(()=>{const f=document.querySelector('#sheet form'); f.start.value='${day(20)}'; f.end.value='${day(23)}';})()`); await click('#sheet button[type=submit]');
S = await saved(); check(S.trips.length === 3, 'new trip saved');
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=wish]'); tx = await text();
check(/Time to decide/.test(tx) && /Waiting/.test(tx), 'wishlist sections'); await shot('wish');
await click('[data-act=wishYes][data-id=w1]'); tx = await text(); check(/Saving for it|spending money/.test(tx), 'still want shows affordability');
await click('[data-act=wishYes][data-id=w2]'); await click('[data-act=wishNo][data-id=w2]'); tx = await text(); check(/Money you did not spend/.test(tx) && /\$60\.00/.test(tx), 'skip adds to money not spent');
await click('[data-act=wishBuy][data-id=w1]'); check(await ev(`document.querySelector('#sheet input[name=amount]').value`) === '89.99' && await ev(`document.querySelector('#sheet input[name=note]').value`) === 'Headphones', 'buy prefills sheet');
await click('#sheet input[name=src][value=budget]'); await click('#sheet button[type=submit]');
S = await saved(); check(S.wish.find((w) => w.id === 'w1').status === 'bought' && S.expenses.some((e) => e.note === 'Headphones' && !e.fromTrip), 'buy marks bought and logs expense');
await click('[data-act=wishSheet][data-id=""]'); await ev(`(()=>{const f=document.querySelector('#sheet form'); f.name.value='Shoes'; f.price.value='$120';})()`); await click('#sheet button[type=submit]');
S = await saved(); check(S.wish.some((w) => w.name === 'Shoes' && w.price === 120 && w.wait === 3), 'add wish');
await click('[data-act=moreBack]'); await click('[data-act=openMore][data-v=yearly]'); tx = await text(); await shot('yearly');
check(/This month/.test(tx) && /Registration/.test(tx), 'yearly view');
await click('[data-act=yrAll]'); S = await saved();
check(Math.abs(S.yearly.find((y) => y.id === 'y1').saved.reduce((a, s) => a + s.amount, 0) - 120) < 0.01, 'registration fully set aside');
check(/All set aside/.test(await text()), 'month marked done');
await click('[data-act=yrPay][data-id=y1]'); await click('#sheet button[type=submit]'); S = await saved();
const py = S.expenses.find((e) => e.fromYearly === 'y1');
check(py && py.amount === 120 && S.yearly.find((y) => y.id === 'y1').due > day(300), 'pay logs expense and moves due a year');
await click('[data-act=yrSheet][data-id=""]'); await ev(`(()=>{const f=document.querySelector('#sheet form'); f.name.value='Prime'; f.amount.value='139'; f.due.value='${day(60)}'; f.start.value='20';})()`); await click('#sheet button[type=submit]');
S = await saved(); check(S.yearly.some((y) => y.name === 'Prime' && y.saved[0].amount === 20), 'add yearly with starting amount');
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=month]'); check(/Yearly costs, from what you set aside/.test(await text()), 'month view lists yearly as not counted');
await click('[data-act=bview][data-v=hist]');
await setVal('#hmin', '100', 'input');
tx = await ev(`document.getElementById('histlist').innerText`); check(/^10 found/.test(tx), 'min amount filter');
await setVal('#hsort', 'big'); tx = (await ev(`document.getElementById('histlist').innerText`)).split('\n').filter(Boolean);
check(tx[1] === 'Groceries' && tx[2] === '$165.00', 'sort biggest first');
await setVal('#hrng', 'custom'); check(await ev(`!!document.getElementById('hfrom')`), 'custom dates appear');
await setVal('#hfrom', mAgo(2, 1)); tx = await ev(`document.getElementById('histlist').innerText`); check(/^5 found/.test(tx), 'custom from date');
await shot('search');
await click('[data-act=histClear]'); check(!(await ev(`document.getElementById('hmin').value`)), 'clear search');
await click('[data-act=tab][data-t=more]'); await click('[data-act=openMore][data-v=trends]'); tx = await text(); await shot('trends');
check(/Going up or down/.test(tx) && /Food[\s\S]{0,5}Up \d+%/.test(tx), 'trends show food up');
check(/Shopping[\s\S]{0,5}Down/.test(tx), 'trends show shopping down');
await setVal('#tcat', 'food'); await click('[data-act=tnSet][data-v="12"]');
check(await ev(`document.querySelectorAll('svg.trend rect').length`) === 12, '12 month chart');
await click('[data-act=moreBack]'); tx = await text(); check(['Yearly costs', 'Trip mode', 'Wishlist', 'Search spending', 'Spending trends', 'Check my numbers', 'Balance check'].every((x) => tx.includes(x)), 'More menu rows');
await click('[data-act=openMore][data-v=guide]'); tx = await text(); check(['Wishlist', 'Yearly costs', 'Trip mode', 'Spending trends', 'Search your spending', 'Security: the lock and encryption', 'Check my numbers', 'Balance check', 'Paid from'].every((x) => tx.includes(x)), 'guide entries');
await click('[data-act=moreBack]'); await click('[data-act=openMore][data-v=log]'); check(/Wishlist/.test(await text()), 'whats new lists it');
await click('[data-act=tab][data-t=goals]'); check(/On a trip now: Florida/.test(await text()), 'goals trip line');
await click('[data-act=tab][data-t=home]'); await click('[data-act=homeEdit]'); check(/Trip mode/.test(await text()), 'customize home lists trip');
const bk = await ev(`Vault.exportBackup()`); const back = await ev(`Vault.importBackup(${JSON.stringify(bk)}, '')`);
check(back.wish.length === 3 && back.yearly.length === 3 && back.trips.length === 3, 'backup includes wishlist, yearly costs, trips');
// someone with older saved data and a saved Home layout
await fresh({ persona: 'mahi', setupDone: true, setupV: 2, tourDone: true, logSeen: 43, expenses: ex.slice(0, 8), homeLayout: { order: ['week', 'gas', 'todo'], hidden: ['gas'] } });
check(/Spending money this week/.test(await text()), 'old saved data loads');
for (const v of ['trip', 'wish', 'yearly', 'trends', 'check', 'reconcile']) { await click('[data-act=tab][data-t=more]'); await click(`[data-act=openMore][data-v=${v}]`); }
check(/Balance check/.test(await text()), 'every new screen opens with empty data');
await click('[data-act=tab][data-t=home]'); await click('[data-act=homeEdit]');
check((await ev(`[...document.querySelectorAll('.item .t')].map(x=>x.textContent).slice(0,2).join('|')`)) === 'Trip mode|Spending money this week', 'trip card slots in for a saved layout');
finish();

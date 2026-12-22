// Bank files from different banks, what an import counts as spending, bills you delete and add again, reports for a week that is still going, and typed amounts.
import { createRequire } from 'node:module';
import { start, ev, check, click, text, saved, fresh, finish, day, today, sleep } from './cdp.mjs';
const C = createRequire(import.meta.url)('../core.js');
const X = (id, date, amount, extra) => Object.assign({ id, date, amount, cat: 'food', note: 'Item ' + id, account: 'chk', source: 'manual' }, extra || {});
const acc = [{ id: 'chk', name: 'Checking', type: 'checking', balance: 0 }, { id: 'c1', name: 'Quicksilver', type: 'card', balance: 0 }];
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, extrasV: 2, extras: {}, trackV: 1, askInit: true, accounts: acc, lastAccount: 'chk', expenses: [X('old', day(-60), 5)] }, extra || {});
const us = (d) => d.slice(5, 7) + '/' + d.slice(8) + '/' + d.slice(0, 4), a = day(-4), b = day(-3), c = day(-2);
const pickFile = async (csv) => {
  await click('.tabbar [data-t=more]'); await click('[data-act=openMore][data-v=import]');
  await ev(`(()=>{const i=document.getElementById('csvfile'); const dt=new DataTransfer(); dt.items.add(new File([${JSON.stringify(csv)}],'b.csv',{type:'text/csv'})); i.files=dt.files; i.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(400);
  if (await ev(`!!document.querySelector('form[data-form=csvmap]')`)) await click('form[data-form=csvmap] button[type=submit]');
};
// What the review screen shows: date, amount, checked, and its tags
const rows = async () => (await ev(`[...document.querySelectorAll('.rev')].map((r)=>[r.querySelector('[data-f=desc]').value, +r.querySelector('[data-f=amount]').value, r.querySelector('[data-f=on]').checked, [...r.querySelectorAll('.pill')].map((p)=>p.textContent).join()])`));
const is = (got, want, msg) => check(JSON.stringify(got) === JSON.stringify(want), msg + (JSON.stringify(got) === JSON.stringify(want) ? '' : ' ' + JSON.stringify(got)));
await start();

// 1. Banks lay their files out in different ways
await fresh(base());
await pickFile(`Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit\n${a},${b},1234,TARGET 001,Merchandise,23.45,\n${b},${b},1234,CAPITAL ONE MOBILE PYMT,Payment/Credit,,200.00\n${c},${c},1234,TARGET 002,Merchandise,,10.00\n`);
is(await rows(), [['TARGET 001', 23.45, true, ''], ['CAPITAL ONE MOBILE PYMT', 200, false, 'Money in'], ['TARGET 002', 10, false, 'Money in']], 'Capital One card: Debit is spending, Credit is money in');
// picking a card sticks when you tick something, and the refund comes in as a refund
await ev(`(()=>{const s=document.querySelector('#impacct'); s.value='c1'; s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
await click('[data-ri="2"][data-f=on]'); check((await ev(`document.querySelector('#impacct').value`)) === 'c1', 'the card you picked stays picked');
await click('[data-act=impSave]'); let S = await saved(); let im = S.expenses.filter((e) => e.source === 'csv');
check(im.length === 2 && im.every((e) => e.account === 'c1') && im.some((e) => e.amount === -10) && im.some((e) => e.amount === 23.45), 'it saves on that card, with the refund as money back');
await pickFile(`Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit\n${c},${c},1234,KROGER,Merchandise,8.00,\n${c},${c},1234,KROGER,Merchandise,,3.00\n`);
is((await rows()).map((r) => r[3]), ['', 'Money in'], 'the next file from that bank needs no questions and still finds refunds'); await click('[data-act=impCancel]');
// a layout saved before money coming in could have its own column
await fresh(base({ csvMap: { sig: 'Transaction Date|Posted Date|Card No.|Description|Category|Debit|Credit', date: 0, desc: 3, amount: 5, sign: 'neg' } }));
await pickFile(`Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit\n${a},${b},1234,TARGET,Merchandise,23.45,\n${c},${c},1234,TARGET,Merchandise,,10.00\n`);
is((await rows()).map((r) => [r[1], r[3]]), [[23.45, ''], [10, 'Money in']], 'a layout an older version saved backwards is read the right way now');
await fresh(base());
await pickFile(`Account Number,Transaction Description,Transaction Date,Transaction Type,Transaction Amount,Balance\n1,Debit Card Purchase - ALDI NC,${us(a)},Debit,20.11,500\n1,Deposit from PAYROLL,${us(b)},Credit,300,820\n1,Withdrawal from CAPITAL ONE CARD PYMT,${us(c)},Debit,25.5,794\n1,Withdrawal to savings transfer to 360,${us(c)},Debit,40,754\n`);
is(await rows(), [['ALDI NC', 20.11, true, ''], ['PAYROLL', 300, false, 'Money in'], ['CAPITAL ONE CARD PYMT', 25.5, false, 'Payment or transfer'], ['Withdrawal to savings transfer to 360', 40, false, 'Payment or transfer']].map((r, i) => (i === 2 ? ['CAPITAL ONE', ...r.slice(1)] : r)), 'Capital One checking: the word Debit is spending, and card payments and transfers are not');
await fresh(base());
await pickFile(`Description,,Summary Amt.\nBeginning balance as of ${us(a)},,"1,000.00"\n\nDate,Description,Amount,Running Bal.\n${us(a)},"TARGET, INC","-1,023.45","5.00"\n${us(b)},PAYROLL,"300.00","5.00"\n`);
is(await rows(), [['TARGET, INC', 1023.45, true, ''], ['PAYROLL', 300, false, 'Money in']], 'a file with a summary on top starts at the real rows');
await fresh(base());
await pickFile(`"${us(a)}","-12.50","*","","TARGET"\n"${us(b)}","-20.00","*","","ALDI"\n"${us(c)}","50.00","*","","PAYROLL"\n`);
is(await rows(), [['TARGET', 12.5, true, ''], ['ALDI', 20, true, ''], ['PAYROLL', 50, false, 'Money in']], 'a file with no column names keeps its first row');
await fresh(base());
await pickFile(`Date,Description,Amount\n${us(a)},COFFEE,4.50\n${us(b)},LUNCH,9.00\n${us(c)},PAYMENT,-40.00\n`);
is(await rows(), [['COFFEE', 4.5, true, ''], ['LUNCH', 9, true, ''], ['PAYMENT', 40, false, 'Money in']], 'a card file with purchases as positive numbers');

// 2. Two at the same price with one logged: only one is a duplicate. A date that does not exist uses today and says so.
await fresh(base({ expenses: [X('c', a, 5)] }));
await pickFile(`Date,Description,Amount\n${us(a)},COFFEE,-5.00\n${us(b)},COFFEE,-5.00\n13/45/2026,BOOK,-7.00\n`);
is(await rows(), [['COFFEE', 5, false, 'Possible duplicate'], ['COFFEE', 5, true, ''], ['BOOK', 7, true, 'No date']], 'one logged coffee explains one coffee, and a bad date is marked');
check(/1 had no date the app could read, so it uses today/.test(await text()), 'the bad date is explained');
check(C.parseDate('25/12/2026') === '2026-12-25' && C.parseDate('02/30/2026', '') === '' && C.parseDate('12/18/26') === '2026-12-18' && C.parseDate('2026-13-01', '') === '', 'dates that do not exist are never saved');
check(C.isTransfer('CHASE CREDIT CRD AUTOPAY') && C.isTransfer('Online Transfer to savings') && !C.isTransfer('HALLMARK CARD SHOP') && !C.isTransfer('TARGET') && !C.isTransfer('RENT PAYMENT') && !C.isTransfer('CAPITAL ONE CAFE'), 'only card payments and transfers are left out');

// 3. A bill deleted and added again in the same month is only paid once, at any price
const gym = { id: 'bg', name: 'Gym', amount: 25, day: 1, cat: 'gym', auto: true, autoSince: today.slice(0, 7), added: today.slice(0, 7) + '-01', asked: true };
for (const price of ['25', '30']) {
  await fresh(base({ bills: [gym], expenses: [X('g', today.slice(0, 7) + '-01', 25, { cat: 'gym', note: 'Gym', billId: 'bg', source: 'bill', autoPay: true, autoMk: today.slice(0, 7) })] }));
  await ev('window.confirm=()=>true'); await click('.tabbar [data-t=more]'); await click('[data-act=openMore][data-v=bills]'); await click('[data-act=editBill]'); await click('#sheet [data-act=delBill]');
  await click('[data-act=addBill]'); await ev(`(()=>{const f=document.querySelector('#sheet form'); f.name.value='Gym'; f.elements.name.value='Gym'; f.elements.amount.value='${price}'; f.elements.cat.value='gym'; f.elements.auto.checked=true;})()`); await click('#sheet button[type=submit]');
  await click('.tabbar [data-t=home]'); S = await saved();
  check(S.bills.length === 1 && S.expenses.length === 1 && S.expenses[0].billId === S.bills[0].id, 'the Gym bill added again at ' + price + ' keeps the payment it already had');
}

// 4. A week that is still going is compared with the same days of last week
const dow = new Date().getDay(), sun = day(-dow), prevSun = day(-dow - 7), later = day(-dow - 1);
await fresh(base({ expenses: [X('p', prevSun, 20), X('t', sun, 30)].concat(dow < 6 ? [X('l', later, 500)] : [], [X('r', sun, -5, { note: 'Back it came' })]) }));
await click('.tabbar [data-t=more]'); await click('[data-act=openMore][data-v=recap]'); let tx = await text();
check(dow < 6 ? /\$5\.00 more than last week \(25%\), up to the same day/.test(tx) : /\$5\.00 more than last week \(25%\)/.test(tx), 'the days that have not happened yet are left out of last week');
check(/\$5\.00 back/.test(await ev(`document.querySelector('.rlist').textContent`)), 'a refund in the list says back');

// 5. Amounts the way people type them
is(['12,50', '12,5', '1,234.56', '1,234', '$ 5', '-7,25', '.5', '12,345,678'].map(C.num), [12.5, 12.5, 1234.56, 1234, 5, -7.25, 0.5, 12345678], 'a comma works as a decimal point or a thousands mark');
check(C.parseAmount('$-5.10') === -5.1 && C.parseAmount('(7.10)') === -7.1 && C.parseAmount('-$1,006.10') === -1006.1, 'minus signs in bank amounts');
finish();

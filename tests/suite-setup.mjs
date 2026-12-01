// Quick setup budget step: gas note, and personal care can come out of weekly money.
import { start, ev, sleep, check, click, text, saved, fresh, setVal, finish, day, today } from './cdp.mjs';
const base = (extra) => Object.assign({ persona: 'blank', setupDone: true, setupV: 2, tourDone: true, logSeen: 999, lastBackup: today, expenses: [] }, extra);
const toBudget = async () => {
  await click('[data-act=tab][data-t=more]'); await click('[data-act=quickSetup]'); await click('#sheet [data-act=setupMahi]');
  for (let i = 0; i < 4 && !(await ev(`!!document.querySelector('#sheet input[name=c_haircut]')`)); i++) await click('#sheet form[data-form=wiz] button[type=submit]');
};
await start();
await fresh(base({ bills: [] }));
await toBudget();
let tx = await ev(`document.querySelector('#sheet').textContent`);
check(/Gas is a monthly amount, separate from your weekly money/.test(tx) && /Gas is not in it/.test(tx), 'setup says gas is separate from weekly');
check(/Pay for (haircut|personal care) out of my weekly money/.test(tx), 'setup offers personal care out of weekly money');
await setVal('#sheet input[name=c_haircut]', '30');
await click('#sheet input[name=pcw]'); await click('#sheet form[data-form=wiz] button[type=submit]');
let S = await saved(); let hc = S.cats.find((c) => c.id === 'haircut');
check(hc.kind === 'flex' && S.budget.school.amounts.haircut === 0 && S.budget.summer.amounts.haircut === 0, 'ticked: personal care becomes weekly, monthly amount not used');
// Going back shows it ticked, unticking makes it monthly again with the typed amount
await click('#sheet [data-act=wizBack]');
check(await ev(`document.querySelector('#sheet input[name=pcw]').checked`), 'going back shows it ticked');
await click('#sheet input[name=pcw]'); await setVal('#sheet input[name=c_haircut]', '30'); await click('#sheet form[data-form=wiz] button[type=submit]');
S = await saved(); hc = S.cats.find((c) => c.id === 'haircut');
check(hc.kind === 'fixed' && S.budget.school.amounts.haircut === 30 && S.budget.summer.amounts.haircut === 30, 'unticked: monthly again at 30');
// A haircut logged while it is weekly counts toward weekly money
const cats = (await saved()).cats.map((c) => c.id === 'haircut' ? Object.assign({}, c, { kind: 'flex' }) : c);
await fresh(base({ cats, expenses: [{ id: 'h', date: day(0), amount: 42, cat: 'haircut', note: 'Cut', account: 'cash', source: 'manual' }] }));
await click('[data-act=tab][data-t=budget]'); await click('[data-act=bview][data-v=week]');
tx = (await text()).replace(/\s+/g, ''); check(tx.includes('$42.00') && !/Haircut\$42\.00of|Personalcare\$42\.00of/.test(tx), 'haircut counts in this week\'s weekly money when ticked');
check(await ev(`(()=>{const s=document.body.textContent; return /\\$18\\.00 left/.test(s) || /18\\.00/.test(s);})()`), 'weekly money left drops by the haircut');
// A haircut bill keeps it monthly, so a checked off bill never eats weekly money
await fresh(base({ bills: [{ id: 'hb', name: 'Haircut', amount: 42, day: null, cat: 'haircut' }] }));
await toBudget();
check(!(await ev(`!!document.querySelector('#sheet input[name=pcw]')`)) && /has a recurring bill you check off, so it stays a monthly amount/.test(await ev(`document.querySelector('#sheet').textContent`)), 'haircut with a bill: no weekly box, says why');
await click('#sheet form[data-form=wiz] button[type=submit]');
S = await saved(); check(S.cats.find((c) => c.id === 'haircut').kind === 'fixed' && S.budget.school.amounts.haircut === 42, 'haircut with a bill stays monthly at its amount');
finish();

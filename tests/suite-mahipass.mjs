// Setup: I'm Mahi asks for Mahi's password before his budget loads. Someone else never needs it.
import { start, ev, sleep, check, click, text, saved, nav, setVal, finish } from './cdp.mjs';
const PORTS = (process.env.TEST_PORTS || '18765,18766,18767,18768,18769,18770,18771,18772,18773,18774,18775,18776').split(',');
let o = 3;
async function newPhone() {
  const u = `http://127.0.0.1:${PORTS[o++ % PORTS.length]}/index.html`; await nav(u);
  await ev(`(async()=>{ localStorage.clear(); for (const d of (await indexedDB.databases())) await new Promise((r)=>{const q=indexedDB.deleteDatabase(d.name); q.onsuccess=q.onerror=q.onblocked=r;}); })()`);
  await nav(u); await sleep(900); return u;
}
const submit = async (sel) => { await ev(`document.querySelector(${JSON.stringify(sel)}).requestSubmit()`); await sleep(500); };
await start();

await newPhone();
check(/Who is using this app/.test(await text()), 'new phone shows the welcome picker');
await click('[data-act=wPick][data-v=mahi]');
check(/Mahi's password/.test(await text()) && !(await ev(`!!document.querySelector('form[data-form=setup]')`)), 'I\'m Mahi asks for the password first');
await setVal('form[data-form=mahiPass] input[name=p]', '1234'); await submit('form[data-form=mahiPass]');
check(/Wrong password/.test(await text()) && !(await ev(`!!document.querySelector('form[data-form=setup]')`)), 'wrong password stays out');
await click('[data-act=wPick][data-v=""]'); await click('[data-act=wPick][data-v=mahi]');
check(/Mahi's password/.test(await text()), 'going back and in again asks again');
await setVal('form[data-form=mahiPass] input[name=p]', '5356'); await submit('form[data-form=mahiPass]');
check(await ev(`document.querySelector('form[data-form=setup] input[name=persona]').value`) === 'mahi', 'right password goes on to the PIN step');
await click('form[data-form=setup] button[name=nolock]'); await sleep(900);
let S = await saved(); check(S && S.persona === 'mahi' && S.budget.school.amounts.gas === 150, 'Mahi\'s budget loads after the password');

// Someone else never sees the password
await newPhone();
await click('[data-act=wPick][data-v=blank]');
check(!/Mahi's password/.test(await text()) && await ev(`document.querySelector('form[data-form=setup] input[name=persona]').value`) === 'blank', 'someone else goes straight to the PIN step');
await click('form[data-form=setup] button[name=nolock]'); await sleep(900);
S = await saved(); check(S && S.persona === 'blank', 'blank setup still works');

// Faking the PIN form without the password does not load Mahi's budget
await newPhone();
await click('[data-act=wPick][data-v=blank]');
await ev(`document.querySelector('form[data-form=setup] input[name=persona]').value='mahi'`);
await click('form[data-form=setup] button[name=nolock]'); await sleep(900);
check(/Mahi's password/.test(await text()), 'changing the hidden field still asks for the password');
finish();

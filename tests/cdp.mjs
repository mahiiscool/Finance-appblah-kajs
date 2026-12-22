// Tiny Chrome driver for the tests. Uses only Node and an installed Chrome, nothing to install.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));
const port = +process.env.TEST_DEBUG_PORT || 9300 + Math.floor(Math.random() * 500);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// A suite works out its dates once, when it starts. Running past midnight would make today wrong halfway through and fail for no reason,
// so a suite that starts in the last 6 minutes of a day waits for the new day first.
{ const n = new Date(), left = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n; if (left < 6 * 6e4) { console.log('Waiting for midnight so today does not change during the test'); await sleep(left + 1000); } }
let chrome, ws, id = 0; const pend = new Map(); const errors = [];
export async function start() {
  if (!CHROME) throw new Error('Chrome not found. Set CHROME to its path.');
  chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--user-data-dir=' + path.join(fs.mkdtempSync('/tmp/moneytest'), 'p'), 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 100 && !ws; i++) { try { const j = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const pg = j.find((x) => x.type === 'page'); if (pg) ws = new WebSocket(pg.webSocketDebuggerUrl); } catch (e) {} if (!ws) await sleep(200); }
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (d.params.exceptionDetails.exception && d.params.exceptionDetails.exception.description || d.params.exceptionDetails.text));
    if (d.method === 'Runtime.consoleAPICalled' && (d.params.type === 'error' || d.params.type === 'warning')) errors.push('CONSOLE ' + d.params.args.map((a) => a.value || a.description).join(' ')); };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
}
export function send(method, params = {}) { return new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); }); }
export async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error('eval: ' + (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description)); return r.result.result.value; }
export async function nav(url) { await send('Page.navigate', { url }); await sleep(1500); }
export async function shot(name) {
  const h = await ev('Math.ceil(document.documentElement.scrollHeight)');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: Math.min(h, 6000), deviceScaleFactor: 1, mobile: true });
  const r = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.join(here, 'out'), { recursive: true }); fs.writeFileSync(path.join(here, 'out', name + '.png'), Buffer.from(r.result.data, 'base64'));
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
}
export function stop() { try { chrome.kill(); } catch (e) {} }
// Shared helpers for the suites
export const BASE = 'http://127.0.0.1:' + (process.env.TEST_PORT || 18765);
const T = new Date();
export const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const day = (n) => { const d = new Date(T); d.setDate(d.getDate() + n); return ymd(d); };
export const mAgo = (m, dd) => ymd(new Date(T.getFullYear(), T.getMonth() - m, dd));
export const today = ymd(T);
let fails = 0;
export const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
export const click = async (sel) => { const ok = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return false; e.click(); return true;})()`); if (!ok) throw new Error('missing ' + sel); await sleep(250); };
export const text = () => ev('document.body.textContent');
export const toastText = () => ev(`document.querySelector('#toast').textContent`);
export const saved = async () => { await sleep(600); return ev('Vault.unlockAuto()'); };
// Each fresh() gets its own origin (localhost, 127.0.0.1, and extra ports) so saved data never leaks between tests.
let origin = 0; const PORTS = (process.env.TEST_PORTS || '18765,18766,18767,18768,18769,18770,18771,18772,18773,18774,18775,18776').split(',');
export async function fresh(state) { const u = `http://127.0.0.1:${PORTS[origin++ % PORTS.length]}/index.html`; await nav(u); await ev(`Vault.createAuto(${JSON.stringify(state)})`); await nav(u); await sleep(900); return u; }
export const setVal = (sel, v, evt = 'change') => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); e.value=${JSON.stringify(v)}; e.dispatchEvent(new Event('${evt}',{bubbles:true}));})()`);
export function finish() { console.log('ERRORS:', errors.length ? errors : 'none'); stop(); process.exit(fails || errors.length ? 1 : 0); }
export { sleep, errors };

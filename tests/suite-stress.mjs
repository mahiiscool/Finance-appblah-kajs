// Random stress test: loads thousands of made up lives into the real app and checks rules that must always hold,
// like income minus bills minus spending equals saved. The rules are in stress-page.js.
// STRESS_N is how many (default 1000). STRESS_SEED is where to start, so a failure can be replayed: STRESS_SEED=123 STRESS_N=1
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// Clock changes only happen in some places, so the page always runs in one that has them.
process.env.TZ = process.env.STRESS_TZ || 'America/New_York';
const { start, ev, send, check, nav, finish } = await import('./cdp.mjs');
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), APP = process.env.STRESS_APP || path.join(root, 'app.js');
const N = +(process.env.STRESS_N || 1000), SEED = +(process.env.STRESS_SEED || 1);

// Same app code, with a window into it for the test and no lock screen. The real app.js is never changed.
const BOOT = '  showLock();\n})();';
const src = fs.readFileSync(APP, 'utf8'); if (!src.trimEnd().endsWith(BOOT)) throw new Error('The end of app.js changed, so update BOOT in suite-stress.mjs');
const NAMES = ['closeOut', 'monthOver', 'leftoverOf', 'monthOut', 'monthIncome', 'monthSpend', 'monthPlan', 'typicalOf', 'modeFor', 'fwAt', 'leftToMove', 'projectedLeftover', 'savedThisYear', 'weekSpend', 'weekLimit', 'coverOf', 'coverIn', 'goalTotal', 'flexAhead', 'fixedAhead', 'billPaid', 'billOff', 'keepMonth', 'autoPayRun', 'autoDone', 'dataCheck', 'yrBal', 'checkFor', 'actions', 'forms', 'Home', 'WeekView', 'Goals', 'Trackers', 'RecapView', 'TrendsView', 'affordHTML'];
const hook = `  window.confirm = () => true;
  window.__app = { get S() { return S; }, blank: blankState, load(s) { S = Object.assign(defaultState(), s); ui.mk = null; ui.rmk = null; ui.wOff = 0; startSession(); },
    noLimit: typeof noLimit === 'function' ? noLimit : () => false, MonthView(mk) { ui.mk = mk; return MonthView(); }, report(per, mk) { ui.rper = per; ui.rmk = mk; return report(); }, ${NAMES.join(', ')} };
})();`;
const app = src.trimEnd().slice(0, -BOOT.length) + hook;
const clock = `(() => { const R = Date; let off = 0; class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } window.Date = D;
  window.__clock = (d, h) => { const p = d.split('-').map(Number); off = new R(p[0], p[1] - 1, p[2], h, 30).getTime() - R.now(); }; })();`;
const files = { '/clock.js': clock, '/app.js': app, '/stress-page.js': fs.readFileSync(path.join(root, 'tests/stress-page.js')), '/sw.js': '' };
const server = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname; let b = files[p];
  if (p === '/') b = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<script src="core.js">', '<script src="clock.js"></script>\n<script src="core.js">').replace('<script src="app.js"></script>', '<script src="app.js"></script>\n<script src="stress-page.js"></script>');
  if (b === undefined && fs.existsSync(path.join(root, p))) b = fs.readFileSync(path.join(root, p));
  r.writeHead(b === undefined ? 404 : 200, { 'Content-Type': p === '/' ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'application/json' }); r.end(b);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
await start(); await nav(`http://127.0.0.1:${server.address().port}/`);
let bad = []; for (let i = 0; i < N; i += 25) {
  bad = bad.concat(await ev(`STRESS.run(${SEED + i}, ${Math.min(25, N - i)})`));
  // Chrome holds on to gigabytes of old screens otherwise, and runs the computer out of memory.
  await send('HeapProfiler.collectGarbage');
}
const by = {}; bad.forEach((b) => (by[b.rule] = by[b.rule] || []).push(b));
Object.entries(by).forEach(([k, l]) => { check(false, `${k} (${new Set(l.map((x) => x.seed)).size} of ${N} made up lives)`); l.slice(0, +(process.env.STRESS_SHOW || 3)).forEach((x) => console.log(`     seed ${x.seed}, today ${x.today}: ${x.info}`)); });
check(!bad.length, `${N} made up lives, every rule holds (seeds ${SEED} to ${SEED + N - 1})`);
// Someone who was paying an overspend back over 3 weeks when that choice went away: this week keeps its share, next week takes all the rest.
const sw = JSON.parse(await ev(`(() => { __clock('2027-01-20', 12); const A = __app, s = A.blank(); Object.assign(s, { setupDone: true, setupV: 2, tourDone: true, extrasV: 2, extras: {}, overCarryInit: true, overCarry: true, overSince: '2027-01-10', overSpread: 3, crossSince: '2020-01-05' });
  s.budget.school.foodWeek = 60; const x = (id, date, amount) => ({ id, date, amount, cat: 'food', note: id, account: 'none' }); s.expenses = [x('a', '2027-01-12', 90), x('b', '2027-01-18', 50)];
  A.load(s); return JSON.stringify([A.weekLimit('2027-01-17'), A.weekLimit('2027-01-24'), A.S.overSpread === undefined]); })()`));
check(sw[0] === 50 && sw[1] === 40 && sw[2], 'an overspend being spread out keeps this week at $50, then the last $20 comes out of next week (' + sw + ')');
server.close(); finish();

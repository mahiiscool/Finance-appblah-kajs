// One formula per number: totals of purchases and budgets are only added up in the shared formulas near the top of app.js.
// If this fails, use the shared formula instead of adding things up again in a new place.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const src = fs.readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'app.js'), 'utf8').split('\n');
let fails = 0;
// Every line that matches must be inside one of the allowed formulas.
const only = (what, re, allowed) => {
  const bad = src.map((l, i) => [i + 1, l]).filter(([, l]) => re.test(l) && !allowed.some((a) => l.includes(a)));
  console.log((bad.length ? 'FAIL ' : 'PASS ') + what); bad.forEach(([n, l]) => console.log(`     app.js:${n} ${l.trim().slice(0, 140)}`)); if (bad.length) fails++;
};
only('spending is only added up in spentIn', /sum\(S\.expenses\.filter\(\(e\) =>.*counted\(e\)/, ['const spentIn =', "e.cat === 'insurance' && counted(e)", "e.cat === 'mompay' && counted(e)"]);
only('the bills budget is only added up in fixedPlan', /sum\(S\.cats\.filter\(\(c\) => c\.kind === 'fixed'\)/, ['const fixedPlan =', 'Math.max(0, (b.amounts[c.id] || 0) - (ms[c.id] || 0))']);
only('what is left of a week only comes from weekLeft', /weekLimit\(\w+\) - weekSpend/, ['const weekLeft =']);
only('what is left of a paycheck only comes from payLeft', /\.spent - \w+\.saved/, ['const payLeft =']);
only('the average month budget is only for planning screens', /plannedSpend\(\)/, ['const plannedSpend =', 'sp = plannedSpend()']);
process.exit(fails ? 1 : 0);

// Runs inside the page for suite-stress.mjs. Makes up random lives (pay, bills, purchases, refunds, odd dates), loads each one
// into the real app, and checks rules that must hold no matter what. Everything is made up. Every life comes from one seed
// number, so a failure can be replayed exactly: STRESS_SEED=123 STRESS_N=1 node tests/suite-stress.mjs
'use strict';
window.STRESS = (() => {
  const A = window.__app;
  let rnd; const seedRnd = (s) => { let a = (s * 2654435761) >>> 0; rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (l) => l[int(0, l.length - 1)], odds = (p) => rnd() < p, cash = (a, b) => int(a * 100, b * 100) / 100;

  // Dates are worked out here on their own, in UTC, so a date mistake in the app cannot hide by being in the test too.
  const U = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)), Y = (n) => new Date(n).toISOString().slice(0, 10);
  const add = (s, n) => Y(U(s) + n * 864e5), gap = (a, b) => (U(b) - U(a)) / 864e5, mOf = (s) => s.slice(0, 7);
  const last = (mk) => Y(Date.UTC(+mk.slice(0, 4), +mk.slice(5, 7), 0)), shift = (mk, n) => Y(Date.UTC(+mk.slice(0, 4), +mk.slice(5, 7) - 1 + n, 1)).slice(0, 7);
  const sun = (s) => add(s, -new Date(U(s)).getUTCDay());
  const cts = (n) => Math.round(n * 100), tot = (l) => l.reduce((a, x) => a + cts(x.amount), 0), near = (a, b, tol = 0.011) => Math.abs(a - b) <= tol;

  // Half the lives land on days that break money apps: month ends, New Year, leap day, clock changes, Sundays.
  function someDay() {
    const y = int(2025, 2030), any = add(y + '-01-01', int(0, 364));
    if (odds(0.5)) return any;
    const mk = mOf(any), first = mk + '-01';
    return pick([first, last(mk), add(first, 1), add(last(mk), -1), y + '-12-31', y + '-12-30', y + '-01-01', y + '-01-02', y + '-01-03', '2028-02-29', '2028-03-01', y + '-03-01', add(sun(y + '-03-14'), 0), add(sun(y + '-11-07'), 0), sun(any), add(sun(any), 6), add(sun(first), 7)]);
  }

  function life() {
    const today = someDay(), cur = mOf(today), back = int(1, 5), startMk = shift(cur, -back), from = startMk + '-01';
    const S = A.blank(); let n = 0; const id = (p) => p + ++n;
    const mode = odds(0.8) ? 'school' : 'summer';
    Object.assign(S, { mode, setupDone: true, setupV: 2, tourDone: true, logSeen: 9999, lastBackup: today, overCarryInit: true, billsTidy: true, autoBal: odds(0.5), balSince: from, extrasV: 2,
      extras: { oil: false, ious: odds(0.3), cards: odds(0.3) }, overCarry: odds(0.85), overSince: from, rollover: odds(0.25), rollSince: from, overSpread: pick([1, 1, 1, 2, 3, 4]), crossSince: pick(['2020-01-05', '2020-01-05', sun(today)]),
      summerByPay: odds(0.5), payFreq: pick(['weekly', 'biweekly', 'semimonthly', 'monthly']), leftover: { start: shift(startMk, pick([0, 0, 1])), before: 0, moved: {} }, accounts: [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: cash(0, 3000) }, { id: 'sav', name: 'Savings', last4: '', type: 'savings', balance: cash(0, 5000) }] });
    if (odds(0.1)) S.shortFromSav = false;
    if (odds(0.1)) S.overSettle = false;
    // Budget and bills
    const fixed = S.cats.filter((c) => c.kind === 'fixed').map((c) => c.id), week = pick([0, 25, 40, 60, 60, 75.5, 100, 133.33]);
    const amounts = {}; fixed.forEach((c) => { amounts[c] = odds(0.7) ? cash(5, 300) : 0; });
    ['school', 'summer'].forEach((m) => { Object.assign(S.budget[m].amounts, amounts); S.budget[m].foodWeek = m === mode || odds(0.7) ? week : cash(20, 120); });
    S.budget.school.income = pick([0, 900, 1300, 1300, cash(400, 3000)]); S.budget.summer.pay = pick([0, 700, cash(200, 1500)]); S.budget.summer.freq = pick(['weekly', 'biweekly', 'semimonthly', 'monthly']);
    if (odds(0.2)) S.fwHist = { [mode]: [{ until: sun(add(from, int(10, 60))), v: cash(20, 100) }] };
    if (odds(0.15)) { const other = mode === 'school' ? 'summer' : 'school'; const sm = shift(cur, -int(0, back)), sd = add(sm + '-01', int(0, 27)); S.modeLog = [{ mk: '0000-00', mode: other }, Object.assign({ mk: sm, mode }, odds(0.7) ? { d: sd > today ? today : sd } : {})]; }
    fixed.forEach((c) => { if (c !== 'gas' && amounts[c] && odds(0.75)) { const b = { id: id('b'), name: 'Bill ' + c, amount: amounts[c], day: odds(0.8) ? int(1, 31) : null, cat: c }; if (odds(0.6)) { b.auto = true; b.autoSince = startMk; } S.bills.push(b); } });
    if (odds(0.5)) for (let i = int(1, 3); i > 0; i--) S.bills.push(Object.assign({ id: id('b'), name: 'Sub ' + i, amount: cash(2, 20), day: int(1, 31), cat: 'subs' }, odds(0.7) ? { auto: true, autoSince: startMk } : {}));
    // Paychecks: usual, short, late, early, or missing
    const step = { weekly: 7, biweekly: 14, semimonthly: 15, monthly: 30 }[mode === 'summer' ? S.budget.summer.freq : S.payFreq];
    const usual = cash(100, 900), skip = pick([0, 0, 0.2, 0.6, 1]);
    for (let d = add(from, int(0, 13)); d <= today; d = add(d, step)) { if (odds(skip)) continue; const w = add(d, odds(0.2) ? int(-3, 3) : 0); if (w > today || w < from) continue;
      const p = { id: id('p'), date: w, amount: odds(0.3) ? cash(20, 900) : usual, v: 2, goals: [] }; S.paychecks.push(p);
      if (odds(0.12)) { const c = { id: id('c'), date: w, amount: cash(5, 60), note: 'From paycheck', fromPay: p.id }; S.goals[pick(['gen', 'trip'])].contribs.push(c); p.goals.push(c.id); } }
    if (odds(0.15)) S.incomeFix = { [shift(cur, -int(0, back))]: pick([0, cash(0, 2500)]) };
    // Purchases, with every way of paying, plus refunds
    if (odds(0.2)) S.yearly.push({ id: 'y1', name: 'Yearly thing', amount: 120, due: add(today, 90), repeat: true, saved: [{ id: id('s'), date: add(from, int(0, gap(from, today))), amount: cash(5, 80) }] });
    const days = gap(from, today), spendy = pick([0.3, 1, 1, 1.6]);
    for (let i = int(0, 30 * (back + 1) * 0.7); i > 0; i--) {
      const e = { id: id('e'), date: add(from, int(0, days)), amount: odds(0.05) ? cash(50, 400) : cash(1, Math.max(3, week / 3 * spendy)), cat: pick(['food', 'food', 'fun', 'shop', 'other', 'amazon', 'gas', 'gas', pick(fixed)]), note: 'Thing ' + i, account: 'chk', source: 'manual' };
      if (odds(0.12)) { const k = pick(['paidFromSavings', 'fromTrip', 'fromFund', 'household', 'forOther', 'fromYearly']); if (k !== 'fromYearly' || S.yearly.length) e[k] = k === 'forOther' ? 'Sam' : k === 'fromYearly' ? 'y1' : true; }
      S.expenses.push(e);
      if (odds(0.07)) { const r = Object.assign({}, e, { id: id('r'), amount: -Math.min(e.amount, cash(1, 60)), date: add(e.date, int(0, 20)) }); if (r.date <= today) S.expenses.push(r); }
    }
    if (odds(0.2)) { const d = add(from, int(0, days)); S.covers = [{ id: id('v'), ws: sun(d), amount: cash(5, 60), date: d }]; }
    if (odds(0.1)) { S.timeOffOn = true; S.timeOff = { [shift(cur, -int(0, 1))]: { income: cash(0, 900), note: '', moved: odds(0.3) ? cash(5, 200) : 0 } }; }
    if (odds(0.3)) S.ious.push({ id: id('i'), person: 'Sam', dir: pick(['owedToMe', 'iOwe']), amount: cash(5, 90), reason: 'Lunch', date: add(from, int(0, days)), payments: [], settled: false });
    return { S, today, cur, from, startMk, hour: pick([0, 6, 12, 23]) };
  }

  const strip = (h) => h.replace(/<br>/g, ' ').replace(/<[^>]*>/g, '|').replace(/\|+/g, '|');
  // The bold number on the row with this label, skipping any smaller note under the label.
  const shown = (h, label) => { const i = h.search(new RegExp('<span[^>]*>' + label)); if (i < 0) return null; const m = h.slice(i).match(/<b[^>r]*>\$([\d,]+\.\d\d)|<b class="r">\$([\d,]+\.\d\d)/); return m ? +(m[1] || m[2]).replace(/,/g, '') : null; };
  const counts = (e) => !['paidFromSavings', 'fromTrip', 'fromFund', 'household', 'forOther', 'fromYearly'].some((k) => e[k]);

  function one(seed) {
    seedRnd(seed); const L = life(), bad = [];
    const rule = (ok, name, info) => { if (!ok) bad.push({ seed, today: L.today, rule: name, info: info === undefined ? '' : typeof info === 'string' ? info : JSON.stringify(info) }); };
    window.__clock(L.today, L.hour); A.load(L.S);
    const S = A.S, t = L.today, cur = L.cur, months = []; for (let m = shift(L.startMk, -1); m <= cur; m = shift(m, 1)) months.push(m);
    const flexCat = (c) => { const x = S.cats.find((y) => y.id === c); return !x || x.kind === 'flex'; };
    const inM = (mk) => S.expenses.filter((e) => counts(e) && mOf(e.date) === mk), pay = (mk) => tot((S.paychecks || []).filter((p) => mOf(p.date) === mk)) / 100;

    // --- every month: income minus bills minus spending is what was saved, on every screen
    function ledger(when) {
      months.forEach((mk) => {
        const tag = when + ' ' + mk, all = inM(mk), out = tot(all) / 100, co = A.closeOut(mk), o = A.monthOver(mk), lv = A.leftoverOf(mk), done = mk < cur;
        rule(near(A.monthOut(mk), out), 'month spending is the sum of its purchases', { tag, app: A.monthOut(mk), real: out });
        rule(near(o.out, out) && near(co.out, out) && near(co.billsPaid + co.logged, out), 'bills plus what you logged is what the month cost', { tag, out, co: co.out, bills: co.billsPaid, logged: co.logged });
        const fix = (S.incomeFix || {})[mk], got = pay(mk);
        if (done && typeof fix === 'number') rule(near(A.monthIncome(mk), fix), 'income you typed wins', { tag });
        else if (done && got > 0) rule(near(A.monthIncome(mk), got), 'income of a finished month is its paychecks', { tag, app: A.monthIncome(mk), got });
        rule(near(lv, A.monthIncome(mk) - co.billsPaid - co.logged) && near(o.lv, lv), 'income minus bills minus spending is what was saved', { tag, lv, inc: A.monthIncome(mk), out });
        const cat = Object.values(A.monthSpend(mk)).reduce((a, v) => a + v, 0); rule(near(cat, out), 'spending by type adds up to the month', { tag, cat, out });
        const bud = S.budget[A.modeFor(mk)], fx = S.cats.filter((c) => c.kind === 'fixed').reduce((a, c) => a + (bud.amounts[c.id] || 0), 0);
        rule(near(co.plan, fx + A.monthPlan(mk)) && near(A.typicalOf(mk).plan, co.plan), 'every screen has the same budget for a month', { tag, plan: co.plan, typical: A.typicalOf(mk).plan, real: fx + A.monthPlan(mk) });
        let mp = 0; for (let d = mk + '-01'; d <= last(mk); d = add(d, 1)) mp += A.fwAt(sun(d)) / 7; rule(near(A.monthPlan(mk), mp), 'weekly money of a month is a seventh a day', { tag });
        const short = Math.max(0, out + co.moved + co.yrm - co.made);
        if (done) rule(near(co.pull, short), 'what to pull is what the month cost minus what came in', { tag, pull: co.pull, short });
        const sent = done ? S.leftover.moved[mk] || 0 : 0;
        rule(co.still >= 0 && near(co.still, done ? Math.max(0, out + co.moved + co.yrm + sent - co.made - co.pulled) : Math.max(0, co.pull - co.pulled)), 'still to pull is what the month cost and sent to savings, minus what came in and was pulled', { tag, still: co.still, sent });
        rule(!(co.still >= 1 && A.leftToMove(mk) > 0), 'never says pull from savings and move to savings for one month', { tag, still: co.still, move: A.leftToMove(mk) });
        if (!done) {
          rule(near(co.need, out + co.ahead) && co.ahead >= -0.001, 'what the month needs is spent plus still planned', { tag, need: co.need, out, ahead: co.ahead });
          rule(near(A.projectedLeftover(mk), A.monthIncome(mk) - co.need), 'on track and still has to come in use the same costs', { tag, proj: A.projectedLeftover(mk), inc: A.monthIncome(mk), need: co.need });
          // Weekly money still to spend: spend exactly the limit of every week that is left and add up the days inside this month.
          // A week that has to pay back overspending has less to spend, and unspent money is never counted twice.
          const end = last(mk), ws = sun(t), sat = add(ws, 6), stop = sat < end ? sat : end, n0 = S.expenses.length; let fa = 0;
          for (let w = ws; w <= end; w = add(w, 7)) {
            const lim = Math.max(0, A.weekLimit(w) - A.weekSpend(w)), days = w === ws ? (gap(t, stop) + 1) / (gap(t, sat) + 1) : (Math.min(6, gap(w, end)) + 1) / 7; fa += lim * days;
            // Spent on the day that keeps it inside the month, so the week that crosses into the next one does not count twice.
            if (lim > 0.004) S.expenses.push({ id: 'zf' + w, date: w === ws ? t : w, amount: lim, cat: 'food', note: '', account: 'none' });
          }
          S.expenses.length = n0;
          // With month end settling off, a debt older than 12 weeks drops out of the limit, so that rare setup is left out here.
          if (S.overSettle !== false) rule(near(A.flexAhead(mk), fa, 0.03), 'weekly money still to spend is every week that is left, at its own limit', { tag, app: A.flexAhead(mk), real: fa });
          // Bills still to pay. A type with no bills is its budget minus what you spent. A type with bills has nothing left once they are all paid, however little they cost.
          let lo = 0, hi = 0; const by = A.monthSpend(mk);
          S.cats.filter((c) => c.kind === 'fixed').forEach((c) => { const bud = S.budget[A.modeFor(mk)].amounts[c.id] || 0, bs = S.bills.filter((b) => b.cat === c.id), plain = Math.max(0, bud - (by[c.id] || 0));
            const need = bs.filter((b) => !A.billPaid(b, mk) && !A.billOff(b, mk)).reduce((a, b) => a + b.amount, 0), whole = bs.reduce((a, b) => a + b.amount, 0);
            if (!bs.length) { lo += plain; hi += plain; } else { hi += Math.max(0, Math.min(bud, need + Math.max(0, bud - whole))); } });
          rule(A.fixedAhead(mk) >= lo - 0.011 && A.fixedAhead(mk) <= hi + 0.011, 'bills still to pay never count one that is paid or left off', { tag, app: A.fixedAhead(mk), lo, hi });
          if (near(A.monthIncome(mk), co.made) && !co.moved && !co.yrm) rule(near(Math.max(0, -A.projectedLeftover(mk)), co.pull), 'on track to be short is what still has to come in', { tag, proj: A.projectedLeftover(mk), pull: co.pull });
        }
        // The report for the month
        const r = A.report('month', mk), add2 = (o2) => Object.values(o2).reduce((a, v) => a + v, 0);
        rule(near(r.tot, out) && near(add2(r.byCat), out) && near(add2(r.byAcct), out) && near(r.buckets.reduce((a, b) => a + b.v, 0), out) && near(r.plan, co.plan), 'the monthly report agrees with the month screen', { tag, tot: r.tot, out, plan: r.plan, co: co.plan });
      });
      // Weeks: every purchase with weekly money is in exactly one week
      let w = sun(months[0] + '-01'), wk = 0; for (; w <= t; w = add(w, 7)) wk += A.weekSpend(w);
      const fl = tot(S.expenses.filter((e) => counts(e) && flexCat(e.cat) && e.date >= sun(months[0] + '-01'))) / 100;
      rule(near(wk, fl, 0.03), 'all weeks together are all weekly spending', { when, wk, fl });
      const y = A.savedThisYear(); rule(near(y.total, y.before + y.months.reduce((a, m) => a + A.leftoverOf(m.mk), 0) - y.spent, 0.03), 'saved this year is its months added up', { when });
    }

    // --- what the screens really show
    function screens(when) {
      [['Home', A.Home()], ['Week', A.WeekView()], ['Goals', A.Goals()], ['Trackers', A.Trackers()], ['Report', A.RecapView()], ['Trends', A.TrendsView()]].concat(months.map((m) => ['Month ' + m, A.MonthView(m)])).forEach(([n, h]) => { const x = strip(h).match(/.{0,40}(NaN|undefined|Infinity|\[object).{0,20}/); rule(!x, 'no broken numbers on any screen', { when, n, x: x && x[0] }); });
      months.filter((m) => m >= S.leftover.start).forEach((mk) => {
        const x = A.MonthView(mk), co = A.closeOut(mk), lv = A.leftoverOf(mk), done = mk < cur, tag = when + ' ' + mk;
        if (done) { const sv = shown(x, lv >= 0 ? 'Saved this month' : 'Over your income'); rule(sv !== null && near(sv, Math.abs(lv)), 'the Month screen shows what was saved', { tag, sv, lv });
          if (!co.noPay && co.pull >= 0.01) rule(near(shown(x, 'Pull from savings'), co.pull), 'the Month screen shows the pull', { tag }); }
        else { const pj = A.projectedLeftover(mk), a = shown(x, pj >= 0 ? 'On track to save' : 'On track to be short'), nd = shown(x, 'You need'), mk2 = shown(x, 'Made so far'), sc = shown(x, 'Still has to come in');
          rule(a !== null && near(a, Math.abs(pj)), 'the Month screen shows on track', { tag, a, pj });
          rule(nd !== null && near(nd, co.need) && (sc === null ? co.pull < 0.011 : near(sc, nd + co.moved + co.yrm - mk2, 0.021)), 'need minus made is still has to come in, as shown', { tag, nd, mk2, sc }); }
      });
      // Can I afford it uses this month's real budget, the same one the Month screen and the report use
      const left = A.closeOut(cur).plan - A.monthOut(cur), af = A.affordHTML(10, 'food'), at = af.indexOf('whole budget'), m = at < 0 ? null : af.slice(at).match(/<span>\$([\d,]+\.\d\d) (over|left)/);
      rule(m && near(+m[1].replace(/,/g, '') * (m[2] === 'over' ? -1 : 1), left), 'Can I afford it agrees with the Month screen', { when, shown: m && m[1] + ' ' + m[2], left });
      const red = A.dataCheck().filter((x) => x.sev === 'r'); rule(!red.length, 'Check my numbers finds no impossible data', { when, red: red.map((x) => x.text) });
    }

    // --- weekly limits
    function limits() {
      if (!S.overCarry && !S.rollover) for (let w = sun(L.from); w <= t; w = add(w, 7)) rule(near(A.weekLimit(w), A.fwAt(w) + A.coverOf(w)), 'with no carry every week has its own limit', { w });
      const ws = sun(t), base = A.fwAt(ws), lim = A.weekLimit(ws), cov = A.coverOf(ws);
      rule(isFinite(lim) && lim - cov <= base + (S.rollover ? Math.max(base, A.fwAt(add(ws, -7))) : 0) + 0.011, 'a limit is never more than one extra week of rollover', { lim, base });
      // Going over in an earlier week never makes a later week bigger, and never takes back more than was spent.
      const w0 = sun(add(ws, -7 * int(1, 5)));
      if (w0 >= L.from) {
        const all = []; for (let w = w0; w <= add(ws, 28); w = add(w, 7)) all.push(w);
        const sm = pick([1, 20, 75]), before = all.map(A.weekLimit), e = { id: 'zz', date: add(w0, int(0, 6)), amount: sm, cat: 'food', note: 'Extra', account: 'chk' }; S.expenses.push(e);
        const after = all.map(A.weekLimit); S.expenses.pop();
        // Spreading a debt starts its weeks over when you go over again, so single weeks may ease. Only the plain setting is checked week by week.
        if (!S.spreadHist) all.forEach((w, i) => { if (i) rule(after[i] <= before[i] + 0.011, 'spending more never raises a later limit', { w0, w, sm, before: before[i], after: after[i] }); });
        // Every week is only a snapshot of the debt when it is spread or never paid, so the total is only checked on the first week after.
        rule(before[1] - after[1] <= sm + 0.011, 'the next week never loses more than you spent', { w0, sm, before: before[1], after: after[1] });
      }
      // A plain second version of the weekly limit, for the usual settings.
      if (S.overCarry && !S.rollover && !S.spreadHist && !S.fwHist && !(S.modeLog || []).length && S.shortFromSav !== false && S.overSettle !== false && base > 0 && !A.noLimit(ws)) {
        let c = 0, own = 0, pm = null, w = sun(L.from);
        for (; ; w = add(w, 7)) {
          if (pm && mOf(w) !== pm) c = own; pm = mOf(w); const lw = base - c, real = A.weekLimit(w); rule(near(real, lw + A.coverOf(w), 0.02), 'the weekly limit matches a plain second version', { w, app: real, plain: lw + A.coverOf(w) }); if (w === ws) break;
          const sp = tot(S.expenses.filter((e) => counts(e) && flexCat(e.cat) && e.date >= w && e.date <= add(w, 6))) / 100, over = Math.max(0, sp - lw - A.coverOf(w)); c = over; own = 0;
          const end = last(mOf(w)); if (over && add(w, 6) > end && w >= S.crossSince) { const nd = gap(end, add(w, 6)), ns = tot(S.expenses.filter((e) => counts(e) && flexCat(e.cat) && e.date > end && e.date <= add(w, 6))) / 100; own = Math.min(over, Math.max(0, ns - base * nd / 7)); }
        }
      }
    }

    // --- money paid from somewhere else never touches the budget, and deleting puts everything back
    const snap = () => JSON.stringify([months.map((m) => [A.monthOut(m), A.leftoverOf(m), A.closeOut(m), A.monthPlan(m)]), A.weekLimit(sun(t)), A.weekSpend(sun(t)), A.projectedLeftover(cur), ['gen', 'trip', 'ins', 'mom'].map(A.goalTotal)]);
    const core = () => JSON.stringify([months.map((m) => [A.monthOut(m), A.leftoverOf(m)]), A.weekLimit(sun(t)), A.weekSpend(sun(t)), A.projectedLeftover(cur)]);
    function separate() {
      const a = core(), s0 = snap(), d = pick([t, add(t, -int(0, 30))]), flag = pick([{ paidFromSavings: true }, { fromTrip: true }, { fromFund: true }, { household: true }, { forOther: 'Sam' }]);
      const g0 = A.goalTotal('gen'); S.expenses.push(Object.assign({ id: 'zz', date: d, amount: 33.33, cat: 'food', note: 'Elsewhere', account: 'none' }, flag));
      rule(core() === a, 'money paid from somewhere else never changes your budget', { flag }); if (flag.paidFromSavings) rule(near(A.goalTotal('gen'), g0 - 33.33), 'paid from savings lowers savings once');
      A.actions.delExp({ id: 'zz' }); rule(snap() === s0, 'deleting a purchase puts every number back', { flag });
      // A full refund on the same day leaves no trace
      S.expenses.push({ id: 'zy', date: d, amount: 41.17, cat: 'food', note: 'Bought', account: 'none' }, { id: 'zz', date: d, amount: -41.17, cat: 'food', note: 'Refund', account: 'none' });
      rule(core() === a, 'a full refund cancels its purchase', { d }); S.expenses.length -= 2;
    }

    // --- the Trackers tab is only notes: IOUs and time off never change a money number
    function trackers() {
      const all = () => snap() + JSON.stringify([S.accounts, S.expenses.length, S.goals]), a = all(), keep = JSON.stringify([S.ious, S.timeOff]), fd = (o) => ({ get: (k) => (o[k] === undefined ? null : o[k]) });
      A.forms.iou(fd({ person: 'Ann', amount: '44.10', dir: pick(['owedToMe', 'iOwe']), date: t })); A.forms.iou(fd({ person: 'Bo', amount: '12', dir: 'owedToMe', date: t }));
      const [i, j] = S.ious.slice(-2);
      A.forms.pay(fd({ id: i.id, amount: '10', date: t })); rule(all() === a, 'an IOU payment never changes a money number');
      A.actions.forgive({ id: j.id }); rule(all() === a && j.settled, 'forgiving an IOU never changes a money number');
      A.actions.delIou({ id: i.id }); rule(all() === a, 'deleting an IOU never changes a money number');
      [cur, shift(cur, -1), shift(cur, 1)].forEach((mk) => { if ((S.timeOff || {})[mk]) A.actions.offDel({ mk }); A.forms.timeOff(fd({ mk, income: String(pick([0, 55.5, 5000])), note: 'Away' })); });
      rule(Object.keys(S.timeOff).length >= 3 && all() === a, 'time off never changes a money number');
      const old = JSON.parse(keep); S.ious = old[0]; S.timeOff = old[1];
    }

    // --- yearly costs: the money is always in exactly one place. Savings plus what is set aside only goes down by what you paid.
    function yearly() {
      const fd = (o) => ({ get: (k) => (o[k] === undefined ? null : o[k]) }), pots = () => A.goalTotal('gen') + S.yearly.reduce((a, y) => a + A.yrBal(y), 0);
      const asks = () => JSON.stringify(months.map((m) => { const c = A.closeOut(m); return [c.still, c.pull, A.leftToMove(m), cts(c.moved + c.yrm)]; })), keep = JSON.stringify([S.yearly, S.goals, S.expenses, S.lastAccount]), acct = JSON.stringify(S.accounts);
      const seen = new Set(S.yearly.map((y) => y.id)); A.forms.yearly(fd({ name: 'Plates', amount: String(cash(30, 300)), due: add(t, int(-20, 200)), start: odds(0.3) ? String(cash(1, 80)) : '', repeat: odds(0.7) ? 'on' : null }));
      const y = S.yearly.find((x) => !seen.has(x.id));
      if (odds(0.7)) A.forms.yrSave(fd({ id: y.id, amount: String(cash(1, 120)), date: add(t, -int(0, 60)) }));
      if (A.yrBal(y) > 1 && odds(0.4)) A.forms.yrSave(fd({ id: y.id, amount: String(cash(0.5, Math.floor(A.yrBal(y)))), date: t, dir: 'out' }));
      const b = core(), p0 = pots(); let paid = 0; rule(A.yrBal(y) >= 0, 'a yearly cost never goes below zero', { bal: A.yrBal(y) });
      for (let i = int(0, 3); i > 0 && !y.done; i--) {
        const flat = () => JSON.stringify([y.due, y.amount, !!y.done, y.from || 0, y.saved]), amt = cash(1, 350), had = flat(), n = S.expenses.length; A.forms.yrPay(fd({ id: y.id, amount: String(amt), date: add(t, -int(0, 40)), account: 'none', cat: 'other', same: odds(0.5) ? 'on' : null }));
        const e = S.expenses[n]; let now = amt;
        rule(near(pots(), p0 - paid - now), 'paying a yearly cost takes exactly that much out of savings', { amt, was: p0 - paid, is: pots() });
        if (odds(0.5)) { now = cash(1, 350); A.forms.expense(fd({ id: e.id, amount: String(now), cat: 'other', src: 'yearly', account: 'none', date: e.date, note: 'Plates' })); rule(near(pots(), p0 - paid - now), 'changing what a yearly cost was changes savings by the difference', { amt, now, was: p0 - paid, is: pots() }); }
        rule(A.yrBal(y) >= -0.004, 'a yearly cost never goes below zero', { bal: A.yrBal(y), amt, now });
        if (odds(0.3)) { A.actions.delExp({ id: e.id }); rule(near(pots(), p0 - paid) && flat() === had, 'deleting a yearly payment puts everything back', { had, is: flat() }); } else { paid = Math.round((paid + now) * 100) / 100; if (odds(0.5)) { A.forms.yrSave(fd({ id: y.id, amount: '10', date: t })); A.forms.yrSave(fd({ id: y.id, amount: '10', date: t, dir: 'out' })); } }
      }
      rule(core() === b, 'yearly costs never change your budget');
      const q = asks(); A.actions.yrDel({ id: y.id });
      rule(near(pots(), p0 - paid), 'deleting a yearly cost keeps its money in savings', { was: p0 - paid, is: pots() });
      rule(asks() === q && core() === b, 'deleting a yearly cost never opens a closed month again', { was: q, is: asks() });
      rule(!S.expenses.some((e) => e.fromYearly === y.id), 'no payment is left on a deleted yearly cost');
      const old = JSON.parse(keep); S.yearly = old[0]; S.goals = old[1]; S.expenses = old[2]; S.lastAccount = old[3]; S.accounts = JSON.parse(acct);
    }

    // --- overspending comes out of next week, all of it, from the first week after the change
    function oneRule() {
      const ws = sun(t), nx = add(ws, 7), base = A.fwAt(nx); if (!S.overCarry || S.rollover || !(base > 0) || A.noLimit(ws) || A.noLimit(nx) || mOf(ws) !== mOf(nx) || !(A.fwAt(ws) > 0)) return;
      const left = A.weekLimit(ws) - A.weekSpend(ws);
      // Spread weeks have their own check in suite-stress.mjs. With month end settling off, a debt older than 12 weeks drops out of the limit, as above.
      if (S.spreadHist || S.overSettle === false) return;
      rule(near(A.weekLimit(nx), base + Math.min(0, left) + A.coverOf(nx), 0.02), 'what you go over by comes out of next week', { ws, left, next: A.weekLimit(nx), base });
    }

    // --- autopay counts each bill once a month
    function bills() {
      const n = S.expenses.length; A.autoPayRun(); rule(S.expenses.length === n, 'autopay never pays a bill twice');
      const seen = {}; S.expenses.forEach((e) => { if (e.billId) { const k = e.billId + '|' + (e.autoMk || mOf(e.date)); rule(!seen[k], 'a bill is only paid once a month', k); seen[k] = 1; } });
      S.bills.filter((b) => b.auto).forEach((b) => months.filter((m) => m >= b.autoSince && m < cur).forEach((m) => rule(A.autoDone(b, m), 'every autopay bill of a finished month is paid', { b: b.id, m })));
    }

    // --- close out every month like a person would, and savings must change by exactly what the months saved
    function settle() {
      const done = months.filter((m) => m < cur && m >= S.leftover.start && !A.closeOut(m).noPay);
      const bal = () => S.accounts.reduce((a, x) => a + x.balance, 0), b0 = bal();
      done.forEach((m) => {
        const co = A.closeOut(m), keep = A.leftoverOf(m) - co.moved - co.yrm, mv = A.leftToMove(m), s1 = snap(), had = (S.pulled || {})[m];
        if (co.still >= 1) { A.actions.pullSav({ mk: m, amt: String(co.still) }); if (had === undefined && odds(0.5)) { A.actions.unpull({ mk: m }); rule(snap() === s1, 'undoing a pull puts every number back', { m }); A.actions.pullSav({ mk: m, amt: String(co.still) }); } }
        else if (mv) A.actions.moveLeftover({ mk: m });
        rule(A.closeOut(m).still < 1 && !A.leftToMove(m), 'a closed month stays closed', { m, still: A.closeOut(m).still, mv: A.leftToMove(m) });
        const moved = (S.leftover.moved[m] || 0) - ((S.pulled || {})[m] || 0) - A.coverIn(m);
        rule(Math.abs(moved - keep) < 1.011, 'savings changes by exactly what the month saved', { m, moved, keep, lv: A.leftoverOf(m), paydayMoved: co.moved, yr: co.yrm, cover: co.covered });
      });
      rule(near(bal(), b0, 0.03), 'moving money between checking and savings never makes or loses any', { b0, b1: bal() });
      ledger('closed');
      late(done); ledger('late');
    }

    // --- like a person: weeks later you remember a purchase, find a paycheck, get a refund, or delete something from a month you already
    // closed. Home asks again, and once you do what it says savings is still exactly what the month saved.
    const inSav = (m) => (S.leftover.moved[m] || 0) - ((S.pulled || {})[m] || 0) - A.coverIn(m);
    const doHome = (m) => { const co = A.closeOut(m); if (co.still >= 1) A.actions.pullSav({ mk: m, amt: String(co.still) }); else if (A.leftToMove(m)) A.actions.moveLeftover({ mk: m }); };
    function late(done) {
      if (!done.length) return;
      for (let i = int(1, 6); i > 0; i--) {
        const m = pick(done), d = add(m + '-01', int(0, gap(m + '-01', last(m)))), typed = typeof (S.incomeFix || {})[m] === 'number', what = pick(['buy', 'buy', 'pay', 'refund', 'delete', 'delpay', 'undo']);
        if (what === 'buy') S.expenses.push({ id: 'l' + i + m, date: d, amount: cash(1, 300), cat: pick(['food', 'fun', 'gas', 'haircut']), note: 'Late', account: 'none' });
        else if (what === 'refund') S.expenses.push({ id: 'l' + i + m, date: d, amount: -cash(1, 40), cat: 'food', note: 'Late refund', account: 'none' });
        else if (what === 'pay') S.paychecks.push({ id: 'l' + i + m, date: d, amount: cash(20, 700), v: 2, goals: [] });
        else if (what === 'delete') { const l = S.expenses.filter((e) => mOf(e.date) === m && !e.billId); if (l.length) A.actions.delExp({ id: pick(l).id }); }
        else if (what === 'delpay') { const l = S.paychecks.filter((p) => mOf(p.date) === m && !p.goals.length); if (l.length > 1) S.paychecks = S.paychecks.filter((p) => p !== l[0]); }
        else { const c = S.goals.gen.contribs.find((x) => x.left === m); if (c) A.actions.delContrib({ k: 'gen', id: c.id }); }
        const co = A.closeOut(m); if (co.noPay) continue;
        const want = () => A.leftoverOf(m) - A.closeOut(m).moved - A.closeOut(m).yrm;
        rule(near(co.still >= 1 ? -co.still : A.leftToMove(m), want() - inSav(m), 1.011), 'after a late change Home asks for exactly the difference', { m, what, typed, still: co.still, move: A.leftToMove(m), want: want(), has: inSav(m) });
        doHome(m); rule(Math.abs(want() - inSav(m)) < 1.011 && A.closeOut(m).still < 1 && !A.leftToMove(m), 'after a late change savings ends up exactly what the month saved', { m, what, want: want(), has: inSav(m) });
      }
    }

    // --- a raise, a new price, or a cancelled bill today never changes a month that is over
    function raise() {
      const next = add(last(cur), int(1, 40)); A.Home(); A.keepMonth(); window.__clock(next, 12);
      const f = () => JSON.stringify([A.closeOut(cur), A.leftoverOf(cur), A.typicalOf(cur), A.report('month', cur).plan, A.goalTotal('gen')]), a = f(), b0 = JSON.stringify(S.budget), pf = S.payFreq;
      ['school', 'summer'].forEach((m) => { Object.keys(S.budget[m].amounts).forEach((c) => { S.budget[m].amounts[c] += 17; }); }); S.budget.school.income += 500; S.budget.summer.pay += 200; S.payFreq = pf === 'weekly' ? 'monthly' : 'weekly'; S.budget.summer.freq = 'monthly';
      const b = f(); rule(a === b, 'changing your budget or pay later never rewrites a finished month', { next, a, b });
      S.budget = JSON.parse(b0); S.payFreq = pf; window.__clock(t, L.hour);
    }

    // --- nothing logged from one day to the next: on track only moves by what you did not spend
    function quiet() {
      if (S.rollover || !(A.monthIncome(cur) > 0) || t >= last(cur)) return;
      const inc = S.incomeFix; S.incomeFix = Object.assign({}, inc, { [cur]: A.monthIncome(cur) });
      const n = S.expenses.length; let was = A.projectedLeftover(cur);
      for (let d = add(t, 1); d <= last(cur); d = add(d, 1)) { window.__clock(d, 12); const now = A.projectedLeftover(cur);
        // Not spending saves money, so it may go up, but never by more than what yesterday's week still had left to spend.
        const pw = sun(add(d, -1)), room = Math.max(0, A.weekLimit(pw) - A.weekSpend(pw)); rule(now - was <= room + 0.05 && now - was >= -0.05, 'on track never drops or jumps when nothing was logged', { d, was, now, room }); was = now; }
      window.__clock(t, L.hour); S.incomeFix = inc; S.expenses.length = n;
    }

    // --- follow the plan exactly to the end of the month: it must end where On track said it would
    function onTrack() {
      const fix0 = S.incomeFix, keep = S.expenses.slice(), inc = A.monthIncome(cur), pj = A.projectedLeftover(cur);
      S.incomeFix = Object.assign({}, fix0, { [cur]: inc }); const fl = A.flexAhead(cur), fx = A.fixedAhead(cur);
      if (fx) S.expenses.push({ id: 'fx', date: t, amount: fx, cat: 'gas', note: '', account: 'none' });
      if (fl) S.expenses.push({ id: 'ff', date: t, amount: fl, cat: 'food', note: '', account: 'none' });
      window.__clock(add(last(cur), 1), 9); const end = A.leftoverOf(cur);
      rule(near(end, pj, 0.021), 'following the plan ends the month where on track said', { pj, end });
      window.__clock(t, L.hour); S.expenses = keep; S.incomeFix = fix0;
    }

    // --- anything you log and then delete leaves the saved data exactly as it was, not only the totals
    function undo() {
      const fd = (o) => ({ get: (k) => (o[k] === undefined ? null : o[k]) });
      const all = () => JSON.stringify([S.expenses, S.paychecks, S.goals, S.accounts, Object.entries(S.incomeFix || {}).sort(), S.pulled || {}, S.covers || [], S.leftover, S.yearly, S.bills, S.wish]);
      const same = (what, go, back) => { const a = all(), n = S.expenses.length; go(); const b = all(); back(S.expenses[n]); rule(a !== b, 'the test really changed something', what); rule(all() === a, 'logging something and deleting it leaves no trace', { what, was: a.length, is: all().length }); };
      const del = (e) => A.actions.delExp({ id: e.id }), d = add(t, -int(0, 40)), accts = S.accounts.map((x) => x.id).concat('cash');
      same('purchase', () => A.forms.expense(fd({ amount: String(cash(1, 90)), cat: pick(['food', 'gas', 'fun']), src: pick(['budget', 'sav', 'hh']), account: pick(accts), date: d, note: 'Undo' })), del);
      S.goals.ins.due = add(t, int(-10, 40)); same('insurance', () => A.forms.insPay(fd({ amount: '600', account: pick(accts), date: t, next: 'on' })), del);
      const p = () => S.paychecks[S.paychecks.length - 1];
      same('paycheck', () => A.forms.paycheck(fd({ amount: String(cash(50, 3000)), date: t, toGoals: odds(0.5) ? 'on' : null, toChk: odds(0.5) ? 'on' : null })), () => A.actions.delPay({ id: p().id }));
      same('cover', () => { S.covers = S.covers || []; A.forms.cover(fd({ ws: sun(t), amount: '12.34' })); }, () => A.actions.uncover({ id: S.covers[S.covers.length - 1].id }));
      const w = S.expenses.find((e) => e.amount > 1 && e.date <= t && !e.forOther && !e.fromYearly);
      if (w) { w.refundPending = true; w.pendSince = w.date; const l = S.expenses.length, r0 = JSON.stringify([w.refundPending, w.pendSince]), c0 = core(); A.forms.refundCame(fd({ id: w.id, amount: String(w.amount), date: t })); del(S.expenses[l]); rule(JSON.stringify([w.refundPending, w.pendSince]) === r0 && core() === c0, 'deleting a refund waits for it again'); w.refundPending = false; delete w.pendSince; }
      S.goals.ins.due = '';
    }
    // --- a bill you paid and then cancel is done for the month: what is still to come does not move
    function cancel() {
      const b = S.bills.find((x) => { const l = S.expenses.filter((e) => e.cat === x.cat && mOf(e.date) === cur); return x.amount > 0 && l.some((e) => e.billId === x.id && e.amount === x.amount) && l.every((e) => e.billId && counts(e) && e.amount > 0); });
      if (!b) return; const keep = JSON.stringify([S.bills, S.budget, S.cats]), was = A.projectedLeftover(cur); A.actions.delBill({ id: b.id });
      rule(near(A.projectedLeftover(cur), was), 'cancelling a bill you already paid never changes on track', { cat: b.cat, was, is: A.projectedLeftover(cur) });
      const old = JSON.parse(keep); S.bills = old[0]; S.budget = old[1]; S.cats = old[2];
    }

    const step = (n, f) => { try { f(); } catch (e) { rule(false, 'the app does not crash', n + ': ' + (e.stack || e).toString().slice(0, 300)); } };
    step('ledger', () => ledger('open')); step('screens', () => screens('open')); step('limits', limits); step('separate', separate); step('bills', bills); step('trackers', trackers); step('yearly', yearly); step('oneRule', oneRule); step('undo', undo); step('cancel', cancel); step('onTrack', onTrack); step('quiet', quiet); step('raise', raise); step('settle', settle); step('screens2', () => screens('closed'));
    // Saved money is always whole cents
    const loose = []; [S.expenses, S.paychecks, S.covers || [], S.accounts.map((a) => ({ amount: a.balance }))].concat(Object.values(S.goals).map((g) => g.contribs)).forEach((l) => l.forEach((x) => { if (Math.round(x.amount * 100) / 100 !== x.amount) loose.push(x.amount); }));
    Object.values(S.pulled || {}).concat(Object.values(S.leftover.moved)).forEach((v) => { if (Math.round(v * 100) / 100 !== v) loose.push(v); });
    rule(!loose.length, 'every saved amount is whole cents', loose);
    return bad;
  }
  return { run(from, n) { let bad = []; for (let i = 0; i < n; i++) { let b; try { b = one(from + i); } catch (e) { b = [{ seed: from + i, rule: 'the app does not crash', info: String(e.stack || e).slice(0, 400) }]; } bad = bad.concat(b); } return bad; }, life(seed) { seedRnd(seed); return life(); } };
})();

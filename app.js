'use strict';
(function () {
  const C = Core, V = Vault;
  let S = null;
  // The phone unlock is Face ID on iPhone and fingerprint or face on Android, so the wording follows the phone.
  const BIO = /Android/i.test(navigator.userAgent) ? 'fingerprint unlock' : 'Face ID', bioCap = BIO.charAt(0).toUpperCase() + BIO.slice(1);
  let ui = { tab: 'home', bview: 'week', wOff: 0, mk: null, more: null, imp: null, bmk: null, rmk: null, hist: 40, lastCat: 'food', pendingBackup: null };
  let hiddenAt = 0, saveT = null, dirty = false, updateReady = false, lastUpdCheck = 0;

  // ---------- helpers ----------
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const fm = (n) => C.money(n);
  // fm never shows a minus, so anything that can go below zero says so in words.
  const fmPot = (n) => fm(n) + (n < -0.004 ? ' below zero' : ''), fmBack = (n) => fm(n) + (n < -0.004 ? ' back' : '');
  const mahi = () => !S || S.persona !== 'blank';
  // Hash of Mahi's setup password (salted with money-app|). Only a deterrent: it keeps people from loading his preset budget by accident.
  const MAHI_PASS = 'dbdf7247f631e3890c6fe62433b28eae3c0cc67852c92bf87f176ebada2aaf33';
  const catOpts = (sel) => S.cats.map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('') + `<option value="__hh" ${sel === '__hh' ? 'selected' : ''}>Household (ignored)</option><option value="__insfund" ${sel === '__insfund' ? 'selected' : ''}>Insurance bill, paid from the fund</option>`;
  const pad = (n) => String(n).padStart(2, '0');
  const sum = (arr, f) => arr.reduce((a, x) => a + (f ? f(x) : x), 0);
  const MIN5 = 5 * 60 * 1000;

  const ICON = {
    book: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 5.5v16"/><path d="M8.5 8h7"/></svg>',
    sun: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    gear: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-8"/><path d="M3 20h18"/></svg>',
    people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.8 0 4.5 2 4.5 5"/></svg>',
    target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/></svg>',
    more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>'
  };

  let toastT = null;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
  }

  // ---------- default data ----------
  function defaultState() {
    const amounts = { gas: 150, insurance: 200, flexpay: 53.66, dad: 136.82, phone: 54, gym: 25, haircut: 42, subs: 41.99, food: 0, fun: 0, shop: 0, amazon: 0, other: 0 };
    return {
      v: 1, persona: 'mahi', mode: 'school', extras: {}, oil: { cars: [], logs: [] }, homeLayout: null, wish: [], yearly: [], trips: [],
      cats: [
        { id: 'gas', name: 'Gas', kind: 'fixed' }, { id: 'insurance', name: 'Car insurance', kind: 'fixed' },
        { id: 'flexpay', name: 'Flex pay', kind: 'fixed' }, { id: 'dad', name: "Dad's payment", kind: 'fixed' },
        { id: 'phone', name: 'Phone', kind: 'fixed' }, { id: 'gym', name: 'Gym', kind: 'fixed' },
        { id: 'haircut', name: 'Haircut', kind: 'fixed' }, { id: 'subs', name: 'Subscriptions', kind: 'fixed' },
        { id: 'food', name: 'Food', kind: 'flex' }, { id: 'fun', name: 'Fun and going out', kind: 'flex' }, { id: 'shop', name: 'Shopping', kind: 'flex' }, { id: 'amazon', name: 'Amazon essentials', kind: 'flex' },
        { id: 'other', name: 'Other', kind: 'flex' }
      ],
      budget: {
        school: { amounts: Object.assign({}, amounts), foodWeek: 60, income: 1300, savings: { mom: 150, gen: 106.53 } },
        summer: { amounts: Object.assign({}, amounts), foodWeek: 60, pay: 0, freq: 'biweekly', savings: { mom: 300, trip: 200, gen: 300 } }
      },
      accounts: [{ id: 'chk', name: 'Checking', last4: '', type: 'checking', balance: 0 }],
      expenses: [], ious: [],
      goals: {
        mom: { name: 'Mom payback', target: 0, contribs: [] },
        ins: { name: 'Insurance fund', target: 1200, due: '', start: '', contribs: [] },
        trip: { name: 'Trip fund', target: 0, contribs: [] },
        gen: { name: 'General savings', target: 0, contribs: [] }
      },
      bills: [
        { id: 'b1', name: 'Car insurance', amount: 200, day: null, cat: 'insurance' },
        { id: 'b2', name: 'Flex pay', amount: 53.66, day: null, cat: 'flexpay' },
        { id: 'b3', name: "Dad's payment", amount: 136.82, day: null, cat: 'dad' },
        { id: 'b4', name: 'Phone', amount: 54, day: null, cat: 'phone' },
        { id: 'b5', name: 'Gym', amount: 25, day: null, cat: 'gym' },
        { id: 'b11', name: 'Haircut', amount: 42, day: null, cat: 'haircut' },
        { id: 'b7', name: 'Google Photos', amount: 2, day: null, cat: 'subs' },
        { id: 'b8', name: 'Spotify', amount: 12.99, day: null, cat: 'subs' },
        { id: 'b9', name: 'Snapchat', amount: 5, day: null, cat: 'subs' },
        { id: 'b10', name: 'Claude', amount: 18, day: null, cat: 'subs' }
      ],
      household: { items: [
        { id: 'h1', name: 'Family phone plan', amount: 181.83 }, { id: 'h2', name: 'DTE', amount: 195 },
        { id: 'h3', name: 'Water', amount: 182 }, { id: 'h4', name: 'SBA loan', amount: 200 },
        { id: 'h5', name: 'Citi card', amount: 60 }, { id: 'h6', name: 'Xfinity', amount: 70 }
      ], deposits: {} },
      rules: [
        { match: 'subway', cat: 'food' }, { match: 'holy bowly', cat: 'food' }, { match: 'bowls n bites', cat: 'food' },
        { match: 'amazon', cat: 'amazon' }, { match: 'amzn', cat: 'amazon' },
        { match: 'shell', cat: 'gas' }, { match: 'costco gas', cat: 'gas' }
      ],
      paySource: 'checking', csvMap: null, lastBackup: null, lastAccount: 'chk', dismissed: {},
      autoBal: true, balSince: null, rollover: false, rollSince: null, overCarry: true, overSince: null, payFreq: 'biweekly', paychecks: [], transfers: [], setupV: 0
    };
  }

  function blankState() {
    const s = defaultState();
    s.persona = 'blank';
    s.cats = s.cats.filter((c) => c.id !== 'flexpay' && c.id !== 'dad');
    s.cats.find((c) => c.id === 'haircut').name = 'Personal care';
    s.cats.find((c) => c.id === 'amazon').name = 'Online orders';
    ['school', 'summer'].forEach((m) => {
      const b = s.budget[m];
      Object.keys(b.amounts).forEach((k) => { b.amounts[k] = 0; });
      Object.keys(b.savings).forEach((k) => { b.savings[k] = 0; });
      b.foodWeek = 0;
      if (m === 'school') b.income = 0;
    });
    s.goals.mom.name = 'Payback';
    s.goals.ins.target = 0;
    s.bills = []; s.household.items = []; s.rules = [];
    return s;
  }

  // Switching to a blank budget keeps everything you logged. Only the budget, bills, preloaded rules, and goal targets start over.
  const KEEP = ['expenses', 'ious', 'accounts', 'paychecks', 'transfers', 'covers', 'pulled', 'incomeFix', 'leftover', 'lastBackup', 'lastImport', 'csvMap', 'setupDone', 'paySource', 'lastAccount', 'dismissed', 'tourDone', 'logSeen', 'autoBal', 'balSince', 'balCheck', 'poolSpend', 'spendTypes', 'overCarryInit', 'overCarry', 'overSince', 'overSpread', 'spreadHist', 'summerByPay', 'cardBudget', 'rollover', 'rollSince', 'overSettle', 'crossSince', 'shortFromSav', 'extras', 'oil', 'homeLayout', 'balLog', 'wish', 'yearly', 'trips'];
  function blankKeep(old) {
    const s = blankState(), pre = defaultState().rules.map((r) => r.match + '|' + r.cat);
    KEEP.forEach((k) => { if (old[k] !== undefined) s[k] = old[k]; });
    Object.keys(s.goals).forEach((k) => { if (old.goals && old.goals[k]) s.goals[k].contribs = old.goals[k].contribs || []; });
    // Types your purchases use stay, so nothing you logged moves into your weekly money.
    (old.cats || []).forEach((c) => { if (!s.cats.some((x) => x.id === c.id) && (old.expenses || []).some((e) => e.cat === c.id)) { const at = s.cats.findIndex((x) => x.kind === 'flex'); s.cats.splice(c.kind === 'fixed' && at >= 0 ? at : s.cats.length - 1, 0, Object.assign({}, c)); ['school', 'summer'].forEach((m) => { s.budget[m].amounts[c.id] = 0; }); } });
    s.rules = (old.rules || []).filter((r) => !pre.includes(r.match + '|' + r.cat) && s.cats.some((c) => c.id === r.cat));
    return s;
  }

  // ---------- persistence ----------
  function save() { dirty = true; clearTimeout(saveT); saveT = setTimeout(flush, 350); }
  // One save at a time. A save that fails stays marked as unsaved, so the next change or closing the app tries again.
  let saving = null;
  async function flush() {
    clearTimeout(saveT);
    while (saving) { try { await saving; } catch (e) { /* the flush that started it reports it */ } }
    if (dirty && S && V.isUnlocked()) {
      dirty = false; saving = V.save(S);
      try { await saving; } catch (e) { dirty = true; toast('Could not save. Try backing up.'); } finally { saving = null; }
    }
  }

  // ---------- data helpers ----------
  const budgetOf = (m) => S.budget[m || S.mode];
  // The budget and pay a month had. The current month is written down as it goes (keepMonth), so a raise, a new price, or a
  // cancelled bill later on never rewrites a month that is over. Months from before this was kept use the numbers you have now.
  function monthNote(mk) { const n = (S.monthNotes || {})[mk]; return n && mk < C.monthKey(C.today()) && n.mode === modeFor(mk) ? n : null; }
  function budgetFor(mk) { const m = modeFor(mk), n = monthNote(mk); return n ? Object.assign({}, S.budget[m], { amounts: n.amounts, [m === 'school' ? 'income' : 'pay']: n.pay }) : S.budget[m]; }
  function keepMonth() {
    const mk = C.monthKey(C.today()), mode = modeFor(mk), b = S.budget[mode], n = { mode, amounts: Object.assign({}, b.amounts), pay: (mode === 'school' ? b.income : b.pay) || 0, freq: (mode === 'school' ? S.payFreq : b.freq) || 'biweekly' };
    const all = S.monthNotes = S.monthNotes || {}; if (JSON.stringify(all[mk]) === JSON.stringify(n)) return false;
    all[mk] = n; Object.keys(all).sort().slice(0, -36).forEach((k) => { delete all[k]; }); return true;
  }
  const catName = (id) => { if (id === '__hh') return 'Household (ignored)'; const c = S.cats.find((x) => x.id === id); return c ? c.name : 'Other'; };
  const counted = (e) => !e.paidFromSavings && !e.forOther && !e.household && !e.fromFund && !e.fromTrip && !e.fromYearly;
  // A refund goes back where the purchase came from: savings, the trip fund, the insurance fund, or someone else.
  const refundFlags = (e) => ({ paidFromSavings: !!e.paidFromSavings, fromTrip: !!e.fromTrip, fromFund: !!e.fromFund, household: !!e.household, forOther: e.forOther || '', fromYearly: e.fromYearly || '' });
  // A return on something bought for someone else lowers what they owe you. Returns text for the toast.
  // The refund remembers what it took off, so deleting it puts the IOU back.
  function iouRefund(e, amount, refund) {
    const i = e.forOther ? S.ious.find((x) => x.expenseId === e.id && !x.settled) : null; if (!i) return '';
    const cut = C.round2(Math.min(amount, remaining(i))); if (!(cut > 0)) return '';
    i.amount = C.round2(i.amount - cut); i.refunded = C.round2((i.refunded || 0) + cut); refund.iouCut = { id: i.id, v: cut };
    if (remaining(i) <= 0.004) i.settled = true;
    return i.settled ? '. ' + i.person + ' owes nothing now.' : '. ' + i.person + ' now owes ' + fm(remaining(i)) + '.';
  }
  function incomeOf(mode, b, freq) {
    b = b || S.budget[mode];
    if (mode === 'school') return b.income;
    const f = { weekly: 52 / 12, biweekly: 26 / 12, semimonthly: 2, monthly: 1 }[freq || b.freq] || 1;
    return C.round2(b.pay * f);
  }
  // ONE FORMULA PER NUMBER. Every screen gets its totals from these, so two screens can never disagree about the same money.
  // Do not add up purchases or budgets anywhere else. tests/suite-one-formula.mjs fails if a second copy shows up.
  // What you spent from day a to day z. pick: nothing for all of it, a category id, or a test for a purchase.
  const spentIn = (a, z, pick) => C.round2(sum(S.expenses.filter((e) => counted(e) && e.date >= a && e.date <= z && (!pick || (typeof pick === 'function' ? pick(e) : e.cat === pick))), (e) => e.amount));
  const monthEnd = (mk) => mk + '-' + pad(dim(mk));
  const spentMonth = (mk, pick) => spentIn(mk + '-01', monthEnd(mk), pick);
  const flexBuy = (e) => isFlex(e.cat);
  // What is left of a week's limit, and of a paycheck in summer.
  const weekLeft = (ws) => C.round2(weekLimit(ws) - weekSpend(ws));
  const payLeft = (p) => C.round2(p.amount - p.spent - p.saved);
  // Bills and fixed costs in a mode's monthly budget.
  const fixedPlan = (m, b) => C.round2(sum(S.cats.filter((c) => c.kind === 'fixed'), (c) => (b || budgetOf(m)).amounts[c.id] || 0));
  // The same for one real month, with the amounts it had.
  const fixedMonth = (mk) => fixedPlan(null, budgetFor(mk));
  // The whole budget for one real month: its bills plus its days of weekly money.
  const monthBudget = (mk) => C.round2(fixedMonth(mk) + monthPlan(mk));
  // The whole budget for an average month, for planning only. A real month uses monthBudget.
  const plannedSpend = () => C.round2(fixedPlan() + poolMonth());
  const plannedSavings = () => sum(Object.values(budgetOf().savings));
  function monthSpend(mk) {
    const m = {};
    S.expenses.forEach((e) => { if (counted(e) && C.monthKey(e.date) === mk) m[e.cat] = C.round2((m[e.cat] || 0) + e.amount); });
    return m;
  }
  // One weekly "spending money" limit covers every flexible category (food, shopping, other).
  // Fixed categories are bills with their own monthly amounts.
  const isFlex = (cat) => { const c = S.cats.find((x) => x.id === cat); return !c || c.kind === 'flex'; };
  const poolMonth = (m) => C.round2((budgetOf(m).foodWeek || 0) * 52 / 12);
  // Weeks run Sunday to Saturday. A week belongs to the month its Sunday is in, so a month has 4 or 5 weeks.
  function weeksOf(mk) {
    const out = [], first = mk + '-01'; let w = C.weekStart(first); if (w < first) w = C.addDays(w, 7);
    for (; C.monthKey(w) === mk; w = C.addDays(w, 7)) out.push(w);
    return out;
  }
  // Weekly money for one week. A new amount starts with the week you change it, so past weeks keep what they had.
  function fwAt(ws) {
    const m = modeOfWeek(ws), cur = (S.budget[m] || {}).foodWeek || 0, h = (S.fwHist || {})[m];
    if (h) for (const x of h) if (ws < x.until) return x.v;
    return cur;
  }
  // How many weeks an overspend is paid back over, for one week. A new choice starts with the week you change it, so past weeks keep theirs.
  function spreadAt(ws) { const h = S.spreadHist; if (h) for (const x of h) if (ws < x.until) return x.v; return S.overSpread || 1; }
  function setSpread(v) {
    v = Math.max(1, Math.min(4, Math.round(Math.abs(C.num(v))) || 1)); const old = S.overSpread || 1; if (old === v) return;
    const w = C.weekStart(C.today()), h = (S.spreadHist = S.spreadHist || []);
    if (!h.some((x) => x.until >= w)) h.push({ until: w, v: old });
    S.overSpread = v;
  }
  function setFoodWeek(m, v) {
    const b = S.budget[m]; if (!b) return;
    v = C.round2(Math.abs(C.num(v))); const old = b.foodWeek || 0; if (old === v) return;
    const w = C.weekStart(C.today()), h = ((S.fwHist = S.fwHist || {})[m] = S.fwHist[m] || []);
    if (old > 0 && !h.some((x) => x.until >= w)) h.push({ until: w, v: old });
    b.foodWeek = v;
  }
  // Monthly totals follow the calendar, like paychecks and the month result: every day of the month gets a seventh of
  // that week's spending money, and spending money spent counts in the month of its date. Weekly limits still run Sunday to Saturday.
  const daysOf = (mk) => { const out = []; for (let d = mk + '-01'; C.monthKey(d) === mk; d = C.addDays(d, 1)) out.push(d); return out; };
  const dayMoney = (d) => fwAt(C.weekStart(d)) / 7;
  const monthPlan = (mk) => C.round2(sum(daysOf(mk), dayMoney));
  const flexIn = (mk, cat) => spentMonth(mk, cat || flexBuy);
  const monthFlex = (mk) => flexIn(mk);
  // Subscriptions budget is the total of the subscription bills in Recurring bills.
  function syncSubs() {
    const list = (S.bills || []).filter((b) => b.cat === 'subs');
    if (!list.length) {
      // The last subscription is gone, so the budget that came from the list goes to 0. A number you typed yourself stays.
      if (!S.subsTot) return false;
      ['school', 'summer'].forEach((m) => { if (S.budget[m] && S.budget[m].amounts.subs === S.subsTot) S.budget[m].amounts.subs = 0; });
      S.subsTot = 0; return true;
    }
    const tot = C.round2(sum(list, (b) => b.amount)); let ch = false;
    if (S.subsTot !== tot) { S.subsTot = tot; ch = true; }
    ['school', 'summer'].forEach((m) => { if (S.budget[m] && S.budget[m].amounts.subs !== tot) { S.budget[m].amounts.subs = tot; ch = true; } });
    return ch;
  }
  // Subscriptions on the budget screen: the list itself, with Edit list and a quick add that starts on Autopay.
  function subsBlock(b, m) {
    const list = S.bills.filter((x) => x.cat === 'subs');
    const btns = `<div class="btns"><button class="btn small" data-act="addSub">Add a subscription</button><button class="btn small" data-act="openMore" data-v="bills">Edit list</button></div>`;
    if (!list.length) return `<label class="f">${esc(S.cats.find((c) => c.id === 'subs').name)}</label><input type="text" inputmode="decimal" data-path="budget.${m}.amounts.subs" data-t="n" data-re="1" value="${b.amounts.subs || 0}">${btns}<p class="muted small">Add each one so the app can check them off for you. Then this becomes their total.</p>`;
    return `<label class="f">${esc(S.cats.find((c) => c.id === 'subs').name)}</label>` + list.map((x) => `<div class="row item"><span>${esc(x.name)}${x.auto ? ' <span class="pill g">Autopay</span>' : ''}</span><button class="btn small" data-act="editBill" data-id="${x.id}">${fm(x.amount)}</button></div>`).join('') + `<div class="row item"><b>Total</b><b>${fm(b.amounts.subs || 0)}</b></div>${btns}`;
  }
  // A new monthly fixed cost with its own name, like Rent.
  function newFixedCat(name) {
    const id = uid(), at = S.cats.findIndex((c) => c.kind === 'flex');
    S.cats.splice(at < 0 ? S.cats.length : at, 0, { id, name: String(name || 'New bill').slice(0, 40), kind: 'fixed', custom: true });
    ['school', 'summer'].forEach((m) => { S.budget[m].amounts[id] = 0; });
    return id;
  }
  // A bill type's monthly budget is never lower than the recurring bills in it, so every bill is part of the plan.
  function coverBills() {
    const need = {}; let ch = false;
    S.bills.forEach((x) => { if (x.cat !== 'subs' && !isFlex(x.cat)) need[x.cat] = C.round2((need[x.cat] || 0) + x.amount); });
    Object.keys(need).forEach((c) => ['school', 'summer'].forEach((m) => { const a = S.budget[m].amounts; if ((a[c] || 0) < need[c]) { a[c] = need[c]; ch = true; } }));
    return ch;
  }
  // Runs a change to the bills. A budget amount that was just the total of its bills follows them down too, so a cheaper
  // or deleted bill does not leave money planned for it. A bigger amount you typed yourself stays.
  const billTot = () => { const o = {}; S.bills.forEach((x) => { if (x.cat !== 'subs' && !isFlex(x.cat)) o[x.cat] = C.round2((o[x.cat] || 0) + x.amount); }); return o; };
  function changeBills(fn) {
    const was = billTot(); fn(); const now = billTot();
    Object.keys(was).forEach((c) => ['school', 'summer'].forEach((m) => { const a = S.budget[m].amounts; if (was[c] > 0 && a[c] === was[c]) a[c] = now[c] || 0; }));
    return coverBills();
  }
  // A bill with its own type keeps the type's name in step with the bill's name.
  function renameOwnCat(bill, was) { const c = S.cats.find((x) => x.id === bill.cat); if (c && c.custom && bill.name && c.name === was) c.name = bill.name.slice(0, 40); }
  // Bill type choices: monthly fixed costs only, so a bill never eats your weekly money.
  const billCatOpts = (sel) => `<option value="__new" ${sel === '__new' ? 'selected' : ''}>Its own bill type</option>` + S.cats.filter((c) => c.kind === 'fixed' || c.id === sel).map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  // Where a bill is paid from. Autopay uses checking unless the bill says a card or another account.
  const acctOk = (id) => !!id && S.accounts.some((a) => a.id === id);
  const chkId = () => { const c = S.accounts.find((a) => a.type === 'checking'); return c ? c.id : S.lastAccount; };
  const billAcct = (b, fallback) => (acctOk(b.account) ? b.account : fallback);
  const billAcctOpts = (sel) => S.accounts.map((a) => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.name)}${a.last4 ? ' ' + esc(a.last4) : ''}${a.type === 'card' ? ' (card)' : ''}</option>`).join('');
  // Fixed budget items that have money planned but no bill, so nothing ever checks them off.
  const noBillCats = () => S.cats.filter((c) => c.kind === 'fixed' && c.id !== 'subs' && c.id !== 'gas' && (budgetOf().amounts[c.id] || 0) > 0 && !S.bills.some((x) => x.cat === c.id) && !S.dismissed['nb' + c.id]);
  // ---------- summer: paycheck to paycheck ----------
  // In summer there is no hard weekly limit. Each period starts the day a paycheck lands and runs until the next one,
  // and the app shows where that paycheck went. Everything counted (spending money and bills) is part of it.
  const byPay = () => S.mode === 'summer' && S.summerByPay !== false;
  // A week with no limit: a summer week while the app followed paychecks. Its overspending never carries into other weeks.
  // Going back to a weekly limit starts with the week you do it (summerWeekSince), so the weeks before stay without one.
  const noLimit = (ws) => modeOfWeek(ws) === 'summer' && (S.summerByPay !== false || (!!S.summerWeekSince && ws < S.summerWeekSince));
  function setByPay(on) { if (!on && S.summerByPay !== false) S.summerWeekSince = C.weekStart(C.today()); S.summerByPay = !!on; }
  function payPeriods() {
    const t = C.today(), pcs = (S.paychecks || []).filter((x) => x.date <= t), dates = [...new Set(pcs.map((x) => x.date))].sort();
    return dates.map((d, i) => {
      const end = dates[i + 1] ? C.addDays(dates[i + 1], -1) : null, last = !dates[i + 1];
      const inR = (e) => counted(e) && e.date >= d && (!end || e.date <= end);
      const ex = S.expenses.filter(inR), by = {};
      ex.forEach((e) => { by[e.cat] = (by[e.cat] || 0) + e.amount; });
      const inD = (x) => x.date >= d && (!end || x.date <= end);
      // Savings moved out of this paycheck: goals logged on payday and money set aside for yearly costs. It is not there to spend.
      const saved = C.round2(sum(Object.values(S.goals), (g) => sum((g.contribs || []).filter((c) => isPayMove(c) && inD(c)), (c) => c.amount)) + sum(S.yearly || [], (y) => sum((y.saved || []).filter((x) => !x.note && inD(x)), (x) => x.amount)));
      return { start: d, end, last, amount: C.round2(sum(pcs.filter((x) => x.date === d), (x) => x.amount)), spent: spentIn(d, end || '9999'), flex: flexBetween(d, end || '9999'), by, saved };
    });
  }
  function nextPayday(start) {
    const per = DAYS_PER[(S.budget.summer || {}).freq] || 14;
    // A check that landed a few days before the payday you set is that payday, so the next one is a full period away.
    if (S.nextPay && C.daysBetween(start, S.nextPay) > per / 2) return S.nextPay;
    return C.addDays(start, per);
  }
  function payHero() {
    const btns = '<div class="btns"><button class="btn primary" data-act="add">Log spending</button><button class="btn" data-act="paycheck">I got paid</button></div>';
    const per = payPeriods(), p = per[per.length - 1];
    if (!p) return card('Your paycheck', `<p class="med">Log your first paycheck to start</p><p class="muted">In summer the app follows each paycheck until the next one and shows where it went. No weekly limit.</p>${btns}<button class="mt8 btn small" data-act="summerWeekly">Use a weekly limit instead</button>`);
    const t = C.today(), days = Math.max(1, C.daysBetween(p.start, t) + 1), np = nextPayday(p.start), toNext = C.daysBetween(t, np);
    const left = payLeft(p), pct = p.amount > 0 ? (p.spent + p.saved) / p.amount : 0, wk = C.round2(p.flex / (days / 7));
    const bills = C.round2(p.spent - p.flex);
    let h = `<p class="tc big ${left < 0 ? 'r' : ''}">${fm(left)}</p><p class="tc muted">${left < 0 ? 'more than this paycheck' : 'left of this paycheck'} (${fm(p.amount)} from ${C.shortDate(p.start)})</p>${bar(pct, left < 0 ? 'r' : C.status(Math.min(pct, 0.74)))}`;
    h += `<div class="row mt12"><span>Spending money</span><b>${fm(p.flex)}</b></div><div class="row"><span>Bills and fixed costs</span><b>${fm(bills)}</b></div>${p.saved > 0 ? `<div class="row"><span>Moved to savings</span><b class="g">${fm(p.saved)}</b></div>` : ''}<div class="row"><span>Day ${days} of about ${Math.max(days, C.daysBetween(p.start, np))}</span><b>${toNext > 0 ? 'Payday in ' + toNext + ' day' + (toNext === 1 ? '' : 's') : 'Payday is due'}</b></div>`;
    h += `<p class="tc muted small mt8">${days >= 7 ? `About ${fm(wk)} a week on spending money so far. ` : ''}No weekly limit, just where your paycheck is going.</p>`;
    if (!(S.budget.summer.pay > 0)) h += '<p class="small y">Your summer pay is not set, so the month numbers only count paychecks you already logged.</p><button class="mt8 btn small" data-act="openMore" data-v="budgetEdit">Set my summer pay</button>';
    const keys = Object.keys(p.by).filter((k) => p.by[k] > 0.004).sort((a, c) => p.by[c] - p.by[a]);
    const tot = sum(keys, (k) => p.by[k]);
    if (keys.length) h += '<p class="label mt">Where it went</p>' + keys.map((k) => `<div class="rline"><div class="row"><span>${esc(catName(k))}</span><b>${fm(p.by[k])} <span class="muted small">${Math.round(p.by[k] / tot * 100)}%</span></b></div>${bar(p.by[k] / tot, 'b')}</div>`).join('');
    return card('This paycheck', h + btns + (per.length > 1 ? '<button class="mt8 btn small" data-act="payHistory">Past paychecks</button>' : '') + '<p class="muted small mt8">How this works: in summer the app follows each paycheck until the next one instead of a weekly limit. It shows what is left of it, what went to spending money versus bills, and about how much you spend a week. Prefer a strict weekly budget in summer too? You can switch back any time.</p><button class="mt8 btn small" data-act="summerWeekly">Use a weekly limit instead</button>');
  }
  // The weekly spending money card, used on Home and in Budget > Week.
  function weekHero(ws, isNow) {
    if (noLimit(ws)) return `<p class="tc big">${fm(weekSpend(ws))}</p><p class="tc muted">spent ${isNow ? 'this' : 'that'} week</p><p class="tc muted small">No weekly limit. In summer the app follows each paycheck instead.</p>`;
    const base = fwAt(ws), we = C.addDays(ws, 6), fw = weekLimit(ws), drop = lastDrop, cut = lastRollCut, sp = weekSpend(ws), left = C.round2(fw - sp), pct = fw > 0 ? sp / fw : (fw < 0 || sp > 0 ? 1 : 0);
    const t = C.today(), days = daysToSunday();
    const today = flexBetween(t, t);
    let h = ring(pct, C.status(pct), fm(left), left < 0 ? 'over' : isNow ? 'left this week' : 'left that week');
    if (isNow) {
      h += left > 0 ? `<p class="tc med">${fm(left / days)} a day for the next ${days} day${days === 1 ? '' : 's'}</p>` : `<p class="tc med r">${fm(-left)} over. Try to spend nothing until Sunday.</p>`;
      h += `<p class="tc muted">${fm(sp)} of ${fm(fw)} spent. Today: ${fm(today)}.</p>`;
    } else h += `<p class="tc muted">${fm(sp)} of ${fm(fw)} spent, ${C.shortDate(ws)} to ${C.shortDate(we)}.</p>`;
    const cv = coverOf(ws);
    if (cv) h += `<p class="tc muted small">Includes ${fm(cv)} covered by savings.</p>`;
    if (fw - cv > base) h += `<p class="tc muted small">Includes ${fm(fw - cv - base)} rolled over from earlier weeks.</p>`;
    else if (fw - cv < base) h += `<p class="tc small y">${fm(base - fw + cv)} taken out to cover overspending from earlier weeks.</p>`;
    if (drop) h += `<p class="tc muted small">${drop.before < 0 ? (drop.after < 0 ? 'Savings covered ' + fm(drop.after - drop.before) + ' of last month\'s overspending. ' + fm(-drop.after) + ' still carries here.' : (C.monthKey(C.addDays(ws, -7)) < LO().start ? 'Overspending of ' + fm(-drop.before) + ' from before savings tracking started does not carry into this month.' : 'Last month\'s overspending of ' + fm(-drop.before) + ' does not carry into this month. It already counts in what last month saved, so it comes out of savings instead.')) : 'The ' + fm(drop.before) + ' left over from last week does not roll into a new month. It counts as saved.'}</p>`;
    if (cut) h += `<p class="tc muted small">${fm(cut)} rolled over from ${C.monthName(C.monthKey(ws)).split(' ')[0]} stopped when the new month started. It counts as saved there.</p>`;
    const need = coverNeed(ws);
    if (isNow && need >= 1 && (fw <= 0 || sp - fw >= base / 2 || base - fw >= base / 2)) h += `<button class="mt btn" data-act="coverSheet" data-ws="${ws}">Cover ${fm(need)} with savings</button>`;
    return h;
  }
  // ---------- money left over each month goes to savings ----------
  const LO = () => (S.leftover = S.leftover || { start: C.monthKey(C.today()), before: 0, moved: {} });
  // Income for a month: a fixed number you typed wins, then logged paychecks, then your usual income as an estimate.
  // Which mode (school or summer) a month was in, so old months keep the right usual income.
  function modeFor(mk) { const l = (S.modeLog || []).filter((x) => x.mk <= mk).sort((a, c) => (a.mk < c.mk ? -1 : 1)); return l.length ? l[l.length - 1].mode : S.mode; }
  // Which mode a week was in. A switch starts with the week you make it, so earlier weeks keep the limit they had.
  // Switches saved before the day was kept count from the first week of their month, as they always did.
  function modeOfWeek(ws) { const sat = C.addDays(ws, 6), mk = C.monthKey(ws), l = (S.modeLog || []).filter((x) => (x.d ? x.d <= sat : x.mk <= mk)).sort((a, c) => (a.mk < c.mk ? -1 : 1)); return l.length ? l[l.length - 1].mode : S.mode; }
  // A month where you changed jobs has two kinds of paychecks, so there is no usual amount to compare it with.
  const switchedIn = (mk) => (S.modeLog || []).some((x) => x.mk === mk) && modeFor(mk) !== modeFor(C.shiftMonthKey(mk, -1));
  // Time off: a month where you expect less pay than usual, with the gap covered from savings.
  const offOf = (mk) => (S.timeOffOn ? (S.timeOff || {})[mk] : undefined);
  const usualPay = (mk) => incomeOf(modeFor(mk), budgetFor(mk), freqFor(mk));
  const expectPay = (mk) => (offOf(mk) ? offOf(mk).income : usualPay(mk));
  const loggedPay = (mk) => C.round2(sum((S.paychecks || []).filter((x) => C.monthKey(x.date) === mk), (x) => x.amount));
  // Paydays still to come this month. A payday counts as come once a paycheck is logged within 3 days of it,
  // and one that has passed with no paycheck is missed, so it is not counted as money still coming until you log it.
  function payAhead(mk) {
    const t = C.today(), per = checkFor(mk), days = paydaysIn(mk); if (!days || !(per > 0)) return null;
    const pays = (S.paychecks || []).map((x) => x.date), got = (d) => pays.some((x) => Math.abs(C.daysBetween(d, x)) <= 3);
    const open = days.filter((d) => !got(d)), ahead = open.filter((d) => d >= t);
    return { n: ahead.length, amt: C.round2(ahead.length * per), per, missed: open.length - ahead.length };
  }
  function monthIncome(mk) {
    const fix = (S.incomeFix || {})[mk]; if (typeof fix === 'number') return fix;
    const p = loggedPay(mk), est = expectPay(mk);
    // This month: never more than your usual, and less when a payday went by with no paycheck.
    if (mk === C.monthKey(C.today()) && !offOf(mk)) { const a = payAhead(mk); if (a) return C.round2(Math.min(Math.max(p, est), p + a.amt)); }
    if (mk >= C.monthKey(C.today())) return Math.max(p, est);
    return p > 0 ? p : est;
  }
  function incomeNote(mk) {
    if (typeof (S.incomeFix || {})[mk] === 'number') return 'You set this month\'s income.';
    const p = loggedPay(mk), est = expectPay(mk), what = offOf(mk) ? 'the ' + fm(est) + ' you expect with time off' : 'your usual ' + fm(est);
    const a = mk === C.monthKey(C.today()) && !offOf(mk) ? payAhead(mk) : null;
    if (a && p + a.amt < Math.max(p, est)) {
      const pl = (n) => n + ' payday' + (n === 1 ? '' : 's');
      return `${p > 0 ? fm(p) + ' logged so far' : 'No paycheck logged yet'}${a.n ? `. Counting ${pl(a.n)} still to come at about ${fm(a.per)} each` : ''}.${a.missed ? ` ${pl(a.missed)} this month had no paycheck logged, so ${a.missed === 1 ? 'it is' : 'they are'} not counted.` : ''}`;
    }
    if (mk >= C.monthKey(C.today())) return p >= est ? '' : p > 0 ? `${fm(p)} logged so far. Counting ${what} until the rest comes in.` : `No paycheck logged yet. Counting ${what}.`;
    return p > 0 ? '' : `No paycheck logged. This is ${what}, so it is a guess.`;
  }
  const monthOut = (mk) => spentMonth(mk);
  const leftoverOf = (mk) => C.round2(monthIncome(mk) - monthOut(mk));
  // How the weekly money did over a whole month, and whether income covered it.
  function monthOver(mk) {
    const flex = monthFlex(mk), plan = monthPlan(mk), over = C.round2(Math.max(0, flex - plan)), inc = monthIncome(mk), out = monthOut(mk), lv = leftoverOf(mk);
    return { flex, plan, over, inc, out, lv, short: C.round2(Math.max(0, -lv)) };
  }
  // Paydays you should have had in a month, from the date of your first logged paycheck and your pay schedule.
  const freqFor = (mk) => { const n = monthNote(mk); return (n ? n.freq : modeFor(mk) === 'summer' ? S.budget.summer.freq : S.payFreq) || 'biweekly'; };
  const checkFor = (mk) => (modeFor(mk) === 'summer' ? budgetFor(mk).pay || 0 : C.round2(budgetFor(mk).income / (PER_MONTH[freqFor(mk)] || 1)));
  function paydaysIn(mk, upTo) {
    const pays = (S.paychecks || []).map((x) => x.date).sort(); if (!pays.length) return null;
    const f = freqFor(mk), end = mk + '-' + pad(dim(mk)), last = upTo && upTo < end ? upTo : end, out = [], anchor = pays[0];
    if (end < anchor) return null;
    const from = mk + '-01' > anchor ? mk + '-01' : anchor;
    if (f === 'weekly' || f === 'biweekly') {
      // Paydays follow your latest paycheck up to this month, so one early or late check (a holiday) does not shift every payday after it.
      const step = f === 'weekly' ? 7 : 14, phase = pays.filter((x) => x <= end).pop() || anchor;
      let d = C.addDays(phase, Math.ceil(C.daysBetween(phase, from) / step) * step);
      for (; d <= last; d = C.addDays(d, step)) out.push(d);
    } else if (f === 'semimonthly') [mk + '-15', end].forEach((d) => { if (d >= from && d <= last) out.push(d); });
    else if (end >= from && end <= last) out.push(end);
    return out;
  }
  // Everything the 1st of the month needs: what came in, what went out, pay missed, and what to pull from savings.
  // Made = paychecks you logged (or the income you typed). Need = bills and fixed costs plus that month's weekly money (the plan).
  // Cost = what the month really cost: bills checked off (autopay ones check themselves off) plus everything you logged.
  // While the month runs, need = spent so far plus what is still planned, and still to come in = need minus made. Once it ends, pull from savings = cost minus made. Nothing here is a guess.
  function closeOut(mk) {
    const t = C.today(), done = mk < C.monthKey(t), fix = (S.incomeFix || {})[mk];
    const got = loggedPay(mk), typed = typeof fix === 'number', made = typed ? fix : got;
    const bills = fixedMonth(mk), weekly = monthPlan(mk), plan = monthBudget(mk);
    // While the month runs, need follows what already happened: what you spent plus what is still planned, so it always agrees with on track to save.
    const out = monthOut(mk), ahead = mk === C.monthKey(t) ? stillAhead(mk) : null, need = ahead === null ? plan : monthNeed(mk);
    const per = checkFor(mk), days = per > 0 && !switchedIn(mk) ? paydaysIn(mk, done ? null : t) : null;
    // While the month runs, a payday only counts as missed once it has passed. Today's paycheck is not missed yet.
    // A total you typed for the month is the pay, so it is what gets compared.
    const past = days && !done ? days.filter((d) => d < t) : days, gap = past ? C.round2(past.length * per - made) : 0;
    const expected = days ? C.round2(days.length * per) : null, missed = expected === null ? null : gap >= per / 2 ? gap : 0;
    const moved = payMoved(mk), yrm = yrMoved(mk), billsPaid = monthBillsPaid(mk);
    // What you moved to savings after the month ended left checking too. If the month then turns out to have cost more, that much comes back.
    const sent = done ? LO().moved[mk] || 0 : 0;
    const planShort = C.round2(Math.max(0, need + moved + yrm - made)), realShort = C.round2(Math.max(0, out + moved + yrm - made));
    const pull = done ? realShort : planShort, pulled = C.round2(((S.pulled || {})[mk] || 0) + ((offOf(mk) || {}).moved || 0) + coverIn(mk));
    return { done, plan, ahead, covered: coverIn(mk), made, typed, noPay: !typed && got === 0, bills, weekly, days: dim(mk), need, pull, pulled, still: C.round2(Math.max(0, done ? out + moved + yrm + sent - made - pulled : pull - pulled)),
      out, billsPaid, logged: C.round2(out - billsPaid), moved, yrm, sent, realShort, planShort, checks: days ? days.length : null, per, expected, missed };
  }
  // Bills not checked off in a month that has ended, and no matching bank charge either. Only from when savings tracking started.
  function billsOpen(mk) {
    if (mk >= C.monthKey(C.today()) || mk < LO().start) return [];
    return S.bills.filter((b) => b.amount > 0 && !(b.added && C.monthKey(b.added) > mk) && !beforeAdded(b, mk) && !autoDone(b, mk) && !chargeFor(b, mk));
  }
  // Bills checked off in a month (autopay bills check themselves off). The rest of what you spent is what you logged.
  const monthBillsPaid = (mk) => spentMonth(mk, (e) => !!e.billId);
  // A typical month: your usual pay minus the whole budget (bills, fixed costs, and the weekly money for that month's weeks).
  function typicalOf(mk) {
    const pay = usualPay(mk), plan = monthBudget(mk);
    return { pay, plan, save: C.round2(pay - plan) };
  }
  // Money set aside for yearly costs that month. You moved it to savings yourself, so it already left checking.
  // A starting amount or a shortfall covered from savings never came from that month's checking, so they do not count.
  const yrMoved = (mk) => C.round2(sum(S.yearly || [], (y) => sum((y.saved || []).filter((x) => !x.note && C.monthKey(x.date) === mk), (x) => x.amount)));
  // Savings you moved to goals on payday that month. That money already left checking.
  const isPayMove = (c) => !c.bonus && (c.fromPay || c.note === 'From paycheck');
  const payMoved = (mk) => C.round2(sum(Object.values(S.goals), (g) => sum((g.contribs || []).filter((c) => isPayMove(c) && C.monthKey(c.date) === mk), (c) => c.amount)));
  // What to move to savings after a month: what was left, minus what you already saved on payday or moved after the month ended.
  // Nothing when that month needs money pulled from savings instead, so the app never says both. It is worked out again every time,
  // so a purchase or paycheck you log late, after you closed the month, still ends up right.
  function leftToMove(mk) {
    if (mk < LO().start || mk >= C.monthKey(C.today())) return 0;
    const co = closeOut(mk); if (co.noPay || co.still >= 1) return 0;
    // Savings you pulled or used to cover a week went into checking, so it is part of what is left there.
    const v = C.round2(co.made - co.out - co.moved - co.yrm - co.sent + co.pulled); return v >= 1 ? v : 0;
  }
  // Finished months since savings tracking started, newest first, so a month you have not closed out keeps showing up. At most a year back.
  function doneMonths() {
    const out = [], lo = LO(); for (let mk = C.shiftMonthKey(C.monthKey(C.today()), -1), i = 0; mk >= lo.start && i < 12; mk = C.shiftMonthKey(mk, -1), i++) out.push(mk);
    return out;
  }
  function coverWord(mk) { const p = closeOut(mk).pulled, c = coverIn(mk); return p ? ` That counts the ${fm(p)} you already took from savings${p === c ? ' to cover a week' : ''}.` : ''; }
  // A month you already moved money for, and then logged something else in.
  const sentWord = (co) => `changed after you moved ${fm(co.sent)} to savings.`;
  const leftWord = (mk) => { const co = closeOut(mk), nm = C.monthName(mk), v = fm(leftToMove(mk)); return co.sent ? `${nm} ${sentWord(co)} It left you ${v} more.` : `${nm} left you ${v}${co.moved ? ' more, on top of what you saved on payday' : ''}.`; };
  function offPlan(mk) {
    const o = offOf(mk); if (!o) return null;
    const bills = fixedMonth(mk), usual = usualPay(mk), expect = o.income, plan = monthBudget(mk);
    const done = mk < C.monthKey(C.today()), inc = monthIncome(mk), out = monthOut(mk);
    return { usual, expect, bills, weekly: monthPlan(mk), plan, missPlan: C.round2(Math.max(0, usual - expect)), fromSavPlan: C.round2(Math.max(0, plan - expect)),
      inc, out, missed: C.round2(Math.max(0, usual - inc)), short: C.round2(Math.max(0, out - inc)), done, moved: o.moved || 0, note: o.note || '' };
  }
  function monthOverNote(mk, done) {
    const o = monthOver(mk); if (!o.over) return '';
    if (o.lv >= 0) return `<p class="small y">${fm(o.over)} over on weekly money this month. It ${done ? 'came' : 'is coming'} out of your savings${done ? '' : ', so you will save that much less'}.</p>`;
    return `<p class="small r">${fm(o.over)} over on weekly money, and you spent ${fm(o.short)} more than your income of ${fm(o.inc)}.${offOf(mk) || S.shortFromSav !== false ? ' Savings covers the gap, so nothing carries into next month.' : S.overCarry && S.overSettle !== false ? ' The part savings could not cover carries into next month.' : ''}</p>`;
  }
  // Mid month, under the plan so far does not mean the month ends under it.
  function weekPaceNote(mk, o) {
    const end = C.round2(o.flex + flexAhead(mk) - o.plan);
    return end >= 1 ? `<p class="small y">Under the plan so far, but if you spend all your weekly money for the rest of the month you end up ${fm(end)} over.</p>` : '<p class="small g">Weekly money is under the plan so far.</p>';
  }
  // Bills and fixed costs still planned this month. A bill that is paid, or left off this month, is done: if it cost less than
  // usual, or some of it came back, the difference is saved, not still to spend.
  function fixedAhead(mk) {
    const b = budgetFor(mk), ms = monthSpend(mk);
    return C.round2(sum(S.cats.filter((c) => c.kind === 'fixed'), (c) => Math.max(0, (b.amounts[c.id] || 0) - billsDone(c.id, mk, ms[c.id] || 0))));
  }
  // How much of a type's budget is used up: every finished bill at its full amount, plus anything else you spent on that type.
  function billsDone(cat, mk, net) {
    const bills = S.bills.filter((x) => x.cat === cat); if (!bills.length) return net;
    const paid = (b) => sum(S.expenses.filter((e) => e.billId === b.id && billMk(e) === mk), (e) => e.amount), here = (b) => spentMonth(mk, (e) => e.billId === b.id && e.cat === cat && billMk(e) === mk);
    let done = 0, other = spentMonth(mk, (e) => e.cat === cat && e.amount > 0);
    bills.forEach((x) => {
      if (billOff(x, mk)) { done += x.amount; return; }
      if (!billPaid(x, mk)) return;
      // Checked off, or logged by hand, which is how a haircut gets paid.
      done += x.amount; other -= Math.min(x.amount, paid(x) ? here(x) : other);
    });
    return C.round2(done + Math.max(0, other));
  }
  // Weekly money still to spend this month: what is left this week (only the days inside this month) plus every later week.
  // A later week that has to pay back overspending has that much less to spend.
  function flexAhead(mk) {
    const t = C.today(); if (mk !== C.monthKey(t)) return 0;
    const end = monthEnd(mk), ws = C.weekStart(t), we = C.addDays(ws, 6), lastDay = we < end ? we : end;
    let v = Math.max(0, weekLeft(ws)) * (C.daysBetween(t, lastDay) + 1) / (C.daysBetween(t, we) + 1);
    planFrom = ws;
    try { for (let w = C.addDays(ws, 7); w <= end; w = C.addDays(w, 7)) v += Math.max(0, weekLimit(w)) * Math.min(7, C.daysBetween(w, end) + 1) / 7; } finally { planFrom = null; }
    return C.round2(v);
  }
  // What this month still has planned, and what it needs in all. On track to save and Still has to come in both use these.
  const stillAhead = (mk) => C.round2(fixedAhead(mk) + flexAhead(mk));
  const monthNeed = (mk) => C.round2(monthOut(mk) + stillAhead(mk));
  // This month, assuming every bill gets paid and all the weekly money gets spent.
  const projectedLeftover = (mk) => C.round2(monthIncome(mk) - monthNeed(mk));
  function savedThisYear() {
    // The year of the last finished month, so in January you still see how December and the whole year before ended.
    const lo = LO(), cur = C.monthKey(C.today()), yr = C.shiftMonthKey(cur, -1).slice(0, 4), months = [];
    for (let mk = lo.start > yr + '-01' ? lo.start : yr + '-01'; mk < cur && mk.slice(0, 4) === yr; mk = C.shiftMonthKey(mk, 1)) months.push({ mk, v: leftoverOf(mk) });
    const before = lo.start.slice(0, 4) === yr ? lo.before || 0 : 0;
    // One time purchases paid from savings take money back out of what you saved.
    const from = (lo.start > yr + '-01' ? lo.start : yr + '-01') + '-01';
    const spent = C.round2(sum(S.expenses.filter((e) => (e.paidFromSavings || e.fromTrip || e.fromYearly) && !e.household && e.date >= from && e.date.slice(0, 4) === yr), (e) => e.amount));
    return { total: C.round2(before + sum(months, (m) => m.v) - spent), months, before, spent, yr };
  }
  function savingsCard() {
    const lo = LO(), cur = C.monthKey(C.today()), y = savedThisYear(), proj = projectedLeftover(cur);
    let inner = `<p class="big ${y.total < 0 ? 'r' : 'g'}">${fm(y.total)}${y.total < 0 ? ' short' : ''}</p><p class="muted">Saved in ${y.yr} from money left over each month.</p>`;
    inner += `<div class="row item"><span>${C.monthName(cur)}, on track to save</span><b class="${proj < 0 ? 'r' : 'g'}">${proj < 0 ? fm(proj) + ' short' : fm(proj)}</b></div>`;
    inner += monthOverNote(cur, false);
    inner += `<p class="muted small">If you pay every bill and spend all your weekly money. Every dollar of the ${fm(budgetOf().foodWeek)} a week you skip adds to it.${cur < lo.start ? ' Tracking starts ' + C.monthName(lo.start) + '.' : ''}</p>`;
    if (y.months.length || y.before || y.spent) inner += '<p class="label mt">This year</p>' + (y.before ? `<div class="row item"><span>Before tracking</span><b>${fm(y.before)}</b></div>` : '') + (y.spent ? `<div class="row item"><span>Spent from savings</span><b class="${y.spent > 0 ? 'r' : 'g'}">${y.spent > 0 ? 'minus ' : 'plus '}${fm(y.spent)}</b></div>` : '') +
      y.months.slice().reverse().map((m) => `<div class="row item"><span>${C.monthName(m.mk)}${lo.moved[m.mk] !== undefined ? '<span class="pill g">Moved</span>' : ''}${incomeNote(m.mk) && !/set this/.test(incomeNote(m.mk)) ? '<span class="pill y">Estimate</span>' : ''}</span><b class="${m.v < 0 ? 'r' : 'g'}">${m.v < 0 ? fm(m.v) + ' short' : fm(m.v)}</b></div>`).join('');
    doneMonths().forEach((last) => { const lv = leftToMove(last); if (lv) inner += `<div class="card inset"><p class="med">${leftWord(last).slice(0, -1)}</p><p class="muted small">Move it from checking to savings, then tap below.${coverWord(last)}</p><button class="mt8 btn primary" data-act="moveLeftover" data-mk="${last}">I moved it to savings</button></div>`; });
    inner += `<p class="muted small mt8">Bonus this month: ${fm(bonusInMonth(cur))}. Bonus money goes straight to a goal.</p><button class="mt8 btn" data-act="logBonus">Log bonus</button>`;
    return card('Savings', inner);
  }
  // Where this week's spending money went, by type.
  function weekBreakdown(ws) {
    const we = C.addDays(ws, 6), by = {};
    S.expenses.forEach((e) => { if (counted(e) && isFlex(e.cat) && e.date >= ws && e.date <= we) by[e.cat] = (by[e.cat] || 0) + e.amount; });
    const keys = Object.keys(by).filter((k) => by[k] > 0.004).sort((a, c) => by[c] - by[a]); if (!keys.length) return '';
    const tot = sum(keys, (k) => by[k]);
    return '<p class="label mt">Where it went</p>' + keys.map((k) => `<div class="rline"><div class="row"><span>${esc(catName(k))}</span><b>${fm(by[k])} <span class="muted small">${Math.round(by[k] / tot * 100)}%</span></b></div>${bar(by[k] / tot, 'b')}</div>`).join('');
  }
  // ---------- gas: every fill up, newest first ----------
  function agoText(d) { const n = C.daysBetween(d, C.today()); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago'; }
  const gasDate = (d) => C.shortDate(d) + (d.slice(0, 4) !== C.today().slice(0, 4) ? ', ' + d.slice(0, 4) : '');
  // Newest first. Two on the same day go by when you added them.
  const newestFirst = (a, c) => (a.date < c.date ? 1 : a.date > c.date ? -1 : (c.addedAt || '') < (a.addedAt || '') ? -1 : 1);
  function gasFills() {
    return S.expenses.filter((e) => e.cat === 'gas' && e.amount > 0 && counted(e)).sort(newestFirst);
  }
  // When you put the entry in, which can differ from the day you got gas.
  function addedText(e) {
    if (!e.addedAt) return 'Added before the app kept track of when entries were added.';
    const d = new Date(e.addedAt); if (isNaN(d)) return '';
    const ymd = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    return 'Added ' + (ymd === C.today() ? 'today' : gasDate(ymd)) + ' at ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + '.';
  }
  // Every gas purchase, including ones that do not count toward your own totals.
  const gasAll = () => S.expenses.filter((e) => e.cat === 'gas' && e.amount > 0).sort(newestFirst);
  const gasWhy = (e) => (e.forOther ? 'Bought for ' + esc(e.forOther) : e.household ? 'Household' : e.paidFromSavings ? 'Paid from savings' : e.fromTrip ? 'Trip spending' : e.fromFund ? 'Insurance fund' : e.fromYearly ? 'Yearly cost' : '');
  function GasView() {
    const f = gasFills(), all = gasAll(), t = C.today(), mk = C.monthKey(t);
    let h = back() + '<h1 class="title">Gas fill ups</h1><div class="sub">Every time you got gas, newest first</div>';
    if (!f.length && !all.length) return h + card('No fill ups yet', '<p class="muted">Log a purchase under Gas and it shows up here with the date you got it and when you added it.</p><button class="btn primary" data-act="logGas">Log a fill up</button>');
    const gaps = []; for (let i = 0; i < f.length - 1; i++) gaps.push(C.daysBetween(f[i + 1].date, f[i].date));
    const row = (a, b) => `<div class="row item"><span>${a}</span><b>${b}</b></div>`, mon = f.filter((e) => C.monthKey(e.date) === mk);
    if (f.length) h += card('Last fill up', `<p class="big">${C.longDate(f[0].date)}</p><p class="muted">${agoText(f[0].date)}, ${fm(f[0].amount)}</p><p class="muted small">${esc(addedText(f[0]))}</p><div class="mt btns"><button class="btn primary" data-act="logGas">Log a fill up</button><button class="btn" data-act="editExp" data-id="${f[0].id}">Change the date</button></div>`);
    if (f.length) h += card('Numbers', row('Fill ups logged', f.length) + row('This month', mon.length + ' for ' + fm(sum(mon, (e) => e.amount))) + row('Average cost', fm(sum(f, (e) => e.amount) / f.length)) + (gaps.length ? row('Average time between', (Math.round(sum(gaps) / gaps.length * 10) / 10) + ' days') : ''));
    const idx = {}; f.forEach((e, i) => { idx[e.id] = i; });
    h += card('Every fill up, ' + all.length + ' in all', all.map((e) => { const i = idx[e.id], why = gasWhy(e);
      return `<div class="ptr item" data-act="editExp" data-id="${e.id}"><div class="row"><span class="t">${C.parse(e.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}${e.date.slice(0, 4) !== t.slice(0, 4) ? ', ' + e.date.slice(0, 4) : ''}${why ? '<span class="pill y">' + why + '</span>' : ''}</span><b>${fm(e.amount)}</b></div><div class="muted small">${i === undefined ? 'Not counted in the numbers above' : i < gaps.length ? (gaps[i] === 0 ? 'Same day as the one before' : plural(gaps[i], 'day') + ' after the one before') : 'The first one logged'}${e.note ? ', ' + esc(e.note) : ''}</div><div class="muted small">${esc(addedText(e))}</div></div>`; }).join('') + '<p class="muted small mt8">Tap one to fix it or change the date.</p>');
    return h;
  }
  function gasCard() {
    const gas = S.cats.find((c) => c.id === 'gas'); if (!gas) return '';
    const t = C.today(), mk = C.monthKey(t), lim = budgetOf().amounts.gas || 0;
    let fills = S.expenses.filter((e) => counted(e) && e.cat === 'gas' && C.monthKey(e.date) === mk).sort(newestFirst);
    if (!lim && !fills.length && !gasFills().length) return '';
    const sp = C.round2(sum(fills, (e) => e.amount)); fills = fills.filter((e) => e.amount > 0); const day = +t.slice(8), days = dim(mk), pace = C.round2(sp / day * days);
    const pct = lim ? sp / lim : 0, cls = C.status(pct);
    let inner = `<p class="big ${sp > lim && lim ? 'r' : ''}">${fm(sp)} <span class="muted med">of ${fm(lim)}</span></p>${lim ? bar(pct, cls) : ''}`;
    if (fills.length) {
      inner += `<p class="muted">${fills.length} fill up${fills.length === 1 ? '' : 's'}, about ${fm(sp / fills.length)} each. Last one ${C.shortDate(fills[0].date)}, ${agoText(fills[0].date)}.</p><button class="btn small" data-act="editExp" data-id="${fills[0].id}">Wrong day? Change it</button>`;
      if (lim) inner += sp > lim ? `<p class="r">${fm(sp - lim)} over your gas budget.</p>` : day >= 7 ? `<p class="${pace > lim ? 'y' : 'g'}">On pace for ${fm(pace)} this month${pace > lim ? ', ' + fm(pace - lim) + ' over' : ', so about ' + fm(lim - pace) + ' goes to savings'}.</p>` : `<p class="muted">${fm(lim - sp)} left for gas this month.</p>`;
    } else { const lf = gasFills()[0]; inner += '<p class="muted">No fill ups logged this month.' + (lf ? ` Last one was ${gasDate(lf.date)}, ${agoText(lf.date)}.` : '') + '</p>' + (lf ? `<button class="btn small" data-act="editExp" data-id="${lf.id}">Wrong day? Change it</button>` : ''); }
    const prev = [1, 2, 3].map((n) => { const k = C.shiftMonthKey(mk, -n); return { k, v: monthSpend(k).gas || 0 }; }).filter((x) => x.v > 0);
    const first = S.expenses.map((e) => e.date).filter(Boolean).sort()[0] || '';
    const part = (k) => C.monthKey(first) === k && first > k + '-01';
    if (prev.length) inner += '<p class="label mt">Past months</p>' + prev.map((x) => { const lim = budgetFor(x.k).amounts.gas || 0; return `<div class="row item"><span>${C.monthName(x.k)}</span><b class="${lim && x.v > lim ? 'r' : ''}">${fm(x.v)}${part(x.k) ? ` <span class="small muted">from ${C.shortDate(first)}</span>` : lim ? ` <span class="small ${x.v > lim ? 'r' : 'g'}">${x.v > lim ? fm(x.v - lim) + ' over' : fm(lim - x.v) + ' saved'}</span>` : ''}</b></div>`; }).join('');
    if (lim) inner += '<p class="muted small mt8">Gas money you do not use goes to your savings at the end of the month.</p>';
    return card('Gas this month', inner + '<div class="mt btns"><button class="btn primary" data-act="logGas">Log a fill up</button><button class="btn" data-act="openMore" data-v="gas">Every fill up</button></div>');
  }
  // Past full weeks of spending money, newest first.
  function pastWeeks(n) {
    const out = [], cur = C.weekStart(C.today());
    const flexDates = S.expenses.filter((e) => counted(e) && isFlex(e.cat)).map((e) => e.date).sort();
    if (!flexDates.length) return out;
    const first = C.weekStart(flexDates[0]);
    for (let i = 1; i <= n; i++) {
      const ws = C.addDays(cur, -7 * i);
      if (ws < first) break;
      out.push({ ws, sp: weekSpend(ws), lim: weekLimit(ws), base: fwAt(ws), cov: coverOf(ws), free: noLimit(ws) });
    }
    return out;
  }
  // A past week over its limit. Weeks with no limit are never over or under.
  const wkOver = (w) => !w.free && w.sp > w.lim;
  const underLine = (pw) => { const l = pw.filter((w) => !w.free); return l.length ? `${l.filter((w) => w.sp <= w.lim).length} of ${l.length} week${l.length === 1 ? '' : 's'} under the limit` : ''; };
  // Over or under for a past week. Under only counts that week's own money, so rollover is never counted as under twice.
  function weekWord(w) {
    if (w.free) return '';
    if (w.sp > w.lim) return fm(w.sp - w.lim) + ' over';
    const own = C.round2(Math.min(w.lim, w.base + w.cov) - w.sp);
    return own >= 0 ? fm(own) + ' under' : 'used ' + fm(-own) + ' rolled over';
  }
  function weekSpend(ws, cat) {
    return spentIn(ws, C.addDays(ws, 6), cat || flexBuy);
  }
  function daysToSunday() { const d = new Date().getDay(); return (7 - d) % 7 || 7; }
  // Car insurance autopay that fills the fund before the due date: when it gets full, or what is still missing.
  function insAuto(ins, tot) {
    const b = S.bills.find((x) => x.cat === 'insurance' && x.auto && x.amount > 0); if (!b || !ins.due) return null;
    let v = tot, full = null; const t = C.today();
    for (let mk = C.monthKey(t), i = 0; i < 36; mk = C.shiftMonthKey(mk, 1), i++) {
      const d = b.day ? dueDate(mk, b.day) : mk + '-01'; if (d > ins.due) break;
      if (d < t || autoDone(b, mk)) continue;
      v = C.round2(v + b.amount); if (!full && v >= ins.target) full = d;
    }
    return { amt: b.amount, full, short: C.round2(Math.max(0, ins.target - v)) };
  }
  // Money you pulled from savings to cover short months. It left savings, so General savings goes down by it.
  const coverTot = () => C.round2(sum(S.covers || [], (c) => c.amount));
  // Covers count in the month you moved the money.
  const coverIn = (mk) => C.round2(sum((S.covers || []).filter((c) => C.monthKey(c.date || c.ws) === mk), (c) => c.amount));
  const pulledTot = () => C.round2(sum(Object.values(S.pulled || {})) + sum(Object.values(S.timeOff || {}), (o) => (o && o.moved) || 0));
  function goalTotal(k) {
    const g = S.goals[k];
    let t;
    if (k === 'ins') {
      const st = g.start || '0000-00-00';
      t = sum(g.contribs.filter((c) => c.date >= st), (c) => c.amount) +
        sum(S.expenses.filter((e) => e.cat === 'insurance' && counted(e) && e.date >= st), (e) => e.amount) -
        sum(S.expenses.filter((e) => e.fromFund && e.date >= st), (e) => e.amount);
    } else t = sum(g.contribs, (c) => c.amount);
    if (k === 'mom') t += sum(S.expenses.filter((e) => e.cat === 'mompay' && counted(e)), (e) => e.amount);
    if (k === 'gen') t -= sum(S.expenses.filter((e) => e.paidFromSavings), (e) => e.amount) + pulledTot() + coverTot();
    if (k === 'trip') t -= sum(S.expenses.filter((e) => e.fromTrip), (e) => e.amount);
    return C.round2(t);
  }
  function savedInMonth(mk) {
    return sum(['mom', 'trip', 'gen'], (k) => sum(S.goals[k].contribs.filter((c) => C.monthKey(c.date) === mk && !c.bonus), (c) => c.amount));
  }
  function bonusInMonth(mk) {
    return sum(Object.keys(S.goals), (k) => sum(S.goals[k].contribs.filter((c) => C.monthKey(c.date) === mk && c.bonus), (c) => c.amount));
  }
  const remaining = (i) => C.round2(i.amount - sum(i.payments, (p) => p.amount));
  // A bill is paid when it was checked off, or when it is the only bill of its type and you logged that type yourself that month
  // (a haircut that cost a bit more than usual still checks off the Haircut bill).
  const soleBill = (b) => b.cat !== 'subs' && !isFlex(b.cat) && S.bills.filter((x) => x.cat === b.cat).length === 1;
  // The month a payment is for: the one autopay checked it off for, even if you moved its date a day into another month.
  const billMk = (e) => e.autoMk || C.monthKey(e.date);
  // Something small of the same type, like a phone case or a haircut tip, is not the bill, so it takes at least a third of it.
  // Months from before that rule keep what they had.
  const handPays = (b, e, mk) => !e.billId && C.monthKey(e.date) === mk && e.amount > 0 && e.cat === b.cat && counted(e) && soleBill(b) && (e.amount >= b.amount / 3 || mk < (S.handSince || ''));
  const billPaid = (b, mk) => S.expenses.some((e) => (e.billId ? e.billId === b.id && billMk(e) === mk : handPays(b, e, mk)));
  // An autopay bill you left off for a month is not waiting to be paid, so nothing calls it late or due.
  const billOff = (b, mk) => !!(S.autoSkip || {})[autoKey(b.id, mk)] && !billPaid(b, mk);
  const STOP = ['and', 'the', 'for', 'bill', 'fund', 'payment'];
  const billWords = (b) => String(b.name || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.includes(w));
  // The recurring bill a bank charge belongs to: same amount, same month, not checked off yet, and the name matches (or it is the only bill of that type).
  function billFor(e) {
    if (!(e.amount > 0)) return null;
    const mk = C.monthKey(e.date), note = String(e.note || '').toLowerCase(), c = C.cents(e.amount);
    const open = S.bills.filter((b) => C.cents(b.amount) === c && !billPaid(b, mk));
    const byName = open.filter((b) => billWords(b).some((w) => note.includes(w)));
    if (byName.length) return byName[0];
    const byCat = open.filter((b) => b.cat === e.cat && !isFlex(b.cat));
    return byCat.length === 1 ? byCat[0] : null;
  }
  // A charge already logged or imported that is really this bill, so checking the bill off does not count it twice.
  function chargeFor(b, mk) {
    const c = C.cents(b.amount), words = billWords(b);
    const list = S.expenses.filter((e) => !e.billId && e.amount > 0 && counted(e) && C.monthKey(e.date) === mk && C.cents(e.amount) === c);
    return list.find((e) => words.some((w) => String(e.note || '').toLowerCase().includes(w))) || list.find((e) => e.cat === b.cat) || null;
  }
  // ---------- autopay ----------
  // An autopay bill comes out of your bank on its own. The app checks it off by itself every month, on its due day
  // (or the 1st when it has none), so it counts as spent without you logging it. It is a normal checked off bill after that.
  // It is only ever counted once: a bank charge already logged is matched instead, and unchecking it or deleting it
  // that month is remembered, so it never comes back by itself.
  const autoKey = (id, mk) => id + '|' + mk;
  const autoDone = (b, mk) => billPaid(b, mk) || S.expenses.some((e) => e.billId === b.id && e.autoMk === mk) || !!(S.autoSkip || {})[autoKey(b.id, mk)];
  function setAuto(b, on) {
    if (on && !b.auto) { b.auto = true; b.autoSince = C.monthKey(C.today()); }
    else if (!on) { b.auto = false; delete b.autoSince; }
  }
  function autoPayRun() {
    const t = C.today(), cur = C.monthKey(t); let n = 0;
    (S.bills || []).forEach((b) => {
      if (!b.auto || !/^\d{4}-\d{2}$/.test(b.autoSince || '') || !(b.amount > 0)) return;
      for (let mk = b.autoSince, i = 0; mk <= cur && i < 120; mk = C.shiftMonthKey(mk, 1), i++) {
        if (b.added && C.monthKey(b.added) > mk) continue;
        let date = b.day ? dueDate(mk, b.day) : mk + '-01';
        // In the month you add it, an autopay bill whose day already passed is checked off on the day you added it.
        if (b.added && C.monthKey(b.added) === mk && b.added > date) date = b.added;
        if (date > t || autoDone(b, mk)) continue;
        const m = chargeFor(b, mk);
        if (m) { m.billId = b.id; m.autoMk = mk; if (m.cat !== b.cat) { m.billCatWas = m.cat; m.cat = b.cat; } m.takeout = false; }
        else {
          const e = { id: uid(), amount: C.round2(b.amount), cat: b.cat, note: b.name, account: billAcct(b, chkId()), date, paidFromSavings: false, forOther: '', takeout: false, billId: b.id, source: 'bill', autoPay: true, autoMk: mk };
          S.expenses.push(e); applyBal(e);
        }
        n++;
      }
    });
    return n;
  }
  // Remember that you took an autopay bill back out for a month, so it is not checked off again.
  function autoForget(e) {
    const b = e.billId && S.bills.find((x) => x.id === e.billId); if (!b || !b.auto) return;
    S.autoSkip = S.autoSkip || {}; S.autoSkip[autoKey(b.id, e.autoMk || C.monthKey(e.date))] = true;
  }
  const dim = (mk) => { const p = mk.split('-').map(Number); return new Date(p[0], p[1], 0).getDate(); };
  const dueDate = (mk, day) => mk + '-' + pad(Math.min(day, dim(mk)));
  // A bill is only late if it came due after you added it, so a bill you add today is never already past due.
  const beforeAdded = (b, mk) => !!(b.added && b.day && dueDate(mk, b.day) < b.added);
  const billLate = (b, mk, t) => !!(b.day && dueDate(mk, b.day) < t && !beforeAdded(b, mk) && !billPaid(b, mk) && !billOff(b, mk));
  function nextBill() {
    const t = C.today(), mk = C.monthKey(t); let best = null;
    S.bills.forEach((b) => {
      if (!b.day) return;
      const paid = billPaid(b, mk) || billOff(b, mk) || beforeAdded(b, mk);
      const date = paid ? dueDate(C.shiftMonthKey(mk, 1), b.day) : dueDate(mk, b.day);
      if (!best || date < best.date) best = { b, date, overdue: !paid && date < t };
    });
    return best;
  }
  function takeoutStreak() {
    const t = C.today();
    const list = S.expenses.filter((e) => !e.household && e.amount > 0 && (e.takeout || e.cat === 'food')).map((e) => e.date).sort();
    if (list.length) return { days: Math.max(0, C.daysBetween(list[list.length - 1], t)), has: true };
    const all = S.expenses.map((e) => e.date).sort();
    return { days: all.length ? C.daysBetween(all[0], t) : 0, has: false };
  }
  const cardsOwed = () => sum(S.accounts.filter((a) => a.type === 'card'), (a) => a.balance);
  const checking = () => sum(S.accounts.filter((a) => a.type === 'checking'), (a) => a.balance);
  const payType = () => (S.paySource === 'savings' ? 'savings' : 'checking');
  const payPool = () => sum(S.accounts.filter((a) => a.type === payType()), (a) => a.balance);
  const payName = () => (payType() === 'savings' ? 'Savings' : 'Checking');

  // With Card balances off the balances are hidden, so nothing changes them.
  const balOn = () => !!(S.autoBal && extraOn('cards'));
  // Balances follow purchases logged on or after the day automatic balances started.
  function applyBal(e) {
    if (!balOn() || e.bal || e.noBal || !S.balSince || e.date < S.balSince) return;
    const a = S.accounts.find((x) => x.id === e.account); if (!a) return;
    const d = a.type === 'card' ? e.amount : -e.amount;
    a.balance = C.round2((a.balance || 0) + d); e.bal = { id: a.id, d };
  }
  function revertBal(e) {
    if (!e.bal) return;
    const a = S.accounts.find((x) => x.id === e.bal.id); if (a) a.balance = C.round2((a.balance || 0) - e.bal.d);
    delete e.bal;
  }
  const PER_MONTH = { weekly: 52 / 12, biweekly: 26 / 12, semimonthly: 2, monthly: 1 };
  const DAYS_PER = { weekly: 7, biweekly: 14, semimonthly: 15, monthly: 30 };
  const FREQS = [['weekly', 'Every week'], ['biweekly', 'Every two weeks'], ['semimonthly', 'Twice a month'], ['monthly', 'Once a month']];
  const payFreq = () => freqFor(C.monthKey(C.today()));
  const perCheck = () => checkFor(C.monthKey(C.today()));
  // Weekly spending money limit. Unspent money carries forward when rollover is on (up to one week's worth),
  // and overspending carries forward as a smaller limit next week when overspend carry is on.
  // What a new month cleared from last month's carry, for the first week of a month. Read right after weekLimit.
  let lastDrop = null, lastRollCut = 0;
  // Set only while working out the weeks ahead: from this week on, each week counts as fully spent, so nothing unspent rolls over.
  let planFrom = null;
  // Weekly spending money spent between two days.
  const flexBetween = (a, z) => spentIn(a, z, flexBuy);
  const monthEndOf = (ws) => monthEnd(C.monthKey(ws));
  // A week that runs into a new month: once the new month starts, rollover the old month's days did not use stays there,
  // where it already counts as saved. Only what was spent on those days keeps it. Returns how much of the rollover stops.
  function rollCut(ws, carry, base) {
    const mEnd = monthEndOf(ws); if (!(carry > 0) || C.addDays(ws, 6) <= mEnd || C.today() <= mEnd) return 0;
    const dOld = C.daysBetween(ws, mEnd) + 1;
    return C.round2(carry - Math.min(carry, Math.max(0, flexBetween(ws, mEnd) - base * dOld / 7)));
  }
  // The part of a week's overspending that came from its days in the new month: what those days spent past their own share
  // of the weekly money. Starts with the week in crossSince, so limits you already lived with do not change.
  const crossOn = (ws) => !!S.crossSince && ws >= S.crossSince;
  function crossShare(ws, over, base) {
    const mEnd = monthEndOf(ws), we = C.addDays(ws, 6); if (!crossOn(ws) || we <= mEnd) return 0;
    return C.round2(Math.min(over, Math.max(0, flexBetween(C.addDays(mEnd, 1), we) - base * C.daysBetween(mEnd, we) / 7)));
  }
  function weekLimit(ws) {
    lastDrop = null; lastRollCut = 0;
    const base = fwAt(ws);
    const rs = S.rollover && S.rollSince ? C.weekStart(S.rollSince) : null;
    const os = S.overCarry && S.overSince ? C.weekStart(S.overSince) : null;
    const cov = coverOf(ws);
    if (!base || (!rs && !os) || noLimit(ws)) return C.round2(base + cov);
    let w = rs && os ? (rs < os ? rs : os) : rs || os; const early = C.addDays(ws, -84); if (w < early) w = early;
    let carry = 0, prevMk = null, cross = 0;
    // Overspending can be spread over the next 1 to 4 weeks. Each week it takes back an equal share of what is still owed,
    // never more than half of that week's spending money. Going over again spreads the new total again. What cannot be paid
    // back that way inside the weeks chosen is dropped here, because savings covers it.
    const NN = (x) => (S.overCarry ? Math.max(1, Math.min(4, Math.round(spreadAt(x)))) : 1); let N = NN(w), k = N;
    const payback = (c, bw) => { const cap = C.round2(bw / 2); if (-c > cap * k) c = C.round2(-cap * k); return { c, i: C.round2(c / k) }; };
    // New month: overspending still owed gets paid from last month's leftover savings. Only what savings could not cover keeps carrying.
    // Unspent money never rolls into a new month: what is left at month end already counts as saved.
    const settle = (mk) => {
      if (prevMk && mk !== prevMk) {
        // Overspending from days already in the new month belongs to the new month, so it always carries.
        const own = Math.min(cross, Math.max(0, -carry)), before = C.round2(carry + own); carry = before;
        if (carry > 0) carry = 0;
        else if (carry < 0 && S.overSettle !== false) { const lv = leftoverOf(prevMk); carry = lv >= 0 || offOf(prevMk) || S.shortFromSav !== false ? 0 : Math.max(carry, lv); }
        lastDrop = before !== carry ? { before, after: carry } : null;
        carry = C.round2(carry - own);
      }
      prevMk = mk;
    };
    for (; w < ws; w = C.addDays(w, 7)) {
      settle(C.monthKey(w));
      N = NN(w); if (k > N) k = N;
      const bw = fwAt(w); cross = 0; if (!bw || noLimit(w)) { carry = 0; k = N; continue; }
      let inst = carry;
      if (N > 1 && carry < 0) { const r = payback(carry, bw); carry = r.c; inst = r.i; }
      const rem = C.round2(carry - inst), real = C.round2(bw + (crossOn(w) ? inst - rollCut(w, inst, bw) : inst) + coverOf(w) - weekSpend(w)), left = planFrom && w >= planFrom ? Math.min(0, real) : real, nc = C.round2(rem + left);
      if (nc >= 0) { carry = rs && w >= rs ? Math.min(bw, nc) : 0; k = N; }
      else if (left < 0) { carry = os && w >= os ? nc : 0; k = N; cross = crossShare(w, -left, bw); }
      else { carry = nc; k = Math.max(1, k - 1); }
    }
    lastDrop = null;
    settle(C.monthKey(ws));
    N = NN(ws); if (k > N) k = N;
    let inst = carry;
    if (N > 1 && carry < 0) inst = payback(carry, base).i;
    lastRollCut = rollCut(ws, inst, base); inst = C.round2(inst - lastRollCut);
    return C.round2(base + inst + cov);
  }
  // Money moved from savings to cover a big overspend in a given week.
  const coverOf = (ws) => C.round2(sum((S.covers || []).filter((c) => c.ws === ws), (c) => c.amount));
  // With Card balances on, a cover moves money from savings to checking, the same as a pull. Undo only puts back what it moved.
  function coverBal(c, dir) {
    if (dir > 0 ? !balOn() : !c.bal) return;
    const chk = S.accounts.find((a) => a.type === 'checking'), sav = S.accounts.find((a) => a.type === 'savings'); if (!chk || !sav) return;
    chk.balance = C.round2((chk.balance || 0) + dir * c.amount); sav.balance = C.round2((sav.balance || 0) - dir * c.amount);
    if (dir > 0) c.bal = true; else delete c.bal;
  }
  // How much it takes to get a week back on track: undo the cut from earlier weeks and clear any overage.
  function coverNeed(ws) {
    const base = fwAt(ws), fw = weekLimit(ws), sp = weekSpend(ws);
    return C.round2(Math.max(0, base - fw, sp - fw));
  }
  const SUB_DAYS = 90;
  const subsDue = () => S.bills.filter((b) => b.cat === 'subs' && (!b.reviewed || C.daysBetween(b.reviewed, C.today()) >= SUB_DAYS));
  function lastPaid(b) { const l = S.expenses.filter((e) => e.billId === b.id).map((e) => e.date).sort(); return l[l.length - 1] || null; }
  function setupGaps() {
    const g = [], nd = S.bills.filter((b) => !b.day && !b.auto).length;
    if (!incomeOf(S.mode)) g.push(['Add your income', 'budgetEdit']);
    if (nd) g.push([nd + ' bill' + (nd === 1 ? ' has' : 's have') + ' no due day', 'bills']);
    if (!budgetOf().foodWeek) g.push(['Set your weekly spending money', 'budgetEdit']);
    if (extraOn('cards') && !S.accounts.some((a) => a.balance)) g.push(['Enter your account balances', 'cards']);
    return g;
  }

  // ---------- small UI parts ----------
  const bar = (pct, cls) => `<div class="bar"><div class="fill ${cls}" data-w="${Math.max(0, Math.min(100, pct * 100)).toFixed(1)}"></div></div>`;
  function ring(pct, cls, big, small) {
    const r = 90, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
    return `<div class="ringwrap"><svg class="ringsvg" viewBox="0 0 210 210"><circle class="rtrack" cx="105" cy="105" r="${r}"/><circle class="rfill ${cls}" cx="105" cy="105" r="${r}" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 105 105)"/></svg><div class="ringtext"><div class="big">${big}</div><div class="muted small">${small}</div></div></div>`;
  }
  const card = (label, inner, cls) => `<div class="card ${cls || ''}">${label ? `<p class="label">${label}</p>` : ''}${inner}</div>`;
  const monthNav = (mk, act) => `<div class="mb14 row"><button class="btn small" data-act="${act}" data-d="-1">Previous</button><div class="m0 med tc f1 navt">${C.monthName(mk)}</div><button class="btn small" data-act="${act}" data-d="1">Next</button></div>`;
  const back = () => '<button class="back" data-act="moreBack">Back</button>';

  // ---------- render ----------
  const UPDBAR = '<div class="card"><p class="label">New version ready</p><p>A new version of the app is ready. Do you want to update now? Your data is not touched.</p><div class="btns"><button class="btn" data-act="updateLater">Not now</button><button class="btn primary" data-act="applyUpdate">Update</button></div></div>';
  function render() {
    if (!S) return;
    if (syncSubs()) save();
    if (autoPayRun()) save();
    if (keepMonth()) save();
    const y = window.scrollY;
    let body;
    switch (ui.tab) {
      case 'home': body = Home(); break;
      case 'budget': body = BudgetTab(); break;
      case 'ious': body = extraOn('ious') ? IOUs() : Home(); break;
      case 'goals': body = Goals(); break;
      default: body = More();
    }
    if (updateReady && !ui.updLater) body = UPDBAR + body;
    const tabs = [['home', 'Home', ICON.home], ['budget', 'Budget', ICON.chart], ['add'], ['ious', 'IOUs', ICON.people], ['goals', 'Goals', ICON.target], ['more', 'More', ICON.more]].filter((x) => x[0] !== 'ious' || extraOn('ious'));
    $('#app').innerHTML = `<div class="screen">${body}</div>` +
      `<nav class="tabbar">${tabs.map((t) => t[0] === 'add' ? '<button class="addtab" data-act="add" aria-label="Add expense"><span class="plus">+</span><span>Add</span></button>' : `<button class="${ui.tab === t[0] ? 'on' : ''}" data-act="tab" data-t="${t[0]}">${t[0] === 'more' && logUnread() ? '<i class="ndot"></i>' : ''}${t[2]}<span>${t[1]}</span></button>`).join('')}</nav>`;
    applyWidths();
    window.scrollTo(0, y);
  }
  function applyWidths() { document.querySelectorAll('[data-w]').forEach((el) => { el.style.width = el.dataset.w + '%'; }); }

  // ---------- HOME ----------
  // ---------- reminders for things only you can fill in ----------
  function todoItems() {
    const t = C.today(), mk = C.monthKey(t), day = +t.slice(8), last = C.shiftMonthKey(mk, -1), lo = LO(), out = [];
    const add = (k, text, act, btn, data, cls, skip, skipAct, skipData) => { if (!S.dismissed['todo' + k + t] && !S.dismissed['todo' + k]) out.push({ k, text, act, btn, data: data || {}, cls, skip, skipAct, skipData }); };
    // Quick questions, so nobody has to find the right setting. One tap each, asked once.
    S.bills.filter((b) => b.amount > 0 && !b.auto && !b.asked).slice(0, 3).forEach((b) =>
      add('ask' + b.id, `Quick question: does <b>${esc(b.name)}</b> (${fm(b.amount)}) come out by itself every month? If yes, the app checks it off for you, so you never log it.`, 'billAsk', 'Yes, autopay', { id: b.id, v: 'yes' }, '', 'No, I pay it myself', 'billAsk', { id: b.id, v: 'no' }));
    noBillCats().slice(0, 2).forEach((c) =>
      add('nbq' + c.id, `Your budget has ${fm(budgetOf().amounts[c.id] || 0)} a month for <b>${esc(c.name)}</b>. Is that a bill that comes out by itself every month?`, 'nbAuto', 'Yes, autopay', { id: c.id }, '', 'No, I log it myself', 'nbSkip', { id: c.id }));
    // A card with a plan: ask for the balance on its due day, until answered.
    if (extraOn('cards')) S.accounts.filter((a) => a.type === 'card' && a.plan && a.dueDay).forEach((a) => {
      const nd = cardNextDue(a), n = C.daysBetween(t, nd.date);
      if (n <= 14) add('cc' + a.id + nd.dm, `Your <b>${esc(a.name)}</b> payment is due ${n === 0 ? 'today' : n < 0 ? 'since ' + C.shortDate(nd.date) : n === 1 ? 'tomorrow' : 'in ' + n + ' days, ' + C.shortDate(nd.date)}. ${a.plan === 'full' ? 'What is your statement balance?' : 'What is your balance right now?'} Keep autopay on for at least the minimum, in case you miss this.`, 'cardCheck', 'Enter it', { id: a.id }, 'y');
    });
    // No paycheck logged yet: find out when payday is, then remind on that day.
    if (S.setupDone && !(S.paychecks || []).length) {
      if (!S.nextPay) add('np', 'When do you get paid next? The app uses it to remind you to log each paycheck, so your savings stay right.', 'askPayday', 'Set payday');
      else if (S.nextPay <= t) add('fp' + S.nextPay, `Payday was ${S.nextPay === t ? 'today' : C.shortDate(S.nextPay)}. Log your paycheck when it lands.`, 'paycheck', 'Log it', { date: S.nextPay }, '', 'Not paid yet', 'payLater');
    }
    // back up, at least once a week
    const lb = S.lastBackup;
    if ((S.expenses.length || S.setupDone) && (!lb || C.daysBetween(lb, t) >= 7)) add('bk', lb ? `It has been ${C.daysBetween(lb, t)} days since your last backup. Your data only lives on this phone, so save a backup somewhere safe, like iCloud Drive or Google Drive.` : 'You have not backed up yet. Your data only lives on this phone, so save a backup somewhere safe, like iCloud Drive or Google Drive.', 'exportBackup', 'Back up now', {}, lb ? 'y' : 'r');
    oilTodo(add);
    yearlyTodo(add);
    wishTodo(add);
    checkTodo(add);
    // subscriptions to look over
    const sd = subsDue();
    if (sd.length) add('subs' + mk, `${sd.length} subscription${sd.length === 1 ? '' : 's'} to look over: ${esc(sd.slice(0, 3).map((x) => x.name).join(', '))}${sd.length > 3 ? ' and more' : ''}. Still using ${sd.length === 1 ? 'it' : 'them'}?`, 'openMore', 'Review', { v: 'bills' });
    // refunds you are waiting on
    S.expenses.filter((e) => e.refundPending).sort((a, c) => (a.date < c.date ? -1 : 1)).forEach((e) => {
      const d = C.daysBetween(e.pendSince || e.date, t);
      add('rf' + e.id, `Waiting on a ${fm(e.amount)} refund for ${esc(e.note || catName(e.cat))}${d > 0 ? ', ' + d + ' day' + (d === 1 ? '' : 's') : ''}. Did it come back?`, 'refundCame', 'It came', { id: e.id }, d > 14 ? 'r' : '');
    });
    // paycheck that should have come by now
    const pays = (S.paychecks || []).map((x) => x.date).sort();
    if (pays.length) {
      // The latest payday that has passed since your last logged paycheck. No paycheck hides that one payday for good.
      const per = DAYS_PER[payFreq()] || 14, n = Math.floor((C.daysBetween(pays[pays.length - 1], t) - 1) / per);
      const next = n >= 1 ? C.addDays(pays[pays.length - 1], n * per) : null, nm = next && C.monthKey(next), off = next && offOf(nm);
      if (next && !(off && loggedPay(nm) >= off.income) && !(nm < mk && typeof (S.incomeFix || {})[nm] === 'number')) add('pay' + next, `Your paycheck was due around ${C.shortDate(next)}. Log it so your savings stay right.`, 'paycheck', 'Log it', { date: next }, '', 'No paycheck');
    }
    // close out last month: find out if you came up short and how much to pull from savings
    doneMonths().forEach((last) => {
      const co = closeOut(last), nm = C.monthName(last);
      if (co.noPay) add('coinc' + last, `Close out ${nm}: no paycheck is logged. Log your paychecks, or enter what you made, even 0, so the app can tell you what to pull from savings.`, 'fixIncome', 'Enter pay', { mk: last }, 'y');
      else if (co.still >= 1 && co.sent) add('co' + last + co.pulled, `${nm} ${sentWord(co)} You made ${fm(co.made)} and spent ${fm(co.out)}, so pull ${fm(co.still)} back from savings.${coverWord(last)}`, 'pullSav', 'I pulled it', { mk: last, amt: co.still }, 'y');
      else if (co.still >= 1) add('co' + last + co.pulled, `Close out ${nm}: you made ${fm(co.made)}${co.missed ? ' (' + fm(co.missed) + ' less than your usual paychecks)' : ''}${co.moved ? ', saved ' + fm(co.moved) + ' of it on payday,' : ''}${co.yrm ? ' set aside ' + fm(co.yrm) + ' for yearly costs,' : ''} and spent ${fm(co.out)}. Pull ${fm(co.still)} from savings.${coverWord(last)}`, 'pullSav', 'I pulled it', { mk: last, amt: co.still }, 'y');
    });
    // time off planned for this month: money to move from savings ahead of time
    [mk].forEach((m) => { const op = offPlan(m); if (!op || m < lo.start) return;
      const need = C.round2((op.done ? op.short : Math.max(op.short, op.fromSavPlan)) - op.moved - coverIn(m));
      if (need >= 1) add('off' + m + op.moved, `${C.monthName(m)}${op.note ? ' (' + esc(op.note) + ')' : ''}: ${op.done ? 'came up' : 'is about'} ${fm(need)} short. Move it from savings to checking when you need it.`, 'offMoved', 'I moved it', { mk: m, amt: need }, 'y'); });
    // bills past their due day that are not checked off
    const late = S.bills.filter((b) => billLate(b, mk, t));
    late.slice(0, 4).forEach((b) => add('late' + b.id + mk, `<b>${esc(b.name)}</b> (${fm(b.amount)}) was due ${C.shortDate(dueDate(mk, b.day))} and is not checked off.`, 'billPayNow', 'Paid it', { id: b.id }, 'r', 'See bills', 'openMore', { v: 'bills' }));
    if (late.length > 4) add('bills' + mk, `${late.length - 4} more bills past due.`, 'openMore', 'See bills', { v: 'bills' }, 'r');
    // car insurance coming due
    const ins = S.goals.ins;
    if (ins.due) { const dd = C.daysBetween(t, ins.due), paid = S.expenses.some((e) => e.fromFund && e.date >= C.addMonths(ins.due, -1));
      if (dd <= 14 && !paid) add('ins' + ins.due, dd < 0 ? `Car insurance was due ${C.shortDate(ins.due)}. Log the payment from the fund.` : `Car insurance is due ${C.shortDate(ins.due)}${dd === 0 ? ', today' : ', in ' + dd + ' day' + (dd === 1 ? '' : 's')}. Log it from the fund when you pay.`, 'insPaySheet', 'I paid it', {}, dd < 0 ? 'r' : 'y'); }
    // people who owe you for a while
    const owed = extraOn('ious') ? S.ious.filter((i) => !i.settled && i.dir === 'owedToMe' && C.daysBetween(i.date, t) > 14) : [];
    if (owed.length) add('iou' + mk + owed.length, `Unpaid for over 2 weeks: ${owed.map((i) => esc(i.person) + ' ' + fm(remaining(i))).slice(0, 3).join(', ')}${owed.length > 3 ? ' and more' : ''}. Ask, settle, or forgive.`, 'tab', 'IOUs', { t: 'ious' });
    // last month's leftover not moved to savings yet
    doneMonths().forEach((last) => { const ltm = leftToMove(last); if (ltm) add('lo' + last, `${leftWord(last)} Move it to savings.${coverWord(last)}`, 'moveLeftover', 'I moved it', { mk: last }, 'g'); });
    // nothing logged lately
    const lastLog = S.expenses.filter((e) => e.source !== 'bill').map((e) => e.date).filter((d) => d <= t).sort().pop();
    if (lastLog && C.daysBetween(lastLog, t) >= 3) add('quiet' + lastLog, `Nothing logged since ${C.shortDate(lastLog)}. Any cash, Venmo, or card buys to add?`, 'add', 'Add one');
    // bank import, once you have used it
    if (S.lastImport && C.daysBetween(S.lastImport, t) >= 7) add('imp' + S.lastImport, `Last bank import was ${C.daysBetween(S.lastImport, t)} days ago. Import to catch refunds and anything you missed.`, 'openMore', 'Import', { v: 'import' });
    // month end balance check
    if (extraOn('cards') && day >= 25 && S.balCheck !== mk && S.accounts.length) add('bal' + mk, 'End of the month: check that your card and bank balances match your bank app. It takes a minute.', 'openMore', 'Check balances', { v: 'reconcile' });
    return out;
  }
  function todoCard() {
    const items = todoItems(); if (!items.length) return '';
    return card('To do', items.map((x) => `<div class="item"><p class="${x.cls || ''}">${x.text}</p><div class="btns"><button class="btn small primary" data-act="${x.act}" ${Object.entries(x.data).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ')}>${x.btn}</button>${x.skip ? `<button class="btn small" data-act="${x.skipAct || 'todoSkip'}" ${x.skipAct ? Object.entries(x.skipData || {}).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ') : `data-k="${esc(x.k)}"`}>${x.skip}</button>` : ''}<button class="btn small" data-act="todoLater" data-k="${esc(x.k)}">Later</button></div></div>`).join(''));
  }
  // ---------- Home layout: which cards show on Home, and in what order ----------
  const HOME_DEFAULT = ['trip', 'week', 'gas', 'todo', 'oil', 'sunday', 'setup', 'cardwarn', 'cardpay', 'recent', 'bills', 'savings', 'owed', 'nextbill', 'streak', 'links'];
  const HOME_NAMES = {
    trip: ['Trip mode', 'Shows before and during a trip, and a recap after'],
    week: ['Spending money this week', 'The ring and what you have left to spend'],
    cardpay: ['Card payoff', 'What to pay on cards you are paying off and what you still save after'],
    gas: ['Gas this month', 'Fill ups and your gas budget'],
    todo: ['To do reminders', 'Paychecks, bills, backups, and other things that need you'],
    oil: ['Oil', 'Only shows when Oil top offs is on in Settings'],
    sunday: ['Sunday review', 'Shows on Sundays'],
    setup: ['Finish setup and missing info', 'Shows only when something is missing'],
    cardwarn: ['Card warning', 'Shows only when cards owe more than you have'],
    recent: ['Recent weeks', 'How the last 4 weeks went'],
    bills: ['Bills this month', 'How many bills are paid'],
    savings: ['Savings', 'Your goals and savings'],
    owed: ['Owed to me', 'Money friends owe you'],
    nextbill: ['Next bill due', 'The next bill coming up'],
    streak: ['Takeout streak', 'Days since your last food purchase'],
    links: ['Can I afford this and Reports', 'Two shortcut buttons']
  };
  // Always returns a safe layout, even if saved data is missing or odd. New cards from an update land at the end.
  function homeLayout() {
    const L = S && S.homeLayout && typeof S.homeLayout === 'object' ? S.homeLayout : {}, seen = new Set(), order = [];
    (Array.isArray(L.order) ? L.order : []).forEach((id) => { if (HOME_DEFAULT.includes(id) && !seen.has(id)) { seen.add(id); order.push(id); } });
    // A card added by an update goes where it sits in the default order, right after the card before it.
    HOME_DEFAULT.forEach((id, i) => {
      if (seen.has(id)) return;
      let at = 0; for (let j = i - 1; j >= 0; j--) { const k = order.indexOf(HOME_DEFAULT[j]); if (k >= 0) { at = k + 1; break; } }
      order.splice(at, 0, id); seen.add(id);
    });
    const hidden = new Set((Array.isArray(L.hidden) ? L.hidden : []).filter((id) => HOME_DEFAULT.includes(id)));
    return { order, hidden };
  }
  function homeSave(lay) { S.homeLayout = { order: lay.order.slice(), hidden: [...lay.hidden] }; save(); render(); }
  function homeInit() { if (S.homeLayout !== null && (typeof S.homeLayout !== 'object' || Array.isArray(S.homeLayout))) S.homeLayout = null; if (S.homeLayout === undefined) S.homeLayout = null; }

  function Home() {
    const t = C.today(), mk = C.monthKey(t), b = budgetOf();
    let h = `<div class="head"><h1 class="title">Home</h1><div class="row g8"><button class="helpbtn" data-act="openMore" data-v="guide" aria-label="Help: how to use this app"><span class="q">?</span>Help</button><button class="icon-btn" data-act="settings" aria-label="Settings">${ICON.gear}</button></div></div><div class="sub">${C.longDate(t)}</div><button class="modechip ${S.mode}" data-act="modeSheet" aria-label="Budget mode: ${S.mode === 'school' ? 'school year' : 'summer'}. Tap to change.">${S.mode === 'school' ? ICON.book : ICON.sun}<span>${S.mode === 'school' ? 'School year' : 'Summer'}</span><span class="muted small">Change</span></button>`;
    const ws = C.weekStart(t);
    h += oilAlertCard();
    h += newsCard();
    const sec = {
      trip: () => tripHomeCard(),
      week: () => {
        let h = '';
      if (byPay()) h += payHero(); else
      h += card('Spending money this week', weekHero(ws, true) + '<div class="btns"><button class="btn primary" data-act="add">Log spending</button><button class="btn" data-act="paycheck">I got paid</button></div>' + weekBreakdown(ws) + '<button class="mt8 btn small" data-act="weekDetail">See this week\'s purchases</button>' + (S.mode === 'summer' ? '<button class="mt8 btn small" data-act="summerByPay">Follow each paycheck instead</button>' : ''));
        return h;
      },
      gas: () => {
        let h = '';
      h += gasCard();
        return h;
      },
      todo: () => {
        let h = '';
      h += todoCard();
        return h;
      },
      oil: () => {
        let h = '';
      h += oilHomeCard();
        return h;
      },
      sunday: () => {
        let h = '';
      if (new Date().getDay() === 0 && !S.dismissed['sun' + t]) {
        const open = S.ious.filter((i) => !i.settled).length;
        h += card('Sunday review', `<p class="med">Review the week and settle up</p>${(() => { const w = pastWeeks(1)[0]; return w && w.free ? `<p>Last week: ${fm(w.sp)} of spending money.</p>` : w ? `<p class="${w.sp > w.lim ? 'r' : 'g'}">Last week: ${fm(w.sp)} of ${fm(w.lim)}, ${fm(Math.abs(w.lim - w.sp))} ${w.sp > w.lim ? 'over' : 'under'}.</p>` : ''; })()}${extraOn('ious') ? `<p class="muted">${open ? open + ' open IOU' + (open === 1 ? '' : 's') + ' to look at.' : 'No open IOUs.'}</p>` : ''}<div class="btns"><button class="btn" data-act="sundayWeek">Last week's report</button>${extraOn('ious') ? '<button class="btn" data-act="sundayIous">IOUs</button>' : ''}</div><button class="mt btn" data-act="dismissSun">Dismiss</button>`, 'note');
      }
        return h;
      },
      setup: () => {
        let h = '';
      if (S.setupDone && (S.setupV || 0) < 2 && !S.dismissed.v2) {
        h += card('Finish setting up', `<p class="med">New setup steps were added</p><p class="muted">Pay schedule, each credit card, bill due dates, and savings goals. It takes about 3 minutes and fills in everything the app uses.</p><div class="btns"><button class="btn" data-act="dismissV2">Not now</button><button class="btn primary" data-act="quickSetup">Finish setup</button></div>`, 'note');
      } else if (S.setupV >= 2 && !S.dismissed['gap' + C.monthKey(t)]) {
        const gaps = setupGaps();
        if (gaps.length) h += card('Still missing', '<div class="menu">' + gaps.map((x) => `<button class="mrow" data-act="openMore" data-v="${x[1]}"><span>${x[0]}</span><span class="chev">&rsaquo;</span></button>`).join('') + '</div><button class="mt btn small" data-act="dismissGaps">Hide for this month</button>');
      }
        return h;
      },
      cardpay: () => {
        let h = ''; if (!extraOn('cards')) return h;
        const pl = cardPlanRows();
        if (pl.rows.length) {
          const im = cardImpact();
          h += card('Card payoff', pl.rows.map((r) => { const nd = r.a.dueDay ? cardNextDue(r.a) : null; return `<div class="row item"><span>${esc(r.a.name)}${nd ? '<br><span class="muted small">due ' + C.shortDate(nd.date) + '</span>' : ''}</span><b>${fm(r.pay)} <span class="muted small">a month</span></b></div>`; }).join('') + `<div class="row mt8"><span>Counted in your plan</span><b>${fm(pl.total)}</b></div>${pl.short > 0 ? `<p class="small y">${fm(pl.short)} short of what the plans need, so cards take longer.</p>` : ''}` + impactLine(im) + '<button class="mt8 btn small" data-act="openMore" data-v="cardPayoff">Card payoff</button>');
        }
        return h;
      },
      cardwarn: () => {
        let h = ''; if (!extraOn('cards')) return h;
      if (cardsOwed() > payPool() && cardsOwed() > 0) {
        h += card('Card warning', `<p class="med r">Cards owe ${fm(cardsOwed())}</p><p>${payName()} has ${fmPot(payPool())}. You are short ${fm(cardsOwed() - payPool())} before you pay them off.</p>`, 'warn');
      }
        return h;
      },
      recent: () => {
        let h = '';
      const pw = pastWeeks(4), ul = underLine(pw);
      if (pw.length) h += card('Recent weeks', (ul ? `<p class="med">${ul}</p>` : '') + pw.map((w) => `<div class="row item"><span>${C.shortDate(w.ws)}</span><b class="${w.free ? '' : wkOver(w) ? 'r' : 'g'}">${fm(w.sp)} <span class="muted small">${weekWord(w)}</span></b></div>`).join(''));
        return h;
      },
      bills: () => {
        let h = '';
      const billsDue = S.bills.filter((x) => !billOff(x, mk)), paidN = billsDue.filter((x) => billPaid(x, mk)).length, unpaid = sum(billsDue.filter((x) => !billPaid(x, mk)), (x) => x.amount);
      if (billsDue.length) h += card('Bills this month', `<p class="med">${paidN} of ${billsDue.length} paid</p>${bar(paidN / billsDue.length, paidN === billsDue.length ? 'g' : 'b')}<p class="muted">${unpaid > 0 ? fm(unpaid) + ' still to pay from your monthly income.' : 'All paid. Nothing else to plan this month.'}</p><button class="mt8 btn small" data-act="openMore" data-v="bills">Recurring bills</button>`);
        return h;
      },
      savings: () => {
        let h = '';
      h += savingsCard();
        return h;
      },
      owed: () => {
        let h = '';
      const owed = extraOn('ious') ? S.ious.filter((i) => !i.settled && i.dir === 'owedToMe') : [];
      const od = owed.filter((i) => C.daysBetween(i.date, t) > 14).length;
      if (owed.length) h += card('Owed to me', `<p class="big">${fm(sum(owed, remaining))}</p><p class="${od ? 'r' : 'muted'}">${od ? od + ' unpaid for over 14 days' : owed.length + ' open'}</p>`);
        return h;
      },
      nextbill: () => {
        let h = '';
      const nb = nextBill();
      if (nb) h += card('Next bill due', nb ? `<p class="med ${nb.overdue ? 'r' : ''}">${esc(nb.b.name)}, ${fm(nb.b.amount)}</p><p class="muted">${nb.overdue ? 'Overdue since ' : 'Due '}${C.shortDate(nb.date)}</p>` : '<p class="muted">Set due days in Recurring bills to see this.</p><button class="mt btn" data-act="openMore" data-v="bills">Recurring bills</button>');
        return h;
      },
      streak: () => {
        let h = '';
      const st = takeoutStreak();
      if (st.has && st.days >= 1) h += card('Takeout streak', `<p class="big">${st.days} day${st.days === 1 ? '' : 's'}</p><p class="muted">${st.has ? 'Since your last food purchase.' : 'No food logged yet.'}</p>`);
        return h;
      },
      links: () => {
        let h = '';
      h += `<div class="btns"><button class="btn" data-act="openMore" data-v="afford">Can I afford this?</button><button class="btn" data-act="openMore" data-v="recap">Reports</button></div>`;
        return h;
      },
    };
    const lay = homeLayout();
    lay.order.forEach((id) => { if (!lay.hidden.has(id)) h += sec[id](); });
    if (lay.hidden.size >= HOME_DEFAULT.length) h += card('Home is empty', '<p class="muted">You hid every card. Tap Customize this screen below to bring some back.</p>');
    h += '<button class="mt btn small" data-act="homeEdit">Customize this screen</button>';
    return h;
  }

  // ---------- BUDGET ----------
  function BudgetTab() {
    let h = `<div class="head"><h1 class="title">Budget</h1></div><div class="sub">${mahi() || S.mode === 'summer' ? (S.mode === 'school' ? 'School year' : 'Summer') + ' mode' : 'Your week, month, and history'}</div>`;
    h += `<div class="seg">${[['week', 'Week'], ['month', 'Month'], ['hist', 'History']].map((v) => `<button class="${ui.bview === v[0] ? 'on' : ''}" data-act="bview" data-v="${v[0]}">${v[1]}</button>`).join('')}</div>`;
    if (ui.bview === 'week') h += WeekView(); else if (ui.bview === 'month') h += MonthView(); else h += HistView();
    return h;
  }
  function WeekView() {
    const ws = C.weekStart(C.addDays(C.today(), ui.wOff * 7)), we = C.addDays(ws, 6), b = budgetOf();
    let h = `<div class="mb14 row"><button class="btn small" data-act="wnav" data-d="-1">Previous</button><div class="tc f1 muted">${C.shortDate(ws)} to ${C.shortDate(we)}</div><button class="btn small" data-act="wnav" data-d="1">Next</button></div>`;
    h += card('Spending money', weekHero(ws, ui.wOff === 0) + weekBreakdown(ws));
    const list = S.expenses.filter((e) => counted(e) && isFlex(e.cat) && e.date >= ws && e.date <= we).sort((a, c) => (a.date < c.date ? 1 : -1));
    h += card(ui.wOff === 0 ? 'Spent this week' : 'Spent that week', (list.length ? list.map(expRow).join('') + '<p class="muted small mt8">Tap a purchase to change it, move its date, or delete it.</p>' : '<p class="muted">Nothing logged yet.</p>') + (ui.wOff < 0 ? `<button class="mt btn" data-act="addToWeek" data-d="${we}">Add a purchase to that week</button>` : ''));
    const pw = pastWeeks(8);
    if (pw.length) {
      const avg = sum(pw, (w) => w.sp) / pw.length, mx = Math.max(...pw.map((w) => (w.free ? w.sp : Math.max(w.sp, w.lim))), 1);
      h += card('Past weeks', `<p class="muted">Average ${fm(avg)} a week.${underLine(pw) ? ' ' + underLine(pw) + '.' : ''}</p>` + pw.map((w) => `<div class="rline"><div class="row"><span>${C.shortDate(w.ws)}</span><b class="${wkOver(w) ? 'r' : ''}">${fm(w.sp)}${w.free ? '' : ` <span class="muted small">of ${fm(w.lim)}</span>`}</b></div>${bar(w.sp / mx, w.free ? 'b' : wkOver(w) ? 'r' : 'g')}</div>`).join(''));
    }
    return h;
  }
  function MonthView() {
    const mk = ui.mk || C.monthKey(C.today()), b = budgetFor(mk), ms = monthSpend(mk);
    let h = monthNav(mk, 'mnav');
    const wk = [...new Set(daysOf(mk).map(C.weekStart))], flexSp = monthFlex(mk), pm = monthPlan(mk);
    const parts = S.cats.filter((c) => c.kind === 'flex').map((c) => ({ c, v: flexIn(mk, c.id) })).filter((x) => Math.abs(x.v) > 0.004).map((x) => esc(x.c.name) + ' ' + fm(x.v) + (x.v < 0 ? ' back' : '')).join(', ');
    const pp = pm ? flexSp / pm : (flexSp ? 2 : 0), pc = C.status(pp), fws = wk.map(fwAt), fwSame = fws.every((v) => v === fws[0]);
    const poolRow = `<div class="item"><div class="row"><span class="t">Spending money</span><span class="${pc}">${fm(flexSp)} of ${fm(pm)}</span></div>${bar(pp, pc)}<div class="muted small">${dim(mk)} days${fwSame ? ' at ' + fm(fws[0] || 0) + ' a week' : ''}. ${flexSp > pm ? fm(flexSp - pm) + ' over' : fm(pm - flexSp) + ' left'}${parts ? '. ' + parts : ''}</div></div>`;
    const rows = poolRow + S.cats.filter((c) => c.kind === 'fixed' && ((b.amounts[c.id] || 0) > 0 || (ms[c.id] || 0) > 0)).map((c) => {
      const amt = b.amounts[c.id] || 0, sp = ms[c.id] || 0, pct = amt ? sp / amt : (sp ? 2 : 0), cls = S.bills.some((x) => x.cat === c.id) && sp <= amt ? 'g' : C.status(pct);
      // A bill paid in full is done, not close to a limit, so it stays green.
      const ab = S.bills.filter((x) => x.auto && x.cat === c.id), wait = ab.filter((x) => mk >= (x.autoSince || '9999') && !autoDone(x, mk));
      const an = ab.length ? '. ' + (wait.length ? wait.map((x) => esc(x.name) + ' autopay ' + (x.day ? 'on ' + C.shortDate(dueDate(mk, x.day)) : 'on the 1st')).join(', ') : 'Autopay') : '';
      return `<div class="item"><div class="row"><span class="t">${esc(c.name)}</span><span class="${cls}">${fm(sp)} of ${fm(amt)}</span></div>${bar(pct, cls)}<div class="muted small">${sp > amt ? fm(sp - amt) + ' over' : fm(amt - sp) + ' left'}${an}</div></div>`;
    }).join('');
    if (mk < LO().start) h += card('Savings pull', `<p class="muted">Savings tracking starts ${C.monthName(LO().start)}, so there is nothing to pull for this month.</p>` + payList(mk));
    else { const co = closeOut(mk), row = (l, v, cls, sub) => `<div class="row item"><span>${l}${sub ? `<br><span class="muted small">${sub}</span>` : ''}</span><b class="${cls || ''}">${fm(v)}</b></div>`;
      let inner = row(co.done ? 'You made' : 'Made so far', co.made, '', co.typed ? 'The income you typed' : co.checks !== null ? `Paychecks logged. ${co.checks} payday${co.checks === 1 ? '' : 's'}${co.done ? '' : ' so far'}, usually about ${fm(co.expected)}` : 'Paychecks logged');
      inner += payList(mk);
      if (co.missed) inner += row('Pay missed', co.missed, 'r', 'Usual paychecks minus what you ' + (co.typed ? 'typed' : 'logged'));
      if (co.moved) inner += row('Saved on payday', co.moved, 'g', 'Already moved to your goals, so it is not there to spend');
      if (co.yrm) inner += row('Set aside for yearly costs', co.yrm, 'g', 'Already moved to savings, so it is not there to spend');
      if (co.sent) inner += row('Moved to savings after', co.sent, 'g', 'What the month left you when you closed it out');
      if (co.done) inner += row('The month cost', co.out, '', `Bills ${fm(co.billsPaid)} plus what you logged ${fm(co.logged)}`);
      else inner += row('You need', co.need, '', co.ahead === null ? `Bills ${fm(co.bills)} plus weekly money ${fm(co.weekly)} (${co.days} days)` : `Spent so far plus ${fm(co.ahead)} still planned for bills, gas, and weekly money${Math.abs(co.need - co.plan) >= 1 ? `. That is ${fm(Math.abs(co.need - co.plan))} ${co.need > co.plan ? 'more' : 'less'} than your plan of ${fm(co.plan)}` : ''}`) + row('Spent so far', co.out, '', `Bills ${fm(co.billsPaid)} plus what you logged ${fm(co.logged)}`);
      const ob = co.done ? billsOpen(mk) : [];
      if (ob.length) inner += `<p class="small y mt8">Not checked off: ${ob.map((x) => esc(x.name) + ' ' + fm(x.amount)).join(', ')}. If you paid ${ob.length === 1 ? 'it' : 'them'}, check ${ob.length === 1 ? 'it' : 'them'} off so the month cost is right.</p><button class="mt8 btn small" data-act="billsFor" data-mk="${mk}">Recurring bills for ${C.monthName(mk)}</button>`;
      if (co.noPay && co.done) inner += `<p class="small y mt8">No paycheck logged for this month. Log them or tap Set this month's income, even 0, to see what to pull.</p>`;
      else if (co.sent) inner += (co.pull >= 0.01 ? row('Pull from savings', co.pull, 'y') : '') + (co.pulled ? row('Pulled so far', co.pulled, 'g') : '') + (co.still >= 0.01 ? row('Pull back from savings', co.still, 'y', 'You logged something after you closed this month') : `<p class="small g mt8">Savings is right for this month. Nothing ${leftToMove(mk) ? 'to pull back' : 'left to move'}.</p>`) + (co.still >= 1 ? `<button class="mt8 btn small" data-act="pullSav" data-mk="${mk}" data-amt="${co.still}">I pulled ${fm(co.still)}</button>` : '');
      else if (co.pull < 0.01) inner += `<p class="small g mt8">${co.done ? 'You made enough to cover what the month cost. Nothing to pull from savings.' : 'You have made enough for this month already. Nothing to pull.'}</p>`;
      else if (!co.done) inner += row('Still has to come in', co.pull, 'y') + `<p class="muted small mt8">Whatever has not come in by the end of the month is what you pull from savings. Home reminds you on the 1st.</p>` + (co.pulled ? row('Pulled so far', co.pulled, 'g') : '');
      else {
        inner += row('Pull from savings', co.pull, 'y');
        if (co.pulled) inner += row('Pulled so far', co.pulled, 'g');
        if (co.pulled && co.still >= 0.01) inner += row('Still to pull', co.still, 'y');
        if (co.still >= 1) inner += `<button class="mt8 btn small" data-act="pullSav" data-mk="${mk}" data-amt="${co.still}">I pulled ${fm(co.still)}</button>`;
      }
      if (co.done && !co.noPay && !co.sent && Math.max(co.planShort, co.pull) >= 0.01 && Math.abs(co.planShort - co.pull) >= 1) inner += `<p class="muted small mt8">The plan needed ${fm(co.need)}. You spent ${co.out < co.need ? fm(co.need - co.out) + ' less' : fm(co.out - co.need) + ' more'} than that, so you pull ${co.pull < co.planShort ? 'less' : 'more'} than the plan would say.</p>`;
      inner += `<div class="btns mt8"><button class="btn small" data-act="fixIncome" data-mk="${mk}">Set this month's income</button>${S.timeOffOn ? `<button class="btn small" data-act="offSheet" data-mk="${mk}">${offOf(mk) ? 'Edit time off' : 'Plan time off'}</button>` : ''}</div>`;
      h += card('Savings pull', inner);
    }
    const op = offPlan(mk);
    if (op) {
      const row = (l, v, cls) => `<div class="row item"><span>${l}</span><b class="${cls || ''}">${fm(v)}</b></div>`;
      let inner = `${op.note ? `<p class="muted">${esc(op.note)}</p>` : ''}<p class="label mt8">Plan</p>` + row('Usual income', op.usual) + row('Expected with time off', op.expect) + row('Pay you miss', op.missPlan, 'r') +
        row('Bills and fixed costs', op.bills) + row(`Weekly money, ${dim(mk)} days`, op.weekly) + row('Coming out of savings', op.fromSavPlan, op.fromSavPlan ? 'y' : 'g');
      inner += `<p class="label mt">${op.done ? 'What happened' : 'So far'}</p>` + row(op.done ? 'Income you got' : 'Income counted', op.inc) + row(op.done ? 'Pay you missed' : 'Pay missed so far', op.missed, op.missed ? 'r' : '') + row('Spent', op.out) +
        row(op.done ? 'Came out of savings' : 'Short right now', op.short, op.short ? 'y' : 'g') + (op.moved ? row('Moved from savings so far', op.moved, 'g') : '');
      inner += `<p class="muted small mt8">${op.done ? '' : 'Until all your pay is logged, income counted is the amount you expect. '}Pay you missed is your usual pay minus what came in. Coming out of savings is what you spend minus what came in. Weekly overspending in this month is covered by savings too, so nothing carries into next month.</p>`;
      h += card('Time off plan', inner, 'note');
    }
    h += card('Spent vs budget', rows);
    { const o = monthOver(mk), done = mk < C.monthKey(C.today());
      const inote = incomeNote(mk), est = inote && !/set this/.test(inote);
      const bp = monthBillsPaid(mk), typ = typicalOf(mk), row = (l, v, cls, sub) => `<div class="row item"><span>${l}${sub ? `<br><span class="muted small">${sub}</span>` : ''}</span><b class="${cls || ''}">${fm(v)}</b></div>`;
      let mr = row(done ? 'Income' : 'Income so far', done || typeof (S.incomeFix || {})[mk] === 'number' ? o.inc : loggedPay(mk), '', typeof (S.incomeFix || {})[mk] === 'number' ? 'The income you typed' : 'Paychecks logged' + (done && est ? ', none logged so this is your usual pay' : ''));
      mr += row('Bills', bp, '', 'Checked off. Autopay bills check themselves off') + row('Everything you logged', C.round2(o.out - bp), '', 'Gas, haircut, weekly money, and the rest');
      if (done) mr += `<div class="row item"><span class="t">${o.lv >= 0 ? 'Saved this month' : 'Over your income'}${est ? '<span class="pill y">Estimate</span>' : ''}</span><b class="${o.lv >= 0 ? 'g' : 'r'}">${fm(Math.abs(o.lv))}</b></div>${est ? `<p class="muted small">${inote}</p>` : ''}`;
      else if (mk === C.monthKey(C.today())) { const pj = projectedLeftover(mk); mr += row(pj >= 0 ? 'On track to save' : 'On track to be short', Math.abs(pj), pj >= 0 ? 'g' : 'r', 'If the rest of the month goes to plan' + (inote ? '. ' + inote : '')); }
      if (typ.pay > 0) { const cmp = done ? C.round2(o.lv - typ.save) : null;
        mr += `<p class="label mt">A typical month</p>` + row('Usual income', typ.pay) + row('Whole budget', typ.plan, '', `Bills and fixed costs plus ${dim(mk)} days of weekly money`) + row('Usually saves', typ.save, typ.save >= 0 ? 'g' : 'r');
        if (done && !est) mr += `<p class="small ${cmp >= 0 ? 'g' : 'y'} mt8">${Math.abs(cmp) < 0.01 ? 'Right on a typical month.' : `${fm(Math.abs(cmp))} ${cmp > 0 ? 'more' : 'less'} than a typical month.`}</p>`; }
      mr += `<div class="row item mt8"><span>Weekly money</span><b class="${o.over ? 'r' : 'g'}">${fm(o.flex)} of ${fm(o.plan)}</b></div>` + (monthOverNote(mk, done) || (done ? '<p class="small g">Weekly money stayed under the plan this month.</p>' : weekPaceNote(mk, o)));
      mr += `<p class="muted small mt8">Saved is your paychecks minus your bills minus everything you logged. Spending less than the budget on gas, haircuts, or weekly money counts as saved.</p>`;
      h += card('Month result', mr); }
    const fs = sum(S.expenses.filter((e) => e.paidFromSavings && C.monthKey(e.date) === mk), (e) => e.amount);
    const fo = sum(S.expenses.filter((e) => e.forOther && C.monthKey(e.date) === mk), (e) => e.amount);
    const hh = sum(S.expenses.filter((e) => e.household && C.monthKey(e.date) === mk), (e) => e.amount);
    const fu = sum(S.expenses.filter((e) => e.fromFund && C.monthKey(e.date) === mk), (e) => e.amount);
    const ft = sum(S.expenses.filter((e) => e.fromTrip && C.monthKey(e.date) === mk), (e) => e.amount);
    const fy = sum(S.expenses.filter((e) => e.fromYearly && C.monthKey(e.date) === mk), (e) => e.amount);
    if (fs || fo || hh || fu || ft || fy) h += card('Not counted', `${fy ? `<div class="row"><span>Yearly costs, from what you set aside</span><b>${fm(fy)}</b></div>` : ''}${ft ? `<div class="row"><span>Trip, paid from the trip fund</span><b>${fm(ft)}</b></div>` : ''}${fu ? `<div class="row"><span>Insurance bill, paid from the fund</span><b>${fm(fu)}</b></div>` : ''}${hh ? `<div class="row"><span>Household, ignored</span><b>${fm(hh)}</b></div>` : ''}${fs ? `<div class="row"><span>Paid from savings</span><b>${fm(fs)}</b></div>` : ''}${fo ? `<div class="row"><span>Bought for others</span><b>${fm(fo)}</b></div>` : ''}`);
    return h;
  }
  // Paychecks logged in a month, so a wrong one can be found and deleted.
  function payList(mk) {
    const pcs = (S.paychecks || []).filter((x) => C.monthKey(x.date) === mk).sort((a, c) => (a.date < c.date ? -1 : 1)); if (!pcs.length) return '';
    return `<details class="more"><summary>Paychecks logged (${pcs.length}) <span class="muted small">Tap to see or delete one</span></summary>${pcs.map((x) => `<div class="row item"><span>${C.shortDate(x.date)}</span><span class="row g8"><b>${fm(x.amount)}</b><button class="btn small danger" data-act="delPay" data-id="${x.id}">Delete</button></span></div>`).join('')}</details>`;
  }
  function expRow(e) {
    const tags = (e.amount < 0 ? '<span class="pill g">Refund</span>' : '') + (e.refundPending ? '<span class="pill y">Refund pending</span>' : '') + (e.fromFund ? '<span class="pill">Insurance fund</span>' : '') + (e.iouForgive ? '<span class="pill y">Forgiven IOU</span>' : '') + (e.iouPay ? '<span class="pill">IOU payback</span>' : '') + (e.paidFromSavings ? '<span class="pill">Savings</span>' : '') + (e.fromTrip ? '<span class="pill">Trip</span>' : '') + (e.fromYearly ? '<span class="pill">Yearly cost</span>' : '') + (e.household ? '<span class="pill">Household</span>' : '') + (e.forOther ? `<span class="pill y">For ${esc(e.forOther)}</span>` : '') + (e.receipt ? '<span class="pill">Receipt</span>' : '');
    return `<div class="ptr item" data-act="editExp" data-id="${e.id}"><div class="row"><span class="t">${esc(e.note || catName(e.cat))}${tags}</span>${e.amount < 0 ? `<b class="g">${fm(e.amount)} back</b>` : `<b>${fm(e.amount)}</b>`}</div><div class="muted small">${C.shortDate(e.date)}, ${esc(catName(e.cat))}</div></div>`;
  }
  function histMatches() {
    const q = (ui.hq || '').trim().toLowerCase(), cat = ui.hcat || '', rng = ui.hrng || 'all', t = C.today();
    const since = rng === 'm' ? C.monthKey(t) + '-01' : rng === '30' ? C.addDays(t, -29) : rng === '90' ? C.addDays(t, -89) : rng === 'y' ? t.slice(0, 4) + '-01-01' : rng === 'custom' ? ui.hfrom || '' : '';
    const until = rng === 'custom' ? ui.hto || '' : '';
    const isAmt = /^\$?\d+(\.\d{1,2})?$/.test(q), qn = C.num(q);
    const lo = String(ui.hmin || '').trim() === '' ? null : C.num(ui.hmin), hi = String(ui.hmax || '').trim() === '' ? null : C.num(ui.hmax);
    const sort = ui.hsort || 'new';
    const cmp = sort === 'old' ? (a, c) => (a.date < c.date ? -1 : a.date > c.date ? 1 : 0) : sort === 'big' ? (a, c) => Math.abs(c.amount) - Math.abs(a.amount) : sort === 'small' ? (a, c) => Math.abs(a.amount) - Math.abs(c.amount) : (a, c) => (a.date < c.date ? 1 : a.date > c.date ? -1 : 0);
    return S.expenses.filter((e) => (!cat || e.cat === cat) && (!since || e.date >= since) && (!until || e.date <= until) &&
      (lo === null || Math.abs(e.amount) >= lo - 0.004) && (hi === null || Math.abs(e.amount) <= hi + 0.004) && (!q ||
      (e.note || '').toLowerCase().includes(q) || catName(e.cat).toLowerCase().includes(q) || (e.forOther || '').toLowerCase().includes(q) ||
      (isAmt && Math.abs(Math.abs(e.amount) - qn) < 0.005))).sort(cmp);
  }
  const histFiltered = () => !!(ui.hq || ui.hcat || (ui.hrng && ui.hrng !== 'all') || String(ui.hmin || '').trim() || String(ui.hmax || '').trim() || (ui.hsort && ui.hsort !== 'new'));
  function histListHTML() {
    const list = histMatches(), filtered = histFiltered();
    if (!list.length) return '<p class="muted">Nothing matches.</p>';
    let top = '';
    if (filtered) {
      const net = C.round2(sum(list, (e) => e.amount)), bc = {};
      list.forEach((e) => { bc[e.cat] = (bc[e.cat] || 0) + e.amount; });
      const ks = Object.keys(bc).filter((k) => Math.abs(bc[k]) > 0.004).sort((a, c) => bc[c] - bc[a]);
      top = `<p class="muted small">${list.length} found, ${fm(net)}${net < 0 ? ' back' : ''} total${ks.length > 1 ? ': ' + ks.slice(0, 4).map((k) => esc(catName(k)) + ' ' + fmBack(bc[k])).join(', ') + (ks.length > 4 ? ' and more' : '') : ''}.</p>`;
    }
    return top + list.slice(0, ui.hist).map(expRow).join('') +
      (list.length > ui.hist ? '<button class="mt btn" data-act="moreHist">Show more</button>' : '');
  }
  function HistView() {
    if (!S.expenses.length) return card('History', '<p class="muted">No expenses yet. Tap Add to log your first one.</p>');
    const rng = ui.hrng || 'all';
    return card('Search', `<input type="search" id="hq" placeholder="Name, category, or amount" autocomplete="off" value="${esc(ui.hq || '')}"><div class="col mt8"><select id="hcat" aria-label="Category"><option value="">All categories</option>${S.cats.map((c) => `<option value="${c.id}" ${ui.hcat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><select id="hrng" aria-label="Dates">${[['all', 'All time'], ['m', 'This month'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['y', 'This year'], ['custom', 'Pick dates']].map((o) => `<option value="${o[0]}" ${rng === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>` +
      (rng === 'custom' ? `<div class="pair mt8"><div><label class="f">From</label><input type="date" id="hfrom" value="${esc(ui.hfrom || '')}"></div><div><label class="f">To</label><input type="date" id="hto" value="${esc(ui.hto || '')}"></div></div>` : '') +
      `<div class="pair mt8"><input type="text" inputmode="decimal" id="hmin" placeholder="At least $" aria-label="Smallest amount" autocomplete="off" value="${esc(ui.hmin || '')}"><input type="text" inputmode="decimal" id="hmax" placeholder="At most $" aria-label="Largest amount" autocomplete="off" value="${esc(ui.hmax || '')}"></div><div class="col mt8"><select id="hsort" aria-label="Sort">${[['new', 'Newest first'], ['old', 'Oldest first'], ['big', 'Biggest first'], ['small', 'Smallest first']].map((o) => `<option value="${o[0]}" ${(ui.hsort || 'new') === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>` +
      (histFiltered() ? '<button class="mt8 btn small" data-act="histClear">Clear search</button>' : '')) +
      card('History', `<div id="histlist">${histListHTML()}</div>`);
  }

  // ---------- IOUs ----------
  function IOUs() {
    const t = C.today();
    let h = `<div class="head"><h1 class="title">IOUs</h1></div><div class="sub">Who owes what</div>`;
    h += `<button class="mb16 btn primary" data-act="addIou">Add an IOU</button>`;
    const open = S.ious.filter((i) => !i.settled);
    const net = {};
    open.forEach((i) => { const k = i.person.trim().toLowerCase(); net[k] = net[k] || { name: i.person.trim(), v: 0 }; net[k].v += i.dir === 'owedToMe' ? remaining(i) : -remaining(i); });
    const people = Object.values(net);
    if (people.length) h += card('Net balance by person', people.map((p) => `<div class="row item"><span class="t">${esc(p.name)}</span><span class="${p.v > 0.004 ? 'g' : p.v < -0.004 ? 'r' : 'muted'}">${Math.abs(p.v) < 0.005 ? 'Even' : p.v > 0 ? 'Owes you ' + fm(p.v) : 'You owe ' + fm(p.v)}</span></div>`).join(''));
    const list = (dir, title) => {
      const items = open.filter((i) => i.dir === dir).sort((a, c) => (a.date < c.date ? -1 : 1));
      return card(title, items.length ? items.map((i) => {
        const age = C.daysBetween(i.date, t), late = age > 14;
        return `<div class="item"><div class="row"><span class="t ${late ? 'r' : ''}">${esc(i.person)}</span><b class="${late ? 'r' : ''}">${fm(remaining(i))}</b></div><div class="muted small">${esc(i.reason || 'No reason')}, ${C.shortDate(i.date)}${late ? `<span class="pill r">${age} days unpaid</span>` : ''}${i.payments.length ? `<span class="pill g">Paid ${fm(sum(i.payments, (p) => p.amount))} of ${fm(i.amount)}</span>` : ''}</div><div class="btns"><button class="btn small" data-act="payIou" data-id="${i.id}">Payment</button><button class="btn small" data-act="settleIou" data-id="${i.id}">Settle</button>${i.dir === 'owedToMe' ? `<button class="btn small" data-act="forgiveSheet" data-id="${i.id}">Forgive</button>` : ''}<button class="btn small danger" data-act="delIou" data-id="${i.id}">Delete</button></div></div>`;
      }).join('') : `<p class="muted">Nothing here.</p>${dir === 'owedToMe' ? '<p class="muted small">Tip: when you log a purchase, open More options and tick Bought for someone else. It shows up here on its own.</p>' : ''}`);
    };
    h += list('owedToMe', 'They owe me') + list('iOwe', 'I owe them');
    const done = S.ious.filter((i) => i.settled).slice(-5).reverse();
    if (done.length) h += card('Recently settled', done.map((i) => `<div class="row item"><span>${esc(i.person)}, ${esc(i.reason || '')}${i.forgiven ? '<span class="pill y">Forgiven</span>' : ''}</span><span class="muted">${fm(i.amount)}</span></div>`).join(''));
    return h;
  }

  // ---------- GOALS ----------
  function Goals() {
    const t = C.today(), b = budgetOf();
    let h = `<div class="head"><h1 class="title">Goals</h1></div><div class="sub">Savings and payback</div>`;
    h += `<button class="mb16 btn primary" data-act="logBonus">Log bonus</button>`;
    // mom
    const mom = S.goals.mom, momTot = goalTotal('mom'), momLeft = Math.max(0, mom.target - momTot), momMonthly = (b.amounts.mompay || 0) + (b.savings.mom || 0);
    h += goalCard('mom', mom.target ? `<p class="big">${fm(momLeft)} <span class="muted med">left of ${fm(mom.target)}</span></p>${bar(mom.target ? momTot / mom.target : 0, 'g')}<p class="muted">${momLeft === 0 ? 'Paid off.' : momMonthly ? Math.ceil(momLeft / momMonthly) + ' months left at ' + fm(momMonthly) + ' a month.' : 'Set a monthly amount in Budget and income.'}</p>` : `<p class="muted">Enter the total you owe to see months left at ${fm(momMonthly)} a month.</p><p>Paid back so far: <b>${fm(momTot)}</b></p>`);
    // insurance
    const ins = S.goals.ins, insTot = goalTotal('ins');
    let insLine = '<p class="muted">Set the due date to see what you need each month.</p>';
    if (ins.due) {
      const dd = C.daysBetween(t, ins.due), need = Math.max(0, ins.target - insTot);
      if (dd < 0) insLine = `<p class="r">Due date was ${C.shortDate(ins.due)}.</p>`;
      else {
        const months = Math.max(1, dd / 30.44), ap = insAuto(ins, insTot);
        const more = need <= 0 ? 'Fully funded.' + (ap ? ' Autopay keeps adding ' + fm(ap.amt) + ' a month, and the extra counts toward the next bill.' : '')
          : ap && ap.full ? 'Autopay adds ' + fm(ap.amt) + ' a month, so it is full by ' + C.shortDate(ap.full) + '.'
          : ap ? 'Autopay adds ' + fm(ap.amt) + ' a month, which still leaves ' + fm(ap.short) + ' to add by then.' : 'Needs about ' + fm(need / months) + ' a month.';
        insLine = `<p class="muted">Due ${C.shortDate(ins.due)}, ${dd} days away. ${more}</p>`;
      }
    }
    h += goalCard('ins', `<p class="big ${insTot < 0 ? 'r' : ''}">${fmPot(insTot)} <span class="muted med">of ${fm(ins.target)}</span></p>${bar(ins.target ? insTot / ins.target : 0, C.status(0.5))}${insLine}<p class="muted small">Car insurance spending counts toward this.</p><button class="mt8 btn" data-act="insPaySheet">I paid the insurance bill</button>`);
    // trip
    const trip = S.goals.trip, tripTot = goalTotal('trip');
    const trNow = activeTrip(), trNext = tripSorted().find((x) => x.start > t);
    h += goalCard('trip', (trip.target ? `<p class="big ${tripTot < 0 ? 'r' : ''}">${fmPot(tripTot)} <span class="muted med">of ${fm(trip.target)}</span></p>${bar(tripTot / trip.target, 'b')}` : `<p class="big ${tripTot < 0 ? 'r' : ''}">${fmPot(tripTot)}</p><p class="muted">Set a target in Edit if you want a progress bar.</p>`) +
      `<p class="muted small mt8">${trNow ? 'On a trip now: ' + esc(trNow.name) + '.' : trNext ? 'Next trip: ' + esc(trNext.name) + ', ' + C.shortDate(trNext.start) + '.' : 'Going somewhere? Trip mode gives you a daily budget.'}</p><button class="mt8 btn small" data-act="openMore" data-v="trip">Trip mode</button>`);
    // general
    h += goalCard('gen', `<p class="big ${goalTotal('gen') < 0 ? 'r' : ''}">${fmPot(goalTotal('gen'))}</p><p class="muted small">After one time purchases paid from savings${pulledTot() > 0 ? ' and ' + fm(pulledTot()) + ' pulled for short months' : ''}${coverTot() > 0 ? ' and ' + fm(coverTot()) + ' used to cover weeks' : ''}.${goalTotal('gen') < 0 ? ' To fix below zero, tap Add and enter what you already had in savings.' : ''}</p>`);
    return h;
  }
  function goalCard(k, inner) {
    return card(S.goals[k].name, inner + `<div class="btns"><button class="btn small" data-act="contrib" data-k="${k}">Add</button><button class="btn small" data-act="goalHist" data-k="${k}">History</button><button class="btn small" data-act="goalEdit" data-k="${k}">Edit</button></div>`);
  }

  // ---------- MORE ----------
  // ---------- what's new ----------
  // The list lives in changelog.json in the repo, so every push updates it without changing the app code.
  let LOG = null, logBusy = false;
  // Only entries this person can see count, so a blank setup never gets a New dot for Mahi only entries.
  const logVisible = (x) => mahi() || (x.items || []).some((i) => i.who !== 'mahi');
  const logTop = () => { const l = LOG ? LOG.filter(logVisible) : []; return l.length ? Math.max(...l.map((x) => x.v || 0)) : 0; };
  const logUnread = () => !!(S && LOG && logTop() > (S.logSeen || 0));
  async function loadLog(rerender) {
    if (logBusy) return; logBusy = true;
    try {
      let res;
      try { res = await fetch('changelog.json', { cache: 'no-store' }); } catch (e) { res = await caches.match('changelog.json'); }
      if (res && res.ok) { const j = await res.json(); if (Array.isArray(j)) { const had = logTop(); LOG = j; if (S && !S.setupDone && !S.expenses.length && logTop() > (S.logSeen || 0)) { S.logSeen = logTop(); save(); } if (rerender || logTop() !== had) render(); } }
    } catch (e) {}
    logBusy = false;
  }
  const LOG_TYPES = { new: ['New', 'g'], fix: ['Fix', 'y'], change: ['Change', 'b'] };
  function LogView() {
    let h = back() + `<h1 class="title">What's new</h1><div class="sub">Every update, newest first</div>`;
    if (!LOG) { loadLog(true); return h + card('', '<p class="muted">Loading the list. You need internet the first time.</p>'); }
    const seen = S.logSeen || 0;
    h += LOG.slice().filter((x) => mahi() || (x.items || []).some((i) => i.who !== 'mahi')).sort((a, b) => (b.v || 0) - (a.v || 0)).map((x) => card(C.longDate(x.date), `<p class="med">${esc((!mahi() && x.titleAll) || x.title || '')}${(x.v || 0) > seen ? '<span class="pill b">New</span>' : ''}</p>` +
      (x.items || []).filter((i) => mahi() || i.who !== 'mahi').map((i) => { const t = LOG_TYPES[i.type] || LOG_TYPES.change; return `<div class="logrow"><span class="pill ${t[1]}">${t[0]}</span><span>${esc(i.text || '')}</span></div>`; }).join(''))).join('');
    if (logTop() > seen) { S.logSeen = logTop(); save(); }
    return h;
  }
  // ---------- how to use this app ----------
  const GUIDE = [
    ['Your weekly money', 'The ring on Home is how much you have left to spend this week on everything that is not a bill: food, fun, shopping. Gas is not in it: gas is its own monthly amount. Haircuts and personal care are monthly too, unless you pick Pay for them out of my weekly money in Quick setup (Budget step). A new week starts every Sunday. Green means you are fine, yellow means slow down, red means you went over.', [['Open this week', 'weekDetail', {}]]],
    ['Log what you spend', 'Tap the blue plus button at the bottom. Type the amount, tap what it was for, and Save. That is it. More options has the date, which card you used, refunds, and buying for someone else. Forgot something last week? In Budget, tap Previous, then tap any purchase to fix it, or tap Add a purchase to that week.', [['Log something', 'add', {}]]],
    ['Payday', 'Every time you get paid, tap I got paid on Home and type the amount that landed in your account. The app shows where the paycheck should go. Logging every paycheck is what lets the app tell you if you came up short. Logged a wrong one? Budget, Month lists your paychecks, and Delete undoes it. Rather type one total for the month? Budget, Month, Set this month\'s income. If the paychecks you log add up to more than that, the app counts the paychecks.', [['I got paid', 'paycheck', {}], ['See this month', 'bview', { v: 'month', go: 1 }]]],
    ['Bills', 'Your monthly bills live in More, Recurring bills. Adding one there also adds it to your monthly budget, and changing or deleting it updates the budget too. Check a bill off when you pay it. If a bank import already brought in that charge, checking it off matches it, so it only counts once. Logging a bill yourself, like a haircut, checks it off too, and if it cost less than usual the difference counts as saved. Something small of the same type, like a tip, does not. Give each one a due day to get reminders. If something in your budget has no bill yet, Recurring bills lists it under In your budget, not a bill yet: tap Make it a bill, or Not a bill for things you log yourself like gas.', [['Recurring bills', 'openMore', { v: 'bills' }]]],
    ['Autopay bills', 'You do not have to find this setting. Home asks about each bill once: tap Yes, autopay if it comes out by itself. You can also open it in Recurring bills and tick Autopay. Subscriptions you add from More, Budget and income start on Autopay and get checked off right away if their day already passed this month. From then on the app checks it off for you every month: on its due day, or on the 1st if it has no due day. It counts as spent right away, so you never log it. If the bank charge shows up in an import, it is matched to the bill, so it only counts once. Skipped a month or cancelled it? Uncheck it for that month and the app leaves it off and does not call it late. Uncheck Autopay to stop it for good. If it autopays on a credit card, set Paid from to that card so the card balance is right.', [['Recurring bills', 'openMore', { v: 'bills' }]]],
    ['How your month adds up', 'Budget, Month, Month result shows the math. What you saved = the paychecks you logged that month, minus your bills (autopay ones count by themselves), minus everything you logged (gas, haircut, weekly money, and the rest). Spending less than the budget on gas or anything else counts as saved. A paycheck counts in the month it lands in your bank, even if the work was last month. It also shows a typical month: your usual income minus your whole budget, so you can see if this month was better or worse. A raise or a new price later never changes a month that is over. If a month cost more than you made, the 1st tells you to pull the difference from savings.', [['See this month', 'bview', { v: 'month', go: 1 }]]],
    ['The To do card', 'Home shows a To do card when something needs you: a paycheck to log, a bill past due, a refund you are waiting on, a backup. Tap the button to do it, or Later to hide it until tomorrow. If a payday really had no paycheck, tap No paycheck. The app keeps track so you do not have to.', []],
    ['Summer budget', 'Tap the School year or Summer tag under the date on Home to switch. In summer the app follows each paycheck until the next one instead of a weekly limit: what is left of it, spending money versus bills, where it went, and about how much you spend a week. Money you move to savings on payday comes out of what is left. Weeks have no limit then, so nothing you spend in summer shrinks your first weeks back at school. A switch starts with the week you make it. Past paychecks shows every earlier one. You can turn this off in Budget and income if you want the weekly limit back.', [['Budget and income', 'openMore', { v: 'budgetEdit' }]]],
    ['Card payoff', 'Turn on Card balances and payoff in Settings, Extras first. Then More, Card payoff. Give each credit card a plan: pay the full statement each month, or pay it off over a number of months (add the interest rate and minimum payment if you know them). Two weeks before the due day the app asks for your balance, compares it with last time, and tells you what to pay. If the balance went up, the payment goes up so you still finish on time. With more than one card, set what you can put toward cards each month. Minimums are paid first, then the plans, and extra goes to the highest interest card. The Card payoff line shows in your plan check.', [['Card payoff', 'openMore', { v: 'cardPayoff' }]]],
    ['Going over', 'If you spend more than your weekly money, next week starts with that much less. To spread it out instead, pick 2, 3, or 4 weeks under Pay it back over in Budget and income, under Rollover. A new choice starts with the current week, so past weeks keep the limits they had. Each week takes back an equal share, never more than half of your weekly money. Go over again and it spreads the new total out again, and anything that does not fit in those weeks is covered by your savings. If a week goes really bad, use Cover with savings on Home. General savings goes down by it, and it counts toward what you pull at the end of the month. A week that runs into a new month is split: what you overspent on days in the new month carries on, and the rest comes out of what last month saved. You can turn this off under Rollover too.', []],
    ['The 1st of the month', 'On the 1st, Home looks at last month: the paychecks you logged versus what the month really cost (your bills plus everything you logged). If you came up short, it tells you exactly how much to pull from savings. Tap I pulled it and General savings goes down by that much. Tapped it by mistake? In Goals, open History under General savings and tap Undo, or delete what a month left you, and Home asks again. Log something for last month after you closed it? Home works out the difference and tells you how much more to move, or how much to pull back. A month you have not closed out stays on Home until you do. If a bill was never checked off, it tells you, so the number is right.', [['See this month', 'bview', { v: 'month', go: 1 }]]],
    ['Refunds and returns', 'Returned something? Open that purchase and tick I returned this, waiting on the refund. Home reminds you until it comes back. When it does, tap It came and the money goes back where the purchase came from: your week, the trip fund, or what a friend owes you.', []],
    ['Paid from', 'Every purchase comes out of one place. Open More options when you log it and pick Paid from: My budget is the normal way. Savings is for a one time thing. Trip spending comes out of the trip fund. Household is ignored. Only one can be picked, so a purchase is never taken out of two places.', []],
    ['Paying for someone else', 'Turn on IOUs in Settings, Extras first. When you pay for a friend, open More options and tick Bought for someone else. It does not count against you, and it shows up in IOUs. If they never pay you back, tap Forgive.', [['Open IOUs', 'tab', { t: 'ious' }]]],
    ['Savings goals', 'The Goals tab has your savings goals, like a trip fund. On a trip, set Paid from to Trip spending in More options, or turn on Trip mode, so purchases come out of the trip fund, not your weekly money.', [['Open Goals', 'tab', { t: 'goals' }]]],
    ['Your bank statement', 'You can import transactions from your bank as a CSV file, or a screenshot. The app sorts them, skips duplicates, and lists money coming in unchecked so you only tick real refunds.', [['Import', 'openMore', { v: 'import' }]]],
    ['Change your numbers', 'To go through setup again, tap Run setup again at the bottom of More and pick Keep my numbers. Your income, weekly money, and bills are all in More, Budget and income. Plan check at the top shows if the plan works. A new weekly amount starts this week, and past weeks keep what they had.', [['Budget and income', 'openMore', { v: 'budgetEdit' }]]],
    ['Updates', 'The app looks for a new version by itself whenever you open it. When one is ready, it asks if you want to update. Tap Update, or Not now to wait. Your data is not touched. You can also check by hand in Settings.', [['Open Settings', 'settings', {}]]],
    ['Customize Home', 'Tap Customize this screen at the bottom of Home, or open it from More or Settings. Use the check box to show or hide a card, and Up and Down to move it. Put it back to the default order any time. It is saved in your backup.', [['Customize Home', 'openMore', { v: 'homeEdit' }]]],
    ['Gas fill ups', 'The Gas card on Home shows your last fill up and how many days ago it was. Tap Every fill up to see each one with the date you got gas, how long after the one before, and when you added the entry. Tap any of them to fix it. When you log or edit gas, the day you got gas is right at the top with Today, Yesterday, and a few days back, so a fill up you log late still counts on the right day. Wrong day on your last one? Tap Wrong day? Change it on the Gas card, or Change the date under Last fill up. Entries from before this update do not have an added time.', [['Every fill up', 'openMore', { v: 'gas' }]]],
    ['Look and feel', 'In Settings you can pick a theme, a font, and the text size. Pick Shuffle all, Shuffle light, or Shuffle dark to get a different theme every time you open the app. They only change this phone, never your data.', [['Open Settings', 'settings', {}]]],
    ['Extras', 'Settings has an Extras card with optional tools you can switch on. The app starts with just the basics: log spending, stay under your weekly money, and see what you saved or need to pull from savings each month. IOUs adds a tab for money people owe you. Card balances and payoff keeps balances up to date and plans card payoffs. Oil top offs reminds you to check the oil on a schedule you choose (on the day a check is due, a reminder pops up when you open the app and stays pinned at the top of Home until you log a check or a top off, or delete the car), logs each time you add some, and graphs how fast your car uses it. It works for any car, in quarts or liters, miles or kilometers. It shows up in More once it is on, and it is included in your backup.', [['Open Settings', 'settings', {}]]],
    ['Search your spending', 'Budget, History has a search box. Type a name, a store, or an amount. You can also pick a category, a date range or your own dates, the smallest and biggest amount, and the order. It shows how many it found and the total. Tap Clear search to start over.', [['Search', 'openMore', { v: 'search' }]]],
    ['Spending trends', 'Spending trends in More shows each month as a bar, for all spending or one category, over 6 or 12 months. Below that, every category is marked Up, Down, or Steady, comparing your last 3 months with the 3 before. It needs a few months of logging to say much.', [['Spending trends', 'openMore', { v: 'trends' }]]],
    ['Wishlist', 'Want to buy something? Add it to the Wishlist in More with its price and how long to wait. When the wait is over, the To do card asks if you still want it. Still want it shows if it fits this week or how long it takes to save for it. Skip it adds the price to money you did not spend. I bought it logs the purchase for you.', [['Wishlist', 'openMore', { v: 'wish' }]]],
    ['Yearly costs', 'For bills that come once a year, like registration or a yearly membership, open Yearly costs in More. Add the amount and due date, and the app tells you how much to set aside each month. Move that to savings and tap I set it aside. When you pay it, tap I paid it. It comes out of what you set aside, not your weekly money, and it moves to next year by itself. Logged it by mistake? Delete that payment and the old due date comes back.', [['Yearly costs', 'openMore', { v: 'yearly' }]]],
    ['Trip mode', 'Before a trip, open Trip mode in More, or from the trip fund on Goals, and set the dates and a budget. During the trip, Home shows what you can spend today, and new purchases count as trip spending from your trip fund, not your weekly money. For anything that is not part of the trip, open More options and set Paid from to My budget. After the trip, Home shows a recap.', [['Trip mode', 'openMore', { v: 'trip' }]]],
    ['Security: where your data lives', 'Everything you enter stays on this phone, inside this app. There is no account, no server, and no tracking, so nobody else can see your money, not even the person who made the app. The app never asks for bank logins, full card numbers, or account numbers. Cards only use a nickname and the last 4 digits.', [['Open Settings', 'settings', {}]]],
    ['Security: the lock and encryption', 'Your data is saved encrypted, which means it is scrambled and unreadable without the key. With a PIN, the key is made from your PIN, so the data cannot be opened without it. The app locks after 5 minutes in the background, and wrong guesses slow down. Face ID can unlock it instead of typing the PIN. If you skip the PIN, the data is still encrypted, but the key sits on the phone, so anyone holding your unlocked phone can open the app. Receipt photos are encrypted the same way.', [['Set or change the PIN', 'settings', {}]]],
    ['Security: backups and what can go wrong', 'A backup file is encrypted too. To restore it you need the PIN it was made with. A backup made with no PIN can be opened by anyone who has the file, so keep it somewhere private. If you forget your PIN, nobody can get the data back, so back up every week. Deleting the app or clearing Safari website data also erases it, and the backup is the only way back.', [['Back up now', 'exportBackup', {}]]],
    ['Security: when the app uses the internet', 'Only to get app updates and the What\'s new list. Reading a bank screenshot downloads a text reading tool the first time, but the picture itself is read on your phone and never sent anywhere. Your theme, font, and text size are saved on the phone without encryption, since they are not about your money.', []],
    ['Check my numbers', 'Settings and More have Check my numbers. It looks through everything for mistakes: a purchase taken out of two places, a paycheck or bill logged twice, an IOU paid back more than it was for, a fund below zero, or a purchase with a broken amount or date. Red means almost surely wrong. Yellow might be fine, so tap It is fine to hide it. If it finds something, the To do card on Home tells you.', [['Check my numbers', 'openMore', { v: 'check' }]]],
    ['Balance check', 'This shows up when Card balances and payoff is on in Settings, Extras. Once a month, open Balance check in More. Type what your bank app and card apps say right now. The app shows if it matches, and if not, lists the last two weeks on that account so you can find what is missing. Save uses the bank\'s numbers from then on.', [['Balance check', 'openMore', { v: 'reconcile' }]]],
    ['Back up', 'Your data only lives on this phone. Back up every week and save the file somewhere safe, like iCloud Drive or Google Drive. On a new phone, set the app up, then go to Settings and tap Restore backup.', [['Back up now', 'exportBackup', {}]]],
    ['Can I afford this?', 'Type a price and it shows how it would hit this week and this month before you buy. It is in More, and at the bottom of Home.', [['Try it', 'openMore', { v: 'afford' }]]]
  ];
  function GuideView() {
    return back() + `<h1 class="title">How to use this app</h1><div class="sub">Short answers. Tap a button to jump there.</div>` +
      `<button class="mb16 btn primary" data-act="tour">Show the quick tour again</button>` +
      GUIDE.map((g) => card(g[0], `<p>${g[1]}</p>${g[2].length ? `<div class="btns">${g[2].map((b) => `<button class="btn small" data-act="${b[1]}" ${Object.entries(b[2]).map(([k, v]) => `data-${k}="${v}"`).join(' ')}>${b[0]}</button>`).join('')}</div>` : ''}`)).join('');
  }
  // Short welcome tour shown once after setup.
  const TOUR = [
    ['Your weekly money', 'The ring on Home shows what you can still spend this week on food, fun, and everything that is not a bill. It resets every Sunday.'],
    ['Log as you go', 'Tap the blue plus at the bottom right after you buy something. Amount, what it was for, Save. Takes five seconds.'],
    ['Log every paycheck', 'Tap I got paid on Home each payday. That is how the app knows if a month came up short and how much to pull from savings.'],
    ['Check the To do card', 'When something needs you, Home shows it in a To do card. Tap the button and the app does the math.'],
    ['Help is always here', 'Tap the blue Help button at the top of Home any time for a short guide to every feature.']
  ];
  function tour() {
    if (!S) return; ui.tourI = ui.tourI || 0; const i = ui.tourI, x = TOUR[i];
    openSheet(`<p class="label">${i + 1} of ${TOUR.length}</p><h2>${x[0]}</h2><p class="mt8">${x[1]}</p><div class="btns mt"><button class="btn" data-act="tourEnd">${i === TOUR.length - 1 ? 'Close' : 'Skip'}</button><button class="btn primary" data-act="${i === TOUR.length - 1 ? 'tourEnd' : 'tourNext'}">${i === TOUR.length - 1 ? 'Got it' : 'Next'}</button></div>`);
  }
  function More() {
    const v = ui.more;
    if (v === 'bills') return BillsView();
    if (v === 'household') return HouseholdView();
    if (v === 'cards') return CardsView();
    if (v === 'cardPayoff') return CardPayoffView();
    if (v === 'import') return ImportView();
    if (v === 'afford') return AffordView();
    if (v === 'recap') return RecapView();
    if (v === 'budgetEdit') return BudgetEditView();
    if (v === 'rules') return RulesView();
    if (v === 'security') return SecurityView();
    if (v === 'gas') return GasView();
    if (v === 'homeEdit') return HomeEditView();
    if (v === 'bank') return BankView();
    if (v === 'log') return LogView();
    if (v === 'guide') return GuideView();
    if (v === 'oil' && extraOn('oil')) return OilView();
    if (v === 'trends') return TrendsView();
    if (v === 'check') return CheckView();
    if (v === 'reconcile') return ReconcileView();
    if (v === 'wish') return WishView();
    if (v === 'yearly') return YearlyView();
    if (v === 'trip') return TripView();
    const rows = [['guide', 'How to use this app'], ['log', "What's new"], ['bills', 'Recurring bills'], ['yearly', 'Yearly costs'], ['household', mahi() ? "Dad's household bills" : 'Household bills'], ['cards', 'Cards and balances'], ['cardPayoff', 'Card payoff'], ['gas', 'Gas fill ups'], ['trip', 'Trip mode'], ['wish', 'Wishlist'], ['import', 'Import transactions'], ['afford', 'Can I afford this?'], ['check', 'Check my numbers'], ['reconcile', 'Balance check'], ['search', 'Search spending'], ['recap', 'Weekly and monthly reports'], ['trends', 'Spending trends'], ['budgetEdit', 'Budget and income'], ['homeEdit', 'Customize Home screen'], ['rules', 'Category rules'], ['security', 'Settings: theme, text size, PIN, backup'], ['bank', 'Automatic bank connection']];
    if (extraOn('oil')) rows.splice(rows.length - 2, 0, ['oil', 'Oil top offs']);
    if (!extraOn('cards')) for (let i = rows.length - 1; i >= 0; i--) if (['cards', 'cardPayoff', 'reconcile'].includes(rows[i][0])) rows.splice(i, 1);
    return `<div class="head"><h1 class="title">More</h1></div><div class="sub">Tools and settings</div>` + card('', `<div class="menu">${rows.map((r) => `<button class="mrow" data-act="openMore" data-v="${r[0]}"><span>${r[1]}${r[0] === 'log' && logUnread() ? '<span class="pill b">New</span>' : ''}</span><span class="chev">&rsaquo;</span></button>`).join('')}</div>`) + card('', '<button class="btn" data-act="paycheck">I got paid: plan this paycheck</button><button class="mt btn" data-act="quickSetup">Run setup again</button>');
  }

  function HomeEditView() {
    const lay = homeLayout(), n = lay.order.length;
    return `<button class="back" data-act="homeEditBack">Back</button><h1 class="title">Customize Home</h1><div class="sub">Choose what shows on Home and in what order</div>` +
      card('Home cards', lay.order.map((id, i) => `<div class="item row"><label class="f1 check"><input type="checkbox" data-act="homeShow" data-id="${id}" ${lay.hidden.has(id) ? '' : 'checked'}><span><span class="t">${esc(HOME_NAMES[id][0])}</span><br><span class="muted small">${esc(HOME_NAMES[id][1])}</span></span></label><div class="row g8"><button class="btn small" data-act="homeMove" data-id="${id}" data-d="-1" aria-label="Move ${esc(HOME_NAMES[id][0])} up" ${i === 0 ? 'disabled' : ''}>Up</button><button class="btn small" data-act="homeMove" data-id="${id}" data-d="1" aria-label="Move ${esc(HOME_NAMES[id][0])} down" ${i === n - 1 ? 'disabled' : ''}>Down</button></div></div>`).join('') + '<p class="muted small mt8">Checked cards show on Home, from the top down. Some cards only appear when they have something to say. If you hide To do reminders, you will not see paycheck, bill, or backup reminders on Home.</p>') +
      card('', '<button class="btn" data-act="homeReset">Put it back to the default order</button>');
  }
  function BillsView() {
    const mk = ui.bmk || C.monthKey(C.today()), t = C.today();
    let h = back() + `<h1 class="title">Recurring bills</h1><div class="sub">Check a bill to count it as spent. Autopay bills check themselves off.</div>` + monthNav(mk, 'bnav');
    h += card('Bills', S.bills.map((b) => {
      const paid = billPaid(b, mk), due = b.day ? dueDate(mk, b.day) : null, late = billLate(b, mk, t);
      return `<div class="item row"><label class="f1 check"><input type="checkbox" data-act="billPaid" data-id="${b.id}" ${paid ? 'checked' : ''}><span><span class="t ${late ? 'r' : ''}">${esc(b.name)}</span>${b.auto ? '<span class="pill g">Autopay</span>' : ''}<br><span class="muted small">${fm(b.amount)}, ${due ? 'due ' + C.shortDate(due) : b.auto ? 'counted on the 1st' : 'no due day set'}${acctOk(b.account) && b.account !== chkId() ? ', on ' + esc(S.accounts.find((a) => a.id === b.account).name) : ''}${b.auto && billOff(b, mk) ? '. Left off this month' : ''}</span></span></label><button class="btn small" data-act="editBill" data-id="${b.id}">Edit</button></div>`;
    }).join('') || '<p class="muted">No bills yet.</p>');
    h += `<button class="mb16 btn primary" data-act="addBill">Add a bill</button>`;
    const nbc = noBillCats();
    if (nbc.length) h += card('In your budget, not a bill yet', `<p class="muted">These have money planned every month but no bill, so nothing checks them off. Make one a bill if it is the same each month. Tap Not a bill for things you log yourself, like gas.</p>` + nbc.map((c) => `<div class="item"><div class="row"><span class="t">${esc(c.name)}</span><b>${fm(budgetOf().amounts[c.id])}</b></div><div class="btns"><button class="btn small primary" data-act="nbMake" data-id="${c.id}">Make it a bill</button><button class="btn small" data-act="nbSkip" data-id="${c.id}">Not a bill</button></div></div>`).join(''));
    const mon = sum(S.bills, (b) => b.amount), subs = S.bills.filter((b) => b.cat === 'subs');
    if (S.bills.length) h += card('Yearly cost', `<p class="big">${fm(mon * 12)} <span class="muted med">a year</span></p><p class="muted">${fm(mon)} a month across ${S.bills.length} bill${S.bills.length === 1 ? '' : 's'}.${subs.length ? ' Subscriptions alone cost ' + fm(sum(subs, (b) => b.amount) * 12) + ' a year.' : ''}</p>`);
    if (subs.length) h += card('Subscription check', subs.map((b) => {
      const due = !b.reviewed || C.daysBetween(b.reviewed, t) >= SUB_DAYS, lp = lastPaid(b);
      return `<div class="item"><div class="row"><span class="t">${esc(b.name)}</span><b>${fm(b.amount * 12)}<span class="muted small"> a year</span></b></div><div class="muted small">${lp ? 'Last marked paid ' + C.shortDate(lp) : 'Never marked paid'}${b.reviewed ? '. Checked ' + C.shortDate(b.reviewed) : ''}</div>${due ? `<p class="mt8 med">Still using it?</p><div class="btns"><button class="btn small" data-act="subKeep" data-id="${b.id}">Keep it</button><button class="btn small danger" data-act="subCancel" data-id="${b.id}">I cancelled it</button></div>` : ''}</div>`;
    }).join('') + '<p class="muted small mt8">Each one asks again every 3 months, so nothing renews without you noticing.</p>');
    const nd = S.bills.filter((b) => !b.day).length;
    h += card('Reminders on your calendar', `<p class="muted">Adds each bill with a due day to your phone calendar as a monthly event, with an alert at 9 AM the day before. It also adds a weekly Sunday check in, a monthly close out on the 1st${S.goals.ins.due ? ', your insurance due date' : ''}${yrActive().length ? ', and your yearly costs with an alert a week before' : ''}.</p>${nd ? `<p class="small y">${nd} bill${nd === 1 ? ' has' : 's have'} no due day and will be left out. Tap Edit to add one.</p>` : ''}<div class="btns"><button class="btn primary" data-act="icsOpen">Add to Calendar</button><button class="btn" data-act="icsShare">Share file</button></div><p class="muted small mt8">If you change a due day later, add them again and delete the old events.</p>`);
    return h;
  }

  function HouseholdView() {
    const items = S.household.items, total = sum(items, (i) => i.amount), t = C.monthKey(C.today());
    let h = back() + `<h1 class="title">${mahi() ? "Dad's bills" : 'Household bills'}</h1><div class="sub">Pass through only. Tag any charge as Household when you add it.</div>`;
    h += card('Monthly bills', items.map((it, i) => `<div class="item"><div class="g8 two row"><input type="text" data-path="household.items.${i}.name" data-t="s" value="${esc(it.name)}"><input class="w120" type="text" inputmode="decimal" data-path="household.items.${i}.amount" data-t="n" data-re="1" value="${it.amount}"></div><button class="mt8 btn small danger" data-act="delHh" data-i="${i}">Remove</button></div>`).join('') + `<div class="mt12 row"><b>Total</b><b>${fm(total)}</b></div><button class="mt btn" data-act="addHh">Add a bill</button>`);
    const months = [0, 1, 2, 3, 4, 5].map((n) => C.shiftMonthKey(t, -n));
    h += card(mahi() ? "Dad's deposit by month" : 'Deposit received by month', months.map((mk) => {
      const dep = S.household.deposits[mk];
      let st = '<span class="pill">No deposit logged</span>';
      if (dep > 0) st = dep + 0.004 >= total ? '<span class="pill g">Covered</span>' : `<span class="pill r">Short ${fm(total - dep)}</span>`;
      return `<div class="item"><div class="row"><span class="t">${C.monthName(mk)}</span>${st}</div><input class="mt8" type="text" inputmode="decimal" placeholder="Deposit amount" data-path="household.deposits.${mk}" data-t="n" data-re="1" value="${dep || ''}"></div>`;
    }).join(''));
    return h;
  }

  // ---------- credit card payoff ----------
  // A card can have a plan: pay the statement in full, or pay it off over a number of months. On its due day the app asks for
  // the balance, compares it with last time, and works out what to pay. Several cards share one monthly card budget.
  const monthsApart = (x, y) => (+y.slice(0, 4) - +x.slice(0, 4)) * 12 + (+y.slice(5, 7) - +x.slice(5, 7));
  const lastCheck = (a) => { const h = (a.hist || []).slice().sort((x, y) => (x.mk < y.mk ? -1 : 1)); return h.length ? h[h.length - 1] : null; };
  // The payment that clears bal in n months at an APR of apr percent.
  function payFor(bal, apr, n) {
    n = Math.max(1, Math.round(n)); if (!(bal > 0)) return 0;
    const r = (apr || 0) / 1200; return C.round2(r ? bal * r / (1 - Math.pow(1 + r, -n)) : bal / n);
  }
  // How many months paying pay a month takes to clear bal, or null if it never does.
  function monthsAt(bal, apr, pay) {
    if (!(bal > 0)) return 0; if (!(pay > 0)) return null;
    const r = (apr || 0) / 1200; if (!r) return Math.ceil(bal / pay - 1e-9);
    if (pay <= bal * r + 0.005) return null;
    return Math.ceil(-Math.log(1 - bal * r / pay) / Math.log(1 + r) - 1e-9);
  }
  const monthsLeft = (a, mk) => Math.max(1, (a.payMonths || 1) - monthsApart(a.payStart || mk, mk));
  function cardPlanRows(mk) {
    mk = mk || C.monthKey(C.today());
    const rows = S.accounts.filter((a) => a.type === 'card' && a.plan === 'payoff' && a.balance > 0).map((a) => {
      const ml = monthsLeft(a, mk), req = payFor(a.balance, a.apr, ml);
      return { a, bal: a.balance, ml, req, min: Math.min(a.balance, a.minPay || 0), pay: 0 };
    });
    const need = C.round2(sum(rows, (r) => r.req)), mins = C.round2(sum(rows, (r) => r.min)), avail = S.cardBudget > 0 ? C.round2(S.cardBudget) : need;
    let left = avail;
    const byApr = rows.slice().sort((x, y) => (y.a.apr || 0) - (x.a.apr || 0));
    const give = (cap) => byApr.forEach((r) => { const x = Math.max(0, Math.min(cap(r), left)); r.pay = C.round2(r.pay + x); left = C.round2(left - x); });
    give((r) => r.min);                       // minimums first, so nothing goes late
    give((r) => r.req - r.pay);               // then each plan payment, highest interest first
    give((r) => r.bal - r.pay);               // then extra, highest interest first
    rows.forEach((r) => { r.mo = monthsAt(r.bal, r.a.apr, r.pay); });
    return { rows, need, mins, avail, short: C.round2(Math.max(0, need - avail)), total: C.round2(sum(rows, (r) => r.pay)) };
  }
  const cardPayoffTotal = () => (extraOn('cards') ? cardPlanRows().total : 0);
  // The payment a card is working toward: this month's until you have answered for it, then next month's.
  function cardNextDue(a) {
    const mk = C.monthKey(C.today()), lc = lastCheck(a), dm = lc && lc.mk >= mk ? C.shiftMonthKey(mk, 1) : mk;
    return { dm, date: dueDate(dm, a.dueDay || 1) };
  }
  // The monthly plan after card payoff: what is left to save.
  function cardImpact() {
    const m = S.mode, inc = incomeOf(m), sp = plannedSpend(), sv = plannedSavings(), cp = cardPayoffTotal(), left = C.round2(inc - sp - sv - cp);
    return { inc, sp, sv, cp, left, saved: C.round2(sv + left) };
  }
  const impactLine = (im) => im.left < 0 ? `<p class="small r">After this, your plan is over by ${fm(-im.left)} a month. Lower your card budget, your savings, or your spending.</p>` : `<p class="small g">After paying your cards you still save about ${fm(im.saved)} a month.</p>`;
  function CardPayoffView() {
    const cards = S.accounts.filter((a) => a.type === 'card'), mk = C.monthKey(C.today()), pl = cardPlanRows(mk);
    let h = back() + `<h1 class="title">Card payoff</h1><div class="sub">Pay cards down in a set number of months</div>`;
    if (!cards.length) return h + card('', '<p class="muted">Add a credit card in Cards and balances first.</p><button class="btn" data-act="openMore" data-v="cards">Cards and balances</button>');
    h += card('How it works', '<p class="muted small">Pick a plan for each card. On its due day the app asks for your balance, compares it with last time, and tells you what to pay. If the balance went up, the payment goes up so you still finish on time. The Card payoff line in your plan check uses these payments.</p>');
    h += cards.map((a) => {
      const r = pl.rows.find((x) => x.a.id === a.id), lc = lastCheck(a);
      const note = a.plan === 'payoff' ? (a.balance > 0 ? (r ? `<p>Pay <b>${fm(r.pay)}</b> this month. ${r.ml} month${r.ml === 1 ? '' : 's'} left in your plan${r.mo ? ', done around ' + C.monthName(C.shiftMonthKey(mk, r.mo)) : ''}.</p>${r.pay < r.req - 0.005 ? `<p class="small y">That is less than the ${fm(r.req)} the plan needs${r.mo ? ', so it takes ' + r.mo + ' months' : ', so it never pays off'}.</p>` : ''}` : '') : '<p class="g">Paid off.</p>') : a.plan === 'full' ? '<p class="muted small">You pay the full statement each month.</p>' : '<p class="muted small">No plan yet.</p>';
      const hist = (a.hist || []).slice().sort((x, y) => (x.mk < y.mk ? 1 : -1)).slice(0, 4);
      return card(esc(a.name) + (a.last4 ? ' ' + esc(a.last4) : ''), `<div class="row"><span>Balance</span><b>${fm(a.balance || 0)}</b></div>${a.apr ? `<div class="row"><span>Interest rate</span><b>${a.apr}%</b></div>` : ''}${a.dueDay ? `<div class="row"><span>Due day</span><b>${a.dueDay}</b></div>` : ''}${note}<div class="btns"><button class="btn" data-act="cardPlan" data-id="${a.id}">${a.plan ? 'Edit plan' : 'Set a plan'}</button>${a.plan ? `<button class="btn" data-act="cardCheck" data-id="${a.id}">Check in now</button>` : ''}</div>${hist.length ? '<p class="label mt">Past check ins</p>' + hist.map((x, i) => { const nx = hist[i + 1], d = nx ? C.round2(x.bal - nx.bal) : null; return `<div class="row item"><span>${C.monthName(x.mk)}</span><b>${fm(x.bal)}${d === null ? '' : ` <span class="small ${d > 0 ? 'r' : 'g'}">${d > 0 ? 'up ' : 'down '}${fm(Math.abs(d))}</span>`}</b></div>`; }).join('') : ''}`);
    }).join('');
    if (pl.rows.length) {
      h += card('Your card budget', `<label class="f">What you can put toward cards each month</label><input type="text" inputmode="decimal" data-path="cardBudget" data-t="n" data-re="1" value="${S.cardBudget || ''}" placeholder="${fm(pl.need)}"><p class="muted small">Leave it empty to use exactly what the plans need. Minimums are paid first, then the plans, and anything extra goes to the card with the highest interest. It covers all your cards at once.</p><div class="row mt8"><span>Plans need</span><b>${fm(pl.need)}</b></div><div class="row"><span>You put in</span><b>${fm(pl.avail)}</b></div>${pl.short > 0 ? `<p class="small r">${fm(pl.short)} short of the plans, so some cards take longer.</p>` : pl.avail > pl.need ? `<p class="small g">${fm(pl.avail - pl.need)} extra, so you finish sooner.</p>` : ''}${pl.avail < pl.mins - 0.005 ? `<p class="small r">That is less than your minimum payments of ${fm(pl.mins)}.</p>` : ''}<div class="row mt8"><span>Counts in your plan check</span><b>${fm(pl.total)}</b></div>`);
    }
    return h;
  }
  function cardPlanSheet(id) {
    const a = S.accounts.find((x) => x.id === id); if (!a) return;
    const o = (v, label) => `<option value="${v}" ${(a.plan || '') === v ? 'selected' : ''}>${label}</option>`;
    openSheet(`<h2>${esc(a.name)} plan</h2><form data-form="cardplan"><input type="hidden" name="id" value="${a.id}"><label class="f">How you pay it</label><select name="plan">${o('', 'No plan')}${o('full', 'Pay the full statement each month')}${o('payoff', 'Pay it off over a number of months')}</select><label class="f">Months to pay it off</label><input type="number" name="months" min="1" max="120" value="${a.payMonths || 12}"><label class="f">Interest rate (APR) percent</label><input type="text" inputmode="decimal" name="apr" value="${a.apr || ''}" placeholder="Optional, like 24.99"><label class="f">Minimum payment</label><input type="text" inputmode="decimal" name="minPay" value="${a.minPay || ''}" placeholder="From your statement"><label class="f">Payment due day of the month</label><input type="number" name="dueDay" min="1" max="31" value="${a.dueDay || ''}" placeholder="1 to 31"><p class="muted small">Months, interest, and minimum only matter for paying it off over time. The due day is when the app asks for your balance.</p><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
  }
  function cardCheckSheet(id) {
    const a = S.accounts.find((x) => x.id === id); if (!a) return;
    openSheet(`<h2>${esc(a.name)} balance</h2><p class="muted">${a.plan === 'full' ? 'The statement balance you need to pay.' : 'What the card owes right now, from your bank or card app.'}</p><form data-form="cardcheck"><input type="hidden" name="id" value="${a.id}"><input type="hidden" name="dm" value="${cardNextDue(a).dm}"><label class="f">${a.plan === 'full' ? 'Statement balance' : 'Balance'}</label><input class="amount" type="text" inputmode="decimal" name="balance" value="${(a.balance || 0).toFixed(2)}" autocomplete="off">${a.plan === 'payoff' ? `<label class="f">Minimum payment</label><input type="text" inputmode="decimal" name="min" value="${a.minPay || ''}" placeholder="Optional">` : ''}<div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
  }
  // What to do after a check in: how it changed since last time and what to pay now.
  function cardResult(id, prev) {
    const a = S.accounts.find((x) => x.id === id); if (!a) return;
    const bal = a.balance || 0, mk = C.monthKey(C.today()); let h = '';
    if (a.plan === 'full') {
      const pool = payPool();
      h = `<p class="big">${fm(bal)}</p><p class="muted">Pay this in full by the due date so there is no interest.</p>` + (bal <= 0 ? '<p class="g">Nothing to pay.</p>' : pool < bal ? `<p class="r">${payName()} has ${fmPot(pool)}, so you are short ${fm(bal - pool)}.</p>` : `<p class="g">${payName()} has ${fm(pool)}, enough to cover it.</p>`) + `<div class="btns"><button class="btn" data-act="closeSheet">Later</button>${bal > 0 ? `<button class="btn primary" data-act="payCard" data-id="${a.id}" data-amt="${bal}">I paid it</button>` : ''}</div>`;
    } else {
      const pl = cardPlanRows(mk), r = pl.rows.find((x) => x.a.id === a.id);
      if (!r) h = '<p class="g med">This card is paid off.</p><div class="btns"><button class="btn" data-act="closeSheet">Close</button></div>';
      else {
        let cmp = '';
        if (prev) {
          const paid = C.round2(sum((S.transfers || []).filter((x) => x.to === a.id && x.date >= prev.date), (x) => x.amount));
          const intr = C.round2(prev.bal * (a.apr || 0) / 1200), newc = C.round2(bal - (prev.bal + intr - paid)), ch = C.round2(bal - prev.bal);
          cmp = `<div class="row"><span>Last check in</span><b>${fm(prev.bal)}</b></div><div class="row"><span>Now</span><b>${fm(bal)}</b></div><p class="${ch > 0 ? 'r' : 'g'}">${ch === 0 ? 'No change.' : (ch > 0 ? 'Up ' : 'Down ') + fm(Math.abs(ch)) + ' since last time.'}</p>` + (paid > 0 ? `<p class="muted small">You paid ${fm(paid)} since then.</p>` : '') + (newc >= 1 ? `<p class="small y">About ${fm(newc)} of it is new spending${intr >= 1 ? ' on top of about ' + fm(intr) + ' interest' : ''}, so the payment is adjusted.</p>` : '') + (prev.req && Math.abs(prev.req - r.req) >= 0.5 ? `<p class="muted small">Plan payment was ${fm(prev.req)}, now ${fm(r.req)}.</p>` : '');
        }
        h = cmp + `<p class="big mt8">Pay ${fm(r.pay)}</p><p class="muted">${r.ml} month${r.ml === 1 ? '' : 's'} left in your plan${r.mo ? ', done around ' + C.monthName(C.shiftMonthKey(mk, r.mo)) : ''}.</p>` + (r.pay < r.req - 0.005 ? `<p class="small y">The plan needs ${fm(r.req)}. At ${fm(r.pay)} it takes ${r.mo ? r.mo + ' months' : 'forever, since it is barely more than the interest'}.</p>` : '') + impactLine(cardImpact()) + `<div class="btns"><button class="btn" data-act="closeSheet">Later</button><button class="btn primary" data-act="payCard" data-id="${a.id}" data-amt="${r.pay}">I paid it</button></div>`;
      }
    }
    openSheet(`<h2>${esc(a.name)}</h2>` + h);
  }
  function CardsView() {
    let h = back() + `<h1 class="title">Cards and balances</h1><div class="sub">Nickname and last 4 digits only</div>`;
    const owed = cardsOwed(), chk = payPool();
    if (owed > chk && owed > 0) h += card('Warning', `<p class="med r">Cards owe ${fm(owed)}</p><p>${payName()} has ${fmPot(chk)}. You are short ${fm(owed - chk)} before you pay them off.</p>`, 'warn');
    else if (owed > 0) h += card('Payoff check', `<p class="med g">${payName()} covers your cards</p><p class="muted">${fm(chk - owed)} to spare after ${fm(owed)} in card balances.</p>`);
    h += card('Pay cards off from', `<select data-path="paySource" data-re="1"><option value="checking" ${payType() === 'checking' ? 'selected' : ''}>Checking</option><option value="savings" ${payType() === 'savings' ? 'selected' : ''}>Savings</option></select>`);
    h += card('Automatic balances', `<label class="check"><input type="checkbox" data-act="toggleAutoBal" ${S.autoBal ? 'checked' : ''}>Update balances when I log purchases</label><p class="muted small">A purchase on a card adds to what it owes. A purchase on checking or savings takes it out.${S.autoBal && S.balSince ? ' Counting purchases dated ' + C.shortDate(S.balSince) + ' or later.' : ''} Compare with your bank now and then and fix any balance below.</p>`);
    h += card('Balances', S.accounts.map((a, i) => `<div class="item"><div class="row"><span class="t">${esc(a.name)}${a.last4 ? ' ending ' + esc(a.last4) : ''}<span class="pill">${a.type === 'card' ? 'Card' : a.type === 'savings' ? 'Savings' : 'Checking'}</span></span><button class="btn small" data-act="editAcct" data-id="${a.id}">Edit</button></div><input class="mt8" type="text" inputmode="decimal" placeholder="Balance" data-path="accounts.${i}.balance" data-t="n" data-re="1" value="${a.balance || ''}">${a.type === 'card' && a.balance > 0 ? `<button class="mt8 btn small" data-act="payCard" data-id="${a.id}">I paid this card</button>` : ''}</div>`).join(''));
    const tr = (S.transfers || []).slice(-3).reverse();
    if (tr.length) h += card('Recent card payments', tr.map((x) => { const to = S.accounts.find((a) => a.id === x.to), fr = S.accounts.find((a) => a.id === x.from); return `<div class="row item"><span>${C.shortDate(x.date)}, ${esc(to ? to.name : 'Card')} from ${esc(fr ? fr.name : 'account')}</span><b>${fm(x.amount)}</b></div>`; }).join(''));
    h += `<button class="btn primary" data-act="addAcct">Add a card or account</button>`;
    return h;
  }

  function RulesView() {
    let h = back() + `<h1 class="title">Category rules</h1><div class="sub">Used by imports. First match wins.</div>`;
    h += card('Rules', S.rules.map((r, i) => `<div class="item row"><span><b>${esc(r.match)}</b> goes to ${esc(catName(r.cat))}</span><button class="btn small danger" data-act="delRule" data-i="${i}">Delete</button></div>`).join('') || '<p class="muted">No rules yet.</p>');
    h += card('Add a rule', `<form data-form="rule"><label class="f">Merchant contains</label><input type="text" name="match" autocomplete="off" required><label class="f">Category</label><select name="cat">${catOpts('')}</select><div class="btns"><button class="btn primary" type="submit">Add rule</button></div></form>`);
    return h;
  }

  function BudgetEditView() {
    const m = S.mode, b = budgetOf();
    let h = back() + `<h1 class="title">Budget and income</h1><div class="sub">Your income, bills, and weekly money</div>`;
    h += `<p class="label">Budget you are on right now</p><div class="seg"><button class="${m === 'school' ? 'on' : ''}" data-act="mode" data-m="school">School year</button><button class="${m === 'summer' ? 'on' : ''}" data-act="mode" data-m="summer">Summer</button></div><p class="muted small mb14">Switch when school ends or summer starts. Everything below is the ${m === 'school' ? 'school year' : 'summer'} budget.</p>`;
    const cpay = cardPayoffTotal(), inc = incomeOf(m), sp = plannedSpend(), sv = plannedSavings(), left = C.round2(inc - sp - sv - cpay);
    h += card('Plan check, about a month', `<div class="row"><span>Income</span><b>${fm(inc)}</b></div><div class="row"><span>Spending</span><b>${fm(sp)}</b></div><div class="row"><span>Savings</span><b>${fm(sv)}</b></div>${cpay > 0 ? `<div class="row"><span>Card payoff</span><b>${fm(cpay)}</b></div>` : ''}<div class="row"><span>${left < 0 ? 'Over plan by' : 'Left over to savings'}</span><b class="${left < 0 ? 'r' : left === 0 ? 'g' : ''}">${fm(left)}</b></div>`);
    if (m === 'school') h += card('Income', `<label class="f">Monthly paycheck income</label><input type="text" inputmode="decimal" data-path="budget.school.income" data-t="n" data-re="1" value="${b.income}"><label class="f">How often you get paid</label><select data-path="payFreq" data-t="s" data-re="1">${FREQS.map((o) => `<option value="${o[0]}" ${S.payFreq === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><p class="muted small">Bonus money like tips is logged separately and never counted as income.</p>`);
    else h += card(mahi() ? 'Toyota co op pay' : 'Summer job pay', `<label class="f">Pay per check</label><input type="text" inputmode="decimal" data-path="budget.summer.pay" data-t="n" data-re="1" value="${b.pay || ''}"><label class="f">How often</label><select data-path="budget.summer.freq" data-t="s" data-re="1">${[['weekly', 'Weekly'], ['biweekly', 'Every two weeks'], ['semimonthly', 'Twice a month'], ['monthly', 'Monthly']].map((o) => `<option value="${o[0]}" ${b.freq === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><p class="muted">About ${fm(incomeOf('summer'))} a month.</p>`);
    if (m === 'summer') h += card('Summer tracking', `<label class="check"><input type="checkbox" data-act="toggleSummerPay" ${S.summerByPay !== false ? 'checked' : ''}>Follow each paycheck instead of a weekly limit</label><p class="muted small">On, Home shows where each paycheck goes until the next one, with no hard weekly limit. Off, summer uses the weekly limit below, like the school year.</p>`);
    h += card('Weekly spending money', `<input type="text" inputmode="decimal" data-path="budget.${m}.foodWeek" data-t="n" data-re="1" value="${b.foodWeek}"><p class="muted small">One limit for food, shopping, and anything else that is not a bill. About ${fm(poolMonth(m))} a month.</p>`);
    h += card('Spending types', '<p class="muted small">The kinds of things your weekly money goes to. Rename them or add your own.</p>' + S.cats.map((c, i) => c.kind !== 'flex' ? '' : `<div class="g8 row mt8"><input type="text" data-path="cats.${i}.name" data-t="s" value="${esc(c.name)}">${c.id === 'other' || c.id === 'haircut' ? '' : `<button class="btn small danger" data-act="delType" data-id="${c.id}">Remove</button>`}</div>`).join('') + '<button class="mt btn" data-act="addType">Add a type</button>');
    h += card('Monthly bills and fixed costs', S.cats.map((c, i) => c.kind !== 'fixed' ? '' : c.custom
      ? `<div class="g8 row mt8"><input type="text" data-path="cats.${i}.name" data-t="s" data-re="1" value="${esc(c.name)}" aria-label="Name"><button class="btn small danger" data-act="delType" data-id="${c.id}">Remove</button></div><input type="text" class="mt8" inputmode="decimal" data-path="budget.${m}.amounts.${c.id}" data-t="n" data-re="1" value="${b.amounts[c.id] || 0}" aria-label="${esc(c.name)} amount">`
      : c.id === 'subs' ? subsBlock(b, m)
      : `<label class="f">${esc(c.name)}</label><input type="text" inputmode="decimal" data-path="budget.${m}.amounts.${c.id}" data-t="n" data-re="1" value="${b.amounts[c.id] || 0}">`).join('') +
      '<button class="mt btn" data-act="addFixed">Add a bill</button><p class="muted small mt8">For anything you pay every month, like Amazon Prime. It counts toward your monthly bills, not your weekly money.</p>');
    h += card('Time off planning', `<label class="check"><input type="checkbox" data-act="toggleTimeOff" ${S.timeOffOn ? 'checked' : ''}>Plan time off ahead of time</label><p class="muted small">Optional. Off, the app just works out on the 1st how much to pull from savings for last month. On, you can also set lower pay for a month ahead of time on Budget, Month.</p>`);
    h += card('Rollover', `<label class="check"><input type="checkbox" data-act="toggleRoll" ${S.rollover ? 'checked' : ''}>Roll unspent spending money into next week</label><p class="muted small">Up to one extra week's worth can carry over, inside the same month. What is left at the end of a month goes to savings.</p><label class="check mt8"><input type="checkbox" data-act="toggleOver" ${S.overCarry ? 'checked' : ''}>Take overspending out of next week</label><p class="muted small">${S.overCarry ? 'If you go over, next week starts with that much less. A big overspend keeps carrying until it is paid back.' : 'Going over does not carry, so a bad week never eats into the next one.'}</p>${S.overCarry ? `<label class="f mt8">Pay it back over</label><select data-path="overSpread" data-t="n" data-re="1">${[[1, 'Next week only'], [2, 'The next 2 weeks'], [3, 'The next 3 weeks'], [4, 'The next 4 weeks']].map((o) => `<option value="${o[0]}" ${(S.overSpread || 1) === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><p class="muted small">${(S.overSpread || 1) > 1 ? 'Each week takes back an equal share, never more than half of your weekly money. If you go over again, what you owe is spread out again. Anything that does not fit in those weeks is covered by your savings instead.' : 'Pick more weeks to spread an overspend out, so one bad week does not wipe out the next.'}</p>` + `<label class="check mt8"><input type="checkbox" data-act="toggleSettle" ${S.overSettle !== false ? 'checked' : ''}>Pay it off from month end savings</label><p class="muted small">When a new month starts, overspending you still owe comes out of last month's savings instead of your weeks. Only what savings cannot cover keeps carrying.</p><label class="check mt8"><input type="checkbox" data-act="toggleShort" ${S.shortFromSav !== false ? 'checked' : ''}>If a month comes up short, cover it all from savings</label><p class="muted small">On the 1st, the app tells you how much to pull from savings for last month, like when you missed a paycheck, and next month starts clean.</p>` : ''}`);
    const lo = LO();
    h += card('Savings tracker', `<p class="muted small">Whatever is left at the end of each month counts as saved.</p><label class="f">Start counting from</label><input type="month" data-path="leftover.start" data-t="s" data-re="1" value="${lo.start}"><label class="f">Already saved this year before that</label><input type="text" inputmode="decimal" data-path="leftover.before" data-t="n" data-re="1" value="${lo.before || ''}" placeholder="0">`);
    const labels = { mom: mahi() ? 'Paying back Mom' : 'Payback goal', gen: 'General savings', trip: 'Trip fund' };
    h += card('Monthly savings targets', Object.keys(b.savings).map((k) => `<label class="f">${labels[k] || k}</label><input type="text" inputmode="decimal" data-path="budget.${m}.savings.${k}" data-t="n" data-re="1" value="${b.savings[k]}">`).join(''));
    return h;
  }

  function AffordView() {
    return back() + `<h1 class="title">Can I afford this?</h1><div class="sub">See the impact before you buy</div>` + card('', `<form data-form="afford" data-live="afford"><label class="f">Price</label><input class="amount" type="text" inputmode="decimal" name="price" placeholder="0.00" autocomplete="off"><label class="f">Category</label><select name="cat">${S.cats.map((c) => `<option value="${c.id}" ${c.id === 'food' ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></form>`) + `<div id="affout"></div>`;
  }
  function affordHTML(price, cat) {
    if (!(price > 0)) return '';
    const t = C.today(), mk = C.monthKey(t), b = budgetOf(), ms = monthSpend(mk), ws = C.weekStart(t);
    const line = (label, left, after) => `<div class="item"><div class="t">${label}</div><div class="row"><span class="muted">Now</span><span>${fm(left)} ${left < 0 ? 'over' : 'left'}</span></div><div class="row"><span class="muted">After</span><b class="${after < 0 ? 'r' : after < price ? 'y' : 'g'}">${fm(after)} ${after < 0 ? 'over' : 'left'}</b></div></div>`;
    let out = '';
    if (isFlex(cat)) {
      const pp = byPay() ? payPeriods().pop() : null, l = byPay() ? (pp ? payLeft(pp) : null) : weekLeft(ws), wide = byPay() ? 'this paycheck' : 'this week';
      if (l !== null) out += line(byPay() ? 'This paycheck' : 'This week, spending money', l, l - price);
      const pl = monthPlan(mk) - monthFlex(mk);
      out += line('This month, spending money', pl, pl - price);
      const tl0 = C.round2(monthBudget(mk) - monthOut(mk));
      out += line('This month, whole budget', tl0, tl0 - price);
      const bad = (l !== null && l - price < 0) || pl - price < 0;
      return card('Impact', (bad ? '<p class="med r">That puts you over your spending money.</p>' : (l !== null && l - price < price ? `<p class="med y">It fits, but ${wide} gets tight.</p>` : '<p class="med g">It fits comfortably.</p>')) + out);
    }
    const cl = (b.amounts[cat] || 0) - (ms[cat] || 0);
    out += line('This month, ' + esc(catName(cat)), cl, cl - price);
    const tl = C.round2(monthBudget(mk) - monthOut(mk));
    out += line('This month, whole budget', tl, tl - price);
    const verdict = (cl - price < 0 || tl - price < 0) ? '<p class="med r">That puts you over budget.</p>' : (cl - price < price ? '<p class="med y">It fits, but it gets tight.</p>' : '<p class="med g">It fits comfortably.</p>');
    return card('Impact', verdict + out);
  }

  function RecapView() {
    const r = report(), isW = r.per === 'week', unit = isW ? 'week' : 'month';
    let h = back() + `<h1 class="title">Reports</h1><div class="sub">Everything you logged, by ${unit}</div>`;
    h += `<div class="seg"><button class="${isW ? 'on' : ''}" data-act="rper" data-v="week">Weekly</button><button class="${isW ? '' : 'on'}" data-act="rper" data-v="month">Monthly</button></div>`;
    h += `<div class="mb14 row"><button class="btn small" data-act="rnav" data-d="-1">Previous</button><div class="m0 med tc f1 navt">${esc(r.title)}</div><button class="btn small" data-act="rnav" data-d="1" ${r.future ? 'disabled' : ''}>Next</button></div>`;
    const trend = card(isW ? 'Last 8 weeks' : 'Last 6 months', trendHTML(r) + '<button class="mt8 btn small" data-act="openMore" data-v="trends">Long term trends by category</button>');
    if (!r.all.length) return h + card('', `<p class="muted">Nothing was logged this ${unit}.</p>`) + trend;

    const diff = C.round2(r.cmpTot - r.cmpPrev), pct = r.cmpPrev ? Math.round(Math.abs(diff) / r.cmpPrev * 100) : 0, nbw = r.billsIn ? ', not counting bills' : '';
    const cmp = !r.prevTot ? `Nothing was logged the ${unit} before.` : r.prevPartial ? 'Last month was only partly tracked, so there is nothing fair to compare yet.' : !r.cmpPrev ? `Only bills were logged the ${unit} before.` : Math.abs(diff) < 0.005 ? `Same as last ${unit}${nbw}.` : `${fm(diff)} ${diff > 0 ? 'more' : 'less'} than last ${unit}${nbw} (${pct}%).`;
    h += card('Total spent', `<p class="big">${fm(r.tot)}${r.plan ? ` <span class="muted med">of ${fm(r.plan)}</span>` : ''}</p>${r.plan ? bar(r.tot / r.plan, C.status(r.tot / r.plan)) : ''}<p class="${r.prevPartial ? 'muted' : diff > 0 && r.cmpPrev ? 'r' : diff < 0 && r.cmpPrev ? 'g' : 'muted'}">${cmp}</p>` +
      `<div class="row item"><span>Purchases</span><b>${r.list.filter((e) => e.amount > 0).length}</b></div>${r.refunds ? `<div class="row item"><span>Refunds</span><b class="g">${fm(r.refunds)} back</b></div>` : ''}<div class="row item"><span>Average per day</span><b>${fm(r.tot / r.days)}</b></div>` +
      (r.big ? `<div class="row item"><span>Biggest: ${esc(r.big.note || catName(r.big.cat))}</span><b>${fm(r.big.amount)}</b></div>` : ''));

    h += trend;
    if (isW) {
      const fw = weekLimit(r.from), fs = C.round2(sum(Object.keys(r.byCat).filter(isFlex), (k) => r.byCat[k]));
      if (noLimit(r.from)) h += card('Spending money', `<p class="big">${fm(fs)}</p><p class="muted">No weekly limit. In summer the app follows each paycheck instead.</p>`);
      else if (fw || budgetOf().foodWeek) h += card('Spending money', `<p class="big ${fs > fw ? 'r' : 'g'}">${fm(fs)} <span class="muted med">of ${fm(fw)}</span></p>${bar(fw > 0 ? fs / fw : 1, C.status(fw > 0 ? fs / fw : 1))}<p class="muted">${fs > fw ? fm(fs - fw) + ' over the weekly limit.' : fm(fw - fs) + ' under the weekly limit.'}</p>`);
    }

    const cats = Object.keys(r.byCat).sort((a, c) => r.byCat[c] - r.byCat[a]);
    h += card('By category', cats.map((k) => {
      const v = r.byCat[k], lim = isW ? 0 : budgetFor(C.monthKey(r.from)).amounts[k] || 0;
      const pc = lim ? v / lim : r.tot ? v / r.tot : 0;
      return `<div class="rline"><div class="row"><span>${esc(catName(k))}</span><b>${fmBack(v)}${lim ? ` <span class="muted small">of ${fm(lim)}</span>` : ''}</b></div>${bar(pc, lim ? C.status(pc) : 'b')}</div>`;
    }).join('') || '<p class="muted">No counted spending.</p>');

    const mx = Math.max(...r.buckets.map((b) => b.v), 0.01);
    h += card(isW ? 'Day by day' : 'Week by week', r.buckets.map((b) => `<div class="rline"><div class="row"><span>${esc(b.n)}</span><b>${fmBack(b.v)}</b></div>${bar(b.v / mx, 'b')}</div>`).join(''));

    if (r.top.length) h += card('Where it went', r.top.map((g) => `<div class="row item"><span>${esc(g.n)} <span class="muted small">${g.c}x</span></span><b>${fmBack(g.v)}</b></div>`).join(''));
    const accts = Object.keys(r.byAcct);
    if (accts.length > 1 || (accts.length && S.accounts.length > 1)) h += card('By account', accts.map((k) => `<div class="row item"><span>${esc(k)}</span><b>${fm(r.byAcct[k])}</b></div>`).join(''));

    const ex = [['Trip, paid from the trip fund', r.trip], ['Yearly costs, from what you set aside', r.yr], ['Insurance bill, paid from the fund', r.fund], ['Paid from savings', r.fromSav], ['Covered for others (IOUs)', r.others], ['Household bills', r.hh]].filter((x) => x[1] > 0);
    if (ex.length) h += card('Not counted in your budget', ex.map((x) => `<div class="row item"><span>${x[0]}</span><b>${fm(x[1])}</b></div>`).join(''));

    const sv = [['Paychecks', r.paid], ['Saved toward goals', r.saved], ['IOU payments back to you', r.iouIn]].filter((x) => x[1] > 0);
    if (sv.length || !isW) h += card('Money in', (sv.map((x) => `<div class="row item"><span>${x[0]}</span><b class="g">${fm(x[1])}</b></div>`).join('') || '<p class="muted">No savings or IOU payments logged.</p>') + (!isW && plannedSavings() ? `<p class="muted small mt8">Savings plan this month: ${fm(plannedSavings())}. ${r.saved >= plannedSavings() ? 'You hit it.' : fm(plannedSavings() - r.saved) + ' short.'}</p>` : ''));

    h += card('Everything logged', `<details class="rlist"><summary>Show all ${r.all.length} entries</summary>${r.all.slice().sort((a, c) => (c.date + c.id).localeCompare(a.date + a.id)).map((e) => `<div class="row item"><span>${C.shortDate(e.date)} · ${esc(e.note || catName(e.cat))}${counted(e) ? '' : ' <span class="muted small">not counted</span>'}</span><b>${fm(e.amount)}</b></div>`).join('')}</details>`);
    h += `<div class="btns"><button class="btn" data-act="shareReport">Share summary</button><button class="btn" data-act="csvReport">Save as CSV</button></div>`;
    return h;
  }

  // Builds the numbers for the weekly or monthly report.
  function report() {
    const per = ui.rper || 'week', t = C.today();
    let from, to, pFrom, pTo, title, buckets = [];
    if (per === 'week') {
      from = ui.rws || C.weekStart(t); to = C.addDays(from, 6);
      pFrom = C.addDays(from, -7); pTo = C.addDays(from, -1);
      title = C.shortDate(from) + ' to ' + C.shortDate(to);
      for (let i = 0; i < 7; i++) { const d = C.addDays(from, i); buckets.push({ n: C.parse(d).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }), a: d, b: d, v: 0 }); }
    } else {
      const mk = ui.rmk || C.monthKey(t);
      from = mk + '-01'; to = mk + '-' + pad(dim(mk));
      const pk = C.shiftMonthKey(mk, -1); pFrom = pk + '-01'; pTo = pk + '-' + pad(dim(pk));
      title = C.monthName(mk);
      for (let d = from; d <= to; d = C.addDays(d, 7)) { const e = C.addDays(d, 6) > to ? to : C.addDays(d, 6); buckets.push({ n: C.shortDate(d) + ' to ' + C.shortDate(e), a: d, b: e, v: 0 }); }
    }
    const inR = (d) => d >= from && d <= to;
    const all = S.expenses.filter((e) => inR(e.date));
    const list = all.filter(counted);
    const tot = spentIn(from, to);
    const prevList = S.expenses.filter((e) => counted(e) && e.date >= pFrom && e.date <= pTo);
    const prevTot = spentIn(pFrom, pTo);
    // Week to week, bills are left out of the comparison: most come out on the 1st, so the week with the 1st would always look huge.
    const nb = (l) => C.round2(sum(l.filter((e) => !e.billId), (e) => e.amount)), billsIn = per === 'week' && (list.some((e) => e.billId) || prevList.some((e) => e.billId));
    const byCat = {}, byAcct = {}, groups = {};
    list.forEach((e) => {
      byCat[e.cat] = (byCat[e.cat] || 0) + e.amount;
      const a = S.accounts.find((x) => x.id === e.account), an = a ? a.name + (a.last4 ? ' ' + a.last4 : '') : 'No account';
      byAcct[an] = (byAcct[an] || 0) + e.amount;
      const k = (e.note || catName(e.cat)).trim().toLowerCase();
      groups[k] = groups[k] || { n: e.note || catName(e.cat), v: 0, c: 0 }; groups[k].v += e.amount; groups[k].c++;
      const bk = buckets.find((b) => e.date >= b.a && e.date <= b.b); if (bk) bk.v += e.amount;
    });
    const end = to < t ? to : t;
    const days = Math.max(1, C.daysBetween(from, end) + 1);
    const saved = sum(Object.values(S.goals), (g) => sum(g.contribs.filter((c) => inR(c.date)), (c) => c.amount));
    const iouIn = sum(S.ious.filter((i) => i.dir === 'owedToMe'), (i) => sum((i.payments || []).filter((p) => p.date && inR(p.date)), (p) => p.amount));
    const s = (f) => C.round2(sum(all.filter(f), (e) => e.amount));
    const paid = sum((S.paychecks || []).filter((x) => inR(x.date)), (x) => x.amount);
    return {
      per, from, to, title, all, list, tot, prevTot, billsIn, cmpTot: billsIn ? nb(list) : tot, cmpPrev: billsIn ? nb(prevList) : prevTot, byCat, byAcct, buckets, days, saved, iouIn, paid,
      future: to >= t, prevPartial: per === 'month' && prevTot > 0 && C.monthKey(pFrom) < firstFullMonth(),
      plan: per === 'week' ? 0 : monthBudget(C.monthKey(from)),
      refunds: C.round2(-sum(list.filter((e) => e.amount < 0), (e) => e.amount)),
      big: list.slice().sort((a, c) => c.amount - a.amount)[0],
      top: Object.values(groups).sort((a, c) => c.v - a.v).slice(0, 5),
      fromSav: s((e) => e.paidFromSavings && !e.household), fund: s((e) => e.fromFund), trip: s((e) => e.fromTrip), yr: s((e) => e.fromYearly), others: s((e) => e.forOther && !e.household && !e.paidFromSavings), hh: s((e) => e.household)
    };
  }
  function trendHTML(r) {
    const isW = r.per === 'week', cat = ui.rtc || '', pts = [];
    for (let i = isW ? 7 : 5; i >= 0; i--) {
      let a, b, n;
      if (isW) { a = C.addDays(r.from, -7 * i); b = C.addDays(a, 6); n = C.parse(a).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }); }
      else { const mk = C.shiftMonthKey(C.monthKey(r.from), -i); a = mk + '-01'; b = mk + '-' + pad(dim(mk)); n = C.parse(a).toLocaleDateString('en-US', { month: 'short' }); }
      pts.push({ n, a, b, v: spentIn(a, b, (e) => (!cat || e.cat === cat) && !(isW && !cat && e.billId)) });
    }
    // The average only uses weeks or months after you started logging, so empty ones before that do not pull it down.
    const first = S.expenses.map((e) => e.date).filter(Boolean).sort()[0] || '9999';
    const plan = isW ? 0 : cat ? (isFlex(cat) ? 0 : budgetFor(C.monthKey(r.from)).amounts[cat] || 0) : r.plan;
    const W = 320, H = 160, top = 18, bot = 22, mx = Math.max(plan, ...pts.map((p) => p.v), 1), bw = W / pts.length;
    const y = (v) => top + (H - top - bot) * (1 - v / mx);
    let svg = `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Spending trend">`;
    pts.forEach((p, i) => {
      const cx = i * bw + bw / 2, yy = y(p.v);
      svg += `<rect class="tb${i === pts.length - 1 ? ' cur' : ''}" x="${(i * bw + bw * 0.17).toFixed(1)}" y="${yy.toFixed(1)}" width="${(bw * 0.66).toFixed(1)}" height="${Math.max(0, H - bot - yy).toFixed(1)}" rx="4"/><text class="tl" x="${cx.toFixed(1)}" y="${H - 6}">${esc(p.n)}</text>`;
      if (p.v) svg += `<text class="tv" x="${cx.toFixed(1)}" y="${(yy - 5).toFixed(1)}">${Math.round(p.v)}</text>`;
    });
    if (plan) svg += `<line class="tp" x1="0" x2="${W}" y1="${y(plan).toFixed(1)}" y2="${y(plan).toFixed(1)}"/>`;
    svg += '</svg>';
    const prev = pts.slice(0, -1).filter((p) => (isW ? p.b >= first : p.a >= firstFullMonth() + '-01')), avg = prev.length ? sum(prev, (p) => p.v) / prev.length : 0, cur = pts[pts.length - 1].v;
    return `<select id="rtc"><option value="">All spending</option>${S.cats.map((c) => `<option value="${c.id}" ${c.id === cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>${svg}<p class="muted small">${plan ? 'The dashed line is your budget. ' : ''}${isW && !cat ? 'Bills are left out of the weekly bars. ' : ''}${prev.length ? `Average of the ${prev.length} before this one: ${fm(avg)}.` : 'Nothing logged before this one yet.'}${avg && cur > avg * 1.15 ? ' This one is running higher.' : ''}</p>`;
  }
  function icsText() {
    const t = C.today(), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const d8 = (x) => x.replace(/-/g, ''), q = (x) => String(x).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Money app//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Money'];
    const alarm = (trig, msg) => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + q(msg), 'TRIGGER:' + trig, 'END:VALARM'];
    S.bills.filter((b) => b.day).forEach((b) => {
      const mk = C.monthKey(t); let first = dueDate(mk, b.day); if (first < t) first = dueDate(C.shiftMonthKey(mk, 1), b.day);
      const days = []; for (let d = 28; d <= b.day; d++) days.push(d);
      const rr = b.day > 28 ? 'RRULE:FREQ=MONTHLY;BYMONTHDAY=' + days.join(',') + ';BYSETPOS=-1' : 'RRULE:FREQ=MONTHLY;BYMONTHDAY=' + b.day;
      L.push('BEGIN:VEVENT', 'UID:bill-' + b.id + '@money.app', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d8(first), 'DTEND;VALUE=DATE:' + d8(C.addDays(first, 1)), rr,
        'SUMMARY:' + q(b.name + ' due: ' + fm(b.amount)), 'DESCRIPTION:' + q('Mark it paid in the Money app under Recurring bills.'), ...alarm('-PT15H', b.name + ' is due tomorrow: ' + fm(b.amount)), 'END:VEVENT');
    });
    const sun = C.addDays(C.weekStart(t), 7);
    L.push('BEGIN:VEVENT', 'UID:weekly-checkin@money.app', 'DTSTAMP:' + stamp, 'DTSTART:' + d8(sun) + 'T180000', 'DURATION:PT15M', 'RRULE:FREQ=WEEKLY;BYDAY=SU',
      'SUMMARY:Money: weekly check in', 'DESCRIPTION:' + q('Log anything you missed, read the weekly report, settle IOUs, and back up.'), ...alarm('PT0M', 'Weekly money check in'), 'END:VEVENT');
    const m1 = C.shiftMonthKey(C.monthKey(t), 1) + '-01';
    L.push('BEGIN:VEVENT', 'UID:monthly-closeout@money.app', 'DTSTAMP:' + stamp, 'DTSTART:' + d8(m1) + 'T180000', 'DURATION:PT15M', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=1',
      'SUMMARY:Money: close out last month', 'DESCRIPTION:' + q('Log any missing paychecks and refunds, check off bills, compare balances with your bank, and move the leftover to savings.'), ...alarm('PT0M', 'Close out last month'), 'END:VEVENT');
    (S.yearly || []).filter((y) => !y.done && y.due && y.due >= t).forEach((y) => L.push('BEGIN:VEVENT', 'UID:yearly-' + y.id + '@money.app', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d8(y.due), 'DTEND;VALUE=DATE:' + d8(C.addDays(y.due, 1)), ...(y.repeat ? ['RRULE:FREQ=YEARLY'] : []),
      'SUMMARY:' + q(y.name + ' due: ' + fm(y.amount)), 'DESCRIPTION:' + q('Yearly cost. Tap I paid it in the Money app under More, Yearly costs.'), ...alarm('-P6DT15H', y.name + ' is due in a week'), 'END:VEVENT'));
    const ins = S.goals.ins;
    if (ins.due && ins.due >= t) L.push('BEGIN:VEVENT', 'UID:ins-' + ins.due + '@money.app', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d8(ins.due), 'DTEND;VALUE=DATE:' + d8(C.addDays(ins.due, 1)),
      'SUMMARY:' + q(ins.name + ' bill due'), ...alarm('-P6DT15H', ins.name + ' is due in a week'), 'END:VEVENT');
    L.push('END:VCALENDAR');
    return L.join('\r\n') + '\r\n';
  }
  function payPlan(amount, date) {
    const f = PER_MONTH[payFreq()] || 1, share = 1 / f, b = budgetOf();
    const fixed = C.round2(fixedPlan() * share);
    const flex = 0;
    const weeks = Math.round((52 / 12 / f) * 10) / 10, food = C.round2((b.foodWeek || 0) * weeks);
    const goals = Object.keys(b.savings).map((k) => ({ k, v: C.round2((b.savings[k] || 0) * share) })).filter((g) => g.v > 0);
    const saving = sum(goals, (g) => g.v), left = C.round2(amount - fixed - flex - food - saving);
    const next = C.addDays(date, DAYS_PER[payFreq()] || 14), dueSoon = [];
    S.bills.filter((b2) => b2.day).forEach((b2) => {
      [C.monthKey(date), C.shiftMonthKey(C.monthKey(date), 1)].forEach((mk) => {
        const d = dueDate(mk, b2.day);
        if (d >= date && d < next && !billPaid(b2, mk) && !billOff(b2, mk)) dueSoon.push({ b: b2, d });
      });
    });
    return { fixed, flex, weeks, food, goals, saving, left, next, dueSoon };
  }
  function payPlanHTML(amount, date) {
    if (!(amount > 0)) return '<p class="muted small">Enter the amount to see the plan.</p>';
    const p = payPlan(amount, date), row = (n, v, cls) => `<div class="row item"><span>${n}</span><b class="${cls || ''}">${fm(v)}</b></div>`;
    let h = '<div class="card inset">' + row('Bills and fixed costs', p.fixed) + (p.flex ? row('Shopping and other', p.flex) : '') + row(`Spending money, ${p.weeks} week${p.weeks === 1 ? '' : 's'}`, p.food) +
      p.goals.map((g) => row('Save: ' + esc(S.goals[g.k] ? S.goals[g.k].name : g.k), g.v, 'g')).join('') +
      row(p.left < 0 ? 'Short by' : 'Left over for savings', p.left, p.left < 0 ? 'r' : 'g') + '</div>';
    if (p.left < 0) h += `<p class="small r">This check is ${fm(-p.left)} short of your plan. You can skip some savings this once, or fix the budget so future checks cover it.</p><button type="button" class="mt8 btn" data-act="fixBudget">Fix the budget for future checks</button>`;
    h += p.dueSoon.length ? `<p class="label mt">Due before your next check (${C.shortDate(p.next)})</p>` + p.dueSoon.sort((a, c) => (a.d < c.d ? -1 : 1)).map((x) => row(esc(x.b.name) + ', ' + C.shortDate(x.d), x.b.amount)).join('') : '<p class="muted small mt8">No bills with due days fall before your next check.</p>';
    return h;
  }
  // Ways to close a paycheck shortfall for good. Each returns the changes it would make to the monthly plan.
  function fixOptions(short) {
    const f = PER_MONTH[payFreq()] || 1, b = budgetOf(), wpm = 52 / 12;
    const up = (x) => Math.ceil(x * 100 - 1e-6) / 100;
    const cut = up(short * f);                       // monthly amount to free up
    const food = (b.foodWeek || 0) * wpm;
    const flexCats = [];
    const flex = sum(flexCats, (c) => b.amounts[c.id]);
    const savKeys = Object.keys(b.savings).filter((k) => (b.savings[k] || 0) > 0);
    const sav = sum(savKeys, (k) => b.savings[k]);
    const opts = [];
    const plan = (foodCut, flexCut, savCut) => {
      const ch = [];
      if (foodCut > 0) { const nw = Math.max(0, C.round2(b.foodWeek - up(foodCut / wpm))); ch.push({ kind: 'food', label: 'Weekly spending money', from: b.foodWeek, to: nw, unit: 'a week' }); }
      if (flexCut > 0) flexCats.forEach((c) => { const v = b.amounts[c.id]; ch.push({ kind: 'cat', id: c.id, label: catName(c.id), from: v, to: Math.max(0, C.round2(v - up(flexCut * v / flex))), unit: 'a month' }); });
      if (savCut > 0) savKeys.forEach((k) => { const v = b.savings[k]; ch.push({ kind: 'sav', id: k, label: 'Save to ' + (S.goals[k] ? S.goals[k].name : k), from: v, to: Math.max(0, C.round2(v - up(savCut * v / sav))), unit: 'a month' }); });
      return ch;
    };
    if (food >= cut) opts.push({ t: 'Lower your weekly spending money', ch: plan(cut, 0, 0) });
    if (flex >= cut) opts.push({ t: 'Trim shopping and other', ch: plan(0, cut, 0) });
    if (sav >= cut) opts.push({ t: 'Save a little less', ch: plan(0, 0, cut) });
    const tot = food + flex + sav;
    const kinds = [food, flex, sav].filter((x) => x > 0).length;
    if (tot >= cut && kinds > 1) opts.push({ t: kinds === 3 ? 'Spread it across all three' : 'Split it between both', ch: plan(cut * food / tot, cut * flex / tot, cut * sav / tot) });
    return { cut, opts };
  }
  async function shrinkImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.7);
    } finally { URL.revokeObjectURL(url); }
  }
  function rcptBoxHTML() {
    const e = ui.rcptFor ? S.expenses.find((x) => x.id === ui.rcptFor) : null;
    if (ui.rcpt) return `<img class="thumb" src="${ui.rcpt}" alt="Receipt"><button type="button" class="mt8 btn small" data-act="rcptClear">Remove photo</button>`;
    if (e && e.receipt && !ui.rcptDel) return `<div class="btns"><button type="button" class="btn small" data-act="rcptView">View receipt</button><button type="button" class="btn small danger" data-act="rcptClear">Remove</button></div>`;
    return '<button type="button" class="btn small" data-act="rcptPick">Add a photo</button>';
  }
  function reportText(r) {
    const lines = [(r.per === 'week' ? 'Week of ' : '') + r.title, 'Spent: ' + fm(r.tot) + (r.plan ? ' of ' + fm(r.plan) : ''), 'Last ' + r.per + ': ' + fm(r.prevTot), ''];
    Object.keys(r.byCat).sort((a, c) => r.byCat[c] - r.byCat[a]).forEach((k) => lines.push(catName(k) + ': ' + fm(r.byCat[k])));
    if (r.saved) lines.push('', 'Saved: ' + fm(r.saved));
    return lines.join('\n');
  }
  async function saveFile(text, name, type) {
    const file = new File([text], name, { type });
    // Some phones refuse the share sheet. Anything other than cancelling falls back to a plain download.
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } }
    catch (e) { if (e && e.name === 'AbortError') throw e; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  function SecurityView() {
    return back() + `<h1 class="title">Settings</h1><div class="sub">Your data never leaves this device</div>` +
      card('Extras', `<p class="muted small">Optional tools. Turn on only what you want. Turning one off hides it and keeps your entries.</p>` + EXTRAS.map((x) => `<label class="item row check"><input type="checkbox" data-act="toggleExtra" data-id="${x[0]}" ${extraOn(x[0]) ? 'checked' : ''}><span><span class="t">${x[1]}</span><br><span class="muted small">${x[2]}</span></span></label>`).join('')) +
      card('Home screen', '<p class="muted small">Pick which cards show on Home and in what order.</p><button class="btn" data-act="openMore" data-v="homeEdit">Customize Home</button>') +
      card('Font', `<div class="chips">${FONTS.map((f) => `<label class="${getFont() === f[0] ? 'on' : ''}"><button type="button" class="tbtn fb-${f[0]}" data-act="setFont" data-v="${f[0]}">${f[1]}</button></label>`).join('')}</div><p class="muted small mt8">Uses fonts already on your phone, so they can look a little different on iPhone and Android. Only changes this phone.</p>`) +
      card('Theme', `<div class="chips">${THEMES.map((t) => `<label class="${getTheme() === t[0] ? 'on' : ''}"><button type="button" class="tbtn" data-act="setTheme" data-v="${t[0]}"><span class="dot d-${t[0]}"></span>${t[1]}</button></label>`).join('')}</div>${SHUFFLE[getTheme()] ? `<p class="muted small mt8">A new look every time you open the app. Right now: ${(THEMES.find((x) => x[0] === shownTheme) || ['', 'Auto'])[1]}.</p>` : ''}`) +
      card('Check my numbers', '<p class="muted small">Looks through your data for mistakes, like a purchase taken out twice, a paycheck logged twice, or a fund below zero, and helps you fix them.</p><div class="btns"><button class="btn" data-act="openMore" data-v="check">Check my numbers</button>' + (extraOn('cards') ? '<button class="btn" data-act="openMore" data-v="reconcile">Balance check</button>' : '') + '</div>') +
      card('App updates', `<p class="muted small">The app also looks for updates by itself when you open it. This pulls the newest version from GitHub. Your data is not touched.</p><button class="btn" data-act="updateApp">Check for updates</button>`) +
      card('Text size', `<input type="range" id="uiscale" class="slider" min="70" max="130" step="5" value="${Math.round(getScale() * 100)}"><div class="row muted small"><span>Smaller</span><span id="uiscaleval">${Math.round(getScale() * 100)}%</span><span>Larger</span></div><button class="btn small mt" data-act="resetScale">Reset to 100%</button>`) +
      card('Lock', V.isAuto() ? `<p class="muted">No lock is on. Anyone holding your unlocked phone can open this app.</p><div class="btns"><button class="btn primary" data-act="setPinNow">Set a PIN</button></div>` : `<p class="muted">Locks after 5 minutes in the background.</p><div class="btns"><button class="btn" data-act="lockNow">Lock now</button><button class="btn" data-act="changePass">Change PIN</button></div><button class="btn mt" data-act="removePin">Remove PIN, no lock</button><div id="facebox"></div>`) +
      card('Backup', `<p class="muted">Saves an encrypted file. Keep it in iCloud Drive or Google Drive in case your browser clears storage.${V.isAuto() ? ' With no PIN on, this file can be opened by anyone who has it, so keep it somewhere private.' : ''} ${S.lastBackup ? 'Last backup ' + C.shortDate(S.lastBackup) + '.' : 'No backup yet.'}</p><div class="btns"><button class="btn" data-act="exportBackup">Export backup</button><button class="btn" data-act="pickBackup">Restore backup</button></div><input type="file" id="bkfile" accept=".json,application/json" hidden>`) +
      card('Privacy', '<p class="muted">Everything is stored encrypted on this device. No server, no analytics. This app never asks for bank logins, full card numbers, or account numbers.</p>') +
      card('Danger zone', (mahi() ? '<button class="btn" data-act="blankNow">I\'m not Mahi, clear his budget</button><p class="muted small">Keeps your passcode and logged expenses. Replaces the preloaded budget, bills, goals, and rules with blank ones.</p>' : '') + '<button class="mt btn danger" data-act="erase">Erase all data</button>');
  }
  async function fillFaceBox() {
    const box = $('#facebox'); if (!box) return;
    if (V.isAuto()) { box.innerHTML = ''; return; }
    if (!(await V.faceSupported())) { box.innerHTML = ''; return; }
    const on = await V.faceEnabled();
    box.innerHTML = `<button class="mt btn" data-act="${on ? 'faceOff' : 'faceOn'}">${on ? 'Turn off ' + BIO : 'Turn on ' + BIO}</button>`;
  }

  function BankView() {
    return back() + `<h1 class="title">Bank connection</h1><div class="sub">Not available yet</div>` + card('Why it is not here', '<p>Connecting a bank automatically would need a secure backend server and a service like Plaid to hold access tokens safely. This app has no server on purpose, so your data stays on your phone.</p><p class="muted">When you are ready, a small private backend can be added later. Until then, use manual entry, CSV import, or screenshot import.</p><button class="dim btn" disabled>Connect a bank</button>');
  }

  // ---------- IMPORT ----------
  function ImportView() {
    const im = ui.imp;
    let h = back() + `<h1 class="title">Import</h1><div class="sub">Review everything before it saves</div>`;
    if (!im) {
      h += card('CSV from your bank', `<p class="muted">Download a transaction CSV from your bank, then pick it here. You map the columns once.</p><button class="btn primary" data-act="pickCsv">Choose CSV file</button><input type="file" id="csvfile" accept=".csv,text/csv,text/plain" hidden>`);
      h += card('Screenshot of spending', `<p class="muted">Text is read on this device with Tesseract.js. The image is never uploaded. The reader downloads once, then works offline.</p><button class="btn primary" data-act="pickImg">Choose screenshot</button><input type="file" id="imgfile" accept="image/*" hidden>`);
      return h;
    }
    if (im.busy) return h + card('Working', `<p class="med">${esc(im.busy)}</p><p class="muted">This happens on your device.</p>`);
    if (im.step === 'map') {
      const opts = (sel) => im.header.map((c, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${esc(c || 'Column ' + (i + 1))}</option>`).join('');
      h += card('Map the columns', `<form data-form="csvmap"><label class="f">Date</label><select name="date">${opts(im.guess.date)}</select><label class="f">Description or merchant</label><select name="desc">${opts(im.guess.desc)}</select><label class="f">Amount</label><select name="amount">${opts(im.guess.amount)}</select><label class="f">Spending shows as</label><select name="sign"><option value="neg">Negative numbers</option><option value="pos" ${im.guess.sign === 'pos' ? 'selected' : ''}>Positive numbers</option></select><div class="btns"><button class="btn primary" type="submit">Continue</button></div></form>`);
      return h + `<button class="btn" data-act="impCancel">Cancel</button>`;
    }
    // review
    const n = im.items.filter((x) => x.on).length;
    h += card('Review', `<p class="muted">${im.items.length} found${im.skipped ? ', including ' + im.skipped + ' with money coming in. Those are unchecked. Only check the ones that are refunds or returns' : ''}. Fix amounts and categories, then save.</p><label class="f">Account</label><select id="impacct">${S.accounts.map((a) => `<option value="${a.id}" ${a.id === S.lastAccount ? 'selected' : ''}>${esc(a.name)}${a.last4 ? ' ' + esc(a.last4) : ''}</option>`).join('')}</select>` +
      im.items.map((x, i) => `<div class="rev"><label class="check"><input type="checkbox" data-ri="${i}" data-f="on" ${x.on ? 'checked' : ''}><span class="t">${C.shortDate(x.date)}</span>${x.refund ? '<span class="pill g">Money in</span>' : ''}${x.dup ? '<span class="pill y">Possible duplicate</span>' : ''}</label><input type="text" data-ri="${i}" data-f="desc" value="${esc(x.desc)}"><div class="two"><input type="text" inputmode="decimal" data-ri="${i}" data-f="amount" value="${x.amount.toFixed(2)}"><select data-ri="${i}" data-f="cat">${catOpts(x.cat)}</select></div></div>`).join(''));
    h += `<div class="btns"><button class="btn" data-act="impCancel">Cancel</button><button class="btn primary" data-act="impSave">Save ${n}</button></div>`;
    return h;
  }

  // Possible duplicate: same amount logged within 3 days (banks post a few days late), or a bill you checked off the same month.
  function buildItems(rows) {
    const keys = new Set();
    return rows.map((r) => {
      const amt = r.refund ? -r.amount : r.amount, k = C.dupKey(r.date, amt), c = C.cents(amt);
      const near = S.expenses.some((e) => C.cents(e.amount) === c && (e.source === 'bill' ? C.monthKey(e.date) === C.monthKey(r.date) : Math.abs(C.daysBetween(e.date, r.date)) <= 3));
      const dup = near || keys.has(k); keys.add(k);
      return Object.assign({}, r, { dup, on: !dup && !r.refund });
    });
  }

  async function handleCsv(file) {
    const rows = C.parseCSV(await file.text());
    if (rows.length < 2) { toast('That file looks empty'); return; }
    const header = rows[0].map((x) => x.trim()), sig = header.join('|');
    const low = header.map((x) => x.toLowerCase());
    const find = (re) => { const i = low.findIndex((x) => re.test(x)); return i < 0 ? 0 : i; };
    const guess = { date: find(/date/), desc: find(/desc|merchant|name|payee|memo/), amount: find(/amount|debit|value/), sign: 'neg' };
    if (S.csvMap && S.csvMap.sig === sig) { ui.imp = { kind: 'csv', rows, header, map: S.csvMap }; csvToReview(); }
    else ui.imp = { kind: 'csv', rows, header, guess, step: 'map', sig };
    render();
  }
  function csvToReview() {
    const im = ui.imp, m = im.map || S.csvMap; let skipped = 0; const out = [];
    im.rows.slice(1).forEach((r) => {
      const amt = C.parseAmount(r[m.amount]); if (isNaN(amt)) return;
      if (!amt) return;
      const spending = m.sign === 'neg' ? amt < 0 : amt > 0;
      const raw = String(r[m.desc] || ''), desc = C.cleanMerchant(raw) || raw.trim();
      // Money coming in is listed unchecked. Most of it is paychecks or card payments, so only refunds should be checked.
      if (!spending) skipped++;
      out.push({ date: C.parseDate(r[m.date]), desc, amount: Math.abs(amt), cat: C.categorize(raw, S.rules), refund: !spending });
    });
    im.items = buildItems(out); im.skipped = skipped; im.step = 'review';
  }

  async function loadTesseract() {
    if (window.Tesseract) return window.Tesseract;
    await new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
      s.crossOrigin = 'anonymous'; s.onload = res; s.onerror = () => rej(new Error('load'));
      document.head.appendChild(s);
    });
    return window.Tesseract;
  }
  async function handleImg(file) {
    ui.imp = { kind: 'ocr', busy: 'Reading the screenshot' }; render();
    try {
      const T = await loadTesseract();
      const worker = await T.createWorker('eng', 1, {
        workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',
        corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',
        langPath: 'https://tessdata.projectnaptha.com/4.0.0'
      });
      const res = await worker.recognize(file);
      await worker.terminate();
      const rows = C.parseOcr(res.data.text, S.rules, C.today());
      if (!rows.length) { ui.imp = null; toast('No amounts found. Try a clearer screenshot.'); render(); return; }
      ui.imp = { kind: 'ocr', items: buildItems(rows), skipped: 0, step: 'review' };
    } catch (e) {
      ui.imp = null; toast('The reader could not load. It needs internet the first time.');
    }
    render();
  }

  // ---------- sheets ----------
  function openSheet(html) {
    $('#sheet').innerHTML = `<div class="overlay" data-act="sheetBg"><div class="panel">${html}</div></div>`;
  }
  function closeSheet() { $('#sheet').innerHTML = ''; }

  // ---------- quick setup ----------
  function setupStart() {
    // Running it again must never wipe what someone already set up.
    if (S.setupDone) { openSheet(`<h2>Run setup again</h2><p class="muted">Go through each step with the numbers you have now. Nothing changes unless you change it.</p><div class="col"><button class="btn primary" data-act="setupMahi">Keep my numbers</button><button class="btn danger" data-act="setupNew">Start over with a blank budget</button><button class="btn" data-act="closeSheet">Cancel</button></div>`); return; }
    openSheet(`<h2>Quick setup</h2><p class="muted">Who is this app for?</p><div class="col"><button class="btn primary" data-act="setupMahi">I am Mahi</button><button class="btn" data-act="setupNew">Someone new, start blank</button><button class="btn" data-act="setupSkip">Skip for now</button></div><p class="muted small mt">Mahi gets the budget and bills that are already filled in. Someone new gets a clean slate and fills in their own numbers. This takes about a minute.</p>`);
  }
  const acctBal = (type) => { const a = S.accounts.find((x) => x.type === type); return a ? a.balance : 0; };
  const setupForm = () => wizShow('pay');
  const WIZ_ALL = ['pay', 'accounts', 'budget', 'bills', 'goals', 'extras', 'done'];
  const wizSteps = () => WIZ_ALL.filter((x) => x !== 'accounts' || extraOn('cards'));
  const WIZT = { pay: 'Your pay', accounts: 'Accounts and cards', budget: 'Spending plan', bills: 'Recurring bills', goals: 'Savings goals', extras: 'Extras', done: 'Almost done' };
  const mIn = (name, val, ph) => `<input type="text" inputmode="decimal" name="${name}" value="${val ? val : ''}" placeholder="${ph || '0'}" autocomplete="off">`;
  function wizShow(step) {
    ui.wiz = step;
    const i = wizSteps().indexOf(step), me = mahi(), b = budgetOf();
    let body = '';
    if (step === 'pay') {
      const f = payFreq();
      body = `<p class="muted">Take home pay is what actually lands in your account after taxes.</p><label class="f">How often you get paid</label><select name="freq">${FREQS.map((o) => `<option value="${o[0]}" ${f === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><label class="f">Take home pay per paycheck</label>${mIn('per', perCheck())}<p class="muted small">If your pay changes, use a typical check. ${S.mode === 'school' ? 'A different summer job can be set later under Budget and income, Summer.' : ''}</p>${(S.paychecks || []).length ? '' : `<label class="f">Next payday</label><input type="date" name="np" value="${S.nextPay || ''}"><p class="muted small">The app reminds you that day to log your paycheck.</p>`}`;
    } else if (step === 'accounts') {
      const cards = S.accounts.filter((a) => a.type === 'card');
      body = `<p class="muted">Balances right now. Nicknames and last 4 digits only, never full numbers.</p><label class="f">Checking balance</label>${mIn('bal', acctBal('checking'))}<label class="f">Savings balance</label>${mIn('sav', acctBal('savings'))}` +
        `<p class="label mt">Credit cards</p>` + (cards.length ? cards.map((a) => `<div class="card inset"><label class="f">Nickname</label><input type="text" name="cn_${a.id}" value="${esc(a.name)}" autocomplete="off"><div class="two"><div><label class="f">Last 4</label><input type="text" inputmode="numeric" maxlength="4" name="cl_${a.id}" value="${esc(a.last4 || '')}" autocomplete="off"></div><div><label class="f">Owed now</label>${mIn('cb_' + a.id, a.balance)}</div></div><button type="button" class="mt8 btn small danger" data-act="wizRmCard" data-id="${a.id}">Remove card</button></div>`).join('') : '<p class="muted small">No cards yet.</p>') +
        `<button type="button" class="btn" data-act="wizAddCard">Add a credit card</button>` +
        `<label class="f">I pay my cards off from</label><select name="src"><option value="checking" ${payType() === 'checking' ? 'selected' : ''}>Checking</option><option value="savings" ${payType() === 'savings' ? 'selected' : ''}>Savings</option></select>` +
        `<label class="mt check"><input type="checkbox" name="auto" ${S.autoBal ? 'checked' : ''}>Update balances when I log purchases</label><p class="muted small">Recommended. A purchase on a card adds to what it owes, so the app can warn you before ${payType() === 'savings' ? 'savings' : 'checking'} runs short.</p>`;
    } else if (step === 'budget') {
      body = `<p class="muted">${me ? 'Your numbers are filled in. Fix anything that changed.' : 'Leave 0 for anything you do not pay.'}</p><label class="f">Weekly spending money</label>${mIn('fw', b.foodWeek)}<p class="muted small">One limit for food, shopping, and anything else that is not a bill. Gas is not in it. Gas has its own monthly amount below.</p><label class="check"><input type="checkbox" name="roll" ${S.rollover ? 'checked' : ''}>Roll unspent money into next week</label><p class="label mt">Monthly bills and fixed costs</p>` +
        S.cats.filter((c) => c.kind === 'fixed' || c.id === 'haircut').map((c) => `<label class="f">${esc(c.name)}</label>${mIn('c_' + c.id, c.kind === 'flex' ? 0 : b.amounts[c.id])}` +
          (c.id === 'gas' ? '<p class="muted small">Gas is a monthly amount, separate from your weekly money.</p>' : '') +
          (c.id === 'haircut' && c.kind === 'fixed' && S.bills.some((x) => x.cat === 'haircut') ? `<p class="muted small">${esc(c.name)} has a recurring bill you check off, so it stays a monthly amount, not weekly money.</p>` : '') +
          (c.id === 'haircut' && !(c.kind === 'fixed' && S.bills.some((x) => x.cat === 'haircut')) ? `<label class="check"><input type="checkbox" name="pcw" ${c.kind === 'flex' ? 'checked' : ''}>Pay for ${esc(c.name.toLowerCase())} out of my weekly money</label><p class="muted small">Tick this if that is easier to track. Then ${esc(c.name.toLowerCase())} counts toward your weekly limit and this monthly amount is not used, so make your weekly amount a little bigger to cover it.</p>` : '')).join('');

    } else if (step === 'bills') {
      body = `<p class="muted">Due days let the app warn you, plan each paycheck, and put bills on your calendar.</p>` + S.bills.map((x) => `<div class="card inset"><label class="f">Name</label><input type="text" name="bn_${x.id}" value="${esc(x.name)}" autocomplete="off"><div class="two"><div><label class="f">Amount</label>${mIn('ba_' + x.id, x.amount)}</div><div><label class="f">Due day</label><input type="number" min="1" max="31" name="bd_${x.id}" value="${x.day || ''}" placeholder="1 to 31"></div></div><label class="f">Type</label><select name="bc_${x.id}">${billCatOpts(x.cat)}</select><label class="check mt8"><input type="checkbox" name="bp_${x.id}" ${x.auto ? 'checked' : ''}>Autopay: gets paid on its own</label><label class="f">Paid from</label><select name="bac_${x.id}">${billAcctOpts(billAcct(x, chkId()))}</select><button type="button" class="mt8 btn small danger" data-act="wizRmBill" data-id="${x.id}">Remove bill</button></div>`).join('') +
        `<button type="button" class="btn" data-act="wizAddBill">Add a bill</button><p class="muted small mt8">Put streaming, apps, and memberships under Subscriptions so the app can check on them. If a category budget is lower than its bills, it gets raised to cover them.</p><p class="muted small">Tick Autopay for bills your bank pays by itself. The app checks those off every month, so they count as spent without you logging them.</p>`;
    } else if (step === 'goals') {
      const g = S.goals;
      body = `<p class="muted">How much goes to each goal per month, plus any targets.</p>` + Object.keys(b.savings).map((k) => `<label class="f">${esc(g[k] ? g[k].name : k)}, per month</label>${mIn('sv_' + k, b.savings[k])}`).join('') +
        `<label class="f">${esc(g.mom.name)}: total you still owe${me ? '' : ' someone, if any'}</label>${mIn('gt_mom', g.mom.target)}` +
        `<label class="f">${esc(g.ins.name)}: amount of the bill</label>${mIn('gt_ins', g.ins.target)}<label class="f">${esc(g.ins.name)}: next due date</label><input type="date" name="gd_ins" value="${g.ins.due || ''}">` +
        `<label class="f">${esc(g.trip.name)}: target</label>${mIn('gt_trip', g.trip.target)}`;
    } else if (step === 'extras') {
      body = `<p class="muted">Optional. You can change this any time in Settings, under Extras.</p><input type="hidden" name="ex" value="1">${EXTRAS.filter((x) => x[0] !== 'oil').map((x) => `<label class="item row check"><input type="checkbox" name="${x[0]}" ${extraOn(x[0]) ? 'checked' : ''}><span><span class="t">${x[1]}</span><br><span class="muted small">${x[2]}</span></span></label>`).join('')}<label class="item row check"><input type="checkbox" name="oil" ${extraOn('oil') ? 'checked' : ''}><span><span class="t">Track my car's oil use</span><br><span class="muted small">Reminds you to check the oil, logs each top off, and graphs how fast your car uses it. Works for any car. You add your car after setup.</span></span></label>`;
    } else {
      const inc = incomeOf(S.mode), sp = plannedSpend(), sv = plannedSavings(), left = C.round2(inc - sp - sv - cardPayoffTotal()), gaps = setupGaps();
      body = `<div class="card inset"><div class="row"><span>Monthly income</span><b>${fm(inc)}</b></div><div class="row"><span>Spending plan</span><b>${fm(sp)}</b></div><div class="row"><span>Savings plan</span><b>${fm(sv)}</b></div><div class="row"><span>${left < 0 ? 'Over plan by' : 'Left over to savings'}</span><b class="${left < 0 ? 'r' : 'g'}">${fm(left)}</b></div></div>` +
        (left < 0 ? '<p class="small r">Your plan spends more than you make. Go Back and trim something.</p>' : '') +
        (gaps.length ? '<p class="label mt">Still missing</p>' + gaps.map((x) => `<p class="small y">${x[0]}</p>`).join('') : '') +
        `<p class="label mt">Last few things</p><div class="col"><button type="button" class="btn" data-act="exportBackup">Back up now${S.lastBackup ? ', last ' + C.shortDate(S.lastBackup) : ''}</button><button type="button" class="btn" data-act="icsOpen">Put bill reminders on my calendar</button>${V.isAuto() ? '<button type="button" class="btn" data-act="setPinNow">Set a PIN</button>' : ''}</div><p class="muted small mt8">Text size and themes are in Settings. Tap I got paid on Home every payday to plan the check.</p>`;
    }
    const nav = `<div class="btns">${i ? '<button class="btn" type="button" data-act="wizBack">Back</button>' : '<button class="btn" type="button" data-act="setupSkip">Later</button>'}<button class="btn primary" type="submit">${step === 'done' ? 'Finish' : 'Next'}</button></div>`;
    openSheet(`<p class="label">Step ${i + 1} of ${wizSteps().length}</p><h2>${WIZT[step]}</h2><form data-form="wiz">${body}${nav}</form>`);
    const pn = $('#sheet .panel'); if (pn) pn.scrollTop = 0;
  }
  function wizSave(step, fd) {
    const b = budgetOf(), has = (k) => fd.get(k) !== null && String(fd.get(k)).trim() !== '';
    if (step === 'pay') {
      const f = fd.get('freq') || 'biweekly', per = Math.abs(C.num(fd.get('per')));
      const same = f === payFreq() && C.cents(per) === C.cents(perCheck());
      const np = String(fd.get('np') || ''); if (/^\d{4}-\d{2}-\d{2}$/.test(np)) S.nextPay = np;
      if (S.mode === 'summer') { S.budget.summer.freq = f; if (has('per')) S.budget.summer.pay = C.round2(per); }
      else { S.payFreq = f; if (has('per') && !same) S.budget.school.income = C.round2(per * PER_MONTH[f]); }
    } else if (step === 'accounts') {
      const put = (type, id, name, raw) => {
        if (raw === null || String(raw).trim() === '') return;
        const val = C.round2(C.num(raw)); const a = S.accounts.find((x) => x.type === type);
        if (a) a.balance = val; else S.accounts.push({ id, name, last4: '', type, balance: val });
      };
      put('checking', 'chk', 'Checking', fd.get('bal')); put('savings', 'sav', 'Savings', fd.get('sav'));
      S.accounts.filter((a) => a.type === 'card').forEach((a) => {
        if (fd.get('cn_' + a.id) === null) return;
        a.name = String(fd.get('cn_' + a.id)).trim() || a.name;
        const l4 = String(fd.get('cl_' + a.id) || '').trim(); a.last4 = /^\d{4}$/.test(l4) ? l4 : '';
        a.balance = C.round2(C.num(fd.get('cb_' + a.id)));
      });
      if (fd.get('src') !== null) S.paySource = fd.get('src') === 'savings' ? 'savings' : 'checking';
      if (fd.get('src') !== null) { S.autoBal = !!fd.get('auto'); if (S.autoBal) S.balSince = C.today(); }
    } else if (step === 'budget') {
      if (fd.get('fw') === null) return;
      const fw = C.num(fd.get('fw')), oth = S.mode === 'school' ? 'summer' : 'school', ob = S.budget[oth];
      // The other mode follows along only while it has the same number or none, so a separate summer amount is kept.
      const follow = !ob.foodWeek || ob.foodWeek === b.foodWeek;
      setFoodWeek(S.mode, fw); if (follow) setFoodWeek(oth, fw);
      const roll = !!fd.get('roll'); if (roll && !S.rollover) S.rollSince = C.weekStart(C.today()); S.rollover = roll;
      S.cats.forEach((c) => { const v = fd.get('c_' + c.id); if (v === null) return; const n = C.round2(Math.abs(C.num(v))), sa = S.budget.summer.amounts, f = !sa[c.id] || sa[c.id] === b.amounts[c.id]; b.amounts[c.id] = n; if (!mahi() && f) sa[c.id] = n; });
      // Haircut or personal care can come out of weekly money instead of being its own monthly amount.
      const hc = S.cats.find((c) => c.id === 'haircut');
      if (hc && fd.get('c_haircut') !== null) {
        // A bill in this category must stay a monthly bill, or checking it off would eat weekly money.
        let wk = !!fd.get('pcw'); if (wk && S.bills.some((x) => x.cat === 'haircut')) { wk = false; toast(hc.name + ' has a recurring bill, so it stays monthly'); }
        hc.kind = wk ? 'flex' : 'fixed';
        if (wk) ['school', 'summer'].forEach((m) => { S.budget[m].amounts.haircut = 0; });
        else if (!S.budget.summer.amounts.haircut) S.budget.summer.amounts.haircut = b.amounts.haircut || 0;
      }
    } else if (step === 'bills') {
      // A category budget is never lower than the bills that land in it, and follows them down when they get cheaper.
      changeBills(() => { S.bills.forEach((x) => {
        if (fd.get('bn_' + x.id) === null) return;
        const was = x.name; x.name = String(fd.get('bn_' + x.id)).trim(); renameOwnCat(x, was); x.amount = C.round2(Math.abs(C.num(fd.get('ba_' + x.id))));
        x.day = Math.max(0, Math.min(31, Math.round(C.num(fd.get('bd_' + x.id))))) || null;
        const bc = fd.get('bc_' + x.id) || x.cat; x.cat = bc === '__new' ? (x.name ? newFixedCat(x.name) : x.cat) : bc;
        setAuto(x, !!fd.get('bp_' + x.id)); x.asked = true;
        const ac = fd.get('bac_' + x.id); if (acctOk(ac)) x.account = ac;
      });
      S.bills = S.bills.filter((x) => x.name); });
    } else if (step === 'goals') {
      Object.keys(b.savings).forEach((k) => { if (fd.get('sv_' + k) !== null) b.savings[k] = Math.abs(C.num(fd.get('sv_' + k))); });
      ['mom', 'ins', 'trip'].forEach((k) => { if (fd.get('gt_' + k) !== null) S.goals[k].target = Math.max(0, C.num(fd.get('gt_' + k))); });
      const d = fd.get('gd_ins'); if (d !== null) { S.goals.ins.due = d || ''; if (d && !S.goals.ins.start) S.goals.ins.start = C.addMonths(d, -6); }
      S.setupDone = true; S.setupV = 2;
    } else if (step === 'extras') {
      if (fd.get('ex') === null) return;
      extrasInit(); S.extras.oil = !!fd.get('oil'); S.extras.ious = !!fd.get('ious'); S.extras.cards = !!fd.get('cards');
    }
  }
  const wizForm = () => { const f = $('#sheet form[data-form=wiz]'); if (f) wizSave(ui.wiz, new FormData(f)); };

  // Where the money for a purchase came from. One choice only, so a purchase can never come out of two places.
  const srcOf = (e) => (!e ? 'budget' : e.fromYearly ? 'yearly' : e.fromFund ? 'fund' : e.fromTrip ? 'trip' : e.paidFromSavings ? 'sav' : e.household ? 'hh' : 'budget');
  function srcOpts(e, tripOn) {
    const cur = e ? srcOf(e) : tripOn ? 'trip' : 'budget';
    const o = [['budget', 'My budget, the normal way'], ['sav', 'Savings, a one time thing'], ['trip', 'Trip spending, from the ' + esc(S.goals.trip.name || 'trip fund')], ['hh', 'Household charge, ignore it']];
    if (e && (e.fromFund || (e.cat === 'insurance' && e.amount > 0))) o.push(['fund', 'The real insurance bill, from the insurance fund']);
    if (e && e.fromYearly) o.push(['yearly', 'Yearly cost, from what you set aside']);
    return '<div class="srcs">' + o.map((x) => `<label class="check"><input type="radio" name="src" value="${x[0]}" ${x[0] === cur ? 'checked' : ''}>${x[1]}</label>`).join('') + '</div>';
  }
  // The date row on the Add sheet. Gas gets it up top with Today, Yesterday, and a few days back.
  function dateRowHTML(gasDay, dv) {
    const t0 = C.today();
    const dayChips = gasDay ? '<div class="btns mt8">' + [[0, 'Today'], [1, 'Yesterday'], [2, '2 days ago'], [3, '3 days ago']].map((x) => { const d = C.addDays(t0, -x[0]); return `<button class="btn small${d === dv ? ' primary' : ''}" type="button" data-act="gasDay" data-v="${d}">${x[1]}</button>`; }).join('') + '</div>' : '';
    return `<label class="f">${gasDay ? 'Day you got gas' : 'Date'}</label><input type="date" name="date" value="${dv}"${gasDay ? ` max="${t0}"` : ''}>${dayChips}`;
  }
  // Switching to or from Gas moves the date row, keeping the date you picked.
  function dateRowFor(f, cat) {
    const row = f.querySelector('#daterow'), top = f.querySelector('#datetop'), more = f.querySelector('#datemore'); if (!row || !top || !more) return;
    const gasDay = cat === 'gas', where = gasDay ? top : more; if (row.parentNode === where) return;
    const i = row.querySelector('input[name=date]'); let dv = (i && i.value) || C.today();
    if (gasDay && dv > C.today()) dv = C.today();
    row.innerHTML = dateRowHTML(gasDay, dv); where.appendChild(row);
  }
  function addSheet(id, preCat, preDate, pre) {
    const e = id ? S.expenses.find((x) => x.id === id) : null;
    pre = pre || {};
    // During a trip, a new purchase is trip spending unless you untick it.
    const onTrip = !e && (pre.trip || !!activeTrip(preDate || C.today())), tripOn = e ? !!e.fromTrip : onTrip;
    const cat = e ? e.cat : preCat || (isFlex(ui.lastCat) ? ui.lastCat : 'food'), acct = e ? e.account : S.lastAccount;
    ui.rcpt = null; ui.rcptDel = false; ui.rcptFor = e ? e.id : null;
    // Gas shows the date up top, so a fill up you log late still lands on the day you got gas.
    const gasDay = cat === 'gas', dv = e ? e.date : preDate || C.today();
    const dateRow = `<div id="daterow">${dateRowHTML(gasDay, dv)}</div>`;
    openSheet(`<h2>${e ? (e.amount < 0 ? 'Edit refund' : 'Edit expense') : 'Add expense'}</h2>${e ? `<p class="muted small">${esc(addedText(e))}</p>` : ''}<form data-form="expense"><input type="hidden" name="id" value="${id || ''}">
      <input class="amount" name="amount" type="text" inputmode="decimal" placeholder="0.00" autocomplete="off" value="${e ? Math.abs(e.amount).toFixed(2) : pre.amount ? pre.amount.toFixed(2) : ''}" required>${pre.wish ? `<input type="hidden" name="wish" value="${esc(pre.wish)}">` : ''}${!e && S.trips.length ? `<p class="small b mt8 tripnote" ${onTrip ? '' : 'hidden'}>Trip mode is on, so this counts as trip spending. To change that, open More options.</p>` : ''}
      <label class="f">Spending money</label><div class="chips">${S.cats.filter((c) => c.kind === 'flex').map((c) => `<input type="radio" id="c_${c.id}" name="cat" value="${c.id}" ${c.id === cat ? 'checked' : ''}><label for="c_${c.id}">${esc(c.name)}</label>`).join('')}</div>
      <label class="f">Bills and gas</label><div class="chips">${S.cats.filter((c) => c.kind !== 'flex').map((c) => `<input type="radio" id="c_${c.id}" name="cat" value="${c.id}" ${c.id === cat ? 'checked' : ''}><label for="c_${c.id}">${esc(c.name)}</label>`).join('')}</div>
      <div id="datetop">${gasDay ? dateRow : ''}</div><label class="f">Note</label><input type="text" name="note" autocomplete="off" placeholder="Optional, like Chipotle" value="${esc(e ? e.note : pre.note || '')}">
      <details class="more" ${e || preDate ? 'open' : ''}><summary>More options <span class="muted small">date, card, refund, someone else, savings</span></summary>
      <label class="check"><input type="checkbox" name="refund" ${e && e.amount < 0 ? 'checked' : ''}>Refund or return, money came back</label>
      <label class="f">Receipt photo</label><div id="rcptbox">${rcptBoxHTML()}</div><input type="file" id="rcptfile" accept="image/*" hidden>
      <label class="f">Card or account</label><select name="account">${S.accounts.map((a) => `<option value="${a.id}" ${a.id === acct ? 'selected' : ''}>${esc(a.name)}${a.last4 ? ' ' + esc(a.last4) : ''}</option>`).join('')}<option value="cash" ${acct === 'cash' ? 'selected' : ''}>Cash or other</option></select>
      <div id="datemore">${gasDay ? '' : dateRow}</div>
      ${extraOn('ious') || (e && e.forOther) ? `<label class="mt check"><input type="checkbox" name="forOther" data-toggle="personbox" ${e && e.forOther ? 'checked' : ''}>Bought for someone else</label>
      <div id="personbox" ${e && e.forOther ? '' : 'hidden'}><input type="text" name="person" placeholder="Who owes you?" autocomplete="off" value="${esc(e ? e.forOther : '')}"></div>` : ''}
      <label class="f">Paid from</label>${srcOpts(e, tripOn)}
      ${e && e.amount > 0 ? `<label class="check"><input type="checkbox" name="pending" ${e.refundPending ? 'checked' : ''}>I returned this, waiting on the refund</label>` : ''}
      ${e ? `<button class="mt btn danger" type="button" data-act="delExp" data-id="${e.id}">Delete ${e.amount < 0 ? 'refund' : 'expense'}</button>` : ''}</details>
      <div class="btns sheetbar"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
    const a = $('#sheet input[name=amount]'); if (a && !e && !pre.amount) setTimeout(() => a.focus(), 50);
    if (preCat === 'gas' && !e) { const h2 = $('#sheet h2'); if (h2) h2.textContent = 'Log a fill up'; }
  }

  // ---------- forms ----------
  const forms = {
    timeOff(fd) {
      const mk = fd.get('mk'), inc = C.round2(C.num(fd.get('income')));
      if (!(inc >= 0) || String(fd.get('income')).trim() === '') { toast('Enter what you expect, even 0'); return; }
      S.timeOff = S.timeOff || {}; const old = S.timeOff[mk] || {};
      S.timeOff[mk] = { income: inc, note: (fd.get('note') || '').trim(), moved: old.moved || 0 };
      save(); closeSheet(); render();
      toast(S.incomeFix && typeof S.incomeFix[mk] === 'number' ? 'Saved. A typed income for this month still wins, so clear it in Set this month\'s income.' : 'Time off saved');
    },
    refundCame(fd) {
      const e = S.expenses.find((x) => x.id === fd.get('id')); if (!e) return;
      const amount = C.round2(C.num(fd.get('amount'))); if (!(amount > 0)) { toast('Enter the amount'); return; }
      const r = Object.assign({ id: uid(), amount: -amount, cat: e.cat, note: 'Refund: ' + (e.note || catName(e.cat)), account: e.account, date: fd.get('date') || C.today(), takeout: false, source: 'manual' }, refundFlags(e));
      S.expenses.push(r); applyBal(r); e.refundPending = false; delete e.pendSince;
      const who = iouRefund(e, amount, r);
      save(); closeSheet(); render(); toast(fm(amount) + ' refund saved' + who);
    },
    incomeFix(fd) {
      const mk = fd.get('mk'), raw = String(fd.get('amount') || '').trim();
      S.incomeFix = S.incomeFix || {};
      if (!raw) delete S.incomeFix[mk];
      else { const v = C.round2(C.num(raw)); if (!(v >= 0)) { toast('Enter an amount'); return; } S.incomeFix[mk] = v; }
      save(); closeSheet(); render(); toast(raw ? 'Income set' : 'Back to automatic');
    },
    insPay(fd) {
      const amount = C.round2(C.num(fd.get('amount'))), date = fd.get('date') || C.today(), g = S.goals.ins;
      if (!(amount > 0)) { toast('Enter the amount'); return; }
      const e = { id: uid(), amount, cat: 'insurance', note: 'Car insurance bill', account: fd.get('account'), date, paidFromSavings: false, household: false, fromFund: true, forOther: '', takeout: false, source: 'manual' };
      S.expenses.push(e); applyBal(e);
      if (g.due && fd.get('next')) g.due = C.addMonths(g.due, 6);
      save(); closeSheet(); render(); toast('Paid from the insurance fund');
    },
    forgive(fd) {
      const i = S.ious.find((x) => x.id === fd.get('id')); if (!i) return;
      const r = remaining(i); if (!(r > 0)) { closeSheet(); return; }
      const sav = fd.get('from') === 'savings';
      S.expenses.push({ id: uid(), amount: r, cat: 'other', note: 'Forgave ' + i.person + (i.reason ? ', ' + i.reason : ''), account: 'cash', date: C.today(), paidFromSavings: sav, household: false, forOther: '', takeout: false, source: 'manual', noBal: true, iouForgive: i.id });
      i.forgiven = r; i.settled = true;
      save(); closeSheet(); render(); toast(sav ? fm(r) + ' taken from savings' : fm(r) + ' added to this week');
    },
    cover(fd) {
      const amount = C.round2(C.num(fd.get('amount')));
      if (!(amount > 0)) { toast('Enter an amount'); return; }
      const c = { id: uid(), ws: fd.get('ws'), amount, date: C.today() }; (S.covers = S.covers || []).push(c); coverBal(c, 1);
      save(); closeSheet(); render(); toast(fm(amount) + ' covered with savings');
    },
    expense(fd) {
      const amount = C.round2(C.num(fd.get('amount')));
      if (!(amount > 0)) { toast('Enter an amount'); return; }
      const id = fd.get('id'), cat = fd.get('cat') || 'other', refund = !!fd.get('refund');
      const forOther = !!fd.get('forOther'), person = (fd.get('person') || '').trim();
      if (forOther && !person) { toast('Who was it for?'); return; }
      const old = id ? S.expenses.find((x) => x.id === id) : null;
      if (old && old.iouForgive && refund) { toast('A forgiven IOU cannot be a refund'); return; }
      const pend = !refund && !!fd.get('pending');
      let src = fd.get('src') || 'budget';
      if (src === 'yearly' && !(old && old.fromYearly)) src = 'budget';
      if (src === 'fund' && cat !== 'insurance') { toast('The insurance fund is only for the Car insurance type'); return; }
      const rec = { amount: refund ? -amount : amount, refundPending: pend, pendSince: pend ? (old && old.refundPending && old.pendSince) || C.today() : undefined, fromFund: src === 'fund', cat, note: (fd.get('note') || '').trim(), account: fd.get('account'), date: fd.get('date') || C.today(), paidFromSavings: src === 'sav', fromTrip: src === 'trip', fromYearly: src === 'yearly' ? old.fromYearly : '', household: src === 'hh', forOther: forOther ? person : '', takeout: !refund && cat === 'food' && src !== 'hh' };
      let exp = old, msg = refund ? 'Refund saved' : 'Saved';
      if (exp) { revertBal(exp); if (exp.yr && src !== 'yearly') { const y = S.yearly.find((x) => x.id === exp.fromYearly); if (y && exp.yr.cover) { const n = y.saved.length; y.saved = y.saved.filter((x) => x.id !== exp.yr.cover); y.from = Math.max(0, (y.from || 0) - (n - y.saved.length)); } delete exp.yr; } if (exp.billCatWas && cat !== exp.cat) delete exp.billCatWas; Object.assign(exp, rec); } else { exp = Object.assign({ id: uid(), source: 'manual', addedAt: new Date().toISOString() }, rec); S.expenses.push(exp); }
      applyBal(exp);
      if (ui.rcpt) { const id2 = exp.id, data = ui.rcpt; exp.receipt = true; V.putFile(id2, data).catch(() => toast('Could not save the photo')); }
      else if (ui.rcptDel && exp.receipt) { exp.receipt = false; V.delFile(exp.id); }
      ui.rcpt = null; ui.rcptDel = false;
      let iou = S.ious.find((i) => i.expenseId === exp.id);
      // A refund for someone else's thing is not counted, and it never opens an IOU of its own.
      if (forOther && refund) msg = 'Refund saved. If ' + person + ' owed you for it, update the IOU.';
      if (forOther && !refund) {
        const reason = rec.note || catName(cat);
        if (iou) { if (!iou.payments.length) { iou.person = person; iou.amount = C.round2(Math.max(0, amount - (iou.refunded || 0))); iou.date = rec.date; if (iou.refunded && !iou.forgiven) iou.settled = remaining(iou) <= 0.004; } iou.reason = reason; }
        else { S.ious.push({ id: uid(), person, dir: 'owedToMe', amount, reason, date: rec.date, payments: [], settled: false, expenseId: exp.id }); msg = 'Saved. IOU created for ' + person; }
      } else if (iou && !iou.payments.length) S.ious = S.ious.filter((i) => i !== iou);
      S.lastAccount = rec.account; ui.lastCat = cat;
      const wi = !old && fd.get('wish') && S.wish.find((w) => w.id === fd.get('wish'));
      if (wi) { wi.status = 'bought'; wi.decided = rec.date; wi.expId = exp.id; msg = 'Saved. Marked bought on your wishlist.'; }
      save(); closeSheet(); render(); toast(msg);
    },
    iou(fd) {
      const amount = C.round2(C.num(fd.get('amount'))), person = (fd.get('person') || '').trim();
      if (!(amount > 0) || !person) { toast('Add a person and an amount'); return; }
      S.ious.push({ id: uid(), person, dir: fd.get('dir'), amount, reason: (fd.get('reason') || '').trim(), date: fd.get('date') || C.today(), payments: [], settled: false });
      save(); closeSheet(); render(); toast('IOU added');
    },
    pay(fd) {
      const i = S.ious.find((x) => x.id === fd.get('id')); if (!i) return;
      const amt = C.round2(C.num(fd.get('amount')));
      if (!(amt > 0)) { toast('Enter an amount'); return; }
      const paid = C.round2(Math.min(amt, remaining(i))), pdate = fd.get('date') || C.today();
      i.payments.push({ date: pdate, amount: paid });
      if (i.dir === 'iOwe' && fd.get('spend') && paid > 0) { const e = { id: uid(), amount: paid, cat: 'other', note: 'Paid back ' + i.person + (i.reason ? ', ' + i.reason : ''), account: fd.get('account') || S.lastAccount, date: pdate, paidFromSavings: false, household: false, forOther: '', takeout: false, source: 'manual', iouPay: i.id }; S.expenses.push(e); applyBal(e); }
      if (remaining(i) <= 0.004) i.settled = true;
      save(); closeSheet(); render(); toast(i.settled ? 'Settled' : 'Payment logged');
    },
    contrib(fd) {
      const amt = C.round2(C.num(fd.get('amount')));
      if (!(amt > 0)) { toast('Enter an amount'); return; }
      S.goals[fd.get('k')].contribs.push({ id: uid(), date: fd.get('date') || C.today(), amount: amt, note: (fd.get('note') || '').trim() });
      save(); closeSheet(); render(); toast('Logged');
    },
    bonus(fd) {
      const amt = C.round2(C.num(fd.get('amount')));
      if (!(amt > 0)) { toast('Enter an amount'); return; }
      const k = fd.get('k'); ui.bonusGoal = k;
      S.goals[k].contribs.push({ id: uid(), date: fd.get('date') || C.today(), amount: amt, note: fd.get('src') || 'Bonus', bonus: true });
      save(); closeSheet(); render(); toast('Sent ' + fm(amt) + ' to ' + S.goals[k].name);
    },
    goaledit(fd) {
      const g = S.goals[fd.get('k')];
      g.target = Math.max(0, C.num(fd.get('target')));
      if (fd.get('k') === 'ins') { const d = fd.get('due'); g.due = d || ''; if (d && !g.start) g.start = C.addMonths(d, -6); }
      save(); closeSheet(); render();
    },
    payday(fd) {
      const d = String(fd.get('d') || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { toast('Pick a date'); return; }
      S.nextPay = d; save(); closeSheet(); render(); toast('Got it. The app will remind you on ' + C.shortDate(d) + '.');
    },
    bill(fd) {
      const name = (fd.get('name') || '').trim(), amount = C.round2(C.num(fd.get('amount')));
      if (!name || !(amount > 0)) { toast('Add a name and amount'); return; }
      const day = Math.max(0, Math.min(31, Math.round(C.num(fd.get('day'))))) || null;
      const id = fd.get('id'), b = id ? S.bills.find((x) => x.id === id) : null; if (id && !b) { closeSheet(); return; }
      let cat = fd.get('cat') || '__new'; if (cat === '__new') cat = newFixedCat(name);
      let nb = b;
      const up = changeBills(() => { if (b) { const was = b.name; Object.assign(b, { name, amount, day, cat }); renameOwnCat(b, was); } else { nb = Object.assign({ id: uid(), name, amount, day, cat, added: C.today() }, cat === 'subs' ? { reviewed: C.today() } : {}); S.bills.push(nb); } });
      setAuto(nb, !!fd.get('auto')); nb.asked = true;
      const ac = fd.get('account'); if (acctOk(ac)) nb.account = ac;
      save(); closeSheet(); render(); if (up) toast('Saved. Your monthly budget now includes it.');
    },
    acct(fd) {
      const name = (fd.get('name') || '').trim(), last4 = (fd.get('last4') || '').trim();
      if (!name) { toast('Add a nickname'); return; }
      if (last4 && !/^\d{4}$/.test(last4)) { toast('Last 4 must be exactly 4 digits'); return; }
      const id = fd.get('id'), rec = { name, last4, type: fd.get('type'), balance: C.round2(C.num(fd.get('balance'))) };
      if (id) Object.assign(S.accounts.find((a) => a.id === id), rec); else S.accounts.push(Object.assign({ id: uid() }, rec));
      save(); closeSheet(); render();
    },
    rule(fd) {
      const m = (fd.get('match') || '').trim(); if (!m) return;
      S.rules.push({ match: m, cat: fd.get('cat') }); save(); render(); toast('Rule added');
    },
    csvmap(fd) {
      const im = ui.imp;
      im.map = { sig: im.sig, date: +fd.get('date'), desc: +fd.get('desc'), amount: +fd.get('amount'), sign: fd.get('sign') };
      S.csvMap = im.map; save(); csvToReview(); render();
    },
    afford(fd, form) { /* live only */ },
    wiz(fd) {
      wizSave(ui.wiz, fd);
      const i = wizSteps().indexOf(ui.wiz);
      if (ui.wiz === 'done') { S.setupDone = true; S.setupV = 2; save(); closeSheet(); render(); toast('All set'); if (!S.tourDone) setTimeout(tour, 600); return; }
      save(); render(); wizShow(wizSteps()[i + 1]);
    },
    paycheck(fd) {
      const amount = C.round2(C.num(fd.get('amount'))), date = fd.get('date') || C.today();
      if (!(amount > 0)) { toast('Enter the amount'); return; }
      const p = payPlan(amount, date);
      S.paychecks = S.paychecks || [];
      const dup = S.paychecks.find((x) => C.cents(x.amount) === C.cents(amount) && Math.abs(C.daysBetween(x.date, date)) <= 3);
      if (dup && !confirm('You already logged a ' + fm(dup.amount) + ' paycheck on ' + C.shortDate(dup.date) + '. Log this one too?')) return;
      // The paycheck remembers what it added, so deleting it later undoes all of it.
      const pc = { id: uid(), date, amount, v: 2, goals: [] }; S.paychecks.push(pc);
      if (fd.get('toGoals')) p.goals.forEach((g) => { if (S.goals[g.k]) { const c = { id: uid(), date, amount: g.v, note: 'From paycheck', fromPay: pc.id }; S.goals[g.k].contribs.push(c); pc.goals.push(c.id); } });
      if (fd.get('toChk')) { const a = S.accounts.find((x) => x.type === 'checking'); if (a) { a.balance = C.round2((a.balance || 0) + amount); pc.chk = a.id; } }
      // A total typed for the month before all the checks were in. Once the paychecks add up to more, they are the real number.
      const pm = C.monthKey(date), typed = (S.incomeFix || {})[pm], over = typeof typed === 'number' && loggedPay(pm) > typed + 0.004;
      if (over) delete S.incomeFix[pm];
      save(); closeSheet(); render(); toast(over ? 'Paycheck logged. It is more than the ' + fm(typed) + ' you typed for ' + C.monthName(pm) + ', so the app counts your paychecks now.' : 'Paycheck logged');
    },
    cardplan(fd) {
      const a = S.accounts.find((x) => x.id === fd.get('id')); if (!a) { closeSheet(); return; }
      const plan = fd.get('plan') || '', months = Math.max(1, Math.min(120, Math.round(C.num(fd.get('months'))) || 12)), apr = Math.max(0, Math.min(100, C.round2(C.num(fd.get('apr')))));
      const due = Math.round(C.num(fd.get('dueDay'))), mp = C.round2(C.num(fd.get('minPay'))), mk = C.monthKey(C.today());
      if (plan === 'payoff' && (a.plan !== 'payoff' || a.payMonths !== months || !a.payStart)) { a.payStart = mk; a.payMonths = months; }
      a.plan = plan; a.apr = apr || 0; a.minPay = mp > 0 ? mp : 0; a.dueDay = due >= 1 && due <= 31 ? due : 0;
      save(); closeSheet(); render(); if (plan === 'payoff' && a.balance > 0) cardResult(a.id, null); else toast(plan ? 'Plan saved' : 'Plan removed');
    },
    cardcheck(fd) {
      const a = S.accounts.find((x) => x.id === fd.get('id')); if (!a) { closeSheet(); return; }
      const bal = C.round2(C.num(fd.get('balance'))); if (!(bal >= 0)) { toast('Enter the balance'); return; }
      const dmv = String(fd.get('dm') || ''), mk = /^\d{4}-\d{2}$/.test(dmv) ? dmv : C.monthKey(C.today()), min = C.round2(C.num(fd.get('min'))), prev = (a.hist || []).filter((x) => x.mk !== mk).sort((x, y) => (x.mk < y.mk ? -1 : 1)).pop() || null;
      if (min > 0) a.minPay = min;
      a.balance = bal; a.hist = (a.hist || []).filter((x) => x.mk !== mk);
      const r = cardPlanRows(C.monthKey(C.today())).rows.find((x) => x.a.id === a.id);
      a.hist.push({ mk, date: C.today(), bal, req: r ? r.req : 0 }); a.hist = a.hist.sort((x, y) => (x.mk < y.mk ? -1 : 1)).slice(-36);
      save(); closeSheet(); render(); cardResult(a.id, prev);
    },
    paycard(fd) {
      const c = S.accounts.find((x) => x.id === fd.get('id')), src = S.accounts.find((x) => x.id === fd.get('from'));
      const amt = C.round2(C.num(fd.get('amount')));
      if (!c || !(amt > 0)) { toast('Enter an amount'); return; }
      c.balance = C.round2((c.balance || 0) - amt);
      if (src) src.balance = C.round2((src.balance || 0) - amt);
      S.transfers = S.transfers || []; S.transfers.push({ id: uid(), date: fd.get('date') || C.today(), from: src ? src.id : '', to: c.id, amount: amt });
      save(); closeSheet(); render(); toast('Payment logged');
    },
    async mahiPass(fd) {
      const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('money-app|' + String(fd.get('p') || '').trim())))).map((b) => b.toString(16).padStart(2, '0')).join('');
      if (h !== MAHI_PASS) { const err = $('#lockerr'); if (err) err.textContent = 'Wrong password'; const pp = $('input[name=p]'); if (pp) { pp.value = ''; pp.focus(); } return; }
      ui.mahiOk = true; welcome();
    },
    async setup(fd) {
      const blank = fd.get('persona') === 'blank';
      if (!blank && !ui.mahiOk) { ui.wpick = 'mahi'; welcome(); return; }
      if (fd.get('nolock')) {
        $('#lockbtn').disabled = true;
        S = blank ? blankState() : defaultState();
        await V.createAuto(S);
        setPinHint(false);
        startSession();
        return;
      }
      const p = fd.get('p') || '', p2 = fd.get('p2') || '', err = $('#lockerr');
      if (!/^\d{6}$/.test(p)) { err.textContent = 'Use exactly 6 digits'; return; }
      if (p !== p2) { err.textContent = 'PINs do not match'; return; }
      setPinHint(true);
      err.textContent = ''; $('#lockbtn').textContent = 'Creating'; $('#lockbtn').disabled = true;
      S = blank ? blankState() : defaultState();
      await V.create(p, S);
      startSession();
    },
    async unlock(fd) {
      const err = $('#lockerr'); err.textContent = ''; $('#lockbtn').disabled = true; $('#lockbtn').textContent = 'Checking';
      try { const st = await V.unlock(fd.get('p') || ''); S = Object.assign(defaultState(), st || {}); startSession(); }
      catch (e) { fails++; await new Promise((r) => setTimeout(r, Math.min(4000, fails * 600))); err.textContent = pinHintOn() ? 'That PIN is not right' : 'That passcode is not right'; const pf = $('input[name=p]'); if (pf) { pf.value = ''; pf.focus(); } $('#lockbtn').disabled = false; $('#lockbtn').textContent = 'Unlock'; }
    },
    async setpin(fd) {
      const n = fd.get('n') || '';
      if (!/^\d{6}$/.test(n)) { toast('Use exactly 6 digits'); return; }
      if (n !== fd.get('n2')) { toast('PINs do not match'); return; }
      try { await flush(); await V.setPass(n, S); setPinHint(true); closeSheet(); render(); toast('PIN is on'); }
      catch (e) { toast(e.message); }
    },
    async rmpin(fd) {
      try { await flush(); await V.makeAuto(fd.get('o') || '', S); setPinHint(false); closeSheet(); render(); toast('PIN removed'); }
      catch (e) { toast(e.message); }
    },
    async chpass(fd) {
      const n = fd.get('n') || '';
      if (!/^\d{6}$/.test(n)) { toast('Use exactly 6 digits'); return; }
      if (n !== fd.get('n2')) { toast('New PINs do not match'); return; }
      try { await flush(); await V.changePass(fd.get('o') || '', n, S); setPinHint(true); closeSheet(); toast('PIN changed. ' + bioCap + ' was turned off.'); fillFaceBox(); }
      catch (e) { toast(e.message); }
    },
    async faceon(fd) {
      try { await V.enableFace(fd.get('p') || ''); closeSheet(); toast(bioCap + ' is on'); fillFaceBox(); }
      catch (e) { toast(e.message); }
    },
    async restore(fd) {
      try {
        S = Object.assign(defaultState(), await V.importBackup(ui.pendingBackup, fd.get('p') || ''));
        setPinHint(!V.isAuto() && /^\d{6}$/.test(fd.get('p') || ''));
        ui.pendingBackup = null; closeSheet(); startSession(); toast('Backup restored');
      } catch (e) { toast(e.message || 'Could not restore'); }
    }
  };
  let fails = 0;

  // ---------- actions ----------
  const actions = {
    tab(d) { ui.tab = d.t; ui.more = null; render(); window.scrollTo(0, 0); },
    mode(d) {
      if (d.m !== S.mode) {
        const mk = C.monthKey(C.today());
        S.modeLog = (S.modeLog || [{ mk: '0000-00', mode: S.mode }]).filter((x) => x.mk !== mk);
        // Switching back in the same month undoes the switch. Otherwise it remembers the day, so earlier weeks keep their limit.
        if (modeFor(mk) !== d.m || !S.modeLog.length) S.modeLog.push({ mk, mode: d.m, d: C.today() });
      }
      const was = S.mode; S.mode = d.m; save(); render();
      if (was !== d.m) toast('Now on the ' + (d.m === 'school' ? 'school year' : 'summer') + ' budget');
    },
    settings() { ui.tab = 'more'; ui.more = 'security'; render(); fillFaceBox(); window.scrollTo(0, 0); },
    add() { addSheet(); },
    logGas() { addSheet(null, 'gas'); },
    addToWeek(d) { addSheet(null, null, d.d); },
    moveLeftover(d) {
      const lo = LO(), amt = leftToMove(d.mk); if (!(amt > 0)) return;
      lo.moved[d.mk] = C.round2((lo.moved[d.mk] || 0) + amt);
      const c = { id: uid(), date: C.today(), amount: amt, note: 'Left over from ' + C.monthName(d.mk), left: d.mk }; S.goals.gen.contribs.push(c);
      if (balOn()) {
        const chk = S.accounts.find((a) => a.type === 'checking'), sav = S.accounts.find((a) => a.type === 'savings');
        if (chk && sav) { chk.balance = C.round2((chk.balance || 0) - amt); sav.balance = C.round2((sav.balance || 0) + amt); c.bal = true; }
      }
      save(); render(); toast(fm(amt) + ' added to savings');
    },
    addFixed() {
      newFixedCat('New bill');
      save(); render();
      setTimeout(() => { const el = document.querySelector(`input[aria-label="New bill amount"]`); const nm = el && el.previousElementSibling && el.previousElementSibling.querySelector('input'); if (nm) { nm.focus(); nm.select(); } }, 50);
    },
    addType() { S.cats.splice(S.cats.findIndex((c) => c.id === 'other'), 0, { id: uid(), name: 'New type', kind: 'flex' }); save(); render(); },
    delType(d) {
      const n = S.expenses.filter((e) => e.cat === d.id).length, c = S.cats.find((x) => x.id === d.id); if (!c) return;
      if (c.kind === 'fixed' && (n || S.bills.some((b) => b.cat === c.id))) { toast(c.name + ' has payments or bills, so set it to 0 instead'); return; }
      if (!confirm(n ? 'Remove ' + c.name + '? Its ' + n + ' purchase' + (n === 1 ? '' : 's') + ' will move to Other.' : 'Remove ' + c.name + '?')) return;
      S.expenses.forEach((e) => { if (e.cat === d.id) e.cat = 'other'; });
      S.rules.forEach((r) => { if (r.cat === d.id) r.cat = 'other'; });
      S.bills.forEach((x) => { if (x.cat === d.id) x.cat = 'other'; });
      if (c.kind === 'fixed') ['school', 'summer'].forEach((m) => { delete S.budget[m].amounts[c.id]; });
      S.cats = S.cats.filter((x) => x !== c); save(); render();
    },
    weekDetail() { ui.tab = 'budget'; ui.more = null; ui.bview = 'week'; ui.wOff = 0; render(); window.scrollTo(0, 0); },
    editExp(d) { addSheet(d.id); },
    gasDay(d) { const i = $('#sheet input[name=date]'); if (i) i.value = d.v; document.querySelectorAll('#sheet [data-act=gasDay]').forEach((b) => b.classList.toggle('primary', b.dataset.v === d.v)); },
    delExp(d) {
      const e = S.expenses.find((x) => x.id === d.id); if (!e) return;
      revertBal(e); if (e.receipt) V.delFile(e.id);
      autoForget(e);
      S.expenses = S.expenses.filter((x) => x !== e);
      S.ious = S.ious.filter((i) => !(i.expenseId === e.id && !i.payments.length));
      if (e.iouCut) { const i = S.ious.find((x) => x.id === e.iouCut.id); if (i) { i.amount = C.round2(i.amount + e.iouCut.v); i.refunded = C.round2(Math.max(0, (i.refunded || 0) - e.iouCut.v)); if (!i.forgiven) i.settled = remaining(i) <= 0.004; } }
      yrUndo(e);
      if (e.iouForgive) { const i = S.ious.find((x) => x.id === e.iouForgive); if (i) { i.settled = false; delete i.forgiven; } }
      (S.wish || []).forEach((w) => { if (w.expId === e.id && w.status === 'bought') { w.status = 'want'; delete w.expId; } });
      save(); closeSheet(); render(); toast(e.iouForgive ? 'Deleted. The IOU is open again.' : 'Deleted');
    },
    closeSheet() { closeSheet(); },
    modeSheet() {
      openSheet(`<h2>Budget mode</h2><p class="muted">Switch when school ends or summer starts. School year keeps a weekly limit. Summer follows each paycheck instead.</p><div class="seg mt8"><button class="${S.mode === 'school' ? 'on' : ''}" data-act="modePick" data-m="school">School year</button><button class="${S.mode === 'summer' ? 'on' : ''}" data-act="modePick" data-m="summer">Summer</button></div>${S.mode === 'summer' ? `<label class="check mt12"><input type="checkbox" data-act="toggleSummerPay" ${S.summerByPay !== false ? 'checked' : ''}>Follow each paycheck instead of a weekly limit</label><p class="muted small">Untick it to use a strict weekly budget in summer too.</p>` : ''}<div class="btns"><button class="btn" data-act="closeSheet">Cancel</button></div>`);
    },
    modePick(d) { actions.mode(d); closeSheet(); },
    summerWeekly() { setByPay(false); save(); render(); toast('Summer now uses a weekly limit'); },
    summerByPay() { setByPay(true); save(); render(); toast('Summer now follows each paycheck'); },
    toggleSummerPay(d, el) { setByPay(el.checked); save(); render(); },
    payHistory() {
      const per = payPeriods().slice().reverse();
      openSheet(`<h2>Past paychecks</h2><p class="muted">Each paycheck until the next one.</p>` + per.map((p) => { const left = C.round2(p.amount - p.spent); return `<div class="item"><div class="row"><b>${C.shortDate(p.start)}${p.end ? ' to ' + C.shortDate(p.end) : ', now'}</b><b>${fm(p.amount)}</b></div><div class="row muted small"><span>Spent ${fm(p.spent)} (spending money ${fm(p.flex)})${p.saved > 0 ? ', moved ' + fm(p.saved) + ' to savings' : ''}</span><span class="${left < 0 ? 'r' : 'g'}">${left < 0 ? fm(-left) + ' over' : fm(left) + ' kept'}</span></div></div>`; }).join('') + `<div class="btns"><button class="btn" data-act="closeSheet">Close</button></div>`);
    },
    sheetBg(d, el, ev) { if (ev.target === el) closeSheet(); },
    bview(d) { if (d.go) { ui.tab = 'budget'; ui.more = null; ui.mk = null; } ui.bview = d.v; render(); if (d.go) window.scrollTo(0, 0); },
    wnav(d) { ui.wOff = Math.min(0, ui.wOff + +d.d); render(); },
    mnav(d) { ui.mk = C.shiftMonthKey(ui.mk || C.monthKey(C.today()), +d.d); render(); },
    billsFor(d) { ui.bmk = d.mk; actions.openMore({ v: 'bills' }); },
    bnav(d) { ui.bmk = C.shiftMonthKey(ui.bmk || C.monthKey(C.today()), +d.d); render(); },
    rnav(d) {
      const t = C.today();
      if ((ui.rper || 'week') === 'week') { const n = C.addDays(ui.rws || C.weekStart(t), 7 * +d.d); if (n <= t) ui.rws = n; }
      else { const n = C.shiftMonthKey(ui.rmk || C.monthKey(t), +d.d); if (n <= C.monthKey(t)) ui.rmk = n; }
      render();
    },
    rper(d) { ui.rper = d.v; render(); },
    async shareReport() {
      const text = reportText(report());
      try {
        let shared = false;
        if (navigator.share) { try { await navigator.share({ title: 'Spending report', text }); shared = true; } catch (e) { if (e && e.name === 'AbortError') return; } }
        if (!shared) { await navigator.clipboard.writeText(text); toast('Copied'); }
      } catch (e) { toast('Could not share'); }
    },
    async csvReport() {
      const r = report(), q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const rows = [['Date', 'Description', 'Category', 'Account', 'Amount', 'Counted']].concat(r.all.slice().sort((a, c) => a.date.localeCompare(c.date)).map((e) => {
        const a = S.accounts.find((x) => x.id === e.account);
        return [e.date, e.note || '', catName(e.cat), a ? a.name : '', e.amount.toFixed(2), counted(e) ? 'yes' : 'no'];
      }));
      try { await saveFile(rows.map((x) => x.map(q).join(',')).join('\n'), 'money-' + r.per + '-' + r.from + '.csv', 'text/csv'); }
      catch (e) { if (e && e.name !== 'AbortError') toast('Could not save'); }
    },
    moreHist() { ui.hist += 40; render(); },
    histClear() { ['hq', 'hcat', 'hrng', 'hmin', 'hmax', 'hsort', 'hfrom', 'hto'].forEach((k) => { ui[k] = ''; }); ui.hist = 40; render(); },
    sundayWeek() { ui.tab = 'more'; ui.more = 'recap'; ui.rper = 'week'; ui.rws = C.addDays(C.weekStart(C.today()), -7); render(); },
    sundayIous() { ui.tab = 'ious'; render(); },
    setPinNow() {
      openSheet(`<h2>Set a PIN</h2><form data-form="setpin"><label class="f">New 6 digit PIN</label><input type="password" name="n" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" required><label class="f">Repeat PIN</label><input type="password" name="n2" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" required><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Set PIN</button></div></form>`);
    },
    removePin() {
      openSheet(`<h2>Remove PIN</h2><p class="muted">The app will open without asking for anything. Your data stays on this phone, but anyone who opens the app can see it.</p><form data-form="rmpin"><label class="f">Current PIN</label><input type="password" name="o" autocomplete="current-password" required><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn danger" type="submit">Remove</button></div></form>`);
    },
    setupMahi() { setupForm(); },
    setupNew() {
      if (S.setupDone && !confirm('Start over with a blank budget? Your income, bills, and budget amounts are cleared. What you logged stays.')) return;
      S = blankKeep(S);
      save(); setupForm();
    },
    setupSkip() { wizForm(); S.setupDone = true; S.dismissed.v2 = true; save(); closeSheet(); render(); if (!S.tourDone) setTimeout(tour, 600); },
    dismissV2() { S.dismissed.v2 = true; save(); render(); },
    dismissGaps() { S.dismissed['gap' + C.monthKey(C.today())] = true; save(); render(); },
    dismissSubs() { S.dismissed['subs' + C.monthKey(C.today())] = true; save(); render(); },
    wizBack() { wizForm(); save(); wizShow(wizSteps()[Math.max(0, wizSteps().indexOf(ui.wiz) - 1)]); },
    wizAddCard() { wizForm(); const n = S.accounts.filter((a) => a.type === 'card').length + 1; S.accounts.push({ id: uid(), name: 'Card ' + n, last4: '', type: 'card', balance: 0 }); save(); wizShow('accounts'); },
    wizRmCard(d) {
      wizForm();
      if (S.expenses.some((e) => e.account === d.id) && !confirm('Purchases are logged on this card. Remove it anyway? The purchases stay.')) return;
      S.accounts = S.accounts.filter((a) => a.id !== d.id); if (S.lastAccount === d.id) S.lastAccount = (S.accounts[0] || {}).id; save(); wizShow('accounts');
    },
    wizAddBill() { wizForm(); S.bills.push({ id: uid(), name: 'New bill', amount: 0, day: null, cat: 'subs', added: C.today(), reviewed: C.today(), auto: true, autoSince: C.monthKey(C.today()) }); save(); wizShow('bills'); },
    wizRmBill(d) { wizForm(); changeBills(() => { S.bills = S.bills.filter((b) => b.id !== d.id); }); save(); wizShow('bills'); },
    subKeep(d) { const b = S.bills.find((x) => x.id === d.id); if (b) { b.reviewed = C.today(); save(); render(); toast('Checked. It will ask again in 3 months.'); } },
    subCancel(d) { const b = S.bills.find((x) => x.id === d.id); if (b && confirm('Remove ' + b.name + ' from your bills? Past payments stay in your history.')) { S.bills = S.bills.filter((x) => x !== b); save(); render(); toast('Removed. That saves ' + fm(b.amount * 12) + ' a year.'); } },
    icsOpen() {
      const url = URL.createObjectURL(new Blob([icsText()], { type: 'text/calendar' }));
      const a = document.createElement('a'); a.href = url; if (/Android/i.test(navigator.userAgent)) a.download = 'money-reminders.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
    async icsShare() { try { await saveFile(icsText(), 'money-reminders.ics', 'text/calendar'); } catch (e) { if (e && e.name !== 'AbortError') toast('Could not share'); } },
    fixBudget() {
      const f = $('#sheet form[data-form=paycheck]'); if (!f) return;
      const fd = new FormData(f), amt = C.round2(C.num(fd.get('amount'))), date = fd.get('date') || C.today();
      const p = payPlan(amt, date); if (p.left >= 0) return;
      ui.fixPay = { amt, date };
      const o = fixOptions(-p.left);
      ui.fixOpts = o.opts;
      openSheet(`<h2>Fix the budget</h2><p class="muted">This check is ${fm(-p.left)} short. To cover it every payday, your ${S.mode === 'school' ? 'School year' : 'Summer'} plan needs ${fm(o.cut)} less a month. Pick one:</p>` +
        (o.opts.length ? o.opts.map((x, i) => card(x.t, x.ch.map((c) => `<div class="row item"><span>${esc(c.label)}</span><b>${fm(c.from)} to ${fm(c.to)} <span class="muted small">${c.unit}</span></b></div>`).join('') + `<button class="mt8 btn primary" data-act="fixApply" data-i="${i}">Use this</button>`, 'inset')).join('')
          : '<p class="r">There is not enough in spending money and savings to cover it. Lower a fixed bill in Budget and income, or check your take home amount.</p>') +
        `<button class="mt btn" data-act="fixKeep">Leave the budget, this check was just low</button>`);
    },
    fixApply(d) {
      const x = ui.fixOpts && ui.fixOpts[+d.i]; if (!x) return;
      const b = budgetOf(), wpm = 52 / 12;
      x.ch.forEach((c) => {
        if (c.kind === 'food') setFoodWeek(S.mode, c.to);
        else if (c.kind === 'cat') b.amounts[c.id] = c.to;
        else b.savings[c.id] = c.to;
      });
      save(); render(); toast('Budget updated'); actions.paycheck(ui.fixPay);
    },
    fixKeep() { actions.paycheck(ui.fixPay); },
    paycheck(pre) {
      const t = pre && pre.date ? pre.date : C.today(), amt = pre && pre.amt ? pre.amt : perCheck(), hasChk = extraOn('cards') && S.accounts.some((a) => a.type === 'checking');
      openSheet(`<h2>I got paid</h2><p class="muted">See where this paycheck should go before you spend any of it.</p><form data-form="paycheck" data-live="pay"><label class="f">Take home amount</label><input class="amount" type="text" inputmode="decimal" name="amount" value="${amt ? amt.toFixed(2) : ''}" placeholder="0.00" autocomplete="off"><label class="f">Payday</label><input type="date" name="date" value="${t}"><div id="payout">${payPlanHTML(amt, t)}</div><label class="mt check"><input type="checkbox" name="toGoals" checked>Log the savings part to my goals</label>${hasChk ? `<label class="check"><input type="checkbox" name="toChk" ${S.autoBal ? 'checked' : ''}>Add it to my checking balance</label>` : ''}<div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
      applyWidths();
    },
    payCard(d) {
      const c = S.accounts.find((x) => x.id === d.id), srcs = S.accounts.filter((a) => a.type !== 'card');
      openSheet(`<h2>Paid ${esc(c.name)}</h2><form data-form="paycard"><input type="hidden" name="id" value="${c.id}"><label class="f">Amount paid</label><input class="amount" type="text" inputmode="decimal" name="amount" value="${(isFinite(parseFloat(d.amt)) ? parseFloat(d.amt) : (c.balance || 0)).toFixed(2)}" autocomplete="off"><label class="f">Paid from</label><select name="from">${srcs.map((a) => `<option value="${a.id}" ${a.type === payType() ? 'selected' : ''}>${esc(a.name)}${a.last4 ? ' ' + esc(a.last4) : ''}</option>`).join('')}<option value="">Somewhere else</option></select><label class="f">Date</label><input type="date" name="date" value="${C.today()}"><p class="muted small">Lowers what the card owes and takes it out of the account you pick.</p><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
    },
    toggleAutoBal(d, el) { S.autoBal = el.checked; if (S.autoBal) S.balSince = C.today(); save(); render(); toast(S.autoBal ? 'Purchases from today on will update balances' : 'Automatic balances off'); },
    coverSheet(d) {
      const ws = d.ws, need = coverNeed(ws), cv = coverOf(ws);
      openSheet(`<h2>Cover with savings</h2><p class="muted">Use savings instead of making the next weeks pay it back. This week's spending money goes up by this amount.</p><form data-form="cover"><input type="hidden" name="ws" value="${ws}"><label class="f">Amount</label><input type="text" inputmode="decimal" name="amount" value="${need.toFixed(2)}"><p class="muted small">Move this much from savings to checking. General savings goes down by it, and the end of the month does not ask you to pull it again.</p><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Cover it</button></div></form>${cv ? `<p class="muted small mt">Already covered this week: ${fm(cv)}.</p><button class="mt btn small danger" data-act="uncover" data-ws="${ws}">Undo cover</button>` : ''}`);
    },
    uncover(d) { const mine = (c) => (d.id ? c.id === d.id : c.ws === d.ws); if (d.id && !confirm('Undo this cover? That week goes back to its lower limit.')) return; (S.covers || []).filter(mine).forEach((c) => coverBal(c, -1)); S.covers = (S.covers || []).filter((c) => !mine(c)); save(); closeSheet(); render(); toast('Cover removed'); },
    offSheet(d) {
      const mk = d.mk, o = offOf(mk), usual = usualPay(mk);
      openSheet(`<h2>Time off in ${C.monthName(mk)}</h2><p class="muted">Your usual pay is ${fm(usual)} a month. Type what you expect to get this month instead. The app shows what you miss and what comes out of savings, and the month does not count against your weekly money afterward.</p><form data-form="timeOff"><input type="hidden" name="mk" value="${mk}"><label class="f">Pay you expect this month</label><input class="amount" type="text" inputmode="decimal" name="income" autocomplete="off" value="${o ? o.income.toFixed(2) : ''}" placeholder="${usual.toFixed(2)}" required><p class="muted small">Tip: one paycheck instead of two is about ${fm(perCheck())}.</p><label class="f">Note</label><input type="text" name="note" autocomplete="off" placeholder="Optional, like Florida trip" value="${esc(o ? o.note || '' : '')}"><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>${o ? `<button class="mt btn danger" data-act="offDel" data-mk="${mk}">Remove time off</button>` : ''}`);
    },
    offDel(d) { if (S.timeOff) delete S.timeOff[d.mk]; save(); closeSheet(); render(); toast('Time off removed'); },
    offMoved(d) {
      const o = offOf(d.mk), amt = C.round2(+d.amt); if (!o || !(amt > 0)) return;
      o.moved = C.round2((o.moved || 0) + amt);
      if (balOn()) { const chk = S.accounts.find((a) => a.type === 'checking'), sav = S.accounts.find((a) => a.type === 'savings'); if (chk && sav) { chk.balance = C.round2((chk.balance || 0) + amt); sav.balance = C.round2((sav.balance || 0) - amt); } }
      save(); render(); toast(fm(amt) + ' moved from savings');
    },
    pullSav(d) {
      const amt = C.round2(+d.amt); if (!(amt > 0)) return;
      S.pulled = S.pulled || {}; S.pulled[d.mk] = C.round2((S.pulled[d.mk] || 0) + amt);
      if (balOn()) { const chk = S.accounts.find((a) => a.type === 'checking'), sav = S.accounts.find((a) => a.type === 'savings'); if (chk && sav) { chk.balance = C.round2((chk.balance || 0) + amt); sav.balance = C.round2((sav.balance || 0) - amt); } }
      save(); render(); toast(fm(amt) + ' pulled from savings for ' + C.monthName(d.mk));
    },
    // Puts back a pull you marked by mistake. Home asks again if that month is still short.
    unpull(d) {
      const amt = C.round2((S.pulled || {})[d.mk] || 0); if (!(amt > 0) || !confirm('Undo the ' + fm(amt) + ' you pulled for ' + C.monthName(d.mk) + '?')) return;
      delete S.pulled[d.mk];
      if (balOn()) { const chk = S.accounts.find((a) => a.type === 'checking'), sav = S.accounts.find((a) => a.type === 'savings'); if (chk && sav) { chk.balance = C.round2((chk.balance || 0) - amt); sav.balance = C.round2((sav.balance || 0) + amt); } }
      save(); closeSheet(); render(); toast(fm(amt) + ' put back in savings');
    },
    delPay(d) {
      const pc = (S.paychecks || []).find((x) => x.id === d.id); if (!pc) return;
      if (!confirm('Delete the ' + fm(pc.amount) + ' paycheck from ' + C.shortDate(pc.date) + '?')) return;
      S.paychecks = S.paychecks.filter((x) => x !== pc);
      Object.values(S.goals).forEach((g) => { g.contribs = (g.contribs || []).filter((c) => !(c.fromPay === pc.id || (pc.goals || []).includes(c.id))); });
      if (pc.chk) { const a = S.accounts.find((x) => x.id === pc.chk); if (a) a.balance = C.round2((a.balance || 0) - pc.amount); }
      save(); render(); toast(pc.v ? 'Paycheck deleted' : 'Paycheck deleted. If it added to your goals or checking, fix those by hand.');
    },
    toggleTimeOff(d, el) { S.timeOffOn = el.checked; save(); render(); },
    toggleShort(d, el) { S.shortFromSav = el.checked; save(); render(); },
    tour() { ui.tourI = 0; tour(); },
    tourNext() { ui.tourI = (ui.tourI || 0) + 1; tour(); },
    tourEnd() { ui.tourI = 0; S.tourDone = true; save(); closeSheet(); },
    cardPlan(d) { cardPlanSheet(d.id); },
    cardCheck(d) { cardCheckSheet(d.id); },
    todoLater(d) { S.dismissed['todo' + d.k + C.today()] = true; save(); render(); },
    todoSkip(d) { S.dismissed['todo' + d.k] = true; save(); render(); toast('Got it. The app will look for your next payday.'); },
    balDone() { S.balCheck = C.monthKey(C.today()); save(); render(); toast('Nice. Fix any balance in Cards and balances if it was off.'); },
    refundCame(d) {
      const e = S.expenses.find((x) => x.id === d.id); if (!e) return;
      openSheet(`<h2>Refund came back</h2><p class="muted">${esc(e.note || catName(e.cat))}, bought ${C.shortDate(e.date)}. It goes back into the week it lands in.</p><form data-form="refundCame"><input type="hidden" name="id" value="${e.id}"><label class="f">Amount back</label><input class="amount" type="text" inputmode="decimal" name="amount" autocomplete="off" value="${e.amount.toFixed(2)}" required><label class="f">Date it came</label><input type="date" name="date" value="${C.today()}"><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save refund</button></div></form><button class="mt btn" data-act="refundNo" data-id="${e.id}">It is not coming, stop reminding me</button>`);
    },
    refundNo(d) { const e = S.expenses.find((x) => x.id === d.id); if (e) { e.refundPending = false; delete e.pendSince; } save(); closeSheet(); render(); },
    fixIncome(d) {
      const mk = d.mk, fix = (S.incomeFix || {})[mk], p = loggedPay(mk);
      openSheet(`<h2>Income for ${C.monthName(mk)}</h2><p class="muted">${p ? 'Paychecks logged: ' + fm(p) + '.' : 'No paychecks logged.'} Type what you really got this month, even 0. Leave it empty to go back to automatic.</p><form data-form="incomeFix"><input type="hidden" name="mk" value="${mk}"><input class="amount" type="text" inputmode="decimal" name="amount" autocomplete="off" value="${typeof fix === 'number' ? fix.toFixed(2) : ''}" placeholder="Automatic"><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
    },
    insPaySheet() {
      const g = S.goals.ins, tot = goalTotal('ins'), amt = g.target || tot;
      openSheet(`<h2>Pay the insurance bill</h2><p class="muted">This comes out of the insurance fund, not your budget, so it is not counted as spending twice. The fund has ${fmPot(tot)}.</p><form data-form="insPay"><label class="f">Amount paid</label><input class="amount" type="text" inputmode="decimal" name="amount" autocomplete="off" value="${amt > 0 ? amt.toFixed(2) : ''}" required><label class="f">Paid with</label><select name="account">${S.accounts.map((a) => `<option value="${a.id}" ${a.id === S.lastAccount ? 'selected' : ''}>${esc(a.name)}${a.last4 ? ' ' + esc(a.last4) : ''}</option>`).join('')}<option value="cash">Cash or other</option></select><label class="f">Date</label><input type="date" name="date" value="${C.today()}">${g.due ? `<label class="mt check"><input type="checkbox" name="next" checked>Move the due date to ${C.shortDate(C.addMonths(g.due, 6))}</label>` : ''}<div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
    },
    forgiveSheet(d) {
      const i = S.ious.find((x) => x.id === d.id); if (!i) return; const r = remaining(i);
      openSheet(`<h2>Forgive ${esc(i.person)}</h2><p class="muted">They will not pay back the ${fm(r)}, so it becomes your own spending. Where should it come from?</p><form data-form="forgive"><input type="hidden" name="id" value="${i.id}"><div class="col"><button class="btn primary" type="submit" name="from" value="week">This week's spending money</button><button class="btn" type="submit" name="from" value="savings">My savings</button><button class="btn" type="button" data-act="closeSheet">Cancel</button></div></form>`);
    },
    toggleSettle(d, el) { S.overSettle = el.checked; save(); render(); },
    toggleOver(d, el) { S.overCarry = el.checked; if (S.overCarry && !S.overSince) S.overSince = C.weekStart(C.today()); save(); render(); },
    toggleRoll(d, el) { S.rollover = el.checked; if (S.rollover && !S.rollSince) S.rollSince = C.weekStart(C.today()); save(); render(); },
    rcptPick() { $('#rcptfile').click(); },
    rcptClear() { ui.rcpt = null; ui.rcptDel = true; $('#rcptbox').innerHTML = rcptBoxHTML(); },
    async rcptView() {
      const box = $('#rcptbox');
      try { const data = await V.getFile(ui.rcptFor); box.innerHTML = data ? `<img class="thumb big" src="${data}" alt="Receipt"><button type="button" class="mt8 btn small danger" data-act="rcptClear">Remove photo</button>` : '<p class="muted small">Photo not found.</p>'; }
      catch (e) { toast('Could not open the photo'); }
    },
    quickSetup() { setupStart(); },
    dismissBackup() { S.dismissed['bk' + C.today()] = true; save(); render(); },
    dismissSun() { S.dismissed['sun' + C.today()] = true; save(); render(); },
    openMore(d) {
      if (d.v === 'search') { ui.tab = 'budget'; ui.bview = 'hist'; ui.more = null; render(); window.scrollTo(0, 0); return; }
      if (d.v === 'trip' && !d.keep) ui.tripId = null;
      if (d.v === 'homeEdit') ui.homeFrom = null; if (d.v === 'log') loadLog(true); ui.tab = 'more'; ui.more = d.v; ui.imp = null; render(); window.scrollTo(0, 0); if (d.v === 'security') fillFaceBox(); if (d.v === 'afford') setTimeout(() => { const p = $('input[name=price]'); if (p) p.focus(); }, 50); },
    moreBack() { ui.more = null; ui.imp = null; render(); },
    // IOUs
    addIou() {
      openSheet(`<h2>Add an IOU</h2><form data-form="iou"><label class="f">Direction</label><select name="dir"><option value="owedToMe">They owe me</option><option value="iOwe">I owe them</option></select><label class="f">Person</label><input type="text" name="person" autocomplete="off" required><label class="f">Amount</label><input type="text" inputmode="decimal" name="amount" autocomplete="off" required><label class="f">Reason</label><input type="text" name="reason" autocomplete="off"><label class="f">Date</label><input type="date" name="date" value="${C.today()}"><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Add</button></div></form>`);
    },
    payIou(d) {
      const i = S.ious.find((x) => x.id === d.id);
      const me = i.dir === 'iOwe', full = d.full ? remaining(i).toFixed(2) : '';
      openSheet(`<h2>${me ? 'You paid ' + esc(i.person) + ' back' : 'Partial payment'}</h2><p class="muted">${me ? 'You owe ' + fm(remaining(i)) + '.' : esc(i.person) + ' has ' + fm(remaining(i)) + ' left.'}</p><form data-form="pay"><input type="hidden" name="id" value="${i.id}"><label class="f">Amount paid</label><input class="amount" type="text" inputmode="decimal" name="amount" autocomplete="off" value="${full}" required><label class="f">Date</label><input type="date" name="date" value="${C.today()}">${me ? `<label class="mt check"><input type="checkbox" name="spend" checked>Count it as my spending money</label><p class="muted small">Leave this on when they paid for something of yours, so it counts against your week. Turn it off if you already logged that purchase.</p><label class="f">Paid with</label><select name="account">${S.accounts.map((a) => `<option value="${a.id}" ${a.id === S.lastAccount ? 'selected' : ''}>${esc(a.name)}${a.last4 ? ' ' + esc(a.last4) : ''}</option>`).join('')}<option value="cash">Cash or other</option></select>` : ''}<div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Log</button></div></form>`);
    },
    settleIou(d) {
      const i = S.ious.find((x) => x.id === d.id);
      if (i.dir === 'iOwe') { actions.payIou({ id: i.id, full: 1 }); return; }
      if (!confirm('Mark ' + i.person + ' as fully paid?')) return;
      const r = remaining(i); if (r > 0) i.payments.push({ date: C.today(), amount: r });
      i.settled = true; save(); render(); toast('Settled');
    },
    delIou(d) {
      const i = S.ious.find((x) => x.id === d.id); if (!i) return;
      // An IOU from a purchase: with the IOU gone, that purchase is yours, so it counts again instead of vanishing.
      const e = i.expenseId ? S.expenses.find((x) => x.id === i.expenseId && x.forOther) : null;
      if (!confirm(e ? 'Delete this IOU? The purchase it came from will count as your own spending.' : 'Delete this IOU?')) return;
      if (e) e.forOther = '';
      S.ious = S.ious.filter((x) => x !== i); save(); render();
    },
    // goals
    contrib(d) {
      openSheet(`<h2>Add money</h2><p class="muted">${esc(S.goals[d.k].name)}</p><form data-form="contrib"><input type="hidden" name="k" value="${d.k}"><label class="f">Amount</label><input class="amount" type="text" inputmode="decimal" name="amount" autocomplete="off" required><label class="f">Note</label><input type="text" name="note" autocomplete="off" placeholder="Optional"><label class="f">Date</label><input type="date" name="date" value="${C.today()}"><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Log</button></div></form>`);
    },
    logBonus() {
      const gl = Object.keys(S.goals).map((k) => `<option value="${k}" ${k === (ui.bonusGoal || 'gen') ? 'selected' : ''}>${esc(S.goals[k].name)}</option>`).join('');
      openSheet(`<h2>Log bonus</h2><p class="muted">Tips, gifts, and money from family go straight to a savings goal. It is never counted as income.</p><form data-form="bonus"><label class="f">Amount</label><input class="amount" type="text" inputmode="decimal" name="amount" autocomplete="off" required><label class="f">From</label><div class="chips">${(mahi() ? ['Tips', 'Dad', 'Other'] : ['Tips', 'Gift', 'Family', 'Other']).map((x, i) => `<input type="radio" id="bs_${i}" name="src" value="${x}" ${i === 0 ? 'checked' : ''}><label for="bs_${i}">${x}</label>`).join('')}</div><label class="f">Send to goal</label><select name="k">${gl}</select><label class="f">Date</label><input type="date" name="date" value="${C.today()}"><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Log</button></div></form>`);
      const a = $('#sheet input[name=amount]'); if (a) setTimeout(() => a.focus(), 50);
    },
    goalHist(d) {
      const g = S.goals[d.k], list = g.contribs.slice().sort((a, c) => (a.date < c.date ? 1 : -1)), pl = d.k === 'gen' ? Object.keys(S.pulled || {}).filter((mk) => S.pulled[mk] > 0).sort().reverse() : [], cv = d.k === 'gen' ? (S.covers || []).slice().sort((a, c) => (a.date < c.date ? 1 : -1)) : [];
      openSheet(`<h2>${esc(g.name)}</h2>${pl.map((mk) => `<div class="item row"><span>Pulled for ${C.monthName(mk)}<br><b class="r">minus ${fm(S.pulled[mk])}</b></span><button class="btn small danger" data-act="unpull" data-mk="${mk}">Undo</button></div>`).join('')}${cv.map((c) => `<div class="item row"><span>${C.shortDate(c.date || c.ws)} Covered the week of ${C.shortDate(c.ws)}<br><b class="r">minus ${fm(c.amount)}</b></span><button class="btn small danger" data-act="uncover" data-id="${c.id}">Undo</button></div>`).join('')}${list.length ? list.map((c) => `<div class="item row"><span>${C.shortDate(c.date)} ${esc(c.note)}<br><b>${fm(c.amount)}</b></span><button class="btn small danger" data-act="delContrib" data-k="${d.k}" data-id="${c.id}">Delete</button></div>`).join('') : '<p class="muted">No contributions yet.</p>'}<button class="mt14 btn" data-act="closeSheet">Close</button>`);
    },
    delContrib(d) {
      const g = S.goals[d.k], c = g.contribs.find((x) => x.id === d.id); if (!c) return;
      // Deleting what a month left you opens that month again, so Home asks about it. Older entries only have the month in their note.
      const mv = LO().moved, mk = c.left || (d.k === 'gen' && Object.keys(mv).find((k) => c.note === 'Left over from ' + C.monthName(k) && C.cents(mv[k]) === C.cents(c.amount)));
      if (!confirm(mk ? 'Delete this? Home will ask about ' + C.monthName(mk) + ' again.' : 'Delete this entry?')) return;
      if (mk && mv[mk] !== undefined) { mv[mk] = C.round2(mv[mk] - c.amount); if (mv[mk] < 0.005) delete mv[mk]; }
      if (c.bal) { const chk = S.accounts.find((a) => a.type === 'checking'), sav = S.accounts.find((a) => a.type === 'savings'); if (chk && sav) { chk.balance = C.round2((chk.balance || 0) + c.amount); sav.balance = C.round2((sav.balance || 0) - c.amount); } }
      g.contribs = g.contribs.filter((x) => x !== c); save(); closeSheet(); render();
    },
    goalEdit(d) {
      const g = S.goals[d.k], label = d.k === 'mom' ? 'Total you owe' : 'Target';
      openSheet(`<h2>Edit ${esc(g.name)}</h2><form data-form="goaledit"><input type="hidden" name="k" value="${d.k}"><label class="f">${label}</label><input type="text" inputmode="decimal" name="target" value="${g.target || ''}" autocomplete="off">${d.k === 'ins' ? `<label class="f">Bill due date</label><input type="date" name="due" value="${g.due || ''}">` : ''}<div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
    },
    insNext() { const g = S.goals.ins; if (!g.due) return; g.start = g.due; g.due = C.addMonths(g.due, 6); save(); render(); toast('Next cycle started'); },
    // bills
    billPaid(d) {
      const mk = ui.bmk || C.monthKey(C.today()), b = S.bills.find((x) => x.id === d.id); if (!b) return;
      let msg = '';
      const byHand = () => { const e = S.expenses.find((x) => handPays(b, x, mk)); return e ? 'Checked off because you logged ' + fm(e.amount) + ' on ' + C.shortDate(e.date) + '. Change that purchase to undo it.' : ''; };
      if (billPaid(b, mk) && !S.expenses.some((e) => e.billId === b.id && billMk(e) === mk)) msg = byHand();
      else if (billPaid(b, mk)) {
        // Taking an autopay bill back out is remembered, so the app does not check it off again this month.
        if (b.auto) { S.autoSkip = S.autoSkip || {}; S.autoSkip[autoKey(b.id, mk)] = true; msg = 'Unchecked. Autopay will leave it off for ' + C.monthName(mk) + '.'; }
        S.expenses = S.expenses.filter((e) => {
          const hit = e.billId === b.id && billMk(e) === mk; if (!hit) return true;
          // A bank charge that was matched to this bill stays. It just stops being the bill.
          if (e.source !== 'bill') { delete e.billId; delete e.autoMk; if (e.billCatWas) { e.cat = e.billCatWas; delete e.billCatWas; e.takeout = e.cat === 'food' && !e.household; } return true; }
          revertBal(e); return false;
        });
        // The bank charge it was matched to is still this type, so it still pays the bill.
        if (billPaid(b, mk)) { if (S.autoSkip) delete S.autoSkip[autoKey(b.id, mk)]; msg = byHand(); }
      } else {
        if (S.autoSkip) delete S.autoSkip[autoKey(b.id, mk)];
        const m = chargeFor(b, mk);
        if (m) { m.billId = b.id; if (m.cat !== b.cat) { m.billCatWas = m.cat; m.cat = b.cat; } m.takeout = false; msg = 'Matched to the ' + fm(m.amount) + ' charge on ' + C.shortDate(m.date) + ', so it only counts once'; }
        else { const e = { id: uid(), amount: b.amount, cat: b.cat, note: b.name, account: billAcct(b, S.lastAccount), date: mk === C.monthKey(C.today()) ? C.today() : b.day ? dueDate(mk, b.day) : mk + '-01', paidFromSavings: false, forOther: '', takeout: false, billId: b.id, source: 'bill' }; S.expenses.push(e); applyBal(e); }
      }
      save(); render(); if (msg) toast(msg);
    },
    addBill() { billSheet(); },
    nbMake(d) { const c = S.cats.find((x) => x.id === d.id); if (c) billSheet(null, { name: c.name, amount: budgetOf().amounts[c.id] || 0, cat: c.id, auto: true }); },
    billAsk(d) {
      const b = S.bills.find((x) => x.id === d.id); if (!b) return;
      b.asked = true;
      if (d.v !== 'yes') { save(); render(); toast(b.day ? 'Okay. When it is due, Home asks if you paid it.' : 'Okay. Check it off in Recurring bills when you pay it. Add a due day there and Home will remind you.'); return; }
      const cards = extraOn('cards') ? S.accounts.filter((a) => a.type === 'card') : [];
      if (!cards.length) { setAuto(b, true); save(); render(); toast(b.name + ' now checks itself off every month.'); return; }
      save();
      openSheet(`<h2>Where does ${esc(b.name)} come out of?</h2><p class="muted">So the right balance goes down, or the right card goes up.</p><div class="btns col">${S.accounts.map((a) => `<button class="btn ${a.type === 'checking' ? 'primary' : ''}" data-act="billAskAcct" data-id="${b.id}" data-a="${a.id}">${esc(a.name)}${a.last4 ? ' ' + esc(a.last4) : ''}${a.type === 'card' ? ' (card)' : ''}</button>`).join('')}</div>`);
    },
    billAskAcct(d) {
      const b = S.bills.find((x) => x.id === d.id); if (!b) { closeSheet(); return; }
      if (acctOk(d.a)) b.account = d.a; setAuto(b, true); b.asked = true;
      save(); closeSheet(); render(); toast(b.name + ' now checks itself off every month.');
    },
    billPayNow(d) {
      const b = S.bills.find((x) => x.id === d.id), mk = C.monthKey(C.today()); if (!b || billPaid(b, mk)) { render(); return; }
      const sv = ui.bmk; ui.bmk = mk; actions.billPaid(d); ui.bmk = sv;
      if (!b.auto) toast('Checked off. Does it come out by itself? Tap Edit on it in Recurring bills and tick Autopay.');
    },
    nbAuto(d) {
      const c = S.cats.find((x) => x.id === d.id); if (!c) return;
      const nb = { id: uid(), name: c.name, amount: C.round2(budgetOf().amounts[c.id] || 0), day: null, cat: c.id, added: C.today(), asked: true };
      S.bills.push(nb); setAuto(nb, true); coverBills();
      save(); render(); toast(c.name + ' is now a bill that checks itself off every month.');
    },
    askPayday() {
      openSheet(`<h2>Next payday</h2><p class="muted">The day your next paycheck lands in your account. The app reminds you that day to log it.</p><form data-form="payday"><input type="date" name="d" value="${S.nextPay || C.today()}" required><button class="mt btn primary" type="submit">Save</button></form>`);
    },
    payLater() { S.nextPay = C.addDays(C.today(), 1); save(); render(); toast('Okay. It will ask again tomorrow.'); },
    nbSkip(d) { S.dismissed['nb' + d.id] = true; save(); render(); toast('Okay. You log that one yourself.'); },
    editBill(d) { billSheet(d.id); },
    addSub() { billSheet(null, { name: '', amount: '', cat: 'subs', auto: true }); },
    delBill(d) {
      const b = S.bills.find((x) => x.id === d.id); if (!b || !confirm('Delete ' + b.name + '? Past payments stay in your history.')) return;
      changeBills(() => { S.bills = S.bills.filter((x) => x !== b); }); save(); closeSheet(); render(); toast('Deleted');
    },
    // household
    addHh() { S.household.items.push({ id: uid(), name: 'New bill', amount: 0 }); save(); render(); },
    delHh(d) { if (!confirm('Remove this bill?')) return; S.household.items.splice(+d.i, 1); save(); render(); },
    // accounts
    addAcct() { acctSheet(); },
    editAcct(d) { acctSheet(d.id); },
    delAcct(d) { const a = S.accounts.find((x) => x.id === d.id); if (!a || !confirm('Delete ' + a.name + '? Purchases logged on it stay.')) return; S.accounts = S.accounts.filter((x) => x !== a); if (S.lastAccount === a.id) S.lastAccount = (S.accounts[0] || {}).id; save(); closeSheet(); render(); },
    delRule(d) { if (!confirm('Delete this rule?')) return; S.rules.splice(+d.i, 1); save(); render(); },
    // import
    pickCsv() { $('#csvfile').click(); },
    pickImg() { $('#imgfile').click(); },
    impCancel() { ui.imp = null; render(); },
    impSave() {
      const acct = $('#impacct').value, im = ui.imp; let n = 0, linked = 0;
      im.items.forEach((x) => {
        if (!x.on || !(x.amount > 0)) return;
        const hh = x.cat === '__hh', fund = x.cat === '__insfund';
        const cat = hh ? 'other' : x.cat === '__insfund' ? 'insurance' : x.cat;
        const e = { id: uid(), amount: x.refund ? -C.round2(x.amount) : C.round2(x.amount), cat, note: x.desc, account: acct, date: x.date, paidFromSavings: false, household: hh, fromFund: fund, forOther: '', takeout: !x.refund && cat === 'food', source: im.kind, addedAt: new Date().toISOString() };
        // A refund that matches a return you are waiting on goes back where that purchase came from.
        const w = x.refund ? S.expenses.find((p) => p.refundPending && C.cents(p.amount) === C.cents(-e.amount)) : null;
        if (w) { Object.assign(e, refundFlags(w), { cat: w.cat, takeout: false }); w.refundPending = false; delete w.pendSince; iouRefund(w, -e.amount, e); }
        else if (!x.refund && !hh && !fund) { const bl = billFor(e); if (bl) { e.billId = bl.id; if (e.cat !== bl.cat) { e.billCatWas = e.cat; e.cat = bl.cat; } e.takeout = false; linked++; } else if (activeTrip(e.date)) e.fromTrip = true; }
        S.expenses.push(e); applyBal(e);
        n++;
      });
      S.lastImport = C.today();
      S.lastAccount = acct; ui.imp = null; save(); render(); toast(n + ' saved' + (linked ? ', ' + linked + ' matched to your bills' : ''));
    },
    // security
    lockNow() { lock(); },
    changePass() {
      openSheet(`<h2>Change PIN</h2><form data-form="chpass"><label class="f">Current passcode or PIN</label><input type="password" name="o" autocomplete="current-password" required><label class="f">New 6 digit PIN</label><input type="password" name="n" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" required><label class="f">Repeat new PIN</label><input type="password" name="n2" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" required><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Change</button></div></form>`);
    },
    faceOn() {
      openSheet(`<h2>Turn on ${BIO}</h2><p class="muted">Enter your PIN once to link it.</p><form data-form="faceon"><input type="password" name="p" autocomplete="current-password" required><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Continue</button></div></form>`);
    },
    async faceOff() { await V.disableFace(); toast(bioCap + ' is off'); fillFaceBox(); },
    async exportBackup() {
      let text, name;
      try { await flush(); text = await V.exportBackup(); name = 'money-backup-' + C.today() + '.json'; }
      catch (e) { toast('Backup failed: ' + ((e && e.message) || 'could not read your data')); return; }
      const file = new File([text], name, { type: 'application/json' });
      // The share sheet is nicest on iPhone. Some phones refuse it, so any problem other than cancelling falls back to a plain download.
      let done = false;
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Money backup' }); done = true; }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      if (!done) {
        try { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
        catch (e) { toast('Backup failed: ' + ((e && e.message) || 'could not save the file')); return; }
      }
      S.lastBackup = C.today(); save(); render();
    },
    pickBackup() { $('#bkfile').click(); },
    blankNow() {
      if (!confirm('Replace the preloaded budget, bills, goals, and rules with blank ones?')) return;
      S = blankKeep(S);
      save(); ui.more = null; ui.tab = 'home'; render(); toast('Blank setup ready. Set your budget in More.');
    },
    erase() {
      if (!confirm('Erase all data on this device? This cannot be undone.')) return;
      if (!confirm('Really erase everything? Make sure you have a backup.')) return;
      V.wipe().then(() => { S = null; ui = { tab: 'home', bview: 'week', wOff: 0, mk: null, more: null, imp: null, bmk: null, rmk: null, hist: 40, lastCat: 'food', pendingBackup: null }; showLock(); });
    }
  };

  function billSheet(id, pre) {
    const b = id ? S.bills.find((x) => x.id === id) : null, v = b || pre || null;
    openSheet(`<h2>${b ? 'Edit bill' : 'Add a bill'}</h2><form data-form="bill"><input type="hidden" name="id" value="${id || ''}"><label class="f">Name</label><input type="text" name="name" value="${esc(v ? v.name : '')}" required><label class="f">Amount</label><input type="text" inputmode="decimal" name="amount" value="${v ? v.amount : ''}" required><label class="f">Due day of the month</label><input type="number" name="day" min="1" max="31" value="${b && b.day ? b.day : ''}" placeholder="1 to 31"><label class="f">Type</label><select name="cat">${billCatOpts(v && v.cat ? v.cat : '__new')}</select><p class="muted small">Pick Subscriptions for streaming, apps, and memberships. Its own bill type adds it to your monthly bills under its name.</p><label class="check mt8"><input type="checkbox" name="auto" ${v && v.auto ? 'checked' : ''}>Autopay: it gets paid on its own</label><p class="muted small">The app checks it off for you every month on its due day, or on the 1st if it has none, so it counts as spent without logging it.</p><label class="f">Paid from</label><select name="account">${billAcctOpts(billAcct(v || {}, chkId()))}</select><p class="muted small">Pick the card if it autopays on a credit card, so the card balance goes up instead of checking going down.</p><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div>${b ? `<button class="mt btn danger" type="button" data-act="delBill" data-id="${b.id}">Delete bill</button>` : ''}</form>`);
  }
  function acctSheet(id) {
    const a = id ? S.accounts.find((x) => x.id === id) : null;
    openSheet(`<h2>${a ? 'Edit account' : 'Add a card or account'}</h2><p class="muted">Nickname and last 4 digits only. Never enter full numbers.</p><form data-form="acct"><input type="hidden" name="id" value="${id || ''}"><label class="f">Nickname</label><input type="text" name="name" value="${esc(a ? a.name : '')}" required><label class="f">Last 4 digits</label><input type="text" name="last4" inputmode="numeric" maxlength="4" value="${esc(a ? a.last4 : '')}"><label class="f">Type</label><select name="type"><option value="card" ${a && a.type === 'card' ? 'selected' : ''}>Credit card</option><option value="checking" ${a && a.type === 'checking' ? 'selected' : ''}>Checking</option><option value="savings" ${a && a.type === 'savings' ? 'selected' : ''}>Savings</option></select><label class="f">Balance</label><input type="text" inputmode="decimal" name="balance" value="${a ? a.balance || '' : ''}"><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div>${a && S.accounts.length > 1 ? `<button class="mt btn danger" type="button" data-act="delAcct" data-id="${a.id}">Delete</button>` : ''}</form>`);
  }

  // ---------- events ----------
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]'); if (!el) return;
    const fn = actions[el.dataset.act]; if (!fn) return;
    if (el.tagName === 'INPUT' && el.type === 'checkbox') { fn(el.dataset, el, ev); return; }
    fn(el.dataset, el, ev);
  });
  document.addEventListener('submit', (ev) => {
    const f = ev.target.closest('form[data-form]'); if (!f) return;
    ev.preventDefault();
    const fn = forms[f.dataset.form]; if (fn) { const fd = new FormData(f); if (ev.submitter && ev.submitter.name) fd.set(ev.submitter.name, ev.submitter.value); fn(fd, f); }
  });
  document.addEventListener('input', (ev) => {
    const f = ev.target.closest('form[data-live=afford]');
    if (f) { const fd = new FormData(f); $('#affout').innerHTML = affordHTML(C.num(fd.get('price')), fd.get('cat')); applyWidths(); }
    const pf = ev.target.closest('form[data-live=pay]');
    if (pf) { const fd = new FormData(pf); $('#payout').innerHTML = payPlanHTML(C.num(fd.get('amount')), fd.get('date') || C.today()); }
    if (ev.target.dataset && ev.target.dataset.rc) { ui.rc = ui.rc || {}; ui.rc[ev.target.dataset.rc] = ev.target.value; const a = S.accounts.find((x) => x.id === ev.target.dataset.rc), box = $('#rcd_' + ev.target.dataset.rc); if (a && box) box.innerHTML = rcDiff(a); }
    if (ev.target.id === 'hq' || ev.target.id === 'hmin' || ev.target.id === 'hmax') { ui[ev.target.id] = ev.target.value; ui.hist = 40; $('#histlist').innerHTML = histListHTML(); }
  });
  // Redraw only when no form box on the page has focus, so tapping from one box
  // to the next does not close the keyboard.
  let pendingRender = false;
  function renderWhenIdle() {
    const a = document.activeElement;
    if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.closest('.screen')) { pendingRender = true; return; }
    pendingRender = false; render();
  }
  document.addEventListener('focusout', () => { if (pendingRender) setTimeout(renderWhenIdle, 0); });
  function setPath(path, val) {
    const p = path.split('.'); let o = S;
    for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = val;
  }
  document.addEventListener('change', async (ev) => {
    const el = ev.target;
    if (el.dataset && el.dataset.path) {
      const path = el.dataset.path, fwm = path.match(/^budget\.(school|summer)\.foodWeek$/);
      // A cleared month box keeps the month it had. Budget numbers are never negative, only balances can be.
      if (path === 'leftover.start' && !/^\d{4}-\d{2}$/.test(el.value)) { el.value = LO().start; return; }
      if (fwm) setFoodWeek(fwm[1], el.value);
      else if (path === 'overSpread') setSpread(el.value);
      else if (el.dataset.t === 'n') { const n = C.round2(C.num(el.value)); setPath(path, /^accounts\./.test(path) ? n : Math.abs(n)); }
      else setPath(path, el.value);
      save();
      if (el.dataset.re) { if (el.tagName === 'SELECT') render(); else setTimeout(renderWhenIdle, 0); }
      return;
    }
    if (el.name === 'cat' && el.type === 'radio') { const f = el.closest('form[data-form=expense]'); if (f) dateRowFor(f, el.value); }
    if (el.name === 'date' && el.type === 'date' && el.closest('#daterow')) document.querySelectorAll('#sheet [data-act=gasDay]').forEach((b) => b.classList.toggle('primary', b.dataset.v === el.value));
    if (el.name === 'date' && el.type === 'date' && S && S.trips && S.trips.length) {
      const f = el.closest('form[data-form=expense]'), tb = f && f.querySelector('input[name=src][value=trip]');
      if (f && tb && !f.querySelector('input[name=id]').value) {
        const on = !!activeTrip(el.value || C.today());
        if (on) tb.checked = true; else if (tb.checked) f.querySelector('input[name=src][value=budget]').checked = true;
        const n = f.querySelector('.tripnote'); if (n) n.hidden = !on;
      }
    }
    if (el.dataset && el.dataset.toggle) { const box = $('#' + el.dataset.toggle); if (box) box.hidden = !el.checked; return; }
    if (el.dataset && el.dataset.ri !== undefined && ui.imp && ui.imp.items) {
      const x = ui.imp.items[+el.dataset.ri], f = el.dataset.f;
      if (f === 'on') x.on = el.checked; else if (f === 'amount') x.amount = Math.abs(C.num(el.value)); else x[f] = el.value;
      if (f === 'on' || f === 'amount') render();
      return;
    }
    if (el.id === 'hrng') { ui.hrng = el.value; ui.hist = 40; render(); return; }
    if (el.id === 'hcat' || el.id === 'hsort' || el.id === 'hfrom' || el.id === 'hto') { ui[el.id] = el.value; ui.hist = 40; $('#histlist').innerHTML = histListHTML(); return; }
    if (el.id === 'tcat') { ui.tcat = el.value; render(); return; }
    if (el.id === 'rtc') { ui.rtc = el.value; render(); return; }
    if (el.id === 'rcptfile' && el.files[0]) {
      const f = el.files[0]; el.value = '';
      try { ui.rcpt = await shrinkImage(f); ui.rcptDel = false; $('#rcptbox').innerHTML = rcptBoxHTML(); } catch (e) { toast('Could not read that photo'); }
      return;
    }
    if (el.id === 'csvfile' && el.files[0]) { try { await handleCsv(el.files[0]); } catch (e) { toast('Could not read that file'); } el.value = ''; }
    if (el.id === 'imgfile' && el.files[0]) { const f = el.files[0]; el.value = ''; await handleImg(f); }
    if (el.id === 'bkfile' && el.files[0]) {
      try { ui.pendingBackup = await el.files[0].text(); JSON.parse(ui.pendingBackup); } catch (e) { el.value = ''; toast('That is not a backup file'); return; }
      el.value = '';
      openSheet(`<h2>Restore backup</h2><p class="muted">This replaces everything on this device with the backup. Enter the PIN the backup was made with. Leave it empty if the backup was made with no PIN.</p><form data-form="restore"><input type="password" name="p" autocomplete="current-password" placeholder="PIN, or empty"><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Restore</button></div></form>`);
    }
  });

  // ---------- lock / session ----------
  function showLock(forceUnlock) {
    V.exists().then(async (exists) => {
      if (exists && (await V.mode()) === 'auto') {
        try { const st = await V.unlockAuto(); S = Object.assign(defaultState(), st || {}); startSession(); return; } catch (e) { /* fall through to the normal screen */ }
      }
      if (!exists) { welcome(); return; }
      const face = exists && (await V.faceEnabled());
      const pin = exists && getPinHint();
      $('#app').innerHTML = `<div class="lock"><h1>${exists ? 'Welcome back' : 'Create a PIN'}</h1><p class="muted">${exists ? (pin ? 'Enter your PIN to unlock.' : 'Enter your passcode to unlock.') : 'Choose a 6 digit PIN. '}${exists ? '' : 'This encrypts everything on this device. If you forget it, the data cannot be recovered, so keep a backup.'}</p><form data-form="${exists ? 'unlock' : 'setup'}"><input type="password" name="p" ${pin || !exists ? 'inputmode="numeric" pattern="[0-9]*" maxlength="6"' : ''} ${pin ? 'data-auto="1"' : ''} autocomplete="${exists ? 'current-password' : 'new-password'}" placeholder="${pin || !exists ? 'PIN' : 'Passcode'}" required>${exists ? '' : '<input type="password" name="p2" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" placeholder="Repeat PIN" class="mt" required>'}<div class="err" id="lockerr"></div><button class="btn primary" id="lockbtn" type="submit">${exists ? 'Unlock' : 'Create'}</button>${exists ? '' : '<button class="mt btn" name="nolock" value="1" type="submit" formnovalidate>Skip, no PIN</button>'}${exists ? '' : '<button class="mt btn" name="persona" value="blank" type="submit">I\'m not Mahi</button><p class="mt12 muted small">Mahi\'s budget numbers are preloaded. Tap I\'m not Mahi for a blank setup where you enter your own numbers.</p>'}</form>${face ? '<button class="mt12 btn" data-act="faceUnlock">Unlock with ' + BIO + '</button>' : ''}</div>`;
      const p = $('input[name=p]'); if (p) setTimeout(() => p.focus(), 50);
      if (face && !forceUnlock) { /* user taps the button to start Face ID */ }
    });
  }
  // First open on a new phone: pick who you are, then a PIN or no PIN.
  function welcome() {
    if (!ui.wpick) {
      $('#app').innerHTML = `<div class="lock"><h1>Welcome</h1><p class="muted">A simple way to track your money. Everything stays on this phone. Nothing is sent anywhere.</p><p class="label mt">Who is using this app?</p><div class="col"><button class="btn primary" data-act="wPick" data-v="mahi">I'm Mahi</button><button class="btn" data-act="wPick" data-v="blank">I'm someone else</button></div><p class="muted small mt12">I'm Mahi loads Mahi's budget. Someone else starts blank, and a short setup asks for your own numbers.</p></div>`;
      return;
    }
    // I'm Mahi asks for Mahi's password first, so someone with the link cannot just load his budget.
    if (ui.wpick === 'mahi' && !ui.mahiOk) {
      $('#app').innerHTML = `<div class="lock"><h1>Mahi's password</h1><p class="muted">Enter Mahi's password to load his budget.</p><form data-form="mahiPass"><input type="password" name="p" inputmode="numeric" autocomplete="off" placeholder="Password" required><div class="err" id="lockerr"></div><button class="btn primary" type="submit">Continue</button></form><button class="mt12 btn" data-act="wPick" data-v="">Back</button><p class="muted small mt12">Not Mahi? Go back and tap I'm someone else to start with your own numbers.</p></div>`;
      const pp = $('input[name=p]'); if (pp) setTimeout(() => pp.focus(), 50);
      return;
    }
    $('#app').innerHTML = `<div class="lock"><h1>Create a PIN</h1><p class="muted">Choose a 6 digit PIN. It locks the app and encrypts your data. If you forget it, the data cannot be recovered, so keep a backup.</p><form data-form="setup"><input type="hidden" name="persona" value="${ui.wpick === 'blank' ? 'blank' : 'mahi'}"><input type="password" name="p" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" placeholder="PIN" required><input type="password" name="p2" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" placeholder="Repeat PIN" class="mt" required><div class="err" id="lockerr"></div><button class="btn primary" id="lockbtn" type="submit">Create</button><button class="mt btn" name="nolock" value="1" type="submit" formnovalidate>Skip, no PIN</button></form><button class="mt12 btn" data-act="wPick" data-v="">Back</button></div>`;
    const p = $('input[name=p]'); if (p) setTimeout(() => p.focus(), 50);
  }
  actions.wPick = (d) => { ui.wpick = d.v || null; if (!ui.wpick) ui.mahiOk = false; welcome(); };
  actions.faceUnlock = async () => {
    try { const st = await V.unlockFace(); S = Object.assign(defaultState(), st || {}); startSession(); }
    catch (e) { const err = $('#lockerr'); if (err) err.textContent = bioCap + ' did not work. Use your passcode.'; }
  };
  // Pay it back over came out on Dec 5 2026, so weeks before Dec 6 were paid back in one week. A cover from savings made back then
  // was sized for that, so those weeks keep it. Only needed when such a cover exists.
  function spreadInit() { if (!S.spreadHist && (S.overSpread || 1) > 1 && (S.covers || []).some((c) => c.ws < '2026-12-06')) { S.spreadHist = [{ until: '2026-12-06', v: 1 }]; save(); } }
  // Splitting a week between two months came out the week of Dec 20 2026. Earlier weeks keep the limits they had.
  function crossInit() { if (!S.crossSince) { S.crossSince = '2026-12-20'; save(); } }
  // From this month on, a small purchase never checks off a bill (see handPays). Finished months keep what they had.
  function handInit() { if (!S.handSince) { S.handSince = C.monthKey(C.today()); save(); } }
  function startSession() {
    fails = 0; hiddenAt = 0; shownDay = C.today(); ui.tab = 'home'; ui.more = null;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* not supported */ }
    if (S.autoBal && !S.balSince) { S.balSince = C.today(); save(); }
    extrasInit(); extrasDefaults(); homeInit(); featuresInit(); moneyTidy();
    applyBudgetNov2026();
    removeDadPayment();
    poolSpending();
    addSpendTypes();
    momStrict();
    overCarryOn();
    autoPayMahi();
    askInit();
    billsTidy();
    spreadInit();
    crossInit();
    handInit();
    loadLog();
    LO();
    let upd = false;
    try {
      const up = sessionStorage.getItem('moneyUpdated');
      if (up) { upd = true; sessionStorage.removeItem('moneyUpdated'); const u = JSON.parse(up); ui.tab = u.tab || 'home'; ui.more = u.more || null; setTimeout(() => { toast('Updated to the newest version'); if (ui.more === 'security') fillFaceBox(); }, 400); }
    } catch (e) {}
    render();
    if (!S.setupDone && !S.expenses.length) setupForm();
    else if (!S.tourDone) setTimeout(tour, 500);
    else if (!upd) oilAlertPop();
  }
  // A brand new install has nothing to upgrade, so it gets no upgrade messages.
  const fresh = () => !S.setupDone && !S.expenses.length;
  // One time update to Mahi's budget (November 2026). Only budget numbers change; all logged data stays.
  function applyBudgetNov2026() {
    if (S.persona === 'blank' || S.budgetNov2026) return;
    const amounts = { gas: 150, insurance: 200, flexpay: 53.66, dad: 136.82, phone: 54, gym: 25, haircut: 42, subs: 41.99, food: 240, amazon: 0 };
    ['school', 'summer'].forEach((m) => { Object.assign(S.budget[m].amounts, amounts); S.budget[m].foodWeek = 60; });
    const bills = { Windscribe: 2, 'Google Photos': 2, Spotify: 12.99, 'Snapchat Premium': 5, Claude: 18, Phone: 54, Gym: 25, 'Flex pay': 53.66, 'Car insurance fund': 200 };
    S.bills.forEach((b) => { if (bills[b.name] !== undefined) b.amount = bills[b.name]; });
    S.budgetNov2026 = true; save();
    if (!fresh()) setTimeout(() => toast('Budget updated: $943.47 a month'), 600);
  }
  // One time: Dad's payment is no longer part of the budget.
  function removeDadPayment() {
    if (S.persona === 'blank' || S.noDadPay) return;
    ['school', 'summer'].forEach((m) => { S.budget[m].amounts.dad = 0; });
    S.bills = S.bills.filter((b) => b.cat !== 'dad');
    if (!S.expenses.some((e) => e.cat === 'dad')) S.cats = S.cats.filter((c) => c.id !== 'dad');
    S.noDadPay = true; save();
    if (!fresh()) setTimeout(() => toast("Dad's payment removed: budget is $806.65 a month"), 700);
  }
  // One time: food, shopping, and other share one weekly limit instead of separate monthly amounts.
  function poolSpending() {
    if (S.poolSpend) return;
    ['school', 'summer'].forEach((m) => { S.cats.forEach((c) => { if (c.kind === 'flex') S.budget[m].amounts[c.id] = 0; }); if (S.persona !== 'blank') S.budget[m].foodWeek = 60; });
    if (S.persona !== 'blank') { const f = S.cats.find((c) => c.id === 'food'); if (f && f.name === 'Food and fun') f.name = 'Food'; }
    S.poolSpend = true; save();
    if (!fresh()) setTimeout(() => toast('$60 a week now covers all your spending'), 800);
  }
  // One time: add types for weekly spending money so purchases can be split by what they were.
  function addSpendTypes() {
    if (S.spendTypes) return;
    const at = S.cats.findIndex((c) => c.id === 'amazon'), add = [];
    if (!S.cats.some((c) => c.id === 'fun')) add.push({ id: 'fun', name: 'Fun and going out', kind: 'flex' });
    if (!S.cats.some((c) => c.id === 'shop')) add.push({ id: 'shop', name: 'Shopping', kind: 'flex' });
    S.cats.splice(at < 0 ? S.cats.length : at, 0, ...add);
    S.spendTypes = true; save();
  }
  // One time: Mom payback becomes a strict $150 monthly bill, and savings come from what is left over.
  function momStrict() {
    if (S.persona === 'blank' || S.momStrict) return;
    if (!S.cats.some((c) => c.id === 'mompay')) { const at = S.cats.findIndex((c) => c.id === 'subs'); S.cats.splice(at < 0 ? 0 : at, 0, { id: 'mompay', name: 'Mom payback', kind: 'fixed' }); }
    ['school', 'summer'].forEach((m) => { const b = S.budget[m]; b.amounts.mompay = 150; b.savings.mom = 0; b.savings.gen = 0; });
    if (!S.bills.some((x) => x.cat === 'mompay')) S.bills.push({ id: 'bmom', name: 'Mom payback', amount: 150, day: null, cat: 'mompay' });
    LO().start = C.shiftMonthKey(C.monthKey(C.today()), 1);
    S.momStrict = true; save();
    if (!fresh()) setTimeout(() => toast('Mom payback is now a strict $150 a month'), 900);
  }
  // One time: overspending in a week now comes out of the next week, starting this week.
  function overCarryOn() {
    if (S.overCarryInit && (!S.overCarry || S.overSince)) return;
    const first = !S.overCarryInit;
    if (!S.overCarryInit) { S.overCarry = true; S.overCarryInit = true; }
    if (S.overCarry && !S.overSince) S.overSince = C.weekStart(C.today());
    save();
    if (first && S.expenses.length) setTimeout(() => toast('Overspending now comes out of next week'), 1000);
  }
  // One time: a bill type you made twice (like a second Gym) is merged back into the original.
  // For Mahi, every fixed cost he pays the same each month becomes an autopay bill, Snapchat autopays on the Quicksilver card,
  // haircut is a bill he checks off himself, gas is logged by hand, and Mom payback is not planned twice.
  function billsTidy() {
    if (S.billsTidy) return;
    S.cats.filter((c) => c.custom && c.kind === 'fixed').forEach((c) => {
      const o = S.cats.find((x) => x !== c && !x.custom && x.kind === 'fixed' && x.name.trim().toLowerCase() === c.name.trim().toLowerCase());
      if (!o) return;
      S.bills.forEach((b) => { if (b.cat === c.id) b.cat = o.id; });
      S.expenses.forEach((e) => { if (e.cat === c.id) e.cat = o.id; });
      (S.rules || []).forEach((r) => { if (r.cat === c.id) r.cat = o.id; });
      ['school', 'summer'].forEach((m) => { const a = S.budget[m].amounts; a[o.id] = Math.max(a[o.id] || 0, a[c.id] || 0); delete a[c.id]; });
      S.cats = S.cats.filter((x) => x !== c);
    });
    if (S.persona !== 'blank') {
      const cur = C.monthKey(C.today()), a = budgetOf().amounts;
      [['insurance', 'Car insurance', true], ['flexpay', 'Flex pay', true], ['phone', 'Phone', true], ['gym', 'Gym', true], ['mompay', 'Mom payback', true], ['haircut', 'Haircut', false]].forEach(([cat, name, auto]) => {
        if (!S.cats.some((c) => c.id === cat) || !(a[cat] > 0) || S.bills.some((b) => b.cat === cat)) return;
        const b = { id: uid(), name, amount: C.round2(a[cat]), day: null, cat, added: C.today() };
        if (auto) { b.auto = true; b.autoSince = cur; }
        S.bills.push(b);
      });
      const card = S.accounts.find((x) => x.type === 'card' && /quicksilver/i.test(x.name || ''));
      S.bills.filter((b) => /snap/i.test(b.name || '')).forEach((b) => { if (!b.auto) { b.auto = true; b.autoSince = cur; } if (card && !acctOk(b.account)) b.account = card.id; });
      if ((a.mompay || 0) > 0) S.budget.school.savings.mom = 0;
      S.dismissed.nbgas = true;
      const ord = S.cats.map((c) => c.id); S.bills.sort((x, y) => ord.indexOf(x.cat) - ord.indexOf(y.cat));
    }
    S.billsTidy = true; save();
    if (S.persona !== 'blank' && !fresh()) setTimeout(() => toast('Bills fixed: everything but gas and haircut pays itself'), 1200);
  }
  // One time: Mahi's fixed bills come out by autopay, so they count on their own from this month. Amazon Prime joins the subscriptions.
  function autoPayMahi() {
    if (S.persona === 'blank' || S.autoPayInit) return;
    const cur = C.monthKey(C.today()), AUTO = ['insurance', 'flexpay', 'phone', 'gym', 'subs', 'mompay'];
    S.bills.forEach((b) => { if (AUTO.includes(b.cat) && !b.auto) { b.auto = true; b.autoSince = cur; } });
    if (!S.bills.some((b) => /prime/i.test(b.name || ''))) S.bills.push({ id: uid(), name: 'Amazon Prime', amount: 14.99, day: null, cat: 'subs', added: C.today(), reviewed: C.today(), auto: true, autoSince: cur });
    syncSubs();
    S.autoPayInit = true; save();
    if (!fresh()) setTimeout(() => toast('Autopay bills now count by themselves. Amazon Prime added.'), 1100);
  }
  // Mahi already sorted his bills, so he gets no bill questions. Everyone else gets asked once on Home.
  function askInit() {
    if (S.askInit) return;
    if (S.persona !== 'blank') { S.bills.forEach((b) => { b.asked = true; }); noBillCats().forEach((c) => { S.dismissed['nb' + c.id] = true; }); }
    S.askInit = true; save();
  }
  // Coming back to the app after a while (with no PIN it never locks) counts as opening it again:
  // today's date and numbers are redrawn, and a due oil check pops up if nothing else is open.
  let shownDay = C.today();
  function resumed() {
    shownDay = C.today();
    renderWhenIdle();
    if (!$('#sheet').innerHTML && S.setupDone && S.tourDone) oilAlertPop();
  }
  async function lock() {
    await flush();
    // Locking drops what is in memory, so never lock while something could not be saved.
    if (dirty) { toast('Could not save, so the app stayed open. Back up now.'); return; }
    V.lock(); S = null; closeSheet(); showLock();
  }
  document.addEventListener('visibilitychange', async () => {
    document.body.classList.toggle('hidden', document.hidden);
    if (document.hidden) { hiddenAt = Date.now(); await flush(); }
    else if (S && hiddenAt && Date.now() - hiddenAt > MIN5 && !V.isAuto()) lock();
    else if (S && hiddenAt && (Date.now() - hiddenAt > MIN5 || C.today() !== shownDay)) resumed();
    if (!document.hidden) checkUpdate();
  });
  window.addEventListener('online', () => checkUpdate(true));
  setInterval(() => { if (!document.hidden) checkUpdate(); }, 30 * 60 * 1000);
  window.addEventListener('pagehide', () => { hiddenAt = hiddenAt || Date.now(); flush(); });

  // ---------- display size (per device, not encrypted so it applies on the lock screen too) ----------
  function pinHintOn() { try { return localStorage.getItem('moneypin') === '1'; } catch (e) { return false; } }
  function getPinHint() { return pinHintOn(); }
  function setPinHint(v) { try { if (v) localStorage.setItem('moneypin', '1'); else localStorage.removeItem('moneypin'); } catch (e) {} }
  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.name === 'p' && el.dataset && el.dataset.auto === '1') {
      el.value = el.value.replace(/\D/g, '');
      if (el.value.length === 6 && el.form) el.form.requestSubmit();
    }
  });
  function getScale() { try { const v = parseFloat(localStorage.getItem('moneyui')); return v >= 0.7 && v <= 1.3 ? v : 1; } catch (e) { return 1; } }
  function applyScale(v) { const h = document.documentElement; h.style.zoom = v === 1 ? '' : String(v); h.style.setProperty('--z', String(v)); }
  function setScale(v) { try { localStorage.setItem('moneyui', String(v)); } catch (e) {} applyScale(v); }
  document.addEventListener('input', (ev) => {
    if (ev.target.id !== 'uiscale') return;
    const v = Number(ev.target.value) / 100; setScale(v);
    const o = $('#uiscaleval'); if (o) o.textContent = Math.round(v * 100) + '%';
  });
  actions.resetScale = () => { setScale(1); const r = $('#uiscale'); if (r) r.value = 100; const o = $('#uiscaleval'); if (o) o.textContent = '100%'; };
  const THEMES = [['auto', 'Auto', '#5b9bff'], ['shuffle', 'Shuffle all', ''], ['shufflelight', 'Shuffle light', ''], ['shuffledark', 'Shuffle dark', ''], ['midnight', 'Midnight', '#5b9bff'], ['black', 'Black', '#111'], ['light', 'Light', '#2563eb'], ['paper', 'Paper', '#b45309'], ['mint', 'Mint', '#059669'], ['forest', 'Forest', '#34d399'], ['ocean', 'Ocean', '#22d3ee'], ['grape', 'Grape', '#a78bfa'], ['rose', 'Rose', '#fb7185'], ['sunset', 'Sunset', '#fb923c']];
  const BARS = { midnight: '#0a1120', black: '#000000', light: '#eef2fa', paper: '#f6f1e7', mint: '#eaf7f1', forest: '#07140e', ocean: '#06141a', grape: '#120b1f', rose: '#1a0b12', sunset: '#1a0f08' };
  function getTheme() { try { const t = localStorage.getItem('moneytheme'); return THEMES.some((x) => x[0] === t) ? t : 'auto'; } catch (e) { return 'auto'; } }
  // Shuffle themes pick a new look each time the app opens, never the same one twice in a row.
  const SHUFFLE = { shuffle: ['midnight', 'black', 'light', 'paper', 'mint', 'forest', 'ocean', 'grape', 'rose', 'sunset'], shufflelight: ['light', 'paper', 'mint'], shuffledark: ['midnight', 'black', 'forest', 'ocean', 'grape', 'rose', 'sunset'] };
  function rollTheme(mode) {
    const pool = SHUFFLE[mode]; let last = ''; try { last = localStorage.getItem('moneythemelast') || ''; } catch (e) {}
    const opts = pool.length > 1 ? pool.filter((x) => x !== last) : pool;
    const pick = opts[Math.floor(Math.random() * opts.length)];
    try { localStorage.setItem('moneythemelast', pick); } catch (e) {}
    return pick;
  }
  let shownTheme = '';
  function applyTheme(t, reroll) {
    if (SHUFFLE[t]) { if (reroll || !SHUFFLE[t].includes(shownTheme)) shownTheme = rollTheme(t); t = shownTheme; } else shownTheme = t;
    const h = document.documentElement;
    if (t === 'auto') h.removeAttribute('data-theme'); else h.setAttribute('data-theme', t);
    const light = ['light', 'paper', 'mint'].includes(t);
    const cs = document.querySelector('meta[name=color-scheme]'); if (cs) cs.setAttribute('content', t === 'auto' ? 'dark light' : light ? 'light' : 'dark');
    const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.setAttribute('content', BARS[t] || (matchMedia('(prefers-color-scheme: light)').matches ? '#eef2fa' : '#0a1120'));
  }
  // Checks GitHub for a newer version. Only reloads when there really is one, then reopens Settings after unlock.
  let updating = false;
  actions.updateApp = async (d, el) => {
    if (updating) return;
    updating = true;
    const btn = el && el.closest ? el.closest('button') : null;
    if (btn) { btn.disabled = true; btn.textContent = 'Checking'; }
    const done = (msg) => { updating = false; if (btn) { btn.disabled = false; btn.textContent = 'Check for updates'; } if (msg) toast(msg); };
    try {
      await flush();
      if (dirty) return done('Could not save first, so the update waited. Try again.');
      if (!('serviceWorker' in navigator)) return done('Updates need Safari on iPhone');
      let reg = await navigator.serviceWorker.getRegistration();
      if (!reg) reg = await navigator.serviceWorker.register('sw.js');
      await reg.update();
      const nw = reg.installing || reg.waiting;
      if (!nw) return done('You have the newest version');
      if (btn) btn.textContent = 'Downloading';
      await new Promise((res) => {
        const t = setTimeout(res, 15000);
        const ok = () => { if (nw.state === 'activated' || nw.state === 'redundant') { clearTimeout(t); res(); } };
        nw.addEventListener('statechange', ok); ok();
      });
      try { sessionStorage.setItem('moneyUpdated', JSON.stringify({ tab: ui.tab, more: ui.more })); } catch (e) {}
      location.reload();
    } catch (e) { done('Could not check right now. Try again with internet.'); }
  };
  // Looks for a newer version now and then, so a phone that keeps the app open for days still gets updates.
  async function checkUpdate(force) {
    if (!('serviceWorker' in navigator) || updating) return;
    const now = Date.now(); if (!force && now - lastUpdCheck < 5 * 60 * 1000) return;
    lastUpdCheck = now;
    try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) { /* offline, try again later */ }
  }
  // Nothing updates until you say so. Your data is saved first, and if saving fails the update waits.
  actions.applyUpdate = async () => {
    if (updating) return;
    updating = true;
    try {
      await flush();
      if (S && V.isUnlocked()) await V.save(S);
    } catch (e) { updating = false; toast('Could not save first, so the update waited. Try again.'); return; }
    try { sessionStorage.setItem('moneyUpdated', JSON.stringify({ tab: ui.tab, more: ui.more })); } catch (e) {}
    location.reload();
  };
  actions.updateLater = () => { ui.updLater = true; render(); };
  if ('serviceWorker' in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || updating) return;
      updateReady = true; ui.updLater = false;
      if (S) renderWhenIdle();
    });
  }
  // Font choice is per phone, like the theme. It only uses fonts already on the phone.
  const FONTS = [['default', 'Default'], ['serif', 'Serif'], ['rounded', 'Rounded'], ['mono', 'Mono']];
  function getFont() { try { const f = localStorage.getItem('moneyfont'); return FONTS.some((x) => x[0] === f) ? f : 'default'; } catch (e) { return 'default'; } }
  function applyFont(f) { const h = document.documentElement; if (f === 'default') h.removeAttribute('data-font'); else h.setAttribute('data-font', f); }
  actions.setFont = (d) => { try { localStorage.setItem('moneyfont', d.v); } catch (e) {} applyFont(d.v); render(); };
  actions.setTheme = (d) => { try { localStorage.setItem('moneytheme', d.v); } catch (e) {} applyTheme(d.v, true); render(); };
  applyTheme(getTheme(), true);
  // Coming back after 5 minutes away counts as opening the app again, so a shuffle theme rolls a new look.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && hiddenAt && Date.now() - hiddenAt > MIN5 && SHUFFLE[getTheme()]) applyTheme(getTheme(), true); });
  applyFont(getFont());
  applyScale(getScale());

  // ---------- extras: optional tools you switch on in Settings ----------
  const EXTRAS = [['ious', 'IOUs', 'Keeps track of money friends and family owe you, or you owe them, and things you buy for someone else.'],
    ['cards', 'Card balances and payoff', 'Keeps your checking, savings, and card balances up to date as you log, warns you before a card bill is more than you have, and plans card payoffs.'],
    ['oil', 'Oil top offs', 'Reminds you to check the oil, logs what you add, and graphs how fast each car uses it.']];
  // New setups start with only the basics. People who set up before these became extras keep them on, so nothing they use disappears.
  function extrasDefaults() {
    if (S.extrasV >= 2) return;
    extrasInit();
    if (!fresh()) ['ious', 'cards'].forEach((k) => { if (S.extras[k] === undefined) S.extras[k] = true; });
    S.extrasV = 2; save();
  }
  const extraOn = (id) => !!(S && S.extras && S.extras[id]);
  // Safe to run any number of times. Older saved data has no extras yet, so this adds empty ones.
  function extrasInit() {
    if (!S.extras || typeof S.extras !== 'object') S.extras = {};
    if (!S.oil || typeof S.oil !== 'object') S.oil = { cars: [], logs: [] };
    if (!Array.isArray(S.oil.cars)) S.oil.cars = [];
    if (!Array.isArray(S.oil.logs)) S.oil.logs = [];
  }
  actions.toggleExtra = (d, el) => {
    extrasInit();
    const on = !!(el && el.checked), x = EXTRAS.find((e) => e[0] === d.id); if (!x) return;
    S.extras[d.id] = on; if (on && d.id === 'cards') S.balSince = C.today(); save();
    if (!on && ui.more === d.id) ui.more = null;
    render(); if (ui.more === 'security') fillFaceBox();
    toast(on ? x[1] + ' is on. Open More to set it up.' : x[1] + ' is off. Your entries are kept.');
  };

  // ----- oil: units, helpers -----
  const OIL_VOL = { qt: ['Quarts', 'qt', 946.353], l: ['Liters', 'L', 1000], oz: ['Fluid ounces', 'oz', 29.5735], ml: ['Milliliters', 'ml', 1] };
  const OIL_KIND = { add: 'Added oil', check: 'Checked, level fine', change: 'Oil change', start: 'Starting point', odo: 'Odometer reading' };
  const OIL_LEVEL = { below: 'Below the low mark', between: 'Between the marks', full: 'Full' };
  const oilCar = (id) => S.oil.cars.find((c) => c.id === id);
  const oilToMl = (v, car) => v * OIL_VOL[car.vol][2];
  const oilVolN = (ml, car) => +(ml / OIL_VOL[car.vol][2]).toFixed(car.vol === 'ml' ? 0 : car.vol === 'oz' ? 1 : 2);
  const oilVol = (ml, car) => oilVolN(ml, car).toLocaleString('en-US') + ' ' + OIL_VOL[car.vol][1];
  const oilDist = (d, car) => Math.round(d).toLocaleString('en-US') + ' ' + car.dist;
  const oilMD = (d) => (+d.slice(5, 7)) + '/' + (+d.slice(8, 10));
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  function oilLogs(id) {
    return S.oil.logs.map((l, i) => [l, i]).filter((x) => x[0].car === id).sort((a, b) => (a[0].date < b[0].date ? -1 : a[0].date > b[0].date ? 1 : a[1] - b[1])).map((x) => x[0]);
  }
  // Best guess at the odometer today: the newest reading, plus what you drive in a week for each week since.
  function oilOdoNow(car, logs) {
    const l = [...logs].reverse().find((x) => x.odo != null); if (!l) return null;
    const wk = car.perWeek > 0 ? car.perWeek * Math.max(0, C.daysBetween(l.date, C.today())) / 7 : 0;
    return { odo: l.odo + wk, date: l.date, est: wk > 0 };
  }
  // Everything the screen and the reminders need, worked out from the log.
  // Use rate = oil added between two level checks divided by the distance driven between them.
  function oilStats(car) {
    const logs = oilLogs(car.id), lev = logs.filter((l) => l.kind !== 'odo'), adds = lev.filter((l) => l.kind === 'add'), ints = [];
    for (let i = 1; i < lev.length; i++) {
      const a = lev[i - 1], b = lev[i];
      if ((b.kind !== 'add' && b.kind !== 'check') || a.odo == null || b.odo == null || !(b.odo > a.odo)) continue;
      ints.push({ log: b, dist: b.odo - a.odo, ml: b.ml || 0 });
    }
    const rateOf = (arr) => { const d = sum(arr, (x) => x.dist); return arr.length && d > 0 ? sum(arr, (x) => x.ml) / d * 1000 : null; };
    ints.forEach((x) => { x.rate = x.ml / x.dist * 1000; });
    const rate = rateOf(ints), rrate = rateOf(ints.slice(-3)), orate = rateOf(ints.slice(0, -3));
    const up = ints.length >= 4 && rrate != null && orate != null && rrate > 0 && rrate > orate * 1.5;
    const lastChange = [...lev].reverse().find((l) => l.kind === 'change') || null;
    const ci = lastChange ? logs.indexOf(lastChange) : -1;
    const sinceChange = sum(adds.filter((l) => logs.indexOf(l) > ci), (l) => l.ml || 0);
    const gaps = []; for (let i = 1; i < adds.length; i++) gaps.push(C.daysBetween(adds[i - 1].date, adds[i].date));
    return { logs, lev, adds, ints, tot: sum(adds, (l) => l.ml || 0), rate, rrate, up, lastChange, sinceChange, last: lev[lev.length - 1] || null,
      od: oilOdoNow(car, logs), cost: sum(logs, (l) => l.cost || 0), avgGap: gaps.length ? sum(gaps) / gaps.length : null };
  }
  // What is due. Any check, top off, or oil change restarts the check clock. An odometer reading alone does not.
  function oilDue(car, st) {
    const t = C.today(), base = st.last ? st.last.date : car.start || t, days = Math.max(0, C.daysBetween(base, t)), r = { days };
    const lo = [...st.lev].reverse().find((l) => l.odo != null);
    if (st.od && lo) r.since = Math.max(0, st.od.odo - lo.odo);
    r.checkDue = !!((car.everyDays && days >= car.everyDays) || (car.everyDist && r.since != null && r.since >= car.everyDist));
    r.inDays = car.everyDays ? car.everyDays - days : null;
    r.inDist = car.everyDist && r.since != null ? car.everyDist - r.since : null;
    const ch = st.lastChange;
    if (ch) {
      r.chDays = C.daysBetween(ch.date, t);
      if (st.od && ch.odo != null) r.chSince = Math.max(0, st.od.odo - ch.odo);
      r.chDue = !!((car.chgDays && r.chDays >= car.chgDays) || (car.chgDist && r.chSince != null && r.chSince >= car.chgDist));
    }
    r.burn = car.burnMl > 0 && st.ints.length >= 2 && st.rrate != null && st.rrate > car.burnMl;
    return r;
  }
  function oilTodo(add) {
    if (!extraOn('oil')) return;
    S.oil.cars.forEach((car) => {
      const st = oilStats(car), du = oilDue(car, st), nm = esc(car.name), tag = car.id + (st.last ? st.last.id : 'new');
      // A due oil check is not a To do item. It is the pinned alert at the top of Home, which has no Later.
      if (du.chDue) add('oilchg' + car.id + st.lastChange.id, `Oil change due for your ${nm}. It has been ${plural(du.chDays, 'day')}${du.chSince != null ? ' and about ' + oilDist(du.chSince, car) : ''} since the last one.`, 'oilLog', 'I changed it', { car: car.id, kind: 'change' }, 'y');
      if (du.burn) add('oilburn' + tag, `Your ${nm} has been using about ${oilVol(st.rrate, car)} per 1,000 ${car.dist} lately, more than your limit of ${oilVol(car.burnMl, car)}. Worth having it looked at.`, 'openMore', 'See the graph', { v: 'oil' }, 'r');
    });
  }

  // ----- oil: the check alert -----
  // Every car whose oil check is due. Only logging a check, a top off, or an oil change (or deleting the car) clears it.
  function oilDueCars() {
    if (!extraOn('oil')) return [];
    return S.oil.cars.map((car) => { const st = oilStats(car), du = oilDue(car, st); return { car, du }; }).filter((x) => x.du.checkDue);
  }
  function oilDueWhy(car, du) {
    const bits = [du.inDays != null && du.inDays <= 0 ? plural(du.days, 'day') + ' since the last check' : '', du.since != null && car.everyDist && du.since >= car.everyDist ? 'about ' + oilDist(du.since, car) + ' since the last check' : ''].filter(Boolean);
    return bits.length ? bits.join(', and ') + '.' : '';
  }
  const oilDueBtns = (car) => `<div class="btns"><button class="btn small primary" data-act="oilLog" data-car="${car.id}" data-kind="add">I added oil</button><button class="btn small" data-act="oilLog" data-car="${car.id}" data-kind="check">Checked, fine</button></div>`;
  // Pinned to the very top of Home, whatever the Home layout says. No Later or Hide button on purpose.
  function oilAlertCard() {
    const due = oilDueCars(); if (!due.length) return '';
    return card('Check your oil', due.map(({ car, du }) => `<div class="item oilalert"><p class="med r">Time to check the oil in your ${esc(car.name)}</p><p class="muted small">${oilDueWhy(car, du)} Pull the dipstick and log what you find, even if it did not need any. This stays here until you do.</p>${oilDueBtns(car)}</div>`).join(''), 'warn');
  }
  // The pop up when the app is first opened on a day a check is due.
  function oilAlertPop() {
    const due = oilDueCars(); if (!due.length) return false;
    openSheet(`<h2>Time to check your oil</h2>${due.map(({ car, du }) => `<div class="item oilalert"><p class="med r">${esc(car.name)}</p><p class="muted small">${oilDueWhy(car, du)} Pull the dipstick and log what you find, even if it did not need any.</p>${oilDueBtns(car)}</div>`).join('')}<p class="muted small mt">This reminder stays at the top of Home until you log it.</p><div class="btns sheetbar"><button class="btn" type="button" data-act="closeSheet">Not right now</button></div>`);
    return true;
  }

  // ----- oil: the screen -----
  function oilBarsSVG(car, st) {
    const pts = st.adds.slice(-12); if (!pts.length) return '';
    const W = 320, H = 160, top = 18, bot = 22, vals = pts.map((l) => oilVolN(l.ml, car)), mx = Math.max(...vals, 0.01), bw = W / pts.length;
    const y = (v) => top + (H - top - bot) * (1 - v / mx), every = pts.length > 8 ? 2 : 1;
    let svg = `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Oil added each time">`;
    pts.forEach((l, i) => {
      const cx = i * bw + bw / 2, yy = y(vals[i]);
      svg += `<rect class="tb${i === pts.length - 1 ? ' cur' : ''}" x="${(i * bw + bw * 0.17).toFixed(1)}" y="${yy.toFixed(1)}" width="${(bw * 0.66).toFixed(1)}" height="${Math.max(0, H - bot - yy).toFixed(1)}" rx="4"/>`;
      if ((pts.length - 1 - i) % every === 0) svg += `<text class="tl" x="${cx.toFixed(1)}" y="${H - 6}">${oilMD(l.date)}</text>`;
      if (pts.length <= 8) svg += `<text class="tv" x="${cx.toFixed(1)}" y="${(yy - 5).toFixed(1)}">${vals[i]}</text>`;
    });
    return svg + '</svg>';
  }
  function oilRateSVG(car, st) {
    const pts = st.ints.slice(-12); if (pts.length < 2) return '';
    const W = 320, H = 160, top = 18, bot = 22, vals = pts.map((x) => oilVolN(x.rate, car)), lim = car.burnMl > 0 ? oilVolN(car.burnMl, car) : 0, mx = Math.max(...vals, lim, 0.01);
    const x = (i) => 16 + (W - 32) * i / (pts.length - 1), y = (v) => top + (H - top - bot) * (1 - v / mx);
    let svg = `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Oil used per 1,000 ${car.dist}">`;
    if (lim) svg += `<line class="tp" x1="0" x2="${W}" y1="${y(lim).toFixed(1)}" y2="${y(lim).toFixed(1)}"/>`;
    svg += `<polyline class="tline" points="${pts.map((p, i) => x(i).toFixed(1) + ',' + y(vals[i]).toFixed(1)).join(' ')}"/>`;
    pts.forEach((p, i) => { svg += `<circle class="tdot" cx="${x(i).toFixed(1)}" cy="${y(vals[i]).toFixed(1)}" r="4"/>`; if (i === 0 || i === pts.length - 1) svg += `<text class="tl" x="${Math.min(W - 14, Math.max(14, x(i))).toFixed(1)}" y="${H - 6}">${oilMD(p.log.date)}</text><text class="tv" x="${Math.min(W - 14, Math.max(14, x(i))).toFixed(1)}" y="${(y(vals[i]) - 8).toFixed(1)}">${vals[i]}</text>`; });
    return svg + '</svg>';
  }
  // Small card on Home while the extra is on: how each car stands, with quick buttons.
  function oilHomeCard() {
    if (!extraOn('oil')) return '';
    if (!S.oil.cars.length) return card('Oil', '<p class="muted">Add your car to get oil check reminders and see how fast it uses oil.</p><button class="btn primary" data-act="openMore" data-v="oil">Add a car</button>');
    return card('Oil', S.oil.cars.map((car) => {
      const st = oilStats(car), du = oilDue(car, st), t = C.today();
      const parts = [du.inDays != null ? 'in ' + plural(Math.max(0, du.inDays), 'day') : '', du.inDist != null ? 'in about ' + oilDist(Math.max(0, du.inDist), car) : ''].filter(Boolean);
      const line = du.checkDue ? '<p class="med r">Time to check the oil</p>' : parts.length ? `<p class="med g">Next check ${parts.join(' or ')}</p>` : '<p class="muted">No reminder set. Open it to choose how often.</p>';
      const last = st.last ? `<p class="muted small">Last entry ${C.shortDate(st.last.date)}${st.last.date === t ? ', today' : ''}.${st.rate != null ? ' Uses about ' + oilVol(st.rate, car) + ' per 1,000 ' + car.dist + '.' : ''}</p>` : '';
      return `<div class="item"><p class="t">${esc(car.name)}</p>${line}${last}<div class="btns"><button class="btn small primary" data-act="oilLog" data-car="${car.id}" data-kind="add">I added oil</button><button class="btn small" data-act="oilLog" data-car="${car.id}" data-kind="check">Checked, fine</button><button class="btn small" data-act="oilOpen" data-id="${car.id}">Open</button></div></div>`;
    }).join(''));
  }
  actions.oilOpen = (d) => { ui.oilCar = d.id; ui.tab = 'more'; ui.more = 'oil'; render(); window.scrollTo(0, 0); };
  function OilView() {
    let h = back() + '<h1 class="title">Oil top offs</h1><div class="sub">Check, add, and see how fast your car uses oil</div>';
    const cars = S.oil.cars;
    if (!cars.length) return h + card('Add your first car', '<p class="muted">Add a car, choose how often you want to check the oil, and log every time you add some. It works for any car, in quarts or liters, miles or kilometers.</p><button class="btn primary" data-act="oilCarSheet" data-id="">Add a car</button>');
    const car = oilCar(ui.oilCar) || cars[0]; ui.oilCar = car.id;
    if (cars.length > 1) h += `<div class="chips mb14">${cars.map((c) => `<label class="${c.id === car.id ? 'on' : ''}"><button type="button" class="tbtn" data-act="oilPick" data-id="${c.id}">${esc(c.name)}</button></label>`).join('')}</div>`;
    const st = oilStats(car), du = oilDue(car, st), t = C.today();
    let s = '';
    if (du.checkDue) s += '<p class="med r">Time to check the oil</p>';
    else {
      const parts = [du.inDays != null ? 'in ' + plural(du.inDays, 'day') : '', du.inDist != null ? 'in about ' + oilDist(du.inDist, car) : ''].filter(Boolean);
      s += parts.length ? `<p class="med g">Next check ${parts.join(' or ')}${parts.length > 1 ? ', whichever comes first' : ''}</p>` : '<p class="muted">No reminder set yet. Tap Car settings to choose how often.</p>';
    }
    if (car.everyDist && du.since == null) s += `<p class="muted small">Add an odometer reading to use the ${car.dist === 'mi' ? 'mile' : 'kilometer'} reminder.</p>`;
    if (st.last) s += `<p class="muted small">Last entry: ${OIL_KIND[st.last.kind].toLowerCase()}, ${C.shortDate(st.last.date)}, ${st.last.date === t ? 'today' : plural(C.daysBetween(st.last.date, t), 'day') + ' ago'}.</p>`;
    s += `<div class="col mt"><button class="btn primary" data-act="oilLog" data-car="${car.id}" data-kind="add">I added oil</button><div class="btns"><button class="btn" data-act="oilLog" data-car="${car.id}" data-kind="check">Checked, fine</button><button class="btn" data-act="oilLog" data-car="${car.id}" data-kind="change">Oil change</button></div><button class="btn" data-act="oilLog" data-car="${car.id}" data-kind="odo">Update odometer</button></div>`;
    h += card(esc(car.name) + (car.spec ? ' <span class="muted small">' + esc(car.spec) + '</span>' : ''), s);
    // numbers
    const row = (a, b) => `<div class="row"><span>${a}</span><b>${b}</b></div>`;
    let r = '';
    if (st.adds.length) {
      r += row('Total added', oilVol(st.tot, car) + ' in ' + plural(st.adds.length, 'time'));
      r += row('Average each time', oilVol(st.tot / st.adds.length, car));
      if (st.avgGap != null) r += row('Time between top offs', 'about ' + plural(Math.round(st.avgGap), 'day'));
    }
    if (st.rate != null) r += row(`Typical use per 1,000 ${car.dist}`, oilVol(st.rate, car));
    if (st.rrate != null && st.ints.length > 1) r += row('Recent use, last 3', oilVol(st.rrate, car) + (st.up ? ' (going up)' : ''));
    if (st.lastChange) r += row('Added since the last oil change', oilVol(st.sinceChange, car) + (car.capMl > 0 ? ' (' + Math.round(st.sinceChange / car.capMl * 100) + '% of what it holds)' : ''));
    if (st.lastChange && (car.chgDays || car.chgDist)) {
      const p = [car.chgDays ? du.chDays != null ? (car.chgDays - du.chDays > 0 ? 'in ' + plural(car.chgDays - du.chDays, 'day') : 'due now') : '' : '', car.chgDist && du.chSince != null ? (car.chgDist - du.chSince > 0 ? 'in about ' + oilDist(car.chgDist - du.chSince, car) : 'due now') : ''].filter(Boolean);
      if (p.length) r += row('Next oil change', p.join(' or '));
    } else if (!st.lastChange && (car.chgDays || car.chgDist)) r += '<p class="muted small">Log an oil change to start tracking the next one.</p>';
    if (st.od) r += row('Odometer' + (st.od.est ? ' (estimated)' : ''), oilDist(st.od.odo, car));
    if (st.cost > 0) r += row('Spent on oil', fm(st.cost));
    if (st.up) r += '<p class="small y mt8">It has been using oil faster than before. Worth keeping an eye on, or having it looked at.</p>';
    if (st.adds.slice(-3).filter((l) => l.level === 'below').length >= 2) r += '<p class="small y mt8">The level was below the low mark more than once lately. Check more often.</p>';
    if (st.adds.length >= 2 && !st.ints.length) r += '<p class="muted small mt8">Add the odometer to each entry to see how fast it uses oil.</p>';
    if (r) h += card('Numbers', r);
    const bars = oilBarsSVG(car, st), line = oilRateSVG(car, st);
    if (bars) h += card('Oil added each time', bars + `<p class="muted small">In ${OIL_VOL[car.vol][0].toLowerCase()}. Shows the last ${Math.min(12, st.adds.length)} top offs.</p>`);
    if (line) h += card(`Oil used per 1,000 ${car.dist}`, line + `<p class="muted small">Each dot is one stretch between checks.${car.burnMl > 0 ? ' The dashed line is your limit.' : ''} This works best when you top up to the full mark each time.</p>`);
    const list = [...st.logs].reverse();
    h += card('History', list.length ? list.slice(0, 40).map((l) => `<div class="ptr item" data-act="oilEdit" data-id="${l.id}"><div class="row"><span class="t">${OIL_KIND[l.kind] || l.kind}</span><b>${l.ml > 0 ? oilVol(l.ml, car) : ''}</b></div><div class="muted small">${C.shortDate(l.date)}${l.odo != null ? ', ' + oilDist(l.odo, car) : ''}${l.level ? ', ' + OIL_LEVEL[l.level].toLowerCase() : ''}${l.cost > 0 ? ', ' + fm(l.cost) : ''}${l.note ? ', ' + esc(l.note) : ''}</div></div>`).join('') + (list.length > 40 ? '<p class="muted small mt8">Older entries are in the spreadsheet export.</p>' : '') : '<p class="muted">Nothing logged yet.</p>');
    h += card('Tools', `<div class="col"><button class="btn" data-act="oilCarSheet" data-id="${car.id}">Car settings</button><button class="btn" data-act="oilIcs">Put repeating reminders on my calendar</button><button class="btn" data-act="oilCsv">Export as a spreadsheet</button><button class="btn" data-act="oilCarSheet" data-id="">Add another car</button></div><p class="muted small mt8">Reminders show on Home when you open the app. For a buzz on your phone, use the calendar reminders.</p>`);
    return h;
  }

  // ----- oil: sheets and forms -----
  const oilNum = (v, max) => { const n = Math.abs(C.num(v)); return Number.isFinite(n) ? Math.min(n, max) : 0; };
  const oilOpt = (v) => (v ? String(v) : '');
  function oilCarSheet(id) {
    const c = id ? oilCar(id) : null, v = c ? c.vol : 'qt', d = c ? c.dist : 'mi', locked = !!(c && S.oil.logs.some((l) => l.car === c.id && l.odo != null));
    const un = (ml) => (ml > 0 ? oilVolN(ml, { vol: v }) : '');
    const inp = (name, val, ph, mode) => `<input type="text" inputmode="${mode || 'numeric'}" name="${name}" value="${esc(oilOpt(val))}" placeholder="${ph || ''}" autocomplete="off">`;
    openSheet(`<h2>${c ? 'Car settings' : 'Add a car'}</h2><form data-form="oilcar"><input type="hidden" name="id" value="${c ? c.id : ''}">
      <label class="f">Name</label><input type="text" name="name" maxlength="40" placeholder="Like Camry or Dad's truck" value="${esc(c ? c.name : '')}" autocomplete="off" required>
      <label class="f">Oil type, optional</label><input type="text" name="spec" maxlength="40" placeholder="Like 0W-20 synthetic" value="${esc(c ? c.spec : '')}" autocomplete="off">
      <div class="two"><div><label class="f">Oil units</label><select name="vol">${Object.keys(OIL_VOL).map((k) => `<option value="${k}" ${k === v ? 'selected' : ''}>${OIL_VOL[k][0]}</option>`).join('')}</select></div>
      <div><label class="f">Distance units</label><select name="dist" ${locked ? 'disabled' : ''}><option value="mi" ${d === 'mi' ? 'selected' : ''}>Miles</option><option value="km" ${d === 'km' ? 'selected' : ''}>Kilometers</option></select></div></div>
      ${locked ? '<p class="muted small">Distance units are locked because this car has odometer entries. Add it again as a new car to change them.</p>' : ''}
      <p class="label mt">Remind me to check the oil</p>
      <div class="two"><div><label class="f">Every how many days</label>${inp('every_days', c && c.everyDays, 'Like 14')}</div><div><label class="f">Or every distance</label>${inp('every_dist', c && c.everyDist, 'Like 1000')}</div></div>
      <p class="muted small">Use one or both. The reminder shows when either one comes up. Any check or top off restarts it.</p>
      <label class="f">About how far you drive in a week, optional</label>${inp('perweek', c && c.perWeek, 'Lets the app guess your odometer')}
      <p class="label mt">Oil change, optional</p>
      <div class="two"><div><label class="f">Every how many days</label>${inp('chg_days', c && c.chgDays, 'Like 180')}</div><div><label class="f">Or every distance</label>${inp('chg_dist', c && c.chgDist, 'Like 5000')}</div></div>
      <label class="f">Oil capacity, optional</label>${inp('cap', un(c && c.capMl), 'What the engine holds', 'decimal')}
      <label class="f">Warn me if it uses more than, per 1,000 distance, optional</label>${inp('burn', un(c && c.burnMl), 'Your manual or dealer can tell you what is normal', 'decimal')}
      ${c ? '' : `<p class="label mt">Where you are now, all optional</p><label class="f">Odometer now</label>${inp('odo', '', 'Like 84500')}<div class="two"><div><label class="f">Last oil change date</label><input type="date" name="chg_date"></div><div><label class="f">Odometer then</label>${inp('chg_odo', '', '')}</div></div>`}
      ${c ? `<button class="mt btn danger" type="button" data-act="oilCarDel" data-id="${c.id}">Delete this car and its entries</button>` : ''}
      <div class="btns sheetbar"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
  }
  function oilLogSheet(l, carId, kind0) {
    const car = oilCar(carId); if (!car) return;
    const kind = l ? l.kind : kind0 || 'add', logs = oilLogs(car.id), od = oilOdoNow(car, logs);
    const kinds = kind === 'start' ? ['start'] : ['add', 'check', 'change', 'odo'];
    const amt = l && l.ml > 0 ? oilVolN(l.ml, car) : '';
    openSheet(`<h2>${l ? 'Edit entry' : 'Log oil'}</h2><p class="muted small">${esc(car.name)}</p><form data-form="oillog"><input type="hidden" name="id" value="${l ? l.id : ''}"><input type="hidden" name="car" value="${car.id}">
      <div class="chips">${kinds.map((k) => `<input type="radio" id="ok_${k}" name="kind" value="${k}" ${k === kind ? 'checked' : ''}><label for="ok_${k}">${OIL_KIND[k]}</label>`).join('')}</div>
      <label class="f">Date</label><input type="date" name="date" value="${l ? l.date : C.today()}">
      <label class="f">Oil added (${OIL_VOL[car.vol][0].toLowerCase()})</label><input type="text" inputmode="decimal" name="amount" value="${amt}" placeholder="Leave empty for a check or odometer reading" autocomplete="off">
      <label class="f">Odometer (${car.dist}), optional</label><input type="text" inputmode="numeric" name="odo" value="${l && l.odo != null ? l.odo : ''}" placeholder="${od ? 'Last known ' + Math.round(od.odo) : 'Like 84500'}" autocomplete="off">
      <label class="f">Dipstick before adding</label><div class="chips"><input type="radio" id="lv_" name="level" value="" ${!l || !l.level ? 'checked' : ''}><label for="lv_">Not sure</label>${Object.keys(OIL_LEVEL).map((k) => `<input type="radio" id="lv_${k}" name="level" value="${k}" ${l && l.level === k ? 'checked' : ''}><label for="lv_${k}">${OIL_LEVEL[k]}</label>`).join('')}</div>
      <label class="f">What the oil cost, optional</label><input type="text" inputmode="decimal" name="cost" value="${l && l.cost > 0 ? l.cost : ''}" placeholder="0.00" autocomplete="off">
      <label class="f">Note</label><input type="text" name="note" maxlength="120" value="${esc(l ? l.note : '')}" placeholder="Optional, like 5W-30 from the store" autocomplete="off">
      ${l ? `<button class="mt btn danger" type="button" data-act="oilLogDel" data-id="${l.id}">Delete this entry</button>` : ''}
      <div class="btns sheetbar"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
    if (!l) { const a = $('#sheet input[name=amount]'); if (a && kind === 'add') setTimeout(() => a.focus(), 50); }
  }
  forms.oilcar = (fd) => {
    extrasInit();
    const id = fd.get('id'), old = id ? oilCar(id) : null; if (id && !old) { closeSheet(); return; }
    const name = String(fd.get('name') || '').trim().slice(0, 40); if (!name) { toast('Give the car a name'); return; }
    const vol = OIL_VOL[fd.get('vol')] ? fd.get('vol') : 'qt';
    const locked = !!(old && S.oil.logs.some((l) => l.car === old.id && l.odo != null));
    const dist = locked ? old.dist : fd.get('dist') === 'km' ? 'km' : 'mi';
    const f = { name, spec: String(fd.get('spec') || '').trim().slice(0, 40), vol, dist,
      everyDays: Math.round(oilNum(fd.get('every_days'), 3650)), everyDist: Math.round(oilNum(fd.get('every_dist'), 1000000)),
      perWeek: Math.round(oilNum(fd.get('perweek'), 20000)), chgDays: Math.round(oilNum(fd.get('chg_days'), 3650)), chgDist: Math.round(oilNum(fd.get('chg_dist'), 1000000)),
      capMl: oilToMl(oilNum(fd.get('cap'), 1000), { vol }), burnMl: oilToMl(oilNum(fd.get('burn'), 1000), { vol }) };
    if (old) { Object.assign(old, f); }
    else {
      const car = Object.assign({ id: uid(), start: C.today() }, f); S.oil.cars.push(car); ui.oilCar = car.id;
      const today = C.today(), odoRaw = String(fd.get('odo') || '').trim(), odo = odoRaw === '' ? null : Math.round(oilNum(odoRaw, 5000000));
      const cd = fd.get('chg_date'), cdo = String(fd.get('chg_odo') || '').trim();
      if (cd && cd <= today) S.oil.logs.push({ id: uid(), car: car.id, date: cd, kind: 'change', ml: 0, odo: cdo === '' ? null : Math.round(oilNum(cdo, 5000000)), level: '', cost: 0, note: '' });
      S.oil.logs.push({ id: uid(), car: car.id, date: today, kind: 'start', ml: 0, odo, level: '', cost: 0, note: '' });
    }
    save(); closeSheet(); render(); toast('Saved');
  };
  forms.oillog = (fd) => {
    extrasInit();
    const car = oilCar(fd.get('car')); if (!car) { closeSheet(); return; }
    const id = fd.get('id'), old = id ? S.oil.logs.find((x) => x.id === id) : null; if (id && !old) { closeSheet(); return; }
    const kind = ['add', 'check', 'change', 'odo', 'start'].includes(fd.get('kind')) ? fd.get('kind') : 'add', date = fd.get('date') || C.today();
    if (date > C.today()) { toast('That date is in the future'); return; }
    const amt = oilNum(fd.get('amount'), 100000), ml = C.round2(oilToMl(amt, car));
    if (kind === 'add' && !(amt > 0)) { toast('Enter how much oil you added'); return; }
    const maxMl = car.capMl > 0 ? car.capMl : 10 * 946.353;
    if ((kind === 'add' || kind === 'change') && ml > maxMl && !confirm('That is more than ' + (car.capMl > 0 ? 'the whole oil capacity' : '10 quarts') + '. Is the amount right?')) return;
    const odoRaw = String(fd.get('odo') || '').trim(), odo = odoRaw === '' ? null : Math.round(oilNum(odoRaw, 5000000));
    if (kind === 'odo' && odo == null) { toast('Enter the odometer'); return; }
    if (odo != null) {
      const others = oilLogs(car.id).filter((x) => x !== old && x.odo != null), before = others.filter((x) => x.date <= date).pop(), after = others.find((x) => x.date > date);
      if (((before && odo < before.odo) || (after && odo > after.odo)) && !confirm('That odometer does not fit with your other entries. Save it anyway?')) return;
    }
    const lv = fd.get('level'), rec = { car: car.id, date, kind, ml: kind === 'add' || kind === 'change' ? ml : 0, odo, level: OIL_LEVEL[lv] && (kind === 'add' || kind === 'check') ? lv : '', cost: kind === 'odo' ? 0 : C.round2(oilNum(fd.get('cost'), 100000)), note: String(fd.get('note') || '').trim().slice(0, 120) };
    if (old) Object.assign(old, rec); else S.oil.logs.push(Object.assign({ id: uid() }, rec));
    save(); closeSheet(); render(); toast('Saved');
  };
  actions.oilPick = (d) => { ui.oilCar = d.id; render(); };
  actions.oilLog = (d) => oilLogSheet(null, d.car, d.kind);
  actions.oilEdit = (d) => { const l = S.oil.logs.find((x) => x.id === d.id); if (l) oilLogSheet(l, l.car, l.kind); };
  actions.oilCarSheet = (d) => oilCarSheet(d.id || '');
  actions.oilLogDel = (d) => {
    if (!confirm('Delete this entry?')) return;
    S.oil.logs = S.oil.logs.filter((x) => x.id !== d.id); save(); closeSheet(); render(); toast('Deleted');
  };
  actions.oilCarDel = (d) => {
    const c = oilCar(d.id); if (!c || !confirm('Delete ' + c.name + ' and all of its oil entries?')) return;
    S.oil.cars = S.oil.cars.filter((x) => x.id !== c.id); S.oil.logs = S.oil.logs.filter((x) => x.car !== c.id);
    ui.oilCar = null; save(); closeSheet(); render(); toast('Deleted');
  };
  // Repeating all day events, so your phone's calendar does the nudging even when the app is closed.
  function oilIcsText() {
    const t = C.today(), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), d8 = (x) => x.replace(/-/g, ''), q = (x) => String(x).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Money app//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Oil checks'];
    S.oil.cars.filter((c) => c.everyDays > 0).forEach((c) => {
      const du = oilDue(c, oilStats(c)), first = C.addDays(t, Math.max(1, du.inDays == null ? c.everyDays : du.inDays));
      L.push('BEGIN:VEVENT', 'UID:oil-' + c.id + '@money.app', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d8(first), 'DTEND;VALUE=DATE:' + d8(C.addDays(first, 1)), 'RRULE:FREQ=DAILY;INTERVAL=' + c.everyDays,
        'SUMMARY:' + q('Check the oil: ' + c.name), 'DESCRIPTION:' + q('Check the dipstick, then log it in the Money app under More, Oil top offs.'), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + q('Check the oil: ' + c.name), 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT');
    });
    L.push('END:VCALENDAR'); return L.join('\r\n') + '\r\n';
  }
  actions.oilIcs = async () => {
    if (!S.oil.cars.some((c) => c.everyDays > 0)) { toast('Set a number of days in Car settings first'); return; }
    try { await saveFile(oilIcsText(), 'oil-reminders.ics', 'text/calendar'); } catch (e) { if (e && e.name !== 'AbortError') toast('Could not share'); }
  };
  actions.oilCsv = async () => {
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', rows = [['Date', 'Car', 'Type', 'Oil added', 'Oil unit', 'Odometer', 'Distance unit', 'Dipstick before', 'Cost', 'Note']];
    S.oil.cars.forEach((c) => oilLogs(c.id).forEach((l) => rows.push([l.date, c.name, OIL_KIND[l.kind] || l.kind, l.ml > 0 ? oilVolN(l.ml, c) : '', OIL_VOL[c.vol][1], l.odo == null ? '' : l.odo, c.dist, l.level ? OIL_LEVEL[l.level] : '', l.cost > 0 ? l.cost : '', l.note || ''])));
    rows.splice(1, rows.length - 1, ...rows.slice(1).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)));
    try { await saveFile(rows.map((r) => r.map(q).join(',')).join('\n'), 'oil-log-' + C.today() + '.csv', 'text/csv'); } catch (e) { if (e && e.name !== 'AbortError') toast('Could not share'); }
  };

  // ----- Home layout actions -----
  actions.homeEdit = () => { ui.homeFrom = ui.tab; ui.tab = 'more'; ui.more = 'homeEdit'; render(); window.scrollTo(0, 0); };
  actions.homeEditBack = () => { ui.more = null; if (ui.homeFrom === 'home') ui.tab = 'home'; ui.homeFrom = null; render(); window.scrollTo(0, 0); };
  actions.homeShow = (d, el) => { if (!HOME_DEFAULT.includes(d.id)) return; const lay = homeLayout(); if (el && el.checked) lay.hidden.delete(d.id); else lay.hidden.add(d.id); homeSave(lay); };
  actions.homeMove = (d) => {
    const lay = homeLayout(), i = lay.order.indexOf(d.id), j = i + (+d.d === -1 ? -1 : 1);
    if (i < 0 || j < 0 || j >= lay.order.length) return;
    [lay.order[i], lay.order[j]] = [lay.order[j], lay.order[i]]; homeSave(lay);
  };
  actions.homeReset = () => { S.homeLayout = null; save(); render(); toast('Home is back to the default'); };


  // ---------- features added Dec 2026: wishlist, yearly costs, trip mode, trends ----------
  // Makes sure the saved lists exist and are lists. Safe to run any number of times.
  function featuresInit() {
    ['wish', 'yearly', 'trips'].forEach((k) => { if (!Array.isArray(S[k])) S[k] = []; });
    S.yearly.forEach((y) => { if (!Array.isArray(y.saved)) y.saved = []; });
  }
  const mkLabel = (mk, long) => C.parse(mk + '-01').toLocaleDateString('en-US', long ? { month: 'long' } : { month: 'short' });
  // The first month anything was logged, so averages never count months from before you started.
  // The first full month of logging. A month you started after its first week only partly counts, so averages and comparisons skip it.
  function firstFullMonth() { const d = S.expenses.map((e) => e.date).filter(Boolean).sort()[0]; if (!d) return C.monthKey(C.today()); return +d.slice(8) > 7 ? C.shiftMonthKey(C.monthKey(d), 1) : C.monthKey(d); }
  // What a month is on pace for: day to day spending (weekly money and gas) grows with the days. Bills count once:
  // the ones checked off at what they cost, the rest at their usual amount.
  function paceOf(mk, cat) {
    const day = +C.today().slice(8); if (day < 5) return null;
    const l = S.expenses.filter((e) => counted(e) && (!cat || e.cat === cat) && C.monthKey(e.date) === mk), daily = (e) => isFlex(e.cat) || e.cat === 'gas';
    const open = sum(S.bills.filter((b) => b.amount > 0 && (!cat || b.cat === cat) && !(b.added && C.monthKey(b.added) > mk) && !billPaid(b, mk) && !billOff(b, mk)), (b) => b.amount);
    return C.round2(sum(l.filter(daily), (e) => e.amount) / day * dim(mk) + sum(l.filter((e) => !daily(e)), (e) => e.amount) + open);
  }
  function firstMonth() { const d = S.expenses.map((e) => e.date).filter(Boolean).sort()[0]; return d ? C.monthKey(d) : C.monthKey(C.today()); }
  const monthTot = (mk, cat) => spentMonth(mk, cat);

  // ---------- spending trends ----------
  function trendBars(pts, plan) {
    const W = 340, H = 170, top = 18, bot = 22, mx = Math.max(plan || 0, ...pts.map((p) => p.v), 1), bw = W / pts.length;
    const y = (v) => top + (H - top - bot) * (1 - Math.max(0, v) / mx);
    let svg = `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Spending by month">`;
    pts.forEach((p, i) => {
      const cx = i * bw + bw / 2, yy = y(p.v);
      svg += `<rect class="tb${p.cur ? ' cur' : ''}" x="${(i * bw + bw * 0.17).toFixed(1)}" y="${yy.toFixed(1)}" width="${(bw * 0.66).toFixed(1)}" height="${Math.max(0, H - bot - yy).toFixed(1)}" rx="4"/><text class="tl" x="${cx.toFixed(1)}" y="${H - 6}">${esc(p.n)}</text>`;
      if (p.v > 0) svg += `<text class="tv" x="${cx.toFixed(1)}" y="${(yy - 5).toFixed(1)}">${Math.round(p.v)}</text>`;
    });
    if (plan) svg += `<line class="tp" x1="0" x2="${W}" y1="${y(plan).toFixed(1)}" y2="${y(plan).toFixed(1)}"/>`;
    return svg + '</svg>';
  }
  // Compares the last 3 full months with the 3 before them, for each category.
  function catTrends() {
    const cur = C.monthKey(C.today()), start = firstFullMonth(), out = [];
    const full = []; for (let i = 1; i <= 6; i++) { const mk = C.shiftMonthKey(cur, -i); if (mk >= start) full.push(mk); }
    const recentM = full.slice(0, 3), beforeM = full.slice(3, 6);
    const day = +C.today().slice(8), days = dim(cur);
    S.cats.forEach((c) => {
      const r = recentM.length ? sum(recentM, (m) => monthTot(m, c.id)) / recentM.length : 0;
      const b = beforeM.length ? sum(beforeM, (m) => monthTot(m, c.id)) / beforeM.length : null;
      const now = monthTot(cur, c.id);
      if (!(r > 0) && !(now > 0) && !(b > 0)) return;
      let tag = 'Steady', cls = 'muted', diff = 0;
      if (b === null) { tag = recentM.length ? 'Not enough history yet' : 'First month'; }
      else if (b <= 0.004 && r > 0) { tag = 'New lately'; cls = 'y'; diff = r; }
      else { diff = r - b; const pc = Math.round(Math.abs(diff) / b * 100);
        if (diff >= 10 && r > b * 1.15) { tag = 'Up ' + pc + '%'; cls = 'r'; }
        else if (-diff >= 10 && r < b * 0.85) { tag = 'Down ' + pc + '%'; cls = 'g'; } }
      out.push({ c, r: C.round2(r), b, now, pace: paceOf(cur, c.id), tag, cls, diff });
    });
    out.sort((x, y) => (y.diff - x.diff) || (y.r - x.r));
    return { list: out, recentN: recentM.length, beforeN: beforeM.length };
  }
  function TrendsView() {
    const n = ui.tn === 12 ? 12 : 6, cat = ui.tcat || '', cur = C.monthKey(C.today()), pts = [];
    for (let i = n - 1; i >= 0; i--) { const mk = C.shiftMonthKey(cur, -i); pts.push({ mk, n: mkLabel(mk), v: monthTot(mk, cat), cur: i === 0 }); }
    const plan = cat ? (isFlex(cat) ? 0 : budgetOf().amounts[cat] || 0) : monthBudget(cur);
    const start = firstFullMonth(), past = pts.filter((p) => !p.cur && p.mk >= start), avg = past.length ? sum(past, (p) => p.v) / past.length : 0;
    const now = pts[pts.length - 1].v, pace = paceOf(cur, cat);
    let h = back() + `<h1 class="title">Spending trends</h1><div class="sub">How your spending changes month to month</div>`;
    h += `<div class="seg"><button class="${n === 6 ? 'on' : ''}" data-act="tnSet" data-v="6">6 months</button><button class="${n === 12 ? 'on' : ''}" data-act="tnSet" data-v="12">12 months</button></div>`;
    h += card('By month', `<select id="tcat"><option value="">All spending</option>${S.cats.map((c) => `<option value="${c.id}" ${c.id === cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>${trendBars(pts, plan)}` +
      `<p class="muted small">${plan ? 'The dashed line is your monthly budget. ' : ''}The bright bar is this month so far.</p>` +
      `<div class="row item"><span>This month so far</span><b>${fm(now)}</b></div>` +
      (pace !== null ? `<div class="row item"><span>On pace for</span><b class="${avg && pace > avg * 1.15 ? 'r' : ''}">${fm(pace)}</b></div>` : '') +
      (past.length ? `<div class="row item"><span>Average month before this</span><b>${fm(avg)}</b></div>` : ''));
    const ct = catTrends();
    let inner = '';
    if (ct.recentN < 1 || ct.beforeN < 1) inner += `<p class="muted">This compares your last 3 full months with the 3 before them. It needs a few months of logging first, so check back later. For now it shows each category so far.</p>`;
    else inner += `<p class="muted small">Your last ${ct.recentN} full month${ct.recentN === 1 ? '' : 's'} compared with the ${ct.beforeN} before ${ct.recentN === 1 ? 'it' : 'them'}, as a monthly average.</p>`;
    inner += ct.list.length ? ct.list.map((x) => `<div class="item"><div class="row"><span class="t">${esc(x.c.name)}</span><span class="${x.cls}"><b>${esc(x.tag)}</b></span></div><div class="muted small">${ct.recentN ? fm(x.r) + ' a month lately' + (x.b !== null && x.b > 0.004 ? ', was ' + fm(x.b) : '') + '. ' : ''}This month ${fm(x.now)}${x.pace !== null && x.now > 0 ? ', on pace for ' + fm(x.pace) : ''}.</div></div>`).join('') : '<p class="muted">Nothing logged yet.</p>';
    h += card('Going up or down', inner);
    h += `<button class="btn" data-act="openMore" data-v="recap">Weekly and monthly reports</button>`;
    return h;
  }
  actions.tnSet = (d) => { ui.tn = +d.v; render(); };

  // ---------- wishlist with a wait timer ----------
  const WAITS = [[1, '1 day'], [3, '3 days'], [7, '1 week'], [14, '2 weeks'], [30, '1 month']];
  const wishReady = (w) => w.status === 'wait' && C.daysBetween(w.added, C.today()) >= (w.wait || 0);
  // What you usually save in a month: the last 3 full months you logged, or your savings plan if there is no history yet.
  function saveRate() {
    const cur = C.monthKey(C.today()), start = firstMonth(), ms = [];
    for (let i = 1; i <= 3; i++) { const mk = C.shiftMonthKey(cur, -i); if (mk >= start) ms.push(mk); }
    const avg = ms.length ? sum(ms, savedInMonth) / ms.length : 0;
    if (avg >= 1) return { v: C.round2(avg), from: 'what you saved the last ' + (ms.length === 1 ? 'month' : ms.length + ' months') };
    const plan = plannedSavings();
    return plan >= 1 ? { v: C.round2(plan), from: 'your savings plan' } : null;
  }
  function wishAfford(w) {
    const ws = C.weekStart(C.today()), pp = byPay() ? payPeriods().pop() : null, left = byPay() ? (pp ? payLeft(pp) : 0) : weekLeft(ws), sr = saveRate();
    let s = byPay() ? (left >= w.price ? `<p class="g">Fits in what is left of this paycheck. You have ${fm(left)} left.</p>` : `<p class="muted">Does not fit in what is left of this paycheck${left > 0 ? ' (' + fm(left) + ' left)' : ''}.</p>`)
      : left >= w.price ? `<p class="g">Fits in this week's spending money. You have ${fm(left)} left this week.</p>` : `<p class="muted">Does not fit in this week's spending money${left > 0 ? ' (' + fm(left) + ' left)' : ''}.</p>`;
    if (sr) { const m = w.price / sr.v; s += `<p class="muted small">Saving for it: about ${m < 1 ? Math.max(1, Math.ceil(m * 30.44)) + ' days' : (Math.round(m * 10) / 10) + ' month' + (Math.round(m * 10) / 10 === 1 ? '' : 's')} at ${fm(sr.v)} a month, based on ${sr.from}.</p>`; }
    else s += '<p class="muted small">Set a savings plan in Budget and income to see how long it takes to save for it.</p>';
    return s;
  }
  function WishView() {
    const t = C.today(), W = S.wish;
    let h = back() + `<h1 class="title">Wishlist</h1><div class="sub">Wait before you buy</div>`;
    h += `<button class="mb16 btn primary" data-act="wishSheet" data-id="">Add something I want</button>`;
    if (!W.length) return h + card('How it works', '<p>Add something you want and pick how long to wait. When the wait is over, the app asks if you still want it. If you do, it shows if it fits this week or how long it takes to save for it. If you changed your mind, it adds up the money you did not spend.</p>');
    const ready = W.filter(wishReady), waiting = W.filter((w) => w.status === 'wait' && !wishReady(w)), want = W.filter((w) => w.status === 'want'), skip = W.filter((w) => w.status === 'skip'), bought = W.filter((w) => w.status === 'bought');
    const name = (w) => `<span class="t">${esc(w.name)}</span>`, note = (w) => w.note ? `<div class="muted small">${esc(w.note)}</div>` : '';
    const edit = (w) => `<button class="btn small" data-act="wishSheet" data-id="${w.id}">Edit</button>`;
    if (ready.length) h += card('Time to decide', ready.map((w) => `<div class="item"><div class="row">${name(w)}<b>${fm(w.price)}</b></div><p class="muted small">Added ${C.shortDate(w.added)}, ${C.daysBetween(w.added, t)} day${C.daysBetween(w.added, t) === 1 ? '' : 's'} ago. Do you still want it?</p>${note(w)}<div class="btns"><button class="btn small primary" data-act="wishYes" data-id="${w.id}">Still want it</button><button class="btn small" data-act="wishNo" data-id="${w.id}">Skip it</button></div></div>`).join(''), 'note');
    if (want.length) h += card('Still want', want.map((w) => `<div class="item"><div class="row">${name(w)}<b>${fm(w.price)}</b></div>${note(w)}${wishAfford(w)}<div class="btns"><button class="btn small primary" data-act="wishBuy" data-id="${w.id}">I bought it</button><button class="btn small" data-act="wishImpact" data-id="${w.id}">Impact</button><button class="btn small" data-act="wishNo" data-id="${w.id}">Skip it</button></div></div>`).join(''));
    if (waiting.length) h += card('Waiting', waiting.map((w) => { const d = (w.wait || 0) - C.daysBetween(w.added, t); return `<div class="item"><div class="row">${name(w)}<b>${fm(w.price)}</b></div><p class="muted small">Asks you again in ${d} day${d === 1 ? '' : 's'}, on ${C.shortDate(C.addDays(w.added, w.wait || 0))}.</p>${note(w)}<div class="btns">${edit(w)}<button class="btn small" data-act="wishYes" data-id="${w.id}">Decide now</button></div></div>`; }).join(''));
    if (skip.length) h += card('Money you did not spend', `<p class="big g">${fm(sum(skip, (w) => w.price))}</p><p class="muted small">Things you waited on and skipped.</p>` + skip.slice().reverse().map((w) => `<div class="row item"><span>${esc(w.name)}<span class="muted small">, ${C.shortDate(w.decided || w.added)}</span></span><span class="row g8"><b>${fm(w.price)}</b><button class="btn small" data-act="wishBack" data-id="${w.id}">Undo</button></span></div>`).join(''));
    if (bought.length) h += card('Bought', bought.slice().reverse().map((w) => `<div class="row item"><span>${esc(w.name)}<span class="muted small">, ${C.shortDate(w.decided || w.added)}</span></span><b>${fm(w.price)}</b></div>`).join('') + '<p class="muted small mt8">The purchase itself is in your history like any other.</p>');
    return h;
  }
  function wishSheet(id) {
    const w = id ? S.wish.find((x) => x.id === id) : null, wait = w ? w.wait : 3;
    openSheet(`<h2>${w ? 'Edit wish' : 'Add something I want'}</h2><form data-form="wish"><input type="hidden" name="id" value="${w ? w.id : ''}"><label class="f">What is it</label><input type="text" name="name" autocomplete="off" maxlength="60" value="${esc(w ? w.name : '')}" placeholder="Like new headphones" required><label class="f">Price</label><input type="text" inputmode="decimal" name="price" autocomplete="off" value="${w ? w.price.toFixed(2) : ''}" placeholder="0.00" required><label class="f">Wait before deciding</label><div class="chips">${WAITS.map((x) => `<input type="radio" id="ww${x[0]}" name="wait" value="${x[0]}" ${x[0] === wait ? 'checked' : ''}><label for="ww${x[0]}">${x[1]}</label>`).join('')}</div><p class="muted small mt8">Bigger things are worth a longer wait. The wait counts from the day you added it.</p><label class="f">Note</label><input type="text" name="note" autocomplete="off" maxlength="120" value="${esc(w ? w.note || '' : '')}" placeholder="Optional, like which store"><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div>${w ? `<button class="mt btn danger" type="button" data-act="wishDel" data-id="${w.id}">Delete</button>` : ''}</form>`);
    if (!w) setTimeout(() => { const n = $('#sheet input[name=name]'); if (n) n.focus(); }, 50);
  }
  forms.wish = (fd) => {
    const name = (fd.get('name') || '').trim(), price = C.round2(C.num(fd.get('price'))), wait = +fd.get('wait') || 0;
    if (!name) { toast('What is it?'); return; }
    if (!(price > 0)) { toast('Enter the price'); return; }
    const w = S.wish.find((x) => x.id === fd.get('id'));
    if (w) Object.assign(w, { name, price, wait, note: (fd.get('note') || '').trim() });
    else S.wish.push({ id: uid(), name, price, wait, note: (fd.get('note') || '').trim(), added: C.today(), status: 'wait' });
    save(); closeSheet(); render(); toast(w ? 'Saved' : 'Added. The app asks you again in ' + (WAITS.find((x) => x[0] === wait) || [0, wait + ' days'])[1] + '.');
  };
  const wishFind = (id) => S.wish.find((x) => x.id === id);
  actions.wishSheet = (d) => wishSheet(d.id || null);
  actions.wishYes = (d) => { const w = wishFind(d.id); if (!w) return; w.status = 'want'; w.decided = C.today(); save(); render(); };
  actions.wishNo = (d) => { const w = wishFind(d.id); if (!w) return; w.status = 'skip'; w.decided = C.today(); save(); render(); toast('Skipped. That is ' + fm(w.price) + ' you did not spend.'); };
  actions.wishBack = (d) => { const w = wishFind(d.id); if (!w) return; w.status = 'want'; save(); render(); };
  actions.wishDel = (d) => { const w = wishFind(d.id); if (!w || !confirm('Delete ' + w.name + ' from your wishlist?')) return; S.wish = S.wish.filter((x) => x !== w); save(); closeSheet(); render(); };
  actions.wishBuy = (d) => { const w = wishFind(d.id); if (w) addSheet(null, null, null, { amount: w.price, note: w.name, wish: w.id }); };
  actions.wishImpact = (d) => {
    const w = wishFind(d.id); if (!w) return;
    actions.openMore({ v: 'afford' });
    const p = $('input[name=price]'); if (p) { p.value = w.price.toFixed(2); p.dispatchEvent(new Event('input', { bubbles: true })); }
  };
  function wishTodo(add) {
    S.wish.filter(wishReady).forEach((w) => add('wish' + w.id, `Still want ${esc(w.name)} for ${fm(w.price)}? You added it to your wishlist ${agoText(w.added)}.`, 'openMore', 'Decide', { v: 'wish' }));
  }

  // ---------- yearly costs: set a little aside each month ----------
  const yrActive = () => S.yearly.filter((y) => !y.done && y.due);
  const yrBal = (y) => C.round2(sum(y.saved, (s) => s.amount) - sum(S.expenses.filter((e) => e.fromYearly === y.id), (e) => e.amount));
  // Months to save in: this month up to the month before it is due. Due this month or next means 1.
  const yrMonths = (y) => Math.max(1, (+y.due.slice(0, 4) - +C.today().slice(0, 4)) * 12 + (+y.due.slice(5, 7) - +C.today().slice(5, 7)));
  // y.from is how many set asides belong to payments already made, so they never count toward the next one.
  function yrPlan(y) {
    const mk = C.monthKey(C.today()), inMonth = C.round2(sum(y.saved.slice(y.from || 0).filter((s) => C.monthKey(s.date) === mk), (s) => s.amount));
    const before = C.round2(yrBal(y) - inMonth), need = Math.max(0, C.round2(y.amount - before));
    const per = Math.ceil(Math.round(need * 100) / yrMonths(y) - 1e-9) / 100;
    return { per, inMonth, left: Math.max(0, C.round2(per - inMonth)), bal: yrBal(y) };
  }
  function YearlyView() {
    const t = C.today(), list = yrActive().slice().sort((a, c) => (a.due < c.due ? -1 : 1)), done = S.yearly.filter((y) => y.done);
    let h = back() + `<h1 class="title">Yearly costs</h1><div class="sub">Bills that hit once a year</div>`;
    h += `<button class="mb16 btn primary" data-act="yrSheet" data-id="">Add a yearly cost</button>`;
    if (!list.length && !done.length) return h + card('How it works', '<p>Add things you pay once a year, like car registration, a yearly subscription, or a membership. The app splits each one into a small amount to set aside every month until it is due, so the bill is never a surprise.</p><p class="muted small mt8">Money you set aside here is not taken from your weekly spending money. Move it to savings, then tap I set it aside. When you pay the bill, tap I paid it, and it comes out of what you set aside.</p>');
    if (list.length) {
      const tot = C.round2(sum(list, (y) => yrPlan(y).per)), left = C.round2(sum(list, (y) => yrPlan(y).left));
      h += card('This month', `<p class="big">${fm(tot)} <span class="muted med">to set aside</span></p><p class="${left > 0.004 ? 'y' : 'g'}">${left > 0.004 ? fm(left) + ' still to set aside this month.' : 'All set aside for this month.'}</p>${left > 0.004 ? '<button class="mt8 btn" data-act="yrAll">I set it all aside</button>' : ''}<p class="muted small mt8">Move the money to savings yourself, then mark it here. It is not taken from your weekly spending money.</p>`);
      h += list.map((y) => { const p = yrPlan(y), dd = C.daysBetween(t, y.due), full = p.bal >= y.amount - 0.004;
        return card(esc(y.name), `<div class="row"><span class="big">${fm(p.bal)}</span><span class="muted">of ${fm(y.amount)}</span></div>${bar(y.amount ? p.bal / y.amount : 0, full ? 'g' : 'b')}<p class="${dd < 0 ? 'r' : dd <= 14 ? 'y' : 'muted'}">${dd < 0 ? 'Was due ' + C.shortDate(y.due) : 'Due ' + C.shortDate(y.due) + ', ' + (dd === 0 ? 'today' : 'in ' + dd + ' day' + (dd === 1 ? '' : 's'))}${y.repeat ? ', every year' : ''}.</p><p class="muted small">${full ? 'Fully set aside.' : p.left > 0.004 ? 'Set aside ' + fm(p.per) + ' this month' + (p.inMonth > 0.004 ? ', ' + fm(p.left) + ' to go' : '') + '.' : 'Done for this month.'}</p><div class="btns"><button class="btn small" data-act="yrSave" data-id="${y.id}">Set aside</button><button class="btn small primary" data-act="yrPay" data-id="${y.id}">I paid it</button><button class="btn small" data-act="yrSheet" data-id="${y.id}">Edit</button></div>`); }).join('');
    }
    if (done.length) h += card('Paid, not repeating', done.map((y) => `<div class="row item"><span>${esc(y.name)}</span><span class="row g8"><b>${fm(y.amount)}</b><button class="btn small" data-act="yrSheet" data-id="${y.id}">Edit</button></span></div>`).join(''));
    return h;
  }
  function yrSheet(id) {
    const y = id ? S.yearly.find((x) => x.id === id) : null;
    openSheet(`<h2>${y ? 'Edit yearly cost' : 'Add a yearly cost'}</h2><form data-form="yearly"><input type="hidden" name="id" value="${y ? y.id : ''}"><label class="f">Name</label><input type="text" name="name" autocomplete="off" maxlength="50" value="${esc(y ? y.name : '')}" placeholder="Like car registration" required><label class="f">Amount</label><input type="text" inputmode="decimal" name="amount" autocomplete="off" value="${y ? y.amount.toFixed(2) : ''}" placeholder="0.00" required><label class="f">Next due date</label><input type="date" name="due" value="${y ? y.due : ''}" required><label class="mt check"><input type="checkbox" name="repeat" ${!y || y.repeat ? 'checked' : ''}>Comes back every year</label>${y ? '' : '<label class="f">Already set aside</label><input type="text" inputmode="decimal" name="start" autocomplete="off" placeholder="Optional, 0.00">'}<div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div>${y ? `<button class="mt btn danger" type="button" data-act="yrDel" data-id="${y.id}">Delete</button>` : ''}</form>`);
  }
  forms.yearly = (fd) => {
    const name = (fd.get('name') || '').trim(), amount = C.round2(C.num(fd.get('amount'))), due = fd.get('due') || '', st = C.round2(C.num(fd.get('start')));
    if (!name) { toast('Give it a name'); return; }
    if (!(amount > 0)) { toast('Enter the amount'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) { toast('Pick the due date'); return; }
    const y = S.yearly.find((x) => x.id === fd.get('id'));
    if (y) { Object.assign(y, { name, amount, due, repeat: !!fd.get('repeat') }); if (y.done && due >= C.today()) y.done = false; }
    else { const n = { id: uid(), name, amount, due, repeat: !!fd.get('repeat'), saved: [] }; if (st > 0) n.saved.push({ id: uid(), date: C.today(), amount: st, note: 'Starting amount' }); S.yearly.push(n); }
    save(); closeSheet(); render(); toast('Saved');
  };
  const yrFind = (id) => S.yearly.find((x) => x.id === id);
  actions.yrSheet = (d) => yrSheet(d.id || null);
  actions.yrDel = (d) => {
    const y = yrFind(d.id); if (!y) return;
    const paid = S.expenses.some((e) => e.fromYearly === y.id);
    if (!confirm('Delete ' + y.name + '?' + (paid ? ' Payments you logged for it stay in your history and stay out of your budget.' : ''))) return;
    S.yearly = S.yearly.filter((x) => x !== y); save(); closeSheet(); render();
  };
  actions.yrSave = (d) => {
    const y = yrFind(d.id); if (!y) return; const p = yrPlan(y);
    openSheet(`<h2>Set aside for ${esc(y.name)}</h2><p class="muted">Move the money to savings, then save it here. You have ${fm(p.bal)} of ${fm(y.amount)}.</p><form data-form="yrSave"><input type="hidden" name="id" value="${y.id}"><input class="amount" type="text" inputmode="decimal" name="amount" autocomplete="off" value="${(p.left || p.per || 0).toFixed(2)}" required><label class="f">Date</label><input type="date" name="date" value="${C.today()}"><p class="muted small mt8">To take money back out, enter a minus sign, like -20.</p><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
  };
  forms.yrSave = (fd) => {
    const y = yrFind(fd.get('id')); if (!y) return;
    const raw = String(fd.get('amount') || '').trim(), amt = C.round2((raw.startsWith('-') ? -1 : 1) * Math.abs(C.num(raw)));
    if (!amt) { toast('Enter an amount'); return; }
    if (amt < 0 && -amt > yrBal(y) + 0.004) { toast('That is more than you have set aside'); return; }
    y.saved.push({ id: uid(), date: fd.get('date') || C.today(), amount: amt });
    save(); closeSheet(); render(); toast(amt > 0 ? fm(amt) + ' set aside for ' + y.name : fm(amt) + ' taken back');
  };
  actions.yrAll = () => {
    let tot = 0;
    yrActive().forEach((y) => { const p = yrPlan(y); if (p.left > 0.004) { y.saved.push({ id: uid(), date: C.today(), amount: p.left }); tot += p.left; } });
    if (!(tot > 0)) return; save(); render(); toast(fm(tot) + ' set aside for yearly costs');
  };
  actions.yrPay = (d) => {
    const y = yrFind(d.id); if (!y) return; const bal = yrBal(y);
    openSheet(`<h2>Paid ${esc(y.name)}</h2><p class="muted">It comes out of the ${fm(bal)} you set aside, not your weekly money or your budget.</p><form data-form="yrPay"><input type="hidden" name="id" value="${y.id}"><input class="amount" type="text" inputmode="decimal" name="amount" autocomplete="off" value="${y.amount.toFixed(2)}" required><label class="f">Date paid</label><input type="date" name="date" value="${C.today()}"><label class="f">Card or account</label><select name="account">${S.accounts.map((a) => `<option value="${a.id}" ${a.id === S.lastAccount ? 'selected' : ''}>${esc(a.name)}${a.last4 ? ' ' + esc(a.last4) : ''}</option>`).join('')}<option value="cash">Cash or other</option></select><label class="f">Category for reports</label><select name="cat">${S.cats.map((c) => `<option value="${c.id}" ${c.id === 'other' ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>${y.repeat ? '<label class="mt check"><input type="checkbox" name="same" checked>Plan the same amount for next year</label>' : ''}<div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
  };
  forms.yrPay = (fd) => {
    const y = yrFind(fd.get('id')); if (!y) return;
    const amount = C.round2(C.num(fd.get('amount'))), date = fd.get('date') || C.today();
    if (!(amount > 0)) { toast('Enter the amount'); return; }
    const e = { id: uid(), amount, cat: fd.get('cat') || 'other', note: y.name, account: fd.get('account'), date, paidFromSavings: false, fromTrip: false, household: false, fromFund: false, forOther: '', takeout: false, source: 'manual', addedAt: new Date().toISOString(), fromYearly: y.id };
    S.expenses.push(e); applyBal(e); S.lastAccount = e.account;
    const short = C.round2(-yrBal(y));
    // The payment remembers how things were, so deleting it puts them back.
    const undo = { due: y.due, amount: y.amount, from: y.from || 0, cover: '' };
    if (short > 0.004) { undo.cover = uid(); y.saved.push({ id: undo.cover, date, amount: short, note: 'Covered from savings' }); }
    if (y.repeat) { if (!fd.get('same')) y.amount = amount; let n = C.addMonths(y.due, 12); while (n <= date) n = C.addMonths(n, 12); y.due = n; }
    else y.done = true;
    y.from = y.saved.length; undo.next = y.due; e.yr = undo;
    save(); closeSheet(); render(); toast((short > 0.004 ? fm(short) + ' more than you set aside came from savings. ' : '') + (y.repeat ? 'Paid. Next one is due ' + C.shortDate(y.due) + '.' : 'Paid'));
  };
  // Undoes a yearly payment that was deleted. The due date only goes back if you have not changed it since.
  function yrUndo(e) {
    const y = e.yr && S.yearly.find((x) => x.id === e.fromYearly); if (!y) return;
    y.saved = y.saved.filter((x) => x.id !== e.yr.cover);
    if (y.due === e.yr.next) { y.due = e.yr.due; y.amount = e.yr.amount; y.done = false; y.from = e.yr.from; }
  }
  function yearlyTodo(add) {
    const t = C.today(), mk = C.monthKey(t), list = yrActive();
    const left = C.round2(sum(list, (y) => yrPlan(y).left));
    if (left > 0.5) { const names = list.filter((y) => yrPlan(y).left > 0.004).map((y) => esc(y.name)); add('yr' + mk, `Set aside ${fm(left)} this month for yearly costs: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ' and more' : ''}. Move it to savings first.`, 'yrAll', 'I set it aside', {}, ''); }
    list.forEach((y) => { const dd = C.daysBetween(t, y.due); if (dd <= 14) { const bal = yrBal(y); add('yrd' + y.id + y.due, `${esc(y.name)} ${dd < 0 ? 'was due ' + C.shortDate(y.due) : 'is due ' + C.shortDate(y.due)}. You have ${fm(bal)} of ${fm(y.amount)} set aside.`, 'yrPay', 'I paid it', { id: y.id }, dd < 0 ? 'r' : bal < y.amount ? 'y' : ''); } });
  }

  // ---------- trip mode ----------
  const tripSorted = () => S.trips.slice().sort((a, c) => (a.start < c.start ? -1 : 1));
  const activeTrip = (d) => { const t = d || C.today(); return tripSorted().find((x) => x.start <= t && x.end >= t) || null; };
  const tripSpend = (tr) => S.expenses.filter((e) => e.fromTrip && e.date >= tr.start && e.date <= tr.end);
  function tripStats(tr) {
    const t = C.today(), list = tripSpend(tr), days = C.daysBetween(tr.start, tr.end) + 1, spent = C.round2(sum(list, (e) => e.amount));
    const st = { list, days, spent, left: C.round2(tr.budget - spent) };
    if (tr.start <= t && tr.end >= t) {
      const before = C.round2(sum(list.filter((e) => e.date < t), (e) => e.amount)), today = C.round2(sum(list.filter((e) => e.date === t), (e) => e.amount));
      st.day = C.daysBetween(tr.start, t) + 1; st.daysLeft = C.daysBetween(t, tr.end) + 1;
      st.daily = C.round2(Math.max(0, tr.budget - before) / st.daysLeft); st.today = today; st.todayLeft = C.round2(st.daily - today);
    }
    return st;
  }
  function tripHomeCard() {
    const t = C.today(), cur = activeTrip();
    if (cur) {
      const s = tripStats(cur), over = s.todayLeft < 0;
      return card(esc(cur.name), `<p class="big ${over ? 'r' : 'g'}">${fm(s.todayLeft)} <span class="muted med">${over ? 'over today' : 'left today'}</span></p>${bar(s.daily > 0 ? s.today / s.daily : s.today > 0 ? 2 : 0, over ? 'r' : 'g')}<p class="muted">Day ${s.day} of ${s.days}. Spent ${fm(s.spent)} of ${fm(cur.budget)}, ${s.left < 0 ? fm(s.left) + ' over the trip budget' : fm(s.left) + ' left, about ' + fm(s.daily) + ' a day'}.</p><div class="btns"><button class="btn primary" data-act="tripAdd">Log trip spending</button><button class="btn" data-act="openMore" data-v="trip">Trip details</button></div>`, 'note');
    }
    const next = tripSorted().find((x) => x.start > t && C.daysBetween(t, x.start) <= 30);
    if (next) {
      const dd = C.daysBetween(t, next.start), fund = goalTotal('trip');
      return card(esc(next.name), `<p class="med">Starts in ${dd} day${dd === 1 ? '' : 's'}, ${C.shortDate(next.start)}</p><p class="muted">Trip budget ${fm(next.budget)}. Your ${esc(S.goals.trip.name || 'trip fund')} has ${fmPot(fund)}${fund < next.budget ? ', ' + fm(next.budget - fund) + ' short' : ''}.</p><button class="mt8 btn small" data-act="openMore" data-v="trip">Trip details</button>`);
    }
    const done = tripSorted().reverse().find((x) => x.end < t && C.daysBetween(x.end, t) <= 7 && !x.seen);
    if (done) {
      const s = tripStats(done), under = s.left >= 0;
      return card('Trip recap: ' + esc(done.name), `<p class="big">${fm(s.spent)} <span class="muted med">of ${fm(done.budget)}</span></p><p class="${under ? 'g' : 'r'}">${under ? fm(s.left) + ' under budget' : fm(s.left) + ' over budget'}, about ${fm(s.spent / s.days)} a day.</p><div class="btns"><button class="btn" data-act="tripOpen" data-id="${done.id}">See the report</button><button class="btn" data-act="tripSeen" data-id="${done.id}">Done</button></div>`, 'note');
    }
    return '';
  }
  function tripReport(tr) {
    const s = tripStats(tr), t = C.today(), byCat = {}, byDay = {};
    s.list.forEach((e) => { byCat[e.cat] = (byCat[e.cat] || 0) + e.amount; byDay[e.date] = (byDay[e.date] || 0) + e.amount; });
    let h = card(esc(tr.name), `<p class="muted">${C.shortDate(tr.start)} to ${C.shortDate(tr.end)}, ${s.days} day${s.days === 1 ? '' : 's'}</p><p class="big">${fm(s.spent)} <span class="muted med">of ${fm(tr.budget)}</span></p>${bar(tr.budget ? s.spent / tr.budget : s.spent > 0 ? 2 : 0, C.status(tr.budget ? s.spent / tr.budget : 2))}<p class="${s.left < 0 ? 'r' : 'g'}">${s.left < 0 ? fm(s.left) + ' over budget' : fm(s.left) + ' left'}${s.daily !== undefined ? ', about ' + fm(s.daily) + ' a day for the rest of the trip' : ''}.</p><div class="btns">${tr.end >= t ? '<button class="btn small primary" data-act="tripAdd">Log trip spending</button>' : ''}<button class="btn small" data-act="tripSheet" data-id="${tr.id}">Edit trip</button></div>`);
    if (!s.list.length) return h + card('', `<p class="muted">No trip spending logged${tr.start > t ? ' yet. Trip mode starts on ' + C.shortDate(tr.start) + '.' : '.'}</p>`);
    const cats = Object.keys(byCat).sort((a, c) => byCat[c] - byCat[a]);
    h += card('By category', cats.map((k) => `<div class="rline"><div class="row"><span>${esc(catName(k))}</span><b>${fm(byCat[k])}</b></div>${bar(s.spent ? byCat[k] / s.spent : 0, 'b')}</div>`).join(''));
    const per = tr.budget / s.days;
    h += card('Day by day', Object.keys(byDay).sort().map((d) => `<div class="row item"><span>${C.shortDate(d)}</span><b class="${byDay[d] > per + 0.004 ? 'y' : ''}">${fm(byDay[d])}</b></div>`).join('') + `<p class="muted small mt8">Your budget works out to ${fm(per)} a day. Days above that are in yellow.</p>`);
    h += card('Purchases', s.list.slice().sort((a, c) => (c.date + c.id).localeCompare(a.date + a.id)).map(expRow).join(''));
    return h;
  }
  function TripView() {
    const t = C.today(), cur = activeTrip(), pick = ui.tripId && S.trips.find((x) => x.id === ui.tripId);
    let h = back() + `<h1 class="title">Trip mode</h1><div class="sub">A daily budget while you travel</div>`;
    const show = pick || cur || tripSorted().find((x) => x.start > t) || null;
    if (show) h += tripReport(show);
    h += `<button class="mb16 btn ${show ? '' : 'primary'}" data-act="tripSheet" data-id="">Plan a trip</button>`;
    if (!S.trips.length) return h + card('How it works', `<p>Set the trip dates and a budget. During the trip, Home shows how much you can spend today, and new purchases are marked as trip spending, so they come out of your ${esc(S.goals.trip.name || 'trip fund')} instead of your weekly money. After the trip you get a recap.</p>`);
    const others = tripSorted().reverse().filter((x) => x !== show);
    if (others.length) h += card('All trips', '<div class="menu">' + others.map((x) => { const s = tripStats(x); return `<button class="mrow" data-act="tripOpen" data-id="${x.id}"><span>${esc(x.name)}<br><span class="muted small">${C.shortDate(x.start)} to ${C.shortDate(x.end)}, ${fm(s.spent)} of ${fm(x.budget)}</span></span><span class="chev">&rsaquo;</span></button>`; }).join('') + '</div>');
    return h;
  }
  function tripSheet(id) {
    const tr = id ? S.trips.find((x) => x.id === id) : null, fund = goalTotal('trip');
    openSheet(`<h2>${tr ? 'Edit trip' : 'Plan a trip'}</h2><form data-form="trip"><input type="hidden" name="id" value="${tr ? tr.id : ''}"><label class="f">Trip name</label><input type="text" name="name" autocomplete="off" maxlength="40" value="${esc(tr ? tr.name : '')}" placeholder="Like Florida" required><div class="pair"><div><label class="f">First day</label><input type="date" name="start" value="${tr ? tr.start : ''}" required></div><div><label class="f">Last day</label><input type="date" name="end" value="${tr ? tr.end : ''}" required></div></div><label class="f">Budget for the whole trip</label><input type="text" inputmode="decimal" name="budget" autocomplete="off" value="${tr ? tr.budget.toFixed(2) : fund > 0 ? fund.toFixed(2) : ''}" placeholder="0.00" required><p class="muted small mt8">Your ${esc(S.goals.trip.name || 'trip fund')} has ${fmPot(fund)}. Trip spending comes out of it, not your weekly money.</p><div class="btns"><button class="btn" type="button" data-act="closeSheet">Cancel</button><button class="btn primary" type="submit">Save</button></div>${tr ? `<button class="mt btn danger" type="button" data-act="tripDel" data-id="${tr.id}">Delete trip</button>` : ''}</form>`);
  }
  forms.trip = (fd) => {
    const name = (fd.get('name') || '').trim(), start = fd.get('start') || '', end = fd.get('end') || '', budget = C.round2(C.num(fd.get('budget')));
    if (!name) { toast('Give the trip a name'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) { toast('Pick both dates'); return; }
    if (end < start) { toast('The last day is before the first day'); return; }
    if (C.daysBetween(start, end) > 365) { toast('A trip can be up to a year long'); return; }
    if (!(budget >= 0)) { toast('Enter a budget'); return; }
    const tr = S.trips.find((x) => x.id === fd.get('id'));
    const clash = S.trips.find((x) => x !== tr && x.start <= end && x.end >= start);
    if (clash) { toast('Those dates overlap ' + clash.name); return; }
    if (tr) Object.assign(tr, { name, start, end, budget }); else { const n = { id: uid(), name, start, end, budget, seen: false }; S.trips.push(n); ui.tripId = n.id; }
    save(); closeSheet(); render(); toast('Trip saved');
  };
  actions.tripSheet = (d) => tripSheet(d.id || null);
  actions.tripOpen = (d) => { ui.tripId = d.id; ui.tab = 'more'; ui.more = 'trip'; render(); window.scrollTo(0, 0); };
  actions.tripSeen = (d) => { const tr = S.trips.find((x) => x.id === d.id); if (tr) { tr.seen = true; save(); render(); } };
  actions.tripDel = (d) => { const tr = S.trips.find((x) => x.id === d.id); if (!tr || !confirm('Delete the ' + tr.name + ' trip? Purchases you logged stay, and stay paid from the trip fund.')) return; S.trips = S.trips.filter((x) => x !== tr); if (ui.tripId === tr.id) ui.tripId = null; save(); closeSheet(); render(); };
  actions.tripAdd = () => addSheet(null, null, null, { trip: true });

  // ---------- a heads up on Home after an update, for everyone ----------
  function newsCard() {
    if (!LOG || !logUnread() || !S.setupDone || S.dismissed['news' + logTop()]) return '';
    const top = LOG.filter((x) => mahi() || (x.items || []).some((i) => i.who !== 'mahi')).sort((a, b) => (b.v || 0) - (a.v || 0))[0];
    if (!top || (top.v || 0) <= (S.logSeen || 0)) return '';
    return card('New in the app', `<p class="med">${esc((!mahi() && top.titleAll) || top.title || 'Update')}</p><p class="muted">Open What's new to see what changed. Help explains how to use each part.</p><div class="btns"><button class="btn primary" data-act="openMore" data-v="log">What's new</button><button class="btn" data-act="newsHide" data-v="${logTop()}">Hide</button></div>`, 'note');
  }
  actions.newsHide = (d) => { S.dismissed['news' + d.v] = true; save(); render(); };

  // ---------- money safety: whole cents, Check my numbers, balance check ----------
  // Every stored dollar amount is kept to exact cents, so totals can never drift by a fraction of a cent.
  // Runs every time the app opens. It only touches an amount that is not already exact, so running it again changes nothing.
  function moneyTidy() {
    let n = 0;
    const fix = (o, k) => { if (!o || o[k] === undefined || o[k] === null || o[k] === '') return; const v = typeof o[k] === 'number' ? o[k] : C.num(o[k]); const r = C.round2(v); if (r !== o[k]) { o[k] = r; n++; } };
    (S.expenses || []).forEach((e) => fix(e, 'amount'));
    (S.paychecks || []).forEach((x) => fix(x, 'amount'));
    (S.ious || []).forEach((i) => { fix(i, 'amount'); (i.payments || []).forEach((p) => fix(p, 'amount')); });
    Object.values(S.goals || {}).forEach((g) => (g.contribs || []).forEach((c) => fix(c, 'amount')));
    (S.accounts || []).forEach((a) => fix(a, 'balance'));
    (S.bills || []).forEach((b) => fix(b, 'amount'));
    (S.yearly || []).forEach((y) => { fix(y, 'amount'); (y.saved || []).forEach((x) => fix(x, 'amount')); });
    (S.wish || []).forEach((w) => fix(w, 'price'));
    (S.trips || []).forEach((t) => fix(t, 'budget'));
    if (n) save();
    return n;
  }
  const POTS = [['paidFromSavings', 'savings'], ['fromTrip', 'the trip fund'], ['fromFund', 'the insurance fund'], ['fromYearly', 'a yearly cost'], ['household', 'household']];
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  // Looks for things that should never happen in your data. Problems (red) are almost surely wrong.
  // Worth a look (yellow) might be fine, so those can be marked as fine and they stop showing.
  function dataCheck() {
    const t = C.today(), out = [], label = (e) => esc(e.note || catName(e.cat)) + ', ' + fm(e.amount) + (DATE_RE.test(e.date || '') ? ' on ' + C.shortDate(e.date) : '');
    const add = (k, sev, text, btn, act, data) => { if (sev === 'y' && S.dismissed['chk' + k]) return; out.push({ k, sev, text, btn, act, data: data || {} }); };
    S.accounts.forEach((a) => {
      if (a.type !== 'card' || !a.plan) return;
      if (a.plan === 'payoff' && !(a.payMonths >= 1 && a.payMonths <= 120)) add('cpm' + a.id, 'r', `${esc(a.name)} is set to pay off over a number of months that does not make sense.`, 'Fix it', 'cardPlan', { id: a.id });
      if (a.apr < 0 || a.apr > 100) add('cpa' + a.id, 'r', `${esc(a.name)} has an interest rate that does not make sense.`, 'Fix it', 'cardPlan', { id: a.id });
      if (a.dueDay && !(a.dueDay >= 1 && a.dueDay <= 31)) add('cpd' + a.id, 'r', `${esc(a.name)} has a due day that is not a real day of the month.`, 'Fix it', 'cardPlan', { id: a.id });
    });
    const ids = new Set(S.expenses.map((e) => e.id));
    S.expenses.forEach((e) => {
      const edit = ['Fix it', 'editExp', { id: e.id }];
      if (typeof e.amount !== 'number' || !isFinite(e.amount) || e.amount === 0) add('amt' + e.id, 'r', `${esc(e.note || catName(e.cat))} has no real amount, so it adds nothing or breaks totals.`, ...edit);
      if (!DATE_RE.test(e.date || '')) add('dt' + e.id, 'r', `${esc(e.note || catName(e.cat))}, ${fm(e.amount || 0)}, has no proper date, so it is missing from weeks and months.`, ...edit);
      else if (e.date > C.addDays(t, 1)) add('fut' + e.id, 'y', `${label(e)} is dated in the future. Is that a typo?`, ...edit);
      const pots = POTS.filter((p) => e[p[0]]);
      if (pots.length > 1) add('pot' + e.id, 'r', `${label(e)} is marked as paid from ${pots.map((p) => p[1]).join(' and ')}, so it is taken out more than once.`, ...edit);
      if (e.cat !== '__hh' && !S.cats.some((c) => c.id === e.cat)) add('cat' + e.id, 'y', `${label(e)} has a type that no longer exists, so it shows as Other.`, ...edit);
    });
    // possible duplicates: same day, amount, type, and name
    const seen = {};
    S.expenses.filter((e) => e.amount > 0 && DATE_RE.test(e.date || '')).forEach((e) => { const k = e.date + '|' + C.cents(e.amount) + '|' + e.cat + '|' + String(e.note || '').trim().toLowerCase(); (seen[k] = seen[k] || []).push(e); });
    Object.values(seen).filter((l) => l.length > 1).forEach((l) => add('dup' + l.map((e) => e.id).sort().join(''), 'y', `${l.length} purchases look the same: ${label(l[0])}. If you only bought it once, delete the extra.`, 'Show them', 'chkFind', { q: l[0].note || catName(l[0].cat), c: l[0].cat, f: l[0].date, t: l[0].date }));
    // a bill checked off more than once in a month
    const bp = {};
    S.expenses.filter((e) => e.billId && e.amount > 0 && DATE_RE.test(e.date || '')).forEach((e) => { const k = e.billId + '|' + billMk(e); (bp[k] = bp[k] || []).push(e); });
    Object.keys(bp).filter((k) => bp[k].length > 1).forEach((k) => { const b = S.bills.find((x) => x.id === k.split('|')[0]), nm = b ? b.name : bp[k][0].note || 'A bill'; add('bill' + k, 'y', `${esc(nm)} was paid ${bp[k].length} times in ${C.monthName(k.split('|')[1])}. If you only paid once, delete the extra.`, 'Show them', 'chkFind', { q: '', c: bp[k][0].cat, f: k.split('|')[1] + '-01', t: k.split('|')[1] + '-' + pad(dim(k.split('|')[1])) }); });
    // a bill paid from an account that was deleted
    S.bills.forEach((b) => { if (b.account && !acctOk(b.account)) add('bacc' + b.id, 'y', `${esc(b.name)} is set to be paid from an account that was deleted, so it uses ${b.auto ? 'checking' : 'your last account'} instead.`, 'Fix it', 'editBill', { id: b.id }); });
    // paychecks logged twice
    const pc = {};
    (S.paychecks || []).forEach((x) => { const k = x.date + '|' + C.cents(x.amount); (pc[k] = pc[k] || []).push(x); });
    Object.keys(pc).filter((k) => pc[k].length > 1).forEach((k) => add('pay' + k, 'y', `A ${fm(pc[k][0].amount)} paycheck is logged ${pc[k].length} times on ${C.shortDate(pc[k][0].date)}. That counts the money twice.`, 'Show them', 'chkMonth', { mk: C.monthKey(pc[k][0].date) }));
    // IOUs
    S.ious.forEach((i) => {
      if (!(i.amount >= 0) || !isFinite(i.amount)) add('iam' + i.id, 'r', `The IOU with ${esc(i.person)} has no real amount.`, 'Open IOUs', 'tab', { t: 'ious' });
      else if (remaining(i) < -0.004) add('iov' + i.id, 'r', `${esc(i.person)} paid back ${fm(-remaining(i))} more than the IOU was for (${fm(i.amount)}). Maybe a payment was logged twice, or the purchase was refunded after they paid and you owe them the difference.`, 'Open IOUs', 'tab', { t: 'ious' });
      if (i.expenseId && !i.settled && !ids.has(i.expenseId)) add('iex' + i.id, 'y', `The IOU with ${esc(i.person)} for ${esc(i.reason || 'a purchase')} is still open, but its purchase was deleted.`, 'Open IOUs', 'tab', { t: 'ious' });
    });
    // goals and funds below zero
    ['trip', 'gen', 'mom', 'ins'].forEach((k) => { const g = S.goals[k]; if (!g) return; const v = C.round2(goalTotal(k) + (k === 'gen' ? pulledTot() + coverTot() : 0)); /* pulling for a short month is normal, not a mistake */ if (v < -0.5) add('goal' + k + C.monthKey(t), 'y', `${esc(g.name)} is ${fm(v)} below zero. More was taken out of it than you put in. Add money to it, or change purchases that should not come from it to Paid from My budget.`, 'Open Goals', 'tab', { t: 'goals' }); });
    (S.yearly || []).forEach((y) => { const b = yrBal(y); if (b < -0.004) add('yr' + y.id, 'y', `${esc(y.name)} has ${fm(b)} below zero set aside.`, 'Yearly costs', 'openMore', { v: 'yearly' }); });
    // account balances that are not numbers
    S.accounts.forEach((a) => { if (typeof a.balance !== 'number' || !isFinite(a.balance)) add('acct' + a.id, 'r', `${esc(a.name)} has a balance that is not a number.`, 'Fix it', 'openMore', { v: 'cards' }); });
    out.sort((a, b) => (a.sev === b.sev ? 0 : a.sev === 'r' ? -1 : 1));
    return out;
  }
  function CheckView() {
    const list = dataCheck(), r = list.filter((x) => x.sev === 'r').length, y = list.length - r;
    let h = back() + `<h1 class="title">Check my numbers</h1><div class="sub">Looks for mistakes in your data</div>`;
    if (!list.length) h += card('All good', `<p class="med g">Everything checks out.</p><p class="muted">Checked ${S.expenses.length} purchase${S.expenses.length === 1 ? '' : 's'}, ${(S.paychecks || []).length} paycheck${(S.paychecks || []).length === 1 ? '' : 's'}, ${S.ious.length} IOU${S.ious.length === 1 ? '' : 's'}, your goals, funds, and balances. Nothing is taken out twice, nothing is below zero, and no amounts are broken.</p>`);
    else h += card('Found', `<p class="med ${r ? 'r' : 'y'}">${r ? r + ' problem' + (r === 1 ? '' : 's') : ''}${r && y ? ', ' : ''}${y ? y + ' worth a look' : ''}</p><p class="muted small">Red ones are almost surely wrong. Yellow ones might be fine. If one is fine, tap It is fine and it stops showing.</p>`) +
      card('', list.map((x) => `<div class="item"><p class="${x.sev}">${x.text}</p><div class="btns"><button class="btn small primary" data-act="${x.act}" ${Object.entries(x.data).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ')}>${x.btn}</button>${x.sev === 'y' ? `<button class="btn small" data-act="chkOk" data-k="${esc(x.k)}">It is fine</button>` : ''}</div></div>`).join(''));
    h += card('What it cannot catch', '<p class="muted">It only finds things that are impossible or look off. It cannot tell if a number you typed is wrong, or if you forgot to log something. For that, compare with your bank each month.</p>' + (extraOn('cards') ? '<button class="mt8 btn" data-act="openMore" data-v="reconcile">Balance check</button>' : ''));
    return h;
  }
  actions.chkOk = (d) => { S.dismissed['chk' + d.k] = true; save(); render(); };
  actions.chkFind = (d) => { ['hmin', 'hmax', 'hsort'].forEach((k) => { ui[k] = ''; }); ui.hq = d.q || ''; ui.hcat = d.c || ''; ui.hrng = d.f ? 'custom' : 'all'; ui.hfrom = d.f || ''; ui.hto = d.t || ''; ui.hist = 40; ui.tab = 'budget'; ui.bview = 'hist'; ui.more = null; render(); window.scrollTo(0, 0); };
  actions.chkMonth = (d) => { ui.tab = 'budget'; ui.bview = 'month'; ui.mk = d.mk; ui.more = null; render(); window.scrollTo(0, 0); };
  function checkTodo(add) {
    const l = dataCheck(); if (!l.length) return;
    const r = l.filter((x) => x.sev === 'r').length;
    let h = 0; l.forEach((x) => { for (const ch of x.k) h = (h * 31 + ch.charCodeAt(0)) | 0; });
    add('chk' + h, `Check my numbers found ${r ? r + ' problem' + (r === 1 ? '' : 's') : l.length + ' thing' + (l.length === 1 ? '' : 's') + ' worth a look'} in your data.`, 'openMore', 'Look', { v: 'check' }, r ? 'r' : 'y');
  }

  // Guided balance check: type what your bank and cards say, and see if the app agrees.
  function ReconcileView() {
    const t = C.today(), mk = C.monthKey(t);
    let h = back() + `<h1 class="title">Balance check</h1><div class="sub">Make sure the app matches your bank</div>`;
    if (!S.accounts.length) return h + card('', '<p class="muted">Add your cards and accounts first in Cards and balances.</p><button class="mt8 btn" data-act="openMore" data-v="cards">Cards and balances</button>');
    h += card('How it works', `<p class="muted">Open your bank app. For each account, type the balance it shows right now. For a credit card, type what you owe. The app shows if it agrees.${S.autoBal ? '' : ' Automatic balances are off, so the app only knows the numbers you typed in Cards and balances.'}</p>${S.balCheck === mk ? '<p class="small g mt8">You already did this month\'s check.</p>' : ''}`);
    h += S.accounts.map((a) => {
      const recent = S.expenses.filter((e) => e.account === a.id && DATE_RE.test(e.date || '') && e.date >= C.addDays(t, -14) && e.date <= t).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 8);
      return card(esc(a.name) + (a.last4 ? ' ' + esc(a.last4) : ''), `<div class="row item"><span>The app says</span><b>${a.balance < 0 ? '-' : ''}${fm(a.balance || 0)}${a.type === 'card' ? ' owed' : ''}</b></div><label class="f">${a.type === 'card' ? 'Your card app says you owe' : 'Your bank app says'}</label><input type="text" inputmode="decimal" data-rc="${a.id}" autocomplete="off" placeholder="0.00" value="${esc(ui.rc && ui.rc[a.id] != null ? ui.rc[a.id] : '')}"><div id="rcd_${a.id}">${rcDiff(a)}</div>` +
        (recent.length ? `<details class="more mt8"><summary>Last 2 weeks on this account <span class="muted small">to find a difference</span></summary>${recent.map(expRow).join('')}</details>` : ''));
    }).join('');
    h += `<div class="btns"><button class="btn primary" data-act="rcSave">Save and use the bank's numbers</button></div><p class="muted small mt8">Only accounts you typed a number for are changed. If a difference is a purchase you forgot, log it first, then check again. The app keeps a short history of each check.</p>`;
    const log = (S.balLog || []).slice(-6).reverse();
    if (log.length) h += card('Past checks', log.map((x) => `<div class="row item"><span>${C.shortDate(x.date)}, ${esc(x.name)}</span><b class="${Math.abs(x.diff) < 0.005 ? 'g' : 'y'}">${Math.abs(x.diff) < 0.005 ? 'Matched' : 'Off by ' + fm(x.diff)}</b></div>`).join(''));
    return h;
  }
  function rcDiff(a) {
    const raw = ui.rc && ui.rc[a.id]; if (raw == null || String(raw).trim() === '') return '';
    const v = C.round2(C.num(raw)), d = C.round2(v - (a.balance || 0));
    if (Math.abs(d) < 0.005) return '<p class="g mt8">Matches. Nice.</p>';
    const more = a.type === 'card' ? (d > 0 ? 'The card owes more than the app knows. Maybe a purchase is not logged.' : 'The card owes less than the app knows. Maybe a payment or refund is not logged.') : (d > 0 ? 'The bank has more than the app knows. Maybe a paycheck, refund, or transfer is not logged.' : 'The bank has less than the app knows. Maybe a purchase is not logged.');
    return `<p class="y mt8">Off by ${fm(d)}. ${more}</p>`;
  }
  actions.rcSave = () => {
    const t = C.today(); let n = 0;
    S.balLog = S.balLog || [];
    S.accounts.forEach((a) => {
      const raw = ui.rc && ui.rc[a.id]; if (raw == null || String(raw).trim() === '') return;
      const v = C.round2(C.num(raw)); S.balLog.push({ date: t, id: a.id, name: a.name, app: C.round2(a.balance || 0), bank: v, diff: C.round2(v - (a.balance || 0)) });
      a.balance = v; n++;
    });
    if (!n) { toast('Type at least one balance first'); return; }
    S.balLog = S.balLog.slice(-60); S.balCheck = C.monthKey(t); ui.rc = {};
    save(); render(); toast(n + ' balance' + (n === 1 ? '' : 's') + ' saved');
  };

  // ---------- boot ----------
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  showLock();
})();

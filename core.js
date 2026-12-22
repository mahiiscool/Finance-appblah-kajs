(function (root) {
  'use strict';
  const Core = { VERSION: 'money-v73' };
  const pad = (n) => String(n).padStart(2, '0');
  Core.ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  Core.parse = (s) => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  Core.today = () => Core.ymd(new Date());
  Core.addDays = (s, n) => { const d = Core.parse(s); d.setDate(d.getDate() + n); return Core.ymd(d); };
  Core.weekStart = (s) => { const d = Core.parse(s); d.setDate(d.getDate() - d.getDay()); return Core.ymd(d); };
  Core.monthKey = (s) => s.slice(0, 7);
  Core.addMonths = (s, n) => {
    const d = Core.parse(s); const day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return Core.ymd(d);
  };
  Core.shiftMonthKey = (mk, n) => Core.monthKey(Core.addMonths(mk + '-01', n));
  Core.daysBetween = (a, b) => Math.round((Core.parse(b) - Core.parse(a)) / 86400000);
  const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  // Always shows the absolute value. Callers use words like "over" for negatives.
  Core.money = (n) => fmt.format(Math.abs(Math.round((n + Number.EPSILON) * 100) / 100));
  Core.cents = (n) => Math.round(n * 100);
  Core.round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  Core.monthName = (mk) => {
    const p = mk.split('-').map(Number);
    return new Date(p[0], p[1] - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };
  Core.longDate = (s) => Core.parse(s).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  Core.shortDate = (s) => Core.parse(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  Core.status = (pct) => (pct > 1 ? 'r' : pct >= 0.8 ? 'y' : 'g');

  Core.num = (v) => {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    // A comma followed by 1 or 2 digits at the end is a decimal point, like 12,50. Any other comma just groups thousands.
    const s = String(v == null ? '' : v).replace(/[$\s]/g, '').replace(/^(-?\d+),(\d{1,2})$/, '$1.$2').replace(/,/g, '');
    const n = parseFloat(s);
    return isFinite(n) ? n : 0;
  };

  // CSV parsing with quotes, CRLF, and delimiter detection
  Core.parseCSV = (text) => {
    text = String(text).replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/)[0] || '';
    const counts = { ',': 0, ';': 0, '\t': 0 };
    let q = false;
    for (const ch of first) { if (ch === '"') q = !q; else if (!q && counts[ch] !== undefined) counts[ch]++; }
    const delim = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const rows = []; let row = [], cur = '', inQ = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
        else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); cur = '';
        if (row.some((c) => c.trim() !== '')) rows.push(row);
        row = [];
      } else cur += ch;
    }
    row.push(cur);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
    return rows;
  };

  Core.parseAmount = (str) => {
    let s = String(str == null ? '' : str).trim();
    if (!s) return NaN;
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (/^[$\s]*[-\u2212]/.test(s) || /[-\u2212]$/.test(s)) neg = true;
    s = s.replace(/[^0-9.]/g, '');
    const n = parseFloat(s);
    if (!isFinite(n)) return NaN;
    return neg ? -n : n;
  };

  // A date with no year is the most recent one: this year, or last year if this year's would still be ahead.
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  Core.noYear = (mo, d) => {
    let y = new Date().getFullYear();
    if (y + '-' + pad(mo) + '-' + pad(d) > Core.addDays(Core.today(), 1)) y--;
    return y + '-' + pad(mo) + '-' + pad(d);
  };
  // True for a day that is really on the calendar.
  const realDay = (y, mo, d) => mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(y, mo, 0).getDate();
  // A date that cannot be read, or that does not exist, gives the fallback (today when there is none).
  Core.parseDate = (str, fallback) => {
    const s = String(str || '').trim(), none = fallback === undefined ? Core.today() : fallback;
    const real = (x) => (realDay(+x.slice(0, 4), +x.slice(5, 7), +x.slice(8)) ? x : none);
    const make = (y, mo, d) => (realDay(y, mo, d) ? y + '-' + pad(mo) + '-' + pad(d) : none);
    let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (m) return make(+m[1], +m[2], +m[3]);
    m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return +m[1] > 12 ? make(y, +m[2], +m[1]) : make(y, +m[1], +m[2]); }
    m = s.match(/^(\d{1,2})[\/-](\d{1,2})(?:\s|$)/);
    if (m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31) return Core.noYear(+m[1], +m[2]);
    m = s.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?\b/i);
    if (m && MONTHS.includes(m[1].toLowerCase()) && +m[2] >= 1 && +m[2] <= 31) {
      const mo = MONTHS.indexOf(m[1].toLowerCase()) + 1;
      return m[3] ? make(+m[3], mo, +m[2]) : real(Core.noYear(mo, +m[2]));
    }
    const d = new Date(s);
    if (!isNaN(d.getTime())) return /\d{4}/.test(s) ? Core.ymd(d) : Core.noYear(d.getMonth() + 1, d.getDate());
    return none;
  };

  // Works out how a bank's file is laid out: which row has the column names (some banks put a summary first, some have no names
  // at all), which columns to use, and how spending is shown. Every bank does it differently.
  Core.csvShape = (rows) => {
    const cell = (x) => String(x == null ? '' : x).trim(), money = /amount|debit|withdraw|charge|value/i;
    let at = rows.slice(0, 15).findIndex((r) => r.some((x) => /date/i.test(x)) && r.some((x) => money.test(x)));
    const isDate = (x) => /^\d{1,4}[\/-]\d{1,2}[\/-]\d{1,4}/.test(cell(x)), isAmt = (x) => /^[-+($\u2212]*[\d,]*\d(\.\d+)?\)?$/.test(cell(x).replace(/\s/g, ''));
    let header, body, g;
    const first = rows[0] || [];
    if (at < 0 && first.some(isDate) && first.some(isAmt)) {
      // No column names. The amount is the first number, and the name is the longest text.
      header = first.map((x, i) => 'Column ' + (i + 1) + (cell(x) ? ', like ' + cell(x).slice(0, 24) : '')); body = rows;
      const words = first.map((x) => (isDate(x) || isAmt(x) ? 0 : cell(x).length));
      g = { date: first.findIndex(isDate), amount: first.findIndex((x) => !isDate(x) && isAmt(x)), desc: Math.max(0, words.indexOf(Math.max(...words))), credit: -1, type: -1 };
    } else {
      at = Math.max(0, at); header = (rows[at] || []).map(cell); body = rows.slice(at + 1);
      const find = (...res) => { for (const re of res) { const i = header.findIndex((x) => re.test(x)); if (i >= 0) return i; } return -1; };
      g = { date: Math.max(0, find(/trans.*date/i, /date/i)), desc: Math.max(0, find(/desc|merchant|payee/i, /name|memo|details/i)), amount: Math.max(0, find(/amount|value/i, /debit|withdraw/i, /charge/i)), credit: -1, type: -1 };
      if (/debit|withdraw/i.test(header[g.amount] || '')) g.credit = header.findIndex((x, i) => i !== g.amount && /credit|deposit/i.test(x) && !/date|limit/i.test(x));
      const ty = header.findIndex((x) => /type|debit.?credit|credit.?debit/i.test(x));
      if (ty >= 0 && ty !== g.amount && body.some((r) => /^(debit|dr)$/i.test(cell(r[ty]))) && body.some((r) => /^(credit|cr)$/i.test(cell(r[ty])))) g.type = ty;
    }
    const amts = body.map((r) => Core.parseAmount(r[g.amount])).filter((n) => n), out = amts.filter((n) => n < 0).length;
    // A file has far more purchases than payments, so the side with more rows is the spending.
    g.sign = g.type >= 0 && !out ? 'type' : out * 2 >= amts.length && out ? 'neg' : 'pos';
    if (g.credit >= 0) g.sign = out ? 'neg' : 'pos';
    return { header, body, guess: g };
  };
  // Paying off a card or moving money between your own accounts is not spending. What you bought on the card already is.
  Core.isTransfer = (s) => /\b(credit c(ar|r)d|card|capital one|chase|amex|american express|discover|citi|apple ?card|barclay\w*|synchrony|bank ?card)\b.*\b(payment|pymt|pmt|autopay|auto ?pay|epay|e-payment)\b|\b(payment|pymt|pmt)\b.*\b(credit c(ar|r)d|thank you)\b|\b(transfer|xfer)\b.*\b(to|from|savings|checking|share)\b/i.test(String(s || ''));

  Core.cleanMerchant = (s) =>
    String(s || '').replace(/\s+/g, ' ').replace(/^\s*(?:recurring )?(?:debit card purchase|card purchase|pos (?:debit|purchase)|purchase authorized on \d+\/\d+|withdrawal from|deposit from)\s*[-:]?\s*/i, '').replace(/\b(pos|purchase|debit|card|ach|web id|#)\b.*$/i, '').trim().slice(0, 60);

  Core.categorize = (desc, rules) => {
    const d = String(desc || '').toLowerCase();
    for (const r of rules) { if (r.match && d.includes(r.match.toLowerCase())) return r.cat; }
    return 'other';
  };

  Core.dupKey = (date, amount) => date + '|' + Core.cents(amount);

  // Parse OCR text from a spending screen into rows
  Core.parseOcr = (text, rules, defaultDate) => {
    const rows = [], now = defaultDate || Core.today(); let date = now, names = [];
    const months = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
    const dateRe = new RegExp('\\b(?:' + months + ')[a-z]*\\.?\\s+\\d{1,2}\\b(?:,?\\s*\\d{4}\\b)?|\\b\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?\\b|^(?:today|yesterday)\\b', 'i');
    const moneyRe = /([-+\u2212\u2013])?\$?\s?([-\u2212\u2013])?(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})\b/g;
    // Totals at the top or bottom of the screen are not purchases.
    const total = /\b(balance|available|credit limit|amount due|payment due|minimum (due|payment)|total|spent this|rewards)\b/i;
    for (const raw of String(text).split(/\r?\n/)) {
      let line = raw.trim(), day = date; if (!line) continue;
      const dm = line.match(dateRe);
      if (dm) {
        const w = dm[0].toLowerCase(), sl = w.match(/^(\d{1,2})\/(\d{1,2})$/);
        day = w === 'today' ? now : w === 'yesterday' ? Core.addDays(now, -1) : sl ? (+sl[1] >= 1 && +sl[1] <= 12 && +sl[2] >= 1 && +sl[2] <= 31 ? Core.noYear(+sl[1], +sl[2]) : date) : Core.parseDate(dm[0], date);
        line = (line.slice(0, dm.index) + ' ' + line.slice(dm.index + dm[0].length)).trim();
      }
      const matches = [...line.matchAll(moneyRe)];
      if (!matches.length) {
        // A date by itself is a heading for what comes after it. Anything else may be the name for an amount on the next line.
        if (dm) { date = day; names = []; } else names.push(line);
        continue;
      }
      // A second amount on the line is the balance after it.
      const m = matches[0], sign = (m[1] || m[2] || '').trim();
      const amount = parseFloat(m[3].replace(/,/g, '') + '.' + m[4]);
      let desc = line.slice(0, m.index).replace(/[|_$]+/g, ' ').replace(/\s+/g, ' ').trim();
      const above = names; names = [];
      if (total.test(desc || above[above.length - 1] || '') || !amount) continue;
      if (!/[a-z]{2}/i.test(desc)) desc = above[0] || desc || 'Imported purchase';
      rows.push({ date: day, desc, amount, sign: sign === '+' ? '+' : sign ? '-' : '', cat: Core.categorize([desc].concat(above).join(' '), rules) });
    }
    // Card screens show purchases plain and refunds with a minus. Checking screens show purchases with a minus and money in plain or with a plus.
    const minus = rows.filter((r) => r.sign === '-').length, neg = minus > 0 && (minus * 2 > rows.length || rows.some((r) => r.sign === '+'));
    return rows.map(({ sign, ...r }) => Object.assign(r, { refund: sign === '+' || (neg ? sign !== '-' : sign === '-') }));
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(typeof window !== 'undefined' ? window : globalThis);

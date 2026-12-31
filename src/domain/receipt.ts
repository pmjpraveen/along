import { parseMinor } from "./money";

// Reads what on-device text recognition returned for a bill (one string per line) into the three things the expense form needs.
// Pure and forgiving: anything it is not sure of stays undefined, and the person confirms the rest on the form.
export type BillItem = { name: string; amountMinor: number };
export type BillGuess = { amountMinor?: number; title?: string; date?: string; items?: BillItem[] };

const NUM = /(?:^|[^\d.,])(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,3})?|\d+(?:\.\d{1,3})?)(?![\d,]*\d)/g;
const STRONG = /(grand\s*total|total\s*(amount|payable|due|paid)|amount\s*(paid|payable|due)|net\s*(payable|amount)|you\s*paid|bill\s*amount|to\s*pay)/i;
const WEAK = /\btotal\b|\bpaid\b|\bamount\b/i;
const NOT_TOTAL = /sub\s*-?\s*total|\btax\b|gst|cgst|sgst|vat|discount|change|cash\s*tendered|round/i;

function numbersIn(line: string, exponent: number): number[] {
  const out: number[] = [];
  for (const m of line.matchAll(NUM)) {
    const v = parseMinor(m[1], exponent);
    if (v) out.push(v);
  }
  return out;
}

// The bill total: the figure beside "Grand total", "Amount paid" and the like (same line, or the line after), else beside a plain "Total",
// else the largest amount that carries a decimal part or currency sign.
function findAmount(lines: string[], exponent: number): number | undefined {
  for (const rule of [STRONG, WEAK]) {
    const found: number[] = [];
    lines.forEach((line, i) => {
      if (!rule.test(line) || NOT_TOTAL.test(line)) return;
      const here = numbersIn(line, exponent);
      const next = here.length ? here : numbersIn(lines[i + 1] ?? "", exponent);
      if (next.length) found.push(Math.max(...next));
    });
    if (found.length) return Math.max(...found);
  }
  const marked = lines.filter((l) => /[₹$€£]|\b(rs|inr|usd|eur)\b|\d\.\d{1,3}\b/i.test(l) && !NOT_TOTAL.test(l)).flatMap((l) => numbersIn(l, exponent));
  return marked.length ? Math.max(...marked) : undefined;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (y: number, m: number, d: number): string | undefined => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : undefined;
};
const year = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));

// Day first (30/12/2026, 30-12-26), year first (2026-12-30), or with a month name (30 Dec 2026, Dec 30, 2026).
function findDate(lines: string[]): string | undefined {
  for (const line of lines) {
    let m = line.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    if (m) { const d = iso(Number(m[1]), Number(m[2]), Number(m[3])); if (d) return d; }
    m = line.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/);
    if (m) { const d = iso(year(m[3]), Number(m[2]), Number(m[1])); if (d) return d; }
    m = line.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3})[a-z]*\.?,?[\s-]+(\d{4}|\d{2})\b/i);
    if (m && MONTHS.includes(m[2].toLowerCase())) { const d = iso(year(m[3]), MONTHS.indexOf(m[2].toLowerCase()) + 1, Number(m[1])); if (d) return d; }
    m = line.match(/\b([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i);
    if (m && MONTHS.includes(m[1].toLowerCase())) { const d = iso(Number(m[3]), MONTHS.indexOf(m[1].toLowerCase()) + 1, Number(m[2])); if (d) return d; }
  }
  return undefined;
}

// The merchant is usually the first readable line near the top; skip paperwork words, addresses and number-heavy lines.
const PAPER = /invoice|receipt|bill\b|tax|gstin|gst|welcome|thank|order|cashier|table|date|time|phone|tel|www|http|@|address|customer/i;
function findTitle(lines: string[]): string | undefined {
  for (const raw of lines.slice(0, 8)) {
    const line = raw.replace(/\s+/g, " ").trim();
    const letters = (line.match(/\p{L}/gu) ?? []).length;
    if (letters < 3 || letters < line.length / 2 || PAPER.test(line)) continue;
    return line.length > 40 ? line.slice(0, 40).trim() : line;
  }
  return undefined;
}

// The items: a name with its price on the same line ("Fish thali 620.00", "Tea 2 x 20.00 40.00" takes the last figure), or a name line followed by a line
// holding only the price (how text recognition often splits a column). They end at the first subtotal / total / tax line.
const STOP = /sub\s*-?\s*total|total|grand|amount|\btax\b|gst|vat|discount|round|payable|balance|change|tendered|service\s*charge/i;
const PRICE = String.raw`(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,3})?|\d+\.\d{1,3}|\d+)`;
const SIGN = String.raw`(?:₹|rs\.?|inr|\$|€|£)?`;
const TAIL = new RegExp(String.raw`^(.*?\p{L}.*?)[\s:.-]*` + SIGN + String.raw`\s*` + PRICE + String.raw`\s*$`, "iu");
const ONLY = new RegExp(String.raw`^` + SIGN + String.raw`\s*` + PRICE + String.raw`$`, "i");
const cleanName = (n: string) => n.replace(/^\d+\s*[x×]?\s+/i, "").replace(/(\s+[x×]?\s*[\d.,]+)+$/i, "").replace(/\s+/g, " ").trim().slice(0, 80);

const isName = (l: string) => !STOP.test(l) && !PAPER.test(l) && !TAIL.test(l) && /\p{L}{2}/u.test(l) && !/\d{3,}/.test(l);

function findItems(lines: string[], exponent: number): BillItem[] {
  const items: BillItem[] = [];
  const add = (name: string, price: string) => {
    const amountMinor = parseMinor(price, exponent);
    const n = cleanName(name);
    if (amountMinor && n && (n.match(/\p{L}/gu) ?? []).length >= 2) items.push({ name: n, amountMinor });
  };
  for (let i = 0; i < lines.length && items.length < 100; i++) {
    const line = lines[i];
    if (STOP.test(line)) { if (items.length) break; continue; }
    if (PAPER.test(line)) continue;
    const tail = line.match(TAIL);
    if (tail) { if (exponent === 0 || /\./.test(tail[2]) || /[₹$€£]|\brs\b|\binr\b/i.test(line)) add(tail[1], tail[2]); continue; }
    if (!isName(line)) continue;
    // Text recognition may give a column of names and then a column of prices: the names nearest the prices are theirs, in order.
    let end = i;
    while (end + 1 < lines.length && isName(lines[end + 1])) end++;
    const prices: string[] = [];
    for (let j = end + 1, m; (m = lines[j]?.match(ONLY)); j++) prices.push(m[1]);
    const n = Math.min(end - i + 1, prices.length);
    for (let k = 0; k < n; k++) add(lines[end - n + 1 + k], prices[k]);
    i = end + prices.length;
  }
  return items;
}

export function parseBill(lines: string[], exponent: number): BillGuess {
  const clean = lines.map((l) => l.trim()).filter(Boolean);
  const amountMinor = findAmount(clean, exponent);
  const title = findTitle(clean);
  const date = findDate(clean);
  const items = findItems(clean, exponent);
  return { ...(amountMinor && { amountMinor }), ...(title && { title }), ...(date && { date }), ...(items.length && { items }) };
}

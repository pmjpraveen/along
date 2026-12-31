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
      // A label with nothing beside it: the figures that follow it, all of them when they come as a column (subtotal, taxes, total).
      let next = here;
      if (!next.length) {
        next = numbersIn(lines[i + 1] ?? "", exponent);
        for (let j = i + 2; ONLY.test(lines[j - 1] ?? "") && ONLY.test(lines[j] ?? ""); j++) next = next.concat(numbersIn(lines[j], exponent));
      }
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
const ADDRESS = /\b\d{6}\b|\b(road|near|opp|bypass|street|nagar)\b/i;
function asTitle(raw: string): string | undefined {
  const line = raw.replace(/\s+/g, " ").trim();
  const letters = (line.match(/\p{L}/gu) ?? []).length;
  if (letters < 3 || letters < line.length / 2 || PAPER.test(line) || ADDRESS.test(line)) return undefined;
  return line.length > 40 ? line.slice(0, 40).trim() : line;
}
// The line printed just above the address is the name; a logo higher up often reads as nonsense. With no address, the first readable line.
function findTitle(lines: string[]): string | undefined {
  const at = lines.slice(0, 12).findIndex((l) => ADDRESS.test(l));
  return (at > 0 ? asTitle(lines[at - 1]) : undefined) ?? lines.slice(0, 8).map(asTitle).find(Boolean);
}

// The items: a name with its price on the same line ("Fish thali 620.00", "Tea 2 x 20.00 40.00" takes the last figure), or a name line followed by a line
// holding only the price (how text recognition often splits a column). They end at the first subtotal / total / tax line.
const STOP = /sub\s*-?\s*total|total|grand|amount|\btax\b|gst|vat|discount|round|payable|balance|change|tendered|service\s*charge/i;
const PRICE = String.raw`(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,3})?|\d+\.\d{1,3}|\d+)`;
const SIGN = String.raw`(?:₹|rs\.?|inr|\$|€|£)?`;
const TAIL = new RegExp(String.raw`^(.*?\p{L}.*?)[\s:.-]*` + SIGN + String.raw`\s*` + PRICE + String.raw`\s*$`, "iu");
const ONLY = new RegExp(String.raw`^` + SIGN + String.raw`\s*` + PRICE + String.raw`$`, "i");
const cleanName = (n: string) => n.replace(/^\d+\s*[x×]?\s+/i, "").replace(/(\s+[x×]?\s*[\d.,]+)+$/i, "").replace(/\s+/g, " ").trim().slice(0, 80);

const HEADING = /^(qty|rate|price|item|sl\.?\s*no)\b/i;
const isName = (l: string) => !HEADING.test(l) && !STOP.test(l) && !PAPER.test(l) && !TAIL.test(l) && /\p{L}{2}/u.test(l) && !/\d{3,}/.test(l);

function findItems(lines: string[], exponent: number): BillItem[] {
  const items: BillItem[] = [];
  const add = (name: string, price: string) => {
    const amountMinor = parseMinor(price, exponent);
    const n = cleanName(name);
    if (amountMinor && n && (n.match(/\p{L}/gu) ?? []).length >= 2) items.push({ name: n, amountMinor });
  };
  let wraps = -1;   // the line right after an item with its own price: a lone name there is the rest of that item's name
  for (let i = 0; i < lines.length && items.length < 100; i++) {
    const line = lines[i];
    if (STOP.test(line)) { if (items.length) break; continue; }
    if (PAPER.test(line)) continue;
    const tail = line.match(TAIL);
    if (tail) { if (exponent === 0 || /\./.test(tail[2]) || /[₹$€£]|\brs\b|\binr\b/i.test(line)) { const had = items.length; add(tail[1], tail[2]); if (items.length > had) wraps = i + 1; } continue; }
    if (!isName(line)) continue;
    // Text recognition may give a column of names and then a column of prices: the names nearest the prices are theirs, in order.
    let end = i;
    while (end + 1 < lines.length && isName(lines[end + 1])) end++;
    const prices: string[] = [];
    for (let j = end + 1, m; (m = lines[j]?.match(ONLY)) && (exponent === 0 || m[1].includes(".")); j++) prices.push(m[1]);
    if (!prices.length && i === wraps) { const last = items[items.length - 1]; last.name = `${last.name} ${lines.slice(i, end + 1).join(" ")}`.slice(0, 80); }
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

// One piece of text and where it sits, as fractions of the photo: x its left edge, y its middle from the top, h its height, slope how much it falls per unit across.
export type BillPiece = { text: string; x: number; y: number; h: number; slope: number };

// Puts the pieces back into the printed rows, levelling a tilted photo first, so a name, its rate and its amount land on one line.
export function billRows(pieces: BillPiece[]): string[] {
  const slopes = pieces.map((p) => p.slope).sort((a, b) => a - b);
  const slope = slopes[slopes.length >> 1] ?? 0;
  const level = pieces.map((p) => ({ ...p, at: p.y - slope * p.x })).sort((a, b) => a.at - b.at);
  const rows: (typeof level)[] = [];
  for (const p of level) {
    const row = rows[rows.length - 1];
    const middle = row ? row.reduce((sum, q) => sum + q.at, 0) / row.length : 0;
    if (row && p.at - middle < Math.min(p.h, ...row.map((q) => q.h)) * 0.6) row.push(p);
    else rows.push([p]);
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x).map((p) => p.text).join(" "));
}

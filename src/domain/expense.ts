// What a row in the expense list says about me, in plain words. Order matters: if I paid, that is the story; else if I owe a share,
// I owe the payer; else I only see it because I organise the trip, so it says who added it.
export function expenseLine(x: { meId: string | null; paidById: string; addedById: string; paidBy: string; addedBy: string; myShareMinor: number }): string {
  if (x.meId && x.paidById === x.meId) return "Paid by You";
  if (x.myShareMinor > 0) return `Owed to ${x.paidBy}`;
  return `Added by ${x.meId && x.addedById === x.meId ? "You" : x.addedBy}`;
}

// Each person's share of the total in basis points (10000 = 100%), rounded, for showing the split ratio.
export const shareBp = (owedMinor: number, totalMinor: number): number => (totalMinor > 0 ? Math.round((owedMinor * 10000) / totalMinor) : 0);

export const METHOD_LABEL = { equal: "Split equally", custom: "Custom amounts", percentage: "By percentage", shares: "By shares" } as const;

// What the trip has cost per category, biggest first (ties by category name). Only the `limit` biggest are kept; the rest are added into "other".
// Every total is in minor units, and the parts always add up to the whole.
export function categoryTotals(expenses: { category?: string; amount_minor: number }[], limit = 4): { category: string; totalMinor: number }[] {
  const sums = new Map<string, number>();
  for (const e of expenses) sums.set(e.category || "other", (sums.get(e.category || "other") ?? 0) + e.amount_minor);
  const sorted = [...sums].map(([category, totalMinor]) => ({ category, totalMinor })).sort((a, b) => b.totalMinor - a.totalMinor || a.category.localeCompare(b.category));
  if (sorted.length <= limit) return sorted;
  const top = sorted.slice(0, limit - 1).filter((x) => x.category !== "other");
  const rest = sorted.filter((x) => !top.includes(x)).reduce((t, x) => t + x.totalMinor, 0);
  return [...top, { category: "other", totalMinor: rest }].sort((a, b) => (a.category === "other" ? 1 : b.category === "other" ? -1 : b.totalMinor - a.totalMinor));
}

import { categoryTotals, expenseLine, shareBp } from "./expense";
import { moneyParts } from "./money";

const base = { meId: "m1", paidById: "m2", addedById: "m2", paidBy: "Hemant", addedBy: "Hemant", myShareMinor: 0 };

test("an expense I paid says so, even if someone else added it", () => {
  expect(expenseLine({ ...base, paidById: "m1", paidBy: "Asha", myShareMinor: 500 })).toBe("Paid by You");
  expect(expenseLine({ ...base, paidById: "m1", addedById: "m2" })).toBe("Paid by You");
});

test("an expense paid by someone else that includes me says I owe them", () => {
  expect(expenseLine({ ...base, myShareMinor: 500 })).toBe("Owed to Hemant");
});

test("an expense that does not involve me is shown as added by whoever added it, or by me when I did", () => {
  expect(expenseLine(base)).toBe("Added by Hemant");
  expect(expenseLine({ ...base, addedById: "m1", addedBy: "Asha" })).toBe("Added by You");
  expect(expenseLine({ ...base, meId: null })).toBe("Added by Hemant");
});

test("shareBp gives each person's share in basis points and 0 for an empty total", () => {
  expect(shareBp(50000, 100000)).toBe(5000);
  expect(shareBp(33334, 100000)).toBe(3333);
  expect(shareBp(1, 0)).toBe(0);
});

test("moneyParts splits the prefix, whole part and decimals for large display", () => {
  expect(moneyParts(853305, 2, "INR")).toEqual({ prefix: "₹", whole: "8,533", frac: ".05" });
  expect(moneyParts(500, 0, "JPY")).toEqual({ prefix: "¥", whole: "500", frac: "" });
});

test("US-EXP categoryTotals adds each category up, biggest first, and keeps the parts equal to the whole", () => {
  const xs = [{ category: "food", amount_minor: 500 }, { category: "stay", amount_minor: 900 }, { category: "food", amount_minor: 450 }, { amount_minor: 50 }];
  expect(categoryTotals(xs)).toEqual([{ category: "food", totalMinor: 950 }, { category: "stay", totalMinor: 900 }, { category: "other", totalMinor: 50 }]);
  expect(categoryTotals([])).toEqual([]);
});

test("US-EXP categoryTotals merges everything past the limit into other, and never loses or adds money", () => {
  for (let n = 1; n <= 9; n++) for (let limit = 2; limit <= 5; limit++) {
    const cats = ["food", "stay", "transport", "activities", "shopping", "tickets", "groceries", "fuel", "other"];
    const xs = Array.from({ length: n * 3 }, (_, i) => ({ category: cats[i % n], amount_minor: 100 + ((i * 37) % 211) }));
    const out = categoryTotals(xs, limit);
    expect(out.reduce((t, x) => t + x.totalMinor, 0)).toBe(xs.reduce((t, x) => t + x.amount_minor, 0));
    expect(out.length).toBeLessThanOrEqual(limit);
    expect(new Set(out.map((x) => x.category)).size).toBe(out.length);
  }
});

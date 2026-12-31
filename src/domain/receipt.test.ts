import { PHOTO_BILL } from "./billFixture";
import { billRows, parseBill } from "./receipt";

const bill = (lines: string[], exp = 2) => parseBill(lines, exp);

describe("US-OCR reading a bill", () => {
  it("US-OCR takes the amount beside Grand Total, not the subtotal or tax", () => {
    const r = bill(["Sea Breeze Cafe", "Paneer tikka 320.00", "Sub Total 1,100.00", "GST 5% 55.00", "Grand Total ₹1,155.00"]);
    expect(r).toMatchObject({ amountMinor: 115500, title: "Sea Breeze Cafe" });
  });
  it("US-OCR finds the total on the line after its label", () => {
    expect(bill(["Cafe Mango", "Total Amount", "₹ 2,450.50"]).amountMinor).toBe(245050);
  });
  it("US-OCR handles Indian digit grouping", () => {
    expect(bill(["Hotel Palm", "Amount Paid 1,23,456.00"]).amountMinor).toBe(12345600);
  });
  it("US-OCR falls back to a plain Total, then to the largest marked amount", () => {
    expect(bill(["Shop", "Chips 40.00", "Total 40.00"]).amountMinor).toBe(4000);
    expect(bill(["Shop", "Chips ₹40.00", "Water ₹20.00", "Thanks"]).amountMinor).toBe(4000);
  });
  it("US-OCR respects zero-decimal and three-decimal currencies", () => {
    expect(bill(["Ramen Shop", "Total 2,400"], 0).amountMinor).toBe(2400);
    expect(bill(["Souk", "Total 12.500"], 3).amountMinor).toBe(12500);
  });
  it("US-OCR leaves the amount out when nothing looks like one", () => {
    expect(bill(["hello", "world"]).amountMinor).toBeUndefined();
    expect(bill([]).amountMinor).toBeUndefined();
  });
  it.each([
    ["Date: 30/12/2026", "2026-12-30"], ["30-12-26", "2026-12-30"], ["2026-12-30 10:20", "2026-12-30"],
    ["30 Dec 2026", "2026-12-30"], ["Dec 30, 2026", "2026-12-30"], ["5th Jan 2027", "2027-01-05"],
  ])("US-OCR reads the date %s", (line, want) => {
    expect(bill(["Shop", line, "Total 10.00"]).date).toBe(want);
  });
  it("US-OCR ignores impossible dates", () => {
    expect(bill(["Shop", "31/02/2026"]).date).toBeUndefined();
  });
  it("US-OCR skips paperwork lines when naming the merchant", () => {
    expect(bill(["TAX INVOICE", "GSTIN 29ABCDE1234F1Z5", "Blue Lagoon Beach Shack", "Total 500.00"]).title).toBe("Blue Lagoon Beach Shack");
  });
  it("US-OCR reads what Apple Vision returned for a real bill image, with labels and values on separate lines", () => {
    const lines = ["Blue Lagoon Beach Shack", "Gokarna, Karnataka", "Date: 24/12/2026", "Fish thali", "620.00", "Prawn fry", "480.00", "Sub Total", "1,100.00", "GST 5%", "55.00", "Grand Total Rs 1,155.00", "Thank you"];
    expect(bill(lines)).toEqual({ amountMinor: 115500, title: "Blue Lagoon Beach Shack", date: "2026-12-24", items: [{ name: "Fish thali", amountMinor: 62000 }, { name: "Prawn fry", amountMinor: 48000 }] });
  });
  it("US-OCR lists the items when the name and price share a line, stopping at the subtotal", () => {
    const r = bill(["Cafe Mango", "Masala dosa 120.00", "2 x Filter coffee 40.00 80.00", "Sub Total 200.00", "GST 10.00", "Total 210.00"]);
    expect(r.items).toEqual([{ name: "Masala dosa", amountMinor: 12000 }, { name: "Filter coffee", amountMinor: 8000 }]);
  });
  it("US-OCR pairs each name with its own price when text recognition reads the two columns one after the other", () => {
    const lines = ["Blue Lagoon Beach Shack", "Gokarna, Karnataka", "Date: 24/12/2026", "Fish thali", "Prawn fry", "620.00", "480.00", "Sub Total", "GST 5%", "1,100.00", "55.00", "Grand Total Rs 1,155.00", "Thank you"];
    expect(parseBill(lines, 2).items).toEqual([{ name: "Fish thali", amountMinor: 62000 }, { name: "Prawn fry", amountMinor: 48000 }]);
  });
  const photo = PHOTO_BILL.map(([text, x, y, h]) => ({ text, x, y, h, slope: 0 }));

  it("US-OCR from text alone, gets the total, name and date of a photographed bill and lists no made-up items", () => {
    expect(parseBill(PHOTO_BILL.map((p) => p[0]), 2)).toEqual({ amountMinor: 278800, title: "Ranjitha Palace", date: "2026-12-27" });
  });
  it("US-OCR with positions, reads every item of a photographed bill, wrapped names included", () => {
    const r = parseBill(billRows(photo), 2);
    expect(r).toMatchObject({ amountMinor: 278800, title: "Ranjitha Palace", date: "2026-12-27" });
    expect(r.items?.map((i) => [i.name, i.amountMinor / 100])).toEqual([
      ["BANGUDE MASALA FRY", 300], ["BANGUDE TAWA FRY", 300], ["GASSI CHICKEN", 330], ["KANE", 350], ["MINERAL WATER WATER", 60],
      ["NEER DOSA", 320], ["NONVEG GHEE ROAST CHICKEN", 340], ["RICE BOILD RICE", 210], ["RICE WHITE RICe", 105], ["TOM YUM KAI", 340],
    ]);
  });
  it("US-OCR keeps rows apart on a tilted photo", () => {
    const tilted = photo.map((p) => ({ ...p, y: p.y + 0.06 * p.x, slope: 0.06 }));
    expect(billRows(tilted)).toEqual(billRows(photo));
  });
  it("US-OCR never lists totals, tax or the date as items", () => {
    const names = (bill(["Shop", "Date 24/12/2026", "Chips 40.00", "Total 40.00"]).items ?? []).map((i) => i.name);
    expect(names).toEqual(["Chips"]);
  });
  it("US-OCR leaves items out when none are found", () => {
    expect(bill(["Shop", "Total 40.00"]).items).toBeUndefined();
  });
});

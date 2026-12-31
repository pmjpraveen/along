// The vendored security fix (vendor/decode-uri-component) must keep working for the link parser that uses it.
const qs = require("query-string");

test("link query values still decode, and a malformed one does not stall", () => {
  expect(qs.parse("name=Gokarna%20%E2%98%80&bad=%C0%ZZ")).toEqual({ name: "Gokarna ☀", bad: "%C0%ZZ" });
  expect(require("decode-uri-component/package.json").version).toBe("0.5.1");
  expect(qs.parse("x=" + "%ea".repeat(5000)).x).toHaveLength(15000);
});

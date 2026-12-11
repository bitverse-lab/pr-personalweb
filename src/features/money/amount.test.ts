import { expect, test } from "vitest";
import { MAX_AMOUNT, formatRupiah, parseAmount } from "./amount";

test.each([
  ["1250000", 1_250_000],
  ["1.250.000", 1_250_000],
  ["Rp 1.250.000", 1_250_000],
  ["rp1.500", 1_500],
  ["25rb", 25_000],
  ["25k", 25_000],
  ["25 ribu", 25_000],
  ["1,5jt", 1_500_000],
  ["1.5jt", 1_500_000],
  ["1,25 juta", 1_250_000],
  ["0", 0],
])("parseAmount(%s) = %d", (s, n) => expect(parseAmount(s)).toBe(n));

// Ambiguous or fractional input is refused rather than guessed.
// "1.200k" reads as Rp 1.200.000 to an Indonesian and Rp 1.200 to a parser: refused, not guessed.
test.each(["", "abc", "1.5", "1.2.3", "12.34", "1,5", "-5000", "1,2345jt", "1.0001rb", "1000000000001", "1.200k", "1,250k", "1.500jt"])(
  "parseAmount(%s) is null",
  (s) => expect(parseAmount(s)).toBeNull(),
);

test("the cap is one trillion rupiah", () => {
  expect(parseAmount(String(MAX_AMOUNT))).toBe(MAX_AMOUNT);
});

test("formatRupiah", () => {
  expect(formatRupiah(1_250_000)).toBe("Rp 1.250.000");
  expect(formatRupiah(-80_000)).toBe("−Rp 80.000");
  expect(formatRupiah(0)).toBe("Rp 0");
});

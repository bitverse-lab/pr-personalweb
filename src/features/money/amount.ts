/** Largest single amount the workspace accepts: Rp 1 trillion, far inside the safe integer range. */
export const MAX_AMOUNT = 1_000_000_000_000;

const MULTIPLIER: Record<string, number> = { rb: 1_000, ribu: 1_000, k: 1_000, jt: 1_000_000, juta: 1_000_000 };

/**
 * Reads what people type for rupiah: "1.250.000", "Rp 25.000", "25rb", "1,5jt".
 * Returns whole rupiah, or null for anything ambiguous ("1.5" could be 1,5 or 1.500) — never a guess.
 */
export function parseAmount(input: string): number | null {
  const s = input.toLowerCase().replace(/\s+/g, "").replace(/^rp\.?/, "");
  let value: number;
  // At most two decimals: "1.200k" is thousands-separated to an Indonesian reader, so three would be a guess.
  const short = /^(\d+)(?:[.,](\d{1,2}))?(rb|ribu|k|jt|juta)$/.exec(s);
  if (short) {
    const mult = MULTIPLIER[short[3]];
    const frac = short[2] ?? "";
    // Integer arithmetic: 1,5jt is 1 × 1 000 000 + 5 × 1 000 000 / 10, and must land on a whole rupiah.
    const fracPart = frac ? (Number(frac) * mult) / 10 ** frac.length : 0;
    if (!Number.isInteger(fracPart)) return null;
    value = Number(short[1]) * mult + fracPart;
  } else if (/^\d+$/.test(s) || /^\d{1,3}(\.\d{3})+$/.test(s)) {
    value = Number(s.replace(/\./g, ""));
  } else {
    return null;
  }
  return value <= MAX_AMOUNT ? value : null;
}

const digits = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** "Rp 1.250.000"; negatives get a real minus sign in front: "−Rp 80.000". */
export function formatRupiah(n: number): string {
  return `${n < 0 ? "−" : ""}Rp ${digits.format(Math.abs(n))}`;
}

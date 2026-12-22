import { formatUnits } from "viem";

/** Whole-token human string from a token amount in its smallest unit, e.g. 50 G$ from 50000000000000000000. */
export function formatGd(value: bigint | undefined, decimals: number, maxFraction = 2): string {
  if (value === undefined) return "…";
  const text = formatUnits(value, decimals);
  const [whole, frac = ""] = text.split(".");
  const grouped = Number(whole).toLocaleString("en-US");
  const trimmed = frac.slice(0, maxFraction).replace(/0+$/, "");
  return trimmed ? grouped + "." + trimmed : grouped;
}

/** A bigint expressed as a plain JS number of tokens (for the demo-style totals in circleConfig). */
export function gdToNumber(value: bigint | undefined, decimals: number): number | null {
  if (value === undefined) return null;
  return Number(formatUnits(value, decimals));
}

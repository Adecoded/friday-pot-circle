import type { Address } from "viem";

/**
 * Addresses of Sunrise Circle's contracts on each chain. Empty until GoodBuild writes the real
 * addresses after the owner deploys; the app shows its "Deploy the circle to go live" notice while
 * a chain has no entry, and makes no contract calls.
 */
export const SavingsCircleAddress: Record<number, Address | undefined> = {};

/** Placeholder ABI: the real one is generated from the compiled contract. */
export const SavingsCircleAbi = [] as const;

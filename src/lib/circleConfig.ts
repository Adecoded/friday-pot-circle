/** The fixed rules of Sunrise Circle: 12 seats, 50 G$ each, every Friday. */
export const SEATS = 12;
export const CONTRIBUTION = 50;
export const POT = SEATS * CONTRIBUTION;
export const ROUND_TOTAL = POT * SEATS;

/** Short names used across the UI. */
export const CIRCLE_SIZE = SEATS;
export const DEPOSIT_G = CONTRIBUTION;
export const POT_G = POT;
export const ROUND_G = ROUND_TOTAL;

/** Record shapes stored in GoodBuild's app data store. */
export interface MemberRecord {
  name: string;
  seat: number;
  /** The wallet that holds the seat on-chain (lowercase), when the seat was taken with a wallet. */
  address?: string;
}

export interface PaymentRecord {
  member: string;
  week: number;
  amount: number;
  paidAt: string;
}

export interface PayoutRecord {
  member: string;
  week: number;
  amount: number;
}

export interface CircleRecord {
  week: number;
  startedAt: string;
}

/** The seat this browser joined as, kept so the visitor can be shown "This is you". */
export const MY_SEAT_KEY = "sunrise-circle:my-seat";

export function readMySeat(): number | null {
  try {
    const raw = window.localStorage.getItem(MY_SEAT_KEY);
    const n = raw === null ? NaN : Number(raw);
    return Number.isInteger(n) && n >= 1 && n <= SEATS ? n : null;
  } catch {
    return null;
  }
}

export function writeMySeat(seat: number | null) {
  try {
    if (seat === null) window.localStorage.removeItem(MY_SEAT_KEY);
    else window.localStorage.setItem(MY_SEAT_KEY, String(seat));
  } catch {
    // Private mode: the badge is a nicety, not a requirement.
  }
}

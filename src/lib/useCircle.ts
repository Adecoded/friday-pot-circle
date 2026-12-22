import { useCallback, useMemo } from "react";
import { useCollection } from "./useDb";
import {
  CONTRIBUTION,
  POT,
  SEATS,
  readMySeat,
  writeMySeat,
  type CircleRecord,
  type MemberRecord,
  type PaymentRecord,
  type PayoutRecord,
} from "./circleConfig";

/** A seat in the circle: filled by a member or still open. */
export interface SeatView {
  seat: number;
  key: string | null;
  name: string | null;
  paid: boolean;
  isNext: boolean;
  isMine: boolean;
  hasHadTurn: boolean;
}

export interface ActivityItem {
  key: string;
  kind: "payment" | "payout";
  name: string;
  amount: number;
  week: number;
  at: string;
  label: string;
}

function firstOpenSeat(taken: number[]): number | null {
  const used = new Set(taken);
  for (let s = 1; s <= SEATS; s += 1) if (!used.has(s)) return s;
  return null;
}

/**
 * The whole circle: members, this week's payments, past payouts and which week we're on.
 * Everything is read live from the app data store and derived here, so a payment recorded on one
 * phone shows up in the pot, the seat ring and the activity list for everyone else.
 */
export function useCircle() {
  const members = useCollection<MemberRecord>("members");
  const payments = useCollection<PaymentRecord>("payments");
  const payouts = useCollection<PayoutRecord>("payouts");
  const circle = useCollection<CircleRecord>("circle");

  const loading = members.loading || payments.loading || payouts.loading || circle.loading;
  const error = members.error ?? payments.error ?? payouts.error ?? circle.error ?? null;

  // Who this browser joined as: stored seat number, checked against the live member list.
  const memberRecords = members.records;
  const mySeat = useMemo(() => {
    const stored = readMySeat();
    if (stored === null) return null;
    const found = memberRecords.some((r) => Number(r.value?.seat) === stored && (r.value?.name ?? "").trim() !== "");
    return found ? stored : null;
  }, [memberRecords]);

  const week = useMemo(() => {
    const stored = circle.records.reduce((max, r) => Math.max(max, Number(r.value?.week) || 1), 1);
    const paidOut = payouts.records.reduce((max, r) => Math.max(max, Number(r.value?.week) || 0), 0);
    return Math.max(stored, paidOut + 1, 1);
  }, [circle.records, payouts.records]);

  const joined = useMemo(
    () =>
      memberRecords
        .filter((r) => (r.value?.name ?? "").trim() !== "")
        .map((r) => ({ key: r.key, name: (r.value.name ?? "").trim(), seat: Number(r.value.seat) || 0 }))
        .sort((a, b) => a.seat - b.seat),
    [memberRecords],
  );

  const paidKeys = useMemo(
    () => new Set(payments.records.filter((r) => Number(r.value?.week) === week).map((r) => r.value.member)),
    [payments.records, week],
  );

  const turnedKeys = useMemo(() => new Set(payouts.records.map((r) => r.value.member)), [payouts.records]);

  /** The pot goes to the first member in joining order who has not had a turn yet; then the queue starts again. */
  const nextKey = useMemo(() => {
    const waiting = joined.find((m) => !turnedKeys.has(m.key));
    if (waiting) return waiting.key;
    return joined.length > 0 ? joined[0].key : null;
  }, [joined, turnedKeys]);

  const seats: SeatView[] = useMemo(() => {
    const bySeat = new Map(joined.map((m) => [m.seat, m]));
    return Array.from({ length: SEATS }, (_, i) => {
      const seat = i + 1;
      const found = bySeat.get(seat);
      return {
        seat,
        key: found ? found.key : null,
        name: found ? found.name : null,
        paid: !!found && paidKeys.has(found.key),
        isNext: !!found && found.key === nextKey,
        isMine: !!found && mySeat === seat,
        hasHadTurn: !!found && turnedKeys.has(found.key),
      };
    });
  }, [joined, paidKeys, nextKey, mySeat, turnedKeys]);

  const paidCount = seats.filter((s) => s.paid).length;
  const filledSeats = joined.length;
  const isFull = filledSeats >= SEATS;
  const allPaid = filledSeats === SEATS && paidCount === SEATS;
  const nextName = useMemo(() => joined.find((m) => m.key === nextKey)?.name ?? null, [joined, nextKey]);
  const myName = useMemo(() => joined.find((m) => m.seat === mySeat)?.name ?? null, [joined, mySeat]);
  const whoHasNotPaid = seats.filter((s) => s.name !== null && !s.paid).map((s) => s.name as string);

  const activity: ActivityItem[] = useMemo(() => {
    const nameOf = (key: string) => joined.find((m) => m.key === key)?.name ?? "A member";
    const pays = payments.records.map((r) => {
      const name = nameOf(r.value.member);
      const amount = Number(r.value.amount) || CONTRIBUTION;
      return {
        key: "pay-" + r.key,
        kind: "payment" as const,
        name,
        amount,
        week: Number(r.value.week) || 1,
        at: r.value.paidAt || "",
        label: name + " paid " + amount + " G$ on Friday of week " + (Number(r.value.week) || 1),
      };
    });
    const outs = payouts.records.map((r) => {
      const name = nameOf(r.value.member);
      const amount = Number(r.value.amount) || POT;
      const wk = Number(r.value.week) || 1;
      return {
        key: "out-" + r.key,
        kind: "payout" as const,
        name,
        amount,
        week: wk,
        at: "",
        label: name + " received the " + amount + " G$ pot for week " + wk,
      };
    });
    return [...pays, ...outs]
      .sort((a, b) => {
        if (a.week !== b.week) return b.week - a.week;
        if (a.kind !== b.kind) return a.kind === "payout" ? -1 : 1;
        return b.at.localeCompare(a.at);
      })
      .slice(0, 8);
  }, [payments.records, payouts.records, joined]);

  const refresh = useCallback(() => {
    members.refresh();
    payments.refresh();
    payouts.refresh();
    circle.refresh();
  }, [members, payments, payouts, circle]);

  /** Take the next open seat under a name, and remember it as this browser's seat. */
  async function join(name: string) {
    const seat = firstOpenSeat(joined.map((m) => m.seat));
    if (seat === null) throw new Error("All 12 seats are taken. The circle is full.");
    await members.put(String(seat), { name: name.trim(), seat });
    writeMySeat(seat);
  }

  /** Record one seat's Friday payment for this week. */
  async function payIn(seatNumber: number) {
    const member = joined.find((m) => m.seat === seatNumber);
    if (!member) throw new Error("That seat is not taken.");
    if (paidKeys.has(member.key)) throw new Error(member.name + " has already paid this week.");
    await payments.put("w" + week + "-s" + member.key, {
      member: member.key,
      week,
      amount: CONTRIBUTION,
      paidAt: new Date().toISOString(),
    });
  }

  /** Hand the pot to the next member and move the circle on to the following week. */
  async function closeWeek() {
    if (!allPaid || !nextKey) throw new Error("The pot waits until all 12 members have paid this week.");
    await payouts.put(String(week), { member: nextKey, week, amount: POT });
    await circle.put("current", { week: week + 1, startedAt: new Date().toISOString() });
  }

  /** Remember which seat this browser joined as. */
  function rememberMine(seatNumber: number) {
    writeMySeat(seatNumber);
  }

  /** Clear the demo circle: every member, payment and payout goes. */
  async function reset() {
    for (const m of members.records) await members.remove(m.key, m.owner).catch(() => undefined);
    for (const p of payments.records) await payments.remove(p.key, p.owner).catch(() => undefined);
    for (const o of payouts.records) await payouts.remove(o.key, o.owner).catch(() => undefined);
    for (const c of circle.records) await circle.remove(c.key, c.owner).catch(() => undefined);
    writeMySeat(null);
  }

  return {
    loading,
    error,
    week,
    seats,
    joined,
    mySeat,
    myName,
    nextName,
    nextKey,
    paidCount,
    whoHasNotPaid,
    filledSeats,
    isFull,
    allPaid,
    weeksCompleted: payouts.records.length,
    activity,
    /** The raw collections, so a card can hand its own RefreshButton the right read. */
    reads: { members, payments, payouts, circle },
    refresh,
    join,
    payIn,
    closeWeek,
    rememberMine,
    reset,
  };
}

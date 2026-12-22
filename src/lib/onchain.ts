import type { Abi, Address } from "viem";
import { publicClient, chain, writeContract } from "./chain";
import { erc20Abi } from "viem";
import { gdTokenAbi } from "./tokens";
import { useRead } from "./hooks";
import { useCollection } from "./useDb";
import { SEATS, type MemberRecord } from "./circleConfig";
import { formatGd } from "./formatAmount";
import { SavingsCircleAbi, SavingsCircleAddress } from "../contracts";
import { gdAddress } from "./goodbuild/gooddollar";

/** The circle's address on this chain, or undefined until the owner deploys (or the chain has none). */
export const circleAddress: Address | undefined = SavingsCircleAddress[chain.id];

export const CIRCLE_ABI = SavingsCircleAbi as unknown as Abi;

export async function readCircle<T>(functionName: string, args?: readonly unknown[]): Promise<T> {
  if (!circleAddress) throw new Error("The circle contract is not deployed yet.");
  const result = await publicClient.readContract({
    address: circleAddress,
    abi: CIRCLE_ABI,
    functionName,
    args,
  } as never);
  return result as T;
}

export function writeCircle(functionName: string, args?: readonly unknown[]) {
  if (!circleAddress) throw new Error("The circle contract is not deployed yet.");
  return writeContract({ address: circleAddress, abi: CIRCLE_ABI, functionName, args });
}

/** Read G$'s decimals from the token address the circle itself reports, never assumed. */
async function readGdDecimals(token: Address): Promise<number> {
  const result = await publicClient.readContract({ address: token, abi: erc20Abi, functionName: "decimals" } as never);
  return Number(result as bigint);
}

/** Read the connected wallet's G$ allowance for the circle. */
async function readGdAllowance(token: Address, owner: Address, spender: Address): Promise<bigint> {
  const result = await publicClient.readContract({
    address: token,
    abi: erc20Abi,
    functionName: "allowance",
    args: [owner, spender],
  } as never);
  return result as bigint;
}

/** The token's decimals, never assumed: read from the G$ token the circle takes. */
export function useGdDecimals() {
  const enabled = Boolean(circleAddress);
  return useRead<number>(
    async () => {
      const token = await readCircle<Address>("gd");
      return readGdDecimals(token);
    },
    [circleAddress],
    enabled,
    { live: false },
  );
}

/** The connected wallet's G$ allowance for the circle, so the UI can say approve-then-pay or one step. */
export function useGdAllowance(account: Address | undefined) {
  const token = gdAddress;
  const enabled = Boolean(token && account && circleAddress);
  return useRead<bigint>(
    async () => readGdAllowance(token, account as Address, circleAddress as Address),
    [token, account, circleAddress],
    enabled,
  );
}

/** The one-step payment: G$ transferAndCall(circle, amount, "") hits the circle's onTokenTransfer. */
export function payWithTransferAndCall(amount: bigint) {
  if (!gdAddress) throw new Error("There is no G$ on this network yet.");
  return writeContract({
    address: gdAddress,
    abi: gdTokenAbi as unknown as Abi,
    functionName: "transferAndCall",
    args: [circleAddress as Address, amount, "0x"],
  });
}

/** Approve the circle for the weekly contribution, then pay() in a second step. */
export function approveCircle(amount: bigint) {
  if (!gdAddress) throw new Error("There is no G$ on this network yet.");
  return writeContract({
    address: gdAddress,
    abi: erc20Abi as unknown as Abi,
    functionName: "approve",
    args: [circleAddress as Address, amount],
  });
}

/** What the circle looks like on-chain right now, ready to show. */
export interface LiveCircle {
  week: number;
  paidCount: number;
  allPaid: boolean;
  activeWeek: number;
  isFull: boolean;
  memberCount: number;
  nextRecipient: Address | null;
  nextName: string | null;
  potGd: bigint;
  contributionGd: bigint;
  paidGd: bigint;
  totalPaidOutGd: bigint;
  weeksCompleted: number;
  seats: {
    seat: number;
    address: Address | null;
    name: string | null;
    paid: boolean;
    isNext: boolean;
    isMine: boolean;
    hasHadTurn: boolean;
  }[];
  activity: { key: string; kind: "payment" | "payout"; label: string; amount: string }[];
}

function lower(a: string | null | undefined) {
  return (a ?? "").toLowerCase();
}

function rosterName(roster: { value?: MemberRecord }[], seat: number, address: string): string | null {
  const byAddress = roster.find((r) => lower(r.value?.address) === lower(address) && (r.value?.name ?? "").trim() !== "");
  if (byAddress?.value?.name) return byAddress.value.name.trim();
  return null;
}

export function useLiveCircle(account: Address | undefined) {
  const roster = useCollection<MemberRecord>("members");

  const snapshot = useRead<{
    members: Address[];
    week: bigint;
    activeWeek: bigint;
    paidCount: bigint;
    contribution: bigint;
    pot: bigint;
    totalPaidOut: bigint;
    payoutCount: bigint;
    nextRecipient: Address;
    recent: { who: Address[]; weeks: bigint[]; amounts: bigint[] };
    paidBySeat: boolean[];
    turnsBySeat: boolean[];
  }>(
    async () => {
      const [members, week, activeWeek, paidCount, contribution, pot, totalPaidOut, payoutCount, nextRecipient, recent] = await Promise.all([
        readCircle<Address[]>("members"),
        readCircle<bigint>("week"),
        readCircle<bigint>("activeWeek"),
        readCircle<bigint>("paidCount"),
        readCircle<bigint>("contribution"),
        readCircle<bigint>("pot"),
        readCircle<bigint>("totalPaidOut"),
        readCircle<bigint>("payoutCount"),
        readCircle<Address>("nextRecipient"),
        readCircle<{ who: Address[]; weekNumbers: bigint[]; amounts: bigint[] }>("recentPayouts", [BigInt(8)]),
      ]);
      const paidBySeat = await Promise.all(members.map((m) => readCircle<boolean>("hasPaid", [m])));
      const turnsBySeat = await Promise.all(members.map((m) => readCircle<boolean>("hasHadTurn", [m])));
      return {
        members,
        week,
        activeWeek,
        paidCount,
        contribution,
        pot,
        totalPaidOut,
        payoutCount,
        nextRecipient,
        recent: { who: recent.who, weeks: recent.weekNumbers, amounts: recent.amounts },
        paidBySeat,
        turnsBySeat,
      };
    },
    [circleAddress, roster.records.length],
    Boolean(circleAddress),
  );

  const decimalsRead = useGdDecimals();
  const decimals = decimalsRead.data ?? 18;

  const error = snapshot.error ?? roster.error ?? null;
  const data = snapshot.data;

  const live: LiveCircle | null = data
    ? (() => {
        const seats = Array.from({ length: SEATS }, (_, i) => {
          const seat = i + 1;
          const address = data.members[i] ?? null;
          const name = address ? rosterName(roster.records, seat, address) : null;
          return {
            seat,
            address,
            name,
            paid: Boolean(data.paidBySeat[i]),
            isNext: Boolean(address) && lower(address) === lower(data.nextRecipient),
            isMine: Boolean(address) && lower(address) === lower(account),
            hasHadTurn: Boolean(data.turnsBySeat[i]),
          };
        });
        const nextSeat = seats.find((s) => s.isNext);
        const activity = [
          ...data.recent.who.map((who, i) => ({
            key: "out-" + data.recent.weeks[i],
            kind: "payout" as const,
            label:
              (rosterName(roster.records, 0, who) ?? who.slice(0, 6) + "…" + who.slice(-4)) +
              " received the " +
              formatGd(data.recent.amounts[i], decimals) +
              " G$ pot for week " +
              Number(data.recent.weeks[i]),
            amount: formatGd(data.recent.amounts[i], decimals) + " G$",
          })),
          ...seats
            .filter((s) => s.paid)
            .map((s) => ({
              key: "pay-" + s.seat,
              kind: "payment" as const,
              label: (s.name ?? (s.address as string).slice(0, 6) + "…" + (s.address as string).slice(-4)) + " paid " + formatGd(data.contribution, decimals) + " G$ for week " + Number(data.week),
              amount: formatGd(data.contribution, decimals) + " G$",
            })),
        ].slice(0, 8);

        return {
          week: Number(data.week),
          paidCount: Number(data.paidCount),
          allPaid: Number(data.paidCount) === SEATS && data.members.length === SEATS,
          activeWeek: Number(data.activeWeek),
          isFull: data.members.length >= SEATS,
          memberCount: data.members.length,
          nextRecipient: data.nextRecipient === "0x0000000000000000000000000000000000000000" ? null : data.nextRecipient,
          nextName: data.nextRecipient === "0x0000000000000000000000000000000000000000" ? null : nextSeat?.name ?? null,
          potGd: data.pot,
          contributionGd: data.contribution,
          paidGd: data.contribution * BigInt(Number(data.paidCount)),
          totalPaidOutGd: data.totalPaidOut,
          weeksCompleted: Number(data.payoutCount),
          seats,
          activity,
        };
      })()
    : null;

  return {
    live,
    decimals,
    loading: snapshot.loading || roster.loading || decimalsRead.loading,
    error,
    refresh: () => {
      snapshot.refresh();
      roster.refresh();
    },
    read: snapshot,
  };
}

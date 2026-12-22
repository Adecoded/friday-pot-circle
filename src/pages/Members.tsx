import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RotateCcw, Sun, UserPlus, Users } from "lucide-react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Notice } from "../components/ui/notice";
import { RefreshButton } from "../components/ui/refresh-button";
import { Skeleton } from "../components/ui/skeleton";
import { useDbSession, useCollection } from "../lib/useDb";
import { useWallet } from "../lib/useWallet";
import { useTx } from "../lib/hooks";
import { errorMessage } from "../lib/format";
import { formatGd } from "../lib/formatAmount";
import { shortAddress } from "../lib/utils";
import { CIRCLE_SIZE, type MemberRecord } from "../lib/circleConfig";
import { circleAddress, useLiveCircle, writeCircle } from "../lib/onchain";

export default function Members() {
  const { account } = useWallet();
  const live = useLiveCircle(account);
  const session = useDbSession();
  const roster = useCollection<MemberRecord>("members");
  const tx = useTx();
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  useEffect(() => {
    document.title = "Members · Sunrise Circle";
  }, []);

  const circle = live.live;
  const decimals = live.decimals;
  const deployed = Boolean(circleAddress);
  const full = Boolean(circle?.isFull);
  const mySeat = circle?.seats.find((s) => s.isMine) ?? null;
  const trimmed = name.trim();
  const duplicate = (circle?.seats ?? []).some((s) => (s.name ?? "").toLowerCase() === trimmed.toLowerCase() && trimmed !== "");
  const nameError = trimmed === "" ? "Add your name so the circle knows who paid." : duplicate ? "Someone with that name already has a seat." : null;

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (nameError || full || !deployed || !account) return;
    setNotice(null);
    const receipt = await tx.run(() => writeCircle("joinCircle", [trimmed]));
    if (receipt) {
      await roster.put("name-" + trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-"), { name: trimmed, seat: 0, address: account }).catch(() => undefined);
      setNotice({ tone: "success", text: trimmed + " took the next open seat. Pay in for Friday on the Circle page." });
      setName("");
      setTouched(false);
    } else if (tx.error) {
      setNotice({ tone: "danger", text: tx.error });
    }
  }

  async function reset() {
    setResetting(true);
    setNotice(null);
    try {
      for (const r of roster.records) await roster.remove(r.key, r.owner).catch(() => undefined);
      setNotice({ tone: "success", text: "Local name roster cleared. The on-chain seats stay as they are." });
    } catch (err) {
      setNotice({ tone: "danger", text: errorMessage(err) });
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-card px-3 py-1 text-xs font-medium text-accent">
            <Users className="size-3.5" aria-hidden />
            {(circle?.memberCount ?? 0)} of {CIRCLE_SIZE} seats taken
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">Members and rotation order</h1>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-muted-foreground">
            Seats fill in the order people join. Each Friday every member pays {formatGd(circle?.contributionGd, decimals)} G$, and the {formatGd(circle?.potGd, decimals)} G$ pot goes to the next member in the queue.
          </p>
        </div>
        <RefreshButton read={live.read} />
      </header>

      {live.error && (
        <Notice tone="danger" title="Could not load the members" className="mt-6">
          {live.error}
        </Notice>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-2">
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-display text-lg">
                <span className="grid size-9 place-items-center rounded-xl bg-accent/10 text-accent">
                  <UserPlus className="size-5" aria-hidden />
                </span>
                Take a seat
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!deployed ? (
                <Notice tone="info" title="Deploy the circle to go live">
                  Seats are held by the SavingsCircle contract. Deploy it from your wallet to start the circle.
                </Notice>
              ) : null}

              {!account ? (
                <Notice tone="info" title="Connect a wallet to join">
                  Joining takes one signature from the wallet that will hold your seat.
                </Notice>
              ) : null}

              {deployed && !full && !mySeat && (
                <form className="space-y-3" onSubmit={(e) => void join(e)}>
                  <div className="grid gap-1.5">
                    <Label htmlFor="join-name">Your name</Label>
                    <Input
                      id="join-name"
                      placeholder="e.g. Amaka O."
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onBlur={() => setTouched(true)}
                      aria-invalid={touched && Boolean(nameError)}
                    />
                    {touched && nameError && <p className="text-xs text-danger">{nameError}</p>}
                  </div>
                  <Button
                    type="submit"
                    variant="accent"
                    size="lg"
                    className="h-11 w-full"
                    disabled={tx.pending || !account}
                  >
                    {tx.pending ? "Joining…" : "Join the circle"}
                  </Button>
                </form>
              )}

              {mySeat && (
                <Notice tone="success" title={"You are in as " + (mySeat.name ?? shortAddress(mySeat.address ?? "")) + ", seat " + mySeat.seat}>
                  <Link to="/" className="text-accent underline underline-offset-4">Pay in for Friday on the Circle page.</Link>
                </Notice>
              )}

              {deployed && !full && !mySeat && !account && <p className="text-sm text-muted-foreground">{live.loading ? "…" : "Seats open. Connect a wallet to take the next one."}</p>}

              {false ? (
                <></>
              ) : live.loading || !circle ? (
                <div className="space-y-3">
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                </div>
              ) : full && !mySeat ? (
                <Notice tone="warning" title="The circle is full">
                  All 12 seats are taken. The circle is full.
                </Notice>
              ) : mySeat ? (
                <Notice tone="success" title={"You are in as " + (mySeat.name ?? shortAddress(mySeat.address ?? "")) + ", seat " + mySeat.seat}>
                  <Link to="/" className="text-accent underline underline-offset-4">Pay in for Friday on the Circle page.</Link>
                </Notice>
              ) : !account ? (
                <Notice tone="info" title="Connect a wallet to join">
                  Joining takes one signature from the wallet that will hold your seat.
                </Notice>
              ) : (
                <form className="space-y-3" onSubmit={(e) => void join(e)}>
                  <div className="grid gap-1.5">
                    <Label htmlFor="join-name">Your name</Label>
                    <Input
                      id="join-name"
                      placeholder="e.g. Amaka O."
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onBlur={() => setTouched(true)}
                      aria-invalid={touched && Boolean(nameError)}
                    />
                    {touched && nameError && <p className="text-xs text-danger">{nameError}</p>}
                  </div>
                  <Button type="submit" variant="accent" size="lg" className="h-11 w-full" disabled={tx.pending}>
                    {tx.pending ? "Joining…" : "Join the circle"}
                  </Button>
                </form>
              )}

              {notice && <Notice tone={notice.tone} title={notice.tone === "success" ? "Done" : "Not done"}>{notice.text}</Notice>}
            </CardContent>
          </Card>

          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="font-display text-base">How the rotation works</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Turn 1 goes to the first member who joined. After they take the pot they move to the back of the queue, so everyone takes one {formatGd(circle?.potGd, decimals)} G$ pot in a full round of {CIRCLE_SIZE} weeks.
              </p>
              {circle?.nextRecipient && (
                <p className="mt-3 flex items-center gap-2 text-sm font-medium text-accent">
                  <Sun className="size-4" aria-hidden />
                  Next for the pot: {circle.seats.find((s) => s.isNext)?.name ?? shortAddress(circle.nextRecipient)}
                </p>
              )}
            </CardContent>
          </Card>

          {session.signedIn && session.isOwner && (
            <Card className="rounded-3xl">
              <CardHeader>
                <CardTitle className="font-display text-base">Reset demo circle</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  This clears only the local name roster saved in this browser. The seats, payments and payouts live in the circle contract and stay as they are.
                </p>
                <Button type="button" variant="outline" size="lg" className="h-11 w-full" disabled={resetting} onClick={() => void reset()}>
                  <RotateCcw className="size-4" aria-hidden />
                  {resetting ? "Clearing…" : "Reset demo circle"}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-3">
          <Card className="rounded-3xl">
            <CardHeader className="flex items-center justify-between gap-3">
              <CardTitle className="font-display text-lg">The rotation order</CardTitle>
              <RefreshButton read={live.read} label="Refresh seats" />
            </CardHeader>
            <CardContent>
              {live.loading && !circle ? (
                <div className="space-y-2">
                  <Skeleton className="h-14 w-full rounded-2xl" />
                  <Skeleton className="h-14 w-full rounded-2xl" />
                  <Skeleton className="h-14 w-full rounded-2xl" />
                </div>
              ) : !circle || circle.memberCount === 0 ? (
                <p className="text-sm text-muted-foreground">No members yet. Add your name to take seat 1.</p>
              ) : (
                <ol className="space-y-2">
                  {circle.seats.map((s) => (
                    <li
                      key={s.seat}
                      className={"flex flex-wrap items-center gap-3 rounded-2xl border p-3 " + (s.isNext && s.address ? "border-accent bg-accent/5" : "border-border")}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/10 text-sm font-semibold tabular-nums text-accent">{s.seat}</span>
                      <div className="min-w-0 flex-1">
                        <p className={"truncate font-medium " + (s.address ? "text-foreground" : "text-muted-foreground")}>
                          {s.name ?? (s.address ? shortAddress(s.address) : "Open seat")}
                        </p>
                        {s.address && (
                          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                            {s.paid ? "Paid this week" : "Still to pay this week"} · {formatGd(circle.potGd, decimals)} G$ taken on turn {s.seat}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {s.isMine && s.address && <Badge tone="default">This is you</Badge>}
                        {s.isNext && s.address && <Badge tone="warning">Next for the pot</Badge>}
                        {s.address && <Badge tone={s.paid ? "success" : "default"}>{s.paid ? "Paid" : "Waiting"}</Badge>}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

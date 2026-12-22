import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { HandCoins, Hourglass, PiggyBank, Receipt, Sparkles, Sun, Users } from "lucide-react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Label } from "../components/ui/label";
import { Notice } from "../components/ui/notice";
import { RefreshButton } from "../components/ui/refresh-button";
import { Skeleton } from "../components/ui/skeleton";
import { SeatRing } from "../components/SeatRing";
import { useWallet } from "../lib/useWallet";
import { useTx } from "../lib/hooks";
import { errorMessage } from "../lib/format";
import { formatGd } from "../lib/formatAmount";
import { shortAddress } from "../lib/utils";
import { CIRCLE_SIZE } from "../lib/circleConfig";
import { circleAddress, payWithTransferAndCall, useLiveCircle, writeCircle } from "../lib/onchain";

export default function Home() {
  const { account, walletName } = useWallet();
  const live = useLiveCircle(account);
  const tx = useTx();
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  useEffect(() => {
    document.title = "Sunrise Circle · weekly G$ savings circle";
  }, []);

  const circle = live.live;
  const decimals = live.decimals;
  const deployed = Boolean(circleAddress);
  const mySeat = circle?.seats.find((s) => s.isMine) ?? null;
  const iPaid = Boolean(mySeat?.paid);
  const paidCount = circle?.paidCount ?? 0;
  const allPaid = Boolean(circle?.allPaid);
  const potText = formatGd(circle?.potGd, decimals) + " G$";
  const depositText = formatGd(circle?.contributionGd, decimals) + " G$";
  const weekly = formatGd(circle?.potGd, decimals);
  const nextLabel = circle?.nextName ?? (circle?.nextRecipient ? shortAddress(circle.nextRecipient) : null);

  async function pay() {
    if (!circle || !mySeat) return;
    setNotice(null);
    const receipt = await tx.run(() => payWithTransferAndCall(circle.contributionGd));
    if (receipt) setNotice({ tone: "success", text: "You paid " + depositText + " for week " + circle.week + "." });
    else if (tx.error) setNotice({ tone: "danger", text: tx.error });
  }

  async function release() {
    if (!circle) return;
    setNotice(null);
    const receipt = await tx.run(() => writeCircle("release"));
    if (receipt) setNotice({ tone: "success", text: potText + " pot released to " + (nextLabel ?? "the next member") + " for week " + circle.week + "." });
    else if (tx.error) setNotice({ tone: "danger", text: tx.error });
  }

  const loading = deployed ? live.loading || tx.pending : false;
  const circleLoading = circle === null && !live.error;

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-accent/10 via-background to-background">
        <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pb-14 sm:pt-12">
          {!deployed && (
            <Notice tone="info" title="Deploy the circle to go live" className="mb-6 bg-card/80">
              The SavingsCircle contract is not deployed yet, so nothing can be paid in or out. Deploy it from your wallet and the seats, the pot and the pay button come alive.
            </Notice>
          )}
          {deployed && (
            <Notice tone="info" className="mb-6 bg-card/80">
              G$ payments run straight from your wallet on Celo. {account ? walletName ? "Wallet: " + walletName : "Wallet connected" : "Connect a wallet to pay in."}
            </Notice>
          )}
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-card px-3 py-1 text-xs font-medium text-accent">
              <Sun className="size-3.5" aria-hidden />
              Week {circle?.week ?? 1} · Friday pot
            </span>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-6xl">
              12 members, 50 G$ every Friday, one pot each week
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
              {nextLabel
                ? "This week's " + potText + " pot goes to " + nextLabel + " as soon as all 12 members have paid in."
                : "Join the circle to take a seat. Once all 12 seats are filled and everyone has paid, the pot goes out."}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        {live.error && (
          <Notice tone="danger" title="Could not load the circle" action={<RefreshButton />}>
            {live.error}
          </Notice>
        )}

        <section aria-label="Circle at a glance" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-3xl lg:col-span-2">
            <CardHeader className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 font-display text-base">
                <span className="grid size-9 place-items-center rounded-xl bg-accent/10 text-accent">
                  <PiggyBank className="size-5" aria-hidden />
                </span>
                Pot this week
              </CardTitle>
              <RefreshButton read={live.read} label="Refresh pot" />
            </CardHeader>
            <CardContent>
              {loading || !circle ? (
                <Skeleton className="h-10 w-40" />
              ) : (
                <>
                  <p className="font-display text-4xl font-extrabold tabular-nums text-foreground">{formatGd(circle.paidGd, decimals)} G$</p>
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                    {paidCount} of {CIRCLE_SIZE} members paid · {potText} when full
                  </p>
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-muted" role="presentation">
                    <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: (paidCount / CIRCLE_SIZE) * 100 + "%" }} />
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-3xl">
            <CardHeader className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 font-display text-base">
                <span className="grid size-9 place-items-center rounded-xl bg-accent/10 text-accent">
                  <Receipt className="size-5" aria-hidden />
                </span>
                Weeks completed
              </CardTitle>
              <RefreshButton read={live.read} label="Refresh weeks" />
            </CardHeader>
            <CardContent>
              {loading || !circle ? (
                <Skeleton className="h-9 w-16" />
              ) : (
                <>
                  <p className="font-display text-3xl font-extrabold tabular-nums text-foreground">{circle.weeksCompleted}</p>
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">{formatGd(circle.totalPaidOutGd, decimals)} G$ paid out so far</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-3xl">
            <CardHeader className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 font-display text-base">
                <span className="grid size-9 place-items-center rounded-xl bg-accent/10 text-accent">
                  <Sun className="size-5" aria-hidden />
                </span>
                Next to receive
              </CardTitle>
              <RefreshButton read={live.read} label="Refresh next member" />
            </CardHeader>
            <CardContent>
              {loading || !circle ? (
                <Skeleton className="h-9 w-28" />
              ) : nextLabel ? (
                <>
                  <p className="truncate font-display text-2xl font-extrabold text-foreground">{nextLabel}</p>
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">Week {circle.week} · {potText}</p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Nobody yet. The first member to join gets the first pot.</p>
              )}
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-5" aria-label="Pay in and pay out">
          <Card className="rounded-3xl lg:col-span-3">
            <CardHeader className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 font-display text-lg">
                <span className="grid size-9 place-items-center rounded-xl bg-accent/10 text-accent">
                  <HandCoins className="size-5" aria-hidden />
                </span>
                Pay in for Friday
              </CardTitle>
              <RefreshButton read={live.read} label="Refresh pay" />
            </CardHeader>
            <CardContent className="space-y-4">
              <Label htmlFor="deposit">Amount</Label>
              <input
                id="deposit"
                value={deployed && circle ? depositText : "50 G$"}
                readOnly
                className="h-11 w-full rounded-md border border-border bg-muted px-3 text-sm font-medium tabular-nums text-foreground outline-none"
              />
              <Button type="button" variant="accent" size="lg" className="h-11 w-full sm:w-auto" disabled={!deployed || loading || tx.pending || !circle || !account || !mySeat || iPaid || !circle.isFull} onClick={() => void pay()}>
                {tx.pending ? "Confirming…" : deployed && circle ? "Pay " + depositText : "Pay 50 G$"}
              </Button>
              {!deployed ? (
                <Notice tone="info" title="Deploy the circle to go live">
                  Payments are off until the SavingsCircle contract is deployed and validated. No payments yet.
                </Notice>
              ) : circleLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h11 w-full" />
                </div>
              ) : !circle ? (
                <Notice tone="danger" title="Could not read the circle">
                  {live.error ?? "The circle contract did not answer."}
                </Notice>
              ) : !account ? (
                <Notice tone="info" title="Connect your wallet to pay in">
                  Connect a wallet to pay {depositText} in G$ for Friday.
                </Notice>
              ) : !mySeat ? (
                <Notice tone="info" title="This wallet is not a member yet" action={<Link to="/members" className="text-accent underline underline-offset-4">Join the circle</Link>}>
                  Take a seat on the Members page, then come back to pay in.
                </Notice>
              ) : iPaid ? (
                <Notice tone="success" title={"You have already paid for week " + circle.week}>
                  Your {depositText} is in the pot. Come back next Friday for week {circle.week + 1}.
                </Notice>
              ) : !circle.isFull ? (
                <Notice tone="info" title="The circle is not full yet">
                  All 12 seats must be filled before the first Friday payment is collected.
                </Notice>
              ) : (
                <p className="text-xs text-muted-foreground">One tap sends the G$ with transferAndCall, straight into the circle contract.</p>
              )}

              {notice && <Notice tone={notice.tone} title={notice.tone === "success" ? "Done" : "Not done"}>{notice.text}</Notice>}

              <div className="rounded-2xl border border-border bg-muted/60 p-4">
                <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Hourglass className="size-4 text-accent" aria-hidden />
                  The pot goes out only after all {CIRCLE_SIZE} members have paid that week
                </p>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {!deployed ? "0 of " + CIRCLE_SIZE + " paid" : loading || !circle ? "…" : paidCount + " of " + CIRCLE_SIZE + " paid"}
                </p>
                <Button
                  type="button"
                  size="lg"
                  className="mt-4 h-11 w-full sm:w-auto"
                  disabled={!deployed || !allPaid || tx.pending}
                  onClick={() => void release()}
                  title={allPaid ? undefined : "Available once all 12 seats are filled and paid"}
                >
                  <Sparkles className="size-4" aria-hidden />
                  {tx.pending ? "Releasing…" : allPaid && mySeat ? "Take the " + potText + " pot" : "Close the week and pay out"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl lg:col-span-2">
            <CardHeader className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 font-display text-lg">
                <span className="grid size-9 place-items-center rounded-xl bg-accent/10 text-accent">
                  <Users className="size-5" aria-hidden />
                </span>
                Recent activity
              </CardTitle>
              <RefreshButton read={live.read} label="Refresh activity" />
            </CardHeader>
            <CardContent>
              {deployed && circleLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : !circle || circle.activity.length === 0 ? (
                <p className="text-sm text-muted-foreground">No payments yet. Be the first to pay in for Friday.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {circle.activity.map((a) => (
                    <li key={a.key} className="flex items-start justify-between gap-3 py-2.5">
                      <p className="text-sm text-foreground">{a.label}</p>
                      <Badge tone={a.kind === "payout" ? "success" : "default"} className="shrink-0 tabular-nums">{a.amount}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>

        <section aria-label="The twelve seats" className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-foreground">The twelve seats</h2>
              <p className="mt-1 text-sm text-muted-foreground">Seats fill in joining order. The halo marks whose turn the pot is.</p>
            </div>
            <RefreshButton read={live.read} label="Refresh seats" />
          </div>
          {deployed && circleLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : (
            <SeatRing
              seats={(circle?.seats ?? Array.from({ length: CIRCLE_SIZE }, (_, i) => ({ seat: i + 1, address: null, name: null, paid: false, isNext: false, isMine: false, hasHadTurn: false }))).map((s) => ({
                seat: s.seat,
                key: s.address,
                name: s.name ?? (s.address ? shortAddress(s.address) : null),
                paid: s.paid,
                isNext: s.isNext,
                isMine: s.isMine,
                hasHadTurn: s.hasHadTurn,
              }))}
              week={circle?.week ?? 1}
              allPaid={allPaid}
              nextName={nextLabel}
            />
          )}
          <p className="mt-5 text-sm text-muted-foreground">
            Missing someone?{" "}
            <Link to="/members" className="text-accent underline underline-offset-4 hover:text-accent/80">
              See the rotation order on the Members page
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}

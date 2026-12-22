import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { HandCoins, Hourglass, PiggyBank, Receipt, Sparkles, Sun, Users } from "lucide-react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Label } from "../components/ui/label";
import { Notice } from "../components/ui/notice";
import { RefreshButton } from "../components/ui/refresh-button";
import { Select } from "../components/ui/select";
import { Skeleton } from "../components/ui/skeleton";
import { SeatRing } from "../components/SeatRing";
import { errorMessage } from "../lib/format";
import { CIRCLE_SIZE, DEPOSIT_G, POT_G, ROUND_G } from "../lib/circleConfig";
import { useCircle } from "../lib/useCircle";

export default function Home() {
  const circle = useCircle();
  const [who, setWho] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState<"pay" | "close" | null>(null);

  const unpaid = useMemo(() => circle.seats.filter((s) => s.name !== null && !s.paid), [circle.seats]);

  // Keep the payer picker on someone who still owes this week.
  useEffect(() => {
    if (unpaid.length === 0) {
      if (who !== "") setWho("");
      return;
    }
    if (!unpaid.some((s) => s.name === who)) {
      setWho((unpaid.find((s) => s.isMine)?.name ?? unpaid[0].name) as string);
    }
  }, [unpaid, who]);

  useEffect(() => {
    document.title = "Sunrise Circle · weekly G$ savings circle";
  }, []);

  async function pay() {
    const seat = unpaid.find((s) => s.name === who);
    if (!seat) return;
    setNotice(null);
    setBusy("pay");
    try {
      await circle.payIn(seat.seat);
      circle.rememberMine(seat.seat);
      setNotice({ tone: "success", text: seat.name + " paid " + DEPOSIT_G + " G$ for Friday of week " + circle.week + "." });
    } catch (e) {
      setNotice({ tone: "danger", text: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  async function closeWeek() {
    if (!circle.nextName) return;
    setNotice(null);
    setBusy("close");
    try {
      const name = circle.nextName;
      const week = circle.week;
      await circle.closeWeek();
      setNotice({ tone: "success", text: "Pot of " + POT_G + " G$ sent to " + name + " for week " + week + "." });
    } catch (e) {
      setNotice({ tone: "danger", text: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  const loading = circle.loading;
  const error = circle.error;

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-accent/10 via-background to-background">
        <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pb-14 sm:pt-12">
          <Notice tone="info" className="mb-6 bg-card/80">
            Demo mode: payments are recorded in this browser only. No G$ moves yet.
          </Notice>
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-card px-3 py-1 text-xs font-medium text-accent">
              <Sun className="size-3.5" aria-hidden />
              Week {circle.week} · Friday pot
            </span>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-6xl">
              12 members, 50 G$ every Friday, one pot each week
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
              {circle.nextName
                ? "This week's " + POT_G + " G$ pot goes to " + circle.nextName + " as soon as all 12 members have paid in."
                : "Join the circle to take a seat. Once all 12 seats are filled and everyone has paid, the pot goes out."}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        {error && (
          <Notice tone="danger" title="Could not load the circle" action={<RefreshButton />}>
            {error}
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
              <RefreshButton read={circle.reads.payments} label="Refresh pot" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-10 w-40" />
              ) : (
                <>
                  <p className="font-display text-4xl font-extrabold tabular-nums text-foreground">{circle.paidCount * DEPOSIT_G} G$</p>
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                    {circle.paidCount} of {CIRCLE_SIZE} members paid · {POT_G} G$ when full
                  </p>
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-muted" role="presentation">
                    <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: (circle.paidCount / CIRCLE_SIZE) * 100 + "%" }} />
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
              <RefreshButton read={circle.reads.payouts} label="Refresh weeks" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-9 w-16" />
              ) : (
                <>
                  <p className="font-display text-3xl font-extrabold tabular-nums text-foreground">{circle.weeksCompleted}</p>
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">{ROUND_G} G$ paid out so far</p>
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
              <RefreshButton read={circle.reads.members} label="Refresh next member" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-9 w-28" />
              ) : circle.nextName ? (
                <>
                  <p className="truncate font-display text-2xl font-extrabold text-foreground">{circle.nextName}</p>
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">Week {circle.week} · {POT_G} G$</p>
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
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                </div>
              ) : circle.seats.every((s) => s.name === null) ? (
                <Notice tone="info" title="No members yet" action={<Link to="/members" className="text-accent underline underline-offset-4">Join</Link>}>
                  Add your name to take seat 1, then come back to pay in.
                </Notice>
              ) : unpaid.length === 0 ? (
                <Notice tone="success" title={"Everyone has paid for week " + circle.week}>
                  The {POT_G} G$ pot is ready. Close the week below to send it to {circle.nextName}.
                </Notice>
              ) : (
                <form
                  className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (busy !== "pay") void pay();
                  }}
                >
                  <div className="grid gap-1.5">
                    <Label htmlFor="deposit">Amount</Label>
                    <input
                      id="deposit"
                      value={DEPOSIT_G + " G$"}
                      readOnly
                      className="h-11 w-full rounded-md border border-border bg-muted px-3 text-sm font-medium tabular-nums text-foreground outline-none"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="payer">Who is paying</Label>
                    <Select id="payer" className="h-11" value={who} onChange={(e) => setWho(e.target.value)}>
                      {unpaid.map((s) => (
                        <option key={s.seat} value={s.name as string}>
                          Seat {s.seat} · {s.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button type="submit" variant="accent" size="lg" className="h-11" disabled={busy === "pay"}>
                    {busy === "pay" ? "Recording…" : "Pay " + DEPOSIT_G + " G$"}
                  </Button>
                </form>
              )}

              {notice && <Notice tone={notice.tone} title={notice.tone === "success" ? "Payment recorded" : "Not recorded"}>{notice.text}</Notice>}

              <div className="rounded-2xl border border-border bg-muted/60 p-4">
                <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Hourglass className="size-4 text-accent" aria-hidden />
                  The pot goes out only after all {CIRCLE_SIZE} members have paid that week
                </p>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {loading ? "…" : circle.paidCount + " of " + CIRCLE_SIZE + " paid" + (circle.whoHasNotPaid.length ? " · still waiting on " + circle.whoHasNotPaid.slice(0, 3).join(", ") + (circle.whoHasNotPaid.length > 3 ? " and " + (circle.whoHasNotPaid.length - 3) + " more" : "") : "")}
                </p>
                <Button
                  type="button"
                  size="lg"
                  className="mt-4 h-11 w-full sm:w-auto"
                  disabled={!circle.allPaid || busy !== null}
                  onClick={() => void closeWeek()}
                  title={circle.allPaid ? undefined : "Available once all 12 seats are filled and paid"}
                >
                  <Sparkles className="size-4" aria-hidden />
                  {busy === "close" ? "Paying out…" : "Close the week and pay out"}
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
              <RefreshButton />
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : circle.activity.length === 0 ? (
                <p className="text-sm text-muted-foreground">No payments yet. Be the first to pay in for Friday.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {circle.activity.map((a) => (
                    <li key={a.key} className="flex items-start justify-between gap-3 py-2.5">
                      <p className="text-sm text-foreground">{a.label}</p>
                      {a.amount !== undefined && <Badge tone={a.kind === "payout" ? "success" : "default"} className="shrink-0 tabular-nums">{a.amount} G$</Badge>}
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
            <RefreshButton read={circle.reads.members} label="Refresh seats" />
          </div>
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : (
            <SeatRing seats={circle.seats} week={circle.week} allPaid={circle.allPaid} nextName={circle.nextName} />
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

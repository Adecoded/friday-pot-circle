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
import { useDbSession } from "../lib/useDb";
import { errorMessage } from "../lib/format";
import { CIRCLE_SIZE, DEPOSIT_G, POT_G } from "../lib/circleConfig";
import { useCircle } from "../lib/useCircle";

export default function Members() {
  const circle = useCircle();
  const session = useDbSession();
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  useEffect(() => {
    document.title = "Members · Sunrise Circle";
  }, []);

  const trimmed = name.trim();
  const full = circle.seats.every((s) => s.name !== null);
  const duplicate = circle.seats.some((s) => (s.name ?? "").toLowerCase() === trimmed.toLowerCase() && trimmed !== "");
  const nameError = trimmed === "" ? "Add your name so the circle knows who paid." : duplicate ? "Someone with that name already has a seat." : null;

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (nameError || full) return;
    setNotice(null);
    setBusy(true);
    try {
      await circle.join(trimmed);
      setNotice({ tone: "success", text: trimmed + " took the next open seat. Pay in for Friday on the Circle page." });
      setName("");
      setTouched(false);
    } catch (err) {
      setNotice({ tone: "danger", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    setResetting(true);
    setNotice(null);
    try {
      await circle.reset();
      setNotice({ tone: "success", text: "Demo circle cleared. Add a name to start again from seat 1." });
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
            {circle.filledSeats} of {CIRCLE_SIZE} seats taken
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">Members and rotation order</h1>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-muted-foreground">
            Seats fill in the order people join. Each Friday every member pays {DEPOSIT_G} G$, and the {POT_G} G$ pot goes to the next member in the queue.
          </p>
        </div>
        <RefreshButton />
      </header>

      {circle.error && (
        <Notice tone="danger" title="Could not load the members" className="mt-6">
          {circle.error}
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
              {circle.loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                </div>
              ) : full ? (
                <Notice tone="info" title="The circle is full">
                  All {CIRCLE_SIZE} seats are taken. The circle is full.
                </Notice>
              ) : (
                <form className="space-y-3" onSubmit={join} noValidate>
                  <div className="grid gap-1.5">
                    <Label htmlFor="memberName">Your name</Label>
                    <Input
                      id="memberName"
                      className="h-11"
                      placeholder="e.g. Amaka O."
                      value={name}
                      maxLength={40}
                      autoComplete="name"
                      aria-invalid={touched && nameError ? true : undefined}
                      aria-describedby={touched && nameError ? "memberName-error" : undefined}
                      onChange={(e) => setName(e.target.value)}
                      onBlur={() => setTouched(true)}
                    />
                    {touched && nameError && (
                      <p id="memberName-error" className="text-xs text-danger">
                        {nameError}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">Everyone in the circle sees this name and it stays on this browser in the demo.</p>
                  </div>
                  <Button type="submit" variant="accent" size="lg" className="h-11 w-full" disabled={busy}>
                    {busy ? "Joining…" : "Join the circle"}
                  </Button>
                </form>
              )}
              {notice && <Notice tone={notice.tone} title={notice.tone === "success" ? "Seat saved" : "Not saved"}>{notice.text}</Notice>}
              {circle.myName && (
                <p className="text-sm text-muted-foreground">
                  You are in as <span className="font-medium text-foreground">{circle.myName}</span>.{" "}
                  <Link to="/" className="text-accent underline underline-offset-4 hover:text-accent/80">
                    Pay in for Friday
                  </Link>
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-3xl bg-muted/60">
            <CardHeader>
              <CardTitle className="font-display text-base">How the rotation works</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Turn 1 goes to the first member who joined. After they take the pot they move to the back of the queue, so everyone takes one {POT_G} G$ pot in a full round of {CIRCLE_SIZE} weeks.
              </p>
              {circle.nextName && (
                <p className="mt-3 flex items-center gap-2 text-sm font-medium text-accent">
                  <Sun className="size-4" aria-hidden />
                  Next for the pot: {circle.nextName}
                </p>
              )}
            </CardContent>
          </Card>

          {session.signedIn && session.isOwner && (
            <Card className="rounded-3xl">
              <CardHeader>
                <CardTitle className="font-display text-base">Demo settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Clear the saved demo circle to start a fresh round. This deletes the members, payments and payouts stored for this demo.
                </p>
                <Button type="button" variant="outline" size="lg" className="h-11 w-full" disabled={resetting} onClick={() => void reset()}>
                  <RotateCcw className="size-4" aria-hidden />
                  {resetting ? "Clearing…" : "Reset demo circle"}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="rounded-3xl lg:col-span-3">
          <CardHeader className="flex items-center justify-between gap-3">
            <CardTitle className="font-display text-lg">Seats in joining order</CardTitle>
            <RefreshButton read={circle.reads.members} label="Refresh member list" />
          </CardHeader>
          <CardContent>
            {circle.loading ? (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-2xl" />
                ))}
              </div>
            ) : circle.filledSeats === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center">
                <p className="text-base font-medium text-foreground">No members yet. Add your name to take seat 1.</p>
                <p className="mt-1 text-sm text-muted-foreground">Seats fill in the order people join, and that order sets who takes the pot first.</p>
              </div>
            ) : (
              <ol className="space-y-2">
                {circle.seats.map((s) => (
                  <li
                    key={s.seat}
                    className={"flex flex-wrap items-center gap-3 rounded-2xl border p-3 " + (s.isNext && s.name ? "border-accent bg-accent/5" : "border-border")}
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/10 text-sm font-semibold tabular-nums text-accent">{s.seat}</span>
                    <div className="min-w-0 flex-1">
                      <p className={"truncate font-medium " + (s.name ? "text-foreground" : "text-muted-foreground")}>{s.name ?? "Open seat"}</p>
                      {s.name && (
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          {s.paid ? "Paid this week" : "Still to pay this week"} · {POT_G} G$ taken on turn {s.seat}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {s.isMine && s.name && <Badge tone="default">This is you</Badge>}
                      {s.isNext && s.name && <Badge tone="warning">Next for the pot</Badge>}
                      {s.name && <Badge tone={s.paid ? "success" : "default"}>{s.paid ? "Paid" : "Waiting"}</Badge>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

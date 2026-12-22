import { useEffect } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, Hourglass, Repeat } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../components/ui/accordion";
import { Notice } from "../components/ui/notice";
import { CIRCLE_SIZE, DEPOSIT_G, POT_G, ROUND_G } from "../lib/circleConfig";

const steps = [
  {
    icon: CalendarCheck,
    title: "Pay in every Friday",
    body: "Each member pays " + DEPOSIT_G + " G$ from their own wallet every Friday. The circle contract tracks who has paid for the week.",
  },
  {
    icon: Hourglass,
    title: "The pot waits",
    body: "Nothing goes out until after all " + CIRCLE_SIZE + " members have paid that week. The pot builds to " + POT_G + " G$ and only then is it released.",
  },
  {
    icon: Repeat,
    title: "The pot rotates",
    body: "One member takes the pot each week, in the order people joined. After their turn they go to the back of the queue. " + CIRCLE_SIZE + " weeks makes a full round.",
  },
];

const questions = [
  {
    q: "What if someone misses a Friday?",
    a: "The pot simply waits. It only goes out after all " + CIRCLE_SIZE + " members have paid for that week, so nobody loses their turn and nobody gets paid short.",
  },
  {
    q: "Does the circle hold my G$?",
    a: "Yes, for a short while. The contract holds the week's contributions in G$ and pays the whole " + POT_G + " G$ pot, only once, to the member whose turn it is, after all " + CIRCLE_SIZE + " members have paid that week.",
  },
  {
    q: "What happens after week " + CIRCLE_SIZE + "?",
    a: "Everyone has had one turn and one pot, so the round is complete. Start another round to keep saving with the same group.",
  },
  {
    q: "Who decides the order?",
    a: "The order members join. Seat 1 takes the first pot, seat 2 the next, and so on, which keeps it fair without anyone choosing.",
  },
];

export default function HowItWorks() {
  useEffect(() => {
    document.title = "How it works · Sunrise Circle";
  }, []);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-accent/10 via-background to-background">
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-card px-3 py-1 text-xs font-medium text-accent">
            The rules, in plain words
          </span>
          <h1 className="mt-4 max-w-2xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-5xl">
            How the Sunrise Circle works
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
            An ajo you can see: twelve people, one fixed Friday amount, and a pot that goes out only when everybody has paid.
          </p>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl space-y-10 px-4 py-10 sm:px-6 sm:py-16">
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => {
            const Icon = s.icon;
            return (
              <li key={s.title} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-accent/10 text-accent">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="font-display text-sm font-bold uppercase tracking-[0.18em] text-muted-foreground tabular-nums">Step {i + 1}</span>
                </div>
                <h2 className="mt-4 font-display text-xl font-bold tracking-tight text-foreground">{s.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </li>
            );
          })}
        </ol>

        <section className="rounded-3xl bg-primary px-6 py-10 text-primary-foreground sm:px-10 sm:py-14">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/60">The maths</p>
          <p className="mt-3 max-w-3xl font-display text-2xl font-extrabold leading-snug tracking-tight tabular-nums sm:text-4xl">
            {CIRCLE_SIZE} members × {DEPOSIT_G} G$ = {POT_G} G$ a week, {ROUND_G} G$ a full round.
          </p>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-primary-foreground/75">
            Everyone pays the same amount, everyone takes the same pot once. The circle moves money forward in time, without interest and without a middleman.
          </p>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Questions members ask</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Short answers to the things people check before they join a circle.
            </p>
          </div>
          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <Accordion type="single" defaultValue="q0">
              {questions.map((item, i) => (
                <AccordionItem key={item.q} value={"q" + i} className="last:border-b-0">
                  <AccordionTrigger>{item.q}</AccordionTrigger>
                  <AccordionContent>{item.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <Notice tone="warning" title="Real G$ on Celo">
          Payments are real G$ on Celo once the owner deploys the circle contract, and the pot is paid on-chain. Nothing moves before the circle is deployed.
        </Notice>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/"
            className="inline-flex h-11 items-center justify-center rounded-md bg-accent px-6 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
          >
            Back to the circle
          </Link>
          <Link
            to="/members"
            className="inline-flex h-11 items-center justify-center rounded-md border border-border bg-background px-6 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            See the members
          </Link>
        </div>
      </div>
    </div>
  );
}

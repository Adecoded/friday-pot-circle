import { Check, Sun } from "lucide-react";
import type { SeatView } from "../lib/useCircle";
import { cn } from "../lib/utils";

/**
 * The twelve seats of the circle. On wide screens they sit round a ring with the pot in the middle;
 * on a phone they read as a tidy two-column list of the same seats.
 */
export function SeatRing({
  seats,
  week,
  allPaid,
  nextName,
}: {
  seats: SeatView[];
  week: number;
  allPaid: boolean;
  nextName: string | null;
}) {
  return (
    <div>
      {/* Phone: a two-column list of seats */}
      <ul className="grid grid-cols-2 gap-3 sm:hidden">
        {seats.map((s) => (
          <li
            key={s.seat}
            className={cn(
              "rounded-2xl border p-3",
              s.isNext ? "border-accent bg-accent/5 ring-2 ring-accent/30" : "border-border bg-background",
              s.name === null && "border-dashed bg-muted/60",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium tabular-nums text-muted-foreground">Seat {s.seat}</span>
              {s.paid ? (
                <span className="grid size-5 place-items-center rounded-full bg-success text-primary-foreground">
                  <Check className="size-3" aria-hidden />
                </span>
              ) : s.isNext && s.name !== null ? (
                <Sun className="size-4 text-accent" aria-hidden />
              ) : null}
            </div>
            <p className={cn("mt-1 truncate text-sm font-medium", s.name === null ? "text-muted-foreground" : "text-foreground")}>
              {s.name ?? "Open seat"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{s.name === null ? "Join to fill it" : s.paid ? "Paid this week" : "Waiting to pay"}</p>
          </li>
        ))}
      </ul>

      {/* Wider screens: the ring */}
      <div className="hidden sm:block">
        <div className="relative mx-auto aspect-square w-full max-w-[30rem]">
          <div
            className={cn(
              "absolute inset-[22%] grid place-items-center rounded-full border text-center",
              allPaid ? "border-accent bg-accent text-accent-foreground" : "border-accent/30 bg-accent/5 text-foreground",
            )}
          >
            <div className="px-6">
              <p className="text-xs font-medium uppercase tracking-wider opacity-80">Week {week}</p>
              <p className="font-display text-2xl font-extrabold leading-tight">{allPaid ? "Pot is ready" : "Pot this week"}</p>
              <p className="mt-1 text-sm opacity-90">{nextName ? "Goes to " + nextName : "Fill the seats to start"}</p>
            </div>
          </div>
          {seats.map((s, i) => {
            const angle = (i / seats.length) * Math.PI * 2 - Math.PI / 2;
            const left = 50 + 43 * Math.cos(angle);
            const top = 50 + 43 * Math.sin(angle);
            return (
              <div
                key={s.seat}
                className="absolute w-24 -translate-x-1/2 -translate-y-1/2"
                style={{ left: left + "%", top: top + "%" }}
              >
                <div
                  className={cn(
                    "flex flex-col items-center rounded-2xl border px-2 py-2 text-center shadow-sm",
                    s.isNext ? "border-accent bg-accent/10 ring-2 ring-accent/40" : "border-border bg-background",
                    s.name === null && "border-dashed bg-muted/60 shadow-none",
                  )}
                >
                  <span className="grid size-7 place-items-center rounded-full bg-muted text-[11px] font-semibold tabular-nums text-muted-foreground">
                    {s.seat}
                  </span>
                  <p className={cn("mt-1 w-full truncate text-xs font-medium", s.name === null ? "text-muted-foreground" : "text-foreground")}>
                    {s.name ?? "Open seat"}
                  </p>
                  {s.paid ? (
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-success">
                      <Check className="size-3" aria-hidden />
                      Paid
                    </span>
                  ) : s.isNext && s.name !== null ? (
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-accent">
                      <Sun className="size-3" aria-hidden />
                      Next
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

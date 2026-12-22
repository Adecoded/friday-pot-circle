import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Sunrise } from "lucide-react";
import { ConnectButton } from "./ConnectButton";
import { MiniFooter } from "../minipay/MiniFooter";
import { cn } from "../lib/utils";
import { useWallet } from "../lib/useWallet";
import { useGdBalance } from "../lib/goodbuild/gooddollar";

const links = [
  { to: "/", label: "Circle", end: true },
  { to: "/members", label: "Members", end: false },
  { to: "/how-it-works", label: "How it works", end: false },
];

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    "rounded-full px-3 py-2 text-sm transition-colors",
    isActive ? "bg-accent/10 font-medium text-accent" : "text-muted-foreground hover:bg-muted hover:text-foreground",
  );
}

/** Top bar, page outlet and footer shared by every page. */
export default function Layout() {
  const location = useLocation();
  const { account } = useWallet();
  const gd = useGdBalance();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5" aria-label="Sunrise Circle home">
            <span className="grid size-9 place-items-center rounded-xl bg-accent/10 text-accent">
              <Sunrise className="size-5" aria-hidden />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-foreground">Sunrise Circle</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={navClass}>
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {account && gd.available && (
              <span className="hidden rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium tabular-nums text-muted-foreground sm:inline-block">
                Your G$:{" "}
                <span className="text-foreground">{gd.loading && gd.formatted === null ? "…" : gd.formatted ?? "0"}</span>
              </span>
            )}
            <ConnectButton />
          </div>
        </div>

        <nav className="border-t border-border bg-background/95 px-4 pb-3 pt-2 sm:px-6 md:hidden" aria-label="Sections">
          <div className="flex items-center gap-1 overflow-x-auto">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={navClass}>
                {l.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-border bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="max-w-sm text-sm text-muted-foreground">
            Sunrise Circle: 12 neighbours, 50 G$ every Friday, one 600 G$ pot each week. Payments are G$ on Celo once the circle contract is deployed.
          </p>
          <div className="flex items-center gap-5 text-sm">
            <Link to="/how-it-works" className="text-accent underline underline-offset-4 hover:text-accent/80">
              How it works
            </Link>
            <Link to="/members" className="text-accent underline underline-offset-4 hover:text-accent/80">
              Members
            </Link>
          </div>
        </div>
      </footer>

      <MiniFooter />
    </div>
  );
}

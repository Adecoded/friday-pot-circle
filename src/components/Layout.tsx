import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Menu, Sunrise } from "lucide-react";
import { ConnectButton } from "./ConnectButton";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet";
import { cn } from "../lib/utils";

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
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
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
            <div className="hidden md:block">
              <ConnectButton />
            </div>
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label="Menu"
                  className="grid size-10 place-items-center rounded-xl border border-border bg-card text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/40 md:hidden"
                >
                  <Menu className="size-5" aria-hidden />
                </button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>Menu</SheetTitle>
                </SheetHeader>
                <nav className="mt-4 flex flex-col" aria-label="Main">
                  {links.map((l) => (
                    <SheetClose asChild key={l.to}>
                      <Link
                        to={l.to}
                        className={cn(
                          "rounded-xl px-3 py-3 text-base",
                          location.pathname === l.to ? "bg-accent/10 font-medium text-accent" : "text-foreground hover:bg-muted",
                        )}
                      >
                        {l.label}
                      </Link>
                    </SheetClose>
                  ))}
                </nav>
                <div className="mt-6 border-t border-border pt-4">
                  <p className="mb-2 text-xs text-muted-foreground">A wallet isn't needed for this demo version.</p>
                  <ConnectButton />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-border bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="max-w-sm text-sm text-muted-foreground">
            Sunrise Circle: 12 neighbours, 50 G$ every Friday, one 600 G$ pot each week. This build is a demo, so no real G$ moves.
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
    </div>
  );
}

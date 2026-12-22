import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Sun } from "lucide-react";

export default function NotFound() {
  useEffect(() => {
    document.title = "Page not found · Sunrise Circle";
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-20 text-center sm:px-6">
      <span className="grid size-14 place-items-center rounded-2xl bg-accent/10 text-accent">
        <Sun className="size-7" aria-hidden />
      </span>
      <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-foreground">This page isn't part of the circle.</h1>
      <p className="mt-3 max-w-md text-base leading-relaxed text-muted-foreground">
        The link may be old or mistyped. Head back to the circle to see this week's pot and who has paid.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex h-11 items-center justify-center rounded-md bg-accent px-6 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
      >
        Back to the circle
      </Link>
    </div>
  );
}

import { Link } from "react-router-dom";
import { buttonClass } from "../components/ui";
import { useTitle } from "../lib/title";

export function NotFoundPage() {
  useTitle("Page not found");
  return (
    <div className="py-16">
      <h1 className="text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-2 text-ink-soft">The link may be old, or the address has a typo.</p>
      <Link to="/" className={buttonClass("primary", "mt-6")}>
        Go to your projects
      </Link>
    </div>
  );
}

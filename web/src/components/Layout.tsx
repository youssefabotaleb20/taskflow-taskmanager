import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { cx } from "../lib/cx";
import { PortfolioCredit } from "./PortfolioNotice";
import { Avatar, Button } from "./ui";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5 text-lg font-bold tracking-tight", className)}>
      <img src="/favicon.svg" alt="" className="size-8" />
      TaskFlow
    </span>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="bg-ink text-white">
        <div className="mx-auto flex h-15 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="TaskFlow home" className="rounded-md focus-visible:outline-white">
            <Logo />
          </Link>
          {user && (
            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
                <Avatar user={user} />
                <span className="max-w-48 truncate">{user.name}</span>
              </span>
              <Button
                variant="ghost"
                className="text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-white"
                onClick={() => void logout()}
              >
                Log out
              </Button>
            </div>
          )}
        </div>
      </header>
      {user?.demoExpiresAt && (
        <p className="bg-progress/25 px-4 py-2 text-center text-sm font-medium text-balance">
          You're in a private demo. Change anything you like; it's deleted after 24 hours.
        </p>
      )}
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 sm:py-10">
        <Outlet />
      </main>
      <footer className="mx-auto w-full max-w-7xl px-4 pb-6 text-sm text-ink-soft sm:px-6">
        <PortfolioCredit />
      </footer>
    </div>
  );
}

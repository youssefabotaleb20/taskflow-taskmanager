import { useEffect, useState } from "react";
import { Button, buttonClass } from "./ui";
import { Modal } from "./Modal";

const PORTFOLIO_URL = "https://youssefabotaleb20.github.io/Portfolio/";
const SEEN_KEY = "taskflow.noticeSeen";

function alreadySeen() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

/** Tells visitors this is a portfolio project. Shown once per browser session. */
export function PortfolioNotice() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (alreadySeen()) return;
    const timer = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(timer);
  }, []);

  if (!open) return null;

  function dismiss() {
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Storage can be blocked; the notice then shows again on the next load.
    }
    setOpen(false);
  }

  return (
    <Modal labelledBy="portfolio-notice-title" variant="center" onClose={dismiss}>
      {(close) => (
        <div>
          <div className="flex h-2" aria-hidden="true">
            <span className="flex-1 bg-todo" />
            <span className="flex-1 bg-progress" />
            <span className="flex-1 bg-done" />
          </div>
          <div className="p-6 sm:p-9">
            <h2 id="portfolio-notice-title" className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
              This is a portfolio project
            </h2>
            <p className="mt-4 leading-relaxed text-ink-soft">
              I built TaskFlow to show my full-stack work: a React app, a REST API and a database. It isn't a commercial
              product.
            </p>
            <p className="mt-3 leading-relaxed text-ink-soft">
              Everything here works, and what you type is saved. Please don't enter anything private, and use a password
              you don't use elsewhere.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button onClick={close} className="flex-1 py-2.5">
                Explore the demo
              </Button>
              <a
                href={PORTFOLIO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass("secondary", "flex-1 py-2.5")}
              >
                View my portfolio
              </a>
            </div>
            <p className="mt-6 text-sm text-ink-soft">Designed and developed by Youssef Abotaleb</p>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** The permanent, quieter version of the notice, for the bottom of every page. */
export function PortfolioCredit({ className }: { className?: string }) {
  return (
    <p className={className}>
      A portfolio project by{" "}
      <a href={PORTFOLIO_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-3">
        Youssef Abotaleb
      </a>
      , not a commercial product.
    </p>
  );
}

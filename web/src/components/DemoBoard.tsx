import { useEffect, useState } from "react";
import { cx } from "../lib/cx";
import { prefersReducedMotion, useFlip } from "../lib/motion";
import { STATUSES, STATUS_LABELS, type TaskStatus } from "../lib/types";
import { DoneCheck, STATUS_COLORS } from "./ui";

const START: { id: string; title: string; status: TaskStatus }[] = [
  { id: "copy", title: "Write homepage copy", status: "in_progress" },
  { id: "pricing", title: "Design pricing page", status: "in_progress" },
  { id: "images", title: "Compress images", status: "todo" },
  { id: "analytics", title: "Set up analytics", status: "todo" },
  { id: "launch", title: "Send launch email", status: "todo" },
];
// The moves that play on load, as card ids. It stops after these, leaving a board to play with.
const SCRIPT = ["copy", "images", "pricing", "analytics"];

/** A small working board beside the login form. It plays a few moves, then cards move when pressed. */
export function DemoBoard() {
  const [cards, setCards] = useState(START);
  const [step, setStep] = useState(0);
  const boardRef = useFlip<HTMLDivElement>();

  function advance(id: string) {
    setCards((prev) => {
      const card = prev.find((c) => c.id === id)!;
      const status = STATUSES[(STATUSES.indexOf(card.status) + 1) % STATUSES.length];
      return [{ ...card, status }, ...prev.filter((c) => c.id !== id)];
    });
  }

  useEffect(() => {
    if (step >= SCRIPT.length || prefersReducedMotion()) return;
    const timer = setInterval(
      () => {
        // Hold the moves while the portfolio notice covers the board.
        if (document.querySelector("dialog[open]")) return;
        advance(SCRIPT[step]);
        setStep(step + 1);
      },
      step === 0 ? 1300 : 950,
    );
    return () => clearInterval(timer);
  }, [step]);

  return (
    <div>
      <div ref={boardRef} className="relative grid grid-cols-3 gap-2 sm:gap-3">
        {STATUSES.map((status) => (
          <div key={status} className="min-h-72 rounded-md bg-white/6 p-1.5 sm:p-2.5">
            <p className="mb-2.5 flex items-center gap-2 text-xs font-medium text-white/85 sm:text-sm">
              <span className={cx("h-3.5 w-1.5 rounded-xs", STATUS_COLORS[status])} aria-hidden="true" />
              {STATUS_LABELS[status]}
            </p>
            <ul className="space-y-2">
              {cards
                .filter((c) => c.status === status)
                .map((card) => (
                  <li key={card.id} data-flip={card.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setStep(SCRIPT.length);
                        advance(card.id);
                      }}
                      className="flex w-full cursor-pointer items-start gap-1.5 rounded-md bg-white p-2 text-left text-xs leading-snug font-medium text-ink transition-shadow hover:shadow-lg focus-visible:outline-white sm:p-2.5 sm:text-sm"
                    >
                      {status === "done" && <DoneCheck className="mt-px" />}
                      <span className="min-w-0">{card.title}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-white/75">Try it: press a card to move it along.</p>
    </div>
  );
}

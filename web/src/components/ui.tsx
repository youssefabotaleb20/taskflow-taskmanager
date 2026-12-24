import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { PRIORITY_LABELS, STATUSES, STATUS_LABELS, type TaskPriority, type TaskStatus, type User } from "../lib/types";
import { cx } from "../lib/cx";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

/* eslint-disable react-refresh/only-export-components */
export const STATUS_COLORS: Record<TaskStatus, string> = {
  todo: "bg-todo",
  in_progress: "bg-progress",
  done: "bg-done",
};

/** Button styling, also usable on links. */
export function buttonClass(variant: ButtonVariant = "primary", className?: string) {
  const styles = {
    primary: "bg-pine text-white hover:bg-pine-dark disabled:bg-lane disabled:text-ink-soft",
    secondary: "border border-line bg-white text-ink hover:border-pine hover:text-pine",
    ghost: "text-ink-soft hover:bg-ink/7 hover:text-ink",
    danger: "text-alert hover:bg-alert/8",
  }[variant];
  return cx(
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold sm:min-h-9",
    "transition duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:active:scale-100",
    styles,
    className,
  );
}
/* eslint-enable react-refresh/only-export-components */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  loading?: boolean;
};

export function Button({ variant = "primary", loading, className, children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={buttonClass(variant, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string };

export const TextField = forwardRef<HTMLInputElement, FieldProps>(function TextField(
  { label, error, hint, className, id, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx("control", error && "border-alert")}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="mt-1 text-sm text-alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1 text-sm text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export function Spinner({ className = "size-5" }: { className?: string }) {
  return (
    <svg className={cx("animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-12 text-ink-soft">
      <Spinner />
      <span>{label}…</span>
    </div>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="animate-rise rounded-md bg-alert/10 px-3 py-2 text-sm font-medium text-alert">
      {children}
    </div>
  );
}

const AVATAR_COLORS = [
  "bg-[#cfe8df] text-[#0a5443]",
  "bg-[#fbe3b4] text-[#6b4300]",
  "bg-[#d3dff0] text-[#23426e]",
  "bg-[#f4d3cb] text-[#7d2616]",
  "bg-[#e2d6ec] text-[#54306f]",
];

export function Avatar({ user, size = "sm" }: { user: Pick<User, "name">; size?: "sm" | "md" }) {
  const initials = user.name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const hash = [...user.name].reduce((sum, ch) => sum + ch.codePointAt(0)!, 0);
  return (
    <span
      title={user.name}
      aria-hidden="true"
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold",
        AVATAR_COLORS[hash % AVATAR_COLORS.length],
        size === "sm" ? "size-6 text-[10px]" : "size-9 text-xs",
      )}
    >
      {initials}
    </span>
  );
}

/** Priority as signal bars: one, two or three filled. */
export function Priority({ priority }: { priority: TaskPriority }) {
  const level = { low: 1, medium: 2, high: 3 }[priority];
  return (
    <span className={cx("inline-flex items-center gap-1.5", level === 3 && "font-semibold text-ink")}>
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={i * 4.5}
            y={8 - i * 4}
            width="3"
            height={4 + i * 4}
            rx="0.75"
            fill="currentColor"
            opacity={i < level ? 1 : 0.25}
          />
        ))}
      </svg>
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function CommentIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M2.5 3.5h11v7.5H8L4.75 13.5V11H2.5z" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="m3.5 3.5 9 9m0-9-9 9" strokeLinecap="round" />
    </svg>
  );
}

/** A tick that draws itself when a task lands in Done. */
export function DoneCheck({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cx("size-4 shrink-0", className)} fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="8" className="fill-done" />
      <path
        d="m4.75 8.25 2.25 2.25 4.25-4.75"
        pathLength="1"
        strokeDasharray="1"
        className="animate-draw stroke-white"
        strokeWidth="1.75"
      />
    </svg>
  );
}

/** How a project's tasks split across the lanes. The segments resize as tasks move. */
export function ProgressBar({ counts }: { counts: Record<TaskStatus, number> }) {
  const total = counts.todo + counts.in_progress + counts.done;
  const label = STATUSES.map((s) => `${counts[s]} ${STATUS_LABELS[s].toLowerCase()}`).join(", ");
  return (
    <div role="img" aria-label={label} className="flex h-2.5 overflow-hidden rounded-xs bg-lane">
      {/* Done fills from the left, so the bar reads as progress. */}
      {[...STATUSES].reverse().map((status) => (
        <span
          key={status}
          className={cx("h-full transition-[width] duration-500 ease-out-soft", STATUS_COLORS[status])}
          style={{ width: total ? `${(counts[status] / total) * 100}%` : 0 }}
        />
      ))}
    </div>
  );
}

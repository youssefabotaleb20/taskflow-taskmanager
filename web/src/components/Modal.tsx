import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { cx } from "../lib/cx";

const EXIT_MS = 170;

interface ModalProps {
  labelledBy: string;
  variant: "center" | "drawer";
  /** Runs after the exit animation. */
  onClose: () => void;
  children: (close: () => void) => ReactNode;
}

/** A native modal dialog: the browser traps focus, blocks the page behind and restores focus on close. */
export function Modal({ labelledBy, variant, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    dialog.focus();

    // Stop the page behind from scrolling, and pad it by the scrollbar's width so it doesn't shift.
    const root = document.documentElement;
    const scrollbar = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    root.style.paddingRight = `${scrollbar}px`;
    return () => {
      root.style.overflow = "";
      root.style.paddingRight = "";
      dialog.close();
    };
  }, []);

  const close = useCallback(() => {
    const dialog = ref.current;
    if (!dialog || closing.current) return;
    closing.current = true;
    // Fields save on blur, so leave the current one before the dialog goes away.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    dialog.dataset.closing = "";
    setTimeout(() => {
      dialog.close();
      onCloseRef.current();
    }, EXIT_MS);
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      tabIndex={-1}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        close();
      }}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      className={cx(
        "modal fixed bg-white text-ink outline-none",
        variant === "drawer"
          ? "modal-drawer inset-y-0 right-0 left-auto h-dvh max-h-none w-full max-w-none sm:w-[32rem]"
          : "modal-center inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl",
      )}
    >
      {children(close)}
    </dialog>
  );
}

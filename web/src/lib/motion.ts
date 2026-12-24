import { useLayoutEffect, useRef, type RefObject } from "react";

export const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * Animates `[data-flip]` children of the returned ref from their old position to their new one
 * after every render, even when a card is remounted in another lane. The container must be
 * positioned and nothing between it and the cards may be, because positions come from
 * offsetLeft/offsetTop: those ignore transforms, so a re-render mid-animation doesn't restart it.
 *
 * `droppedId` names a card that was just dropped by hand. It's already where the pointer left it,
 * so it settles in place instead of flying over from its old lane.
 */
export function useFlip<T extends HTMLElement>(droppedId?: RefObject<string | null>) {
  const ref = useRef<T>(null);
  const previous = useRef<{ width: number; positions: Map<string, { x: number; y: number }> } | null>(null);

  useLayoutEffect(() => {
    const container = ref.current;
    if (!container) return;
    const before = previous.current;
    const width = container.offsetWidth;
    const positions = new Map<string, { x: number; y: number }>();
    const animate = !prefersReducedMotion() && (!before || before.width === width);

    container.querySelectorAll<HTMLElement>("[data-flip]").forEach((el, index) => {
      const id = el.dataset.flip!;
      const now = { x: el.offsetLeft, y: el.offsetTop };
      positions.set(id, now);
      if (!animate || !el.animate) return;

      const old = before?.positions.get(id);
      if (!old) {
        el.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], {
          duration: 320,
          delay: before ? 0 : Math.min(index, 12) * 40,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
          fill: "backwards",
        });
        return;
      }
      const dx = old.x - now.x;
      const dy = old.y - now.y;
      if (!dx && !dy) return;

      if (droppedId?.current === id) {
        droppedId.current = null;
        el.animate([{ transform: "rotate(1.5deg) scale(1.05)" }, { transform: "none" }], {
          duration: 260,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
        });
        return;
      }

      // A card changing lanes is lifted over the others; the rest just slide to make room.
      const lifted = Math.abs(dx) > 4;
      if (lifted) el.style.zIndex = "10";
      const frames: Keyframe[] = lifted
        ? [
            { transform: `translate(${dx}px, ${dy}px)` },
            { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 10}px) rotate(2deg) scale(1.03)`, offset: 0.4 },
            { transform: "none" },
          ]
        : [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }];
      el.animate(frames, { duration: lifted ? 480 : 300, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)" }).onfinish = () => {
        el.style.zIndex = "";
      };
    });
    previous.current = { width, positions };
  });

  return ref;
}

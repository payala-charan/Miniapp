import { useEffect, useRef } from "react";

const EASING = 0.09;
const SETTLED = 0.001;

/**
 * Eases the cursor position into CSS variables on the returned ref's element:
 *   --px / --py  position in the viewport, from -1 to 1
 *
 * Writes to the DOM directly so moving the mouse never re-renders React, and
 * only runs animation frames until the values settle. Touch input and users
 * who prefer reduced motion are ignored.
 */
export function usePointerParallax() {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const current = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    let frame = 0;

    const tick = () => {
      const dx = target.x - current.x;
      const dy = target.y - current.y;
      const settled = Math.abs(dx) < SETTLED && Math.abs(dy) < SETTLED;

      current.x = settled ? target.x : current.x + dx * EASING;
      current.y = settled ? target.y : current.y + dy * EASING;
      element.style.setProperty("--px", current.x.toFixed(4));
      element.style.setProperty("--py", current.y.toFixed(4));

      frame = settled ? 0 : requestAnimationFrame(tick);
    };

    const moveTo = (x, y) => {
      target.x = x;
      target.y = y;
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const handleMove = (event) => {
      if (event.pointerType === "touch" || reducedMotion.matches) return;
      moveTo(
        (event.clientX / window.innerWidth) * 2 - 1,
        (event.clientY / window.innerHeight) * 2 - 1
      );
    };
    const handleReset = () => moveTo(0, 0);

    window.addEventListener("pointermove", handleMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", handleReset);
    reducedMotion.addEventListener("change", handleReset);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", handleMove);
      document.documentElement.removeEventListener("pointerleave", handleReset);
      reducedMotion.removeEventListener("change", handleReset);
    };
  }, []);

  return ref;
}

import { useLayoutEffect, useRef } from 'react';

const STEP = 0.06;
const SMALLEST = 0.4;

/**
 * Shrinks a section's heading until the section fits its own min-height, so long names never push the buttons
 * off a small screen. The heading's CSS multiplies its size by --fit.
 */
export function useFitHeight(content: string) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    let active = true;
    const fit = () => {
      if (!active) return;
      for (let scale = 1; scale >= SMALLEST; scale -= STEP) {
        element.style.setProperty('--fit', scale.toFixed(2));
        if (element.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(element).minHeight)) + 1) return;
      }
    };
    fit();
    void document.fonts.ready.then(fit);
    window.addEventListener('resize', fit);
    return () => {
      active = false;
      window.removeEventListener('resize', fit);
    };
  }, [content]);

  return ref;
}

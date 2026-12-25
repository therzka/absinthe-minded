const ACTIVITY = ['pointerdown', 'keydown', 'wheel', 'touchmove'];

/** Calls `onIdle` each time `ms` passes with nobody touching the screen. Returns a function that stops it. */
export function watchIdle(target: EventTarget, ms: number, onIdle: () => void): () => void {
  let timer = setInterval(onIdle, ms);
  const restart = () => {
    clearInterval(timer);
    timer = setInterval(onIdle, ms);
  };
  for (const type of ACTIVITY) target.addEventListener(type, restart, { passive: true });
  return () => {
    clearInterval(timer);
    for (const type of ACTIVITY) target.removeEventListener(type, restart);
  };
}

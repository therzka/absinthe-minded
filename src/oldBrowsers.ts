/**
 * Fills in what browsers as old as Safari 12 (iOS 12) lack. The build makes a second copy of the app for them, and
 * `import.meta.env.LEGACY` is true only in that copy, so current browsers never download any of this.
 * Must be the first import in main.tsx: other modules use some of these while they load.
 */
import css from './oldBrowsers.css?inline';

const root = document.documentElement;

/** zod makes a few BigInts while it loads. The app never uses them, so plain numbers will do. */
function addBigInt() {
  if (!('BigInt' in window)) Object.assign(window, { BigInt: Number });
}

function addStyles() {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
  row.append(document.createElement('i'), document.createElement('i'));
  root.append(row);
  if (row.scrollHeight !== 1) root.classList.add('no-flex-gap');
  row.remove();

  if (!CSS.supports('height', '1svh')) {
    root.classList.add('no-svh');
    const measure = () => root.style.setProperty('--screen', `${window.innerHeight}px`);
    measure();
    // Runs before the app's own resize listener, which reads the new height.
    window.addEventListener('resize', measure);
  }
}

/** Swiping listens for pointer events, so touches are passed on as those. */
function addPointerEvents() {
  if ('PointerEvent' in window) return;
  const names = { touchstart: 'pointerdown', touchend: 'pointerup', touchcancel: 'pointercancel' };
  for (const [touch, pointer] of Object.entries(names)) {
    document.addEventListener(touch, (event) => {
      const { clientX, clientY } = (event as TouchEvent).changedTouches[0]!;
      event.target!.dispatchEvent(Object.assign(new Event(pointer, { bubbles: true }), { clientX, clientY }));
    }, { capture: true, passive: true });
  }
}

/** Just enough of <dialog> for the app's sheets. */
function addDialog() {
  if ('HTMLDialogElement' in window) return;
  root.classList.add('no-dialog');
  const closers = new WeakMap<HTMLElement, () => void>();

  Object.assign(HTMLElement.prototype, {
    showModal(this: HTMLElement) {
      if (this.hasAttribute('open')) return;
      const opener = document.activeElement;
      const backdrop = document.createElement('div');
      backdrop.className = 'sheet-backdrop';
      const close = () => (this as HTMLDialogElement).close();
      const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
      backdrop.addEventListener('click', close);
      backdrop.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });
      document.addEventListener('keydown', onKey);
      document.body.append(backdrop);

      this.setAttribute('open', '');
      this.setAttribute('role', 'dialog');
      this.setAttribute('aria-modal', 'true');
      this.tabIndex = -1;
      this.style.outline = 'none';
      this.focus();

      closers.set(this, () => {
        backdrop.remove();
        document.removeEventListener('keydown', onKey);
        if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
      });
    },
    close(this: HTMLElement) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      closers.get(this)?.();
      this.dispatchEvent(new Event('close'));
    },
  });
}

if (import.meta.env.LEGACY) {
  addBigInt();
  addStyles();
  addPointerEvents();
  addDialog();
}

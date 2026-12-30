import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchIdle } from '../src/ui/idle';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test('fires after the quiet period, and again after each further one', () => {
  const onIdle = vi.fn();
  const stop = watchIdle(new EventTarget(), 1000, onIdle);
  vi.advanceTimersByTime(3000);
  expect(onIdle).toHaveBeenCalledTimes(3);
  stop();
});

test('a touch starts the quiet period over', () => {
  const target = new EventTarget();
  const onIdle = vi.fn();
  const stop = watchIdle(target, 1000, onIdle);
  vi.advanceTimersByTime(900);
  target.dispatchEvent(new Event('pointerdown'));
  vi.advanceTimersByTime(900);
  expect(onIdle).not.toHaveBeenCalled();
  stop();
});

test('stops when asked', () => {
  const onIdle = vi.fn();
  watchIdle(new EventTarget(), 1000, onIdle)();
  vi.advanceTimersByTime(5000);
  expect(onIdle).not.toHaveBeenCalled();
});

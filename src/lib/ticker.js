import { useEffect, useState } from 'react';

const listeners = new Set();
const tick = () => listeners.forEach((listener) => listener());

const worker = new Worker(new URL('./tickWorker.js', import.meta.url), { type: 'module' });
worker.onmessage = tick;
document.addEventListener('visibilitychange', tick);

// Calls the function about four times a second. Returns a function to stop.
export function onTick(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The current time, for components that show it. Pass a step in ms to update
// less often, e.g. useNow(60_000) for a clock without seconds.
export function useNow(step = 250) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(
    () =>
      onTick(() => {
        const time = Date.now();
        setNow((last) => (Math.floor(time / step) === Math.floor(last / step) ? last : time));
      }),
    [step],
  );
  return now;
}

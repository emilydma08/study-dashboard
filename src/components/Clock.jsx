import { formatClock, formatLongDate } from '../lib/dates.js';
import { useNow } from '../lib/ticker.js';

export default function Clock() {
  const now = useNow(60_000);
  return (
    <p className="flex flex-wrap items-baseline justify-between gap-x-4 [grid-area:clock] @5xl:block">
      <time className="font-serif text-2xl @5xl:block @5xl:text-4xl">{formatClock(now)}</time>
      <span className="text-pine-soft @5xl:mt-1 @5xl:block">{formatLongDate(now)}</span>
    </p>
  );
}

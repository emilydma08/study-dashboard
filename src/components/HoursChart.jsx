import { useLayoutEffect, useRef, useState } from 'react';
import { dateFromKey, formatDay, formatWeekday } from '../lib/dates.js';
import { formatDuration } from '../lib/timer.js';
import { describeDay } from '../lib/words.js';

const MIN_BAR = 8; // Pixels for each day. With more days than fit, the chart scrolls.

// One bar for each day, with a dashed line at the goal that day had.
export default function HoursChart({ days, today }) {
  const [picked, setPicked] = useState(null); // The day being pointed at.
  const [scrolls, setScrolls] = useState(false);
  const scroller = useRef(null);
  const plot = useRef(null);
  const { top, ticks } = findScale(days);
  const last = days.length - 1;
  const height = (minutes) => `${(minutes / top) * 100}%`;

  // Start at the newest day.
  useLayoutEffect(() => {
    const { scrollWidth, clientWidth } = scroller.current;
    scroller.current.scrollLeft = scrollWidth;
    setScrolls(scrollWidth > clientWidth);
  }, [days.length]);

  function handlePointer(event) {
    const { left, width } = plot.current.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) / width) * days.length);
    setPicked(Math.min(last, Math.max(0, index)));
  }

  function handleKey(event) {
    const from = picked ?? last;
    const next = {
      ArrowLeft: picked === null ? last : from - 1,
      ArrowRight: from + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = Math.min(last, Math.max(0, next));
    setPicked(index);
    const { clientWidth } = scroller.current;
    const x = (index / days.length) * plot.current.offsetWidth;
    scroller.current.scrollLeft = x - clientWidth / 2;
  }

  return (
    <section aria-labelledby="hours-heading" className="mt-14">
      <h2 id="hours-heading" className="font-serif text-2xl">
        Hours per day
      </h2>
      <div className="mt-2 flex flex-wrap justify-between gap-x-8 text-sm">
        <p aria-live="polite">{describeDay(days[picked ?? last], today)}</p>
        <p className="flex items-center gap-2 text-pine-soft">
          <svg viewBox="0 0 24 2" className="w-6" aria-hidden="true">
            <path d="M0 1h24" className="goal-line" />
          </svg>
          Daily goal
        </p>
      </div>

      <div className="mt-3 flex">
        <div aria-hidden="true" className="relative mt-3 h-56 w-13 shrink-0 text-sm text-pine-soft">
          {ticks.map((minutes) => (
            <span
              key={minutes}
              className="absolute translate-y-1/2 leading-none"
              style={{ bottom: height(minutes) }}
            >
              {formatDuration(minutes)}
            </span>
          ))}
        </div>
        <div
          ref={scroller}
          role="group"
          tabIndex={0}
          aria-label="Hours per day. Use the left and right arrow keys to read each day."
          className="min-w-0 flex-1 overflow-x-auto pt-3 -outline-offset-2"
          onKeyDown={handleKey}
          onBlur={() => setPicked(null)}
        >
          <div
            ref={plot}
            className="relative h-56"
            style={{ minWidth: days.length * MIN_BAR }}
            onPointerMove={handlePointer}
            onPointerDown={handlePointer}
            onPointerLeave={(event) => event.pointerType === 'mouse' && setPicked(null)}
          >
            {ticks.map((minutes) => (
              <div
                key={minutes}
                className={`absolute inset-x-0 h-px ${minutes === 0 ? 'bg-pine-soft' : 'bg-line/60'}`}
                style={{ bottom: height(minutes) }}
              />
            ))}
            <div aria-hidden="true" className="absolute inset-0 flex">
              {days.map((day, i) => (
                <div
                  key={day.key}
                  className={`flex min-w-0 flex-1 items-end justify-center px-px ${
                    i === picked ? 'bg-mist-light' : ''
                  }`}
                >
                  {day.minutes > 0 && (
                    <div
                      className="min-h-0.5 w-full max-w-6 rounded-t-sm bg-moss"
                      style={{ height: height(day.minutes) }}
                    />
                  )}
                </div>
              ))}
            </div>
            <GoalLine days={days} top={top} />
          </div>
          <Labels days={days} />
        </div>
      </div>
      {scrolls && <p className="text-sm text-pine-soft">Scroll sideways for earlier days.</p>}
      <Table days={days} today={today} />
    </section>
  );
}

// Round numbers for the side of the chart, with four steps at most.
function findScale(days) {
  const most = Math.max(...days.map((day) => Math.max(day.minutes, day.goalMinutes)));
  const step = [15, 30, 60, 120, 180, 240].find((size) => most / size <= 4) ?? 360;
  const count = Math.max(1, Math.ceil(most / step));
  const ticks = Array.from({ length: count + 1 }, (_, i) => i * step);
  return { top: count * step, ticks };
}

// One line across all the days, with a step where the goal changed.
function GoalLine({ days, top }) {
  const path = days
    .map(({ goalMinutes }, i) => {
      const y = 100 - (goalMinutes / top) * 100;
      return `${i === 0 ? `M0 ${y}` : `V${y}`}H${i + 1}`;
    })
    .join('');
  return (
    <svg
      viewBox={`0 0 ${days.length} 100`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <path d={path} className="goal-line-halo" />
      <path d={path} className="goal-line" />
    </svg>
  );
}

// Every day for a week, then one day in seven, then the first of each month.
function Labels({ days }) {
  const { length } = days;
  const isWeekly = length > 7 && length <= 90;
  function labelFor({ key }, i) {
    if (length <= 7) {
      return { text: [formatWeekday(key, 'short'), dateFromKey(key).getDate()], side: 'inset-x-0 text-center' };
    }
    if (isWeekly) {
      if ((length - 1 - i) % 7 !== 0 || i < 5) return null;
      return { text: [formatDay(key)], side: 'right-0' };
    }
    if (!key.endsWith('-01') || i > length - 6) return null;
    const month = dateFromKey(key).toLocaleDateString([], { month: 'short' });
    return { text: key.endsWith('-01-01') ? [month, key.slice(0, 4)] : [month], side: 'left-0' };
  }
  return (
    <div
      aria-hidden="true"
      className={`flex text-sm leading-5 text-pine-soft ${isWeekly ? 'h-8' : 'h-13'}`}
      style={{ minWidth: length * MIN_BAR }}
    >
      {days.map((day, i) => {
        const label = labelFor(day, i);
        return (
          <div key={day.key} className="relative min-w-0 flex-1">
            {label && (
              <span className={`absolute top-1.5 whitespace-nowrap ${label.side}`}>
                {label.text.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Table({ days, today }) {
  const studied = days.filter((day) => day.minutes > 0).reverse();
  return (
    <details>
      <summary className="link inline-flex cursor-pointer items-center text-sm">
        Show as a table
      </summary>
      <table className="mt-1 w-full max-w-md text-sm">
        <caption className="pb-2 text-left text-pine-soft">
          Days with no study are left out.
        </caption>
        <thead>
          <tr className="border-b border-line text-left">
            {['Day', 'Studied', 'Goal', 'Hit'].map((name) => (
              <th key={name} scope="col" className="py-1.5 pr-4 font-normal text-pine-soft">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {studied.map((day) => (
            <tr key={day.key} className="border-b border-line">
              <th scope="row" className="py-1.5 pr-4 text-left font-normal">
                {formatWeekday(day.key, 'short')} {formatDay(day.key, today)}
              </th>
              <td className="pr-4">{formatDuration(day.minutes)}</td>
              <td className="pr-4">{formatDuration(day.goalMinutes)}</td>
              <td>{day.hit ? 'Yes' : 'No'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

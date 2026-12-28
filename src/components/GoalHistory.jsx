import { useMemo, useState } from 'react';
import { dayKey, formatDayRange, formatWeekday } from '../lib/dates.js';
import { weekHistory } from '../lib/stats.js';
import { useNow } from '../lib/ticker.js';
import { formatDuration } from '../lib/timer.js';
import { describeDay } from '../lib/words.js';
import { useAppData } from '../state/AppData.jsx';

const WEEKS_AT_FIRST = 6;

// One row for each week, with a stone for each day.
export default function GoalHistory() {
  const { data } = useAppData();
  const today = dayKey(useNow(60_000));
  const [shown, setShown] = useState(WEEKS_AT_FIRST);
  const weeks = useMemo(() => weekHistory(data, today), [data, today]);

  return (
    <section aria-labelledby="history-heading" className="mt-12">
      <h2 id="history-heading" className="font-serif text-2xl">
        Days and weeks you hit
      </h2>
      <table className="mt-3 w-full">
        <thead>
          <tr className="text-sm text-pine-soft">
            <th scope="col" className="sr-only">
              Week
            </th>
            {weeks[0].days.map(({ key }) => (
              <th key={key} scope="col" className="w-6.5 pb-1 font-normal sm:w-8">
                <span aria-hidden="true">{formatWeekday(key, 'narrow')}</span>
                <span className="sr-only">{formatWeekday(key, 'long')}</span>
              </th>
            ))}
            <th scope="col" className="sr-only">
              Weekly goal
            </th>
          </tr>
        </thead>
        <tbody>
          {weeks.slice(0, shown).map((week, i) => (
            <Week key={week.days[0].key} week={week} isThisWeek={i === 0} today={today} />
          ))}
        </tbody>
      </table>
      {weeks.length > shown && (
        <button type="button" className="link mt-1" onClick={() => setShown(shown + 12)}>
          Show earlier weeks
        </button>
      )}
      <Key />
    </section>
  );
}

function Week({ week, isThisWeek, today }) {
  return (
    <tr className="border-t border-line">
      <th scope="row" className="py-2.5 pr-1 text-left font-normal">
        <span className="whitespace-nowrap">
          {isThisWeek ? 'This week' : formatDayRange(week.days[0].key, week.days[6].key)}
        </span>
        <span className="block text-sm text-pine-soft">
          {formatDuration(week.minutes)} of {formatDuration(week.goalMinutes)}
        </span>
      </th>
      {week.days.map((day) => (
        <td key={day.key} title={describeDay(day, today)}>
          <Stone status={statusOf(day, today)} isToday={day.key === today} />
          <span className="sr-only">{describeDay(day, today)}</span>
        </td>
      ))}
      <td className="w-8 text-right text-sm sm:w-18">
        {week.hit ? (
          <span className="border-b-2 border-moss pb-0.5">Hit</span>
        ) : (
          <span className="sr-only">{isThisWeek ? 'Not hit yet' : 'Not hit'}</span>
        )}
      </td>
    </tr>
  );
}

function statusOf(day, today) {
  if (day.key > today) return 'future';
  if (day.hit) return 'hit';
  return day.minutes > 0 ? 'some' : 'none';
}

// The shapes differ as well as the colors.
function Stone({ status, isToday = false }) {
  const looks = {
    hit: 'size-4.5 border border-moss bg-moss',
    some: 'size-4.5 border border-moss bg-stone after:size-2 after:rounded-full after:bg-moss',
    none: 'size-4.5 border border-pine-soft/55 bg-stone/60',
    future: 'size-1 bg-pine-soft/40',
  };
  return (
    <span aria-hidden="true" className="flex h-6 flex-col items-center justify-center">
      <span className={`grid place-items-center rounded-full ${looks[status]}`} />
      {isToday && <span className="mt-1 -mb-1.5 h-px w-3 bg-rust" />}
    </span>
  );
}

function Key() {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 text-sm text-pine-soft">
      {[
        ['hit', 'Goal hit'],
        ['some', 'Some study'],
        ['none', 'No study'],
      ].map(([status, text]) => (
        <li key={status} className="flex items-center gap-2">
          <Stone status={status} />
          {text}
        </li>
      ))}
    </ul>
  );
}

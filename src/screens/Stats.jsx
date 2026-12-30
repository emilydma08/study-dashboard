import { useMemo, useState } from 'react';
import HoursChart from '../components/HoursChart.jsx';
import Patterns from '../components/Patterns.jsx';
import {
  dayHistory, dayStreak, minutesByGoal, sessionsWithin, summarize,
} from '../lib/stats.js';
import { formatDuration } from '../lib/timer.js';
import { plural } from '../lib/words.js';
import { useAppData } from '../state/AppData.jsx';
import { useToday } from '../state/useToday.js';

const RANGES = [
  { days: 7, name: 'Last 7 days', words: 'in the last 7 days' },
  { days: 30, name: 'Last 30 days', words: 'in the last 30 days' },
  { days: null, name: 'All time', words: 'in total' },
];

export default function Stats() {
  const { data } = useAppData();
  const { dayStart } = data.settings;
  const today = useToday();
  const [range, setRange] = useState(RANGES[0]);
  const sessions = useMemo(
    () => sessionsWithin(data.sessions, range.days, today, dayStart),
    [data.sessions, range, today, dayStart],
  );
  const history = useMemo(() => dayHistory(data, range.days, today), [data, range, today]);

  if (data.sessions.length === 0) {
    return (
      <div className="m-auto max-w-md px-gutter py-24 text-center">
        <h1 className="font-serif text-4xl">Stats</h1>
        <p className="mt-4 text-pine-soft">
          Nothing to count yet. Save your first session, and your hours will gather here.
        </p>
        <a href="#study" className="link mt-3 inline-flex items-center">
          Go to Study
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-gutter pt-6 pb-20">
      <h1 className="sr-only">Stats</h1>
      <RangePicker range={range} onChange={setRange} />
      <Numbers
        totals={summarize(sessions, dayStart)}
        range={range}
        streak={dayStreak(data.sessions, today, dayStart)}
      />
      {sessions.length > 0 && (
        <>
          <HoursChart key={range.name} days={history} today={today} />
          <GoalSplit sessions={sessions} goals={data.goals} />
        </>
      )}
      <Patterns sessions={data.sessions} />
    </div>
  );
}

function RangePicker({ range, onChange }) {
  return (
    <fieldset className="flex gap-6">
      <legend className="sr-only">Show</legend>
      {RANGES.map((option) => (
        <label
          key={option.name}
          className={`flex min-h-11 items-center border-b has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${
            option === range ? 'border-rust' : 'border-transparent hover:border-pine-soft'
          }`}
        >
          <input
            type="radio"
            name="range"
            className="sr-only"
            checked={option === range}
            onChange={() => onChange(option)}
          />
          {option.name}
        </label>
      ))}
    </fieldset>
  );
}

function Numbers({ totals, range, streak }) {
  const { minutes, count, average, longest, perDayStudied } = totals;
  const rows = [
    ['Sessions', count],
    ['Average session', formatDuration(average)],
    ['Longest session', formatDuration(longest)],
    ['Average per day studied', formatDuration(perDayStudied)],
  ];
  return (
    <section aria-label="Totals" className="mt-10 grid items-center gap-x-24 gap-y-8 lg:grid-cols-2">
      <div>
        <p className="font-serif text-6xl sm:text-7xl">{formatDuration(minutes)}</p>
        <p className="mt-2 text-pine-soft">
          {count > 0 ? `studied ${range.words}` : `No sessions ${range.words}.`}
        </p>
      </div>
      <dl>
        {(count > 0 ? rows : []).map(([name, value]) => (
          <Row key={name} name={name} value={value} />
        ))}
        <Row name="Current streak" value={plural(streak, 'day')} />
      </dl>
    </section>
  );
}

function Row({ name, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-2.5">
      <dt>{name}</dt>
      <dd className="font-serif text-xl">{value}</dd>
    </div>
  );
}

function GoalSplit({ sessions, goals }) {
  const rows = minutesByGoal(sessions, goals);
  const { minutes } = summarize(sessions);
  const hasShared = sessions.some((session) => session.goalIds.length > 1);
  const hasAdded = goals.some((goal) => goal.addedHours.length > 0);
  if (rows.length === 0) return null;

  return (
    <section
      aria-labelledby="split-heading"
      className="mt-14 grid gap-x-24 gap-y-4 lg:grid-cols-2"
    >
      <div>
        <h2 id="split-heading" className="font-serif text-2xl">
          Hours by goal and category
        </h2>
        <div className="mt-2 max-w-md space-y-2 text-sm text-pine-soft">
          {hasShared && (
            <p>
              A session that counts toward two or more counts in full for each, so these can add up
              to more than your total.
            </p>
          )}
          {hasAdded && <p>Hours you added by hand on the Goals screen aren’t included.</p>}
        </div>
      </div>
      <ul className="space-y-4 lg:pt-1">
        {rows.map((row) => (
          <li key={row.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="min-w-0 break-words">{row.name}</span>
              <span className="text-pine-soft">{formatDuration(row.minutes)}</span>
            </div>
            <div aria-hidden="true" className="mt-1.5 h-2 bg-line/40">
              <div
                className="h-full rounded-r-sm bg-moss"
                style={{ width: `${(row.minutes / minutes) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

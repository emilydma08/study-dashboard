import { addDays, dayKey, formatDay } from '../lib/dates.js';
import { hourGoalOn, weekSummary } from '../lib/stats.js';
import { useNow } from '../lib/ticker.js';
import { formatDuration } from '../lib/timer.js';
import { useAppData } from '../state/AppData.jsx';
import { setHourGoals } from '../state/actions.js';
import NumberField from './NumberField.jsx';
import ProgressLine from './ProgressLine.jsx';

export default function HourGoals() {
  const { data, update } = useAppData();
  const today = dayKey(useNow(60_000));
  const { daily, weekly } = hourGoalOn(data.hourGoals, today);
  const week = weekSummary(data, today);
  const { minutes } = week.days.find((day) => day.key === today);
  const change = (changes) => update((data) => setHourGoals(data, changes, today));

  return (
    <section aria-labelledby="hour-goals-heading">
      <h2 id="hour-goals-heading" className="font-serif text-2xl">
        Daily and weekly goals
      </h2>
      <Goal
        label="Each day"
        hours={daily}
        max={24}
        onChange={(daily) => change({ daily })}
        minutes={minutes}
        when="today"
      />
      <Goal
        label="Each week"
        hours={weekly}
        max={168}
        onChange={(weekly) => change({ weekly })}
        minutes={week.minutes}
        when="this week"
      />
      <p className="mt-4 text-sm text-pine-soft">
        Changes count from today. Earlier days keep the goal they had.
      </p>
      <EarlierGoals hourGoals={data.hourGoals} today={today} />
    </section>
  );
}

function Goal({ label, hours, max, onChange, minutes, when }) {
  return (
    <div className="mt-5">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
        <label className="flex items-baseline gap-2">
          {label}
          <NumberField
            value={hours}
            onChange={onChange}
            min={0.25}
            max={max}
            step={0.25}
            className="w-20 text-2xl"
          />
          {hours === 1 ? 'hour' : 'hours'}
        </label>
        <span className="text-pine-soft">
          {formatDuration(minutes)} {when}
        </span>
      </div>
      <ProgressLine value={minutes} max={hours * 60} label={`Studied ${when}, share of goal`} />
    </div>
  );
}

// What the goals were before each change, so the history below makes sense.
function EarlierGoals({ hourGoals, today }) {
  if (hourGoals.length < 2) return null;
  const earlier = hourGoals
    .slice(0, -1)
    .map((goal, i) => ({ ...goal, until: addDays(hourGoals[i + 1].from, -1) }))
    .reverse();

  return (
    <details className="mt-1 text-sm">
      <summary className="link flex cursor-pointer items-center">
        Earlier goals
      </summary>
      <ul className="pb-2">
        {earlier.map((goal) => (
          <li key={goal.from} className="py-1">
            {formatDuration(goal.daily * 60)} a day, {formatDuration(goal.weekly * 60)} a week{' '}
            <span className="text-pine-soft">until {formatDay(goal.until, today)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

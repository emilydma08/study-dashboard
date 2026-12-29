import { dateFromKey, studyDay } from '../lib/dates.js';
import { weekSummary } from '../lib/stats.js';
import { useNow } from '../lib/ticker.js';
import { MINUTE, focusTime, formatDuration } from '../lib/timer.js';
import { useAppData } from '../state/AppData.jsx';
import { useTimer } from '../state/Timer.jsx';
import ProgressLine from './ProgressLine.jsx';

export default function WeekProgress() {
  const { data } = useAppData();
  const { timer } = useTimer();
  const now = useNow(1000);
  const today = studyDay(now, data.settings.dayStart);
  const week = weekSummary(data, today);
  const { minutes, goalMinutes } = week.days.find((day) => day.key === today);
  const unsaved = timer ? Math.round(focusTime(timer, now) / MINUTE) : 0;

  return (
    <section aria-label="Progress" className="[grid-area:progress]">
      <Amount name="Today" minutes={minutes} goal={goalMinutes} />
      <div className="mt-5">
        <Amount name="This week" minutes={week.minutes} goal={week.goalMinutes} />
      </div>
      <ol className="mt-6 flex justify-between" aria-label="Days this week">
        {week.days.map((day) => (
          <Day key={day.key} day={day} isToday={day.key === today} />
        ))}
      </ol>
      {/* Always takes up its space, so nothing moves when the text appears. */}
      <p className="mt-4 min-h-5 text-sm text-pine-soft">
        {unsaved > 0 && `${formatDuration(unsaved)} more when you save.`}
      </p>
    </section>
  );
}

function Amount({ name, minutes, goal }) {
  return (
    <>
      <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="heading">{name}</span>
        <span>
          {formatDuration(minutes)} <span className="text-pine-soft">of {formatDuration(goal)}</span>
        </span>
      </p>
      <ProgressLine value={minutes} max={goal} label={`${name}, share of goal`} />
    </>
  );
}

function Day({ day, isToday }) {
  const date = dateFromKey(day.key);
  const name = date.toLocaleDateString([], { weekday: 'long' });
  return (
    <li className="flex flex-col items-center gap-1.5 text-sm">
      <span
        className={`size-4 rounded-full border ${
          day.hit ? 'border-moss bg-moss' : 'border-pine-soft/60 bg-stone'
        }`}
      />
      <span
        aria-hidden="true"
        className={`border-b ${isToday ? 'border-rust' : 'border-transparent text-pine-soft'}`}
      >
        {date.toLocaleDateString([], { weekday: 'narrow' })}
      </span>
      <span className="sr-only">
        {name}
        {isToday && ', today'}: {day.hit ? 'goal met' : 'goal not met'}
      </span>
    </li>
  );
}

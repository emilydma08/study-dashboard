import { dayKey, formatClock, formatLongDate } from '../lib/dates.js';
import { MINUTE, formatDuration } from '../lib/timer.js';
import { useTimer } from '../state/Timer.jsx';
import Dialog from './Dialog.jsx';

function describe(time) {
  const isToday = dayKey(time) === dayKey(Date.now());
  return isToday ? formatClock(time) : `${formatClock(time)} on ${formatLongDate(time)}`;
}

const length = (ms) => (ms < MINUTE ? 'less than a minute' : formatDuration(ms / MINUTE));

export default function AwayDialog() {
  const { timer, keepAwayTime, removeAwayTime } = useTimer();
  const { from, to, wasClosed, counted, before } = timer.away;
  const what = wasClosed ? 'This page was closed' : 'Your computer seems to have been asleep';

  return (
    <Dialog label="Welcome back">
      <h2 className="font-serif text-2xl">Welcome back</h2>
      <p className="mt-4">
        {what} from {describe(from)} to {describe(to)} while the timer was running.
      </p>
      {counted > 0 ? (
        <>
          <p className="mt-3">
            That added <strong className="font-medium">{length(counted)}</strong> of study time. Were
            you studying?
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
            <button type="button" className="button" onClick={keepAwayTime}>
              Keep the time
            </button>
            <button type="button" className="link" onClick={removeAwayTime}>
              Remove it
            </button>
          </div>
          {before && (
            <p className="mt-4 text-sm text-pine-soft">
              Removing it puts the timer back to where it was, paused.
            </p>
          )}
        </>
      ) : (
        <>
          <p className="mt-3">You were on a break, so no study time was added.</p>
          <button type="button" className="button mt-7" onClick={keepAwayTime}>
            Carry on
          </button>
        </>
      )}
    </Dialog>
  );
}

import { PHASE_NAMES, useTimer } from '../state/Timer.jsx';
import { useAppData } from '../state/AppData.jsx';
import { changeSettings } from '../state/actions.js';
import { nextPhase } from '../lib/timer.js';
import { MODE_NAMES } from '../lib/words.js';
import NumberField from './NumberField.jsx';

const MODES = ['pomodoro', 'timer', 'stopwatch'];

// The mode and lengths above the stone. Locked while a session is going.
export default function TimerSetup() {
  const { timer } = useTimer();
  const { data, update } = useAppData();
  const mode = timer?.mode ?? data.settings.mode;

  return (
    <div className="flex min-h-34 w-full flex-col items-center">
      <fieldset disabled={Boolean(timer)} className="flex gap-6">
        <legend className="sr-only">Timer mode</legend>
        {MODES.map((id) => (
          <label
            key={id}
            className={`flex min-h-11 items-center border-b has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${
              id === mode ? 'border-rust' : 'border-transparent'
            } ${timer ? 'cursor-default' : 'hover:border-pine-soft'} ${
              timer && id !== mode ? 'text-pine-soft' : ''
            }`}
          >
            <input
              type="radio"
              name="mode"
              className="sr-only"
              checked={id === mode}
              onChange={() => update((data) => changeSettings(data, { mode: id }))}
            />
            {MODE_NAMES[id]}
          </label>
        ))}
      </fieldset>
      {timer ? <SessionInfo timer={timer} /> : <Lengths mode={mode} />}
    </div>
  );
}

function SessionInfo({ timer }) {
  const { rounds } = timer.plan;
  return (
    <div className="mt-3 text-center text-pine-soft">
      {timer.mode === 'pomodoro' && (
        <p>
          Round {((timer.round - 1) % rounds) + 1} of {rounds}. Next:{' '}
          {PHASE_NAMES[nextPhase(timer)].toLowerCase()}.
        </p>
      )}
      <p className="text-sm">End the session to change the mode.</p>
    </div>
  );
}

function Lengths({ mode }) {
  const { data, update } = useAppData();
  const { settings } = data;
  const field = (name, label, max) => (
    <label className="flex flex-col items-center text-sm text-pine-soft">
      <NumberField
        value={settings[name]}
        max={max}
        onChange={(value) => update((data) => changeSettings(data, { [name]: value }))}
        className="w-14 text-pine"
      />
      <span className="mt-1">{label}</span>
    </label>
  );

  if (mode === 'stopwatch') {
    return <p className="mt-4 text-pine-soft">Counts up until you end the session.</p>;
  }
  if (mode === 'timer') return <div className="mt-1">{field('timerMin', 'minutes', 600)}</div>;
  return (
    <>
      <div className="mt-1 flex gap-4 @lg:gap-7">
        {field('focusMin', 'focus', 180)}
        {field('shortMin', 'short break', 60)}
        {field('longMin', 'long break', 120)}
        {field('rounds', 'rounds', 12)}
      </div>
      <label className="mt-1 flex min-h-10 items-center gap-2.5 text-sm">
        <input
          type="checkbox"
          className="check"
          checked={settings.autoStart}
          onChange={(event) =>
            update((data) => changeSettings(data, { autoStart: event.target.checked }))
          }
        />
        Start the next phase automatically
      </label>
    </>
  );
}

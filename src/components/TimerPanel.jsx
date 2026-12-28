import { PHASE_NAMES, useTimer } from '../state/Timer.jsx';
import { useAppData } from '../state/AppData.jsx';
import { useNow } from '../lib/ticker.js';
import { MINUTE, displayTime, idleTime, phaseElapsed } from '../lib/timer.js';
import MainButton from './MainButton.jsx';
import SandGarden from './SandGarden.jsx';
import TimerSetup from './TimerSetup.jsx';

export default function TimerPanel() {
  return (
    <section aria-label="Timer" className="flex flex-col items-center [grid-area:timer]">
      <TimerSetup />
      <div className="stone relative mt-[clamp(2.5rem,6.5vh,4rem)] mb-[clamp(3.5rem,11vh,6.5rem)]">
        <Stone />
      </div>
    </section>
  );
}

function Stone() {
  const { timer } = useTimer();
  const { settings } = useAppData().data;
  const now = useNow();

  const time = timer ? displayTime(timer, now) : idleTime(settings);
  let progress = 0;
  if (timer) {
    const elapsed = phaseElapsed(timer, now);
    // The stopwatch has no end, so the line goes around once an hour.
    progress = timer.phaseLength ? elapsed / timer.phaseLength : (elapsed / (60 * MINUTE)) % 1;
  }

  return (
    <>
      <SandGarden progress={progress} rippling={Boolean(timer?.finished)} />
      <div className="stone-face absolute inset-0 flex flex-col items-center justify-center pt-[4%]">
        <p className="text-pine-soft">{statusText(timer)}</p>
        <Digits time={time} />
        <Controls />
      </div>
    </>
  );
}

function statusText(timer) {
  if (!timer) return 'Ready when you are';
  const name = timer.mode === 'pomodoro' ? PHASE_NAMES[timer.phase] : 'Studying';
  if (timer.finished) return timer.mode === 'timer' ? 'Time is up' : `${name} finished`;
  return timer.runningSince === null ? `${name}, paused` : name;
}

function Digits({ time }) {
  return (
    <p role="timer" aria-label={time} className="digits my-1" data-long={time.length > 5}>
      {[...time].map((character, i) => (
        <span key={i} aria-hidden="true" data-colon={character === ':' ? '' : undefined}>
          {character}
        </span>
      ))}
    </p>
  );
}

function Controls() {
  const { timer, addFiveMinutes, startNextPhase, openWrapUp } = useTimer();
  const countdownDone = timer?.finished && timer.mode !== 'pomodoro';

  return (
    <>
      <MainButton className="mt-2" />
      {timer && (
        <div className="mt-1 flex gap-4 text-sm">
          {timer.phaseLength !== null && (
            <button type="button" className="link" onClick={addFiveMinutes}>
              +5 min
            </button>
          )}
          {timer.phase !== 'focus' && !timer.finished && (
            <button type="button" className="link" onClick={startNextPhase}>
              Skip break
            </button>
          )}
          {!countdownDone && (
            <button type="button" className="link" onClick={openWrapUp}>
              End session
            </button>
          )}
        </div>
      )}
    </>
  );
}

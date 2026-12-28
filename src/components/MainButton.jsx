import { nextPhase } from '../lib/timer.js';
import { PHASE_NAMES, useTimer } from '../state/Timer.jsx';

// Start, Pause, Resume or start the next phase: whichever makes sense now.
export default function MainButton({ className = '' }) {
  const { timer, start, pause, resume, startNextPhase, openWrapUp } = useTimer();

  let text = 'Pause';
  let action = pause;
  if (!timer) {
    text = 'Start';
    action = start;
  } else if (timer.finished && timer.mode === 'pomodoro') {
    text = `Start ${PHASE_NAMES[nextPhase(timer)].toLowerCase()}`;
    action = startNextPhase;
  } else if (timer.finished) {
    text = 'Wrap up';
    action = openWrapUp;
  } else if (timer.runningSince === null) {
    text = 'Resume';
    action = resume;
  }

  return (
    <button type="button" className={`button ${className}`} onClick={action}>
      {text}
    </button>
  );
}

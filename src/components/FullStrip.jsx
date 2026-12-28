import { useEffect, useRef } from 'react';
import { displayTime, idleTime } from '../lib/timer.js';
import { useNow } from '../lib/ticker.js';
import { useAppData } from '../state/AppData.jsx';
import { useTimer } from '../state/Timer.jsx';
import { useVideo } from '../state/Video.jsx';
import MainButton from './MainButton.jsx';
import { FullScreenButton, VideoError } from './VideoPane.jsx';

// The slim strip below the video when it fills the screen.
export default function FullStrip() {
  const { timer } = useTimer();
  const { data } = useAppData();
  const { error, leaveFull } = useVideo();
  const now = useNow();
  const back = useRef(null);
  const task = data.tasks.find((item) => !item.done);

  // The button or slider that opened this is gone, so give focus a new home.
  useEffect(() => back.current.focus({ focusVisible: false }), []);

  // Esc goes back too. In browser full screen, the first Esc leaves that.
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      if (!document.fullscreenElement) leaveFull();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <section aria-label="Timer" className="full-strip">
      <p role="timer" className="min-w-20 font-serif text-3xl tabular-nums">
        {timer ? displayTime(timer, now) : idleTime(data.settings)}
      </p>
      <MainButton />
      <div className="strip-task">{error ? <VideoError /> : task?.text}</div>
      <FullScreenButton className="link text-sm max-sm:hidden" />
      <button ref={back} type="button" className="button-quiet" onClick={leaveFull}>
        Back to timer
      </button>
    </section>
  );
}

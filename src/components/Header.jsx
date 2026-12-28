import { displayTime } from '../lib/timer.js';
import { useNow } from '../lib/ticker.js';
import { useTimer } from '../state/Timer.jsx';
import { useVideo } from '../state/Video.jsx';
import Settings from './Settings.jsx';

export default function Header({ screens, current }) {
  return (
    <header className="flex min-h-18 items-center justify-between gap-4 px-gutter">
      <nav aria-label="Main">
        <ul className="flex gap-5 sm:gap-8">
          {screens.map((name) => (
            <li key={name}>
              <a
                href={`#${name.toLowerCase()}`}
                aria-current={name === current ? 'page' : undefined}
                className="flex min-h-11 items-center border-b border-transparent hover:border-pine-soft aria-[current]:border-rust"
              >
                {name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex items-center gap-6">
        {current !== 'Study' && <SmallTimer />}
        <ShowVideo />
        <Settings />
      </div>
    </header>
  );
}

function ShowVideo() {
  const { hidden, show } = useVideo();
  if (!hidden) return null;
  return (
    <button type="button" className="min-h-11 hover:underline" onClick={show}>
      Show video
    </button>
  );
}

// Keeps the time in view on the other screens.
function SmallTimer() {
  const { timer } = useTimer();
  const now = useNow();
  if (!timer) return null;
  return (
    <a href="#study" className="link flex items-center font-serif text-lg tabular-nums">
      <span className="sr-only">Back to the timer: </span>
      {displayTime(timer, now)}
    </a>
  );
}

import { useRef } from 'react';
import { FULL, SIZES } from '../lib/videoSize.js';
import { canFullScreen, useFullScreen } from '../lib/fullScreen.js';
import { useVideo } from '../state/Video.jsx';
import ForestScene from './ForestScene.jsx';
import Playlists from './Playlists.jsx';

// The video and its controls. This stays in the same place in the page on every
// screen and at every size. Only the CSS moves it, so the music never stops.
export default function VideoPane() {
  const { holder, current } = useVideo();
  return (
    <section aria-label="Video" className="video-pane">
      <div className="video-frame">
        {!current && <ForestScene />}
        <div ref={holder} />
      </div>
      <div className="video-controls">
        <VideoError />
        {current && <Playback />}
        {current && <Playlists />}
        <SizeControls />
      </div>
    </section>
  );
}

export function VideoError() {
  const { error, addressOnYouTube } = useVideo();
  if (!error) return null;
  return (
    <p role="alert" className="py-1">
      {error}{' '}
      <a
        href={addressOnYouTube()}
        target="_blank"
        rel="noreferrer"
        className="underline decoration-rust underline-offset-4"
      >
        Watch on YouTube
      </a>
    </p>
  );
}

function Playback() {
  const { playing, play, pause, next, previous, isSingleVideo } = useVideo();
  const { shuffle, toggleShuffle, volume, setVolume } = useVideo();
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <div className="-ml-3 flex">
        <IconButton label="Previous" onClick={previous} disabled={isSingleVideo}>
          <path d="M4 3v10M13 3.5v9L6 8z" />
        </IconButton>
        {playing ? (
          <IconButton label="Pause video" onClick={pause}>
            <path d="M5 3v10M11 3v10" />
          </IconButton>
        ) : (
          <IconButton label="Play video" onClick={play}>
            <path d="M4 2.5v11L13 8z" />
          </IconButton>
        )}
        <IconButton label="Next" onClick={next} disabled={isSingleVideo}>
          <path d="M12 3v10M3 3.5v9L10 8z" />
        </IconButton>
        <IconButton
          label="Shuffle"
          onClick={toggleShuffle}
          disabled={isSingleVideo}
          aria-pressed={shuffle && !isSingleVideo}
        >
          <path d="M1.5 4.5h2.8l5.4 7h4.5M1.5 11.5h2.8l1.5-2M8.2 6.5l1.5-2h4.5M12.4 2.7l1.8 1.8-1.8 1.8M12.4 9.7l1.8 1.8-1.8 1.8" />
        </IconButton>
      </div>
      <label className="flex min-h-11 min-w-36 flex-1 items-center gap-3 text-sm max-sm:in-data-[layout=corner]:hidden">
        Volume
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          value={volume}
          onChange={(event) => setVolume(Number(event.target.value))}
          className="slider w-full max-w-40 min-w-0"
        />
      </label>
    </div>
  );
}

function IconButton({ label, children, ...rest }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="icon-button"
      {...rest}
    >
      <svg
        viewBox="0 0 16 16"
        className="size-4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    </button>
  );
}

function SizeControls() {
  const { current, size, setSize, slideTo, step, hide } = useVideo();

  function handleKeyDown(event) {
    const steps = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 };
    if (!(event.key in steps)) return;
    event.preventDefault();
    step(steps[event.key]);
  }

  return (
    <div className="size-controls">
      <div className="flex flex-wrap items-center gap-x-5">
        <label className="flex min-h-11 min-w-36 flex-1 items-center gap-3 text-sm">
          <span className="whitespace-nowrap">Video size</span>
          <input
            type="range"
            min="15"
            max={FULL}
            value={Math.round(size)}
            aria-valuetext={size === FULL ? 'Full' : `${Math.round(size)} percent`}
            onChange={(event) => slideTo(Number(event.target.value))}
            onKeyDown={handleKeyDown}
            className="slider w-full max-w-60 min-w-0"
          />
        </label>
        <div role="group" aria-label="Video size" className="flex gap-4 text-sm">
          {SIZES.map(([name, value]) => (
            <button
              key={name}
              type="button"
              aria-pressed={size === value}
              onClick={() => setSize(value)}
              className="min-h-11 border-b border-transparent hover:border-line aria-pressed:border-pine"
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-5 text-sm">
        {!current && <Playlists />}
        <FullScreenButton className="link" />
        <button type="button" className="link" onClick={hide}>
          Hide video
        </button>
      </div>
    </div>
  );
}

export function FullScreenButton({ className }) {
  const [isOn, toggle] = useFullScreen();
  if (!canFullScreen) return null;
  return (
    <button type="button" className={className} onClick={toggle}>
      {isOn ? 'Exit full screen' : 'Enter full screen'}
    </button>
  );
}

// The line between the video and the timer. The slider does the same thing for
// the keyboard, so screen readers can skip this one.
export function Divider() {
  const { startDrag } = useVideo();
  const ref = useRef(null);

  function handlePointerDown(event) {
    if (event.button !== 0) return;
    startDrag(event, measureSize(ref.current.parentElement));
  }

  return (
    <div ref={ref} aria-hidden="true" className="divider" onPointerDown={handlePointerDown}>
      <span className="divider-stone" />
    </div>
  );
}

// The size on screen can differ from the saved one in a small window, so start
// from what is really there.
function measureSize(stage) {
  const beside = getComputedStyle(stage).flexDirection === 'row';
  if (beside) {
    return (stage.querySelector('.video-pane').offsetWidth / window.innerWidth) * 100;
  }
  return (stage.querySelector('.video-frame').offsetHeight / (window.innerHeight - 72)) * 100;
}

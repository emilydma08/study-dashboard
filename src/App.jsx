import { useEffect, useState } from 'react';
import AwayDialog from './components/AwayDialog.jsx';
import ChooseData from './components/ChooseData.jsx';
import Forest from './components/Forest.jsx';
import FullStrip from './components/FullStrip.jsx';
import Header from './components/Header.jsx';
import LoginPrompt from './components/LoginPrompt.jsx';
import VideoPane, { Divider } from './components/VideoPane.jsx';
import WrapUp from './components/WrapUp.jsx';
import { FULL, stackedRoom } from './lib/videoSize.js';
import Goals from './screens/Goals.jsx';
import Log from './screens/Log.jsx';
import Stats from './screens/Stats.jsx';
import Study from './screens/Study.jsx';
import { useAppData } from './state/AppData.jsx';
import { useTimer } from './state/Timer.jsx';
import { useVideo } from './state/Video.jsx';

const SCREENS = ['Study', 'Goals', 'Stats', 'Log'];

// The screen is kept in the address (#goals), so refresh and Back work.
function useScreen() {
  const read = () =>
    SCREENS.find((name) => `#${name.toLowerCase()}` === window.location.hash) ?? 'Study';
  const [screen, setScreen] = useState(read);
  useEffect(() => {
    const update = () => setScreen(read());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return screen;
}

// Where the video goes. See "Video" in index.css for what each one looks like.
function layoutFor(screen, video) {
  if (video.hidden) return 'hidden';
  if (screen !== 'Study') return video.current ? 'corner' : 'hidden';
  return video.size === FULL ? 'full' : 'split';
}

export default function App() {
  const screen = useScreen();
  const video = useVideo();
  const layout = layoutFor(screen, video);
  const { timer } = useTimer();
  const { saveFailed, account } = useAppData();
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(''), 8000);
    return () => clearTimeout(id);
  }, [message]);

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip">
      <Forest faint={layout === 'split' || screen !== 'Study'} />
      {layout !== 'full' && <Header screens={SCREENS} current={screen} />}

      {saveFailed && account.status !== 'in' && (
        <p role="alert" className="px-gutter py-2 text-rust">
          Your changes can’t be saved. The browser’s storage is full or blocked.
        </p>
      )}

      <div
        className="stage"
        data-layout={layout}
        data-room={stackedRoom(video.size)}
        data-dragging={video.dragging || undefined}
        style={{ '--video-size': video.size }}
      >
        <VideoPane />
        {(layout === 'split' || video.dragging) && <Divider />}
        <main className="screen">
          {screen === 'Study' && <Study />}
          {screen === 'Goals' && <Goals />}
          {screen === 'Stats' && <Stats />}
          {screen === 'Log' && <Log onMessage={setMessage} />}
        </main>
        {layout === 'full' && <FullStrip />}
      </div>

      <p role="status" className="fixed inset-x-0 bottom-6 z-10 text-center">
        {message && (
          <span className="inline-block rounded-full bg-pine px-6 py-2.5 text-mist-light">
            {message}
          </span>
        )}
      </p>

      <LoginPrompt isWaiting={Boolean(timer?.away || timer?.wrapUp)} />
      {account.status === 'choosing' && <ChooseData />}
      {timer?.away && <AwayDialog />}
      {timer?.wrapUp && !timer.away && <WrapUp onMessage={setMessage} />}
    </div>
  );
}

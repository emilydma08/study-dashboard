import { createContext, useContext, useEffect, useRef, useState } from 'react';
import * as clock from '../lib/timer.js';
import { playChime, unlockSound } from '../lib/chime.js';
import { loadLastSeen, loadTimer, onOtherTabChange, saveLastSeen, saveTimer } from '../lib/storage.js';
import { onTick } from '../lib/ticker.js';
import { useAppData } from './AppData.jsx';
import { saveSession } from './actions.js';

const TimerContext = createContext(null);

// const { timer, pause, resume } = useTimer(); timer is null between sessions.
export const useTimer = () => useContext(TimerContext);

export const PHASE_NAMES = { focus: 'Focus', shortBreak: 'Short break', longBreak: 'Long break' };

// Runs once when the page loads. A long gap means the page was closed.
function loadSavedTimer() {
  const timer = loadTimer();
  const lastSeen = loadLastSeen();
  const now = Date.now();
  if (!timer || !lastSeen || now - lastSeen < clock.CLOSED_AFTER) return timer;
  return clock.returnFromAway(timer, lastSeen, now, true);
}

function titleFor(timer, now) {
  if (!timer) return 'Study';
  const name = timer.mode === 'pomodoro' ? PHASE_NAMES[timer.phase] : 'Study';
  if (timer.away) return 'Welcome back';
  if (timer.finished) return `${name} finished`;
  const time = clock.displayTime(timer, now);
  return timer.runningSince === null ? `Paused ${time}` : `${time} ${name}`;
}

export function TimerProvider({ children }) {
  const { data, update } = useAppData();
  const [timer, setTimer] = useState(loadSavedTimer);
  const lastTick = useRef(Date.now());

  // The tick below needs the newest values without being set up again.
  const latest = useRef();
  latest.current = { timer, settings: data.settings };

  function change(next) {
    latest.current.timer = next;
    setTimer(next);
    saveTimer(next);
  }

  useEffect(() => {
    function tick() {
      const now = Date.now();
      const { timer, settings } = latest.current;
      const gap = now - lastTick.current;

      if (timer) {
        if (gap > clock.ASLEEP_AFTER) {
          const back = clock.returnFromAway(timer, lastTick.current, now, false);
          if (back !== timer) change(back);
        } else {
          const { timer: next, ended } = clock.advance(timer, now);
          if (next !== timer) change(next);
          if (ended.length > 0) playChime(ended.at(-1), settings);
        }
      }
      if (gap >= 1000 || gap < 0) {
        lastTick.current = now;
        saveLastSeen(now);
      }
      document.title = titleFor(latest.current.timer, now);
    }

    saveTimer(latest.current.timer);
    saveLastSeen(Date.now());
    tick();
    const stopTicking = onTick(tick);
    const stopListening = onOtherTabChange({
      onTimer: (next) => {
        latest.current.timer = next;
        setTimer(next);
      },
    });
    window.addEventListener('pointerdown', unlockSound);
    window.addEventListener('keydown', unlockSound);
    return () => {
      stopTicking();
      stopListening();
      window.removeEventListener('pointerdown', unlockSound);
      window.removeEventListener('keydown', unlockSound);
    };
  }, []);

  const apply = (fn) => () => change(fn(latest.current.timer, Date.now()));

  const value = {
    timer,
    start: () => change(clock.startSession(data.settings, Date.now())),
    pause: apply(clock.pause),
    resume: apply(clock.resume),
    addFiveMinutes: apply(clock.addFiveMinutes),
    startNextPhase: apply(clock.startNextPhase),
    openWrapUp: apply(clock.openWrapUp),
    closeWrapUp: apply(clock.closeWrapUp),
    keepAwayTime: apply(clock.keepAwayTime),
    removeAwayTime: apply(clock.removeAwayTime),
    changeDraft: (changes) => change({ ...timer, draft: { ...timer.draft, ...changes } }),
    save: (studyMinutes) => {
      const { note, ratings } = timer.draft;
      update((data) => saveSession(data, timer, { studyMinutes, note, ratings }));
      change(null);
    },
    discard: () => change(null),
  };

  return <TimerContext value={value}>{children}</TimerContext>;
}

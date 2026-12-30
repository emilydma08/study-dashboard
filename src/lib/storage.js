// The only file that reads or writes this browser's saved data. If the user logs
// in, cloud.js keeps the same data in step with their account.
//
// "data" is everything worth keeping and syncing. The rest belongs to this
// device: "timer" is the session in progress, "video" is the video's size,
// volume, shuffle and current playlist, and "account" is the ID of the account
// this browser is in step with.
import { dayKey } from './dates.js';

const DATA_KEY = 'study-dashboard:data';
const TIMER_KEY = 'study-dashboard:timer';
const LAST_SEEN_KEY = 'study-dashboard:last-seen';
const VIDEO_KEY = 'study-dashboard:video';
const ACCOUNT_KEY = 'study-dashboard:account';

export const DATA_VERSION = 2;
const TIMER_VERSION = 1; // Raise this only if the shape of the timer changes.

// When the shape of the data changes, raise DATA_VERSION and add a step here.
// Each step takes data at that version and returns it at the next one.
const migrations = {
  1: (data) => ({ ...data, version: 2, playlists: [] }),
};

export function emptyData(now = Date.now()) {
  return {
    version: DATA_VERSION,
    settings: {
      mode: 'pomodoro',
      focusMin: 25,
      shortMin: 5,
      longMin: 15,
      rounds: 4,
      autoStart: false,
      timerMin: 50,
      volume: 0.6,
      muted: false,
      weekStart: 1,
      dayStart: 0, // The hour a new day starts. Missing in older data, which means 0.
    },
    tasks: [], // { id, text, done } for the session in progress
    selectedGoalIds: [], // long-term goals the session in progress counts toward
    // { id, name, targetHours, deadline, archived, addedHours, createdAt }
    goals: [], // A category is one with no target: its targetHours is null.
    hourGoals: [{ from: dayKey(now), daily: 2, weekly: 10 }],
    sessions: [], // see buildSession in actions.js
    playlists: [], // { id, name, url } added in the app
  };
}

export function migrate(data) {
  let current = data;
  while (current.version < DATA_VERSION) current = migrations[current.version](current);
  if (current.version !== DATA_VERSION) throw new Error(`Unknown data version ${current.version}`);
  return current;
}

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // Storage is full or blocked.
  }
}

export function loadData() {
  let text = null;
  try {
    text = localStorage.getItem(DATA_KEY);
    return text === null ? emptyData() : migrate(JSON.parse(text));
  } catch (error) {
    // Never overwrite something we couldn't read. Put a copy aside first.
    console.warn('Saved data could not be read, so a copy was kept.', error);
    if (text !== null) write(`${DATA_KEY}:unreadable-${Date.now()}`, text);
    return emptyData();
  }
}

export const saveData = (data) => write(DATA_KEY, data);

export function loadTimer() {
  const saved = read(TIMER_KEY);
  return saved?.version === TIMER_VERSION ? saved.timer : null;
}

export const saveTimer = (timer) => write(TIMER_KEY, timer && { version: TIMER_VERSION, timer });

export const loadLastSeen = () => read(LAST_SEEN_KEY);
export const saveLastSeen = (time) => write(LAST_SEEN_KEY, time);

const VIDEO_DEFAULTS = {
  size: 25,
  lastSplit: 25,
  hidden: false,
  volume: 60,
  shuffle: false,
  playlistId: null,
};
export const loadVideoPrefs = () => ({ ...VIDEO_DEFAULTS, ...read(VIDEO_KEY) });
export const saveVideoPrefs = (prefs) => write(VIDEO_KEY, prefs);

export const loadAccount = () => read(ACCOUNT_KEY);
export const saveAccount = (uid) => write(ACCOUNT_KEY, uid);

// Tells this tab when another tab saved something. Returns a function to stop.
export function onOtherTabChange({ onData, onTimer, onAccount }) {
  function handle(event) {
    if (event.key === DATA_KEY) {
      // The other tab runs a newer version of the app, so this one must update
      // too before it saves anything.
      if (read(DATA_KEY)?.version > DATA_VERSION) window.location.reload();
      else onData?.(loadData());
    }
    if (event.key === TIMER_KEY) onTimer?.(loadTimer());
    if (event.key === ACCOUNT_KEY) onAccount?.(loadAccount());
  }
  window.addEventListener('storage', handle);
  return () => window.removeEventListener('storage', handle);
}

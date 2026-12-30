// Turns the data into a file and back. A file is checked from top to bottom
// before any of it is used, because it may be damaged or not a backup at all.
import { dateFromKey, dayKey, LATEST_DAY_START } from './dates.js';
import { RATING_NAMES } from './ratings.js';
import { DATA_VERSION, emptyData, migrate } from './storage.js';
import { MAX_MINUTES } from './timer.js';
import { MODE_NAMES } from './words.js';
import { parseYouTubeLink } from './youtube.js';

const APP = 'study-dashboard';

export function createBackup(data, now = Date.now()) {
  const contents = { app: APP, exportedAt: new Date(now).toISOString(), data };
  return { name: `${APP}-${dayKey(now)}.json`, text: JSON.stringify(contents, null, 2) };
}

export function download({ name, text }) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Returns { data, exportedAt }, or { error } with a message to show.
export function readBackup(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return { error: 'That file isn’t a backup, or it’s damaged.' };
  }
  if (!isRecord(file) || file.app !== APP || !isRecord(file.data)) {
    return { error: 'That file isn’t a study dashboard backup.' };
  }
  if (file.data.version > DATA_VERSION) {
    return { error: 'That backup is from a newer version of this app. Update the app first.' };
  }

  let data;
  try {
    data = withDefaults(migrate(file.data));
  } catch {
    return { error: 'That backup is damaged.' };
  }
  const problem = findProblem(data);
  if (problem) return { error: `That backup is damaged: ${problem}.` };

  const goalIds = new Set(data.goals.map((goal) => goal.id));
  return {
    exportedAt: Date.parse(file.exportedAt) || null,
    data: {
      ...data,
      selectedGoalIds: data.selectedGoalIds.filter((id) => goalIds.has(id)),
      hourGoals: [...data.hourGoals].sort((a, b) => (a.from < b.from ? -1 : 1)),
    },
  };
}

// Only the parts the app knows, with defaults for settings the file doesn't have.
function withDefaults(data) {
  const empty = emptyData();
  const known = Object.keys(empty).map((key) => [key, data[key]]);
  return { ...Object.fromEntries(known), settings: { ...empty.settings, ...data.settings } };
}

// ---- Checks ----

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value) => typeof value === 'string';
// These also name documents in the account, which can't have just any name.
const isId = (value) => isText(value) && /^[A-Za-z0-9-]{1,100}$/.test(value);
const isYesNo = (value) => typeof value === 'boolean';
const isNumber = (value, min, max = Number.MAX_SAFE_INTEGER) =>
  typeof value === 'number' && value >= min && value <= max;
const isCount = (value, max) => Number.isInteger(value) && isNumber(value, 1, max);
const isDay = (value) =>
  isText(value) && /^\d{4}-\d{2}-\d{2}$/.test(value) && dayKey(dateFromKey(value)) === value;
const isListOf = (value, check) => Array.isArray(value) && value.every(check);

const isTask = (task) =>
  isRecord(task) && isId(task.id) && isText(task.text) && isYesNo(task.done);

const isAddedHours = (entry) =>
  isRecord(entry) && isId(entry.id) && isNumber(entry.hours, 0) && isDay(entry.date);

const isGoal = (goal) =>
  isRecord(goal) &&
  isId(goal.id) &&
  isText(goal.name) &&
  (goal.targetHours === null || isNumber(goal.targetHours, 1)) &&
  (goal.deadline == null || isDay(goal.deadline)) &&
  isYesNo(goal.archived) &&
  isListOf(goal.addedHours, isAddedHours);

const isHourGoal = (goal) =>
  isRecord(goal) && isDay(goal.from) && isNumber(goal.daily, 0, 24) && isNumber(goal.weekly, 0, 168);

const isRating = (value) => value == null || (Number.isInteger(value) && isNumber(value, 1, 5));
const isRatings = (ratings) =>
  ratings == null ||
  (isRecord(ratings) &&
    Object.entries(ratings).every(([kind, value]) => RATING_NAMES[kind] && isRating(value)));

const isSession = (session) =>
  isRecord(session) &&
  isId(session.id) &&
  isNumber(session.startedAt, 0) &&
  isNumber(session.endedAt, session.startedAt) &&
  isNumber(session.studyMinutes, 0, MAX_MINUTES) &&
  Object.hasOwn(MODE_NAMES, session.mode) &&
  isListOf(session.goalIds, isText) &&
  isListOf(session.tasks, isTask) &&
  isText(session.note) &&
  isRatings(session.ratings);

const isPlaylist = (item) =>
  isRecord(item) &&
  isId(item.id) &&
  isText(item.name) &&
  isText(item.url) &&
  !parseYouTubeLink(item.url).error;

const isSettings = (s) =>
  ['pomodoro', 'timer', 'stopwatch'].includes(s.mode) &&
  [s.focusMin, s.shortMin, s.longMin, s.rounds, s.timerMin].every((value) => isCount(value, 600)) &&
  isNumber(s.volume, 0, 1) &&
  isYesNo(s.autoStart) &&
  isYesNo(s.muted) &&
  (s.weekStart === 0 || s.weekStart === 1) &&
  Number.isInteger(s.dayStart) &&
  isNumber(s.dayStart, 0, LATEST_DAY_START);

// Returns what is wrong, such as "session 3 can't be read", or null.
function findProblem(data) {
  if (!isSettings(data.settings)) return 'the settings can’t be read';
  if (!isListOf(data.selectedGoalIds, isText)) return 'the chosen goals can’t be read';

  const lists = [
    ['task', data.tasks, isTask],
    ['long-term goal', data.goals, isGoal],
    ['daily and weekly goal', data.hourGoals, isHourGoal],
    ['session', data.sessions, isSession],
    ['playlist', data.playlists, isPlaylist],
  ];
  for (const [name, list, check] of lists) {
    if (!Array.isArray(list)) return `the ${name} list is missing`;
    const bad = list.findIndex((item) => !check(item));
    if (bad !== -1) return `${name} ${bad + 1} can’t be read`;
    const ids = list.map((item) => item.id ?? item.from);
    if (new Set(ids).size < ids.length) return `one ${name} is in there twice`;
  }
  if (data.hourGoals.length === 0) return 'the daily and weekly goals are missing';
  return null;
}

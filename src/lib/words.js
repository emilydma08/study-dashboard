// Wording that more than one screen uses.
import { formatDay, formatWeekday } from './dates.js';
import { isCategory } from './stats.js';
import { formatDuration } from './timer.js';

export const MODE_NAMES = {
  pomodoro: 'Pomodoro',
  timer: 'Timer',
  stopwatch: 'Stopwatch',
  manual: 'No timer', // Added by hand in the Log.
};

// "Sun Dec 27: 45 min of 2 h". Takes a day from weekSummary or dayHistory.
export function describeDay(day, today) {
  const date = `${formatWeekday(day.key, 'short')} ${formatDay(day.key, today)}`;
  if (day.key > today) return `${date}: still to come`;
  const amount = `${formatDuration(day.minutes)} of ${formatDuration(day.goalMinutes)}`;
  return `${date}: ${amount}${day.hit ? ', goal hit' : ''}`;
}

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

// "14 sessions, 3 long-term goals, and 1 task". Leaves out anything there is none of.
export function describeContents({ sessions, goals, tasks, playlists }) {
  const categories = goals.filter(isCategory).length;
  const parts = [
    [sessions.length, 'session'],
    [goals.length - categories, 'long-term goal'],
    [categories, 'category', 'categories'],
    [tasks.length, 'task'],
    [playlists.length, 'playlist'],
  ].filter(([count]) => count > 0);
  if (parts.length === 0) return 'Nothing yet';
  return new Intl.ListFormat('en').format(parts.map((part) => plural(...part)));
}

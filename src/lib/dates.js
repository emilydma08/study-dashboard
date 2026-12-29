// Dates in the user's own time zone. A "day key" is a string like '2026-12-27'.

export function dayKey(time) {
  const d = new Date(time);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

// The day that studying at this time counts toward. With a dayStart of 4, that is
// still the day before until 4 AM.
export function studyDay(time, dayStart = 0) {
  const d = new Date(time);
  if (d.getHours() < dayStart) d.setDate(d.getDate() - 1);
  return dayKey(d);
}

export const LATEST_DAY_START = 12;

export function dateFromKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// Goes through the calendar rather than adding 24 hours, so that days with a
// daylight saving change still work.
export function addDays(key, count) {
  const d = dateFromKey(key);
  d.setDate(d.getDate() + count);
  return dayKey(d);
}

// weekStart is 1 for Monday or 0 for Sunday.
export function weekDays(key, weekStart) {
  const daysIntoWeek = (dateFromKey(key).getDay() - weekStart + 7) % 7;
  const first = addDays(key, -daysIntoWeek);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

// How many days from one day key to another. Negative if it has passed.
export function daysBetween(from, to) {
  // Rounded, because a day with a daylight saving change isn't 24 hours.
  return Math.round((dateFromKey(to) - dateFromKey(from)) / 86_400_000);
}

// For a time field: '09:05'.
export function timeKey(time) {
  const d = new Date(time);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// The other way round: a day key and '09:05' to a timestamp.
export function timeFrom(key, clock) {
  const d = dateFromKey(key);
  const [hours, minutes] = clock.split(':').map(Number);
  d.setHours(hours, minutes);
  return d.getTime();
}

export function formatClock(time) {
  return new Date(time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// For a whole hour of the day, from 0 to 23.
export function formatHour(hour) {
  return hour === 0 ? 'Midnight' : formatClock(new Date(2000, 0, 1, hour));
}

export function formatLongDate(time) {
  return new Date(time).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
}

// "Sunday, December 27", with the year if it isn't this one.
export function formatFullDay(key, today) {
  const options = { weekday: 'long', month: 'long', day: 'numeric' };
  if (key.slice(0, 4) !== today.slice(0, 4)) options.year = 'numeric';
  return dateFromKey(key).toLocaleDateString([], options);
}

export const formatWeekday = (key, style) =>
  dateFromKey(key).toLocaleDateString([], { weekday: style });

// Leaves out the year unless it isn't this one: "Jan 15" or "Jan 15, 2028".
export function formatDay(key, today = dayKey(Date.now())) {
  const options = { month: 'short', day: 'numeric' };
  if (key.slice(0, 4) !== today.slice(0, 4)) options.year = 'numeric';
  return dateFromKey(key).toLocaleDateString([], options);
}

const range = new Intl.DateTimeFormat([], { month: 'short', day: 'numeric' });
export const formatDayRange = (from, to) => range.formatRange(dateFromKey(from), dateFromKey(to));

// Totals worked out from the saved sessions. Nothing here is ever stored.
import { addDays, studyDay, weekDays } from './dates.js';

// Study minutes for each day key that has any. A session belongs to the day it
// started, even if it ran into the next one. "dayStart" is the hour a new day
// starts, from the settings.
export function minutesByDay(sessions, dayStart) {
  const days = new Map();
  sessions.forEach((session) => {
    const key = studyDay(session.startedAt, dayStart);
    days.set(key, (days.get(key) ?? 0) + session.studyMinutes);
  });
  return days;
}

// hourGoals is a history, oldest first: [{ from: '2026-12-27', daily: 2, weekly: 10 }].
// A day uses the latest entry that had started by then.
export function hourGoalOn(hourGoals, key) {
  const started = hourGoals.filter((goal) => goal.from <= key);
  return started.at(-1) ?? hourGoals[0];
}

const isMet = (minutes, goalMinutes) => minutes > 0 && minutes >= goalMinutes;

function daySummary(key, totals, hourGoals) {
  const minutes = totals.get(key) ?? 0;
  const goalMinutes = hourGoalOn(hourGoals, key).daily * 60;
  return { key, minutes, goalMinutes, hit: isMet(minutes, goalMinutes) };
}

// The week that contains the day, with each day judged by the goal it had. The
// week itself uses the weekly goal it ended with, or has now.
export function weekSummary(data, key, totals = minutesByDay(data.sessions, data.settings.dayStart)) {
  const { hourGoals, settings } = data;
  const days = weekDays(key, settings.weekStart).map((key) => daySummary(key, totals, hourGoals));
  const minutes = days.reduce((sum, day) => sum + day.minutes, 0);
  const goalMinutes = hourGoalOn(hourGoals, days[6].key).weekly * 60;
  return { days, minutes, goalMinutes, hit: isMet(minutes, goalMinutes) };
}

// Every week from this one back to the first with a session, newest first.
export function weekHistory(data, today) {
  const totals = minutesByDay(data.sessions, data.settings.dayStart);
  const firstDay = [...totals.keys(), today].sort()[0];
  const weeks = [];
  let key = today;
  do {
    weeks.push(weekSummary(data, key, totals));
    key = addDays(weeks.at(-1).days[0].key, -1);
  } while (key >= firstDay);
  return weeks;
}

// A category is a long-term goal without a target. It only adds up the hours.
export const isCategory = (goal) => goal.targetHours === null;

export const goalsFirst = (goals) => [
  ...goals.filter((goal) => !isCategory(goal)),
  ...goals.filter(isCategory),
];

// Every selected goal gets the full length of the session.
export function minutesTowardGoal(goal, sessions) {
  const studied = sessions
    .filter((session) => session.goalIds.includes(goal.id))
    .reduce((sum, session) => sum + session.studyMinutes, 0);
  const addedByHand = goal.addedHours.reduce((sum, entry) => sum + entry.hours * 60, 0);
  return studied + addedByHand;
}

// ---- The Stats screen ----
// "days" is how many days to look at, counting today, or null for all time.

export function sessionsWithin(sessions, days, today, dayStart) {
  if (days === null) return sessions;
  const from = addDays(today, 1 - days);
  return sessions.filter((session) => studyDay(session.startedAt, dayStart) >= from);
}

export function summarize(sessions, dayStart) {
  const count = sessions.length;
  const minutes = sessions.reduce((sum, session) => sum + session.studyMinutes, 0);
  const longest = sessions.reduce((most, session) => Math.max(most, session.studyMinutes), 0);
  const totals = [...minutesByDay(sessions, dayStart).values()];
  const daysStudied = totals.filter((total) => total > 0).length;
  return {
    count,
    minutes,
    longest,
    average: count > 0 ? minutes / count : 0,
    perDayStudied: daysStudied > 0 ? minutes / daysStudied : 0,
  };
}

// Days in a row with some study, up to today. A day that isn't over yet doesn't
// break the streak, so before today's first session it counts up to yesterday.
export function dayStreak(sessions, today, dayStart) {
  const totals = minutesByDay(sessions, dayStart);
  const studied = (key) => totals.get(key) > 0;
  let key = studied(today) ? today : addDays(today, -1);
  let streak = 0;
  while (studied(key)) {
    streak += 1;
    key = addDays(key, -1);
  }
  return streak;
}

// Every day in the range, oldest first, each with the goal it had. All time goes
// back to the first session, and shows at least a week.
export function dayHistory({ sessions, hourGoals, settings }, days, today) {
  const totals = minutesByDay(sessions, settings.dayStart);
  let key = addDays(today, 1 - (days ?? 7));
  if (days === null) key = [...totals.keys(), key].sort()[0];
  const history = [];
  for (; key <= today; key = addDays(key, 1)) history.push(daySummary(key, totals, hourGoals));
  return history;
}

// Most hours first, then the time that has no goal to show. As on the Goals
// screen, a session with two goals counts in full for both.
export function minutesByGoal(sessions, goals) {
  const total = (test) =>
    sessions.filter(test).reduce((sum, session) => sum + session.studyMinutes, 0);
  const known = new Set(goals.map((goal) => goal.id));
  return [
    ...goals
      .map(({ id, name }) => ({ id, name, minutes: total((s) => s.goalIds.includes(id)) }))
      .sort((a, b) => b.minutes - a.minutes),
    {
      id: 'deleted',
      name: 'Deleted goals and categories',
      minutes: total((s) => s.goalIds.some((id) => !known.has(id))),
    },
    { id: 'none', name: 'No goal or category', minutes: total((s) => s.goalIds.length === 0) },
  ].filter((row) => row.minutes > 0);
}

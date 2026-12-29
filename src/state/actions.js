// Every change to the saved data. Each function takes the data and returns new
// data, so they are easy to test: update((data) => addTask(data, 'Read')).
import { studyDay } from '../lib/dates.js';
import { newId } from '../lib/id.js';
import { cleanRatings } from '../lib/ratings.js';

export function changeSettings(data, changes) {
  return { ...data, settings: { ...data.settings, ...changes } };
}

export function addTask(data, text) {
  return { ...data, tasks: [...data.tasks, { id: newId(), text, done: false }] };
}

export function toggleTask(data, id) {
  const tasks = data.tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
  return { ...data, tasks };
}

export function removeTask(data, id) {
  return { ...data, tasks: data.tasks.filter((task) => task.id !== id) };
}

// Daily and weekly hour goals. A change counts from today, so there is one entry
// for each day a goal was changed, and earlier days keep the goal they had.
export function setHourGoals(data, changes, today) {
  const goal = { ...data.hourGoals.at(-1), ...changes, from: today };
  const earlier = data.hourGoals.filter((entry) => entry.from < today);
  const last = earlier.at(-1);
  const isSame = last && last.daily === goal.daily && last.weekly === goal.weekly;
  return { ...data, hourGoals: isSame ? earlier : [...earlier, goal] };
}

// The hour a new day starts. A later hour can turn today back into yesterday, so a
// goal that was set "today" moves along with it instead of waiting for tomorrow.
export function setDayStart(data, dayStart, now) {
  return setHourGoals(changeSettings(data, { dayStart }), {}, studyDay(now, dayStart));
}

// Long-term goals.
export function addGoal(data, { name, targetHours, deadline = null }) {
  const goal = {
    id: newId(),
    name,
    targetHours,
    deadline,
    archived: false,
    addedHours: [],
    createdAt: Date.now(),
  };
  return {
    ...data,
    goals: [...data.goals, goal],
    selectedGoalIds: [...data.selectedGoalIds, goal.id],
  };
}

function changeGoal(data, id, change) {
  return { ...data, goals: data.goals.map((goal) => (goal.id === id ? change(goal) : goal)) };
}

const unselect = (data, id) => data.selectedGoalIds.filter((goalId) => goalId !== id);

export function editGoal(data, id, { name, targetHours, deadline }) {
  return changeGoal(data, id, (goal) => ({ ...goal, name, targetHours, deadline }));
}

export function archiveGoal(data, id) {
  const changed = changeGoal(data, id, (goal) => ({ ...goal, archived: true }));
  return { ...changed, selectedGoalIds: unselect(data, id) };
}

export function restoreGoal(data, id) {
  return changeGoal(data, id, (goal) => ({ ...goal, archived: false }));
}

// The sessions stay as they are, including the ID of the goal they counted toward.
export function deleteGoal(data, id) {
  return {
    ...data,
    goals: data.goals.filter((goal) => goal.id !== id),
    selectedGoalIds: unselect(data, id),
  };
}

// Hours added by hand count toward this goal only, not toward a day or a week.
export function addGoalHours(data, id, { hours, date }) {
  const entry = { id: newId(), hours, date };
  return changeGoal(data, id, (goal) => ({ ...goal, addedHours: [...goal.addedHours, entry] }));
}

export function removeGoalHours(data, id, entryId) {
  return changeGoal(data, id, (goal) => ({
    ...goal,
    addedHours: goal.addedHours.filter((entry) => entry.id !== entryId),
  }));
}

export function toggleGoalSelected(data, id) {
  const selected = data.selectedGoalIds.includes(id)
    ? data.selectedGoalIds.filter((goalId) => goalId !== id)
    : [...data.selectedGoalIds, id];
  return { ...data, selectedGoalIds: selected };
}

function buildSession(data, timer, { studyMinutes, note, ratings }) {
  return {
    id: timer.id,
    startedAt: timer.startedAt,
    endedAt: timer.stoppedAt,
    studyMinutes,
    mode: timer.mode,
    goalIds: data.selectedGoalIds,
    tasks: data.tasks,
    note: note.trim(),
    ratings: cleanRatings(ratings),
  };
}

// The session keeps a record of all its tasks. Only unfinished ones carry over.
export function saveSession(data, timer, details) {
  if (data.sessions.some((session) => session.id === timer.id)) return data;
  return {
    ...data,
    sessions: [...data.sessions, buildSession(data, timer, details)],
    tasks: data.tasks.filter((task) => !task.done),
  };
}

// ---- The Log ----
// details: { startedAt, studyMinutes, mode, goalIds, tasks, note, ratings }

const MINUTE = 60_000;

export function addSession(data, details) {
  const endedAt = details.startedAt + details.studyMinutes * MINUTE;
  const session = { id: newId(), endedAt, ...details, ratings: cleanRatings(details.ratings) };
  return { ...data, sessions: [...data.sessions, session] };
}

// From start to end, including any breaks and pauses. If there were none, the
// end moves with the minutes. If there were, it only moves if it has to.
function lengthAfterEdit(session, studyMinutes) {
  const length = session.endedAt - session.startedAt;
  if (studyMinutes === session.studyMinutes) return length;
  const hadPauses = length - session.studyMinutes * MINUTE >= MINUTE;
  const studied = studyMinutes * MINUTE;
  return hadPauses ? Math.max(length, studied) : studied;
}

export function editSession(data, id, details) {
  const sessions = data.sessions.map((session) => {
    if (session.id !== id) return session;
    const endedAt = details.startedAt + lengthAfterEdit(session, details.studyMinutes);
    return { ...session, ...details, endedAt, ratings: cleanRatings(details.ratings) };
  });
  return { ...data, sessions };
}

export function deleteSession(data, id) {
  return { ...data, sessions: data.sessions.filter((session) => session.id !== id) };
}

export function addPlaylist(data, { id, name, url }) {
  return { ...data, playlists: [...data.playlists, { id, name, url }] };
}

export function renamePlaylist(data, id, name) {
  const playlists = data.playlists.map((item) => (item.id === id ? { ...item, name } : item));
  return { ...data, playlists };
}

export function removePlaylist(data, id) {
  return { ...data, playlists: data.playlists.filter((item) => item.id !== id) };
}

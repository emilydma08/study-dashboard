import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, dayKey, weekDays } from '../src/lib/dates.js';
import { hourGoalOn, minutesByDay, minutesTowardGoal, weekSummary } from '../src/lib/stats.js';
import { emptyData, loadData, loadTimer, migrate, saveData, saveTimer } from '../src/lib/storage.js';
import { addGoal, addTask, saveSession, toggleTask } from '../src/state/actions.js';

const time = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const session = (startedAt, studyMinutes, goalIds = []) => ({ startedAt, studyMinutes, goalIds });

beforeEach(() => {
  const saved = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
    removeItem: (key) => saved.delete(key),
    keys: () => [...saved.keys()],
  });
});

describe('dates', () => {
  it('uses the local day', () => {
    expect(dayKey(time(27, 23, 59))).toBe('2026-12-27');
    expect(dayKey(time(28, 0, 0))).toBe('2026-12-28');
  });

  it('starts weeks on Monday or Sunday', () => {
    // 27 December 2026 is a Sunday.
    expect(weekDays('2026-12-27', 1)[0]).toBe('2026-12-21');
    expect(weekDays('2026-12-27', 0)[0]).toBe('2026-12-27');
  });

  it('steps over year ends and daylight saving changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(addDays('2026-11-02', -2)).toBe('2026-10-31');
  });
});

describe('totals', () => {
  it('puts a session that crosses midnight on the day it started', () => {
    const sessions = [session(time(26, 23, 30), 90), session(time(27, 10), 20)];
    expect([...minutesByDay(sessions)]).toEqual([
      ['2026-12-26', 90],
      ['2026-12-27', 20],
    ]);
  });

  it('keeps the goal each day had at the time', () => {
    const history = [
      { from: '2026-12-10', daily: 1, weekly: 5 },
      { from: '2026-12-23', daily: 3, weekly: 15 },
    ];
    expect(hourGoalOn(history, '2026-12-22').daily).toBe(1);
    expect(hourGoalOn(history, '2026-12-23').daily).toBe(3);
    expect(hourGoalOn(history, '2026-01-01').daily).toBe(1); // Before any goal was set.

    const data = {
      ...emptyData(),
      hourGoals: history,
      sessions: [session(time(22, 9), 60), session(time(23, 9), 60)],
    };
    const week = weekSummary(data, '2026-12-27');
    expect(week.days.map((day) => day.hit)).toEqual([false, true, false, false, false, false, false]);
    expect(week.minutes).toBe(120);
    expect(week.goalMinutes).toBe(900);
  });

  it('gives each selected goal the full time, plus hours added by hand', () => {
    const goal = { id: 'a', addedHours: [{ hours: 2 }] };
    const sessions = [session(time(20, 9), 30, ['a', 'b']), session(time(21, 9), 45, ['b'])];
    expect(minutesTowardGoal(goal, sessions)).toBe(150);
  });
});

describe('saving a session', () => {
  const timer = { id: 's1', mode: 'timer', startedAt: time(27, 9), stoppedAt: time(27, 10) };

  it('keeps all tasks with the session and carries over unfinished ones', () => {
    let data = addTask(addTask(emptyData(), 'Read'), 'Write');
    data = addGoal(toggleTask(data, data.tasks[0].id), { name: 'Thesis', targetHours: 40 });
    data = saveSession(data, timer, { studyMinutes: 55, note: ' good ' });

    expect(data.sessions[0].tasks.map((task) => [task.text, task.done])).toEqual([
      ['Read', true],
      ['Write', false],
    ]);
    expect(data.tasks.map((task) => task.text)).toEqual(['Write']);
    expect(data.sessions[0]).toMatchObject({ studyMinutes: 55, note: 'good', endedAt: time(27, 10) });
    expect(minutesTowardGoal(data.goals[0], data.sessions)).toBe(55);
  });

  it('cannot save the same session twice', () => {
    const once = saveSession(emptyData(), timer, { studyMinutes: 5, note: '' });
    expect(saveSession(once, timer, { studyMinutes: 5, note: '' })).toBe(once);
  });
});

describe('storage', () => {
  it('saves and loads', () => {
    const data = addTask(emptyData(), 'Read');
    saveData(data);
    expect(loadData()).toEqual(data);
    saveTimer({ id: 'x' });
    expect(loadTimer()).toEqual({ id: 'x' });
    saveTimer(null);
    expect(loadTimer()).toBe(null);
  });

  it('keeps a copy of anything it cannot read', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem('study-dashboard:data', '{broken');
    expect(loadData().sessions).toEqual([]);
    expect(localStorage.keys().some((key) => key.includes('unreadable'))).toBe(true);
  });

  it('brings data from phase 1 up to date without losing anything', () => {
    const { playlists, ...rest } = addTask(emptyData(), 'Read');
    const old = { ...rest, version: 1, sessions: [session(time(27, 9), 30)] };
    localStorage.setItem('study-dashboard:data', JSON.stringify(old));
    expect(loadData()).toEqual({ ...old, version: 2, playlists: [] });
  });

  it('keeps a session in progress when only the data version changes', () => {
    localStorage.setItem('study-dashboard:timer', '{"version":1,"timer":{"id":"x"}}');
    expect(loadTimer()).toEqual({ id: 'x' });
  });

  it('refuses data from a newer version of the app', () => {
    expect(() => migrate({ version: 999 })).toThrow();
  });
});

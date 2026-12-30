import { describe, expect, it } from 'vitest';
import {
  dayHistory, dayStreak, minutesByGoal, sessionsWithin, summarize,
} from '../src/lib/stats.js';
import { emptyData } from '../src/lib/storage.js';
import { addSession, deleteSession, editSession } from '../src/state/actions.js';

const at = (month, day, hour, minute = 0) => new Date(2026, month - 1, day, hour, minute).getTime();
const session = (id, startedAt, studyMinutes, goalIds = []) => ({
  id, startedAt, endedAt: startedAt + studyMinutes * 60_000, studyMinutes, mode: 'timer', goalIds,
  tasks: [], note: '', ratings: null,
});

// Worked out by hand. Today is Sunday, December 27.
//
//   Nov 10          200 min  thesis          only in "all time"
//   Nov 28          100 min  thesis          the 30th day back, so in "30 days"
//   Dec 20           40 min  -               8 days back, so not in "7 days"
//   Dec 21           90 min  thesis          the 7th day back, so in "7 days"
//   Dec 24           60 min  thesis, kanji
//   Dec 25           50 min  -               started 23:30, so not on the 26th
//   Dec 26           30 min  kanji
//   Dec 27   25 + 45 = 70    a deleted goal, and then thesis
const TODAY = '2026-12-27';
const sessions = [
  session('a', at(11, 10, 9), 200, ['thesis']),
  session('b', at(11, 28, 9), 100, ['thesis']),
  session('c', at(12, 20, 9), 40),
  session('d', at(12, 21, 9), 90, ['thesis']),
  session('e', at(12, 24, 9), 60, ['thesis', 'kanji']),
  session('f', at(12, 25, 23, 30), 50),
  session('g', at(12, 26, 14), 30, ['kanji']),
  session('h', at(12, 27, 8), 25, ['gone']),
  session('i', at(12, 27, 10), 45, ['thesis']),
];
const goals = [{ id: 'kanji', name: 'Kanji' }, { id: 'thesis', name: 'Thesis' }, { id: 'x', name: 'Unused' }];

describe('the numbers', () => {
  it('last 7 days: 90 + 60 + 50 + 30 + 25 + 45', () => {
    const result = summarize(sessionsWithin(sessions, 7, TODAY));
    expect(result).toEqual({
      count: 6,
      minutes: 300,
      longest: 90,
      average: 50, // 300 / 6 sessions
      perDayStudied: 60, // 300 / 5 days: 21, 24, 25, 26, 27
    });
  });

  it('last 30 days: 300 + 100 + 40', () => {
    const result = summarize(sessionsWithin(sessions, 30, TODAY));
    expect(result).toMatchObject({ count: 8, minutes: 440, longest: 100, average: 55 });
    expect(result.perDayStudied).toBeCloseTo(440 / 7);
  });

  it('all time: 440 + 200', () => {
    const result = summarize(sessionsWithin(sessions, null, TODAY));
    expect(result).toMatchObject({ count: 9, minutes: 640, longest: 200, perDayStudied: 80 });
    expect(result.average).toBeCloseTo(640 / 9);
  });

  it('is all zeros with no sessions', () => {
    expect(summarize([])).toEqual({ count: 0, minutes: 0, longest: 0, average: 0, perDayStudied: 0 });
  });

  it('does not count a day with a 0 minute session as studied', () => {
    const result = summarize([session('a', at(12, 26, 9), 0), session('b', at(12, 27, 9), 60)]);
    expect(result).toMatchObject({ count: 2, average: 30, perDayStudied: 60 });
  });
});

describe('streak', () => {
  it('counts back from today to the first day missed', () => {
    expect(dayStreak(sessions, TODAY)).toBe(4); // 24, 25, 26, 27
  });

  it('is not broken by a day that is not over yet', () => {
    expect(dayStreak(sessions, '2026-12-28')).toBe(4);
    expect(dayStreak(sessions, '2026-12-29')).toBe(0);
  });

  it('gives a session that crosses midnight to the day it started only', () => {
    const late = [session('a', at(12, 25, 23, 30), 120)];
    expect(dayStreak(late, '2026-12-25')).toBe(1);
    expect(dayStreak(late, '2026-12-26')).toBe(1);
    expect(dayStreak(late, '2026-12-27')).toBe(0);
  });

  it('goes over month ends and daylight saving changes', () => {
    const days = [[10, 30], [10, 31], [11, 1], [11, 2]];
    const list = days.map(([month, day]) => session(`${day}`, at(month, day, 0, 30), 10));
    expect(dayStreak(list, '2026-11-02')).toBe(4);
  });

  it('ignores 0 minute sessions', () => {
    expect(dayStreak([session('a', at(12, 27, 9), 0)], TODAY)).toBe(0);
  });
});

describe('hours per day', () => {
  const data = {
    ...emptyData(),
    sessions,
    hourGoals: [{ from: '2026-11-01', daily: 1, weekly: 5 }, { from: '2026-12-26', daily: 0.5, weekly: 5 }],
  };

  it('has every day, with the goal it had', () => {
    const days = dayHistory(data, 7, TODAY);
    expect(days.map((day) => day.minutes)).toEqual([90, 0, 0, 60, 50, 30, 70]);
    expect(days.map((day) => day.goalMinutes)).toEqual([60, 60, 60, 60, 60, 30, 30]);
    expect(days.map((day) => day.hit)).toEqual([true, false, false, true, false, true, true]);
  });

  it('covers 30 days, or everything since the first session', () => {
    const month = dayHistory(data, 30, TODAY);
    expect([month.length, month[0].key, month[0].minutes]).toEqual([30, '2026-11-28', 100]);
    const all = dayHistory(data, null, TODAY);
    expect([all.length, all[0].key, all.at(-1).key]).toEqual([48, '2026-11-10', TODAY]);
    expect(all.reduce((sum, day) => sum + day.minutes, 0)).toBe(640);
  });

  it('shows at least a week', () => {
    expect(dayHistory({ ...data, sessions: sessions.slice(-1) }, null, TODAY)).toHaveLength(7);
  });
});

describe('hours by long-term goal', () => {
  it('last 7 days', () => {
    expect(minutesByGoal(sessionsWithin(sessions, 7, TODAY), goals)).toEqual([
      { id: 'thesis', name: 'Thesis', minutes: 195 }, // 90 + 60 + 45
      { id: 'kanji', name: 'Kanji', minutes: 90 }, // 60 + 30
      { id: 'deleted', name: 'Deleted goals and categories', minutes: 25 },
      { id: 'none', name: 'No goal or category', minutes: 50 },
    ]);
  });
});

describe('changing the log', () => {
  const data = { ...emptyData(), sessions };
  const total = (changed) => summarize(sessionsWithin(changed.sessions, 7, TODAY)).minutes;
  const details = (changes) => {
    const { id, endedAt, ratings, ...rest } = sessions[8];
    return { ...rest, ...changes };
  };

  it('adds a session', () => {
    const changed = addSession(data, details({ startedAt: at(12, 23, 9), mode: 'manual' }));
    expect(changed.sessions.at(-1)).toMatchObject({ endedAt: at(12, 23, 9, 45), ratings: null });
    expect(total(changed)).toBe(345);
    expect(dayStreak(changed.sessions, TODAY)).toBe(5);
  });

  it('edits one, which can move it to another day', () => {
    const changed = editSession(data, 'g', details({ startedAt: at(12, 1, 9), studyMinutes: 30 }));
    expect(total(changed)).toBe(270);
    expect(dayStreak(changed.sessions, TODAY)).toBe(1);
  });

  it('deletes one', () => {
    const changed = deleteSession(data, 'g');
    expect(total(changed)).toBe(270);
    expect(changed.sessions).toHaveLength(8);
  });

  it('moves the end with the minutes, unless there were pauses', () => {
    const start = at(12, 27, 10);
    const end = (list, minutes) =>
      editSession({ ...data, sessions: list }, 'i', details({ studyMinutes: minutes })).sessions.at(-1).endedAt;
    expect(end(sessions, 30)).toBe(start + 30 * 60_000);
    const paused = [{ ...sessions[8], endedAt: start + 60 * 60_000 }]; // 45 min in an hour
    expect(end(paused, 30)).toBe(start + 60 * 60_000);
    expect(end(paused, 80)).toBe(start + 80 * 60_000);
    const seconds = [{ ...sessions[8], endedAt: start + 45.4 * 60_000 }];
    expect(end(seconds, 45)).toBe(start + 45.4 * 60_000);
  });
});

import { describe, expect, it } from 'vitest';
import { createBackup, readBackup } from '../src/lib/backup.js';
import { studyDay } from '../src/lib/dates.js';
import {
  dayHistory, dayStreak, hourGoalOn, sessionsWithin, summarize, weekHistory, weekSummary,
} from '../src/lib/stats.js';
import { emptyData } from '../src/lib/storage.js';
import { setDayStart, setHourGoals } from '../src/state/actions.js';

// December 27, 2026 is a Sunday, the last day of a week that starts on Monday.
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const session = (startedAt, studyMinutes) => ({ startedAt, studyMinutes, goalIds: [] });

// Three hours a day. Two on Sunday evening, and one after midnight.
const night = [session(at(27, 21), 120), session(at(28, 0, 30), 60)];
const dataWith = (dayStart, sessions = night) => {
  const data = emptyData(at(20, 9));
  return {
    ...data,
    sessions,
    settings: { ...data.settings, dayStart },
    hourGoals: [{ from: '2026-12-20', daily: 3, weekly: 3 }],
  };
};

describe('the hour a day starts', () => {
  it('decides which day a time counts toward', () => {
    expect(studyDay(at(28, 0), 4)).toBe('2026-12-27');
    expect(studyDay(at(28, 3, 59), 4)).toBe('2026-12-27');
    expect(studyDay(at(28, 4), 4)).toBe('2026-12-28');
    expect(studyDay(at(28, 23, 59), 4)).toBe('2026-12-28');
    expect(studyDay(new Date(2027, 0, 1, 2), 4)).toBe('2026-12-31');
  });

  it('is midnight by default, also for data from before the setting', () => {
    expect(studyDay(at(28, 0), 0)).toBe('2026-12-28');
    expect(studyDay(at(28, 0), undefined)).toBe('2026-12-28');
    const { dayStart, ...older } = emptyData().settings;
    expect(weekSummary({ ...dataWith(0), settings: older }, '2026-12-27').minutes).toBe(120);
  });

  it('goes by the clock when daylight saving changes', () => {
    // In the US, 2 AM becomes 3 AM on March 8 and 1 AM comes twice on November 1.
    expect(studyDay(new Date(2026, 2, 8, 3, 30), 4)).toBe('2026-03-07');
    expect(studyDay(new Date(2026, 2, 8, 4), 4)).toBe('2026-03-08');
    expect(studyDay(new Date(2026, 10, 1, 3, 59), 4)).toBe('2026-10-31');
    expect(studyDay(new Date(2026, 10, 1, 4), 4)).toBe('2026-11-01');
  });
});

describe('with days that start at 4 AM', () => {
  it('counts study after midnight toward the daily and the weekly goal', () => {
    const before = weekSummary(dataWith(0), '2026-12-27');
    expect([before.days[6].minutes, before.days[6].hit, before.hit]).toEqual([120, false, false]);
    const after = weekSummary(dataWith(4), '2026-12-27');
    expect([after.days[6].minutes, after.days[6].hit, after.hit]).toEqual([180, true, true]);
    expect(weekHistory(dataWith(4), '2026-12-28').map((week) => week.minutes)).toEqual([0, 180]);
  });

  it('does the same on the Stats screen', () => {
    expect(dayHistory(dataWith(4), 7, '2026-12-28').map((day) => day.minutes)).toEqual([0, 0, 0, 0, 0, 180, 0]);
    expect(summarize(night, 4).perDayStudied).toBe(180);
    expect(summarize(night, 0).perDayStudied).toBe(90);
    expect(sessionsWithin(night, 1, '2026-12-28', 4)).toEqual([]);
    expect(sessionsWithin(night, 1, '2026-12-28', 0)).toHaveLength(1);
  });

  it('keeps a streak that only had study after midnight', () => {
    const list = [session(at(25, 20), 30), session(at(27, 1), 30), session(at(27, 20), 30)];
    expect(dayStreak(list, '2026-12-27', 0)).toBe(1);
    expect(dayStreak(list, '2026-12-27', 4)).toBe(3);
  });
});

describe('changing it', () => {
  it('keeps a goal that was set after midnight, now that it is yesterday again', () => {
    let data = dataWith(0);
    data = setHourGoals(data, { daily: 5 }, studyDay(at(28, 1), 0));
    expect(data.hourGoals.at(-1).from).toBe('2026-12-28');

    data = setDayStart(data, 4, at(28, 1, 5));
    expect(data.settings.dayStart).toBe(4);
    expect(hourGoalOn(data.hourGoals, studyDay(at(28, 1, 5), 4)).daily).toBe(5);
    expect(data.hourGoals.map((goal) => goal.from)).toEqual(['2026-12-20', '2026-12-27']);
  });

  it('leaves the goals alone otherwise', () => {
    const data = setHourGoals(dataWith(0), { daily: 5 }, '2026-12-24');
    expect(setDayStart(data, 4, at(28, 15)).hourGoals).toEqual(data.hourGoals);
    expect(setDayStart(setDayStart(data, 4, at(28, 1)), 0, at(28, 1)).hourGoals).toEqual(data.hourGoals);
  });
});

describe('backups', () => {
  const fileWith = (dayStart) => {
    const data = emptyData();
    return createBackup({ ...data, settings: { ...data.settings, dayStart } }).text;
  };

  it('include it, and older ones get midnight', () => {
    expect(readBackup(fileWith(4)).data.settings.dayStart).toBe(4);
    expect(readBackup(fileWith(undefined)).data.settings.dayStart).toBe(0);
  });

  it.each([[-1], [4.5], [13], ['4'], [null]])('are refused if it is %s', (dayStart) => {
    expect(readBackup(fileWith(dayStart)).error).toMatch(/settings/);
  });
});

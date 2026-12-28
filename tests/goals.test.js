import { describe, expect, it } from 'vitest';
import { daysBetween } from '../src/lib/dates.js';
import { minutesTowardGoal, weekHistory, weekSummary } from '../src/lib/stats.js';
import { emptyData } from '../src/lib/storage.js';
import {
  addGoal, addGoalHours, archiveGoal, deleteGoal, editGoal, removeGoalHours, restoreGoal, setHourGoals,
} from '../src/state/actions.js';

// December 2026: the 7th, 14th, 21st and 28th are Mondays.
const time = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const session = (startedAt, studyMinutes, goalIds = []) => ({ startedAt, studyMinutes, goalIds });
const day = (number) => `2026-12-${String(number).padStart(2, '0')}`;
const start = (sessions = []) => ({ ...emptyData(time(7, 9)), sessions }); // 2 h a day, 10 h a week
const hits = (week) => week.days.map((item) => (item.hit ? 'x' : '.')).join('');

describe('daily and weekly goals', () => {
  it('judges past days by the goal they had at the time', () => {
    const sessions = [14, 15, 16, 17].map((number) => session(time(number, 9), 120));
    let data = start(sessions);
    expect(hits(weekSummary(data, day(17)))).toBe('xxxx...');

    data = setHourGoals(data, { daily: 3 }, day(16)); // Raised on Wednesday.
    expect(hits(weekSummary(data, day(17)))).toBe('xx.....');

    data = setHourGoals(data, { daily: 1 }, day(17)); // Lowered on Thursday.
    expect(hits(weekSummary(data, day(17)))).toBe('xx.x...');
    expect(data.hourGoals.map((goal) => goal.from)).toEqual([day(7), day(16), day(17)]);
  });

  it('keeps one entry however often the goal changes in a day', () => {
    let data = setHourGoals(start(), { daily: 1 }, day(10));
    data = setHourGoals(data, { daily: 12 }, day(10));
    data = setHourGoals(data, { weekly: 20 }, day(10));
    expect(data.hourGoals).toEqual([
      { from: day(7), daily: 2, weekly: 10 },
      { from: day(10), daily: 12, weekly: 20 },
    ]);
    data = setHourGoals(data, { daily: 2, weekly: 10 }, day(10)); // Changed back.
    expect(data.hourGoals).toEqual([{ from: day(7), daily: 2, weekly: 10 }]);
  });

  it('uses the weekly goal a week ended with', () => {
    let data = start([session(time(9, 9), 600), session(time(16, 9), 600)]);
    data = setHourGoals(data, { weekly: 12 }, day(17));
    const [thisWeek, lastWeek] = weekHistory(data, day(18));
    expect([thisWeek.goalMinutes, thisWeek.hit]).toEqual([720, false]);
    expect([lastWeek.goalMinutes, lastWeek.hit]).toEqual([600, true]);
  });

  it('lists every week back to the first session, newest first', () => {
    const data = start([session(time(8, 9), 30), session(time(27, 23, 50), 120)]);
    const weeks = weekHistory(data, day(28));
    expect(weeks.map((week) => week.days[0].key)).toEqual([day(28), day(21), day(14), day(7)]);
    // The session that ran past midnight belongs to Sunday the 27th.
    expect(weeks.map(hits)).toEqual(['.......', '......x', '.......', '.......']);
    expect(weeks.map((week) => week.minutes)).toEqual([0, 120, 0, 30]);
  });

  it('groups by Sunday weeks when that is the setting', () => {
    const data = start([session(time(27, 9), 120)]);
    data.settings = { ...data.settings, weekStart: 0 };
    expect(weekHistory(data, day(28)).map(hits)).toEqual(['x......']);
  });

  it('shows only this week before there are any sessions', () => {
    expect(weekHistory(start(), day(28))).toHaveLength(1);
  });

  it('works with half hours', () => {
    const data = setHourGoals(start([session(time(8, 9), 90)]), { daily: 1.5 }, day(8));
    expect(hits(weekSummary(data, day(8)))).toBe('.x.....');
  });
});

describe('long-term goals', () => {
  const withGoal = () => {
    const data = addGoal(start(), { name: 'Thesis', targetHours: 40, deadline: '2027-01-15' });
    const { id } = data.goals[0];
    return [{ ...data, sessions: [session(time(8, 9), 90, [id])] }, id];
  };

  it('can be edited without losing hours', () => {
    let [data, id] = withGoal();
    data = editGoal(data, id, { name: 'Final thesis', targetHours: 60, deadline: null });
    expect(data.goals[0]).toMatchObject({ id, name: 'Final thesis', targetHours: 60, deadline: null });
    expect(minutesTowardGoal(data.goals[0], data.sessions)).toBe(90);
  });

  it('adds and removes hours by hand, without changing any day', () => {
    let [data, id] = withGoal();
    data = addGoalHours(data, id, { hours: 2.5, date: day(1) });
    expect(minutesTowardGoal(data.goals[0], data.sessions)).toBe(240);
    expect(weekSummary(data, day(8)).minutes).toBe(90);
    data = removeGoalHours(data, id, data.goals[0].addedHours[0].id);
    expect(minutesTowardGoal(data.goals[0], data.sessions)).toBe(90);
  });

  it('keeps its hours when archived, and can come back', () => {
    let [data, id] = withGoal();
    data = archiveGoal(data, id);
    expect(data.selectedGoalIds).toEqual([]);
    expect(minutesTowardGoal(data.goals[0], data.sessions)).toBe(90);
    expect(restoreGoal(data, id).goals[0].archived).toBe(false);
  });

  it('leaves the sessions alone when deleted', () => {
    const [data, id] = withGoal();
    const after = deleteGoal(data, id);
    expect(after.goals).toEqual([]);
    expect(after.selectedGoalIds).toEqual([]);
    expect(after.sessions).toBe(data.sessions);
  });

  it('counts days to a deadline, across a daylight saving change', () => {
    expect(daysBetween('2026-12-27', '2027-01-15')).toBe(19);
    expect(daysBetween('2027-03-10', '2027-03-20')).toBe(10);
    expect(daysBetween('2026-12-27', '2026-12-25')).toBe(-2);
  });
});

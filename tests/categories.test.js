import { describe, expect, it } from 'vitest';
import { createBackup, readBackup } from '../src/lib/backup.js';
import { findChanges, fromDocs, toDocs } from '../src/lib/cloudDocs.js';
import { goalsFirst, isCategory, minutesByGoal, minutesTowardGoal } from '../src/lib/stats.js';
import { emptyData } from '../src/lib/storage.js';
import { describeContents } from '../src/lib/words.js';
import { addGoal, addGoalHours, addSession, archiveGoal, editGoal } from '../src/state/actions.js';

const startedAt = new Date(2026, 11, 28, 9).getTime();

// A category, and then a goal. Both have a session of 90 minutes, and the category
// has two more hours added by hand.
function start() {
  let data = addGoal(emptyData(), { name: 'Reading', targetHours: null });
  data = addGoal(data, { name: 'Thesis', targetHours: 40, deadline: '2027-01-15' });
  const [reading, thesis] = data.goals.map((goal) => goal.id);
  data = addGoalHours(data, reading, { hours: 2, date: '2026-12-01' });
  const details = { startedAt, studyMinutes: 90, mode: 'timer', goalIds: [reading, thesis], tasks: [], note: '' };
  return [addSession(data, details), reading, thesis];
}
const find = (data, id) => data.goals.find((goal) => goal.id === id);

describe('categories', () => {
  it('add up hours without a target', () => {
    const [data, reading, thesis] = start();
    expect(isCategory(find(data, reading))).toBe(true);
    expect(isCategory(find(data, thesis))).toBe(false);
    expect(minutesTowardGoal(find(data, reading), data.sessions)).toBe(210);
    expect(data.selectedGoalIds).toEqual([reading, thesis]);
  });

  it('can become a goal and back without losing hours', () => {
    let [data, reading] = start();
    data = editGoal(data, reading, { name: 'Reading', targetHours: 20, deadline: '2027-02-01' });
    expect(isCategory(find(data, reading))).toBe(false);
    expect(minutesTowardGoal(find(data, reading), data.sessions)).toBe(210);
    data = editGoal(data, reading, { name: 'Reading', targetHours: null, deadline: null });
    expect(find(data, reading)).toMatchObject({ targetHours: null, deadline: null });
    expect(minutesTowardGoal(find(data, reading), data.sessions)).toBe(210);
  });

  it('come after the goals, and can be archived', () => {
    const [data, reading] = start();
    expect(goalsFirst(data.goals).map((goal) => goal.name)).toEqual(['Thesis', 'Reading']);
    expect(isCategory(find(archiveGoal(data, reading), reading))).toBe(true);
  });

  it('have their own line in the stats', () => {
    const [data] = start();
    expect(minutesByGoal(data.sessions, data.goals).map((row) => [row.name, row.minutes])).toEqual([
      ['Reading', 90],
      ['Thesis', 90],
    ]);
  });

  it('are counted separately when describing the data', () => {
    const [data] = start();
    expect(describeContents(data)).toBe('1 session, 1 long-term goal, and 1 category');
    const more = addGoal(data, { name: 'Kanji', targetHours: null });
    expect(describeContents(more)).toBe('1 session, 1 long-term goal, and 2 categories');
  });

  it('come back from a backup and from the account', () => {
    const [data] = start();
    expect(readBackup(createBackup(data).text).data).toEqual(data);
    const docs = new Map([...toDocs(data)].map(([path, value], order) => [path, path === 'main' ? value : { ...value, order }]));
    expect(findChanges(data, fromDocs(docs))).toEqual([]);
  });

  it.each([[0], ['5'], [-1], [undefined]])('still need a real target otherwise: %s', (targetHours) => {
    const [data, reading] = start();
    const broken = editGoal(data, reading, { name: 'Reading', targetHours, deadline: null });
    expect(readBackup(createBackup(broken).text).error).toMatch(/long-term goal 1/);
  });
});

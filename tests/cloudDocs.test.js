import { describe, expect, it } from 'vitest';
import { combine, findChanges, fromDocs, hasMoreThan, isSame, toDocs } from '../src/lib/cloudDocs.js';
import { emptyData } from '../src/lib/storage.js';
import {
  addGoal, addPlaylist, addSession, addTask, changeSettings, removeTask, setHourGoals, toggleTask,
} from '../src/state/actions.js';

const start = new Date(2026, 11, 26, 9).getTime();
const details = { startedAt: start, studyMinutes: 50, mode: 'timer', goalIds: [], tasks: [], note: '' };

function sample() {
  let data = emptyData(start);
  data = addGoal(data, { name: 'Thesis', targetHours: 40 });
  data = addTask(addTask(data, 'First'), 'Second');
  data = addPlaylist(data, { id: 'p', name: 'Rain', url: 'https://youtu.be/M7lc1UVf-VE' });
  data = setHourGoals(data, { daily: 3 }, '2026-12-28');
  return addSession(data, details);
}

// What the account would hold after these changes.
function apply(docs, changes) {
  const result = new Map(docs);
  changes.forEach(({ path, value }, i) => {
    if (!value) result.delete(path);
    else if (path === 'main') result.set(path, value);
    else result.set(path, { ...value, order: result.get(path)?.order ?? result.size + i });
  });
  return result;
}

describe('data in the account', () => {
  it('comes back the same', () => {
    const data = sample();
    expect(fromDocs(apply(new Map(), findChanges(null, data)))).toEqual(data);
  });

  it('keeps lists in order, whatever order the documents arrive in', () => {
    const data = sample();
    const docs = apply(new Map(), findChanges(null, data));
    expect(fromDocs(new Map([...docs].reverse()))).toEqual(data);
  });

  it('only sends what changed', () => {
    const data = sample();
    const paths = (after) => findChanges(data, after).map(({ path, value }) => [path, value === null]);
    const [first] = data.tasks;
    expect(paths(data)).toEqual([]);
    expect(paths(structuredClone(data))).toEqual([]);
    expect(paths(toggleTask(data, first.id))).toEqual([[`tasks/${first.id}`, false]]);
    expect(paths(removeTask(data, first.id))).toEqual([[`tasks/${first.id}`, true]]);
    expect(paths(changeSettings(data, { muted: true }))).toEqual([['main', false]]);
    expect(paths(setHourGoals(data, { daily: 2 }, '2026-12-28'))).toEqual([['hourGoals/2026-12-28', true]]);
  });

  it('lets two devices change different things', () => {
    const data = sample();
    const docs = apply(new Map(), findChanges(null, data));
    const laptop = findChanges(data, addSession(data, { ...details, note: 'laptop' }));
    const tablet = findChanges(data, addTask(removeTask(data, data.tasks[0].id), 'Third'));
    const result = fromDocs(apply(apply(docs, laptop), tablet));
    expect(result.sessions.map((session) => session.note)).toEqual(['', 'laptop']);
    expect(result.tasks.map((task) => task.text)).toEqual(['Second', 'Third']);
  });
});

describe('isSame', () => {
  it('ignores the order of fields and fields that are undefined', () => {
    expect(isSame({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1, d: undefined })).toBe(true);
    expect(isSame({ a: null }, {})).toBe(false);
    expect(isSame([1, 2], [2, 1])).toBe(false);
    expect(isSame([], {})).toBe(false);
    expect(isSame(null, {})).toBe(false);
  });
});

describe('combining on first sign-in', () => {
  it('keeps everything from both, and the account’s version of what is in both', () => {
    const account = sample();
    const browser = addSession(toggleTask(account, account.tasks[0].id), { ...details, note: 'here' });
    const both = combine(account, browser);
    expect(both.sessions).toHaveLength(2);
    expect(both.tasks).toEqual(account.tasks);
    expect(both.settings).toEqual(account.settings);
  });

  it('has nothing to ask when the browser has nothing more', () => {
    const account = sample();
    expect(hasMoreThan(account, emptyData())).toBe(false);
    expect(hasMoreThan(account, removeTask(account, account.tasks[0].id))).toBe(false);
    expect(hasMoreThan(account, addTask(account, 'New'))).toBe(true);
    expect(hasMoreThan(emptyData(), account)).toBe(true);
  });
});

it('names every document', () => {
  expect([...toDocs(sample()).keys()].map((path) => path.split('/')[0])).toEqual([
    'main', 'sessions', 'goals', 'tasks', 'tasks', 'playlists', 'hourGoals', 'hourGoals',
  ]);
});

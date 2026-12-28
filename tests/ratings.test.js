import { describe, expect, it } from 'vitest';
import { readBackup, createBackup } from '../src/lib/backup.js';
import { cleanRatings, findPatterns, ratedSessions } from '../src/lib/ratings.js';
import { emptyData } from '../src/lib/storage.js';
import { closeWrapUp, openWrapUp, resume, startSession } from '../src/lib/timer.js';
import { addSession, editSession, saveSession } from '../src/state/actions.js';

const at = (hour, minute = 0, day = 20) => new Date(2026, 11, day, hour, minute).getTime();
const rated = (hour, studyMinutes, mode, focus, productivity = null, alertness = null) => ({
  startedAt: at(hour), studyMinutes, mode, ratings: { focus, productivity, alertness },
});

// Averaged by hand.
//   Morning    focus 5, 4, 4, 5 = 4.5    productivity 4, 4, 3 = 3.7 (one skipped)
//   Afternoon  focus 3, 3, 3    = 3.0    productivity 3, 3, 3 = 3.0
//   Evening    focus 2, 3, 2, 2 = 2.25   productivity 3, 4    = too few
//   Night      two sessions              too few
const sessions = [
  rated(8, 25, 'pomodoro', 5, 4), rated(9, 25, 'pomodoro', 4, 4),
  rated(11, 50, 'pomodoro', 4, 3), rated(5, 50, 'timer', 5),
  rated(12, 29, 'timer', 3, 3), rated(13, 30, 'timer', 3, 3), rated(16, 59, 'timer', 3, 3),
  rated(17, 60, 'pomodoro', 2, 3), rated(18, 89, 'pomodoro', 3, 4),
  rated(19, 90, 'pomodoro', 2), rated(21, 120, 'pomodoro', 2),
  rated(22, 90, 'stopwatch', 1), rated(4, 90, 'stopwatch', 5),
  { startedAt: at(9), studyMinutes: 25, mode: 'timer', ratings: null },
];
const [time, length, mode] = findPatterns(sessions);
const names = (groups) => groups.map((group) => [group.name, group.count]);

describe('patterns', () => {
  it('groups by the time a session started', () => {
    expect(names(time.groups)).toEqual([['Morning', 4], ['Afternoon', 3], ['Evening', 4]]);
    expect(names(time.tooSmall)).toEqual([['Night', 2]]);
    expect(time.groups.map((group) => group.averages.focus.value)).toEqual([4.5, 3, 2.25]);
  });

  it('counts each rating by itself, and needs three of it', () => {
    const [morning, , evening] = time.groups;
    expect(morning.averages.productivity).toEqual({ value: 11 / 3, count: 3 });
    expect(evening.averages.productivity).toBeNull();
    expect(morning.averages.alertness).toBeNull();
  });

  it('says what stands out', () => {
    expect(time.summary).toBe('Focus was highest in the morning (4.5) and lowest in the evening (2.3).');
  });

  it('groups by length', () => {
    expect(names(length.groups)).toEqual([['Under 30 min', 3], ['30 to 59 min', 4], ['90 min or more', 4]]);
    expect(names(length.tooSmall)).toEqual([['60 to 89 min', 2]]);
  });

  it('groups by mode', () => {
    expect(names(mode.groups)).toEqual([['Pomodoro', 7], ['Timer', 4]]);
    expect(names(mode.tooSmall)).toEqual([['Stopwatch', 2]]);
    expect(mode.groups[0].averages.focus.value).toBeCloseTo(22 / 7);
  });

  it('has nothing to say with one group, or with hardly any difference', () => {
    const morning = Array.from({ length: 15 }, () => rated(9, 25, 'timer', 4));
    expect(findPatterns(morning).map((pattern) => pattern.summary)).toEqual([null, null, null]);
    const evening = Array.from({ length: 5 }, () => rated(19, 25, 'timer', 4));
    expect(findPatterns([...morning, ...evening])[0].summary).toBe('Your ratings were about the same in each.');
  });

  it('counts a session as rated if it has any rating', () => {
    expect(ratedSessions(sessions)).toHaveLength(13);
    expect(cleanRatings({ focus: null })).toBeNull();
    expect(cleanRatings(undefined)).toBeNull();
    expect(cleanRatings({ alertness: 2 })).toEqual({ focus: null, productivity: null, alertness: 2 });
  });
});

describe('rating a session', () => {
  const settings = emptyData().settings;

  it('is saved from the wrap-up, and can be skipped', () => {
    const timer = openWrapUp(startSession(settings, at(9)), at(9, 25));
    expect(timer.draft.ratings).toBeNull();
    const save = (ratings) =>
      saveSession(emptyData(), timer, { studyMinutes: 25, note: '', ratings }).sessions[0].ratings;
    expect(save(null)).toBeNull();
    expect(save({ focus: 4 })).toEqual({ focus: 4, productivity: null, alertness: null });
  });

  it('is kept when going back to the timer', () => {
    const open = openWrapUp(startSession({ ...settings, mode: 'stopwatch' }, at(9)), at(9, 25));
    const rated = { ...open, draft: { ...open.draft, note: 'Good', ratings: { focus: 4 } } };
    const again = openWrapUp(resume(closeWrapUp(rated), at(9, 30)), at(9, 40));
    expect(again.draft).toMatchObject({ note: 'Good', ratings: { focus: 4 }, minutes: '35' });
  });

  it('can be added, changed and cleared in the log, and survives a backup', () => {
    const details = { startedAt: at(9), studyMinutes: 25, mode: 'timer', goalIds: [], tasks: [], note: '' };
    const data = addSession(emptyData(), { ...details, ratings: { focus: 5 } });
    expect(readBackup(createBackup(data).text).data).toEqual(data);
    const { id } = data.sessions[0];
    expect(editSession(data, id, { ...details, ratings: null }).sessions[0].ratings).toBeNull();
    data.sessions[0].ratings.focus = 6;
    expect(readBackup(createBackup(data).text).error).toMatch(/session 1/);
  });
});

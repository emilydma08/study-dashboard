import { describe, expect, it } from 'vitest';
import { createBackup, readBackup } from '../src/lib/backup.js';
import { emptyData } from '../src/lib/storage.js';
import { addGoal, addGoalHours, addPlaylist, addSession, addTask } from '../src/state/actions.js';

const start = new Date(2026, 11, 26, 9).getTime();

function fullData() {
  let data = emptyData(start);
  data = addGoal(data, { name: 'Thesis “final”', targetHours: 40, deadline: '2027-01-15' });
  const goalIds = [data.goals[0].id];
  data = addGoalHours(data, goalIds[0], { hours: 2.5, date: '2026-12-01' });
  data = addTask(data, 'Read chapter 4');
  data = addPlaylist(data, { id: 'p', name: 'Rain', url: 'https://youtu.be/M7lc1UVf-VE' });
  const tasks = [{ id: 't', text: 'Outline', done: true }];
  const details = { startedAt: start, studyMinutes: 50, mode: 'timer', goalIds, tasks, note: 'Good\n日本語' };
  return addSession(data, details);
}

const fileWith = (change) => {
  const file = JSON.parse(createBackup(fullData()).text);
  change(file.data, file);
  return JSON.stringify(file);
};

describe('backup', () => {
  it('brings back exactly what was exported', () => {
    const data = fullData();
    const { name, text } = createBackup(data, start);
    expect(name).toBe('study-dashboard-2026-12-26.json');
    expect(readBackup(text)).toEqual({ data, exportedAt: start });
    expect(readBackup(createBackup(emptyData(start), start).text).data).toEqual(emptyData(start));
  });

  it('updates a backup from an earlier version', () => {
    const text = fileWith((data) => {
      data.version = 1;
      delete data.playlists;
    });
    expect(readBackup(text).data).toMatchObject({ version: 2, playlists: [] });
  });

  it('fills in settings the file does not have', () => {
    const text = fileWith((data) => delete data.settings.weekStart);
    expect(readBackup(text).data.settings.weekStart).toBe(1);
  });

  it.each([
    ['', /isn’t a backup/],
    ['hello', /isn’t a backup/],
    ['null', /isn’t a study dashboard backup/],
    ['[]', /isn’t a study dashboard backup/],
    ['{"sessions":[]}', /isn’t a study dashboard backup/],
    [fileWith((data, file) => delete file.app), /isn’t a study dashboard backup/],
    [fileWith((data) => (data.version = 99)), /newer version/],
    [fileWith((data) => delete data.version), /damaged/],
  ])('refuses a file that is not a backup: %.20s', (text, message) => {
    expect(readBackup(text).error).toMatch(message);
  });

  it.each([
    ['no sessions list', (data) => delete data.sessions, /session list is missing/],
    ['text for minutes', (data) => (data.sessions[0].studyMinutes = '50'), /session 1/],
    ['ends before it starts', (data) => (data.sessions[0].endedAt = 5), /session 1/],
    ['unknown mode', (data) => (data.sessions[0].mode = 'toString'), /session 1/],
    ['empty session', (data) => data.sessions.push(null), /session 2/],
    ['the same session twice', (data) => data.sessions.push(data.sessions[0]), /session is in there twice/],
    ['impossible date', (data) => (data.goals[0].deadline = '2026-02-31'), /long-term goal 1/],
    ['no hour goals', (data) => (data.hourGoals = []), /daily and weekly goals are missing/],
    ['bad setting', (data) => (data.settings.focusMin = 0), /settings/],
    ['link that is not YouTube', (data) => (data.playlists[0].url = 'javascript:alert(1)'), /playlist 1/],
  ])('refuses a damaged one: %s', (_, change, message) => {
    const result = readBackup(fileWith(change));
    expect(result.error).toMatch(message);
    expect(result.data).toBeUndefined();
  });

  it('leaves out parts it does not know and goals that are gone', () => {
    const text = fileWith((data) => {
      data.surprise = 1;
      data.selectedGoalIds.push('gone');
    });
    const { data } = readBackup(text);
    expect(data).not.toHaveProperty('surprise');
    expect(data.selectedGoalIds).toEqual([data.goals[0].id]);
  });
});

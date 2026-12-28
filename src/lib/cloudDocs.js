// How the data is split up in the account. Every session, goal, task and so on is
// a document of its own, so two devices can change different things without
// overwriting each other. Nothing in this file talks to Firebase.

// Each list, and the field that names its documents.
export const LISTS = {
  sessions: 'id',
  goals: 'id',
  tasks: 'id',
  playlists: 'id',
  hourGoals: 'from',
};

// { 'main' => { version, settings, ... }, 'tasks/a1' => { id: 'a1', ... }, ... }
export function toDocs(data) {
  const { version, settings, selectedGoalIds } = data;
  const docs = new Map([['main', { version, settings, selectedGoalIds }]]);
  Object.entries(LISTS).forEach(([list, idField]) => {
    data[list].forEach((item) => docs.set(`${list}/${item[idField]}`, item));
  });
  return docs;
}

// The other way round. Documents have no order of their own, so each one in a
// list carries a number, "order", that the rest of the app never sees.
export function fromDocs(docs) {
  const data = { ...docs.get('main') };
  Object.keys(LISTS).forEach((list) => (data[list] = []));
  [...docs]
    .filter(([path]) => path !== 'main')
    .sort(([, a], [, b]) => a.order - b.order)
    .forEach(([path, { order, ...item }]) => data[path.split('/')[0]].push(item));
  data.hourGoals.sort((a, b) => (a.from < b.from ? -1 : 1));
  return data;
}

// Compares values, whatever order their fields are in. A field that is undefined
// counts as missing.
export function isSame(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => isSame(a[key], b[key]));
}

// The documents to write to get from one version of the data to another:
// [{ path, value }], where null means delete. Leave out "before" to get them all.
export function findChanges(before, after) {
  const old = before ? toDocs(before) : new Map();
  const now = toDocs(after);
  const changes = [];
  now.forEach((value, path) => {
    if (!isSame(old.get(path), value)) changes.push({ path, value });
  });
  old.forEach((value, path) => {
    if (!now.has(path)) changes.push({ path, value: null });
  });
  return changes;
}

// Adds what only this browser has to what is in the account. If something is in
// both, the account's version stays, and so do its settings and hour goals.
export function combine(account, browser) {
  const result = { ...account };
  ['sessions', 'goals', 'tasks', 'playlists'].forEach((list) => {
    const ids = new Set(account[list].map((item) => item.id));
    result[list] = [...account[list], ...browser[list].filter((item) => !ids.has(item.id))];
  });
  return result;
}

export const hasMoreThan = (account, browser) =>
  findChanges(account, combine(account, browser)).length > 0;

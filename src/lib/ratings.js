// The optional 1 to 5 ratings, and what they have in common.
// A session has ratings: { focus, productivity, alertness }, each 1 to 5 or null.
// If nothing was rated, ratings itself is null.
import { MODE_NAMES } from './words.js';

export const RATING_NAMES = { focus: 'Focus', productivity: 'Productivity', alertness: 'Alertness' };
const KINDS = Object.keys(RATING_NAMES);

export const RATED_NEEDED = 15; // Rated sessions before anything is compared.
export const GROUP_NEEDED = 3; // Ratings a group needs to be part of it.
const WORTH_SAYING = 0.5; // A smaller difference than this is "about the same".

export function cleanRatings(ratings) {
  const clean = Object.fromEntries(KINDS.map((kind) => [kind, ratings?.[kind] ?? null]));
  return KINDS.some((kind) => clean[kind] !== null) ? clean : null;
}

export const ratedSessions = (sessions) => sessions.filter((s) => cleanRatings(s.ratings) !== null);

// Three ways to put sessions in groups. "phrase" completes "Focus was highest ...".
const hourOf = (session) => new Date(session.startedAt).getHours();
const COMPARISONS = [
  {
    title: 'Time of day',
    groups: [
      { name: 'Morning', hint: '5 AM to noon', phrase: 'in the morning', test: (s) => hourOf(s) >= 5 && hourOf(s) < 12 },
      { name: 'Afternoon', hint: 'noon to 5 PM', phrase: 'in the afternoon', test: (s) => hourOf(s) >= 12 && hourOf(s) < 17 },
      { name: 'Evening', hint: '5 to 10 PM', phrase: 'in the evening', test: (s) => hourOf(s) >= 17 && hourOf(s) < 22 },
      { name: 'Night', hint: '10 PM to 5 AM', phrase: 'at night', test: (s) => hourOf(s) >= 22 || hourOf(s) < 5 },
    ],
  },
  {
    title: 'Session length',
    groups: [
      ['Under 30 min', 0, 30],
      ['30 to 59 min', 30, 60],
      ['60 to 89 min', 60, 90],
      ['90 min or more', 90, Infinity],
    ].map(([name, from, to]) => ({
      name,
      phrase: `in sessions of ${name.toLowerCase()}`,
      test: (s) => s.studyMinutes >= from && s.studyMinutes < to,
    })),
  },
  {
    title: 'Timer mode',
    groups: Object.entries(MODE_NAMES).map(([mode, name]) => ({
      name,
      phrase: mode === 'manual' ? 'without a timer' : `with ${name}`,
      test: (s) => s.mode === mode,
    })),
  },
];

function averageOf(sessions, kind) {
  const values = sessions.map((session) => session.ratings[kind]).filter((value) => value != null);
  if (values.length < GROUP_NEEDED) return null;
  return { value: values.reduce((sum, value) => sum + value, 0) / values.length, count: values.length };
}

// The clearest difference between the groups, in words.
function summarize(groups) {
  const differences = KINDS.map((kind) => {
    const found = groups.filter((group) => group.averages[kind]);
    const sorted = found.sort((a, b) => b.averages[kind].value - a.averages[kind].value);
    const [high, low] = [sorted[0], sorted.at(-1)];
    const size = high ? high.averages[kind].value - low.averages[kind].value : 0;
    return { kind, high, low, size };
  }).sort((a, b) => b.size - a.size);

  const { kind, high, low, size } = differences[0];
  if (size < WORTH_SAYING) return 'Your ratings were about the same in each.';
  const [highest, lowest] = [high, low].map((group) => group.averages[kind].value.toFixed(1));
  return `${RATING_NAMES[kind]} was highest ${high.phrase} (${highest}) and lowest ${low.phrase} (${lowest}).`;
}

// Returns, for each comparison:
// { title, groups: [{ name, hint, count, averages: { focus: { value, count } } }],
//   tooSmall: [{ name, count }], summary }
// The summary is null when there are fewer than two groups to compare.
export function findPatterns(sessions) {
  const rated = ratedSessions(sessions);
  return COMPARISONS.map(({ title, groups }) => {
    const filled = groups
      .map(({ test, ...group }) => {
        const members = rated.filter(test);
        const averages = Object.fromEntries(KINDS.map((kind) => [kind, averageOf(members, kind)]));
        return { ...group, count: members.length, averages };
      })
      .filter((group) => group.count > 0);
    const isBigEnough = (group) => KINDS.some((kind) => group.averages[kind]);
    const big = filled.filter(isBigEnough);
    return {
      title,
      groups: big,
      tooSmall: filled.filter((group) => !isBigEnough(group)),
      summary: big.length > 1 ? summarize(big) : null,
    };
  });
}

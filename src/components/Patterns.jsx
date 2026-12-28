import { useMemo } from 'react';
import { findPatterns, GROUP_NEEDED, RATED_NEEDED, RATING_NAMES, ratedSessions } from '../lib/ratings.js';
import { plural } from '../lib/words.js';
import ProgressLine from './ProgressLine.jsx';

// Compares the ratings of all sessions, once there are enough of them.
export default function Patterns({ sessions }) {
  const count = ratedSessions(sessions).length;
  const patterns = useMemo(
    () => (count >= RATED_NEEDED ? findPatterns(sessions) : []),
    [sessions, count],
  );
  const left = RATED_NEEDED - count;

  return (
    <section aria-labelledby="patterns-heading" className="mt-14">
      <h2 id="patterns-heading" className="font-serif text-2xl">
        Patterns in your ratings
      </h2>
      {left > 0 ? (
        <div className="mt-2 max-w-md">
          <p className="text-pine-soft">
            Rate {plural(left, count > 0 ? 'more session' : 'session')} to see how time of day,
            session length and timer mode compare. You can rate a session when you save it, or later
            in the Log.
          </p>
          <div className="mt-4">
            <ProgressLine value={count} max={RATED_NEEDED} label="Rated sessions" />
          </div>
          <p className="mt-2 text-sm text-pine-soft">
            {count} of {RATED_NEEDED} rated
          </p>
        </div>
      ) : (
        <>
          <p className="mt-2 max-w-2xl text-sm text-pine-soft">
            Averages from all {count} rated sessions, whatever dates are chosen above. These are
            patterns, not causes: something else may explain them.
          </p>
          <div className="mt-6 grid gap-x-24 gap-y-12 lg:grid-cols-2">
            {patterns.map((pattern) => (
              <Comparison key={pattern.title} {...pattern} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function Comparison({ title, groups, tooSmall, summary }) {
  return (
    <div>
      <h3 className="heading">{title}</h3>
      <p className="mt-1">
        {summary ??
          `Nothing to compare yet. This needs two groups with ${GROUP_NEEDED} rated sessions each.`}
      </p>
      {summary && (
        <table className="mt-3 w-full table-fixed">
          <thead>
            <tr className="border-b border-line text-left text-sm text-pine-soft max-sm:text-[0.8125rem]">
              <th scope="col" className="w-[30%] pb-1.5 sm:w-[34%] font-normal">
                <span className="sr-only">{title}</span>
              </th>
              {Object.entries(RATING_NAMES).map(([kind, name]) => (
                <th key={kind} scope="col" className="pb-1.5 font-normal">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.name} className="border-b border-line">
                <th scope="row" className="py-2.5 pr-2 text-left font-normal" title={group.hint}>
                  {group.name}
                  <span className="block text-sm text-pine-soft">
                    {plural(group.count, 'session')}
                  </span>
                </th>
                {Object.keys(RATING_NAMES).map((kind) => (
                  <Average key={kind} average={group.averages[kind]} groupCount={group.count} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {tooSmall.length > 0 && (
        <p className="mt-3 text-sm text-pine-soft">
          Too few to compare: {tooSmall.map(({ name, count }) => `${name} (${count})`).join(', ')}.
        </p>
      )}
    </div>
  );
}

// The number, and a stone on a line from 1 to 5.
function Average({ average, groupCount }) {
  if (!average) return <td className="text-sm text-pine-soft">Too few</td>;
  const { value, count } = average;
  return (
    <td className="sm:pr-4">
      <span className="font-serif text-lg">{value.toFixed(1)}</span>
      {count < groupCount && <span className="text-sm text-pine-soft"> from {count}</span>}
      <span aria-hidden="true" className="relative mt-0.5 mr-2 block h-2.5">
        <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
        <span
          className="absolute top-0 size-2.5 -translate-x-1/2 rounded-full bg-moss"
          style={{ left: `${((value - 1) / 4) * 100}%` }}
        />
      </span>
    </td>
  );
}

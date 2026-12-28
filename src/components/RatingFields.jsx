import { RATING_NAMES } from '../lib/ratings.js';

// Five stones for each rating. All of it can be skipped. Used in the wrap-up and
// when editing a session. "ratings" can be null.
export default function RatingFields({ ratings, onChange }) {
  const hasAny = Object.values(ratings ?? {}).some((value) => value != null);
  return (
    <fieldset className="mt-6 min-w-0">
      <legend className="heading">How did it go?</legend>
      <p className="text-sm text-pine-soft">Optional. 1 is low and 5 is high.</p>
      {Object.entries(RATING_NAMES).map(([kind, name]) => (
        <div
          key={kind}
          role="radiogroup"
          aria-label={name}
          className="mt-1 flex items-center justify-between gap-2"
        >
          <span aria-hidden="true">{name}</span>
          <span className="flex">
            {[1, 2, 3, 4, 5].map((value) => (
              <label key={value} className="rating">
                <input
                  type="radio"
                  name={kind}
                  value={value}
                  checked={ratings?.[kind] === value}
                  onChange={() => onChange({ ...ratings, [kind]: value })}
                />
                <span>{value}</span>
              </label>
            ))}
          </span>
        </div>
      ))}
      {hasAny && (
        <button type="button" className="link text-sm" onClick={() => onChange(null)}>
          Clear ratings
        </button>
      )}
    </fieldset>
  );
}

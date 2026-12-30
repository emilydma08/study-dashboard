import { useId, useState } from 'react';
import { isCategory } from '../lib/stats.js';
import NumberField from './NumberField.jsx';

const TYPES = { goal: 'Goal', category: 'Category' };

// For a new goal or category, or for editing the one passed in.
export default function GoalForm({ goal, onSave, onCancel, children }) {
  const [name, setName] = useState(goal?.name ?? '');
  const [type, setType] = useState(goal && isCategory(goal) ? 'category' : 'goal');
  const [targetHours, setTargetHours] = useState(goal?.targetHours ?? 40);
  const [deadline, setDeadline] = useState(goal?.deadline ?? '');
  const [showError, setShowError] = useState(false);
  const typeName = useId();

  function handleSubmit(event) {
    event.preventDefault();
    if (!name.trim()) return setShowError(true);
    const target =
      type === 'goal' ? { targetHours, deadline: deadline || null } : { targetHours: null, deadline: null };
    onSave({ name: name.trim(), ...target });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2">
      <input
        aria-label="Name"
        placeholder="Name"
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          setShowError(false);
        }}
        aria-invalid={showError}
        autoFocus
        className="field w-full"
      />
      {showError && (
        <p role="alert" className="mt-2 text-rust">
          Give the {type} a name.
        </p>
      )}
      <fieldset className="mt-2 flex gap-6">
        <legend className="sr-only">Type</legend>
        {Object.entries(TYPES).map(([id, label]) => (
          <label key={id} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name={typeName}
              className="check"
              checked={type === id}
              onChange={() => setType(id)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      {type === 'goal' ? (
        <div className="mt-1 flex flex-wrap items-baseline gap-x-8 gap-y-2">
          <label className="flex items-baseline gap-2">
            Target
            <NumberField
              value={targetHours}
              onChange={setTargetHours}
              max={10000}
              className="w-20"
            />
            hours
          </label>
          <label className="flex items-baseline gap-2">
            Deadline
            <input
              type="date"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
              className="field"
            />
          </label>
        </div>
      ) : (
        <p className="mt-1 text-sm text-pine-soft">Tracks your hours, with no target.</p>
      )}
      {children}
      <div className="mt-2 flex gap-5">
        <button className="link">Save {type}</button>
        <button type="button" className="link" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

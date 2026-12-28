import { useState } from 'react';
import NumberField from './NumberField.jsx';

// For a new long-term goal, or for editing the one passed in.
export default function GoalForm({ goal, onSave, onCancel, children }) {
  const [name, setName] = useState(goal?.name ?? '');
  const [targetHours, setTargetHours] = useState(goal?.targetHours ?? 40);
  const [deadline, setDeadline] = useState(goal?.deadline ?? '');
  const [showError, setShowError] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    if (!name.trim()) return setShowError(true);
    onSave({ name: name.trim(), targetHours, deadline: deadline || null });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2">
      <input
        aria-label="Goal name"
        placeholder="Goal name"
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
          Give the goal a name.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-baseline gap-x-8 gap-y-2">
        <label className="flex items-baseline gap-2">
          Target
          <NumberField value={targetHours} onChange={setTargetHours} max={10000} className="w-20" />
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
      {children}
      <div className="mt-2 flex gap-5">
        <button className="link">Save goal</button>
        <button type="button" className="link" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

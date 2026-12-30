import { useState } from 'react';
import { goalsFirst, isCategory, minutesTowardGoal } from '../lib/stats.js';
import { formatDuration } from '../lib/timer.js';
import { useAppData } from '../state/AppData.jsx';
import { addGoal, toggleGoalSelected } from '../state/actions.js';
import GoalForm from './GoalForm.jsx';
import ProgressLine from './ProgressLine.jsx';

export default function GoalPicker() {
  const { data, update } = useAppData();
  const [adding, setAdding] = useState(false);
  const goals = data.goals.filter((goal) => !goal.archived);

  return (
    <section aria-labelledby="goals-heading" className="goals [grid-area:goals]">
      <h2 id="goals-heading" className="heading">
        Goals and categories
      </h2>
      <p className="mt-1 text-sm text-pine-soft">
        {goals.length > 0
          ? 'This session counts toward the ones you check.'
          : 'Something bigger to put your hours toward.'}
      </p>
      <GoalChecklist goals={goals} showProgress />
      {adding ? (
        <GoalForm
          onSave={(goal) => {
            update((data) => addGoal(data, goal));
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button type="button" className="link mt-1" onClick={() => setAdding(true)}>
          Add a goal or category
        </button>
      )}
    </section>
  );
}

// Also used in the wrap-up.
export function GoalChecklist({ goals, showProgress = false }) {
  const { data, update } = useAppData();
  return (
    <ul>
      {goalsFirst(goals).map((goal) => {
        const minutes = minutesTowardGoal(goal, data.sessions);
        return (
          <li key={goal.id} className="py-2.5">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="check mt-0.5"
                checked={data.selectedGoalIds.includes(goal.id)}
                onChange={() => update((data) => toggleGoalSelected(data, goal.id))}
              />
              <span className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-3">
                <span className="min-w-0 break-words">{goal.name}</span>
                {showProgress && (
                  <span className="text-sm leading-6 text-pine-soft">
                    {formatDuration(minutes)}
                    {!isCategory(goal) && ` of ${goal.targetHours} h`}
                  </span>
                )}
              </span>
            </label>
            {showProgress && !isCategory(goal) && (
              <div className="mt-2 ml-8">
                <ProgressLine
                  value={minutes}
                  max={goal.targetHours * 60}
                  label={`${goal.name}, share of target`}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

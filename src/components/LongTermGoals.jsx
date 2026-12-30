import { useRef, useState } from 'react';
import { daysBetween, formatDay } from '../lib/dates.js';
import { goalsFirst, isCategory, minutesTowardGoal } from '../lib/stats.js';
import { formatDuration } from '../lib/timer.js';
import { useAppData } from '../state/AppData.jsx';
import {
  addGoal, addGoalHours, archiveGoal, deleteGoal, editGoal, removeGoalHours, restoreGoal,
} from '../state/actions.js';
import { useToday } from '../state/useToday.js';
import Dialog from './Dialog.jsx';
import GoalForm from './GoalForm.jsx';
import NumberField from './NumberField.jsx';
import ProgressLine from './ProgressLine.jsx';

const kindOf = (goal) => (isCategory(goal) ? 'category' : 'goal');

// Long-term goals, and categories, which have no target.
export default function LongTermGoals() {
  const { data, update } = useAppData();
  const today = useToday();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null); // The goal being asked about.
  const heading = useRef(null);
  const goals = goalsFirst(data.goals);
  const active = goals.filter((goal) => !goal.archived);
  const archived = goals.filter((goal) => goal.archived);

  // The button that was pressed goes away with the goal, so move focus here.
  function changeAndRefocus(change) {
    update(change);
    setDeleting(null);
    setTimeout(() => heading.current?.focus());
  }

  return (
    <section aria-labelledby="long-term-heading">
      <h2
        id="long-term-heading"
        ref={heading}
        tabIndex={-1}
        className="font-serif text-2xl outline-none"
      >
        Goals and categories
      </h2>
      {data.goals.length === 0 && !adding && (
        <p className="mt-3 text-pine-soft">
          An exam, a project, a language. Give it a number of hours to reach, or make it a category
          to only track the time. Your sessions count toward it.
        </p>
      )}

      <ul>
        {active.map((goal) => (
          <Goal
            key={goal.id}
            goal={goal}
            minutes={minutesTowardGoal(goal, data.sessions)}
            today={today}
            onArchive={() => changeAndRefocus((data) => archiveGoal(data, goal.id))}
            onDelete={() => setDeleting(goal)}
          />
        ))}
      </ul>

      {adding ? (
        <div className="mt-5">
          <GoalForm
            onSave={(goal) => {
              update((data) => addGoal(data, goal));
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      ) : (
        <button type="button" className="link mt-4" onClick={() => setAdding(true)}>
          Add a goal or category
        </button>
      )}

      {archived.length > 0 && (
        <details className="mt-8 border-t border-line pt-2">
          <summary className="link flex cursor-pointer items-center">
            Archived ({archived.length})
          </summary>
          <ul>
            {archived.map((goal) => (
              <li key={goal.id} className="flex flex-wrap items-baseline gap-x-5 py-1.5">
                <span className="min-w-40 flex-1 break-words">
                  {goal.name}{' '}
                  <span className="text-sm text-pine-soft">
                    {formatDuration(minutesTowardGoal(goal, data.sessions))}
                    {!isCategory(goal) && ` of ${goal.targetHours} h`}
                  </span>
                </span>
                <span className="flex gap-5 text-sm">
                  <button
                    type="button"
                    className="link"
                    aria-label={`Restore ${goal.name}`}
                    onClick={() => changeAndRefocus((data) => restoreGoal(data, goal.id))}
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    className="link"
                    aria-label={`Delete ${goal.name}`}
                    onClick={() => setDeleting(goal)}
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {deleting && (
        <DeleteDialog
          goal={deleting}
          sessions={data.sessions}
          onCancel={() => setDeleting(null)}
          onArchive={() => changeAndRefocus((data) => archiveGoal(data, deleting.id))}
          onDelete={() => changeAndRefocus((data) => deleteGoal(data, deleting.id))}
        />
      )}
    </section>
  );
}

function deadlineText(deadline, today) {
  const days = daysBetween(today, deadline);
  if (days < 0) return `Was due ${formatDay(deadline, today)}`;
  if (days === 0) return 'Due today';
  return `Due ${formatDay(deadline, today)}, ${days === 1 ? 'tomorrow' : `in ${days} days`}`;
}

function Goal({ goal, minutes, today, onArchive, onDelete }) {
  const { update } = useAppData();
  const [open, setOpen] = useState(null); // null | 'edit' | 'hours'
  const hasTarget = !isCategory(goal);
  const reached = hasTarget && minutes >= goal.targetHours * 60;

  if (open === 'edit') {
    return (
      <li className="border-b border-line py-5">
        <GoalForm
          goal={goal}
          onSave={(changes) => {
            update((data) => editGoal(data, goal.id, changes));
            setOpen(null);
          }}
          onCancel={() => setOpen(null)}
        >
          <AddedHours goal={goal} today={today} />
        </GoalForm>
      </li>
    );
  }

  return (
    <li className="border-b border-line py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="min-w-0 font-serif text-xl break-words">{goal.name}</h3>
        <p>
          {formatDuration(minutes)}
          {hasTarget && <span className="text-pine-soft"> of {goal.targetHours} h</span>}
        </p>
      </div>
      {hasTarget && (
        <div className="mt-2">
          <ProgressLine
            value={minutes}
            max={goal.targetHours * 60}
            label={`${goal.name}, share of target`}
          />
        </div>
      )}
      {(goal.deadline || reached) && (
        <p className="mt-2 text-sm text-pine-soft">
          {reached ? 'Target reached' : deadlineText(goal.deadline, today)}
        </p>
      )}
      {open === 'hours' ? (
        <AddHours
          goal={goal}
          today={today}
          onAdd={(entry) => {
            update((data) => addGoalHours(data, goal.id, entry));
            setOpen(null);
          }}
          onCancel={() => setOpen(null)}
        />
      ) : (
        <div className="mt-1 flex flex-wrap gap-x-5 text-sm">
          {[
            ['Add hours', `Add hours to ${goal.name}`, () => setOpen('hours')],
            ['Edit', `Edit ${goal.name}`, () => setOpen('edit')],
            ['Archive', `Archive ${goal.name}`, onArchive],
            ['Delete', `Delete ${goal.name}`, onDelete],
          ].map(([text, label, onClick]) => (
            <button key={text} type="button" className="link" aria-label={label} onClick={onClick}>
              {text}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

function AddHours({ goal, today, onAdd, onCancel }) {
  const [hours, setHours] = useState(1);
  const [date, setDate] = useState(today);

  function handleSubmit(event) {
    event.preventDefault();
    onAdd({ hours, date: date || today });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2" aria-label={`Add hours to ${goal.name}`}>
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
        <label className="flex items-baseline gap-2">
          Add
          <NumberField
            value={hours}
            onChange={setHours}
            min={0.25}
            max={10000}
            step={0.25}
            autoFocus
            className="w-20"
          />
          {hours === 1 ? 'hour' : 'hours'}
        </label>
        <label className="flex items-baseline gap-2">
          Date
          <input
            type="date"
            value={date}
            max={today}
            onChange={(event) => setDate(event.target.value)}
            className="field"
          />
        </label>
      </div>
      <p className="mt-2 text-sm text-pine-soft">
        For study you didn’t time. It counts toward this {kindOf(goal)} only, not toward your day or
        week.
      </p>
      <div className="mt-1 flex gap-5">
        <button className="link">Save hours</button>
        <button type="button" className="link" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// Shown while editing, so a mistake can be taken out again.
function AddedHours({ goal, today }) {
  const { update } = useAppData();
  if (goal.addedHours.length === 0) return null;
  return (
    <div className="mt-4 text-sm">
      <h4 className="text-pine-soft">Added by hand</h4>
      <ul>
        {goal.addedHours.map((entry) => {
          const text = `${formatDuration(entry.hours * 60)} on ${formatDay(entry.date, today)}`;
          return (
            <li key={entry.id} className="flex items-center gap-5">
              {text}
              <button
                type="button"
                className="link"
                aria-label={`Remove ${text}`}
                onClick={() => update((data) => removeGoalHours(data, goal.id, entry.id))}
              >
                Remove
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DeleteDialog({ goal, sessions, onCancel, onArchive, onDelete }) {
  const count = sessions.filter((session) => session.goalIds.includes(goal.id)).length;
  return (
    <Dialog label={`Delete ${goal.name}?`} onClose={onCancel}>
      <h2 className="font-serif text-2xl break-words">Delete “{goal.name}”?</h2>
      <p className="mt-4">
        The {kindOf(goal)}{goal.addedHours.length > 0 && ' and the hours you added by hand'} will be gone for
        good.{' '}
        {count > 0 &&
          (count === 1
            ? 'The session that counted toward it stays.'
            : `The ${count} sessions that counted toward it stay.`)}
      </p>
      {!goal.archived && (
        <p className="mt-3">To put it away but keep its history, archive it instead.</p>
      )}
      <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className="button" onClick={onCancel}>
          Keep it
        </button>
        {!goal.archived && (
          <button type="button" className="link" onClick={onArchive}>
            Archive instead
          </button>
        )}
        <button type="button" className="link text-rust" onClick={onDelete}>
          Delete {kindOf(goal)}
        </button>
      </div>
    </Dialog>
  );
}

import { useState } from 'react';
import { dayKey, formatFullDay, studyDay, timeFrom, timeKey } from '../lib/dates.js';
import { newId } from '../lib/id.js';
import { goalsFirst } from '../lib/stats.js';
import { MAX_MINUTES, MINUTE, readMinutes } from '../lib/timer.js';
import { MODE_NAMES } from '../lib/words.js';
import { useAppData } from '../state/AppData.jsx';
import Dialog from './Dialog.jsx';
import RatingFields from './RatingFields.jsx';

// A new one ends now, more or less, after an hour.
function newSession() {
  const step = 5 * MINUTE;
  const startedAt = Math.floor((Date.now() - 60 * MINUTE) / step) * step;
  return { startedAt, studyMinutes: 60, mode: 'manual', goalIds: [], tasks: [], note: '' };
}

// For adding a session by hand, or for editing the one passed in.
export default function SessionForm({ session, onSave, onClose }) {
  const { data } = useAppData();
  const [original] = useState(() => session ?? newSession());
  const [date, setDate] = useState(dayKey(original.startedAt));
  const [time, setTime] = useState(timeKey(original.startedAt));
  const [minutes, setMinutes] = useState(String(original.studyMinutes));
  const [mode, setMode] = useState(original.mode);
  const [goalIds, setGoalIds] = useState(original.goalIds);
  const [tasks, setTasks] = useState(original.tasks);
  const [newTask, setNewTask] = useState('');
  const [ratings, setRatings] = useState(original.ratings ?? null);
  const [note, setNote] = useState(original.note);
  const [error, setError] = useState('');

  // Any goal in use, and any this session already has.
  const known = new Set(data.goals.map((goal) => goal.id));
  const goals = [
    ...goalsFirst(data.goals).filter(
      (goal) => !goal.archived || original.goalIds.includes(goal.id),
    ),
    ...original.goalIds
      .filter((id) => !known.has(id))
      .map((id) => ({ id, name: 'Deleted goal or category' })),
  ];

  const allTasks = newTask.trim()
    ? [...tasks, { id: newId(), text: newTask.trim(), done: true }]
    : tasks;

  function addTask() {
    setTasks(allTasks);
    setNewTask('');
  }

  const changeTask = (id, changes) =>
    setTasks(tasks.map((task) => (task.id === id ? { ...task, ...changes } : task)));

  function toggleGoal(id) {
    setGoalIds(goalIds.includes(id) ? goalIds.filter((other) => other !== id) : [...goalIds, id]);
  }

  function handleSubmit(event) {
    event.preventDefault();
    const studyMinutes = readMinutes(minutes);
    if (!date || !time) return setError('Enter the date and the time you started.');
    if (studyMinutes === null) {
      return setError(`Enter the minutes as a whole number from 0 to ${MAX_MINUTES}.`);
    }
    // The fields have no seconds, so keep the exact start unless it was changed.
    const moved = date !== dayKey(original.startedAt) || time !== timeKey(original.startedAt);
    const startedAt = moved ? timeFrom(date, time) : original.startedAt;
    const changed = !session || moved || studyMinutes !== original.studyMinutes;
    if (changed && startedAt + studyMinutes * MINUTE > Date.now()) {
      return setError('That ends in the future. Check the date, the time and the minutes.');
    }
    onSave({
      startedAt,
      studyMinutes,
      mode,
      goalIds,
      tasks: allTasks
        .map((task) => ({ ...task, text: task.text.trim() }))
        .filter((task) => task.text),
      note: note.trim(),
      ratings,
    });
  }

  // The date is the one on the calendar, so say so if it counts toward another.
  const countsAs = date && time ? studyDay(timeFrom(date, time), data.settings.dayStart) : date;

  const title = session ? 'Edit session' : 'Add a session';
  return (
    <Dialog label={title} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <h2 className="font-serif text-2xl">{title}</h2>

        <div className="mt-5 flex flex-wrap gap-x-7 gap-y-4">
          <Field label="Date">
            <input
              type="date"
              value={date}
              max={dayKey(Date.now())}
              onChange={(event) => setDate(event.target.value)}
              className="field"
            />
          </Field>
          <Field label="Started at">
            <input
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="field"
            />
          </Field>
          <Field label="Minutes studied">
            <input
              type="number"
              inputMode="numeric"
              min="0"
              max={MAX_MINUTES}
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
              className="field w-24"
            />
          </Field>
          <Field label="Mode">
            <select value={mode} onChange={(event) => setMode(event.target.value)} className="field">
              {Object.entries(MODE_NAMES).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {countsAs !== date && (
          <p className="mt-3 text-sm text-pine-soft">
            This counts toward {formatFullDay(countsAs, date)}.
          </p>
        )}

        {goals.length > 0 && (
          <fieldset className="mt-6">
            <legend className="heading">Counts toward</legend>
            {goals.map((goal) => (
              <label key={goal.id} className="flex items-start gap-3 py-2">
                <input
                  type="checkbox"
                  className="check mt-0.5"
                  checked={goalIds.includes(goal.id)}
                  onChange={() => toggleGoal(goal.id)}
                />
                <span className="min-w-0 break-words">{goal.name}</span>
              </label>
            ))}
          </fieldset>
        )}

        <fieldset className="mt-6">
          <legend className="heading">Tasks</legend>
          {tasks.map((task) => (
            <div key={task.id} className="flex items-center gap-3">
              <input
                type="checkbox"
                aria-label={`${task.text}, done`}
                className="check"
                checked={task.done}
                onChange={() => changeTask(task.id, { done: !task.done })}
              />
              <input
                aria-label="Task"
                value={task.text}
                onChange={(event) => changeTask(task.id, { text: event.target.value })}
                className="field min-w-0 flex-1"
              />
              <button
                type="button"
                className="link text-sm"
                aria-label={`Remove ${task.text}`}
                onClick={() => setTasks(tasks.filter((other) => other.id !== task.id))}
              >
                Remove
              </button>
            </div>
          ))}
          <div className="mt-1 flex items-end gap-3">
            <input
              aria-label="New task"
              placeholder="Add a task"
              value={newTask}
              onChange={(event) => setNewTask(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || !newTask.trim()) return;
                event.preventDefault(); // Add the task instead of saving the form.
                addTask();
              }}
              className="field min-w-0 flex-1"
            />
            <button type="button" className="link" onClick={addTask}>
              Add
            </button>
          </div>
        </fieldset>

        <RatingFields ratings={ratings} onChange={setRatings} />

        <label className="mt-6 block">
          <span className="heading">Note</span>
          <textarea
            rows="2"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional"
            className="field block w-full resize-y py-2"
          />
        </label>

        {error && (
          <p role="alert" className="mt-5 text-rust">
            {error}
          </p>
        )}
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
          <button className="button">Save</button>
          <button type="button" className="link" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function Field({ label, children }) {
  return (
    <label className="flex flex-col text-sm text-pine-soft">
      {label}
      <span className="flex text-base text-pine">{children}</span>
    </label>
  );
}

import { useState } from 'react';
import { formatClock } from '../lib/dates.js';
import { formatDuration, MAX_MINUTES, readMinutes } from '../lib/timer.js';
import { useAppData } from '../state/AppData.jsx';
import { useTimer } from '../state/Timer.jsx';
import { toggleTask } from '../state/actions.js';
import Dialog from './Dialog.jsx';
import { GoalChecklist } from './GoalPicker.jsx';
import RatingFields from './RatingFields.jsx';

export default function WrapUp({ onMessage }) {
  const { data, update } = useAppData();
  const { timer, changeDraft, closeWrapUp, save, discard } = useTimer();
  const [askDiscard, setAskDiscard] = useState(false);

  const { minutes, note } = timer.draft;
  const studyMinutes = readMinutes(minutes);
  const valid = studyMinutes !== null;
  const goals = data.goals.filter((goal) => !goal.archived);

  function handleSave(event) {
    event.preventDefault();
    if (!valid) return;
    save(studyMinutes);
    onMessage(`Session saved: ${formatDuration(studyMinutes)}.`);
  }

  function handleDiscard() {
    discard();
    onMessage('Session discarded.');
  }

  if (askDiscard) {
    return (
      <Dialog key="discard" label="Discard this session?" onClose={() => setAskDiscard(false)}>
        <h2 className="font-serif text-2xl">Discard this session?</h2>
        <p className="mt-4">
          {valid ? formatDuration(studyMinutes) : 'This time'} won’t be saved, and neither will the
          note. Your tasks stay on the list.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="button" className="button" onClick={() => setAskDiscard(false)}>
            Keep it
          </button>
          <button type="button" className="link text-rust" onClick={handleDiscard}>
            Discard session
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog key="wrap-up" label="Wrap up" onClose={closeWrapUp}>
      <form onSubmit={handleSave} noValidate>
        <h2 className="font-serif text-2xl">Wrap up</h2>
        <p className="mt-1 text-pine-soft">
          {formatClock(timer.startedAt)} to {formatClock(timer.stoppedAt)}. Breaks and pauses aren’t counted.
        </p>

        <label className="mt-5 flex items-baseline gap-3">
          <span className="sr-only">Study time in minutes</span>
          <input
            type="number"
            inputMode="numeric"
            min="0"
            max={MAX_MINUTES}
            value={minutes}
            onChange={(event) => changeDraft({ minutes: event.target.value })}
            aria-invalid={!valid}
            aria-describedby={valid ? undefined : 'minutes-error'}
            className="field w-32 text-center font-serif text-5xl"
          />
          <span aria-hidden="true">minutes studied</span>
        </label>
        {!valid && (
          <p id="minutes-error" role="alert" className="mt-2 text-rust">
            Enter a whole number from 0 to {MAX_MINUTES}.
          </p>
        )}

        {data.tasks.length > 0 && (
          <fieldset className="mt-7">
            <legend className="heading">Tasks</legend>
            <p className="text-sm text-pine-soft">Unfinished ones carry over to your next session.</p>
            {data.tasks.map((task) => (
              <label key={task.id} className="flex items-start gap-3 py-2">
                <input
                  type="checkbox"
                  className="check mt-0.5"
                  checked={task.done}
                  onChange={() => update((data) => toggleTask(data, task.id))}
                />
                <span className="min-w-0 break-words">{task.text}</span>
              </label>
            ))}
          </fieldset>
        )}

        {goals.length > 0 && (
          <fieldset className="mt-6">
            <legend className="heading">Counts toward</legend>
            <GoalChecklist goals={goals} />
          </fieldset>
        )}

        <RatingFields
          ratings={timer.draft.ratings}
          onChange={(ratings) => changeDraft({ ratings })}
        />

        <label className="mt-6 block">
          <span className="heading">Note</span>
          <textarea
            rows="2"
            value={note}
            onChange={(event) => changeDraft({ note: event.target.value })}
            placeholder="Optional"
            className="field block w-full resize-y py-2"
          />
        </label>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
          <button className="button">Save session</button>
          <button type="button" className="link" onClick={closeWrapUp}>
            Back to timer
          </button>
          <button type="button" className="link" onClick={() => setAskDiscard(true)}>
            Discard
          </button>
        </div>
      </form>
    </Dialog>
  );
}

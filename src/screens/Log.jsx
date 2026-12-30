import { useMemo, useRef, useState } from 'react';
import BackupDialog from '../components/BackupDialog.jsx';
import Dialog from '../components/Dialog.jsx';
import SessionForm from '../components/SessionForm.jsx';
import { dayKey, formatClock, formatFullDay, studyDay } from '../lib/dates.js';
import { minutesByDay } from '../lib/stats.js';
import { cleanRatings, RATING_NAMES } from '../lib/ratings.js';
import { formatDuration } from '../lib/timer.js';
import { MODE_NAMES } from '../lib/words.js';
import { useAppData } from '../state/AppData.jsx';
import { addSession, deleteSession, editSession } from '../state/actions.js';
import { useToday } from '../state/useToday.js';

const SESSIONS_AT_FIRST = 30;

export default function Log({ onMessage }) {
  const { data, update } = useAppData();
  const { sessions } = data;
  const { dayStart } = data.settings;
  const today = useToday();
  const [shown, setShown] = useState(SESSIONS_AT_FIRST);
  const [open, setOpen] = useState(null); // 'add' | 'backup' | { edit: session } | { remove: session }
  const heading = useRef(null);
  const close = () => setOpen(null);

  const days = useMemo(() => groupByDay(sessions, shown, dayStart), [sessions, shown, dayStart]);
  const totals = useMemo(() => minutesByDay(sessions, dayStart), [sessions, dayStart]);
  const goalNames = new Map(data.goals.map((goal) => [goal.id, goal.name]));

  function save(change, message) {
    update(change);
    close();
    onMessage(message);
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-gutter pt-6 pb-20">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8">
        <h1 ref={heading} tabIndex={-1} className="font-serif text-3xl outline-none">
          Log
        </h1>
        <div className="flex gap-6">
          <button type="button" className="link" onClick={() => setOpen('add')}>
            Add a session
          </button>
          <button type="button" className="link" onClick={() => setOpen('backup')}>
            Back up or restore
          </button>
        </div>
      </div>

      {days.length === 0 && (
        <p className="py-24 text-center text-pine-soft">
          No sessions yet. Each one you save will be kept here.
        </p>
      )}
      {days.map(([key, list]) => (
        <section key={key} aria-labelledby={`day-${key}`} className="mt-8 border-t border-line pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id={`day-${key}`} className="font-serif text-xl">
              {formatFullDay(key, today)}
            </h2>
            <p className="text-sm text-pine-soft">{formatDuration(totals.get(key))}</p>
          </div>
          <ul>
            {list.map((session) => (
              <Session
                key={session.id}
                session={session}
                isNextDate={dayKey(session.startedAt) !== key}
                goalNames={goalNames}
                onEdit={() => setOpen({ edit: session })}
                onRemove={() => setOpen({ remove: session })}
              />
            ))}
          </ul>
        </section>
      ))}
      {sessions.length > shown && (
        <button type="button" className="link mt-6" onClick={() => setShown(shown + 60)}>
          Show older sessions
        </button>
      )}

      {open === 'add' && (
        <SessionForm
          onSave={(details) => save((data) => addSession(data, details), 'Session added.')}
          onClose={close}
        />
      )}
      {open?.edit && (
        <SessionForm
          session={open.edit}
          onSave={(details) =>
            save((data) => editSession(data, open.edit.id, details), 'Session updated.')
          }
          onClose={close}
        />
      )}
      {open?.remove && (
        <RemoveDialog
          session={open.remove}
          today={today}
          onClose={close}
          onRemove={() => {
            save((data) => deleteSession(data, open.remove.id), 'Session deleted.');
            // The button that was pressed is gone, so move focus here.
            setTimeout(() => heading.current?.focus());
          }}
        />
      )}
      {open === 'backup' && <BackupDialog onClose={close} onMessage={onMessage} />}
    </div>
  );
}

// Newest first: [['2026-12-27', [session, session]], ...]
function groupByDay(sessions, count, dayStart) {
  const newest = [...sessions].sort((a, b) => b.startedAt - a.startedAt).slice(0, count);
  const days = new Map();
  newest.forEach((session) => {
    const key = studyDay(session.startedAt, dayStart);
    days.set(key, [...(days.get(key) ?? []), session]);
  });
  return [...days];
}

const timesOf = ({ startedAt, endedAt }) => `${formatClock(startedAt)} to ${formatClock(endedAt)}`;

// "isNextDate" is for one after midnight that still counts toward the day before.
function Session({ session, isNextDate, goalNames, onEdit, onRemove }) {
  const { studyMinutes, mode, goalIds, tasks, note } = session;
  const ratings = cleanRatings(session.ratings);
  const name = `the session at ${formatClock(session.startedAt)}`;
  const goals = [
    ...new Set(goalIds.map((id) => goalNames.get(id) ?? 'Deleted goal or category')),
  ];

  return (
    <li className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[11rem_1fr_auto]">
      <div>
        <p className="font-serif text-xl">{formatDuration(studyMinutes)}</p>
        <p className="text-sm text-pine-soft">{timesOf(session)}</p>
        {isNextDate && <p className="text-sm text-pine-soft">After midnight</p>}
        <p className="text-sm text-pine-soft">{MODE_NAMES[mode]}</p>
      </div>
      <div className="min-w-0 space-y-2 break-words sm:pt-1">
        {goals.length > 0 && (
          <p>
            <span className="sr-only">Counts toward: </span>
            {goals.join(', ')}
          </p>
        )}
        {tasks.length > 0 && (
          <ul aria-label="Tasks">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-start gap-2.5">
                <svg viewBox="0 0 12 12" className="mt-1.5 size-3 shrink-0" aria-hidden="true">
                  <path
                    d={task.done ? 'M1 6.5 4.5 10 11 2' : 'M3 6h6'}
                    className={`fill-none stroke-[1.6] ${task.done ? 'stroke-moss' : 'stroke-pine-soft'}`}
                  />
                </svg>
                <span className="min-w-0">
                  {task.text}
                  <span className="sr-only">{task.done ? ', done' : ', not finished'}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {note && <p className="whitespace-pre-line text-pine-soft">{note}</p>}
        {ratings && (
          <p className="text-sm text-pine-soft">
            {Object.entries(RATING_NAMES)
              .filter(([kind]) => ratings[kind] !== null)
              .map(([kind, name]) => `${name} ${ratings[kind]}`)
              .join(', ')}
          </p>
        )}
      </div>
      <div className="-mt-1 flex items-start gap-5 text-sm">
        <button type="button" className="link" aria-label={`Edit ${name}`} onClick={onEdit}>
          Edit
        </button>
        <button type="button" className="link" aria-label={`Delete ${name}`} onClick={onRemove}>
          Delete
        </button>
      </div>
    </li>
  );
}

function RemoveDialog({ session, today, onClose, onRemove }) {
  return (
    <Dialog label="Delete this session?" onClose={onClose}>
      <h2 className="font-serif text-2xl">Delete this session?</h2>
      <p className="mt-4">
        {formatDuration(session.studyMinutes)} on {formatFullDay(dayKey(session.startedAt), today)},{' '}
        {timesOf(session)}. Its time comes off your stats and goals, and its tasks and note go too.
      </p>
      <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className="button" onClick={onClose}>
          Keep it
        </button>
        <button type="button" className="link text-rust" onClick={onRemove}>
          Delete session
        </button>
      </div>
    </Dialog>
  );
}

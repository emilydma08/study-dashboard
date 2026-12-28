import { useState } from 'react';
import { useAppData } from '../state/AppData.jsx';
import { addTask, removeTask, toggleTask } from '../state/actions.js';

export default function Tasks() {
  const { data, update } = useAppData();
  const [text, setText] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    if (!text.trim()) return;
    update((data) => addTask(data, text.trim()));
    setText('');
  }

  return (
    <section aria-labelledby="tasks-heading" className="tasks [grid-area:tasks]">
      <h2 id="tasks-heading" className="heading">
        This session
      </h2>
      <ul className="mt-2">
        {data.tasks.map((task) => (
          <li key={task.id} className="flex items-start gap-2 border-b border-line">
            <label className="flex min-w-0 flex-1 items-start gap-3 py-2.5">
              <input
                type="checkbox"
                className="check mt-0.5"
                checked={task.done}
                onChange={() => update((data) => toggleTask(data, task.id))}
              />
              <span
                className={`min-w-0 break-words ${task.done ? 'text-pine-soft line-through decoration-1' : ''}`}
              >
                {task.text}
              </span>
            </label>
            <button
              type="button"
              aria-label={`Remove ${task.text}`}
              onClick={() => update((data) => removeTask(data, task.id))}
              className="-mr-4 grid size-11 shrink-0 place-items-center text-pine-soft hover:text-rust"
            >
              <svg viewBox="0 0 12 12" className="size-3" stroke="currentColor" aria-hidden="true">
                <path d="M1.5 1.5l9 9m0-9l-9 9" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={handleSubmit} className="mt-2 flex items-end gap-3">
        <input
          aria-label="New task"
          placeholder="Add a task"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="field min-w-0 flex-1"
        />
        <button className="link">Add</button>
      </form>
    </section>
  );
}

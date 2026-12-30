import { useLayoutEffect, useRef, useState } from 'react';
import { useAppData } from '../state/AppData.jsx';
import { addTask, removeTask, toggleTask } from '../state/actions.js';
import Dialog from './Dialog.jsx';

export default function Tasks() {
  const { data } = useAppData();
  const [isCut, setCut] = useState(false); // Whether there are more than fit.
  const [open, setOpen] = useState(false);

  return (
    <>
      <section aria-labelledby="tasks-heading" className="tasks [grid-area:tasks]">
        <h2 id="tasks-heading" className="heading">
          This session
        </h2>
        <TaskList className="mt-2 max-h-62" onCut={setCut} />
        {isCut && (
          <button type="button" className="link mt-1 text-sm" onClick={() => setOpen(true)}>
            See all {data.tasks.length} tasks
          </button>
        )}
        <AddTask />
      </section>
      {/* Outside the section, which is hidden when there is little room. */}
      {open && <AllTasks onClose={() => setOpen(false)} />}
    </>
  );
}

function AllTasks({ onClose }) {
  const { tasks } = useAppData().data;
  const done = tasks.filter((task) => task.done).length;
  return (
    <Dialog label="All tasks" onClose={onClose}>
      <h2 className="font-serif text-2xl">This session</h2>
      <p className="mt-1 text-pine-soft">
        {done} of {tasks.length} done
      </p>
      <TaskList className="mt-4 max-h-[max(12rem,100dvh-22rem)]" />
      <AddTask />
      <button type="button" className="button mt-8" onClick={onClose}>
        Done
      </button>
    </Dialog>
  );
}

// Scrolls by itself once the tasks are taller than the maximum height it is given,
// so the page stays as tall as it was. onCut hears whether that is so.
function TaskList({ className, onCut }) {
  const { data, update } = useAppData();
  const { tasks } = data;
  const scroller = useRef(null);
  const count = useRef(tasks.length);
  const [above, setAbove] = useState(false); // Whether there is more to scroll to.
  const [below, setBelow] = useState(false);

  function measure() {
    const { scrollTop, scrollHeight, clientHeight } = scroller.current;
    const hidden = scrollHeight - clientHeight;
    setAbove(scrollTop > 1);
    setBelow(scrollTop < hidden - 1);
    onCut?.(hidden > 1);
  }

  // Hears about new tasks, and about a new width, which can wrap the text.
  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller.current);
    observer.observe(scroller.current.firstElementChild);
    return () => observer.disconnect();
  }, []);

  // Show a task that was just added. More than one means they came from the account.
  useLayoutEffect(() => {
    if (tasks.length === count.current + 1) scroller.current.scrollTop = scroller.current.scrollHeight;
    count.current = tasks.length;
  }, [tasks.length]);

  return (
    <div
      ref={scroller}
      className={`task-scroll ${className}`}
      data-above={above || undefined}
      data-below={below || undefined}
      onScroll={measure}
    >
      <ul>
        {tasks.map((task) => (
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
    </div>
  );
}

function AddTask() {
  const { update } = useAppData();
  const [text, setText] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    if (!text.trim()) return;
    update((data) => addTask(data, text.trim()));
    setText('');
  }

  return (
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
  );
}

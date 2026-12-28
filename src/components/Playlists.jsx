import { useId, useState } from 'react';
import { useAppData } from '../state/AppData.jsx';
import { removePlaylist, renamePlaylist } from '../state/actions.js';
import { useVideo } from '../state/Video.jsx';
import Dialog from './Dialog.jsx';

// The playlist menu under the video, and the dialog for changing the list.
export default function Playlists() {
  const { playlists, current, choose } = useVideo();
  const [open, setOpen] = useState(false);

  return (
    <div className="playlist-menu">
      {current ? (
        <div className="flex items-center gap-4">
          <select
            aria-label="Playlist"
            value={current.id}
            onChange={(event) => choose(event.target.value)}
            className="field min-w-0 flex-1 truncate"
          >
            {playlists.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <button type="button" className="link text-sm" onClick={() => setOpen(true)}>
            Edit playlists
          </button>
        </div>
      ) : (
        <button type="button" className="link" onClick={() => setOpen(true)}>
          Add a playlist
        </button>
      )}
      {open && <PlaylistDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function PlaylistDialog({ onClose }) {
  const { playlists } = useVideo();
  return (
    <Dialog label="Playlists" onClose={onClose}>
      <h2 className="font-serif text-2xl">Playlists</h2>
      {playlists.length > 0 && (
        <ul className="mt-4">
          {playlists.map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </ul>
      )}
      <AddForm onAdded={playlists.length === 0 ? onClose : undefined} />
      <button type="button" className="link mt-6" onClick={onClose}>
        Close
      </button>
    </Dialog>
  );
}

function Row({ item }) {
  const { update } = useAppData();
  const [mode, setMode] = useState('view'); // 'view' | 'rename' | 'remove'
  const [name, setName] = useState(item.name);

  function handleRename(event) {
    event.preventDefault();
    if (name.trim()) update((data) => renamePlaylist(data, item.id, name.trim()));
    setMode('view');
  }

  return (
    <li className="border-b border-line py-1.5">
      {mode === 'rename' ? (
        <form onSubmit={handleRename} className="flex items-center gap-4">
          <input
            aria-label={`New name for ${item.name}`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
            className="field min-w-0 flex-1"
          />
          <button className="link">Save name</button>
        </form>
      ) : mode === 'remove' ? (
        <div className="flex flex-wrap items-center gap-x-4">
          <span className="min-w-0 flex-1 break-words">Remove “{item.name}”?</span>
          <button
            type="button"
            className="link text-rust"
            onClick={() => update((data) => removePlaylist(data, item.id))}
          >
            Remove it
          </button>
          <button type="button" className="link" autoFocus onClick={() => setMode('view')}>
            Keep it
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4">
          <span className="min-w-0 flex-1 break-words">{item.name}</span>
          {item.fromFile ? (
            <span className="flex min-h-10 items-center text-sm text-pine-soft">
              From playlists.js
            </span>
          ) : (
            <>
              <button
                type="button"
                className="link"
                aria-label={`Rename ${item.name}`}
                onClick={() => setMode('rename')}
              >
                Rename
              </button>
              <button
                type="button"
                className="link"
                aria-label={`Remove ${item.name}`}
                onClick={() => setMode('remove')}
              >
                Remove
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );
}

function AddForm({ onAdded }) {
  const { add } = useVideo();
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const errorId = useId();

  function handleSubmit(event) {
    event.preventDefault();
    const problem = add({ name, url });
    setError(problem ?? null);
    if (problem) return;
    setUrl('');
    setName('');
    onAdded?.();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-6">
      <h3 className="heading">Add a playlist</h3>
      <label className="mt-2 block">
        <span className="text-sm text-pine-soft">YouTube playlist or video link</span>
        <input
          type="url"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            setError(null);
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="field block w-full"
        />
      </label>
      {error && (
        <p id={errorId} role="alert" className="mt-2 text-rust">
          {error}
        </p>
      )}
      <label className="mt-3 block">
        <span className="text-sm text-pine-soft">Name (optional)</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="field block w-full"
        />
      </label>
      <p className="mt-3 text-sm text-pine-soft">
        Playlists must be public or unlisted. Private ones won’t play.
      </p>
      <button className="button mt-5">Add</button>
    </form>
  );
}

import { useEffect, useState } from 'react';
import { playChime, unlockSound } from '../lib/chime.js';
import { useAppData } from '../state/AppData.jsx';
import { changeSettings } from '../state/actions.js';
import Account from './Account.jsx';
import Dialog from './Dialog.jsx';

export default function Settings() {
  const [open, setOpen] = useState(false);
  const { data, update, account } = useAppData();
  const { volume, muted, weekStart } = data.settings;
  const change = (changes) => update((data) => changeSettings(data, changes));

  // After logging out, make way for LoginPrompt.
  const isLoggedIn = account.status === 'in';
  useEffect(() => {
    if (!isLoggedIn) setOpen(false);
  }, [isLoggedIn]);

  return (
    <>
      <button type="button" className="min-h-11 hover:underline" onClick={() => setOpen(true)}>
        Settings
      </button>
      {open && (
        <Dialog label="Settings" onClose={() => setOpen(false)}>
          <h2 className="font-serif text-2xl">Settings</h2>
          <Account />

          <h3 className="heading mt-6">Chime</h3>
          <label className="mt-2 flex items-center gap-4">
            Volume
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={Math.round(volume * 100)}
              onChange={(event) => change({ volume: Number(event.target.value) / 100 })}
              className="slider min-w-0 flex-1"
            />
          </label>
          <div className="mt-2 flex items-center justify-between">
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="check"
                checked={muted}
                onChange={(event) => change({ muted: event.target.checked })}
              />
              Mute
            </label>
            <button
              type="button"
              className="link"
              onClick={() => {
                unlockSound();
                playChime('focus', data.settings);
              }}
            >
              Play the chime
            </button>
          </div>

          <fieldset className="mt-6">
            <legend className="heading">Weeks start on</legend>
            <div className="mt-1 flex gap-6">
              {[[1, 'Monday'], [0, 'Sunday']].map(([value, name]) => (
                <label key={value} className="flex min-h-11 items-center gap-3">
                  <input
                    type="radio"
                    name="week-start"
                    className="check"
                    checked={weekStart === value}
                    onChange={() => change({ weekStart: value })}
                  />
                  {name}
                </label>
              ))}
            </div>
          </fieldset>

          <button type="button" className="button mt-8" onClick={() => setOpen(false)}>
            Done
          </button>
        </Dialog>
      )}
    </>
  );
}

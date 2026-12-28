import { useRef, useState } from 'react';
import { createBackup, download, readBackup } from '../lib/backup.js';
import { dayKey, formatFullDay } from '../lib/dates.js';
import { emptyData } from '../lib/storage.js';
import { describeContents, plural } from '../lib/words.js';
import { useAppData } from '../state/AppData.jsx';
import Dialog from './Dialog.jsx';

export default function BackupDialog({ onClose, onMessage }) {
  const { data, update, account } = useAppData();
  const isLoggedIn = account.status === 'in';
  const [step, setStep] = useState('menu'); // 'menu' | 'import' | 'clear'
  const [backup, setBackup] = useState(null); // A file that passed the check.
  const [error, setError] = useState('');
  const fileInput = useRef(null);

  async function handleFile(event) {
    const [file] = event.target.files;
    event.target.value = ''; // So that the same file can be picked again.
    if (!file) return;
    const result = readBackup(await file.text().catch(() => ''));
    setError(result.error ?? '');
    if (result.error) return;
    setBackup(result);
    setStep('import');
  }

  function replaceWith(newData, message) {
    update(newData);
    onClose();
    onMessage(message);
  }

  // A new key for each step makes a new dialog, which moves focus into it.
  if (step === 'import') {
    return (
      <Dialog key="import" label="Replace what’s here?" onClose={() => setStep('menu')}>
        <h2 className="font-serif text-2xl">Replace what’s here?</h2>
        <dl className="mt-4 space-y-3">
          <Contents
            name={
              backup.exportedAt
                ? `In the backup from ${dayOf(backup.exportedAt)}`
                : 'In the backup'
            }
            data={backup.data}
          />
          <Contents name="Here now, and gone if you replace it" data={data} />
        </dl>
        <ExportButton data={data} className="mt-3">
          Export what’s here first
        </ExportButton>
        <Choice
          keep="Keep what’s here"
          change="Replace it"
          onKeep={() => setStep('menu')}
          onChange={() =>
            replaceWith(
              backup.data,
              `Backup restored: ${plural(backup.data.sessions.length, 'session')}.`,
            )
          }
        />
      </Dialog>
    );
  }

  if (step === 'clear') {
    return (
      <Dialog key="clear" label="Clear everything?" onClose={() => setStep('menu')}>
        <h2 className="font-serif text-2xl">Clear everything?</h2>
        <dl className="mt-4">
          <Contents name="Here now, and gone if you clear it" data={data} />
        </dl>
        <p className="mt-3">
          Your daily and weekly goals and your settings go too
          {isLoggedIn && ', and so does the copy in your account, on every device'}. Without a
          backup, there’s no way to get any of it back.
        </p>
        <ExportButton data={data} className="mt-3">
          Export a backup first
        </ExportButton>
        <Choice
          keep="Keep it all"
          change="Clear everything"
          onKeep={() => setStep('menu')}
          onChange={() => replaceWith(emptyData(), 'Everything was cleared.')}
        />
      </Dialog>
    );
  }

  return (
    <Dialog key="menu" label="Back up or restore" onClose={onClose}>
      <h2 className="font-serif text-2xl">Back up or restore</h2>
      <p className="mt-4">
        {isLoggedIn
          ? 'Your data is in your account and in this browser.'
          : 'Your data is kept in this browser only.'}{' '}
        Export a copy now and then, and keep it somewhere safe.
      </p>
      <ExportButton data={data} className="mt-3">
        Export to a file
      </ExportButton>

      <p className="mt-5">
        Importing a file replaces everything here{isLoggedIn && ' and in your account'}. It’s
        checked first, and you’ll be asked.
      </p>
      <button type="button" className="link mt-3" onClick={() => fileInput.current.click()}>
        Import a file
      </button>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={handleFile}
      />
      {error && (
        <p role="alert" className="mt-1 text-rust">
          {error} Nothing was changed.
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className="button" onClick={onClose}>
          Done
        </button>
        <button type="button" className="link" onClick={() => setStep('clear')}>
          Clear everything
        </button>
      </div>
    </Dialog>
  );
}

const dayOf = (time) => formatFullDay(dayKey(time), dayKey(Date.now()));

export function Contents({ name, data }) {
  return (
    <div>
      <dt className="text-sm text-pine-soft">{name}</dt>
      <dd>{describeContents(data)}</dd>
    </div>
  );
}

export function ExportButton({ data, className, children }) {
  const [message, setMessage] = useState('');

  function handleExport() {
    const file = createBackup(data);
    download(file);
    // Better to find out now than when the backup is needed.
    const { error } = readBackup(file.text);
    setMessage(
      error ? `Exported, but it couldn’t be read back. ${error}` : `Exported as ${file.name}.`,
    );
  }

  return (
    <div className={className}>
      <button type="button" className="link" onClick={handleExport}>
        {children}
      </button>
      <p role="status" className="text-sm break-words text-pine-soft">
        {message}
      </p>
    </div>
  );
}

function Choice({ keep, change, onKeep, onChange }) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
      <button type="button" className="button" onClick={onKeep}>
        {keep}
      </button>
      <button type="button" className="link text-rust" onClick={onChange}>
        {change}
      </button>
    </div>
  );
}

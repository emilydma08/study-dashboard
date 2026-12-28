import { useAppData } from '../state/AppData.jsx';
import { Contents, ExportButton } from './BackupDialog.jsx';
import Dialog from './Dialog.jsx';

// When logging in, if this browser has something the account doesn't.
export default function ChooseData() {
  const { data, account } = useAppData();
  return (
    <Dialog label="Combine your data?" onClose={account.notNow}>
      <h2 className="font-serif text-2xl">Combine your data?</h2>
      <dl className="mt-4 space-y-3">
        <Contents name="In your account" data={account.found} />
        <Contents name="In this browser" data={data} />
      </dl>
      <p className="mt-4">
        Combining keeps everything from both. If something is in both, or for settings and daily and
        weekly goals, your account’s version is used.
      </p>
      <ExportButton data={data} className="mt-3">
        Export this browser’s data first
      </ExportButton>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className="button" onClick={account.combineBoth}>
          Combine them
        </button>
        <button type="button" className="link" onClick={account.notNow}>
          Not now
        </button>
        <button type="button" className="link text-rust" onClick={account.useAccountOnly}>
          Drop this browser’s data
        </button>
      </div>
    </Dialog>
  );
}

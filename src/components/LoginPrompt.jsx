import { useEffect, useState } from 'react';
import { loadAccount } from '../lib/storage.js';
import { useAppData } from '../state/AppData.jsx';
import { AccountError, LoginForm } from './Account.jsx';
import Dialog from './Dialog.jsx';

// Asks the user to log in when the page opens, and again after logging out.
// "isWaiting" holds it back while another dialog needs an answer first.
export default function LoginPrompt({ isWaiting }) {
  const { account } = useAppData();
  const [isSkipped, setSkipped] = useState(false); // Until the page is opened again.
  const [wasLinked] = useState(() => loadAccount() !== null);
  const { status } = account;

  useEffect(() => {
    if (status === 'in') setSkipped(false);
  }, [status]);

  // It takes a moment to find out whether someone is logged in. Until then, go by
  // whether this browser was in step with an account, so it doesn't flash by.
  const isLoggedOut =
    status === 'out' || status === 'joining' || (status === 'starting' && !wasLinked);
  if (!isLoggedOut || isSkipped || isWaiting) return null;

  const skip = () => setSkipped(true);
  return (
    <Dialog label="Log in" onClose={skip}>
      <h2 className="font-serif text-2xl">Log in</h2>
      <LoginForm account={account} buttonClass="button" />
      <AccountError account={account} />
      <div className="mt-6 border-t border-line pt-3">
        <button type="button" className="link" onClick={skip}>
          Continue without an account
        </button>
        <p className="text-sm text-pine-soft">
          What you do is then only kept in this browser. You can log in later from Settings.
        </p>
      </div>
    </Dialog>
  );
}

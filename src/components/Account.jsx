import { useState } from 'react';
import { useAppData } from '../state/AppData.jsx';

// The part of Settings for logging in and out.
export default function Account() {
  const { account } = useAppData();
  return (
    <section aria-labelledby="account-heading" className="mt-6">
      <h3 id="account-heading" className="heading">
        Account
      </h3>
      {account.status === 'in' ? <LoggedIn account={account} /> : <LoginForm account={account} />}
      <AccountError account={account} />
    </section>
  );
}

export function AccountError({ account }) {
  if (!account.error) return null;
  return (
    <p role="alert" className="mt-3 text-rust">
      {account.error}
    </p>
  );
}

function LoggedIn({ account }) {
  return (
    <>
      <p className="mt-1 break-words">Logged in as {account.username}</p>
      <p role="status" className="text-sm text-pine-soft">
        {account.saved
          ? 'Everything is saved to your account.'
          : 'Saving. If you’re offline, this finishes once you’re back.'}
      </p>
      <button type="button" className="link" onClick={account.logOut}>
        Log out
      </button>
      <p className="text-sm text-pine-soft">
        Logging out empties this browser. Your data stays in your account.
      </p>
    </>
  );
}

// Also used by LoginPrompt.
export function LoginForm({ account, buttonClass = 'button-quiet' }) {
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const isBusy = account.status !== 'out';
  const isFilled = username.trim() !== '' && passcode !== '';

  function handleSubmit(event) {
    event.preventDefault();
    // Which of the two buttons it was. Enter uses the first.
    const isNew = event.nativeEvent.submitter?.value === 'new';
    account.logIn({ username, passcode, isNew });
  }

  return (
    <form onSubmit={handleSubmit}>
      <p className="mt-1 text-sm text-pine-soft">
        Log in to use the same tasks, goals and sessions on all your devices.
      </p>
      <div className="mt-3 flex flex-wrap gap-x-7 gap-y-3">
        <label className="flex min-w-32 flex-1 flex-col text-sm text-pine-soft">
          Username
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck="false"
            className="field text-base text-pine"
          />
        </label>
        <label className="flex min-w-32 flex-1 flex-col text-sm text-pine-soft">
          Passcode
          <input
            type="password"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            autoComplete="current-password"
            className="field text-base text-pine"
          />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button className={buttonClass} disabled={isBusy || !isFilled}>
          {isBusy ? 'Connecting…' : 'Log in'}
        </button>
        <button className="link" value="new" disabled={isBusy || !isFilled}>
          Create account
        </button>
      </div>
    </form>
  );
}

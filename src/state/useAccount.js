import { useEffect, useRef, useState } from 'react';
import { combine, hasMoreThan } from '../lib/cloudDocs.js';
import {
  DATA_VERSION, emptyData, loadAccount, loadData, migrate, onOtherTabChange, saveAccount, saveData,
} from '../lib/storage.js';

const LOGGED_OUT = { status: 'out', username: null, saved: true, error: '', found: null };
const KEPT = 'What you do now is only kept in this browser. Log in again to sync it.';

// Keeps the app's data in step with the account, once the user logs in.
//
// "latest" is a ref with the newest data, and show(data) puts new data on screen.
//
// status is one of:
//   'starting'  finding out whether someone is logged in
//   'out'       logged out: the data is only in this browser
//   'joining'   logging in
//   'choosing'  the account and this browser both have data ("found" is the account's)
//   'in'        logged in and in step
export function useAccount({ latest, show }) {
  const [state, setState] = useState({ ...LOGGED_OUT, status: 'starting' });
  const cloud = useRef(null); // lib/cloud.js, which loads after the page is up.
  const connection = useRef(null);
  const user = useRef(null);
  const isJoining = useRef(false);
  const atStart = useRef(latest.current); // The data when the page opened.

  function disconnect() {
    connection.current?.close();
    connection.current = null;
  }

  // From here on, the data in this browser stands by itself. The next login
  // compares it with the account, so nothing gets lost.
  function goAlone(error = '') {
    disconnect();
    saveAccount(null);
    setState({ ...LOGGED_OUT, error });
  }

  // Starts syncing, and sends what is different between the two.
  function connect(before, after) {
    disconnect();
    saveAccount(user.current.uid);
    show(after);
    connection.current = cloud.current.connect(user.current.uid, {
      onData: receive,
      onSaved: (saved) => setState((last) => ({ ...last, saved })),
      onError: (error) => goAlone(`${cloud.current.messageFor(error)} ${KEPT}`),
    });
    connection.current.push(before, after);
    const username = cloud.current.usernameOf(user.current);
    setState({ ...LOGGED_OUT, status: 'in', saved: false, username });
  }

  function receive(data) {
    if (data.version > DATA_VERSION) {
      return goAlone(`Another device uses a newer version of this app. Refresh the page. ${KEPT}`);
    }
    const current = migrate(data);
    show(current);
    if (current !== data) connection.current.push(data, current);
  }

  // Finds out what is in the account before anything is changed.
  async function join() {
    if (isJoining.current || connection.current) return;
    isJoining.current = true;
    setState({ ...LOGGED_OUT, status: 'joining' });
    try {
      const saved = await cloud.current.fetchData(user.current.uid);
      if (saved?.version > DATA_VERSION) {
        goAlone('Your account was used with a newer version of this app. Refresh the page.');
      } else if (!saved) connect(null, latest.current);
      else {
        const found = migrate(saved);
        if (hasMoreThan(found, latest.current)) setState({ ...LOGGED_OUT, status: 'choosing', found });
        else connect(saved, found);
      }
    } catch (error) {
      goAlone(cloud.current.messageFor(error));
    } finally {
      isJoining.current = false;
    }
  }

  function handleUser(next) {
    user.current = next;
    const linked = loadAccount();
    if (next && linked === next.uid) {
      // This browser was in step when the page opened, so only send what changed.
      if (!connection.current) connect(atStart.current, latest.current);
    } else if (next) join();
    else if (linked) goAlone(`You were logged out. ${KEPT}`);
    else {
      // Logged out here, or in another tab, which has emptied the saved data.
      if (connection.current) show(loadData());
      goAlone();
    }
  }

  useEffect(() => {
    let stop = null;
    let gone = false;
    import('../lib/cloud.js').then(
      (module) => {
        if (gone) return;
        cloud.current = module;
        stop = module.watchUser(handleUser);
      },
      () => setState({ ...LOGGED_OUT, error: 'Logging in isn’t available. Refresh the page to try again.' }),
    );
    // Another tab finished logging in, so follow it.
    const stopListening = onOtherTabChange({
      onAccount: (uid) => {
        if (uid && uid === user.current?.uid && !connection.current) {
          connect(latest.current, latest.current);
        }
      },
    });
    return () => {
      gone = true;
      stop?.();
      stopListening();
      disconnect();
    };
  }, []);

  return {
    ...state,
    push: (before, after) => connection.current?.push(before, after),

    async logIn({ username, passcode, isNew }) {
      if (!cloud.current) return; // It couldn't load, and the error already says so.
      setState({ ...LOGGED_OUT, status: 'joining' });
      const { createAccount, logIn } = cloud.current;
      try {
        user.current = await (isNew ? createAccount : logIn)(username, passcode);
        join();
      } catch (error) {
        setState({ ...LOGGED_OUT, error: cloud.current.messageFor(error) });
      }
    },

    // Empties this browser. The data stays in the account.
    async logOut() {
      if (!(await cloud.current.isAllSent())) {
        const error =
          'Some changes haven’t reached your account yet. Check your connection and try again.';
        return setState((last) => ({ ...last, error }));
      }
      goAlone();
      const empty = emptyData();
      saveData(empty);
      show(empty);
      await cloud.current.logOut();
    },

    // The answers to "choosing".
    combineBoth: () => connect(state.found, combine(state.found, latest.current)),
    useAccountOnly: () => connect(state.found, state.found),
    notNow: () => cloud.current.logOut(),
  };
}

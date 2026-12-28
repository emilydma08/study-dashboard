// The only file that talks to Firebase: logging in, and keeping the data in step
// with the account.
//
// Firebase keeps its own copy in this browser too. So changes made offline are
// kept, even after a refresh, and are sent when there is a connection again.
import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, createUserWithEmailAndPassword, indexedDBLocalPersistence,
  initializeAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import {
  CACHE_SIZE_UNLIMITED, collection, doc, getDocFromServer, getDocsFromServer, initializeFirestore,
  onSnapshot, persistentLocalCache, persistentMultipleTabManager, waitForPendingWrites, writeBatch,
} from 'firebase/firestore';
import { firebaseConfig } from '../config/firebase.js';
import { findChanges, fromDocs, isSame, LISTS } from './cloudDocs.js';

const app = initializeApp(firebaseConfig);
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});
const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
    cacheSizeBytes: CACHE_SIZE_UNLIMITED,
  }),
});

const BATCH = 400; // Firebase takes a limited number of changes at once.
const CATCH_UP = 10_000;

// ---- Logging in ----

// Firebase stores the passcode, and only accepts email addresses as names. So
// "emily" becomes "emily@...firebaseapp.com". Nothing is ever sent there.
function toEmail(username) {
  const name = username.trim().toLowerCase();
  if (!/^[a-z0-9._-]+$/.test(name)) throw { code: 'auth/invalid-email' };
  return `${name}@${firebaseConfig.authDomain}`;
}
export const usernameOf = (user) => user.email.split('@')[0];

// Calls back with the user, or null, now and whenever it changes.
export const watchUser = (onUser) => onAuthStateChanged(auth, onUser);

// Both return the user.
export async function logIn(username, passcode) {
  return (await signInWithEmailAndPassword(auth, toEmail(username), passcode)).user;
}
export async function createAccount(username, passcode) {
  return (await createUserWithEmailAndPassword(auth, toEmail(username), passcode)).user;
}
export const logOut = () => signOut(auth);

// False if some changes still haven't been sent after a few seconds.
export function isAllSent() {
  const giveUp = new Promise((resolve) => setTimeout(() => resolve(false), 5000));
  return Promise.race([waitForPendingWrites(db).then(() => true), giveUp]);
}

// ---- Data ----

const mainRef = (uid) => doc(db, 'users', uid);
const listRef = (uid, list) => collection(db, 'users', uid, list);
const refTo = (uid, path) => (path === 'main' ? mainRef(uid) : doc(db, 'users', uid, path));

// Everything in the account, or null if it is new.
export async function fetchData(uid) {
  const main = await getDocFromServer(mainRef(uid));
  if (!main.exists()) return null;
  const docs = new Map([['main', main.data()]]);
  await Promise.all(
    Object.keys(LISTS).map(async (list) => {
      const found = await getDocsFromServer(listRef(uid, list));
      found.forEach((item) => docs.set(`${list}/${item.id}`, item.data()));
    }),
  );
  return fromDocs(docs);
}

// Keeps in step with the account until it is closed.
// - onData(data): something changed, on this device or another.
// - onSaved(true or false): whether every change has reached the account.
// - onError(error): the account refused. The connection is closed by then.
export function connect(uid, { onData, onSaved, onError }) {
  const docs = new Map(); // What Firebase last told us.
  const sent = new Map(); // Changes from here that it hasn't told us about yet.
  const waiting = new Set(['main', ...Object.keys(LISTS)]);
  let closed = false;
  let turn = 0;

  // Firebase repeats our own changes back to us a moment later. Until it does,
  // ours go on top, or a quick second change could undo the first.
  function current() {
    const result = new Map(docs);
    sent.forEach(({ value, until }, path) => {
      const arrived = value ? isSame(docs.get(path), value) : !docs.has(path);
      if (arrived || Date.now() > until) sent.delete(path);
      else if (value) result.set(path, value);
      else result.delete(path);
    });
    return result;
  }

  function received(name) {
    waiting.delete(name);
    // No main document means nothing has loaded yet, not that all is gone.
    if (!closed && waiting.size === 0 && docs.has('main')) onData(fromDocs(current()));
  }

  function fail(error) {
    if (closed) return;
    close();
    onError(error);
  }

  const stops = Object.keys(LISTS).map((list) =>
    onSnapshot(
      listRef(uid, list),
      (snapshot) => {
        snapshot.docChanges().forEach(({ type, doc: item }) => {
          if (type === 'removed') docs.delete(`${list}/${item.id}`);
          else docs.set(`${list}/${item.id}`, item.data());
        });
        received(list);
      },
      fail,
    ),
  );
  stops.push(
    onSnapshot(
      mainRef(uid),
      (main) => {
        if (main.exists()) docs.set('main', main.data());
        received('main');
      },
      fail,
    ),
  );

  function watchSaving() {
    const mine = ++turn;
    onSaved(false);
    waitForPendingWrites(db).then(
      () => mine === turn && !closed && onSaved(true),
      () => {}, // Signed out.
    );
  }

  // Sends the difference between two versions of the data.
  function push(before, after) {
    const now = Date.now();
    const changes = findChanges(before, after).map(({ path, value }, i) => {
      if (!value || path === 'main') return { path, value };
      const order = (sent.get(path)?.value ?? docs.get(path))?.order ?? now + i;
      return { path, value: { ...value, order } };
    });
    for (let i = 0; i < changes.length; i += BATCH) {
      const batch = writeBatch(db);
      changes.slice(i, i + BATCH).forEach(({ path, value }) => {
        sent.set(path, { value, until: now + CATCH_UP });
        if (value) batch.set(refTo(uid, path), value);
        else batch.delete(refTo(uid, path));
      });
      batch.commit().catch(fail);
    }
    if (changes.length > 0) watchSaving();
  }

  function close() {
    closed = true;
    stops.forEach((stop) => stop());
  }

  watchSaving();
  return { push, close };
}

// What to tell the user.
export function messageFor({ code }) {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'That username and passcode don’t match an account.';
    case 'auth/email-already-in-use':
      return 'That username is taken. If it’s yours, log in instead.';
    case 'auth/weak-password':
      return 'The passcode needs at least 6 characters.';
    case 'auth/invalid-email':
      return 'Use only letters (a to z), numbers, dots and dashes in the username.';
    case 'auth/too-many-requests':
      return 'Too many tries. Wait a few minutes and try again.';
    case 'auth/configuration-not-found':
    case 'auth/operation-not-allowed':
      return 'Logging in isn’t turned on in Firebase yet. Turn on Email/Password under Authentication, Sign-in method.';
    case 'permission-denied':
      return 'Your account’s database refused access. Check that firestore.rules is published in Firebase.';
    case 'auth/network-request-failed':
    case 'unavailable':
      return 'Your account can’t be reached. Check your connection and try again.';
    default:
      return `Something went wrong with your account (${code ?? 'unknown error'}).`;
  }
}

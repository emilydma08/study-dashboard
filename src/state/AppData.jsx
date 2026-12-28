import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { findChanges } from '../lib/cloudDocs.js';
import { loadAccount, loadData, onOtherTabChange, saveData } from '../lib/storage.js';
import { useAccount } from './useAccount.js';

const AppDataContext = createContext(null);

// const { data, update } = useAppData();
// update((data) => addTask(data, 'Read chapter 3'));
export const useAppData = () => useContext(AppDataContext);

export function AppDataProvider({ children }) {
  const [data, setData] = useState(loadData);
  const [saveFailed, setSaveFailed] = useState(false);
  const latest = useRef(data); // The newest data, even before React has drawn it.

  function show(next) {
    if (findChanges(latest.current, next).length === 0) return;
    latest.current = next;
    setData(next);
  }

  const account = useAccount({ latest, show });

  function update(change) {
    const before = latest.current;
    const after = typeof change === 'function' ? change(before) : change;
    latest.current = after;
    setData(after);
    account.push(before, after);
  }

  // Also when logged in, so the page has something to show right away.
  useEffect(() => setSaveFailed(!saveData(data)), [data]);

  // With an account, each tab hears about changes from Firebase instead.
  useEffect(() => onOtherTabChange({ onData: (next) => !loadAccount() && show(next) }), []);

  return <AppDataContext value={{ data, update, saveFailed, account }}>{children}</AppDataContext>;
}

import { studyDay } from '../lib/dates.js';
import { useNow } from '../lib/ticker.js';
import { useAppData } from './AppData.jsx';

// The day key for now, by the hour the user's days start.
export function useToday() {
  const { data } = useAppData();
  return studyDay(useNow(60_000), data.settings.dayStart);
}

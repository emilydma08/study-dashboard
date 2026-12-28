// All the timer math. These are plain functions: they take a timer and the
// current time, and return a new timer. Nothing here counts ticks. Elapsed time
// is always "now minus a saved timestamp".
//
// A timer looks like this:
// {
//   id, mode,            'pomodoro' | 'timer' | 'stopwatch'
//   plan,                the lengths chosen when the session started
//   startedAt,           when the session began
//   stoppedAt,           when the clock last stopped, or null while it runs
//   phase, round,        'focus' | 'shortBreak' | 'longBreak', and the focus round
//   phaseLength,         ms, or null for the stopwatch
//   phaseBanked,         ms of this phase from before runningSince
//   focusBanked,         ms of study time from before runningSince
//   runningSince,        timestamp, or null while paused
//   finished,            true when a phase has ended and the next hasn't started
//   wrapUp,              true while the wrap-up is open
//   draft,               what has been typed in the wrap-up so far
//   away,                details of time spent away that need an answer
// }
import { newId } from './id.js';

export const MINUTE = 60_000;
// A gap this long between ticks means the computer was asleep.
export const ASLEEP_AFTER = 2 * MINUTE;
// A gap this long before the page loads means it was closed, not refreshed.
export const CLOSED_AFTER = 30_000;

function lengthOf(phase, mode, plan) {
  if (mode === 'stopwatch') return null;
  if (mode === 'timer') return plan.timerMin * MINUTE;
  const minutes = { focus: plan.focusMin, shortBreak: plan.shortMin, longBreak: plan.longMin };
  return minutes[phase] * MINUTE;
}

export function startSession(settings, now) {
  const { mode, focusMin, shortMin, longMin, rounds, autoStart, timerMin } = settings;
  const plan = { focusMin, shortMin, longMin, rounds, autoStart, timerMin };
  return {
    id: newId(),
    mode,
    plan,
    startedAt: now,
    stoppedAt: null,
    phase: 'focus',
    round: 1,
    phaseLength: lengthOf('focus', mode, plan),
    phaseBanked: 0,
    focusBanked: 0,
    runningSince: now,
    finished: false,
    wrapUp: false,
    draft: null,
    away: null,
  };
}

// ---- Reading the timer ----

export function phaseElapsed(timer, now) {
  const running = timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince);
  const elapsed = timer.phaseBanked + running;
  return timer.phaseLength === null ? elapsed : Math.min(elapsed, timer.phaseLength);
}

export function phaseRemaining(timer, now) {
  return timer.phaseLength === null ? null : timer.phaseLength - phaseElapsed(timer, now);
}

// Study time: focus only, without breaks or pauses.
export function focusTime(timer, now) {
  if (timer.phase !== 'focus') return timer.focusBanked;
  return timer.focusBanked + phaseElapsed(timer, now) - timer.phaseBanked;
}

export function nextPhase(timer) {
  if (timer.phase !== 'focus') return 'focus';
  return timer.round % timer.plan.rounds === 0 ? 'longBreak' : 'shortBreak';
}

// ---- Changing the timer ----

// Moves the time since runningSince into the banked totals.
function settle(timer, at) {
  return { ...timer, phaseBanked: phaseElapsed(timer, at), focusBanked: focusTime(timer, at) };
}

export function pause(timer, now) {
  if (timer.runningSince === null) return timer;
  return { ...settle(timer, now), runningSince: null, stoppedAt: now };
}

export function resume(timer, now) {
  if (timer.runningSince !== null || timer.finished) return timer;
  return { ...timer, runningSince: now, stoppedAt: null };
}

function finishPhase(timer, at) {
  return { ...pause(timer, at), finished: true };
}

// Also used to skip a break before it is over.
export function startNextPhase(timer, now) {
  const phase = nextPhase(timer);
  return {
    ...settle(timer, now),
    phase,
    round: phase === 'focus' ? timer.round + 1 : timer.round,
    phaseLength: lengthOf(phase, timer.mode, timer.plan),
    phaseBanked: 0,
    runningSince: now,
    stoppedAt: null,
    finished: false,
  };
}

// Adds five minutes to the current phase. If it had just ended, it carries on.
export function addFiveMinutes(timer, now) {
  if (timer.phaseLength === null) return timer;
  const longer = { ...timer, phaseLength: timer.phaseLength + 5 * MINUTE };
  if (!timer.finished) return longer;
  return { ...longer, finished: false, runningSince: now, stoppedAt: null };
}

export function openWrapUp(timer, now) {
  const stopped = pause(timer, now);
  const minutes = String(Math.round(focusTime(stopped, now) / MINUTE));
  const { note = '', ratings = null } = timer.draft ?? {};
  return { ...stopped, wrapUp: true, draft: { note, ratings, minutes } };
}

export function closeWrapUp(timer) {
  return { ...timer, wrapUp: false };
}

// Brings a running timer up to date. Returns the timer and the phases that ended.
export function advance(timer, now) {
  const ended = [];
  let current = timer;
  while (current.runningSince !== null && current.phaseLength !== null) {
    const endsAt = current.runningSince + current.phaseLength - current.phaseBanked;
    if (endsAt > now) break;
    current = finishPhase(current, endsAt);
    ended.push(current.phase);
    if (current.away) break; // Still waiting for an answer, so start nothing new.
    if (current.mode === 'timer') return { timer: openWrapUp(current, endsAt), ended };
    if (!current.plan.autoStart) break;
    current = startNextPhase(current, endsAt); // From when it ended, so no time is lost.
  }
  return { timer: current, ended };
}

// ---- Coming back after sleep or a closed page ----

// Call this instead of advance() after a long gap. The current phase may have
// ended while away, but the next one never starts by itself.
export function returnFromAway(timer, lastSeen, now, wasClosed) {
  if (timer.runningSince === null) return timer;
  const from = Math.max(lastSeen, timer.runningSince);
  const endsAt =
    timer.phaseLength === null ? Infinity : timer.runningSince + timer.phaseLength - timer.phaseBanked;
  const phaseEnded = endsAt <= now;

  const back = phaseEnded
    ? finishPhase(timer, endsAt)
    : { ...settle(timer, now), runningSince: now };

  const counted = Math.max(0, focusTime(back, now) - focusTime(timer, from));
  if (counted === 0 && !phaseEnded) return back; // A break that is still going.

  return {
    ...back,
    away: {
      from: timer.away?.from ?? from,
      to: now,
      wasClosed,
      counted: counted + (timer.away?.counted ?? 0),
      // If the phase ended while away, removing the time goes back to this.
      before: phaseEnded ? pause(removeAwayTime(timer, from), from) : null,
    },
  };
}

export function keepAwayTime(timer, now) {
  const kept = { ...timer, away: null };
  return kept.finished && kept.mode === 'timer' ? openWrapUp(kept, now) : kept;
}

export function removeAwayTime(timer) {
  if (!timer.away) return timer;
  if (timer.away.before) return timer.away.before;
  return {
    ...timer,
    away: null,
    finished: false,
    phaseBanked: timer.phaseBanked - timer.away.counted,
    focusBanked: timer.focusBanked - timer.away.counted,
  };
}

// ---- Showing time ----

export function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

// Countdowns round up, so 25:00 shows for the first second and 0:00 means done.
export function displayTime(timer, now) {
  const remaining = phaseRemaining(timer, now);
  if (remaining === null) return formatTime(phaseElapsed(timer, now));
  return formatTime(Math.ceil(remaining / 1000) * 1000);
}

// What the clock shows before a session starts.
export function idleTime({ mode, focusMin, timerMin }) {
  if (mode === 'stopwatch') return formatTime(0);
  return formatTime((mode === 'pomodoro' ? focusMin : timerMin) * MINUTE);
}

// The most a session can be corrected to.
export const MAX_MINUTES = 24 * 60;

// Reads minutes from a text field. Null if it isn't a whole number in range.
export function readMinutes(text) {
  const minutes = Number(text);
  const valid = text !== '' && Number.isInteger(minutes) && minutes >= 0 && minutes <= MAX_MINUTES;
  return valid ? minutes : null;
}

export function formatDuration(minutes) {
  const whole = Math.round(minutes);
  const h = Math.floor(whole / 60);
  const m = whole % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

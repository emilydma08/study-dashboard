import { describe, expect, it } from 'vitest';
import {
  MINUTE, addFiveMinutes, advance, closeWrapUp, displayTime, focusTime, formatDuration, formatTime,
  keepAwayTime, openWrapUp, pause, phaseElapsed, removeAwayTime, resume, returnFromAway,
  startNextPhase, startSession,
} from '../src/lib/timer.js';

const T0 = new Date(2026, 11, 27, 9, 0).getTime();
const at = (minutes) => T0 + minutes * MINUTE;
const settings = {
  mode: 'pomodoro', focusMin: 25, shortMin: 5, longMin: 15, rounds: 4, autoStart: false, timerMin: 50,
};
const start = (changes = {}) => startSession({ ...settings, ...changes }, T0);
const focusMinutes = (timer, minutes) => focusTime(timer, at(minutes)) / MINUTE;

describe('elapsed time', () => {
  it('comes from timestamps, however rarely it is checked', () => {
    const timer = start({ mode: 'stopwatch' });
    expect(phaseElapsed(timer, at(90))).toBe(90 * MINUTE);
    expect(displayTime(timer, at(90))).toBe('1:30:00');
  });

  it('leaves out pauses', () => {
    let timer = pause(start({ mode: 'stopwatch' }), at(10));
    expect(focusMinutes(timer, 60)).toBe(10);
    timer = resume(timer, at(60));
    expect(focusMinutes(timer, 65)).toBe(15);
  });

  it('gives the same answer after being saved and loaded', () => {
    const timer = JSON.parse(JSON.stringify(start()));
    expect(displayTime(timer, at(10))).toBe('15:00');
  });

  it('counts across midnight', () => {
    const late = new Date(2026, 11, 27, 23, 50).getTime();
    const timer = startSession({ ...settings, mode: 'stopwatch' }, late);
    expect(focusTime(timer, late + 30 * MINUTE)).toBe(30 * MINUTE);
  });
});

describe('pomodoro', () => {
  it('stops at the end of a phase, even when noticed late', () => {
    const { timer, ended } = advance(start(), at(26));
    expect(ended).toEqual(['focus']);
    expect(timer.finished).toBe(true);
    expect(timer.runningSince).toBe(null);
    expect(focusMinutes(timer, 40)).toBe(25);
  });

  it('starts the next phase from the moment the last one ended', () => {
    const { timer } = advance(start({ autoStart: true }), at(26));
    expect(timer.phase).toBe('shortBreak');
    expect(displayTime(timer, at(26))).toBe('4:00');
  });

  it('does not count breaks as study time', () => {
    let timer = advance(start(), at(25)).timer;
    timer = startNextPhase(timer, at(25));
    expect(focusMinutes(timer, 29)).toBe(25);
    timer = startNextPhase(timer, at(29)); // Skips the last minute of the break.
    expect(timer.phase).toBe('focus');
    expect(timer.round).toBe(2);
    expect(focusMinutes(timer, 39)).toBe(35);
  });

  it('gives a long break after the chosen number of rounds', () => {
    let timer = start({ rounds: 2 });
    const phases = [];
    for (let i = 0; i < 7; i++) {
      phases.push(timer.phase);
      timer = startNextPhase(timer, at(i + 1));
    }
    expect(phases).toEqual([
      'focus', 'shortBreak', 'focus', 'longBreak', 'focus', 'shortBreak', 'focus',
    ]);
  });

  it('adds five minutes while running and after the phase ended', () => {
    expect(displayTime(addFiveMinutes(start(), at(20)), at(20))).toBe('10:00');

    const ended = advance(start(), at(25)).timer;
    const longer = addFiveMinutes(ended, at(30));
    expect(longer.finished).toBe(false);
    expect(displayTime(longer, at(30))).toBe('5:00');
    expect(focusMinutes(longer, 35)).toBe(30); // The five minutes of waiting don't count.
  });
});

describe('ending a session', () => {
  it('opens the wrap-up when a countdown finishes', () => {
    const { timer, ended } = advance(start({ mode: 'timer' }), at(51));
    expect(ended).toEqual(['focus']);
    expect(timer.wrapUp).toBe(true);
    expect(timer.draft.minutes).toBe('50');
    expect(timer.stoppedAt).toBe(at(50));
  });

  it('can go back to the timer without losing time or the note', () => {
    let timer = openWrapUp(start(), at(12));
    timer = closeWrapUp({ ...timer, draft: { ...timer.draft, note: 'hello' } });
    timer = resume(timer, at(20));
    timer = openWrapUp(timer, at(23));
    expect(timer.draft).toEqual({ minutes: '15', note: 'hello', ratings: null });
  });
});

describe('coming back after being away', () => {
  it('keeps or removes the time when the phase is still going', () => {
    const timer = returnFromAway(start({ mode: 'stopwatch' }), at(10), at(70), false);
    expect(timer.away.counted).toBe(60 * MINUTE);
    expect(focusMinutes(keepAwayTime(timer, at(72)), 72)).toBe(72);
    expect(focusMinutes(removeAwayTime(timer), 72)).toBe(12);
  });

  it('never starts more rounds for the time away', () => {
    const timer = returnFromAway(start({ autoStart: true }), at(5), at(600), true);
    expect(timer.phase).toBe('focus');
    expect(timer.finished).toBe(true);
    expect(timer.away.counted).toBe(20 * MINUTE);
    expect(focusMinutes(keepAwayTime(timer, at(600)), 600)).toBe(25);
  });

  it('goes back to where it was, paused, if the phase ended while away', () => {
    const timer = removeAwayTime(returnFromAway(start(), at(5), at(600), true));
    expect(timer.runningSince).toBe(null);
    expect(timer.finished).toBe(false);
    expect(displayTime(timer, at(600))).toBe('20:00');
    expect(focusMinutes(timer, 600)).toBe(5);
  });

  it('waits for an answer before opening the wrap-up of a countdown', () => {
    const timer = returnFromAway(start({ mode: 'timer' }), at(10), at(200), true);
    expect(timer.wrapUp).toBe(false);
    expect(keepAwayTime(timer, at(200)).draft.minutes).toBe('50');
    expect(removeAwayTime(timer).wrapUp).toBe(false);
  });

  it('adds up two times away before an answer', () => {
    let timer = returnFromAway(start({ mode: 'stopwatch' }), at(10), at(20), false);
    timer = returnFromAway(timer, at(25), at(45), false);
    expect(timer.away.counted).toBe(30 * MINUTE);
    expect(focusMinutes(removeAwayTime(timer), 45)).toBe(15);
  });

  it('removes both when the phase ends during the second time away', () => {
    let timer = returnFromAway(start(), at(5), at(15), false);
    timer = returnFromAway(timer, at(17), at(90), false);
    expect(focusMinutes(removeAwayTime(timer), 90)).toBe(7);
    expect(focusMinutes(keepAwayTime(timer, at(90)), 90)).toBe(25);
  });

  it('holds the next round while a question is open', () => {
    const away = returnFromAway(start({ autoStart: true }), at(5), at(15), false);
    const { timer } = advance(away, at(26));
    expect(timer.phase).toBe('focus');
    expect(timer.finished).toBe(true);
    expect(displayTime(removeAwayTime(timer), at(26))).toBe('10:00');
  });

  it('asks nothing about pauses or a break that is still going', () => {
    const paused = pause(start(), at(5));
    expect(returnFromAway(paused, at(5), at(500), true)).toBe(paused);

    const onBreak = startNextPhase(advance(start({ longMin: 60, rounds: 1 }), at(25)).timer, at(25));
    expect(returnFromAway(onBreak, at(26), at(40), false).away).toBe(null);
  });
});

it('formats times', () => {
  expect(formatTime(0)).toBe('0:00');
  expect(formatTime(65_000)).toBe('1:05');
  expect(formatTime(3_600_000)).toBe('1:00:00');
  expect([5, 60, 95].map(formatDuration)).toEqual(['5 min', '1 h', '1 h 35 min']);
});

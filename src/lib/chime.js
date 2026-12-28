// A soft bell made with the Web Audio API, so there is no sound file to load.
let context = null;

// Browsers only allow sound after a click or key press, so this runs on those.
export function unlockSound() {
  context ??= new AudioContext();
  if (context.state === 'suspended') context.resume();
}

function bell(frequency, startsIn, volume) {
  const start = context.currentTime + startsIn;
  // A few quieter overtones make it sound struck rather than electronic.
  [[1, 0.5, 3.2], [2.01, 0.16, 2], [2.99, 0.07, 1.2]].forEach(([ratio, loudness, length]) => {
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.value = frequency * ratio;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, loudness * volume), start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    tone.connect(gain).connect(context.destination);
    tone.start(start);
    tone.stop(start + length);
  });
}

// Falls after focus, rises after a break.
export function playChime(phase, { volume, muted }) {
  if (muted || volume === 0 || context?.state !== 'running') return;
  const notes = phase === 'focus' ? [523.25, 392] : [392, 523.25];
  bell(notes[0], 0, volume);
  bell(notes[1], 0.7, volume);
}

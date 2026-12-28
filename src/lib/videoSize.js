// The size of the video as a percentage. Beside the timer it is a share of the
// width. Stacked above the timer, in a narrow window, it is a share of the
// height. 100 is Full: the video fills the screen above a slim strip.
export const FULL = 100;
export const SIZES = [
  ['Small', 25],
  ['Half', 50],
  ['Large', 72],
  ['Full', FULL],
];

const HEADER = 72;
const SMALLEST_VIDEO = 200; // YouTube asks for at least 200 x 200 px.
const SMALLEST_TIMER = 368;

// Must match the media queries in index.css.
export const isStacked = () => window.matchMedia('(max-width: 55.99rem)').matches;

// How small and large the video can be before it has to become Full.
export function sizeLimits({ width, height, stacked }) {
  if (stacked) return { min: Math.ceil((SMALLEST_VIDEO / (height - HEADER)) * 100), max: 80 };
  const gutter = Math.min(56, Math.max(20, width * 0.04));
  return {
    min: Math.ceil(((SMALLEST_VIDEO + gutter + 16) / width) * 100),
    max: Math.floor(((width - SMALLEST_TIMER) / width) * 100),
  };
}

const clamp = (size, { min, max }) => Math.min(max, Math.max(min, size));

// For dragging: past the halfway point between the largest split and Full, it
// becomes Full.
export function snapSize(size, limits) {
  return size > (limits.max + FULL) / 2 ? FULL : clamp(size, limits);
}

// For the arrow keys, which must never get stuck on either side of that gap.
export function stepSize(size, step, limits) {
  if (step > 0) return size >= limits.max ? FULL : clamp(size + step, limits);
  return size === FULL ? limits.max : clamp(Math.min(size, limits.max) + step, limits);
}

// How much of the timer side to show when the video is stacked above it.
export function stackedRoom(size) {
  if (size <= 35) return 'all';
  return size <= 60 ? 'some' : 'little';
}

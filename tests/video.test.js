import { describe, expect, it } from 'vitest';
import { parseYouTubeLink } from '../src/lib/youtube.js';
import { FULL, sizeLimits, snapSize, stepSize } from '../src/lib/videoSize.js';

const LIST = 'PLBCF2DAC6FFB574DE';
const VIDEO = 'M7lc1UVf-VE';

describe('YouTube links', () => {
  it.each([
    [`https://www.youtube.com/playlist?list=${LIST}`, 0],
    [`https://music.youtube.com/playlist?list=${LIST}&si=abc`, 0],
    [`https://www.youtube.com/watch?v=${VIDEO}&list=${LIST}&index=3`, 2],
    [`https://youtu.be/${VIDEO}?list=${LIST}`, 0],
    [`  youtube.com/playlist?list=${LIST} `, 0],
  ])('reads the playlist in %s', (link, index) => {
    expect(parseYouTubeLink(link)).toEqual({ type: 'playlist', list: LIST, index });
  });

  it.each([
    `https://www.youtube.com/watch?v=${VIDEO}&t=42s`,
    `https://youtu.be/${VIDEO}?si=abc`,
    `https://m.youtube.com/watch?v=${VIDEO}`,
    `https://www.youtube.com/embed/${VIDEO}`,
    `https://www.youtube.com/live/${VIDEO}`,
    `https://www.youtube.com/watch?v=${VIDEO}&list=RD${VIDEO}`, // A mix, so only the video.
    `https://www.youtube.com/watch?v=${VIDEO}&list=WL`,
  ])('reads the video in %s', (link) => {
    expect(parseYouTubeLink(link)).toEqual({ type: 'video', video: VIDEO });
  });

  it.each([
    ['', /Paste/],
    ['rain sounds', /isn’t a link/],
    ['https://vimeo.com/12345', /isn’t a YouTube link/],
    ['https://notyoutube.com/watch?v=M7lc1UVf-VE', /isn’t a YouTube link/],
    ['https://www.youtube.com/@lofigirl', /playlist or a video/],
    ['https://www.youtube.com/watch?v=short', /playlist or a video/],
    ['https://www.youtube.com/playlist?list=WL', /private/],
    ['javascript:alert(1)', /isn’t a/],
  ])('explains what is wrong with "%s"', (link, message) => {
    expect(parseYouTubeLink(link).error).toMatch(message);
  });
});

describe('video size', () => {
  const limits = sizeLimits({ width: 1440, height: 900, stacked: false });

  it('leaves room for the timer and at least 200 px of video', () => {
    expect((1440 * (100 - limits.max)) / 100).toBeGreaterThanOrEqual(368);
    expect((1440 * limits.min) / 100 - 56 - 16).toBeGreaterThanOrEqual(200);
    const phone = sizeLimits({ width: 375, height: 667, stacked: true });
    expect(((667 - 72) * phone.min) / 100).toBeGreaterThanOrEqual(200);
  });

  it('follows the drag, then snaps to Full', () => {
    expect(snapSize(43.7, limits)).toBe(43.7);
    expect(snapSize(5, limits)).toBe(limits.min);
    expect(snapSize(limits.max + 3, limits)).toBe(limits.max);
    expect(snapSize(95, limits)).toBe(FULL);
  });

  it('can be stepped all the way up and back down', () => {
    let size = limits.min;
    for (let i = 0; i < 30; i++) size = stepSize(size, 5, limits);
    expect(size).toBe(FULL);
    expect(stepSize(FULL, -5, limits)).toBe(limits.max);
    for (let i = 0; i < 30; i++) size = stepSize(size, -5, limits);
    expect(size).toBe(limits.min);
  });
});

import { memo, useEffect, useRef } from 'react';
import { drawPine, randomFrom } from '../lib/pines.js';

// A painting of pines in fog, shown where the video goes until there is one.
const WIDTH = 1600;
const HEIGHT = 900;

// Far to near. Each row stands in front of a bank of fog.
const ROWS = [
  [0.07, 0.17, 0.31, 0.5, 0.58, 0.72, 0.83, 0.95].map((x, i) => ({
    x, top: 0.3 + 0.06 * (i % 3), height: 0.5, ink: 0.05,
  })),
  [
    { x: 0.23, top: 0.2, height: 0.72, ink: 0.11 },
    { x: 0.42, top: 0.31, height: 0.6, ink: 0.09 },
    { x: 0.66, top: 0.26, height: 0.66, ink: 0.1 },
    { x: 0.9, top: 0.18, height: 0.75, ink: 0.12 },
  ],
  [
    { x: 0.13, top: 0.07, height: 1.05, ink: 0.26 },
    { x: 0.78, top: 0.12, height: 1, ink: 0.24 },
    { x: 0.86, top: 0.3, height: 0.85, ink: 0.2 },
  ],
];

function paint(canvas) {
  const ctx = canvas.getContext('2d');
  const random = randomFrom(29);
  const paper = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  paper.addColorStop(0, '#bccabf');
  paper.addColorStop(0.55, '#dfe6de');
  paper.addColorStop(1, '#cfd9cf');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.lineCap = 'round';

  ROWS.forEach((row) => {
    row.forEach(({ x, top, height, ink }) =>
      drawPine(ctx, random, { x: x * WIDTH, top: top * HEIGHT, height: height * HEIGHT, ink }),
    );
    const fog = ctx.createLinearGradient(0, HEIGHT * 0.4, 0, HEIGHT);
    fog.addColorStop(0, 'rgb(226 233 226 / 0)');
    fog.addColorStop(0.65, 'rgb(226 233 226 / 0.75)');
    fog.addColorStop(1, 'rgb(226 233 226 / 0.6)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  });
}

export default memo(function ForestScene() {
  const ref = useRef(null);
  useEffect(() => paint(ref.current), []);

  return (
    <div role="img" aria-label="Pine trees in morning fog" className="absolute inset-0 overflow-hidden">
      <canvas ref={ref} width={WIDTH} height={HEIGHT} className="size-full object-cover" />
      <div className="fog absolute top-[45%] -left-1/4 h-1/2 w-[130%] bg-radial from-mist-light/85 to-transparent to-70%" />
    </div>
  );
});

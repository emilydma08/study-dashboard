import { memo, useEffect, useRef } from 'react';
import { drawPine, randomFrom } from '../lib/pines.js';

// Ink-wash pines fading into fog, behind everything. They are drawn once onto a
// canvas, and again only when the window changes width.

// Far trees first. x is a share of the width; top and height are shares of the
// canvas height. The darker ones stand between the columns, clear of the text.
const PINES = [
  { x: 0.09, top: 0.3, height: 0.62, ink: 0.022 },
  { x: 0.17, top: 0.2, height: 0.7, ink: 0.03 },
  { x: 0.42, top: 0.24, height: 0.6, ink: 0.028 },
  { x: 0.6, top: 0.2, height: 0.62, ink: 0.028 },
  { x: 0.8, top: 0.26, height: 0.65, ink: 0.026 },
  { x: 0.92, top: 0.22, height: 0.7, ink: 0.028 },
  { x: 0.345, top: 0.13, height: 0.78, ink: 0.06 },
  { x: 0.665, top: 0.17, height: 0.72, ink: 0.055 },
  { x: 0.275, top: 0.05, height: 0.95, ink: 0.115 },
  { x: 0.71, top: 0.02, height: 1, ink: 0.125 },
  { x: 0.01, top: -0.5, height: 1.6, ink: 0.13, bare: true },
  { x: 0.988, top: -0.6, height: 1.7, ink: 0.15, bare: true },
];

// On wide screens, the fog is thicker behind the text at either side.
function thinBehindColumns(ctx, width, height) {
  const fog = ctx.createLinearGradient(0, 0, width, 0);
  const thick = 'rgb(0 0 0 / 0.75)';
  const clear = 'rgb(0 0 0 / 0)';
  [[0, thick], [0.2, thick], [0.27, clear], [0.7, clear], [0.77, thick], [1, thick]].forEach(
    ([at, value]) => fog.addColorStop(at, value),
  );
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
}

function drawForest(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  const random = randomFrom(11);
  // The narrower the screen, the more text there is in front of the trees, so
  // they get fainter to keep it readable.
  const strength = Math.min(0.9, Math.max(0.32, (width - 700) / 820));
  const draw = ({ x, top, height: share, ink, bare }) =>
    drawPine(ctx, random, {
      x: x * width,
      top: top * height,
      height: share * height,
      ink: ink * strength,
      bare,
    });

  PINES.filter((pine) => !pine.bare).forEach(draw);
  if (width >= 1024) thinBehindColumns(ctx, width, height);
  PINES.filter((pine) => pine.bare).forEach(draw);

  // Let the lower part of the trees disappear into the fog.
  const fade = ctx.createLinearGradient(0, 0, 0, height);
  fade.addColorStop(0, 'rgb(0 0 0 / 1)');
  fade.addColorStop(0.4, 'rgb(0 0 0 / 0.8)');
  fade.addColorStop(0.92, 'rgb(0 0 0 / 0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
}

// faint: for when text can be anywhere over the trees.
export default memo(function Forest({ faint }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    let drawnWidth = 0;
    const observer = new ResizeObserver(() => {
      if (canvas.clientWidth === drawnWidth) return;
      drawnWidth = canvas.clientWidth;
      drawForest(canvas);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-20 overflow-hidden">
      <div className="absolute inset-0 bg-linear-to-b from-mist-deep via-mist to-[#e4e7de]" />
      <canvas
        ref={ref}
        className={`absolute inset-x-0 top-0 h-[72vh] w-full transition-opacity duration-1000 ${
          faint ? 'opacity-55' : ''
        }`}
      />
      <div className="fog absolute top-[14%] -left-1/4 h-[34%] w-[90%] bg-radial from-mist-light/80 to-transparent to-70%" />
      <div className="fog-slow absolute top-[30%] left-1/4 h-[38%] w-full bg-radial from-mist-light/75 to-transparent to-70%" />
    </div>
  );
});

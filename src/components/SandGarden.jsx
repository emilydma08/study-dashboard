import { memo } from 'react';

// Raked sand around the stone. The stone's radius is 200 in these units, and
// the drawing scales with it.
const STONE = 200;
const GAP = 13;
const RINGS = Array.from({ length: 8 }, (_, i) => STONE + GAP * (i + 1));
const OUTER = RINGS.at(-1) + GAP / 2;
const ROWS = Array.from({ length: 46 }, (_, i) => GAP * (i + 1));
const WIDTH = 1800;

const PROGRESS = STONE + 6;
const AROUND = 2 * Math.PI * PROGRESS;

// The straight lines stop where the rings begin, as in a real rock garden.
const rows = ROWS.map((y) => {
  if (y >= OUTER) return `M${-WIDTH} ${y}H${WIDTH}`;
  const edge = Math.sqrt(OUTER ** 2 - y ** 2);
  return `M${-WIDTH} ${y}H${-edge}M${edge} ${y}H${WIDTH}`;
}).join('');

// Each groove is a dark line with a light one beside it, which gives it depth.
const Grooves = memo(function Grooves() {
  return (
    <>
      <defs>
        <linearGradient id="rows-fade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.55" stopColor="#fff" />
          <stop offset="0.8" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="rows-mask" maskUnits="userSpaceOnUse" x={-WIDTH} y="0" width={WIDTH * 2} height="620">
          <rect x={-WIDTH} width={WIDTH * 2} height="620" fill="url(#rows-fade)" />
        </mask>
        <linearGradient id="rings-fade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0.02" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="0.7" stopColor="#fff" />
        </linearGradient>
        <mask id="rings-mask" maskUnits="userSpaceOnUse" x="-320" y="-320" width="640" height="640">
          <rect x="-320" y="-320" width="640" height="640" fill="url(#rings-fade)" />
        </mask>
      </defs>
      <g fill="none" mask="url(#rows-mask)" className="sand-rows">
        <path d={rows} className="stroke-pine/16" strokeWidth="1.2" />
        <path d={rows} className="stroke-white/70" strokeWidth="1.4" transform="translate(0 1.8)" />
      </g>
      <g fill="none" mask="url(#rings-mask)">
        {RINGS.map((radius) => (
          <g key={radius}>
            <circle r={radius} className="stroke-pine/20" strokeWidth="1.3" />
            <circle r={radius + 1.8} className="stroke-white/75" strokeWidth="1.5" />
          </g>
        ))}
      </g>
    </>
  );
});

export default function SandGarden({ progress, rippling }) {
  const angle = progress * 2 * Math.PI - Math.PI / 2;
  return (
    <svg
      viewBox="-200 -200 400 400"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 size-full overflow-visible"
    >
      <Grooves />
      {rippling && (
        <circle r="206" fill="none" className="ripple stroke-moss" strokeWidth="1.5" />
      )}
      {progress > 0 && (
        <>
          <circle
            r={PROGRESS}
            fill="none"
            className="stroke-moss"
            strokeWidth="3.5"
            strokeDasharray={`${progress * AROUND} ${AROUND}`}
            transform="rotate(-90)"
          />
          <circle
            cx={PROGRESS * Math.cos(angle)}
            cy={PROGRESS * Math.sin(angle)}
            r="6"
            className="fill-rust"
          />
        </>
      )}
    </svg>
  );
}

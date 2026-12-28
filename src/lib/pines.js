// Draws ink-wash pines on a canvas.

// Random numbers that are the same every time, so the forest never changes.
export function randomFrom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const color = (ink) => `rgb(27 46 39 / ${ink})`;

// One flat cloud of needles: a soft wash with short strokes fanning out of it.
function drawCloud(ctx, random, x, y, width, ink, unit) {
  const depth = width * 0.3;

  ctx.save();
  ctx.translate(x, y - depth * 0.35);
  ctx.scale(1, depth / width);
  const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, width * 0.62);
  wash.addColorStop(0, color(ink * 0.9));
  wash.addColorStop(0.5, color(ink * 0.5));
  wash.addColorStop(1, color(0));
  ctx.fillStyle = wash;
  ctx.fillRect(-width, -width, width * 2, width * 2);
  ctx.restore();

  ctx.strokeStyle = color(ink);
  ctx.lineWidth = Math.max(0.5, unit * 0.0016);
  const strokes = Math.round(30 + (width / unit) * 700);
  for (let i = 0; i < strokes; i++) {
    const across = random() + random() - 1; // Thicker in the middle.
    const up = random() * (1 - across * across);
    const angle = -Math.PI / 2 + across * 1.1 + (random() - 0.5) * 0.9;
    const length = unit * (0.012 + 0.014 * random());
    const startX = x + across * width * 0.55;
    const startY = y - up * depth * 0.75;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(startX + Math.cos(angle) * length, startY + Math.sin(angle) * length);
    ctx.stroke();
  }
}

export function drawPine(ctx, random, { x, top, height, ink, bare }) {
  const curve = bare ? 0.15 : 1;
  const bend = (random() > 0.5 ? 1 : -1) * height * (0.02 + 0.025 * random()) * curve;
  const lean = (random() - 0.5) * height * 0.08 * curve;
  // A point on the trunk. t is 0 at the tip and 1 at the ground.
  const trunk = (t) => [
    x + lean * (1 - t) + Math.sin(t * Math.PI * 1.7) * bend * (1.1 - t),
    top + height * t,
  ];

  // The trunk is one shape: down one side and back up the other.
  const steps = Array.from({ length: 41 }, (_, i) => i / 40);
  const halfWidth = (t) => height * (0.0012 + 0.0085 * t);
  ctx.beginPath();
  steps.forEach((t) => ctx.lineTo(trunk(t)[0] - halfWidth(t), trunk(t)[1]));
  steps.reverse().forEach((t) => ctx.lineTo(trunk(t)[0] + halfWidth(t), trunk(t)[1]));
  ctx.fillStyle = color(ink * 1.7);
  ctx.fill();
  if (bare) return;

  drawCloud(ctx, random, trunk(0)[0], top + height * 0.012, height * 0.085, ink, height);
  let side = random() > 0.5 ? 1 : -1;
  for (let t = 0.05; t < 0.5; t += 0.04 + random() * 0.035) {
    const [startX, startY] = trunk(t);
    const reach = height * (0.05 + 0.13 * Math.sin(Math.min(1, t * 2.6) * 1.9)) * (0.6 + 0.7 * random());
    const endX = startX + side * reach;
    const endY = startY + reach * (0.1 - 0.3 * random());

    ctx.strokeStyle = color(ink * 1.5);
    ctx.lineWidth = Math.max(0.7, height * 0.0028);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(startX + side * reach * 0.45, startY + reach * 0.16, endX, endY);
    ctx.stroke();

    drawCloud(ctx, random, endX, endY, reach * (0.85 + 0.5 * random()), ink, height);
    if (reach > height * 0.11) {
      const nearer = startX + side * reach * 0.5;
      drawCloud(ctx, random, nearer, startY + reach * 0.02, reach * 0.55, ink * 0.9, height);
    }
    side = -side;
  }
}

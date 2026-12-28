// A thin line that fills with moss.
export default function ProgressLine({ value, max, label }) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      className="relative h-[3px] bg-line/60"
    >
      <div className="h-full bg-moss" style={{ width: `${share * 100}%` }} />
    </div>
  );
}

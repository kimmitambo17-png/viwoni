const DOTS = 60;

export default function DotProgressRing({ value, label, size = 100 }: { value: number; label?: string; size?: number }) {
  const progress = Math.max(0, Math.min(100, value));
  return (
    <svg aria-label={label ?? `${progress}% complete`} className="viz-progress-ring" role="img" viewBox="0 0 100 100" style={{ width: size, height: size }}>
      <circle className="viz-ring-track" cx="50" cy="50" r="39" />
      <circle className="viz-ring-value" cx="50" cy="50" r="39" pathLength="100" style={{ strokeDasharray: `${progress} 100` }} />
      {Array.from({ length: DOTS }, (_, index) => {
        const angle = (index / DOTS) * Math.PI * 2 - Math.PI / 2;
        return <circle className={index < Math.round(progress * DOTS / 100) ? "viz-ring-dot-active" : "viz-ring-dot"} cx={50 + Math.cos(angle) * 39} cy={50 + Math.sin(angle) * 39} key={index} r="2.1" />;
      })}
      <text className="viz-ring-label" textAnchor="middle" x="50" y="54">{Math.round(progress)}%</text>
    </svg>
  );
}

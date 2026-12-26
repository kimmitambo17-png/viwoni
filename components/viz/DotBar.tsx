export default function DotBar({ value, total = 8, label }: { value: number; total?: number; label: string }) {
  const count = Math.max(0, Math.min(total, Math.round(value)));
  return <div aria-label={`${label}: ${count} of ${total}`} className="viz-dot-bar">{Array.from({ length: total }, (_, index) => <i className={index < count ? "filled" : ""} key={index} />)}</div>;
}

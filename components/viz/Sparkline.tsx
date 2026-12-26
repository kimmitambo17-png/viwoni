export default function Sparkline({ values, label, className = "" }: { values: number[]; label: string; className?: string }) {
  const max = Math.max(1, ...values);
  const path = values.map((value, index) => {
    const x = values.length < 2 ? 130 : 2 + (index / (values.length - 1)) * 256;
    const y = 42 - (value / max) * 36;
    return `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");
  return <svg aria-label={label} className={`viz-sparkline${className ? ` ${className}` : ""}`} preserveAspectRatio="none" role="img" viewBox="0 0 260 48"><path d={path} /></svg>;
}

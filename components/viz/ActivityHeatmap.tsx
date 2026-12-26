export default function ActivityHeatmap({ values, label = "Activity", className = "" }: { values: number[]; label?: string; className?: string }) {
  return <div aria-label={`${label} activity heatmap`} className={`viz-heatmap${className ? ` ${className}` : ""}`}>{values.map((value, index) => {
    const level = Math.max(0, Math.min(4, Math.round(value)));
    return <i aria-label={`${label}: intensity ${level}`} className={`viz-heatmap-level-${level}`} key={index} />;
  })}</div>;
}

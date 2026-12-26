export default function ViwoniLogo({ wordmark = false, className = "" }: { wordmark?: boolean; className?: string }) {
  const pattern = [
    "1000001",
    "1100011",
    "0100010",
    "0110110",
    "0010100",
    "0011100",
    "0001000",
  ];
  return (
    <span className={`viwoni-logo${wordmark ? " viwoni-logo-wordmark" : ""}${className ? ` ${className}` : ""}`}>
      <svg aria-hidden="true" className="viwoni-logo-mark" fill="none" viewBox="0 0 32 32">
        {pattern.flatMap((row, y) => [...row].map((dot, x) => dot === "1"
          ? <circle cx={5 + x * 3.65} cy={4 + y * 3.65} fill="currentColor" key={`${x}-${y}`} r="1.25" />
          : null))}
        <circle cx="27" cy="27" fill="#D71921" r="2" />
      </svg>
      {wordmark && <span className="viwoni-logo-text">VIWONI</span>}
    </span>
  );
}

// Decorative leaves for the cozy theme. Purely visual: hidden from screen readers and never clickable.
const LEAF = "M0 0C9-11 27-12 40 0C27 12 9 11 0 0Z";

// A leaf pointing right from (0,0), placed with x, y, angle and size
function Leaf({ x, y, angle, size = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
      <path d={LEAF} fill="currentColor" />
      <path d="M2 0H34" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.1" fill="none" style={{ mixBlendMode: "multiply" }} />
    </g>
  );
}

// A branch with leaves on both sides; colour comes from the text colour (e.g. text-brand/15)
export function LeafSprig({ className = "" }) {
  return (
    <svg viewBox="0 0 130 170" className={`pointer-events-none select-none ${className}`} aria-hidden="true">
      <path d="M58 168C55 128 60 84 74 14" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <Leaf x={57} y={140} angle={-152} />
      <Leaf x={58} y={118} angle={-28} />
      <Leaf x={60} y={94} angle={-158} size={0.95} />
      <Leaf x={63} y={72} angle={-24} size={0.9} />
      <Leaf x={66} y={50} angle={-150} size={0.8} />
      <Leaf x={70} y={32} angle={-32} size={0.72} />
      <Leaf x={74} y={14} angle={-78} size={0.6} />
    </svg>
  );
}

// Small single leaf, used beside the GhurboDesh name
export function LeafMark({ className = "" }) {
  return (
    <svg viewBox="0 0 24 24" className={`inline-block shrink-0 ${className}`} aria-hidden="true">
      <path d="M4 20C4 10 10 4 21 3C21 14 14 20 4 20Z" fill="currentColor" />
      <path d="M4.5 19.5C9 14 13 10.5 17.5 7" stroke="#fffcf6" strokeOpacity="0.7" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

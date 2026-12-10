// Icons exported from the Figma file (web/public/figma). Drawn as a mask so they take the text colour,
// which lets the active menu item turn green like in the design.
export default function FigmaIcon({ name, size = 20, className = "" }) {
  const url = `url(/figma/${name}.svg)`;
  return (
    <span aria-hidden="true" className={`inline-block shrink-0 bg-current ${className}`}
      style={{ width: size, height: size, maskImage: url, WebkitMaskImage: url, maskSize: "contain", WebkitMaskSize: "contain", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" }} />
  );
}

/** Film-grain overlay. Pure CSS/SVG, so it costs nothing on the GPU budget for 3D. */
export default function Grain() {
  const noise =
    "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='1'/></svg>";
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[90] opacity-[0.07] mix-blend-overlay"
      style={{ backgroundImage: `url("${noise}")` }}
    />
  );
}

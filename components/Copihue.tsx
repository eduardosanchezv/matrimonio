import { useId } from "react";

const CAMPANA = "M20 6C13 9 9 20 8 33c0 7 2 12 6 16l6-7 6 7c4-4 6-9 6-16C31 20 27 9 20 6Z";

/** Flor de copihue que se va llenando según el avance (0 a 1). */
export function Copihue({ avance = 1, size = 40 }: { avance?: number; size?: number }) {
  const id = useId();
  const y = 50 - 45 * Math.max(0, Math.min(1, avance));
  return (
    <svg viewBox="0 0 40 52" width={size} height={size * 1.3} aria-hidden="true" className="copihue">
      <clipPath id={id}>
        <rect x="0" y={y} width="40" height={52 - y} />
      </clipPath>
      <path d="M20 0v7" className="tallo" />
      <path d={CAMPANA} className="petalo-vacio" />
      <g clipPath={`url(#${id})`}>
        <path d={CAMPANA} className="petalo" />
        <path d="M20 10c-3 9-4 20-3 34M20 10c3 9 4 20 3 34" className="nervio" />
      </g>
    </svg>
  );
}

export function Guirnalda() {
  const flores = [40, 118, 196, 282, 360];
  return (
    <svg viewBox="0 0 400 96" className="guirnalda" aria-hidden="true">
      <path d="M-5 10C60 44 130 2 200 24S340 42 405 8" className="tallo" />
      {flores.map((x, i) => {
        const alto = [27, 18, 23, 32, 22][i]!;
        return (
          <g key={x}>
            <path d={`M${x + 12} ${alto - 2}c14-12 28-10 34-4-8 10-22 12-34 4Z`} className="hoja-verde" />
            <g transform={`translate(${x - 16} ${alto - 3}) scale(.8 1)`}>
              <path d={CAMPANA} className="petalo" />
              <path d="M20 10c-3 9-4 20-3 34M20 10c3 9 4 20 3 34" className="nervio" />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

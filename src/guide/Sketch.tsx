import { planOf } from "@/stage/plan";
import type { StageSet } from "@/stage/set";

/** The set from above, to look at. The words beside it say the same. */
export function Sketch({ set }: { set: StageSet }) {
  const { lamps, products } = planOf(set);
  return (
    <svg className="sketch" viewBox="-1.2 -1.12 2.4 2.36" aria-hidden="true">
      <path className="sketch-paper" d="M-.74-1.02H.74V.66H-.74Z" />
      {lamps.map(({ lamp, beam }) => (
        <polygon key={lamp.id} points={beam} fill={lamp.colour} fillOpacity={0.5} />
      ))}
      {products.map(({ product, x, y, turn, width, depth, round }) => (
        <g key={product.id} className="sketch-product" transform={`translate(${x.toFixed(4)} ${y.toFixed(4)}) rotate(${turn.toFixed(2)})`}>
          {round ? <circle r={width / 2} /> : <rect x={-width / 2} y={-depth / 2} width={width} height={depth} />}
        </g>
      ))}
      {lamps.map(({ lamp, x, y, turn, half }) => (
        <path key={lamp.id} className="sketch-ink" transform={`translate(${x.toFixed(4)} ${y.toFixed(4)}) rotate(${turn.toFixed(2)})`} d={`M${-half} 0H${half}L${half * 0.45} .1H${-half * 0.45}Z`} />
      ))}
      <path className="sketch-ink" d="M-.12 .98H.12V1.16H-.12ZM-.05 .98L-.08 .88H.08L.05 .98Z" />
    </svg>
  );
}

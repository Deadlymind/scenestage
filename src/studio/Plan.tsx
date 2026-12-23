"use client";
// The set from above, on black paper. Lamps and products are moved here, and
// a click on anything opens its settings.
import { Camera } from "lucide-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { arrow, drag } from "@/parts/drag";
import { lampNames } from "@/stage/names";
import { distanceOf, onTurntable, planOf, sideInWords } from "@/stage/plan";
import { around, clamp, type Lamp, type Product, ranges, type StageSet } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { nameOf } from "./names";
import "./plan.css";
import type { Tab } from "./state";

/** Size of the drawing in radii of the plan. */
const [wide, tall] = [2.88, 2.32];
const [left, top] = [-1.44, -1.12];
/** The small view from the side: where its middle is, and its radius. */
const side = { x: 0.93, y: 1.08, r: 0.4 };

type Props = {
  set: StageSet;
  tab: Tab;
  lamp: string | null;
  product: string | null;
  onTab: (tab: Tab) => void;
  onLamp: (id: string) => void;
  onProduct: (id: string) => void;
  changeLamp: (id: string, next: Partial<Lamp>, label: string) => void;
  changeProduct: (id: string, next: Partial<Product>, label: string) => void;
  /** True while a lamp is being moved. */
  onHold: (held: boolean) => void;
};

export function Plan({ set, tab, lamp: chosen, product: picked, onTab, onLamp, onProduct, changeLamp, changeProduct, onHold }: Props) {
  useLocale();
  const drawing = useRef<SVGSVGElement>(null);
  // While a product is moved, the plan keeps its scale. Otherwise it would slip away under the pointer.
  const [frozen, setFrozen] = useState<number | null>(null);
  const plan = planOf(set, frozen ?? undefined);
  /** Pixels per unit of the drawing, which keeps its shape inside its box. */
  const each = () => {
    const box = drawing.current?.getBoundingClientRect();
    return box ? Math.min(box.width / wide, box.height / tall) : 125;
  };
  // A finger on a lamp moves the lamp. Anywhere else it scrolls the page.
  useEffect(() => {
    const element = drawing.current;
    if (!element) return;
    const hold = (event: TouchEvent) => {
      if (event.target instanceof Element && event.target.closest(".plan-lamp, .plan-product, .plan-side")) event.preventDefault();
    };
    element.addEventListener("touchstart", hold, { passive: false });
    return () => element.removeEventListener("touchstart", hold);
  }, []);
  const shown = tab === "light" ? chosen : null;
  const lit = set.lamps.find((one) => one.id === chosen);

  const holdLamp = (event: PointerEvent<SVGGElement>, { id }: Lamp, x: number, y: number) => {
    const size = each();
    onLamp(id);
    drag(event, {
      onStart: () => onHold(true),
      onMove: (dx, dy) => {
        const [px, py] = [x + dx / size, y + dy / size];
        changeLamp(id, { angle: around((Math.atan2(px, py) * 180) / Math.PI), distance: distanceOf(Math.hypot(px, py)) }, `lamp-place-${id}`);
      },
      onEnd: () => onHold(false),
    });
  };
  const holdProduct = (event: PointerEvent<SVGGElement>, { id, x, z }: Product) => {
    const size = each();
    onProduct(id);
    drag(event, {
      onStart: () => setFrozen(plan.scale),
      onMove: (dx, dy) => {
        const by = onTurntable(dx / size, dy / size, plan.scale, set.camera.turn);
        changeProduct(id, { x: clamp(x + by.x, ...ranges.product.x), z: clamp(z + by.z, ...ranges.product.z) }, `product-place-${id}`);
      },
      onEnd: () => setFrozen(null),
    });
  };
  const lift = (lamp: Lamp, height: number) => changeLamp(lamp.id, { height: clamp(Math.round(height), ...ranges.lamp.height) }, `lamp-height-${lamp.id}`);

  const paper = set.backdrop.kind === "paper" ? set.backdrop.paper : set.backdrop.kind === "fade" ? set.backdrop.bottom : "#9AA5A9";
  const corner = (angle: number, reach: number) => `${(side.x + Math.cos((angle * Math.PI) / 180) * reach).toFixed(3)} ${(side.y - Math.sin((angle * Math.PI) / 180) * reach).toFixed(3)}`;
  return (
    <div className="plan" dir="ltr">
      {/* biome-ignore lint/a11y/useSemanticElements: a drawing cannot be a fieldset */}
      <svg ref={drawing} viewBox={`${left} ${top} ${wide} ${tall}`} role="group" aria-label={t("Plan of the set, seen from above")}>
        {/* biome-ignore lint/a11y/useSemanticElements: a button element cannot stand in a drawing */}
        <g
          role="button"
          tabIndex={0}
          className="plan-paper"
          aria-label={t("Paper")}
          aria-pressed={tab === "paper"}
          onClick={() => onTab("paper")}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            onTab("paper");
          }}
        >
          <rect x={-0.74} y={-1.02} width={1.48} height={1.68} fill={paper} data-empty={set.backdrop.kind === "none" || undefined} />
          <path d="M-.74-1.02H.74" />
        </g>
        <g className="plan-beams">
          {plan.lamps.map(({ lamp, beam }) => (lamp.on && lamp.power > 0 ? <polygon key={lamp.id} points={beam} fill={lamp.colour} fillOpacity={0.16 + 0.46 * Math.min(1, lamp.power / 160)} /> : null))}
        </g>
        {plan.products.map(({ product, x, y, turn, width, depth, round, handle }) => (
          // biome-ignore lint/a11y/useSemanticElements: a button element cannot stand in a drawing
          <g
            key={product.id}
            role="button"
            tabIndex={0}
            className="plan-product"
            aria-pressed={tab === "products" && picked === product.id}
            aria-label={t("{name} on the table. Drag it or use the arrow keys to move it.", { name: nameOf(product) })}
            transform={`translate(${x.toFixed(4)} ${y.toFixed(4)}) rotate(${turn.toFixed(2)})`}
            onPointerDown={(event) => holdProduct(event, product)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onProduct(product.id);
              }
              const step = arrow(event, 2, 20);
              if (!step) return;
              event.preventDefault();
              const by = onTurntable(step.x, -step.y, 1, set.camera.turn);
              onProduct(product.id);
              changeProduct(product.id, { x: clamp(product.x + by.x, ...ranges.product.x), z: clamp(product.z + by.z, ...ranges.product.z) }, `product-place-${product.id}`);
            }}
          >
            {handle ? <rect y={-handle.thick / 2} width={width / 2 + handle.long} height={handle.thick} fill={product.tint ?? product.body} /> : null}
            {round ? <circle r={width / 2} fill={product.tint ?? product.body} /> : <rect x={-width / 2} y={-depth / 2} width={width} height={depth} fill={product.tint ?? product.body} />}
          </g>
        ))}
        {plan.lamps.map(({ lamp, x, y, turn, half }, index) => (
          <g
            key={lamp.id}
            role="slider"
            tabIndex={0}
            className="plan-lamp"
            data-on={lamp.on || undefined}
            data-chosen={shown === lamp.id || undefined}
            aria-label={`${t(lampNames[lamp.shape])} ${index + 1}`}
            aria-valuemin={-180}
            aria-valuemax={180}
            aria-valuenow={Math.round(lamp.angle)}
            aria-valuetext={`${sideInWords(lamp.angle)}, ${t("{distance} cm away", { distance: Math.round(lamp.distance / 10) })}`}
            transform={`translate(${x.toFixed(4)} ${y.toFixed(4)})`}
            onPointerDown={(event) => holdLamp(event, lamp, x, y)}
            onFocus={() => (tab === "light" ? onLamp(lamp.id) : undefined)}
            onKeyDown={(event) => {
              const step = arrow(event, 3, 15);
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onLamp(lamp.id);
              }
              if (!step) return;
              event.preventDefault();
              onLamp(lamp.id);
              changeLamp(lamp.id, step.x ? { angle: around(lamp.angle + step.x) } : { distance: clamp(lamp.distance * 1.01 ** step.y, ...ranges.lamp.distance) }, `lamp-place-${lamp.id}`);
            }}
          >
            <circle className="plan-hold" r={0.17} />
            <g transform={`rotate(${turn.toFixed(2)})`}>
              <path d={`M${-half} 0H${half}L${half * 0.45} .08H${-half * 0.45}Z`} />
              <rect x={-half} y={-0.026} width={half * 2} height={0.03} fill={lamp.colour} />
            </g>
            <text x={x < 0 ? -0.23 : 0.23} y={0.04}>
              {index + 1}
            </text>
          </g>
        ))}
        {lit ? (
          <g
            role="slider"
            tabIndex={0}
            className="plan-side"
            aria-label={t("Height of the lamp")}
            aria-valuemin={ranges.lamp.height[0]}
            aria-valuemax={ranges.lamp.height[1]}
            aria-valuenow={Math.round(lit.height)}
            aria-valuetext={`${Math.round(lit.height)}°`}
            onPointerDown={(event) => {
              const size = each();
              const angle = (lit.height * Math.PI) / 180;
              const [x, y] = [Math.cos(angle) * side.r, Math.sin(angle) * side.r];
              onLamp(lit.id);
              drag(event, {
                onStart: () => onHold(true),
                onMove: (dx, dy) => lift(lit, (Math.atan2(y - dy / size, Math.max(0.001, x + dx / size)) * 180) / Math.PI),
                onEnd: () => onHold(false),
              });
            }}
            onKeyDown={(event) => {
              const step = arrow(event, 1, 10);
              if (!step) return;
              event.preventDefault();
              lift(lit, lit.height + step.x + step.y);
            }}
          >
            <path className="plan-hold" d={`M${side.x - 0.04} ${side.y + 0.04}V${side.y - side.r - 0.08}A${side.r + 0.08} ${side.r + 0.08} 0 0 1 ${side.x + side.r + 0.08} ${side.y + 0.04}Z`} />
            <path d={`M${corner(0, side.r)}A${side.r} ${side.r} 0 0 0 ${corner(90, side.r)}M${side.x - 0.03} ${side.y}H${side.x + side.r + 0.06}`} />
            <path className="plan-ray" d={`M${side.x} ${side.y}L${corner(lit.height, side.r)}`} stroke={lit.colour} />
            <rect x={side.x - 0.018} y={side.y - 0.09} width={0.036} height={0.09} />
            <circle cx={side.x + Math.cos((lit.height * Math.PI) / 180) * side.r} cy={side.y - Math.sin((lit.height * Math.PI) / 180) * side.r} r={0.045} fill={lit.colour} />
            <text x={side.x + 0.17} y={side.y - 0.05}>
              {Math.round(lit.height)}°
            </text>
          </g>
        ) : null}
      </svg>
      <button type="button" className="plan-camera" aria-label={t("Camera")} aria-pressed={tab === "camera"} onClick={() => onTab("camera")}>
        <Camera size={22} aria-hidden="true" />
      </button>
    </div>
  );
}

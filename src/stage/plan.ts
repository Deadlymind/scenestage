// The set from above: where the lamps, the products and the camera stand.
// Lamps stand between 35 cm and 3.5 m away, products are a few centimetres
// wide, so distances are drawn on a logarithmic scale and the products large.
import { plural, rtl, t } from "@/i18n";
import { unit } from "./framing";
import { boundsOf, grip, handle, sizeOf, standing } from "./measure";
import { lampNames } from "./names";
import { clamp, full, type Lamp, type Product, ranges, type StageSet } from "./set";

const [near, far] = ranges.lamp.distance;
const inner = 0.44;

/** How far from the middle a lamp is drawn: a share of the plan's radius. */
export const reachOf = (distance: number): number => inner + ((1 - inner) * Math.log(clamp(distance, near, far) / near)) / Math.log(far / near);
export const distanceOf = (reach: number): number => clamp(near * (far / near) ** ((reach - inner) / (1 - inner)), near, far);

export type PlanLamp = {
  lamp: Lamp;
  x: number;
  y: number;
  /** The way the lamp shines, for an SVG rotation: 0 is up. */
  turn: number;
  /** Half the width of its front, seen from above. */
  half: number;
  /** The light it throws, as a polygon. */
  beam: string;
};
export type PlanProduct = {
  product: Product;
  x: number;
  y: number;
  turn: number;
  width: number;
  depth: number;
  round: boolean;
  /** How far the handle of a mug reaches out, and how thick it is. It shows which way the mug is turned. */
  handle: { long: number; thick: number } | null;
};
export type Plan = { lamps: PlanLamp[]; products: PlanProduct[]; /** Plan units per millimetre around the products. */ scale: number };

const rounded = (value: number) => Math.round(value * 100) / 100;

/** Millimetres on the turntable for a movement on the plan, when the table has been turned. */
export function onTurntable(right: number, down: number, scale: number, turn: number): { x: number; z: number } {
  const angle = (turn * Math.PI) / 180;
  return { x: (right * Math.cos(angle) - down * Math.sin(angle)) / scale, z: (right * Math.sin(angle) + down * Math.cos(angle)) / scale };
}

/** Everything on the plan, in units of its radius: the middle is 0, 0 and the camera is at the bottom. A given scale keeps the plan still while a product is moved. */
export function planOf(set: StageSet, scale = 0.27 / Math.max(boundsOf(set).radius * unit, 90)): Plan {
  return {
    scale,
    lamps: set.lamps.map((lamp) => {
      const angle = (lamp.angle * Math.PI) / 180;
      const reach = reachOf(lamp.distance);
      const x = Math.sin(angle) * reach;
      const y = Math.cos(angle) * reach;
      const across = lamp.shape === "strip" ? lamp.size * 0.2 : lamp.size;
      const half = clamp(across / 6500, 0.028, 0.2);
      // The beam ends behind the middle; its edges follow the opening of the lamp.
      const long = reach + 0.34;
      const open = half + Math.tan((clamp(lamp.beam, 10, 86) / 2) * (Math.PI / 180)) * long * 0.62;
      const [dx, dy] = [-Math.sin(angle), -Math.cos(angle)];
      const corner = (side: number, along: number) => `${rounded(x + dx * along - dy * side)},${rounded(y + dy * along + dx * side)}`;
      return { lamp, x, y, turn: -lamp.angle, half, beam: [corner(-half, 0), corner(half, 0), corner(open, long), corner(-open, long)].join(" ") };
    }),
    products: set.products.map((product) => {
      const { x, z } = standing(product, set.camera.turn);
      const size = sizeOf(product);
      const round = product.kind === "bottle" || product.kind === "can" || product.kind === "vase" || product.kind === "mug";
      const mug = product.kind === "mug";
      return {
        product,
        x: x * unit * scale,
        y: z * unit * scale,
        turn: -(product.turn + set.camera.turn),
        width: (mug ? product.dims.width : size.width) * scale,
        depth: size.depth * scale,
        round,
        handle: mug ? { long: (handle(product.dims.height) + grip) * scale, thick: grip * 2 * scale } : null,
      };
    }),
  };
}

const escaped = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
/** Where a lamp stands, seen from the camera. */
export const sideInWords = (angle: number): string => {
  const at = Math.round(full(angle));
  if (at === 0 || at === 360) return t("In front, beside the camera");
  if (at === 180) return t("Straight behind the products");
  return at < 180 ? t("{angle}° to the right of the camera", { angle: at }) : t("{angle}° to the left of the camera", { angle: 360 - at });
};

/** One lamp in words, for the plan that is saved. */
export function lampInWords(lamp: Lamp): string[] {
  return [
    `${t(lampNames[lamp.shape])}, ${t("{size} cm", { size: Math.round(lamp.size / 10) })}`,
    sideInWords(lamp.angle),
    t("{distance} cm away, {height}° above the table", { distance: Math.round(lamp.distance / 10), height: Math.round(lamp.height) }),
    lamp.on ? t("{power} % power, colour {colour}", { power: Math.round(lamp.power), colour: lamp.colour.toUpperCase() }) : t("Switched off"),
  ];
}

/** The plan as a drawing to keep or to print, with every lamp described. */
export function lightingPlan(set: StageSet): string {
  const { lamps, products } = planOf(set);
  const r = 380;
  const [cx, cy] = [450, 470];
  const place = (x: number, y: number) => `translate(${rounded(cx + x * r)} ${rounded(cy + y * r)})`;
  const drawn = ({ x, y, turn, width, depth, round, handle }: PlanProduct) => {
    const [wide, deep] = [rounded(width * r), rounded(depth * r)];
    const bar = handle ? `<rect x="0" y="${rounded((-handle.thick * r) / 2)}" width="${rounded((width / 2 + handle.long) * r)}" height="${rounded(handle.thick * r)}"/>` : "";
    return `<g transform="${place(x, y)} rotate(${rounded(turn)})" fill="#FFFFFF" stroke="#12242B" stroke-width="2.5">${bar}${round ? `<circle r="${rounded(wide / 2)}"/>` : `<rect x="${rounded(-wide / 2)}" y="${rounded(-deep / 2)}" width="${wide}" height="${deep}"/>`}</g>`;
  };
  const right = rtl();
  const row = 150;
  const list = Math.ceil(set.lamps.length / 2);
  const height = 988 + list * row;
  const words = lamps.map(({ lamp }, at) => {
    const x = right ? (at % 2 ? 420 : 840) : at % 2 ? 480 : 60;
    const y = 960 + Math.floor(at / 2) * row;
    const dot = right ? x - 14 : x + 14;
    const text = right ? x - 44 : x + 44;
    return `<circle cx="${dot}" cy="${y - 6}" r="14" fill="${lamp.colour}" stroke="#12242B" stroke-width="2"/><text x="${dot}" y="${y}" text-anchor="middle" font-size="16" font-weight="700" stroke="#FFFFFF" stroke-width="4" paint-order="stroke">${at + 1}</text>${lampInWords(lamp)
      .map((line, step) => `<text x="${text}" y="${y + step * 28}" font-size="${step ? 19 : 22}" font-weight="${step ? 400 : 700}">${escaped(line)}</text>`)
      .join("")}`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 ${height}" width="900" height="${height}" font-family="system-ui, sans-serif" fill="#12242B"${right ? ' direction="rtl"' : ""}>
<title>${escaped(t("Lighting plan"))}</title><rect width="900" height="${height}" fill="#FFFFFF"/>
<path d="M ${cx - r * 0.72} ${cy - r * 0.98} H ${cx + r * 0.72} V ${cy + r * 0.62} H ${cx - r * 0.72} Z" fill="${set.backdrop.kind === "paper" ? set.backdrop.paper : "#EEF1F2"}" fill-opacity="0.45" stroke="#12242B" stroke-width="2"/>
${lamps.map(({ lamp, beam }) => (lamp.on ? `<polygon points="${beam}" transform="translate(${cx} ${cy}) scale(${r})" fill="${lamp.colour}" fill-opacity="0.35"/>` : "")).join("")}
${products.map(drawn).join("")}
${lamps.map(({ lamp, x, y, turn, half }, at) => `<g transform="${place(x, y)} rotate(${rounded(turn)})"><path d="M ${rounded(-half * r)} 0 H ${rounded(half * r)} L ${rounded(half * r * 0.4)} 30 H ${rounded(-half * r * 0.4)} Z" fill="#12242B"/><rect x="${rounded(-half * r)}" y="-8" width="${rounded(half * r * 2)}" height="8" fill="${lamp.colour}" stroke="#12242B" stroke-width="2"/></g><text transform="translate(${rounded(cx + x * 1.13 * r)} ${rounded(cy + y * 1.13 * r + 8)})" text-anchor="middle" font-size="24" font-weight="700">${at + 1}</text>`).join("")}
<g transform="translate(${cx} ${cy + r * 1.02})"><path d="M -30 0 H 30 V 34 H -30 Z M -12 0 L -18 -18 H 18 L 12 0 Z"/><text y="62" text-anchor="middle" font-size="20">${escaped(t("Camera"))}, ${escaped(t("{lens} mm lens", { lens: Math.round(set.camera.lens) }))}</text></g>
${words.join("\n")}
<g font-size="17" fill="#4A6068"><text x="${right ? 840 : 60}" y="${height - 44}">${escaped(t("The drawing is not to scale. The numbers are exact."))}</text><text x="${right ? 840 : 60}" y="${height - 18}">${escaped(plural(set.products.length, "{count} product on the set", "{count} products on the set"))}</text></g></svg>`;
}

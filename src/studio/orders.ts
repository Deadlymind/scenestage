// The sizes of the shot list, as they were left the last time.
import { t } from "@/i18n";
import { longRange, type Order, pictureKinds } from "@/stage/orders";
import { clamp, type Format, formats } from "@/stage/set";

export const ordersKey = "scenestage-orders";
export type ListOrder = Order & { on: boolean };

const usual = (): ListOrder[] => [
  { id: "shop", on: true, name: t("Shop"), format: "1:1", long: 2000, kind: "jpeg", clear: false },
  { id: "story", on: true, name: t("Story"), format: "9:16", long: 1920, kind: "jpeg", clear: false },
  { id: "banner", on: true, name: t("Banner"), format: "16:9", long: 2400, kind: "webp", clear: false },
  { id: "cutout", on: false, name: t("Cut-out"), format: "1:1", long: 2000, kind: "png", clear: true },
];

/** Repairs what was stored, and leaves out what makes no sense. */
export function checkOrders(value: unknown): ListOrder[] | null {
  if (!Array.isArray(value)) return null;
  const found = value.slice(0, 8).flatMap((entry: unknown, index): ListOrder[] => {
    if (typeof entry !== "object" || entry === null) return [];
    const { id, on, name, format, long, kind, clear } = entry as Record<string, unknown>;
    if (!Object.hasOwn(formats, String(format)) || !pictureKinds.includes(kind as Order["kind"]) || !Number.isFinite(long)) return [];
    return [{ id: typeof id === "string" ? id : `order-${index}`, on: on === true, name: String(name ?? "").slice(0, 40), format: format as Format, long: clamp(Math.round(Number(long)), ...longRange), kind: kind as Order["kind"], clear: clear === true && kind !== "jpeg" }];
  });
  return found.length ? found : null;
}

export function readOrders(): ListOrder[] {
  try {
    return checkOrders(JSON.parse(localStorage.getItem(ordersKey) ?? "null")) ?? usual();
  } catch {
    return usual();
  }
}
export function writeOrders(orders: readonly ListOrder[]): void {
  try {
    localStorage.setItem(ordersKey, JSON.stringify(orders));
  } catch {
    // Then the list is as usual the next time.
  }
}
export function forgetOrders(): void {
  try {
    localStorage.removeItem(ordersKey);
  } catch {
    // Nothing was kept.
  }
}

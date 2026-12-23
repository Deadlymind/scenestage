// The sizes of the shot list, as they were left the last time.
import { t } from "@/i18n";
import { longRange, type Order, pictureKinds } from "@/stage/orders";
import { clamp, type Format, formats } from "@/stage/set";

const ordersKey = "scenestage-orders";
export type ListOrder = Order & { on: boolean };

/** The names a list begins with. As long as nobody changes one, it is not stored and follows the language. */
const given: Readonly<Record<string, string>> = { shop: "Shop", story: "Story", banner: "Banner", cutout: "Cut-out" };
const nameOf = (id: string): string | null => (Object.hasOwn(given, id) ? t(given[id]) : null);

const usual = (): ListOrder[] =>
  (
    [
      { id: "shop", on: true, format: "1:1", long: 2000, kind: "jpeg", clear: false },
      { id: "story", on: true, format: "9:16", long: 1920, kind: "jpeg", clear: false },
      { id: "banner", on: true, format: "16:9", long: 2400, kind: "webp", clear: false },
      { id: "cutout", on: false, format: "1:1", long: 2000, kind: "png", clear: true },
    ] as const
  ).map((order) => ({ ...order, name: nameOf(order.id) ?? "" }));

/** Repairs what was stored, and leaves out what makes no sense. */
export function checkOrders(value: unknown): ListOrder[] | null {
  if (!Array.isArray(value)) return null;
  const found = value.slice(0, 8).flatMap((entry: unknown, index): ListOrder[] => {
    if (typeof entry !== "object" || entry === null) return [];
    const { on, format, long, kind, clear, ...rest } = entry as Record<string, unknown>;
    if (!Object.hasOwn(formats, String(format)) || !pictureKinds.includes(kind as Order["kind"]) || !Number.isFinite(long)) return [];
    const id = typeof rest.id === "string" ? rest.id : `order-${index}`;
    const typed = typeof rest.name === "string" ? rest.name.slice(0, 40) : undefined;
    // Until 23 December 2026 these names were stored in the language of the first visit. The English ones can still be told apart.
    const name = typed === undefined || typed === given[id] ? (nameOf(id) ?? "") : typed;
    return [{ id, on: on === true, name, format: format as Format, long: clamp(Math.round(Number(long)), ...longRange), kind: kind as Order["kind"], clear: clear === true && kind !== "jpeg" }];
  });
  return found.length ? found : null;
}
/** The list as it is stored, without the names that nobody has changed. */
export const toStore = (orders: readonly ListOrder[]): (Omit<ListOrder, "name"> & { name?: string })[] => orders.map(({ name, ...order }) => (name === nameOf(order.id) ? order : { ...order, name }));

export function readOrders(): ListOrder[] {
  try {
    return checkOrders(JSON.parse(localStorage.getItem(ordersKey) ?? "null")) ?? usual();
  } catch {
    return usual();
  }
}
export function writeOrders(orders: readonly ListOrder[]): void {
  try {
    localStorage.setItem(ordersKey, JSON.stringify(toStore(orders)));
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

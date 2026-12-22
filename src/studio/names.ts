import { t } from "@/i18n";
import { kindNames } from "@/stage/names";
import type { Angle, Product } from "@/stage/set";

/** What a product is called: the name of its file, or what it is. */
export const nameOf = (product: Pick<Product, "name" | "kind">): string => product.name || t(kindNames[product.kind]);
/** What a kept angle is called. Its name may be empty, because it can be typed anew. */
export const angleNameOf = ({ name }: Pick<Angle, "name">, at: number): string => name.trim() || t("Angle {number}", { number: at + 1 });

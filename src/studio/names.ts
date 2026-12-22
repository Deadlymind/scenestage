import { t } from "@/i18n";
import { kindNames } from "@/stage/names";
import type { Product } from "@/stage/set";

/** What a product is called: the name of its file, or what it is. */
export const nameOf = (product: Pick<Product, "name" | "kind">): string => product.name || t(kindNames[product.kind]);

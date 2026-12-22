import { t } from "@/i18n";
import type { StageSet } from "@/stage/set";
import { nameOf } from "./names";

/** A name for files that show this set. */
export function titleOf({ products }: Pick<StageSet, "products">): string {
  const [first, ...others] = products;
  if (!first) return t("Empty set");
  if (others.length) return t("Product shot");
  return first.name || (first.label.art === "words" && first.label.title.trim()) || nameOf(first);
}

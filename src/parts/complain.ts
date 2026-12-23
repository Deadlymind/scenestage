import { t } from "@/i18n";
import { toast } from "@/kit";

/** Says what went wrong. Errors of the stage explain themselves, others get a sentence that helps in general. With a name, it says which one of several files it was. */
export function complain(title: string, error: unknown, otherwise = "Reload the page and try again.", name?: string): void {
  const known = error instanceof Error && error.name === "StageError";
  if (!known) console.warn(error);
  toast.error(name ? t("{name} could not be opened.", { name }) : t(title), { description: t(known ? error.message : otherwise) });
}

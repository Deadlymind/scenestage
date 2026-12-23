import { t } from "@/i18n";
import { toast } from "@/kit";
import { files } from "@/stage/files";
import { type Product, product } from "@/stage/set";
import type { Picture } from "@/studio/arrivals";
import { complain } from "./complain";

export const isModel = ({ name }: { name: string }): boolean => /\.glb$/i.test(name);
const withoutEnding = (name: string) => name.replace(/\.glb$/i, "");

/** Opens files one after the other until every place is taken, and says which ones could not be read. */
async function openEach<T>(list: readonly File[], places: number, open: (file: File) => Promise<T | null>, failed: (error: unknown, name?: string) => void): Promise<{ opened: T[]; left: string[] }> {
  const opened: T[] = [];
  const left: string[] = [];
  for (const file of list) {
    if (opened.length >= places) {
      left.push(file.name);
      continue;
    }
    try {
      const one = await open(file);
      if (one) opened.push(one);
    } catch (error) {
      failed(error, list.length > 1 ? file.name : undefined);
    }
  }
  return { opened, left };
}

/** Models from GLB files, ready to be put on the table. */
export const openModels = (list: readonly File[], places: number) =>
  openEach<Product>(
    list,
    places,
    async (file) => {
      const id = await files.add(file);
      const model = files.model(id);
      return model && product("model", { file: id, name: withoutEnding(file.name), shape: model.shape });
    },
    (error, name) => complain("This model could not be opened.", error, "Could not read this model. Check that it is an uncompressed GLB with embedded textures.", name),
  );
export const openPictures = (list: readonly File[], places: number) =>
  openEach<Picture>(
    list,
    places,
    async (file) => {
      const id = await files.add(file);
      const picture = files.picture(id);
      return picture && { id, name: file.name, width: picture.width, height: picture.height, ground: files.ground(id) };
    },
    (error, name) => complain("This picture could not be opened.", error, "Save it as PNG or JPEG and try again.", name),
  );

/** Names what found no place. */
export function tellLeft(names: readonly string[]): void {
  if (names.length) toast(t("There was no place for every file."), { id: "left", description: t("Left out: {names}", { names: `${names.slice(0, 3).join(", ")}${names.length > 3 ? " …" : ""}` }) });
}

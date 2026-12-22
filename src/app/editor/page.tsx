import { Studio } from "@/studio/Studio";
import { about } from "../about";

export const metadata = about("/editor/", "Studio", "Build a product or open a 3D model, light it, frame it and take the picture.");
export default function Page() {
  return <Studio />;
}

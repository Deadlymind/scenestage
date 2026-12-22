import { appManifest } from "@/kit/manifest";
import { promise } from "./about";

export const dynamic = "force-static";
const manifest = () => appManifest("scenestage", { description: promise, themeColor: "#0E2A33", backgroundColor: "#BFD9DB" });
export default manifest;

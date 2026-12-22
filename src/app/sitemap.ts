import type { MetadataRoute } from "next";
import { address } from "./about";

export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/editor/", "/guide/", "/faq/", "/privacy/"].map((path) => ({ url: address + path }));
}

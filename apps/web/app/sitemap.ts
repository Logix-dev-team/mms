import type { MetadataRoute } from "next";
import { features, siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    "",
    "/features",
    ...features.map((f) => `/features/${f.slug}`),
    "/how-it-works",
    "/pricing",
    "/questions",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
  ];
  return pages.map((page) => ({ url: siteUrl + page }));
}

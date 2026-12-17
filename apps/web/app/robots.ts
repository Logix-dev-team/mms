import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

// The portal isn't disallowed: its pages say noindex, which a search engine has to be able to read.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/api/" }, sitemap: `${siteUrl}/sitemap.xml` };
}

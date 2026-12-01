import { GITHUB_REPOSITORY_URL, SITE_NAME } from "./site";

export const SITE_TAGLINE = "The open-source control plane for coding agents";

export type JsonLd = Record<string, unknown>;

export const siteUrl = (pathname: string, site: URL | undefined): string =>
  site ? new URL(pathname, site).href : pathname;

export const websiteJsonLd = (site: URL | undefined): JsonLd => ({
  "@type": "WebSite",
  "@id": siteUrl("/#website", site),
  name: SITE_NAME,
  url: siteUrl("/", site),
});

export const softwareJsonLd = (description: string, site: URL | undefined): JsonLd => ({
  "@type": "SoftwareApplication",
  "@id": siteUrl("/#software", site),
  name: SITE_NAME,
  description,
  url: siteUrl("/", site),
  applicationCategory: "DeveloperApplication",
  operatingSystem: "macOS, Windows, Linux, iOS, Android",
  license: "https://opensource.org/license/mit",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  sameAs: [GITHUB_REPOSITORY_URL],
});

export const breadcrumbJsonLd = (
  items: ReadonlyArray<{ name: string; path: string }>,
  site: URL | undefined,
): JsonLd => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: siteUrl(item.path, site),
  })),
});

export const jsonLdGraph = (nodes: ReadonlyArray<JsonLd>): string =>
  // `<` is escaped so page text inside the graph can never close the script tag.
  JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");

// Indexable static pages. The 404 (noindex) and the /95 easter egg stay out of the sitemap.
export const STATIC_PAGES = [
  { path: "/", priority: "1.0" },
  { path: "/download", priority: "0.9" },
  { path: "/legal", priority: "0.3" },
  { path: "/privacy-policy", priority: "0.3" },
  { path: "/security-policy", priority: "0.3" },
  { path: "/terms-of-service", priority: "0.3" },
] as const;

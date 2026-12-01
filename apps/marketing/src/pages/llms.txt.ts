import type { APIRoute } from "astro";

import { GITHUB_REPOSITORY_URL, SITE_NAME, UPSTREAM_REPOSITORY_URL } from "../lib/site";
import { siteUrl, SITE_TAGLINE } from "../lib/seo";

// https://llmstxt.org: a plain index that tells AI agents which domain and links are official.
export const GET: APIRoute = ({ site }) => {
  const body = `# ${SITE_NAME}

> ${SITE_TAGLINE}. Arclight Code is a free, MIT-licensed fork of T3 Code. It runs Claude Code, Codex, Cursor, OpenCode, Grok, Antigravity, and other coding agents from one desktop, web, and mobile app.

## Project links

- [Run Arclight Code from source](${siteUrl("/download", site)})
- [Arclight Code source](${GITHUB_REPOSITORY_URL})
- [Upstream T3 Code project](${UPSTREAM_REPOSITORY_URL})

## Upstream policies

- [Security policy](${siteUrl("/security-policy", site)})
- [Privacy policy](${siteUrl("/privacy-policy", site)})
- [Terms of service](${siteUrl("/terms-of-service", site)})
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};

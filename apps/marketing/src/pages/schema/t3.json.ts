import { T3_PROJECT_FILE_SCHEMA_URL } from "@t3tools/contracts";
import type { APIRoute } from "astro";

import { buildT3ProjectFileJsonSchema } from "@t3tools/shared/t3ProjectFile";

export const GET: APIRoute = () =>
  new Response(`${JSON.stringify(buildT3ProjectFileJsonSchema(T3_PROJECT_FILE_SCHEMA_URL), null, 2)}\n`, {
    headers: { "Content-Type": "application/json" },
  });

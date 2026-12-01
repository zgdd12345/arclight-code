import * as Exit from "effect/Exit";
import * as Schema from "effect/Schema";

import {
  ARCLIGHT_PROJECT_FILE_SCHEMA_URL,
  PROJECT_FILE_NAMES,
  T3ProjectFile,
  type ProjectFileName,
  type ProjectReadFileResult,
} from "@t3tools/contracts";

import { fromLenientJson } from "./schemaJson.ts";

export const T3ProjectFileFromJson = fromLenientJson(T3ProjectFile);

const decodeT3ProjectFile = Schema.decodeExit(T3ProjectFileFromJson);

export function parseT3ProjectFile(contents: string): T3ProjectFile | null {
  const decoded = decodeT3ProjectFile(contents);
  return Exit.isSuccess(decoded) ? decoded.value : null;
}

export type LoadedProjectConfig = {
  readonly name: ProjectFileName;
  readonly config: T3ProjectFile | null;
};

export function decodeProjectConfig(data: ProjectReadFileResult | null): LoadedProjectConfig | null {
  if (data === null || data.exists === false) return null;
  const name = PROJECT_FILE_NAMES.find((candidate) => candidate === data.relativePath);
  if (name === undefined) return null;
  return { name, config: data.truncated ? null : parseT3ProjectFile(data.contents) };
}

export function buildT3ProjectFileJsonSchema(
  schemaUrl = ARCLIGHT_PROJECT_FILE_SCHEMA_URL,
): Record<string, unknown> {
  const document = Schema.toJsonSchemaDocument(T3ProjectFile, { onExcessProperty: "error" });
  const jsonSchema: Record<string, unknown> = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: schemaUrl,
    ...document.schema,
  };
  if (document.definitions && Object.keys(document.definitions).length > 0) {
    jsonSchema.$defs = document.definitions;
  }
  return jsonSchema;
}

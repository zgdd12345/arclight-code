import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { PROJECT_FILE_NAMES, type T3ProjectFile } from "@t3tools/contracts";
import { T3ProjectFileFromJson } from "@t3tools/shared/t3ProjectFile";

const decodeT3ProjectFileJson = Schema.decodeEffect(T3ProjectFileFromJson);

export class ProjectConfigLoadError extends Schema.TaggedError<ProjectConfigLoadError>()(
  "ProjectConfigLoadError",
  {
    operation: Schema.Literals(["read", "decode"]),
    workspaceRoot: Schema.String,
    filePath: Schema.String,
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `Could not ${this.operation} project configuration ${this.filePath}.`;
  }
}

export class ProjectConfigLoader extends Context.Service<
  ProjectConfigLoader,
  {
    /** Never fails; missing/unreadable/invalid files return none, with warnings for invalid files. */
    readonly load: (workspaceRoot: string) => Effect.Effect<Option.Option<T3ProjectFile>>;
  }
>()("@zgdd12345/arclight-code/project/ProjectConfigLoader") {}

const logProjectConfigLoadError = (error: ProjectConfigLoadError) =>
  Effect.logWarning(error).pipe(
    Effect.annotateLogs({
      operation: error.operation,
      workspaceRoot: error.workspaceRoot,
      filePath: error.filePath,
      errorTag: error._tag,
    }),
  );

export const readProjectConfig = Effect.fn("ProjectConfigLoader.read")(function* (
  workspaceRoot: string,
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  for (const name of PROJECT_FILE_NAMES) {
    const filePath = path.join(workspaceRoot, name);
    const raw = yield* fileSystem.readFileString(filePath).pipe(
      Effect.asSome,
      Effect.catchTags({
        PlatformError: Effect.fnUntraced(function* (cause) {
          if (
            cause.reason._tag === "NotFound" &&
            !(yield* fileSystem.readLink(filePath).pipe(Effect.isSuccess))
          ) {
            return Option.none<string>();
          }
          return yield* new ProjectConfigLoadError({
            operation: "read",
            workspaceRoot,
            filePath,
            cause,
          });
        }),
      }),
    );
    if (Option.isNone(raw)) continue;
    const config = yield* decodeT3ProjectFileJson(raw.value).pipe(
      Effect.mapError(
        (cause) =>
          new ProjectConfigLoadError({ operation: "decode", workspaceRoot, filePath, cause }),
      ),
    );
    return { name, config };
  }
  return null;
});

export const readOptionalProjectConfig = Effect.fn("ProjectConfigLoader.readOptional")(function* (
  workspaceRoot: string,
) {
  return yield* readProjectConfig(workspaceRoot).pipe(
    Effect.catchTags({
      ProjectConfigLoadError: (error) => logProjectConfigLoadError(error).pipe(Effect.as(null)),
    }),
  );
});

/** @public */
export const make = Effect.gen(function* () {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const load: ProjectConfigLoader["Service"]["load"] = Effect.fn("ProjectConfigLoader.load")(
    (workspaceRoot) =>
      readOptionalProjectConfig(workspaceRoot).pipe(
        Effect.map((result) => Option.fromNullishOr(result?.config)),
        Effect.provideService(FileSystem.FileSystem, fileSystem),
        Effect.provideService(Path.Path, path),
      ),
  );
  return ProjectConfigLoader.of({ load });
});

export const layer = Layer.effect(ProjectConfigLoader, make);

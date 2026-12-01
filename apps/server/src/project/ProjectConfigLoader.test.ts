import * as NodeServices from "@effect/platform-node/NodeServices";
import { it, describe, expect } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import * as ProjectConfigLoader from "./ProjectConfigLoader.ts";

const layerTest = Layer.empty.pipe(
  Layer.provideMerge(ProjectConfigLoader.layer),
  Layer.provideMerge(NodeServices.layer),
);

const makeTempDir = Effect.gen(function* () {
  const fileSystem = yield* FileSystem.FileSystem;
  return yield* fileSystem.makeTempDirectoryScoped({
    prefix: "t3code-project-file-",
  });
});

const writeProjectFile = Effect.fn("writeProjectFile")(function* (cwd: string, contents: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fileSystem.writeFileString(path.join(cwd, "t3.json"), contents).pipe(Effect.orDie);
});

it.layer(layerTest)("ProjectConfigLoader", (it) => {
  it.effect("prefers arclight.json and reports an invalid preferred file", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const cwd = yield* makeTempDir;
      const preferred = path.join(cwd, "arclight.json");
      yield* writeProjectFile(cwd, '{"defaultThreadEnvMode":"local"}');
      expect((yield* ProjectConfigLoader.readProjectConfig(cwd))?.name).toBe("t3.json");
      yield* fs.writeFileString(preferred, '{"defaultThreadEnvMode":"worktree"}');
      expect(yield* ProjectConfigLoader.readProjectConfig(cwd)).toMatchObject({
        name: "arclight.json",
        config: { defaultThreadEnvMode: "worktree" },
      });
      yield* fs.writeFileString(preferred, "{");
      const error = yield* Effect.flip(ProjectConfigLoader.readProjectConfig(cwd));
      expect(error).toMatchObject({ operation: "decode", filePath: preferred });
    }),
  );
  describe("load", () => {
    it.effect("returns none for malformed JSON without failing", () =>
      Effect.gen(function* () {
        const loader = yield* ProjectConfigLoader.ProjectConfigLoader;
        const cwd = yield* makeTempDir;
        yield* writeProjectFile(cwd, "{ not json");

        const loaded = yield* loader.load(cwd);

        expect(Option.isNone(loaded)).toBe(true);
      }),
    );
  });
});

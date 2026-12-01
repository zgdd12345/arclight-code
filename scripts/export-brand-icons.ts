#!/usr/bin/env node

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import { Command, Flag } from "effect/cli";
import sharp from "sharp";
import {
  BRAND_ASSET_PATHS,
  DEVELOPMENT_PUBLIC_ICON_OVERRIDES,
  resolveWebIconOverrides,
  WEB_ICON_SOURCE_PATHS_BY_BRAND,
} from "./lib/brand-assets.ts";
import { encodePngIco, WINDOWS_ICON_SIZES } from "./lib/icon-export.ts";

const variants = {
  development: {
    palette: { background: "#152A46", foreground: "#DAE9FE", detail: "#98C7FA" },
    composer: BRAND_ASSET_PATHS.developmentIconComposerProject,
    ios: BRAND_ASSET_PATHS.developmentIosIconPng,
    macos: BRAND_ASSET_PATHS.developmentDesktopIconPng,
    linux: BRAND_ASSET_PATHS.developmentUniversalIconPng,
    windows: BRAND_ASSET_PATHS.developmentWindowsIconIco,
    splash: "android-splash-icon-dev.png",
    androidBackground: "android-icon-background-dev.png",
  },
  nightly: {
    palette: { background: "#281B4D", foreground: "#E7DBFF", detail: "#B8A4F7" },
    composer: BRAND_ASSET_PATHS.nightlyIconComposerProject,
    ios: BRAND_ASSET_PATHS.nightlyIosIconPng,
    macos: BRAND_ASSET_PATHS.nightlyMacIconPng,
    linux: BRAND_ASSET_PATHS.nightlyLinuxIconPng,
    windows: BRAND_ASSET_PATHS.nightlyWindowsIconIco,
    splash: "android-splash-icon-nightly.png",
    androidBackground: "android-icon-background-nightly.png",
  },
  production: {
    palette: { background: "#301832", foreground: "#F8CEF5", detail: "#DFA5DE" },
    composer: BRAND_ASSET_PATHS.productionIconComposerProject,
    ios: BRAND_ASSET_PATHS.productionIosIconPng,
    macos: BRAND_ASSET_PATHS.productionMacIconPng,
    linux: BRAND_ASSET_PATHS.productionLinuxIconPng,
    windows: BRAND_ASSET_PATHS.productionWindowsIconIco,
    splash: "android-splash-icon-prod.png",
    androidBackground: undefined,
  },
} as const;

const androidDirectory = "apps/mobile/assets";
const androidForeground = variants.production.palette;
const monochrome = { foreground: "#FFFFFF", detail: "#FFFFFF" };

class IconRenderError extends Schema.TaggedError<IconRenderError>()("IconRenderError", {
  cause: Schema.Defect(),
}) {}

class StaleIconsError extends Schema.TaggedError<StaleIconsError>()("StaleIconsError", {
  paths: Schema.Array(Schema.String),
}) {
  override get message() {
    return `Generated icon assets are stale:\n${this.paths.join("\n")}`;
  }
}

function svg(artwork: string, size = 64) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">\n${artwork}\n</svg>\n`;
}

function mark(
  markPaths: string,
  colors: { foreground: string; detail: string },
  scale: number,
  edge: number,
) {
  const paths = markPaths
    .replace('id="upper-pane" fill="currentColor"', `fill="${colors.detail}"`)
    .replaceAll('fill="currentColor"', `fill="${colors.foreground}"`);
  return `<g transform="translate(${edge} ${edge}) scale(${scale})">\n  ${paths}\n</g>`;
}

function field(color: string, inset = 0, radius = 0) {
  const width = 64 - 2 * inset;
  return `<rect x="${inset}" y="${inset}" width="${width}" height="${width}" rx="${radius}" fill="${color}"/>`;
}

function render(artwork: string, size: number, opaque = false) {
  const image = sharp(Buffer.from(artwork), { density: 1152 }).resize(size, size);
  return (opaque ? image.removeAlpha() : image).png().toBuffer();
}

async function renderAndroidIcons(markPaths: string, output: Map<string, Buffer>) {
  const foreground = mark(markPaths, androidForeground, 0.64, 11.52);
  const flat = svg(mark(markPaths, monochrome, 0.64, 11.52));
  output.set(`${androidDirectory}/android-icon-foreground.png`, await render(svg(foreground), 432));
  output.set(`${androidDirectory}/android-icon-mark.png`, await render(flat, 432));
  output.set(
    `${androidDirectory}/android-notification-icon.png`,
    await render(svg(mark(markPaths, monochrome, 0.8, 6.4)), 96),
  );
  for (const variant of Object.values(variants)) {
    const background = field(variant.palette.background);
    output.set(
      `${androidDirectory}/${variant.splash}`,
      await render(svg(`${background}\n${foreground}`), 1152),
    );
    if (variant.androidBackground) {
      output.set(
        `${androidDirectory}/${variant.androidBackground}`,
        await render(svg(background), 432),
      );
    }
  }
}

async function renderApplicationIcons(markPaths: string, output: Map<string, Buffer>) {
  for (const brand of ["development", "nightly", "production"] as const) {
    const variant = variants[brand];
    const foreground = mark(markPaths, variant.palette, 0.75, 8);
    const tile = svg(`${field(variant.palette.background, 0, 15)}\n${foreground}`);
    const square = svg(`${field(variant.palette.background)}\n${foreground}`);
    // The desktop dock uses a centered 824px body on its 1024px canvas.
    const macos = svg(
      `${field(variant.palette.background, 6.25, 11.75)}\n${mark(markPaths, variant.palette, 0.603515625, 12.6875)}`,
    );
    const renditions = await Promise.all(
      WINDOWS_ICON_SIZES.map(async (size) => ({ size, contents: await render(tile, size) })),
    );
    const ico = encodePngIco(renditions);
    const web = WEB_ICON_SOURCE_PATHS_BY_BRAND[brand];
    output.set(variant.ios, await render(square, 1024, true));
    output.set(variant.macos, await render(macos, 1024));
    output.set(variant.linux, await render(tile, 1024));
    output.set(variant.windows, ico);
    output.set(web.faviconIco, ico);
    output.set(web.favicon16Png, renditions.find(({ size }) => size === 16)!.contents);
    output.set(web.favicon32Png, renditions.find(({ size }) => size === 32)!.contents);
    output.set(web.appleTouchIconPng, await render(square, 180, true));
    output.set(web.icon192Png, await render(tile, 192));
    output.set(web.icon512Png, await render(tile, 512));
    output.set(
      `${variant.composer}/Assets/text.svg`,
      Buffer.from(svg(mark(markPaths, variant.palette, 1.5, 16), 128)),
    );
    if (brand === "production") {
      output.set("assets/prod/logo.svg", Buffer.from(tile));
    }
  }

  const marketingIcons = resolveWebIconOverrides("production", "apps/marketing/public").filter(
    ({ sourceRelativePath }) =>
      sourceRelativePath !== WEB_ICON_SOURCE_PATHS_BY_BRAND.production.icon192Png &&
      sourceRelativePath !== WEB_ICON_SOURCE_PATHS_BY_BRAND.production.icon512Png,
  );
  for (const { sourceRelativePath, targetRelativePath } of [
    ...DEVELOPMENT_PUBLIC_ICON_OVERRIDES,
    ...marketingIcons,
  ]) {
    const contents = output.get(sourceRelativePath);
    if (!contents) throw new Error(`Missing web icon rendition: ${sourceRelativePath}`);
    output.set(targetRelativePath, contents);
  }
}

const exportBrandIcons = Effect.fn("IconExport.run")(function* (
  check: boolean,
  androidOnly: boolean,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const repositoryRoot = path.resolve(import.meta.dirname, "..");
  const source = yield* fs.readFileString(path.join(repositoryRoot, "assets/brand-mark.svg"));
  const markPaths = source.replace(/^[\s\S]*?<svg[^>]*>\s*/, "").replace(/\s*<\/svg>\s*$/, "");
  const output = yield* Effect.tryPromise({
    try: async () => {
      const files = new Map<string, Buffer>();
      await renderAndroidIcons(markPaths, files);
      if (!androidOnly) await renderApplicationIcons(markPaths, files);
      return files;
    },
    catch: (cause) => new IconRenderError({ cause }),
  });
  const stale: string[] = [];
  for (const [file, contents] of output) {
    const target = path.join(repositoryRoot, file);
    if ((yield* fs.exists(target)) && contents.equals(yield* fs.readFile(target))) continue;
    if (check) {
      stale.push(file);
    } else {
      yield* Effect.scoped(
        Effect.gen(function* () {
          const temporary = yield* fs.makeTempFileScoped({
            directory: path.dirname(target),
            prefix: ".icon-export-",
          });
          yield* fs.writeFile(temporary, contents);
          yield* fs.rename(temporary, target);
        }),
      );
    }
  }
  if (stale.length > 0) {
    return yield* new StaleIconsError({ paths: stale });
  }
  yield* Console.log(`All ${output.size} generated icon assets are current.`);
});

function makeExportCommand(name: string, androidOnly: boolean) {
  return Command.make(
    name,
    { check: Flag.Boolean("check").pipe(Flag.withDefault(false)) },
    ({ check }) => exportBrandIcons(check, androidOnly),
  );
}

export const exportBrandIconsCommand = makeExportCommand("export-brand-icons", false);
export const exportAndroidIconsCommand = makeExportCommand("export-android-icons", true);

if (import.meta.main) {
  Command.run(exportBrandIconsCommand, { version: "0.0.0" }).pipe(
    Effect.provide(NodeServices.layer),
    NodeRuntime.runMain,
  );
}

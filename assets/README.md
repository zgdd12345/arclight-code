# Brand icons

[brand-mark.svg](./brand-mark.svg) is the Arclight Code symbol. The [export script](../scripts/export-brand-icons.ts) applies the development, nightly, and production palettes. It generates the launcher and splash artwork, web icons, and the symbol layers used by the iOS Icon Composer projects.

Run `vp run icons:export` from the repository root to regenerate the tracked assets, or `vp run icons:check` to check them. `vp run icons:export:android` regenerates only the Android assets. The exports use Sharp and run on the same platforms as the development toolchain.

Each iOS Icon Composer project sets the corresponding background in `icon.json`. Android uses separate background and foreground layers so the system masks do not crop the mark. The macOS PNG has a centered 824×824 body on a transparent 1024×1024 canvas.

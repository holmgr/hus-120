# Development

Use Node.js 24 and the pnpm version pinned in [package.json](../package.json). Run commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The preview builds once and serves the two HTML files on localhost. Rebuild with `pnpm build` and refresh after edits. Set `PORT` to change the default port of 4173. Keep the same address to reuse browser saves.

## Where to make changes

- [main.js](../src/main.js) connects the planner, controls and viewer.
- [planner](../src/planner/) handles designs, storage, measurements, budgets and placement.
- [house](../src/house/) and [furniture](../src/furniture/) describe the model and catalogue.
- [viewer](../src/viewer/) handles navigation and interaction. [rendering](../src/rendering/) builds and lights the 3D scene.
- [ui](../src/ui/) contains panels, dialogs, comparison and photography. Styles live in [styles](../src/styles/).
- [sofas](../src/sofas/) contains the standalone comparison and its links back to the planner.

Run `pnpm format` to format source, scripts and tests with Prettier.

## Tests

```sh
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm smoke
```

The smoke test opens the built planner at a simulated HTTPS project URL, blocks network access and verifies that a furniture change and named version survive reload.

Run focused [browser tests](../tests/browser/) against the latest build. For example, try these checks individually.

```sh
node tests/browser/browser.mjs
node tests/browser/browser.mjs --flat
node tests/browser/sofas.mjs --flat
node tests/browser/compact.mjs --touch
node tests/browser/previews.mjs --blocked
```

Use `pnpm exec playwright install webkit` before using `--webkit`. The 3D tests require WebGL 2. Individual scripts cover the catalogue, room copies, lighting, cycling, saved views and photography. Use `visualisation.mjs --studio` for large PNGs, `photography.mjs --trace` for ray tracing and `everyday.mjs --animate` for full playback.

The grounding, reflection and breeze checks use a separate diagnostic build. Keep it outside the deployment directory.

```sh
STUDIO_DEBUG=/tmp/hus-test.html pnpm build
HUS_TEST_URL=file:///tmp/hus-test.html node tests/browser/grounding.mjs
```

## Assets

Run `node scripts/products.mjs` to regenerate catalogue illustrations. Bump the version in [preview-cache.js](../src/ui/preview-cache.js) when rendering changes. To regenerate sofa images, install Chromium and cwebp, then run `node tests/browser/sofa-photos.mjs`. Inspect the temporary output before replacing files in [assets/sofas](../assets/sofas/).

## Deployment

The [Pages workflow](../.github/workflows/pages.yml) runs the unit tests, build and Chromium smoke test on pull requests and pushes to main. Only main deploys. The same build works on any static host. Publish only `dist/index.html` and `dist/sofas.html` together. Both embed their assets, including all 62 sofa views in the comparison page.

Review the [publication warning](../README.md#accuracy-and-rights) before distribution.

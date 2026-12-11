# Orbcraft upgrades

What each upgrade of `@dajiaohuang/orbcraft` brought, what the site took from it and why the rest does not apply,
and how the result was checked. Newest first.

## 0.15.9 → 0.17.0 (2026-12-11)

Tarball `vendor/dajiaohuang-orbcraft-0.17.0.tgz`, sha256 `3259a8fb…3351`; the 0.15.9 tarball is removed.

### Inventory: 0.16.0

| Capability | Here | Why |
|---|---|---|
| `featurePaths` winds like `drawRegions` on a sphere (behaviour change) | does not apply | the site draws with `drawRegions`, `drawPlaneRegions`, the region painter and `mapPath`, not `featurePaths` |
| `drawRegions` seams, `createRegionPainter` `labelBoxes` | seams: does not apply; label boxes: see `./labels` below | no layer crosses ±180° |
| audit: region layers as defined, `verbatim`, `nonEntityRefs`, `orphans` | **`Claim.verbatim` adopted** | the 95 claims that quote a story are its own words: the audit no longer reports them as missing Chinese (95 → 0) |
| `FrameLink`, `/content/frames` | does not apply | the Dreamlands sheet is not tied to Earth by any link |
| `outlineContentPack({datings})` | does not apply | no outlines are published |
| `/content/seeds` `seedPartition` | does not apply | the story outlines are separate, overlapping shapes, not a partition |
| `/content/days` | does not apply | dates are Gregorian and given to the day where known |
| `/content/antimeridian`, `/content/nearest`, `/content/transform`, `/content/union` | does not apply | nothing crosses ±180°; no nearest-region lookup; no frame change; counties and states are dissolved with `dissolveTopologyLayer` |
| `/content/repair` `repairRegionLayer` | not adopted | see `roundingGuard` below |
| **`/data/shapefile`** | **adopted** | replaces `scripts/lib/shp.ts` (79 lines); `newengland.bin` and `content/census-points.json` are byte-identical; the build now fails if a Census file is not geographic or has orphan holes |
| `/data/contours` | does not apply | no fields |
| `/geodesy/locate` `locateOnSphere` | not yet | the inferred positions are read from the texts by hand; locating them from structured distance and bearing statements is a content task for a later round |
| `/raster`, `/raster/worker` | not yet | the library measured this site's data in a Worker (main-thread TBT 1131 → 0 ms); moving drawing, hover and labels to a Worker is a rewrite of `MapPage.tsx` for its own round |
| `/view` plane cameras | **`planeCameras` adopted** | the Dreamlands sheet is a plane frame (`extent`, `unitWidth: 360`): the view's own projection replaces the site's `planeProjection` (8 lines), panning keeps the middle of the view on the sheet |
| `/view` `afterFirstPaint` | **adopted** | replaces the site's own (12 lines); `idleTimeoutMs: 0` keeps the old timing, an `AbortController` the cancellation |
| `/view` `fitCamera`, `runAfterFirstPaint` | does not apply | the home views are fixed cameras; the loads are already ordered by hand |
| `/perf`, `orbcraft-phone-perf` | used for measurement | see Measurements |
| `/bundler` types | does not apply | the site uses no `/bundler` plugin in `vite.config.ts` |

### Inventory: 0.17.0

| Capability | Here | Why |
|---|---|---|
| `ringWinding` / `rewindForD3` at the poles (behaviour change) | does not apply | not used |
| `splitAtAntimeridian` `caps: 'd3'`, `windForSphere` | does not apply | no polar or antimeridian rings |
| `seedPartition` masks | does not apply | no partition is generated |
| `surface` of refinement, `/content/sphere-surface` | does not apply | `build-fiction.ts` refines small plane outlines (a few kilometres); the plane surface is exact there |
| encoding `verify`, **`roundingGuard`** | tried, not adopted | it checks each decoded layer alone and reports the cross-layer `parent` of every town and county (8,350 findings), then throws; the real findings (3 overlaps and 1 self-intersection of the towns at 5 decimals) are in the source already. A repair would change measured geometry. See library needs 2 |
| `/content/levels` | does not apply | `newengland.bin` already carries its levels of detail in one topology (`rankRegionTopology`), loaded after the first paint |
| **`/content/model` placements** | **adopted** | each position in the pack says how it was arrived at: real places `measured`, story places `stated`, `inferred` (the site's "derived") or `schematic` (the site's own choice); validated and audited with `modelProfile` |
| `/content/model` quotations and locators | **fixed** | the build had put each fact's quotation in `ClaimLink.locator` (hidden by a cast); 0.17.0 gives `locator` a structure (`CitationLocator`), and a quotation belongs in `ClaimLink.quote`. The stories have no page numbers to locate |
| `/content/model` relative times | **adopted** for two events | "ten thousand years before the story" and "about 26,000 years before the dreamer" are kept as said (`AgeInterval.relative`, anchored on the story's present); the third, with an open older end, cannot be said without changing its bounds (library needs 7) |
| `/content/model` text policy, name verification, ordinal eras, realms, levels, `nameRecordsFrom` | does not apply | the site carries prose; names come from the texts; dates are years; no nested realms |
| `WorldFrame.shape: 'schematic'` | not adopted | the Dreamlands sheet holds stated and inferred placements, which a schematic frame refuses (library needs 6) |
| a closed registry | **adopted** | `scripts/lib/profile.ts` declares the site's vocabulary (attributes of places, people, groups, works; the types `being`, `book`, `vessel`; six event kinds), so the pack validates with nothing unknown |
| **`./labels` `layoutLabels`** | **adopted** | the story-place labels: eight places round each point instead of four, the selected and hovered first, then by rank, a cost for each marker a label would cover; replaces `placeMapLabels`. The town labels of the region painter keep out of them (`placedLabelBoxes` → `labelKeepOut`) |
| `./labels` graticule labels | does not apply | the graticule is not labelled |
| `./view/interact` | not adopted | the site writes no gestures of its own: `mountMapView` (unchanged in 0.17.0) gives drag, pinch, wheel and keys; animated jumps are not wanted yet |
| **`./overlays/pick`** | **adopted** | `pickPoint` replaces the nearest-marker loop; `pathPicker` replaces `pickRegion` with the hand-made transform reset |
| `borderClasses` | not yet | states, counties and towns are three painters over one topology; one painter with border classes would stroke each arc once |
| **`./site`, `orbcraft-site`** | **adopted** | `site.config.mjs`; removed `scripts/vercel-config.ts`, `precompress.ts`, `serve.ts`, `smoke.ts` (111 lines). `bun run check` fails when vercel.json differs from the configuration |
| `./bundler` `extensions` | adopted through `site.config.mjs` | `js`, `css`, `json` only: the `.bin` files are stored gzipped (`storeCompressed`, 0.20) and read by `fetchBytes` |

### What changed, and how it was checked

- **vercel.json** (generated now): the `/assets` cache header was given twice (removed); the single-page fallback
  excludes `assets/`, `assets-br/`, `assets-identity/` with their slash (a path such as `/assets-x` is a page again);
  `no-cache` is one rule for everything outside `/assets`. Served by `orbcraft-site serve`: Brotli with
  `Content-Encoding: br` and `Vary`, identity without, hashed files immutable, pages `no-cache`, a missing
  `/data/e/*.json` 404.
- **.vercelignore**: `content` also left out `src/content/data.ts`, a source file, which would have broken the build on
  Vercel; now `/content`. The other folders are anchored too, and `scripts/` goes entirely (the build runs
  `orbcraft-site precompress`). `orbcraft-site check`: vercel-json, vercelignore, licensing all pass.
- **Generated data**: `build-geo.ts`, `build-fiction.ts` and `build-content.ts` run with 0.17.0 give byte-identical
  `src/generated/*` and `content/census-points.json`. The pack (`public/data/lovecraft-atlas.pack.json`) differs only by
  the placements, `locator` → `quote`, `verbatim` on 95 claims and `relative` on 2 events (checked by stripping those
  keys).
- **Pixels**: twelve fixed views (five projections of the home view, Arkham in two languages, Dunwich, R'lyeh, the
  Nameless City on Mercator, the Dreamlands, Celephaïs) captured from the canvas, desktop 1366 × 820.
  - 0.15.9 → 0.17.0 with no site change: identical within the run-to-run noise (up to 7 pixels differing by 1).
  - After the site changes: the map itself is unchanged; the differences are the story-place labels (their new layout:
    in the Arkham view 9 labels instead of 8, none over another marker) and, at town zoom, the town labels that now
    give way to them. The Dreamlands view is drawn through `planeCameras` with the same pixels outside the labels.
- `bun run check`, `bun run build:vercel`, `bun run test` exit 0; `orbcraft-site smoke`: 18 page loads, 0 problems.

### Measurements

Old build (0.15.9, its own vercel.json) and new, served side by side and measured alternately on one machine (other
sites' agents were running browsers at the same time, so absolute times are noisy).

| | 0.15.9 | 0.17.0 |
|---|---:|---:|
| First screen, Brotli 11 (`bun run size`) | 107,849 B | 110,182 B (+2.3 KB: `./labels`, `./overlays/pick`) |
| Build output (`dist/`) | 2,487,566 B, 174 files | 2,516,257 B, 174 files (the pack, +28.7 KB of placements) |
| Map data ready, desktop, CPU 2× (min of 10) | 3,121 ms | 3,096 ms |
| Hover, 40 pointer moves (median of 3) | 684 ms | 688 ms |
| Projection change to Mercator (median of 3) | 2,718 ms | 2,754 ms |
| Switch to the Dreamlands (median of 3) | 98 ms | 96 ms |
| Phone (`orbcraft-phone-perf`, mobile preset, `/`): LCP, median | 1,396 ms (12 runs) | 1,412 ms (9 runs) |
| Phone: total blocking time, median | 3,736 ms | 3,767 ms |

The phone runs were also taken of the upgrade alone (0.17.0, no site change): LCP 1,380 ms, TBT 3,597–3,794 ms.
Total blocking time spreads over 3.4–4.1 s in every build alike (the decoding of the map data after the first paint;
`/raster/worker` would move it off the main thread). Pan and wheel zoom at town scale take seconds a frame in
headless Chrome (software canvas) in both builds; they are not compared here.

`orbcraft-site size` does not exist in 0.17.0 (library needs 1); `scripts/size.ts` stays, budget 160 KB.

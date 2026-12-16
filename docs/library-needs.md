# What the library still lacks

Needs met by the site in its own code, written as general capabilities that other atlas sites would use as well.
Newest first. Each item says what this site does meanwhile.

## After orbcraft 0.17.0 (2026-12-11)

1. **A post-build first-screen budget in the site kit** (`orbcraft-site size`). Every site measures the Brotli size of
   what the home page loads before its first frame: the scripts and stylesheets of `index.html`, their static imports,
   and the chunk of the route shown first. `./bundler`'s `firstScreenGuard` watches the build side only. Wanted: a
   checker or command that reads the built `index.html` and the chunk graph (or Vite's manifest), takes the route's
   chunk by name, compresses at the quality the host uses, and fails over a budget given in `site.config.mjs`.
   Meanwhile: `scripts/size.ts` (32 lines).

2. **The rounding guard for multi-layer topologies, and a baseline.** `roundingGuard` checks each decoded layer alone,
   so every region whose `parent` lies in another layer of the same topology is reported (New England: 1,602 towns
   and 68 counties, at every level of detail), and the guard throws. Wanted: parents resolved across the layers of the
   topology, and a baseline mode that fails only on problems the rounding introduced, not on those already in the
   source (the Census towns at 5 decimals carry 3 overlaps and 1 self-intersection before any encoding). Meanwhile:
   plain encoding, and `bun scripts/build-geo.ts --check` reports the source's problems.

3. **Soft obstacles in the label layout.** `layoutLabels` has hard keep-out rectangles; labels should also *prefer*
   not to cover markers (or other drawn things) while still being placed when nothing better exists. Wanted: an
   `obstacles` option (rectangles or discs with a cost each) kept in the layout's index, so that the check is not a
   scan of every marker per candidate. Meanwhile: a `cost` function that counts covered markers (`MapPage.tsx`).

4. **Region-painter labels as layout requests.** The region painter places its own labels; point labels and painter
   labels share room only by chaining (`placedLabelBoxes` → `labelKeepOut`), so the painter's labels always yield to
   points. Wanted: the painter to give its labels for the current level of detail as `LabelRequest`s (with its own
   anchors), so that one `layoutLabels` call ranks towns and story places together. Meanwhile: story-place labels are
   laid out first and the town labels keep out of them.

5. **`orbcraft-phone-perf --dist` for precompressed builds.** With `--dist` the command serves files beside their
   `.br`/`.gz` copies; a build laid out by `precompressAssets` (`assets-br/`, `assets-identity/`, served by vercel.json
   rewrites) returns 404 for its scripts. Wanted: serve `--dist` through `serveVercel` with the site's vercel.json (or
   a `--site` flag that reads `site.config.mjs`). Meanwhile: a local script serves both builds with `serveVercel` and
   the command is pointed at them with `--url`.

6. **A frame for relative arrangements.** The Dreamlands sheet is a plane whose positions are mostly the site's
   arrangement, but some are stated by the text relative to others (a city in a named valley, a river through it). `shape: 'schematic'`
   accepts only illustrative placements, so it cannot hold the stated and inferred ones; `shape: 'plane'` suggests a
   metric the sheet does not have. Wanted: a frame kind (or a frame flag) for arrangements that keep order and
   adjacency but no distances, accepting editorial placement bases. Meanwhile: `plane`, nature `illustrative`,
   `unit: 'site unit'`.

7. **Relative times with an open far end and an approximate amount.** "When the world was young", stored as 12,000 to
   11,000 years before the story with the older end open, has no `RelativeTime` whose reading gives those bounds
   (`about` gives closed bounds, `more-than` moves the older bound to the amount). Wanted: `about` with `openOlder`
   (or `more-than` with a stated known limit) that resolves to the stored interval. Meanwhile: that event keeps its
   interval without a relative statement; the two others carry one.

## After Orbcraft 0.20.0 (2026-12-12)

6 is adopted: the Dreamlands frame is `plane` + `metric: false` + nature `editorial` (no `unit: 'site unit'`). The
build scripts' gzip and the page's inflating loader are replaced by `storeCompressed()` and `fetchBytes`, and
scripts/size.ts by `firstScreen` / `orbcraft-site size`. Still open:

- 7: `RelativeTime.openFar` (0.20) can now state "when the world was young"; the event has not been given it yet.
- `fetchBytes` has no size limits; the old loader capped encoded and decoded bytes (`readMaybeGzip`'s
  `maximumEncodedBytes` / `maximumBytes`). An option to pass them would keep that guard.
- `firstScreen.include` without a manifest matches files only by pattern; a chunk name (`'MapPage'`) silently matches
  nothing.

## After Orbcraft 0.23.0 (2026-12-15)

Nothing new to delete: the map uses `mountMapView` without its own wheel, key or pinch code, and the site has no own
geometry, gzip, server or localisation copies. Still open: size limits on `fetchBytes`, and chunk names in
`firstScreen.include` without a manifest.

## After Orbcraft 0.24.0 (2026-12-15)

- 4 is met: the towns painter hands its names to the page (`labelLayout`, with candidates round its anchors from
  `labelCandidates` + `regionLabelCandidates` + `nudgeOffsets`, and `withFallbacks(shrinkOrShift(h, {scales: []}))`
  to move aside), and one `layoutLabels` call with `order: POINTS_FIRST` places story-place and town labels together.
  `placedLabelBoxes` → `labelKeepOut` is gone. Town names are shifted, never shrunk, because the painter draws them at
  its font size.
- 7 is met: "when the world was young" carries `RelativeTime` `about` 11,500 ± 500 with `openFar: true`, whose reading
  is the stored 12,000–11,000 years before the story with the older end open.
- `fetchBytes` limits are back: `maximumEncodedBytes` 4 MiB and `maximumBytes` 8 MiB (the largest asset is 580 KB
  decoded).
- `firstScreen.include: ['MapPage']` matches the chunk (0.21): `orbcraft-site size` counts it (126.5 of 160 KiB).
- Still open, 3: the `hits` argument of `layoutLabels`' `cost` queries placed labels only, not markers, so it does not
  replace the count of covered markers. Wanted: obstacles (rectangles or discs with a cost) in the layout's index.
  Meanwhile: the `cost` function in `MapPage.tsx`, now applied to town names as well.

## After Orbcraft 0.25.0 (2026-12-15)

- 3 is met: `LabelLayoutOptions.markers` with `labelMarkers(discs, {cost: 8})` (`./labels`) replaces the page's
  `covers` scan of every marker in the `cost` hook; each covered marker still costs 8, through the layout's own grid
  index of the discs. (A disc now counts when it meets the label's box; the old count used a square round the marker.)
- The projection menu takes the library's choices (`./projections/catalog`); the site's `PROJECTIONS`, `LAZY` and
  `registerProjection` bookkeeping are gone.
- The entry page's placement badge is `PlacementBadge` (`./react/model`) with the site's words (`relabel`) and notes;
  "not drawn" has no library basis and stays the site's line.
- Budgets closed: `firstScreen.budget` (160 KiB) is gone; `orbcraft-site size` reports (first screen 127.8 KiB).
- Still open: `locateOnSphere` for the story towns (moves places, needs constraints from checked texts), `TimeAxis` on
  the timeline page, curved labels for the Miskatonic.

## After Orbcraft 0.26.0 (2026-12-15)

Adopted, and site code deleted:

- One label set (`createMapLabels` of `./labels`): the story places and the Dreamlands names (`labels.point`, each marker
  in the set), the painter's town names (`labels.regions(painter, {fallbacks})`, shifted never shrunk) and the rivers'
  names go into one `labels.layout` with `markerCost: 8`. The page's request type, `pointLabelCandidates` calls,
  `labelMarkers` discs, `withFallbacks` / `regionLabelCandidates` / `labelLayout` hand-over and the two-step "places first,
  towns round them" bookkeeping are gone; the page draws what the layout returns (`drawMapLabel`, `drawCurvedLabel`), so
  town names now sit above the story places' areas instead of under them.
- Curved river names (`addCurvedLineLabels`): the Miskatonic on the New England sheet, and Skai, Oukranos, Naraxa and Ai
  on the Dreamlands sheet. The rivers were already named entries; their own place no longer carries a second name unless
  it is selected. The drawn courses are rough at the scale of a glyph (build-fiction refines them with roughness), so
  the lettering follows a moving-average copy of each course (made once, the drawn line and the data are not changed).
  Wanted from the library: a `smooth` option for `curvedLineLabelCandidates` (the lettering of any refined line has this
  need).
- `TimeAxis` (`./react/content`) on the timeline page: the events as markers on a story lane and a history lane, on a log
  scale in years before 1950, each marker a link to its entry; wheel and drag zoom and pan it. The page's own list stays,
  with the stories' own phrases ("when the world was young"), which `TimeText` would replace with computed figures.

Not done:

- `locateOnSphere` for the story towns: the evidence gives no distance from a real place, only directions ("hills to the
  north", "west of Arkham", "south of Dunwich") and distances between fictional places ("four miles from the village");
  a solve would need distances we would have to make up, so the towns keep their derived or chosen positions and notes.
- `roundingGuard` across layers (library need 2) waits for the library; nothing in the site changes.

Open (library): the smoothing above.

## After Orbcraft 0.27.0

- Need 2 is resolved: `roundingGuardWith({ parents: 'layer', baseline: true })` verifies the three related Census layers. `bun scripts/build-geo.ts --check` compares the generated geography and Census points to the checked-in files without writing them. This repository has no seed partition or custom ring-start function to migrate.
- Curved fictional river labels now use the library's pixel-space smoothing. The drawn courses stay byte-identical. At local zoom, named Natural Earth rivers can also receive curved labels below the priority of story and town names, with their own colour and only while measured geography is enabled.
- SiteShell, ProjectionSelect, LayerToggles, Legend and StateMessage use the shared style tokens. The teal and gold story palette and violet Dreamlands drawing remain the site's own.
- The Dunwich entry adds a bilingual description of the opening route tied to the existing story source. The fictional and measured coordinates are unchanged. The story's directions and relative distances remain insufficient for a coordinate solve.

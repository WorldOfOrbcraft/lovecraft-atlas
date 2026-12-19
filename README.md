# Early Lovecraft Atlas · 早期洛夫克拉夫特图集

An unofficial, non-commercial bilingual (中文 / English) atlas of H. P. Lovecraft's stories first published in
1930 or earlier, which are in the US public domain. Not affiliated with or endorsed by any publisher, rights
holder or adaptation. See [docs/licensing.md](docs/licensing.md) for the work-by-work check.

Two sheets, kept apart:

- **New England and the world**: real towns, counties and states (US Census Bureau 2024, public domain) and
  context from Natural Earth (public domain). The fictional towns (Arkham, Kingsport, Dunwich and others) are
  placed by inference from the texts and marked as inferred; every placement cites its passages.
- **The Dreamlands**: a separate plane sheet. The stories rarely say how these lands lie to one another, so
  most positions are the site's own arrangement and are marked as such.

Every statement carries its nature: *scientific* (measured geography), *editorial* (what the text says, with a
short quotation) or *illustrative* (the site's own drawing or placement).

## Working on it

For the detailed Essex water layer, extract the [2024 TIGER/Line Essex Area Hydrography archive](https://www2.census.gov/geo/tiger/TIGER2024/AREAWATER/tl_2024_25009_areawater.zip) into `data/raw/census` before running `bun run data`.

```sh
bun install
bun run data        # build-geo: needs the raw Census and Natural Earth files in data/raw (not committed)
bun scripts/build-fiction.ts   # outlines of fictional places and the Dreamlands sheet
bun run content     # build the content pack, index, entry files and search index
bun run dev
bun run check       # typecheck, content rules, tests, vercel.json up to date with site.config.mjs
bun run build:vercel  # build, then orbcraft-site precompress
bun run size        # first-screen JS, Brotli
bun run smoke       # orbcraft-site smoke: every route, desktop and phone, screenshots in .local/shots
bun run site        # orbcraft-site check: vercel.json, .vercelignore, docs/licensing.md
bun run serve       # orbcraft-site serve: dist/ as vercel.json says
```

vercel.json is written from `site.config.mjs` (`bun run vercel`); do not edit it by hand.

Built on `@dajiaohuang/orbcraft` (upstream GitHub release tarball; version in `package.json` and `bun.lock`).

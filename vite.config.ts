// splitModules builds d3 from a module per group of declarations, so chunks loaded on demand carry only the d3 they
// use; copySharedChunks copies small chunks shared only by on-demand chunks into each; firstScreenGuard fails the
// build when the first screen's chunks hold a module that only import() reaches (Orbcraft bundler, docs/bundling.md).
// Geodata are binary assets written plain by scripts/build-geo.ts and scripts/build-fiction.ts; storeCompressed stores
// the emitted .bin gzip-9 (the page reads them with fetchBytes).
import { copySharedChunks, firstScreenGuard, splitModules, storeCompressed } from '@dajiaohuang/orbcraft/bundler'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [splitModules(), copySharedChunks(), firstScreenGuard(), storeCompressed()],
  build: { target: 'es2022', assetsInlineLimit: 0, reportCompressedSize: false },
})

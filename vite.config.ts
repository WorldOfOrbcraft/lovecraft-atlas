// splitModules builds d3 from a module per group of declarations, so chunks loaded on demand carry only the d3 they
// use; copySharedChunks copies small chunks shared only by on-demand chunks into each; firstScreenGuard fails the
// build when the first screen's chunks hold a module that only import() reaches (Orbcraft bundler, docs/bundling.md).
// Geodata are gzipped binary assets written by scripts/build-geo.ts and scripts/build-fiction.ts; Vite only hashes them.
import { copySharedChunks, firstScreenGuard, splitModules } from '@dajiaohuang/orbcraft/bundler'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [splitModules(), copySharedChunks(), firstScreenGuard()],
  build: { target: 'es2022', assetsInlineLimit: 0, reportCompressedSize: false },
})

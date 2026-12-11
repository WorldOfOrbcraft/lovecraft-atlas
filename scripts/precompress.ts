// After the build (Vercel's buildCommand runs `bun run build:vercel`): Brotli-11 copies of the hashed scripts,
// stylesheets and JSON under dist/assets, moved to dist/assets-br and dist/assets-identity and served by the
// rewrites in vercel.json (Orbcraft precompressAssets and vercelBrotliRoutes). The .bin assets are stored gzipped and
// inflated by the page, so they stay where they are.
import { precompressAssets } from '@dajiaohuang/orbcraft/bundler'

const result = await precompressAssets({ dir: 'dist/assets', include: /\.(js|css|json)$/ })
console.log(`precompressed ${result.files.length} files: ${result.bytes} → ${result.brotli} B (Brotli 11)`)

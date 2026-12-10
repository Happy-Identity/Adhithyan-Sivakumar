/** @type {import('next').NextConfig} */
import { writeFileSync } from 'node:fs'
const base = process.env.BASE_PATH ?? '/Adhithyan-Sivakumar'
// a new tag on every build, so browsers always fetch the latest screens and scripts (never a cached old copy)
const build = Date.now().toString(36)
writeFileSync(new URL('./.build-id', import.meta.url), build)
export default {
  output: 'export',          // a static site, published on GitHub Pages
  basePath: base,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE: base, NEXT_PUBLIC_BUILD: build },
}

/** @type {import('next').NextConfig} */
const base = process.env.BASE_PATH ?? '/Adhithyan-Sivakumar'
export default {
  output: 'export',          // a static site, published on GitHub Pages
  basePath: base,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE: base },
}

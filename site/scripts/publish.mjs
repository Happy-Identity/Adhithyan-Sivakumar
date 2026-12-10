// copy the built site (out/) to the repository root, which GitHub Pages serves
import { cpSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const site = join(dirname(fileURLToPath(import.meta.url)), '..'), root = join(site, '..'), out = join(site, 'out')
for (const p of ['_next', 'p', 'about', 'portfolio', 'privacy', '404', 'index.html', '404.html', 'index.txt',
  'about.html', 'portfolio.html', 'privacy.html', '__next.__PAGE__.txt', '_not-found']) {
  if (existsSync(join(root, p))) rmSync(join(root, p), { recursive: true, force: true })
}
cpSync(out, root, { recursive: true })
writeFileSync(join(root, '.nojekyll'), '')
console.log('published to', root)

// copy the built site (out/) to the repository root, which GitHub Pages serves
import { cpSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const site = join(dirname(fileURLToPath(import.meta.url)), '..'), root = join(site, '..'), out = join(site, 'out')
for (const p of ['_next', 'p', 'about', 'portfolio', 'privacy', '404', 'index.html', '404.html', 'index.txt',
  'about.html', 'portfolio.html', 'privacy.html', '__next.__PAGE__.txt', '_not-found']) {
  if (existsSync(join(root, p))) rmSync(join(root, p), { recursive: true, force: true })
}
// tag every script and stylesheet the screens load with this build, so no browser keeps an old copy
const { readFileSync, readdirSync, writeFileSync: wf } = await import('node:fs')
const build = readFileSync(join(site, '.build-id'), 'utf8').trim()
for (const f of readdirSync(join(out, 'p')).filter(f => f.endsWith('.html'))) {
  const fp = join(out, 'p', f)
  const html = readFileSync(fp, 'utf8').replace(/((?:src|href)=")((?:transitions|smooth)\.(?:js|css)|vendor\/[^"?]+)(\?v=[^"]*)?"/g, `$1$2?v=${build}"`)
  wf(fp, html)
}
cpSync(out, root, { recursive: true })
writeFileSync(join(root, '.nojekyll'), '')
console.log('published to', root)

# Adhithyan Sivakumar — portfolio site

Live: https://happy-identity.github.io/Adhithyan-Sivakumar/

The site is a Next.js app (in `site/`) that never reloads between pages: each screen (Contacts, About,
Portfolio, Privacy) stays live, and moving between them is one continuous animation.

- `site/components/Shell.tsx` — the app shell: keeps the screens ready and hands over from one to the next
- `site/public/p/*.html` — the screens themselves (all the animation work)
- `site/public/p/transitions.js` — the leaving and arriving animations

## Change and publish

```bash
cd site
npm install
npm run dev            # http://localhost:3000/Adhithyan-Sivakumar/
npm run publish-site   # builds and copies the site to the repository root
```

Then commit and push: GitHub Pages serves the repository root.

## Project videos

The originals stay in the private repository `Happy-Identity/adhi-media`. The site only carries web copies made from
them (at most 1280 px, watermarked, plus an 8-second silent hover loop, a cover and three stills), in `p/work/`.
To add a project: encode its web copies the same way into `site/public/p/work/`, add it to `PROJECTS` in
`site/public/p/portfolio.html`, then `npm run publish-site`.

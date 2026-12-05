# trysoup.dev — frontend task

A new trysoup.dev: a static site that loads every word of content from `./site.json` at runtime.
Next.js (static export), React and Tailwind.

Live: https://vlat247.github.io/soup-front/ (deployed from `main` by GitHub Pages)

## Build

Needs Node 20.9 or newer.

```bash
npm ci && npm run zip
```

This builds `dist/` (with `index.html` at the root) and packs it into `dist.zip`.

## Develop

```bash
npm run dev          # http://localhost:3000
npm run data:stress  # use the awkward test data (data/site.stress.json)
npm run data:real    # back to the real data
npm run serve        # serve dist/ like the jury does: http://127.0.0.1:8000
```

Every push to `main` also deploys to GitHub Pages (`.github/workflows/pages.yml`), built with `PAGES_BASE_PATH=/soup-front` so it works under the repo's path.

## Structure

- `src/lib/data.ts` — fetches and cleans `site.json` (null, "" and [] become "missing"; unsafe links are dropped)
- `src/lib/status.ts` — groups projects by status, usable ones first
- `src/lib/useHashRoute.ts` — hash routes: `#/` and `#/projects/<id>`
- `src/components/App.tsx` — loads the data and picks the view
- `data/` — data files for testing; `public/` — what ships next to `index.html`

## Notes

**Who it's for.** People who open the site without an ML background: a founder, a teacher, a student. Within a few seconds they should see what each project does, whether they can use it today, and where to start. Plain words come first and technical terms second.

**Main decisions.**

- *Status is the structure.* Projects are grouped as available now, in beta, in development and archived, usable ones first. Unknown statuses are shown exactly as given.
- *The data is never trusted.* One step in `src/lib/data.ts` turns null, empty strings and empty lists into "missing", so components only show what exists. Links other than http, https and mailto are dropped, and nothing is rendered as HTML. Tested against a stress file with nulls, 120-character names, an unknown status, right-to-left text and a `javascript:` link.
- *Static export with hash routes.* `./site.json` is fetched at runtime and the fonts ship with the build, so nothing loads from other hosts.
- *One visual idea:* a bowl the projects fall into, with a WebGL hero, ASCII art behind the sections and a dot-matrix footer. All of it is decorative, hidden from screen readers and drawn after the content.

**What I'd change next.** Status filter tabs, more testing in Safari and on slow Android phones, and a real logo once the data carries one (the header shows the company's initial for now).

**How I used AI.** I built this with Claude Code as a pair programmer. It wrote most of the code (data layer, shaders, ASCII renderer) and ran the browser checks at 360, 768 and 1440 px. I set the direction, supplied the visual references and reviewed every change, throwing out what didn't fit: abstract dither patterns, for example, gave way to ASCII art based on my references.

# trysoup.dev — frontend task

Next.js (static export) + React + Tailwind. All content is loaded at runtime from `./site.json`.

## Build

```bash
npm install
npm run zip        # builds dist/ and packs dist.zip (index.html at the root)
```

## Develop

```bash
npm run dev          # http://localhost:3000
npm run data:stress  # use the awkward test data (data/site.stress.json)
npm run data:real    # back to the real data
npm run serve        # serve dist/ like the jury does: http://127.0.0.1:8000
```

## Structure

- `src/lib/data.ts` — fetches and normalizes `site.json` (null / "" / [] → undefined, unsafe links dropped)
- `src/lib/useHashRoute.ts` — hash routes: `#/` and `#/projects/<id>`
- `src/components/App.tsx` — loads data, picks the view
- `data/` — kit data files; `public/` — what ships next to `index.html`

## Notes

_TODO (≤300 words): who it's for, main decisions, what's next, how AI tools were used._

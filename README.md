# Booklet Editor

A browser tool that turns a normal PDF into a print-ready **booklet**: it reorders the pages and puts two per side on A4 landscape sheets, so you print double-sided, fold the stack in half and get an A5 booklet.

Everything runs locally in your browser. The PDF is never uploaded anywhere.

## How to use

1. Click **Open PDF**. The source must have pages of one uniform size, all portrait. Mixed sizes or landscape pages are rejected with an error.
2. Check the preview. Each half of a sheet is labelled `page · sheet · front/back`.
3. Optional: split a long document into several smaller folded bundles (signatures) with "sheets per signature". A single signature of more than about 8 sheets gets a warning, because it is hard to fold.
4. Click **Export** (downloads `booklet-imposed.pdf`) or **Print** (opens the PDF in a new tab).
5. Print **double-sided, flip on the short edge**, with scaling at 100% (turn off "fit to page" and auto-rotate). Fold the stack in half.

Page counts that are not a multiple of 4 are padded with blank pages at the end. Page 1 is the front cover.

## Run it

Needs Node 20 or newer.

```sh
npm ci
npm run dev      # dev server
npm test         # unit tests (Vitest)
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build
```

## Status

Works: PDF in, correct page order, preview, export, multiple signatures. 54 unit tests pass and the production build works. A headless browser run (open a 10-page PDF, preview, export) also passed.

Not yet verified: the duplex flip (short edge) on real paper. See [DONE.md](DONE.md).

## Deployment

A push to `main` runs the tests and publishes `dist/` to GitHub Pages ([.github/workflows/pages.yml](.github/workflows/pages.yml)). One-time setup: Settings → Pages → Source: **GitHub Actions**. Pages on a private repo needs a paid GitHub plan. On the free plan the repo has to be public, or you can build locally and host the `dist/` folder elsewhere.

## Layout

`src/core` is pure logic (page order, layout) and imports nothing else from the app. `src/pdf` builds the PDF with pdf-lib. `src/preview` renders it with pdf.js. `src/ui` and `src/state` are React. Design decisions are in [AGENTS.md](AGENTS.md).

## License

MIT, see [LICENSE](LICENSE).

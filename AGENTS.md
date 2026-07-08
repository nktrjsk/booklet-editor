# AGENTS.md

Guidance for AI agents working in this repo.

## Model / delegation policy

- **Delegate implementation to a Sonnet agent.** Writing code, applying diffs,
  wiring modules, and running tests should be done by a Sonnet subagent (spawn
  via the Agent tool with `model: "sonnet"`).
- **Reserve the heavy model (Opus) for architecture, design, and verification.**
  Opus decides the design, reviews the Sonnet agent's output, verifies
  correctness against the contracts below, and thinks through the bug-prone
  parts (page ordering, duplex flip, geometry). It should not spend its budget
  typing out routine implementation.
- In short: **Opus thinks and verifies; Sonnet builds.**

## How to work here

- Build **incrementally, foundational → high-level**, one slice at a time. Stop
  after each slice for review before continuing. Do not scaffold the whole app
  in one pass.
- Propose changes as **unified diffs** for approval before applying.
- The **dependency rule is non-negotiable:** `core/` must not import from
  `pdf/`, `preview/`, `ui/`, or `state/`. Dependencies point inward toward
  `core/`. If a change seems to require breaking this, stop and flag it.

## Locked v1 design decisions

These were resolved during design review. Do not silently revisit them.

| # | Decision | Choice | Lives in |
|---|---|---|---|
| 1 | Duplex flip | **Short-edge**, as a single named constant; the print-instruction note reads from the same constant; verify with one physical test print | `pdf/impose.ts` |
| 2 | Non-A5 source scaling | **Fit proportionally, centered** (baseline, not a "mode") | `core/layout.ts` |
| 3 | Input scope | **Any uniform page size, portrait only**; reject mixed sizes / landscape sources with a clear error | `pdf/loadPdf.ts` + guard |
| 4 | Blanks | **Trailing nulls**; page 1 = front cover by convention; no cover model in v1 | `core/pageOrder.ts` |
| 5 | Validation | **Golden-file Vitest on `pageOrder`** + **numbered preview overlays**; one manual folded test for the flip | `core/` tests + `preview/` |
| 6 | Export | **Blob download** (no File System Access API) | `pdf/` or `ui/` toolbar |
| 7 | Big single signature | **Emit + soft warning** above ~8 sheets | `ui/` |
| 8 | Print footguns | Bundle a fixed **"How to print this"** note: duplex, short-edge, disable fit-to-page / auto-rotate. Also an in-app **Print** button that opens the exported PDF (vector bytes, not the raster preview) in a new tab for the browser's PDF viewer — same footguns still apply | `ui/` + export |
| 9 | Fit target rect | **Exact half-sheet = 148.5×210mm** ("A5" is a nominal label) | `core/layout.ts` |
| 10 | Gutter/margins | **Edge-to-edge**, centered; no safety margin in v1 | `core/layout.ts` |
| 11 | v1 UI | **Near-zero config**; read-only derived summary; `ConfigForm` is a stub until multi-signature | `ui/` |
| 12 | Preview | **Imposed sheets only + per-slot `page · F/B · sheet#` overlays**; no folded/reading-order view | `preview/` |
| 13 | Failure behavior | **Hard stop, no partial output**; silently pad 1–3 page docs to 4 | pipeline-wide |

### Carry-forward flags

- **pdf.js worker + Vite** is a known bundling gotcha — the worker path must be
  wired explicitly or preview breaks only in the production build. Catch it in
  slice 3.
- Decision #1 **contradicts the original architecture doc** (which said
  long-edge). Keep the `impose.ts` flip constant and the "How to print this"
  note in sync; they must never drift.
- **pdf.js detaches its input buffer.** `getDocument({ data })` transfers the
  typed array's `ArrayBuffer` to the worker, which detaches it. The UI retains
  the *same* imposed-bytes `Uint8Array` for Export/Print, so `renderPreview`
  MUST hand pdf.js a clone (`pdfBytes.slice()`) — otherwise Export throws
  "Cannot perform Construct on a detached ArrayBuffer". Do not remove that
  clone. (Regression only reproduces by actually clicking Export after a
  preview render — cover it when testing the UI, not just the preview.)

## Build order (slices)

1. `core/pageOrder` + Vitest suite. No PDF, no UI.
2. `pdf/impose` + `pdf/loadPdf`: real PDF → 2-up A4 print-ready PDF, short-edge flip. No UI.
3. `preview/renderPreview`: render exported bytes to canvas (+ overlays).
4. `ui/` + `state/`: toolbar (open/export), preview, read-only summary, print note.
5. Multi-signature (chunking around `orderSignature`).
6+. Scaling modes, marks, creep compensation, further paper sizes.

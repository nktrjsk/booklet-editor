/**
 * Renders an imposed PDF's pages to `<canvas>` elements with per-slot
 * `page · sheet# · F/B · L/R` overlays burned on top (decision #12). This is
 * the *only* file in `src/` allowed to touch pdf.js or DOM/canvas APIs —
 * everything upstream of it (`core/`, `pdf/`) is pure and PDF-engine-free by
 * design (see AGENTS.md's dependency rule). Do not import this module from
 * `core/`.
 */
import * as pdfjsLib from 'pdfjs-dist';
// pdf.js worker + Vite gotcha (AGENTS.md "Carry-forward flags"): pdf.js does
// its heavy lifting in a Web Worker, and needs a URL to that worker script
// at runtime. Pointing `workerSrc` at a bare package-relative string works
// in dev (Vite serves node_modules directly) but breaks in a production
// build, because the worker file never gets copied/fingerprinted into the
// output bundle. The `?url` suffix tells Vite to treat the import as an
// asset reference: it emits the worker file to the build output and gives
// us back its final, hashed URL as a plain string import — so this line
// keeps working identically in dev and prod. `src/preview/vite-env.d.ts`
// declares the ambient `*?url` module type so `tsc` accepts this import.
import PdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { describeSheets } from '../core/overlay.ts';
import type { HalfLabel, OutputPageLabel } from '../core/overlay.ts';
import type { Sheet } from '../core/types.ts';

pdfjsLib.GlobalWorkerOptions.workerSrc = PdfWorker;

const DEFAULT_SCALE = 1.5;

/** Draw one half's overlay caption near the top of its half of the canvas. */
function drawHalfOverlay(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  label: HalfLabel,
  half: 'left' | 'right',
): void {
  const fontSize = Math.max(12, Math.round(canvas.width * 0.018));
  const padding = fontSize * 0.5;
  ctx.font = `${fontSize}px sans-serif`;
  const textWidth = ctx.measureText(label.text).width;

  const halfOriginX = half === 'left' ? 0 : canvas.width / 2;
  const boxX = halfOriginX + padding / 2;
  const boxY = padding / 2;
  const boxWidth = textWidth + padding;
  const boxHeight = fontSize + padding;

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(boxX, boxY, boxWidth, boxHeight);

  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.text, boxX + padding / 2, boxY + boxHeight / 2);
}

/** Draw the left/right overlay captions for one rendered output page. */
function drawOverlay(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  label: OutputPageLabel,
): void {
  drawHalfOverlay(ctx, canvas, label.left, 'left');
  drawHalfOverlay(ctx, canvas, label.right, 'right');
}

/**
 * Render every page of `pdfBytes` (the imposed, print-ready PDF produced by
 * `pdf/impose.ts`) to a `<canvas>`, with a labeled overlay drawn on top
 * describing which source page landed in each half (decision #12, #5).
 *
 * `sheets` is the same `Sheet[]` that was used to build `pdfBytes` (from
 * `core/pageOrder.ts`); it's re-labeled here via `describeSheets` rather
 * than threaded through the PDF itself, keeping `core/` and `pdf/` free of
 * any preview-specific concerns.
 *
 * Defensive against a mismatched page count: every PDF page is still
 * rendered, but a page only gets an overlay drawn on it if a corresponding
 * label exists (`sheets.length * 2 === numPages` is the expected case, but
 * this never throws on a mismatch).
 */
export async function renderPreview(
  pdfBytes: Uint8Array,
  sheets: Sheet[],
  opts?: { scale?: number },
): Promise<HTMLCanvasElement[]> {
  const scale = opts?.scale ?? DEFAULT_SCALE;
  const labels = describeSheets(sheets);

  // pdf.js TRANSFERS the `data` buffer to its worker, which *detaches* it —
  // after this call `pdfBytes` would be unusable. The caller (the UI) retains
  // this same Uint8Array to power Export, so we must not destroy it: hand
  // pdf.js a fresh copy (`slice()` allocates a new backing ArrayBuffer) and
  // let it detach that instead.
  const pdf = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise;
  const canvases: HTMLCanvasElement[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('renderPreview: failed to get 2d canvas context');
    }

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    const pageIndex = pageNum - 1;
    const label = labels[pageIndex];
    if (label) {
      drawOverlay(ctx, canvas, label);
    }

    canvases.push(canvas);
  }

  return canvases;
}

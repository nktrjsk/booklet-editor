import type { PageRef, Sheet } from './types.ts';

/**
 * Build the flat, reading-order page sequence for a document of `count`
 * pages, padded with trailing `null` (blank) slots so the total length is a
 * multiple of 4 (the minimum unit a saddle-stitch signature needs).
 *
 * `count <= 0` yields an empty sequence (nothing to impose).
 */
export function buildPages(count: number): PageRef[] {
  if (count <= 0) return [];

  const pages: PageRef[] = [];
  for (let i = 1; i <= count; i++) {
    pages.push(i);
  }
  while (pages.length % 4 !== 0) {
    pages.push(null);
  }
  return pages;
}

/**
 * Nest a flat page sequence into physical sheets for a single saddle-stitch
 * signature, using the standard imposition formula.
 *
 * For a sequence of length `L` (must be a multiple of 4), there are
 * `sheets = L / 4` physical sheets. For sheet index `i` (0 = outermost):
 *   - front.left  = pages[L - 1 - 2*i]
 *   - front.right = pages[2*i]
 *   - back.left   = pages[2*i + 1]
 *   - back.right  = pages[L - 2 - 2*i]
 *
 * Throws if `pages.length` is not a multiple of 4. An empty input returns an
 * empty list of sheets.
 */
export function orderSignature(pages: PageRef[]): Sheet[] {
  const length = pages.length;
  if (length % 4 !== 0) {
    throw new Error(
      `orderSignature: pages.length must be a multiple of 4, got ${length}`,
    );
  }
  if (length === 0) return [];

  const sheetCount = length / 4;
  const sheets: Sheet[] = [];

  for (let i = 0; i < sheetCount; i++) {
    sheets.push({
      front: {
        left: pages[length - 1 - 2 * i],
        right: pages[2 * i],
      },
      back: {
        left: pages[2 * i + 1],
        right: pages[length - 2 - 2 * i],
      },
    });
  }

  return sheets;
}

/**
 * Entry point: build the padded page sequence for a document of `pageCount`
 * pages and nest it into one or more saddle-stitch signatures.
 *
 * - `sheetsPerSignature === 'all'` (default, back-compat): the whole document
 *   is a single signature — `orderSignature(pages)`, unchanged from v1.
 * - `sheetsPerSignature === n` (a positive integer): `pages` is split into
 *   consecutive chunks of `n * 4` slots each, `orderSignature` is applied to
 *   each chunk independently, and the resulting `Sheet[]`s are concatenated
 *   in order. Because the padded length and `n * 4` are both multiples of 4,
 *   every chunk's length is a multiple of 4 too (the final chunk may be
 *   shorter and holds the trailing blanks), so `orderSignature` never sees an
 *   invalid input here.
 *
 * The ordering formula itself (`orderSignature`) is untouched by this
 * slice — multi-signature support is purely a chunking wrapper around it.
 */
export function imposeBooklet(
  pageCount: number,
  sheetsPerSignature: number | 'all' = 'all',
): Sheet[] {
  const pages = buildPages(pageCount);

  if (sheetsPerSignature === 'all') {
    return orderSignature(pages);
  }

  if (
    !Number.isInteger(sheetsPerSignature) ||
    sheetsPerSignature <= 0
  ) {
    throw new Error(
      `imposeBooklet: sheetsPerSignature must be 'all' or a positive integer, got ${sheetsPerSignature}`,
    );
  }

  const chunkSize = sheetsPerSignature * 4;
  const sheets: Sheet[] = [];
  for (let start = 0; start < pages.length; start += chunkSize) {
    const chunk = pages.slice(start, start + chunkSize);
    sheets.push(...orderSignature(chunk));
  }
  return sheets;
}

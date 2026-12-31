// Generates examples/test-booklet.pdf: 8 A5 portrait pages with a big page
// number and an arrow on the top edge, to check order and flip on a test print.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { writeFileSync } from 'node:fs';

const W = 419.53, H = 595.28, N = 8;
const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.HelveticaBold);
for (let i = 1; i <= N; i++) {
  const p = doc.addPage([W, H]);
  p.drawRectangle({ x: 12, y: 12, width: W - 24, height: H - 24, borderWidth: 2, borderColor: rgb(0, 0, 0) });
  // Arrow pointing at the TOP edge of the page.
  p.drawSvgPath(`M ${W / 2} 0 L ${W / 2 + 28} 34 L ${W / 2 + 10} 34 L ${W / 2 + 10} 64 L ${W / 2 - 10} 64 L ${W / 2 - 10} 34 L ${W / 2 - 28} 34 Z`,
    { x: 0, y: H - 20, color: rgb(0, 0, 0) });
  p.drawText('TOP', { x: W / 2 - font.widthOfTextAtSize('TOP', 20) / 2, y: H - 105, size: 20, font });
  const s = String(i), size = 200;
  p.drawText(s, { x: W / 2 - font.widthOfTextAtSize(s, size) / 2, y: H / 2 - 70, size, font });
  p.drawText(i % 2 ? 'odd page (right-hand side of a spread)' : 'even page (left-hand side of a spread)',
    { x: 40, y: 60, size: 12, font });
}
writeFileSync(new URL('../examples/test-booklet.pdf', import.meta.url), await doc.save());

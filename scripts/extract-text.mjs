// Extracts printed text with coordinates (PDF points, y from bottom) so form
// labels can be matched to nearby widget rects.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readFileSync, writeFileSync } from 'node:fs';

const [, , inPath, outPath] = process.argv;
const data = new Uint8Array(readFileSync(inPath));
const doc = await getDocument({ data, useSystemFonts: true }).promise;

const pages = [];
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const content = await page.getTextContent();
  const items = content.items
    .filter((i) => i.str && i.str.trim())
    .map((i) => ({ str: i.str.trim(), x: Math.round(i.transform[4]), y: Math.round(i.transform[5]) }));
  pages.push(items);
}
writeFileSync(outPath, JSON.stringify(pages, null, 1));
console.log('wrote', outPath, pages.map((p) => p.length));

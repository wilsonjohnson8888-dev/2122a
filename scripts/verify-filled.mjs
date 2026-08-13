// Reads back a filled 21-22a: prints every non-empty field value per page and
// whether page 3 paints an image (the stamped signature).
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readFileSync } from 'node:fs';

const data = new Uint8Array(readFileSync(process.argv[2]));
const doc = await getDocument({ data, useSystemFonts: true }).promise;

for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const annots = await page.getAnnotations();
  console.log(`--- page ${p} ---`);
  for (const a of annots) {
    if (a.fieldValue === undefined || a.fieldValue === null || a.fieldValue === '') continue;
    if (a.fieldValue === 'Off') continue;
    const short = a.fieldName?.replace('form1[0].#subform[', 'p[').replace(/\]\./, '].');
    console.log(`  ${short} = ${JSON.stringify(a.fieldValue)}${a.checkBox ? ' (checkbox)' : ''}${a.radioButton ? ' (radio)' : ''}`);
  }
  const ops = await page.getOperatorList();
  const hasImage = ops.fnArray.some((fn) => fn === OPS.paintImageXObject || fn === OPS.paintXObject);
  console.log(`  [page ${p} paints image: ${hasImage}]`);
}

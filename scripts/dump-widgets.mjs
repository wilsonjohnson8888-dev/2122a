// Dumps every field's widget rect + page so duplicate field names (veteran vs
// claimant vs rep sections) can be told apart by position.
import { PDFDocument, PDFName } from 'pdf-lib';
import { readFileSync, writeFileSync } from 'node:fs';

const [, , inPath, outPath] = process.argv;
const doc = await PDFDocument.load(readFileSync(inPath), { ignoreEncryption: true });
const pages = doc.getPages();

const pageIndexOfRef = (ref) => pages.findIndex((p) => p.ref === ref);

const out = [];
for (const f of doc.getForm().getFields()) {
  const widgets = f.acroField.getWidgets().map((w) => {
    const rect = w.getRectangle();
    // Widget's page: P entry, or fall back to scanning page Annots.
    let pageIdx = -1;
    const pRef = w.dict.get(PDFName.of('P'));
    if (pRef) pageIdx = pageIndexOfRef(pRef);
    if (pageIdx === -1) {
      for (let i = 0; i < pages.length; i++) {
        const annots = pages[i].node.Annots();
        if (!annots) continue;
        for (let j = 0; j < annots.size(); j++) {
          if (annots.get(j) === w.dict) { pageIdx = i; break; }
        }
        if (pageIdx !== -1) break;
      }
    }
    // For radio groups, the widget's "on" appearance state is the export value.
    let onValue = null;
    const ap = w.dict.get(PDFName.of('AP'));
    if (ap) {
      const n = ap.lookup ? ap.lookup(PDFName.of('N')) : null;
      if (n && n.keys) {
        for (const k of n.keys()) {
          const name = k.decodeText ? k.decodeText() : String(k);
          if (name !== 'Off') onValue = name;
        }
      }
    }
    return { page: pageIdx, rect: [rect.x, rect.y, rect.width, rect.height].map((n) => Math.round(n)), onValue };
  });
  out.push({ name: f.getName(), type: f.constructor.name, widgets });
}

writeFileSync(outPath, JSON.stringify(out, null, 1));
console.log('pages:', pages.map((p) => [Math.round(p.getWidth()), Math.round(p.getHeight())]));
console.log('wrote', outPath, out.length, 'fields');

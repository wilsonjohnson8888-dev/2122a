// Dumps AcroForm field names/types from a PDF so we can map web-form answers onto it.
import { PDFDocument } from 'pdf-lib';
import { readFileSync } from 'node:fs';

const path = process.argv[2];
const doc = await PDFDocument.load(readFileSync(path), { ignoreEncryption: true });

console.log('Title:', doc.getTitle());
console.log('Pages:', doc.getPageCount());

const form = doc.getForm();
const fields = form.getFields();
console.log('Field count:', fields.length);
for (const f of fields) {
  const type = f.constructor.name;
  let extra = '';
  if (type === 'PDFRadioGroup' || type === 'PDFDropdown' || type === 'PDFOptionList') {
    extra = ' options=' + JSON.stringify(f.getOptions());
  }
  console.log(`${type}\t${f.getName()}${extra}`);
}

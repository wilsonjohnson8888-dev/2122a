// Fills VA Form 21-22a from web-intake answers and stamps the drawn signature.
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { FIELDS, BRANCH_AP_VALUES, REP_TYPE_AP_VALUES } from './pdf-map.mjs';

const TEMPLATE_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'VBA-21-22A-ARE.pdf');

const digits = (s) => String(s ?? '').replace(/\D/g, '');

// The form's radio groups carry an /Opt array whose export values differ from
// the widget appearance-state names we verified visually. pdf-lib's
// getOptions()/select() pair maps options[i] <-> onValues[i], so translate the
// AP name we want into whichever option string sits at the same index.
function selectRadioByApName(form, fieldName, apName) {
  const rg = form.getRadioGroup(fieldName);
  // getOnValues() yields PDFNames that stringify as "/3" — strip the slash.
  const onValues = rg.acroField.getOnValues().map((v) => String(v).replace(/^\//, ''));
  const options = rg.getOptions();
  const idx = onValues.indexOf(apName);
  if (idx === -1) throw new Error(`radio ${fieldName} has no option ${apName}`);
  rg.select(options[idx] ?? apName);
}

function setText(form, fieldName, value) {
  if (value === undefined || value === null || value === '') return;
  const f = form.getTextField(fieldName);
  const max = f.getMaxLength();
  let text = String(value);
  if (max !== undefined && text.length > max) text = text.slice(0, max);
  f.setText(text);
}

/**
 * answers = {
 *   veteran: { firstName, middleInitial, lastName, ssn, dob (MM/DD/YYYY),
 *              vaFileNumber, serviceNumber, branch, street, apt, city, state,
 *              country, zip, phone, email },
 *   authorizations: { firmStaff, adminStaff, sensitiveRecords, addressChange },
 *   signaturePng: dataURL string (image/png) drawn by the veteran,
 *   dateSigned: 'MM/DD/YYYY'
 * }
 * firm = contents of config/firm.json (representative prefill; blanks are skipped)
 */
export async function fill2122a(answers, firm = {}) {
  const doc = await PDFDocument.load(readFileSync(TEMPLATE_PATH));
  const form = doc.getForm();
  const v = answers.veteran ?? {};
  const F = FIELDS.veteran;

  setText(form, F.firstName, v.firstName);
  setText(form, F.middleInitial, (v.middleInitial || '').slice(0, 1));
  setText(form, F.lastName, v.lastName);

  const ssn = digits(v.ssn);
  if (ssn.length === 9) {
    const parts = { ssn3: ssn.slice(0, 3), ssn2: ssn.slice(3, 5), ssn4: ssn.slice(5) };
    setText(form, F.ssn3, parts.ssn3);
    setText(form, F.ssn2, parts.ssn2);
    setText(form, F.ssn4, parts.ssn4);
    for (const h of FIELDS.ssnHeaders) {
      setText(form, h.ssn3, parts.ssn3);
      setText(form, h.ssn2, parts.ssn2);
      setText(form, h.ssn4, parts.ssn4);
    }
  }

  const dob = String(v.dob ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dob) {
    setText(form, F.dobMonth, dob[1]);
    setText(form, F.dobDay, dob[2]);
    setText(form, F.dobYear, dob[3]);
  }

  setText(form, F.vaFileNumber, v.vaFileNumber);
  setText(form, F.serviceNumber, v.serviceNumber);
  if (v.branch) selectRadioByApName(form, F.branchRadio, BRANCH_AP_VALUES[v.branch]);

  setText(form, F.street, v.street);
  setText(form, F.apt, v.apt);
  setText(form, F.city, v.city);
  setText(form, F.state, v.state);
  setText(form, F.country, v.country || 'USA');
  const zip = digits(v.zip);
  setText(form, F.zip5, zip.slice(0, 5));
  if (zip.length > 5) setText(form, F.zip4, zip.slice(5, 9));

  const phone = digits(v.phone);
  if (phone.length === 10) {
    setText(form, F.phoneArea, phone.slice(0, 3));
    setText(form, F.phoneMiddle, phone.slice(3, 6));
    setText(form, F.phoneLast4, phone.slice(6));
  }
  setText(form, F.email, v.email);

  // Section III — representative info comes from firm config, never the veteran.
  const R = FIELDS.representative;
  setText(form, R.firstName, firm.repFirstName);
  setText(form, R.middleInitial, (firm.repMiddleInitial || '').slice(0, 1));
  setText(form, R.lastName, firm.repLastName);
  if (firm.repType) selectRadioByApName(form, R.typeRadio, REP_TYPE_AP_VALUES[firm.repType]);
  if (firm.repType === 'vso_representative') setText(form, R.vsoOrganization, firm.vsoOrganization);
  setText(form, R.street, firm.street);
  setText(form, R.apt, firm.apt);
  setText(form, R.city, firm.city);
  setText(form, R.state, firm.state);
  setText(form, R.country, firm.country);
  const rzip = digits(firm.zip);
  setText(form, R.zip5, rzip.slice(0, 5));
  if (rzip.length > 5) setText(form, R.zip4, rzip.slice(5, 9));
  const rphone = digits(firm.phone);
  if (rphone.length === 10) {
    setText(form, R.phoneArea, rphone.slice(0, 3));
    setText(form, R.phoneMiddle, rphone.slice(3, 6));
    setText(form, R.phoneLast4, rphone.slice(6));
  }
  setText(form, R.email, firm.repEmail);

  // Section IV — only check what the veteran actually consented to.
  const A = FIELDS.authorizations;
  const auth = answers.authorizations ?? {};
  if (auth.firmStaff && firm.firmName) {
    form.getCheckBox(A.discloseToFirmStaff).check();
    setText(form, A.firmName, firm.firmName);
  }
  if (auth.adminStaff && firm.adminStaffNames) {
    form.getCheckBox(A.discloseToAdminStaff).check();
    setText(form, A.adminStaffNames, firm.adminStaffNames);
  }
  if (auth.sensitiveRecords) form.getCheckBox(A.sensitiveRecords).check();
  if (auth.addressChange) form.getCheckBox(A.addressChange).check();

  // Item 23A/B — stamp the drawn signature over the signature line (the field
  // itself is a digital-signature field pdf-lib can't sign) and date it.
  const S = FIELDS.veteranSignature;
  if (answers.signaturePng) {
    const b64 = String(answers.signaturePng).replace(/^data:image\/png;base64,/, '');
    const png = await doc.embedPng(Buffer.from(b64, 'base64'));
    const box = { w: 220, h: 34 };
    const scale = Math.min(box.w / png.width, box.h / png.height);
    doc.getPages()[S.rect.page].drawImage(png, {
      x: S.rect.x + 6,
      y: S.rect.y - 2,
      width: png.width * scale,
      height: png.height * scale,
    });
  }
  const signed = String(answers.dateSigned ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (signed) {
    setText(form, S.dateMonth, signed[1]);
    setText(form, S.dateDay, signed[2]);
    setText(form, S.dateYear, signed[3]);
  }

  // Regenerate appearances so viewers that honor them show the values; fields
  // stay editable so the firm can complete Section III / sign 25A afterwards.
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  form.updateFieldAppearances(helv);
  return doc.save();
}

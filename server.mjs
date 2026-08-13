// Intake server: serves the veteran-facing form and relays submissions.
// The Mailgun key lives only in .env on the server — it must never reach the
// browser, which is the whole reason this server exists instead of a pure
// static page.
import express from 'express';
import dotenv from 'dotenv';
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { fill2122a } from './lib/fill-2122a.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(ROOT, '.env') });

const {
  MAILGUN_API_KEY,
  MAILGUN_DOMAIN,
  MAIL_TO,
  MAIL_FROM,
  PORT = 3000,
  DEV_ROUTES,
} = process.env;

const firm = JSON.parse(readFileSync(path.join(ROOT, 'config', 'firm.json'), 'utf8'));

const app = express();
app.use(express.json({ limit: '2mb' })); // signature PNG rides in the JSON body
app.use(express.static(path.join(ROOT, 'public')));

const digits = (s) => String(s ?? '').replace(/\D/g, '');

function validate(body) {
  const v = body?.veteran ?? {};
  const errors = [];
  if (!v.firstName?.trim()) errors.push('First name is required.');
  if (!v.lastName?.trim()) errors.push('Last name is required.');
  if (digits(v.ssn).length !== 9) errors.push('SSN must be 9 digits.');
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(v.dob ?? '')) errors.push('Date of birth must be MM/DD/YYYY.');
  if (!v.branch) errors.push('Branch of service is required.');
  if (!v.street?.trim()) errors.push('Street address is required.');
  if (!v.city?.trim()) errors.push('City is required.');
  if (!v.state?.trim()) errors.push('State is required.');
  if (digits(v.zip).length < 5) errors.push('ZIP code is required.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email ?? '')) errors.push('A valid email address is required.');
  const sig = String(body?.signaturePng ?? '');
  if (!sig.startsWith('data:image/png;base64,')) {
    errors.push('Signature is required.');
  } else {
    // pdf-lib's PNG parser can spin forever on malformed bytes, which would
    // wedge the whole event loop — reject anything pngjs can't decode.
    try {
      const buf = Buffer.from(sig.slice('data:image/png;base64,'.length), 'base64');
      if (buf.length > 512 * 1024) throw new Error('too large');
      PNG.sync.read(buf);
    } catch {
      errors.push('The signature image is invalid. Please clear the pad and sign again.');
    }
  }
  return errors;
}

async function emailPdf(pdfBytes, veteran) {
  const name = `${veteran.lastName}, ${veteran.firstName}`.trim();
  const today = new Date().toISOString().slice(0, 10);
  const filename = `VA-21-22a_${(veteran.lastName || 'veteran').replace(/\W/g, '')}_${today}.pdf`;

  const fd = new FormData();
  fd.append('from', MAIL_FROM);
  fd.append('to', MAIL_TO);
  fd.append('subject', `New signed 21-22a — ${name}`);
  fd.append(
    'text',
    [
      `A veteran completed the 21-22a intake form.`,
      ``,
      `Name: ${name}`,
      `SSN: ***-**-${digits(veteran.ssn).slice(5)}`,
      `Email: ${veteran.email}`,
      `Phone: ${veteran.phone || '(not provided)'}`,
      ``,
      `The signed form is attached. Section III (representative) and the`,
      `25A signature still need to be completed by the firm before filing.`,
    ].join('\n')
  );
  fd.append('attachment', new Blob([pdfBytes], { type: 'application/pdf' }), filename);

  const res = await fetch(`https://api.mailgun.net/v3/${MAILGUN_DOMAIN}/messages`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`api:${MAILGUN_API_KEY}`).toString('base64') },
    body: fd,
  });
  const bodyText = await res.text();
  if (!res.ok) throw new Error(`Mailgun ${res.status}: ${bodyText}`);
  return JSON.parse(bodyText);
}

app.post('/api/submit', async (req, res) => {
  try {
    if (req.body?.website) return res.json({ ok: true }); // honeypot: silently drop bots
    const errors = validate(req.body);
    if (errors.length) return res.status(400).json({ ok: false, errors });

    const now = new Date();
    const dateSigned = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}/${now.getFullYear()}`;
    const pdfBytes = await fill2122a({ ...req.body, dateSigned }, firm);

    if (DEV_ROUTES === '1') writeFileSync(path.join(ROOT, 'last-submission.pdf'), pdfBytes);

    const mg = await emailPdf(pdfBytes, req.body.veteran);
    console.log(`submission ok: ${req.body.veteran.lastName} -> ${MAIL_TO} (${mg.id})`);

    // Return the PDF so the veteran can keep a copy; it's their own data.
    res.json({ ok: true, pdf: Buffer.from(pdfBytes).toString('base64') });
  } catch (err) {
    console.error('submit failed:', err.message);
    res.status(500).json({ ok: false, errors: ['Something went wrong sending your form. Please try again or contact the office.'] });
  }
});

if (DEV_ROUTES === '1') {
  app.get('/dev/last.pdf', (_req, res) => res.sendFile(path.join(ROOT, 'last-submission.pdf')));

  // Same fill as /api/submit but no email — for testing display logic without
  // spending Mailgun sends or spamming the intake inbox.
  app.post('/dev/fill', async (req, res) => {
    try {
      const errors = validate(req.body);
      if (errors.length) return res.status(400).json({ ok: false, errors });
      const pdfBytes = await fill2122a({ ...req.body, dateSigned: req.body.dateSigned ?? '01/01/2026' }, firm);
      const out = path.join(ROOT, 'sample-filled-2122a.pdf');
      writeFileSync(out, pdfBytes);
      res.json({ ok: true, wrote: out });
    } catch (err) {
      res.status(500).json({ ok: false, errors: [err.message] });
    }
  });
}

app.get('/health', (_req, res) => res.json({ ok: true }));

app.listen(Number(PORT), () => console.log(`21-22a intake listening on http://localhost:${PORT}`));

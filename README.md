# VA 21-22a Intake

A veteran-facing intake page that fills the official **VA Form 21-22a**
(Appointment of Individual as Claimant's Representative, JUL 2023 revision)
from a short web form, stamps the veteran's drawn signature on Item 23A,
and emails the signed PDF to the office via Mailgun.

## How it works

- `public/` — the form the veteran sees (dark-navy theme). Collects Section I
  identity info, branch of service, the three optional Section IV
  authorizations, and a drawn signature. No PDF logic in the browser.
- `server.mjs` — Express server. Serves the page and handles `POST /api/submit`:
  validates, fills the PDF, emails it, and returns the PDF so the veteran can
  download a copy. The Mailgun key lives only here (`.env`), never in the page.
- `lib/pdf-map.mjs` — field names for the 21-22a, verified by coordinate-matching
  widgets against printed labels. Notable traps documented there (the PDF's
  "Veterans_Service_Number[0]" is actually the VA File Number box).
- `lib/fill-2122a.mjs` — the fill: Section I from the veteran's answers,
  Section III from `config/firm.json`, Section IV only where the veteran
  consented, signature image + date on 23A/23B. Fields are left editable so the
  firm can complete Section III and sign 25A before filing.

## Run locally

```bash
npm install
npm start          # http://localhost:3000
```

`.env` (gitignored) needs `MAILGUN_API_KEY`, `MAILGUN_DOMAIN`, `MAIL_TO`,
`MAIL_FROM`. See `.env.example`. With `DEV_ROUTES=1`, the last generated PDF is
written to `last-submission.pdf` and served at `/dev/last.pdf` — never enable
in production.

## Before going live

1. **Rotate the Mailgun API key** (Mailgun → Settings → API keys) and put the
   new one in `.env` — the current one was exposed during setup.
2. **Verify `mg.vachampion.com`** in Mailgun (add its DNS records), then set
   `MAILGUN_DOMAIN=mg.vachampion.com` and a matching `MAIL_FROM`. Until then it
   sends from the verified `lexsora.us`.
3. **Complete `config/firm.json`** — the representative's name, address, phone,
   and accreditation type prefill Section III. Blanks are left empty on the PDF.
4. Deploy the whole folder to any Node host (Render, Railway, Fly.io — it's a
   single `npm start` app). Set the `.env` values as host environment variables.
   HTTPS is mandatory: submissions carry SSNs.
5. Item 25A (representative signature) is intentionally left for the firm.

## Verification scripts

- `scripts/inspect-pdf.mjs <pdf>` — list AcroForm fields.
- `scripts/dump-widgets.mjs <pdf> <out.json>` — widget rects per field.
- `scripts/extract-text.mjs <pdf> <out.json>` — printed labels with coordinates.
- `scripts/verify-filled.mjs <pdf>` — read back a filled PDF's field values.

# VetStation

A responsive, three-language website for Dr. Hakam Abu Hwaij’s veterinary home visits. Hebrew is the default; Arabic and English are available in the header. The site is built with Vite, TypeScript, and CSS.

The homepage explains home visits and services, introduces Dr. Hakam, shows the supplied car illustration, answers common questions, and links directly to the phone, WhatsApp, email, and Instagram. WhatsApp opens with a short booking question in the selected website language. The contact form saves inquiries in PostgreSQL; Redis limits repeated submissions. The private owner inbox is at `/admin`. An inquiry does not confirm an appointment or provide emergency care. The doctor film starts when it comes into view and uses the five selected photos in a smooth 60 fps sequence. The hero clinic footage is unchanged.

The owner workspace at `/admin` is a phone-first installable app (PWA) in Hebrew, Arabic, and English. Dr. Hakam signs in once per device; an HttpOnly session cookie keeps him signed in for 180 days. Sections: **Today** (money outstanding and paid this month), **Cases** (each case glows red while a payment is open or none was requested yet, and green once paid; **+** adds a case), **Requests** (website inquiries, which become a case in one tap), **Payments** (monthly ledger and CSV), and **More** (phone alerts, connection status, language, sign-out). From a case, **Request payment** takes an amount and a note. The server creates a Grow payment link, Grow texts it to the customer, and an optional WhatsApp template also sends it. When Grow reports the payment, the case turns green, an in-app notification and a phone push alert appear, and Dr. Hakam gets a WhatsApp or SMS message. Payments made outside the link can be marked paid by hand. The app's payment confirmation is not a tax invoice.

## Run locally

```bash
npm install --legacy-peer-deps
npm run dev
```

Open the URL printed by Vite, normally `http://127.0.0.1:5173/`.
The development server previews the design. To run the form locally, provide PostgreSQL and Redis URLs and a 32+ character owner password (see `.env.example`), run `npm run build`, then `node server/index.mjs`.

## Verify

```bash
npm test
npm run lint
npm run build
npm run preview
```

The browser checks and screenshots are recorded in [homepage QA](docs/homepage-qa.md) and `output/playwright/`.

## Production

The Dockerfile builds the site and runs the Node server. Set `DATABASE_URL`, `REDIS_URL`, `INQUIRY_ADMIN_USER`, and `INQUIRY_ADMIN_PASSWORD` as Railway service variables. The server creates and updates the inquiries table at startup and removes inquiries after `INQUIRY_RETENTION_DAYS` (default 90). Check `/api/health` for database and Redis connectivity. The owner inbox can search and filter inquiries, mark progress, set private notes and follow-up dates, contact owners, export a CSV, and delete records. Keep its password private; the public site has no dashboard link.

To enable payment requests, set the Grow variables in `.env.example` (create-link URL, user ID, page code, API key, VAT type). Until they are set, the app explains that Grow isn't connected and takes no payment. WhatsApp (Meta Cloud API with approved templates) and Twilio SMS are optional extra channels. **More → Connections** shows which channels are live. `PAYMENT_TERMS_URL` is optional; when set, customers must accept the terms before paying. Set a retention policy for payment and accounting records.

## Release review

Confirm the operator/business identity, Dr. Hakam’s licence and experience statement, permission to publish the supplied photos/logo/car artwork, and local veterinary advertising and privacy requirements. See [launch legal review](docs/launch-legal-review.md) and [asset provenance](docs/asset-provenance.md).

Project working instructions are in [AGENTS.md](AGENTS.md); durable requirements are in [project memory](docs/project-memory.md).

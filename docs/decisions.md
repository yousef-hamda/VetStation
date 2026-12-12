# Decisions needed before implementation

| Decision | Why it matters | Status |
| --- | --- | --- |
| Brand, mobile service areas, services, and direct contacts | Defines public content and contact options. | Confirmed by user; current availability and any rates remain open. |
| Primary audience and first-release modules | Sets scope and delivery order. | Open |
| Languages and text direction | Affects layout, content, forms, and notifications. | Confirmed: Hebrew default; Arabic and English; Hebrew and Arabic RTL. |
| Appointment requests vs instant confirmation | Changes scheduling and staff workflows. | Open |
| Staff roles and who may see or edit clinical records | Defines authorization and audit rules. | Open |
| Existing practice-management system and required integrations | Avoids duplicate records and conflicting schedules. | Open |
| Online payment flow | Determines provider and accounting workflow. | Confirmed by user: admin-issued one-time charge link; card, Apple Pay, Google Pay; customer receipt; veterinarian WhatsApp notice. Grow integration choice is recorded below. Tax receipt format, VAT status, and retention policy remain open with the clinic. |
| Hosting, database, email/SMS, and file storage providers | Determines infrastructure and environment variables. | Open |
| Applicable privacy, retention, and consent requirements | Determines handling of personal and clinical data. | Open |

## Payment requests recorded 2026-11-07

- **Confirmed by user:** Admin enters an owner name, today's date by default, charge description, and amount; the owner receives a shareable link that shows those details and accepts card, Apple Pay, and Google Pay; after provider confirmation the owner can download a receipt and the veterinarian receives a WhatsApp receipt.
- **Implementation choice:** Use Grow hosted one-time payment links because Grow documents Israeli merchant payment links with card, Apple Pay, Google Pay, and server callbacks. The VetStation backend creates links and treats only a verified Grow server callback as paid. Never collect or store card details in VetStation.
- **Release blocked on clinic setup:** Grow merchant onboarding, production identifiers/API key and API URLs, VAT status, webhook enablement and production approval, Apple Pay domain verification, WhatsApp Business credentials plus an approved receipt template, clinic-approved payment terms with legal business identity/address, cancellation/refund and age policies, and the accounting/privacy retention policy. The payment page requires customer acceptance of the terms. Grow also requires an Israeli mobile number and a two-part customer name, so the form collects the owner mobile number and validates first and last name.
- **Receipt distinction:** The app provides a downloadable/printable payment confirmation and displays Grow's official receipt link when the invoice callback is enabled. The app confirmation is not a tax invoice or official fiscal receipt.

Suggested technical direction after scope is confirmed: TypeScript, a server-rendered React framework, PostgreSQL, a migration-based ORM, and provider-backed authentication. Record the selected versions and providers here before adding application code.

## Mobile admin, cases and payment flow recorded 2026-12-12

- **Confirmed by user:** The admin uses `/admin` on his phone as an installed app, stays signed in without re-entering the password, and sees a list of active cases. **+** adds a case to the database. Tapping a case shows **Request payment** (amount + notes); sending automatically delivers a Grow payment link to the customer by SMS/WhatsApp. Paid cases glow green, unpaid cases red. When a customer pays, Dr. Hakam gets an in-app notification plus a WhatsApp or SMS message, and the case turns green. The user asked for the admin to be rebuilt from scratch with more features.
- **Implementation:** Cookie sessions (HttpOnly, SameSite=Lax, Secure on HTTPS, 180-day rolling expiry, invalidated when the admin password changes, "sign out everywhere"). State-changing admin calls require an `X-VetStation-Admin` header (CSRF guard); logins are limited to 10 per IP per 15 minutes. Grow `createPaymentLink` with `sendingMode=1` lets Grow text the link itself. WhatsApp Cloud API templates and Twilio SMS are optional channels. Web push uses VAPID keys generated once and stored in `app_settings`. A case is green when it has at least one paid request and none open; it is red otherwise. Cancelled requests that are later paid are still recorded.
- **Changed:** Payment terms acceptance is now optional (`PAYMENT_TERMS_URL`), so creating links is no longer blocked on it. The earlier case-less payment form was replaced by case-based requests.
- **Still open with the clinic:** Grow API identifiers and production approval, VAT type, WhatsApp Business setup and templates, payment/accounting record retention, approved payment terms.

## Homepage decisions recorded 2026-11-06

- **Confirmed by user:** Use the VetStation logo from the WhatsApp image in Downloads. Use an elegant, lighter version of its pink theme; include dog and cat veterinary imagery, tasteful motion, complete homepage interactions, and local run instructions.
- **Implementation choice for the homepage:** Vite, TypeScript, and CSS provide a local static site without committing to the future operations platform stack. The request tool copies a message locally and clearly does not send or book an appointment.
- **Superseded:** Contact channels, service area, services, and languages were supplied in the later deployment brief below. Direct contact actions now replace the copy-only form.

## Homepage visual revision recorded 2026-11-06

- **Confirmed by user:** The first design felt too feminine. Use the three newly supplied photos of the male vet, replace the opening photo with a video, strengthen the lines and styling, and add creative but usable scroll animation.
- **Initial implementation, superseded by the revision below:** The first redesign used a silent photo montage in a dark hero, plus a scroll progress line and image reveals.
- **Confirmed by user (revision):** The animated photo film felt laggy. Keep smooth motion in each vet photo, add calm music, and move this film into “Meet Dr. Hakam.” The opening needs a different video showing dogs and cats at veterinary stations, placed on the right without a visible frame. Make the opening light and elegant.
- **Implementation direction at that stage, superseded below:** Use genuine clinic footage in the light hero and a smooth photo film in the doctor section, with controllable playback and reduced-motion support.

## Deployment-content revision recorded 2026-11-06

- **Confirmed by user:** Direct phone +972 58-445-8008, email vets.station@gmail.com, and the supplied Instagram link; home visits in Jerusalem, Haifa, and elsewhere by arrangement; more than five years of experience; grooming, vaccinations, and medical care topics. No fixed clinic. Hebrew default plus Arabic and English, with correct RTL. Use the supplied branded Hyundai car illustration and three new animal-care photos. Keep the hero video unchanged. The doctor film must use two Hakam photos and the three animal-care photos in an interleaved order; exclude the photo used near visit preparation and remove the adjacent doctor photo.
- **Implementation:** Direct contact links and icons, translated site and legal notices, compact services, home-visit process, car illustration, and silent five-photo doctor film.
- **Legal constraint:** The user requested music on by default. The current veterinary advertising regulations prohibit an advertisement with a tune or melody. The public build therefore omits music and audio controls pending local legal clearance. See `launch-legal-review.md`.
- **Release facts still needed:** Registered operator identity, licence/experience verification, media-use permission, inquiry retention, physical service accessibility arrangements, production host/domain and advertising review.

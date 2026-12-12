# Architecture baseline

The live website currently uses Vite/TypeScript static assets, a Node HTTP server, PostgreSQL, and Redis on Railway. The admin app (`/admin`, installable PWA with service worker `admin-sw.js`) uses server-side cookie sessions stored hashed in `admin_sessions`. The public site remains static; private data and payment operations live behind Node API routes. Payments use Grow-hosted checkout so VetStation never handles card numbers.

## Boundaries

- **Public content:** services, team, hours, location, and contact information.
- **Identity and permissions:** owner and staff accounts, sessions, roles, and per-record authorization.
- **Scheduling:** availability, appointments, status transitions, and reminders.
- **Clinical:** pets, encounters, observations, treatment, and attachments.
- **Operations:** billing, inventory, reporting, and settings where needed.
- **Cases:** `cases` holds the customer, mobile number, pet, area, notes, message language, and active/closed status; it can link back to the website inquiry it came from. `notifications` and `push_subscriptions` drive in-app and phone alerts.
- **Billing:** `payment_requests` (linked to a case) records the owner, issue date, description, whole-ILS amount, status, provider references, and official receipt URL. Share tokens are high-entropy bearer secrets. The server marks a request paid only after a matching Grow server callback is acknowledged. WhatsApp Business sends a receipt URL using an approved template; missing notification credentials must not alter payment status.

Keep authorization and validation on the server. Record changes to clinical data and access to sensitive records in an audit log. Prefer reversible database migrations and separate development, staging, and production environments.

## Candidate data entities

`Clinic`, `Location`, `User`, `StaffMembership`, `OwnerProfile`, `Pet`, `Service`, `AvailabilityRule`, `Appointment`, `Encounter`, `ClinicalNote`, `Attachment`, `Invoice`, `Payment`, `Notification`, and `AuditEvent`.

These are candidate entities, not a final schema. In particular, determine whether pet ownership can be shared, whether appointments are requests or instant bookings, and whether billing or medical records live in another system.

## Delivery gates

Before launch, verify role permissions, booking conflicts, timezone handling, backups and restore, accessibility, privacy text, and the real contact and emergency details.

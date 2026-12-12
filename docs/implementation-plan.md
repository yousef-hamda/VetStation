# Implementation plan

This plan begins after the project decisions are confirmed. Each phase should have a deployable, reviewable result.

The public website and inquiry inbox are implemented with Vite, TypeScript, Node, PostgreSQL, and Redis. Payment request foundations are implemented against Grow's documented server API, but production payment activation remains gated on merchant onboarding and clinic-owned settings.

1. **Application scaffold:** choose framework and package manager; add formatting, linting, type checks, test tooling, CI, and environment validation.
2. **Design foundation:** brand assets, responsive layout, accessible components, language support, and content structure.
3. **Public site:** services, team, clinic details, contact, policies, and search metadata.
4. **Identity and data:** database schema, migrations, account flows, staff roles, and audit events.
5. **Scheduling:** availability, booking workflow, staff calendar, reminders, and timezone and conflict tests.
6. **Care workflows:** pets, visits, clinical notes, attachments, and owner-visible information according to approved permissions.
7. **Billing (confirmed):** admin-created one-time payment requests, hosted checkout, provider callback confirmation, owner receipt, official receipt link, and WhatsApp notice. Before activation: Grow production approval and Apple Pay domain verification, WhatsApp template setup, clinic VAT choice, accounting/privacy retention policy, and end-to-end sandbox/live-provider review.
8. **Optional operations:** inventory, other integrations, and reporting as selected for the release.
9. **Launch:** staging review, security and accessibility checks, backup restore test, monitoring, production configuration, and handover documentation.

Do not use real clinic or patient data in development fixtures.

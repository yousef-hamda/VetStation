# Mobile admin, cases and payments — QA 2026-12-12

Local run: built `dist`, Node server, PostgreSQL 15 and Redis, with a mock Grow/WhatsApp/Twilio server. Real Grow, Meta, and Twilio calls were not made, because the clinic credentials are not configured yet. Web push was delivered through the real Google FCM service.

## API (scripted, 49 checks passed)
- Auth: unauthenticated 401. Wrong password 401. Missing `X-VetStation-Admin` header 403, with and without a cookie. Session cookie is `HttpOnly; SameSite=Lax; Max-Age=15552000`, with `Secure` on a non-localhost host. Logout and "sign out everywhere" end the session. Login is rate limited (observed after repeated test logins).
- Cases: name must be two words. Phone is normalized to `05XXXXXXXX` (`+972 50-…` accepted). Create, edit, close/reopen, search, and filters (active/unpaid/paid/closed) work. Delete is blocked (409) when a case has a paid request.
- Payments: invalid amount 422. A Grow error returns 502 and leaves no row. A created link sends `sendingMode=1` with an ASCII-safe message. Delivery records `growSms`/`whatsapp`/`sms`. The case moves none → red → green. The Grow callback is checked for status, amount, and `cField1`; a wrong amount is ignored. A duplicate callback creates no duplicate notification. Manual mark-paid (cash/bit/transfer/card/other) works and a second attempt returns 409. Cancel works. Ledger totals and CSV work.
- Alerts: the paid notification is created once. Hakam's WhatsApp template (customer, amount, description, receipt) is sent once. Without WhatsApp, Twilio SMS reaches the customer and Hakam. The push key and subscription are stored; a test push and a payment push were displayed by the service worker, and the payment push deep-links to the case.
- Website inquiry → notification → case from inquiry, which marks the inquiry contacted and links it.
- Migration: the server booted against the previous payment schema (status check without `cancelled`, old WhatsApp columns) and kept existing rows; a second boot was clean. DATE columns are returned as `YYYY-MM-DD` (fixed an off-by-one day).

## Browser (Playwright, 390×844 and 1280–1366 wide; Hebrew, Arabic, English)
- Login → Today → **+** → case form validation → payment sheet (amount chips, digits only) → sent sheet with WhatsApp/SMS/copy.
- A simulated customer payment while the case was open turned the lamp green live, showed a toast, and raised the bell count.
- Requests (save note and follow-up, open case from request), Payments (month, filters), More (connections, push on/off/test, install hint).
- Deep link `/admin?case=…`. Reload keeps the user signed in; an invalid session returns to login. No horizontal overflow; RTL and LTR correct. Desktop shows a side rail and centered dialogs.
- The Grow-missing state disables sending and explains the cause.
- Screenshots: `output/playwright/admin-*.png`, `payment-page-mobile.png`, `receipt-page-mobile.png`.

## Not verifiable locally
- Real Grow request/response field names (`data.url`, callback `statusCode=2`, `sum`, `transactionId`) follow Grow's API as implemented, but need one live sandbox payment to confirm. The server logs callback field names to help.
- Real WhatsApp template approval and delivery; iPhone push requires the app to be added to the Home Screen (iOS 16.4+).

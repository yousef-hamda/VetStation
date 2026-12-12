import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import pg from 'pg';
import { createClient } from 'redis';
import { generateVAPIDKeys, sendNotification, setVapidDetails } from 'web-push';

const { Pool, types } = pg;
// Return DATE columns as 'YYYY-MM-DD' strings instead of local-midnight Date objects (avoids off-by-one days).
types.setTypeParser(1082, (value) => value);
const env = process.env;
const port = Number(env.PORT ?? 3000);
const isProduction = env.NODE_ENV === 'production';
const retentionDays = Number(env.INQUIRY_RETENTION_DAYS ?? 90);
const adminUser = env.INQUIRY_ADMIN_USER;
const adminPassword = env.INQUIRY_ADMIN_PASSWORD;
const publicBaseUrl = (env.PUBLIC_BASE_URL ?? 'https://vetstation.net').replace(/\/+$/, '');
const sessionDays = 180;
const sessionCookie = 'vs_admin';

const grow = {
  createUrl: env.GROW_CREATE_PAYMENT_LINK_URL,
  approveUrl: env.GROW_APPROVE_TRANSACTION_URL,
  userId: env.GROW_USER_ID,
  pageCode: env.GROW_PAGE_CODE,
  apiKey: env.GROW_API_KEY,
  vatType: env.GROW_VAT_TYPE,
  sendSms: env.GROW_SEND_SMS !== '0',
  // 1 card, 6 bit, 13 Apple Pay, 14 Google Pay (Grow transactionType ids). Enable only methods active on the Grow page.
  methods: (env.GROW_PAYMENT_METHODS ?? '1,13,14').split(',').map((v) => v.trim()).filter((v) => /^\d{1,2}$/.test(v)),
};
const whatsapp = {
  phoneId: env.WHATSAPP_PHONE_NUMBER_ID,
  token: env.WHATSAPP_ACCESS_TOKEN,
  version: env.WHATSAPP_GRAPH_API_VERSION ?? 'v23.0',
  customerTemplate: env.WHATSAPP_CUSTOMER_TEMPLATE,
  customerLanguage: env.WHATSAPP_CUSTOMER_TEMPLATE_LANGUAGE ?? 'he',
  // Languages the customer template is approved in (e.g. "he,ar,en"); the case language is used when listed.
  customerLanguages: (env.WHATSAPP_CUSTOMER_TEMPLATE_LANGUAGES ?? env.WHATSAPP_CUSTOMER_TEMPLATE_LANGUAGE ?? 'he').split(',').map((v) => v.trim()).filter(Boolean),
  vetTemplate: env.WHATSAPP_VET_TEMPLATE,
  vetLanguage: env.WHATSAPP_VET_TEMPLATE_LANGUAGE ?? 'he',
};
const twilio = { sid: env.TWILIO_ACCOUNT_SID, token: env.TWILIO_AUTH_TOKEN, from: env.TWILIO_FROM };
const vetPhone = env.VET_NOTIFY_PHONE ?? '+972584458008';
const paymentTermsUrl = env.PAYMENT_TERMS_URL?.startsWith('https://') ? env.PAYMENT_TERMS_URL : null;

const growReady = () => Boolean(grow.createUrl && grow.userId && grow.pageCode && ['1', '3'].includes(grow.vatType));
const whatsappReady = () => Boolean(whatsapp.phoneId && whatsapp.token);
const twilioReady = () => Boolean(twilio.sid && twilio.token && twilio.from);

if (!env.DATABASE_URL || !env.REDIS_URL) throw new Error('DATABASE_URL and REDIS_URL are required.');
if (!adminUser || !adminPassword || adminPassword.length < 32) throw new Error('Set an owner inbox username and a random password of at least 32 characters.');
if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 365) throw new Error('INQUIRY_RETENTION_DAYS must be between 1 and 365.');

const pool = new Pool({ connectionString: env.DATABASE_URL, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 8_000 });
const redis = createClient({ url: env.REDIS_URL, socket: { connectTimeout: 8_000, reconnectStrategy: (retries) => Math.min(retries * 250, 3_000) } });
redis.on('error', (error) => console.error('Redis connection error:', error.message));
await redis.connect();

// ---------- Schema ----------
await pool.query(`CREATE TABLE IF NOT EXISTS inquiries (
  id UUID PRIMARY KEY,
  customer_name VARCHAR(100) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  pet_name VARCHAR(100) NOT NULL,
  pet_type VARCHAR(12) NOT NULL CHECK (pet_type IN ('dog', 'cat', 'other')),
  area VARCHAR(120) NOT NULL,
  service VARCHAR(20) NOT NULL CHECK (service IN ('grooming', 'vaccinations', 'medical', 'other')),
  message VARCHAR(1000) NOT NULL,
  language VARCHAR(2) NOT NULL CHECK (language IN ('he', 'ar', 'en')),
  status VARCHAR(12) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  consent_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`);
await pool.query("ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS internal_note TEXT NOT NULL DEFAULT ''");
await pool.query('ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS follow_up_at DATE');
await pool.query('ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS contacted_at TIMESTAMPTZ');
await pool.query('CREATE INDEX IF NOT EXISTS inquiries_created_at_idx ON inquiries (created_at DESC)');
await pool.query('CREATE INDEX IF NOT EXISTS inquiries_status_idx ON inquiries (status)');

await pool.query(`CREATE TABLE IF NOT EXISTS cases (
  id UUID PRIMARY KEY,
  customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(16) NOT NULL,
  pet_name VARCHAR(100) NOT NULL DEFAULT '',
  pet_type VARCHAR(12) NOT NULL DEFAULT 'other' CHECK (pet_type IN ('dog', 'cat', 'other')),
  area VARCHAR(120) NOT NULL DEFAULT '',
  notes VARCHAR(2000) NOT NULL DEFAULT '',
  language VARCHAR(2) NOT NULL DEFAULT 'he' CHECK (language IN ('he', 'ar', 'en')),
  status VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  inquiry_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
)`);
await pool.query('CREATE INDEX IF NOT EXISTS cases_status_updated_idx ON cases (status, updated_at DESC)');

await pool.query(`CREATE TABLE IF NOT EXISTS payment_requests (
  id UUID PRIMARY KEY,
  public_token_hash CHAR(64) NOT NULL UNIQUE,
  public_token VARCHAR(60) NOT NULL UNIQUE,
  webhook_token CHAR(43) NOT NULL UNIQUE,
  customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(32) NOT NULL,
  issue_date DATE NOT NULL,
  description VARCHAR(500) NOT NULL,
  amount_ils INTEGER NOT NULL CHECK (amount_ils > 0 AND amount_ils <= 2000000),
  status VARCHAR(12) NOT NULL DEFAULT 'pending',
  grow_payment_url TEXT NOT NULL,
  grow_process_id VARCHAR(80),
  grow_process_token VARCHAR(120),
  transaction_id VARCHAR(100),
  reference_number VARCHAR(100),
  payment_method VARCHAR(80),
  paid_at TIMESTAMPTZ,
  official_receipt_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`);
for (const column of [
  'public_token VARCHAR(60)', 'case_id UUID REFERENCES cases(id) ON DELETE SET NULL', "notes VARCHAR(500) NOT NULL DEFAULT ''",
  "delivery JSONB NOT NULL DEFAULT '{}'::jsonb", "paid_source VARCHAR(10)", 'cancelled_at TIMESTAMPTZ',
  'vet_notified_at TIMESTAMPTZ', 'vet_notify_attempt_at TIMESTAMPTZ', 'vet_notify_attempts INTEGER NOT NULL DEFAULT 0',
]) await pool.query(`ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS ${column}`);
await pool.query('ALTER TABLE payment_requests DROP CONSTRAINT IF EXISTS payment_requests_status_check');
await pool.query("ALTER TABLE payment_requests ADD CONSTRAINT payment_requests_status_check CHECK (status IN ('pending', 'paid', 'failed', 'cancelled'))");
await pool.query('CREATE INDEX IF NOT EXISTS payment_requests_created_at_idx ON payment_requests (created_at DESC)');
await pool.query('CREATE INDEX IF NOT EXISTS payment_requests_case_idx ON payment_requests (case_id)');

await pool.query(`CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY,
  kind VARCHAR(20) NOT NULL,
  case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
  payment_id UUID REFERENCES payment_requests(id) ON DELETE CASCADE,
  customer_name VARCHAR(120) NOT NULL DEFAULT '',
  amount_ils INTEGER,
  detail VARCHAR(300) NOT NULL DEFAULT '',
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`);
await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS notifications_payment_kind_idx ON notifications (payment_id, kind) WHERE payment_id IS NOT NULL');
await pool.query('CREATE INDEX IF NOT EXISTS notifications_created_idx ON notifications (created_at DESC)');

await pool.query(`CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  credential_fp CHAR(64) NOT NULL,
  device VARCHAR(160) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
)`);
await pool.query(`CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  device VARCHAR(160) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`);
await pool.query('CREATE TABLE IF NOT EXISTS app_settings (key VARCHAR(60) PRIMARY KEY, value TEXT NOT NULL)');

// ---------- Web push keys (generated once, stored in the database unless provided) ----------
async function loadVapid() {
  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };
  const stored = await pool.query("SELECT value FROM app_settings WHERE key='vapid'");
  if (stored.rowCount) return JSON.parse(stored.rows[0].value);
  const keys = generateVAPIDKeys();
  await pool.query("INSERT INTO app_settings (key, value) VALUES ('vapid', $1) ON CONFLICT (key) DO NOTHING", [JSON.stringify(keys)]);
  return JSON.parse((await pool.query("SELECT value FROM app_settings WHERE key='vapid'")).rows[0].value);
}
const vapid = await loadVapid();
setVapidDetails(env.PUSH_CONTACT ?? 'mailto:vets.station@gmail.com', vapid.publicKey, vapid.privateKey);

// ---------- Retention ----------
async function purgeOldData() {
  await pool.query("DELETE FROM inquiries WHERE created_at < NOW() - ($1 * INTERVAL '1 day')", [retentionDays]);
  await pool.query('DELETE FROM admin_sessions WHERE expires_at < NOW()');
  await pool.query("DELETE FROM notifications WHERE created_at < NOW() - INTERVAL '180 days'");
}
await purgeOldData();
setInterval(() => { void purgeOldData().catch((error) => console.error('Retention cleanup failed:', error.message)); }, 24 * 60 * 60 * 1000).unref();

// ---------- Helpers ----------
const distRoot = resolve('dist');
const mimeTypes = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.ico': 'image/x-icon', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.mp4': 'video/mp4', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2' };

function json(res, status, value, headers = {}) {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}
function fail(status, message) { return Object.assign(new Error(message), { status }); }
function cleanString(value, max) {
  return typeof value === 'string' ? value.normalize('NFKC').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
}
function cleanLine(value, max) { return cleanString(value, max).replace(/\s+/g, ' '); }
/** Grow rejects special characters, so provider-bound text keeps only letters, digits, spaces and basic punctuation. */
function growText(value, max) { return String(value ?? '').normalize('NFKC').replace(/[^\p{L}\p{N} .,-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
function tokenHash(value) { return createHash('sha256').update(value).digest('hex'); }
function israeliMobile(value) {
  let digits = String(value ?? '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+972')) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith('972')) digits = `0${digits.slice(3)}`;
  return /^05\d{8}$/.test(digits) ? digits : null;
}
function internationalPhone(local) { return `972${local.slice(1)}`; }
function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}
function israelToday() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
const isUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
function payLink(row) { return `${publicBaseUrl}/pay/${row.public_token}`; }
function shekels(amount) { return `${amount} ₪`; }

async function readBody(req, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw fail(413, 'Request is too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
async function readJson(req, maxBytes = 8_192) {
  const raw = await readBody(req, maxBytes);
  try { return JSON.parse(raw || '{}'); } catch { throw fail(400, 'Invalid request body.'); }
}
async function readGrowCallback(req) {
  const raw = await readBody(req, 32_768);
  try { return JSON.parse(raw); } catch {}
  const params = new URLSearchParams(raw);
  const body = {};
  const data = {};
  for (const [key, value] of params) {
    const match = /^data\[([^\]]+)\]$/.exec(key);
    if (match) data[match[1]] = value; else body[key] = value;
  }
  if (Object.keys(data).length) body.data = data;
  return body;
}
function clientIp(req) {
  const forwarded = req.headers['cf-connecting-ip'] ?? req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? 'unknown';
  return String(forwarded).split(',')[0].trim();
}
async function rateLimit(req, bucket, limit, windowSeconds) {
  const key = `vetstation:${bucket}:${tokenHash(clientIp(req))}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, windowSeconds);
  return count <= limit;
}

// ---------- Admin sessions (long-lived, HttpOnly cookie) ----------
const credentialFp = tokenHash(`${adminUser}\u0000${adminPassword}`);
function parseCookies(req) {
  const result = {};
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const index = part.indexOf('=');
    if (index > 0) result[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return result;
}
function secureRequest(req) {
  const host = String(req.headers.host ?? '');
  return !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}
function sessionCookieHeader(req, token, maxAge) {
  return `${sessionCookie}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secureRequest(req) ? '; Secure' : ''}`;
}
function credentialsMatch(username, password) {
  const a = createHash('sha256').update(String(username)).digest();
  const b = createHash('sha256').update(String(password)).digest();
  const userOk = timingSafeEqual(a, createHash('sha256').update(adminUser).digest());
  const passOk = timingSafeEqual(b, createHash('sha256').update(adminPassword).digest());
  return userOk && passOk;
}
async function currentSession(req) {
  const token = parseCookies(req)[sessionCookie];
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const hash = tokenHash(token);
  const result = await pool.query('SELECT token_hash, credential_fp, last_seen_at FROM admin_sessions WHERE token_hash=$1 AND expires_at > NOW()', [hash]);
  if (!result.rowCount || result.rows[0].credential_fp !== credentialFp) return null;
  if (Date.now() - new Date(result.rows[0].last_seen_at).getTime() > 6 * 60 * 60 * 1000) {
    await pool.query(`UPDATE admin_sessions SET last_seen_at=NOW(), expires_at=NOW() + INTERVAL '${sessionDays} days' WHERE token_hash=$1`, [hash]);
  }
  return { hash, token };
}
function deviceLabel(req) { return cleanLine(req.headers['user-agent'], 160); }

// ---------- Outbound messages ----------
async function whatsappTemplate(to, template, language, parameters) {
  const response = await fetch(`${env.WHATSAPP_API_BASE ?? 'https://graph.facebook.com'}/${encodeURIComponent(whatsapp.version)}/${encodeURIComponent(whatsapp.phoneId)}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${whatsapp.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: to.replace(/\D/g, ''), type: 'template', template: { name: template, language: { code: language }, components: [{ type: 'body', parameters: parameters.map((text) => ({ type: 'text', text: String(text) })) }] } }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`WhatsApp message failed (${response.status}).`);
}
async function twilioSms(to, body) {
  const form = new URLSearchParams({ To: `+${to.replace(/\D/g, '')}`, From: twilio.from, Body: body });
  const response = await fetch(`${env.TWILIO_API_BASE ?? 'https://api.twilio.com'}/2010-04-01/Accounts/${encodeURIComponent(twilio.sid)}/Messages.json`, {
    method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${twilio.sid}:${twilio.token}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form, signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`SMS failed (${response.status}).`);
}
async function pushAll(payload) {
  const subscriptions = await pool.query('SELECT endpoint, p256dh, auth FROM push_subscriptions');
  let delivered = 0;
  await Promise.all(subscriptions.rows.map(async (row) => {
    try {
      await sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, JSON.stringify(payload), { TTL: 86_400, urgency: 'high' });
      delivered++;
    } catch (error) {
      if (error?.statusCode === 404 || error?.statusCode === 410) await pool.query('DELETE FROM push_subscriptions WHERE endpoint=$1', [row.endpoint]);
      else console.error('Push delivery failed:', error?.statusCode ?? error?.message);
    }
  }));
  return delivered;
}
async function addNotification({ kind, caseId = null, paymentId = null, customerName = '', amountIls = null, detail = '' }) {
  const result = await pool.query(`INSERT INTO notifications (id, kind, case_id, payment_id, customer_name, amount_ils, detail)
    VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id`, [randomUUID(), kind, caseId, paymentId, customerName, amountIls, detail.slice(0, 300)]);
  return result.rowCount > 0;
}

/** Sends a paid alert to the vet by WhatsApp or SMS; retried every minute until it succeeds (max 10 attempts). */
async function notifyVetPaid(row) {
  const viaWhatsapp = whatsappReady() && whatsapp.vetTemplate;
  const viaSms = twilioReady();
  if (!viaWhatsapp && !viaSms) return;
  const claim = await pool.query(`UPDATE payment_requests SET vet_notify_attempt_at=NOW(), vet_notify_attempts=vet_notify_attempts+1
    WHERE id=$1 AND status='paid' AND paid_source='grow' AND vet_notified_at IS NULL AND vet_notify_attempts < 10
      AND (vet_notify_attempt_at IS NULL OR vet_notify_attempt_at < NOW() - INTERVAL '1 minute') RETURNING *`, [row.id]);
  if (!claim.rowCount) return;
  const payment = claim.rows[0];
  const receiptUrl = `${publicBaseUrl}/receipt/${payment.public_token}`;
  let sent = false;
  if (viaWhatsapp) {
    try { await whatsappTemplate(vetPhone, whatsapp.vetTemplate, whatsapp.vetLanguage, [payment.customer_name, shekels(payment.amount_ils), payment.description, receiptUrl]); sent = true; }
    catch (error) { console.error('Vet WhatsApp notice failed:', error.message); }
  }
  if (!sent && viaSms) {
    try { await twilioSms(vetPhone, `VetStation: ${payment.customer_name} paid ${payment.amount_ils} ILS (${payment.description}). ${receiptUrl}`); sent = true; }
    catch (error) { console.error('Vet SMS notice failed:', error.message); }
  }
  if (sent) await pool.query('UPDATE payment_requests SET vet_notified_at=NOW() WHERE id=$1', [payment.id]);
}
setInterval(async () => {
  try {
    const pending = await pool.query(`SELECT id FROM payment_requests WHERE status='paid' AND paid_source='grow' AND vet_notified_at IS NULL AND vet_notify_attempts < 10 ORDER BY paid_at LIMIT 10`);
    for (const row of pending.rows) await notifyVetPaid(row);
  } catch (error) { console.error('Vet notice retry failed:', error.message); }
}, 60_000).unref();

async function onPaymentPaid(row) {
  await pool.query('UPDATE cases SET updated_at=NOW() WHERE id=$1', [row.case_id]);
  const fresh = await addNotification({ kind: 'paid', caseId: row.case_id, paymentId: row.id, customerName: row.customer_name, amountIls: row.amount_ils, detail: row.description });
  if (fresh) await pushAll({ title: `₪${row.amount_ils} · ${row.customer_name}`, body: row.description, tag: `paid-${row.id}`, url: row.case_id ? `/admin?case=${row.case_id}` : '/admin?tab=payments' });
  if (row.paid_source === 'grow') await notifyVetPaid(row);
}

// ---------- Grow ----------
async function growPost(endpoint, fields) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value !== undefined && value !== null && value !== '') form.append(key, String(value));
  const headers = { Accept: 'application/json' };
  if (grow.apiKey) headers['X-API-KEY'] = grow.apiKey;
  const response = await fetch(endpoint, { method: 'POST', headers, body: form, signal: AbortSignal.timeout(20_000) });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || String(result.status) !== '1') {
    const reason = cleanLine(typeof result?.err === 'string' ? result.err : result?.err?.message ?? result?.message ?? '', 200);
    throw new Error(`Grow request failed (${response.status})${reason ? `: ${reason}` : ''}`);
  }
  return result;
}
function findPaymentUrl(data) {
  for (const key of ['url', 'paymentLink', 'link', 'paymentUrl', 'shortUrl']) {
    if (typeof data?.[key] === 'string' && data[key].startsWith('https://')) return data[key];
  }
  return null;
}

async function createPaymentForCase(caseRow, amountIls, notes) {
  const id = randomUUID();
  const publicToken = randomBytes(32).toString('base64url');
  const webhookToken = randomBytes(32).toString('base64url');
  const description = notes || (caseRow.pet_name ? `Veterinary care - ${caseRow.pet_name}` : 'Veterinary home visit');
  await pool.query(`INSERT INTO payment_requests (id,public_token_hash,public_token,webhook_token,customer_name,customer_phone,issue_date,description,amount_ils,grow_payment_url,case_id,notes)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending',$10,$11)`, [id, tokenHash(publicToken), publicToken, webhookToken, caseRow.customer_name, caseRow.customer_phone, israelToday(), description.slice(0, 500), amountIls, caseRow.id, notes]);
  try {
    if (isProduction && (!publicBaseUrl.startsWith('https://') || /localhost|127\.0\.0\.1/i.test(publicBaseUrl))) throw new Error('PUBLIC_BASE_URL must be the production HTTPS domain.');
    const productName = growText(description, 120) || 'Veterinary care';
    const firstName = growText(caseRow.customer_name.split(/\s+/)[0], 40);
    const created = await growPost(grow.createUrl, {
      userId: grow.userId, pageCode: grow.pageCode, paymentLinkType: 2, isActive: 1, chargeType: 1,
      title: growText(`VetStation ${caseRow.customer_name} ${id.slice(0, 6)}`, 60),
      'customText[pageTitle]': 'VetStation',
      'customText[thankPageTitle]': growText('תודה, התשלום התקבל', 60),
      'pageFieldSettings[fullName][value]': growText(caseRow.customer_name, 120),
      'pageFieldSettings[phone][value]': caseRow.customer_phone,
      'pageFieldSettings[invoiceName][isRequired]': 0, 'pageFieldSettings[invoiceLicenseNumber][isRequired]': 0,
      'products[data][0][name]': productName, 'products[data][0][price]': amountIls, 'products[data][0][quantity]': 1,
      'products[data][0][vatType]': grow.vatType,
      'paymentTypes[0][type]': 'payments', 'paymentTypes[0][payments][paymentsPaymentNum]': 1,
      ...Object.fromEntries(grow.methods.map((method, index) => [`transactionType[${index}]`, method])),
      notifyUrl: `${publicBaseUrl}/api/payments/grow/${webhookToken}`,
      invoiceNotifyUrl: `${publicBaseUrl}/api/payments/invoices/${webhookToken}`,
      successUrl: `${publicBaseUrl}/pay/${publicToken}`,
      cField1: id.replaceAll('-', ''),
      sendingMode: grow.sendSms ? 1 : undefined,
      messageText: grow.sendSms ? growText(`שלום ${firstName}, בקשת תשלום מ VetStation דר חכם על סך ${amountIls} שח`, 160) : undefined,
    });
    const growData = created.data ?? {};
    const growUrl = findPaymentUrl(growData);
    if (!growUrl) throw new Error('Grow response did not include a secure payment URL.');
    const delivery = { growSms: grow.sendSms ? 'sent' : 'off', whatsapp: 'off', sms: 'off' };
    await pool.query('UPDATE payment_requests SET grow_payment_url=$2, grow_process_id=$3, grow_process_token=$4 WHERE id=$1',
      [id, growUrl, cleanLine(String(growData.paymentLinkProcessId ?? growData.processId ?? ''), 80) || null, cleanLine(String(growData.paymentLinkProcessToken ?? growData.processToken ?? ''), 120) || null]);
    const link = `${publicBaseUrl}/pay/${publicToken}`;
    if (whatsappReady() && whatsapp.customerTemplate) {
      try { await whatsappTemplate(internationalPhone(caseRow.customer_phone), whatsapp.customerTemplate, whatsapp.customerLanguages.includes(caseRow.language) ? caseRow.language : whatsapp.customerLanguage, [firstName || caseRow.customer_name, shekels(amountIls), link]); delivery.whatsapp = 'sent'; }
      catch (error) { delivery.whatsapp = 'failed'; console.error('Customer WhatsApp failed:', error.message); }
    }
    if (!grow.sendSms && delivery.whatsapp !== 'sent' && twilioReady()) {
      try { await twilioSms(internationalPhone(caseRow.customer_phone), `VetStation: בקשת תשלום על סך ${amountIls} ₪. לתשלום מאובטח: ${link}`); delivery.sms = 'sent'; }
      catch (error) { delivery.sms = 'failed'; console.error('Customer SMS failed:', error.message); }
    }
    await pool.query('UPDATE payment_requests SET delivery=$2 WHERE id=$1', [id, JSON.stringify(delivery)]);
    await pool.query('UPDATE cases SET updated_at=NOW() WHERE id=$1', [caseRow.id]);
    return (await pool.query('SELECT * FROM payment_requests WHERE id=$1', [id])).rows[0];
  } catch (error) {
    await pool.query('DELETE FROM payment_requests WHERE id=$1', [id]);
    console.error('Grow payment link creation failed:', error.message);
    throw fail(502, 'grow_failed');
  }
}

// ---------- Serializers ----------
function paymentPublicRow(row) {
  return { id: row.id, customerName: row.customer_name, issueDate: row.issue_date, description: row.description, amountIls: row.amount_ils, status: row.status, paidAt: row.paid_at, referenceNumber: row.reference_number, paymentMethod: row.payment_method, officialReceiptUrl: row.official_receipt_url };
}
function paymentAdminRow(row) {
  return {
    ...paymentPublicRow(row), caseId: row.case_id, customerPhone: row.customer_phone, notes: row.notes, createdAt: row.created_at,
    paidSource: row.paid_source, delivery: row.delivery ?? {}, link: payLink(row), receiptUrl: row.status === 'paid' ? `${publicBaseUrl}/receipt/${row.public_token}` : null,
    vetNotified: Boolean(row.vet_notified_at),
  };
}
function caseRowOut(row) {
  const paid = Number(row.paid_count ?? 0);
  const open = Number(row.open_count ?? 0);
  return {
    id: row.id, customerName: row.customer_name, customerPhone: row.customer_phone, petName: row.pet_name, petType: row.pet_type, area: row.area,
    notes: row.notes, language: row.language, status: row.status, inquiryId: row.inquiry_id, createdAt: row.created_at, updatedAt: row.updated_at, closedAt: row.closed_at,
    paidCount: paid, openCount: open, paidTotal: Number(row.paid_total ?? 0), openTotal: Number(row.open_total ?? 0), lastPaymentAt: row.last_payment_at,
    paymentState: paid > 0 && open === 0 ? 'paid' : open > 0 ? 'unpaid' : 'none',
  };
}
const caseSelect = `SELECT c.*, p.paid_count, p.open_count, p.paid_total, p.open_total, p.last_payment_at FROM cases c
  LEFT JOIN LATERAL (SELECT COUNT(*) FILTER (WHERE status='paid')::int AS paid_count, COUNT(*) FILTER (WHERE status='pending')::int AS open_count,
    COALESCE(SUM(amount_ils) FILTER (WHERE status='paid'),0)::int AS paid_total, COALESCE(SUM(amount_ils) FILTER (WHERE status='pending'),0)::int AS open_total,
    MAX(created_at) AS last_payment_at FROM payment_requests WHERE case_id=c.id) p ON TRUE`;

function readCaseInput(body, partial) {
  const out = {};
  const errors = [];
  if (!partial || Object.hasOwn(body, 'customerName')) {
    out.customer_name = cleanLine(body.customerName, 120);
    if (out.customer_name.split(' ').filter(Boolean).length < 2) errors.push('customerName');
  }
  if (!partial || Object.hasOwn(body, 'customerPhone')) {
    out.customer_phone = israeliMobile(body.customerPhone);
    if (!out.customer_phone) errors.push('customerPhone');
  }
  if (!partial || Object.hasOwn(body, 'petName')) out.pet_name = cleanLine(body.petName, 100);
  if (!partial || Object.hasOwn(body, 'petType')) { out.pet_type = ['dog', 'cat', 'other'].includes(body.petType) ? body.petType : 'other'; }
  if (!partial || Object.hasOwn(body, 'area')) out.area = cleanLine(body.area, 120);
  if (!partial || Object.hasOwn(body, 'notes')) out.notes = cleanString(body.notes, 2000);
  if (!partial || Object.hasOwn(body, 'language')) { out.language = ['he', 'ar', 'en'].includes(body.language) ? body.language : 'he'; }
  if (partial && Object.hasOwn(body, 'status')) {
    if (!['active', 'closed'].includes(body.status)) errors.push('status'); else out.status = body.status;
  }
  return { out, errors };
}

// ---------- API ----------
async function handleApi(req, res, url) {
  const path = url.pathname;
  if (req.method === 'GET' && path === '/api/health') {
    try {
      await pool.query('SELECT 1');
      if (!redis.isReady || await redis.ping() !== 'PONG') throw new Error('Redis unavailable');
      return json(res, 200, { status: 'ok', database: 'connected', cache: 'connected' });
    } catch { return json(res, 503, { status: 'unavailable' }); }
  }

  if (req.method === 'POST' && path === '/api/inquiries') {
    if (!String(req.headers['content-type'] ?? '').toLowerCase().includes('application/json')) return json(res, 415, { error: 'Use the website form to send your request.' });
    const body = await readJson(req);
    if (cleanString(body.website, 200)) return json(res, 202, { ok: true });
    if (!await rateLimit(req, 'inquiry-rate', 5, 900)) return json(res, 429, { error: 'Too many requests. Please call VetStation directly.' });
    const inquiry = { id: randomUUID(), name: cleanString(body.name, 100), phone: cleanString(body.phone, 32), petName: cleanString(body.petName, 100), petType: cleanString(body.petType, 12), area: cleanString(body.area, 120), service: cleanString(body.service, 20), message: cleanString(body.message, 1000), language: cleanString(body.language, 2) };
    if (inquiry.name.length < 2 || !/^\+?[0-9 ()-]{7,24}$/.test(inquiry.phone) || inquiry.petName.length < 1 || !['dog', 'cat', 'other'].includes(inquiry.petType) || inquiry.area.length < 2 || !['grooming', 'vaccinations', 'medical', 'other'].includes(inquiry.service) || inquiry.message.length < 3 || !['he', 'ar', 'en'].includes(inquiry.language) || body.consent !== true) {
      return json(res, 422, { error: 'Please check the required fields and privacy consent.' });
    }
    const saved = await pool.query(`INSERT INTO inquiries (id, customer_name, phone, pet_name, pet_type, area, service, message, language, consent_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW()) RETURNING id, created_at`, [inquiry.id, inquiry.name, inquiry.phone, inquiry.petName, inquiry.petType, inquiry.area, inquiry.service, inquiry.message, inquiry.language]);
    await addNotification({ kind: 'inquiry', customerName: inquiry.name, detail: `${inquiry.petName} · ${inquiry.area}` });
    void pushAll({ title: `${inquiry.name} · ${inquiry.petName}`, body: inquiry.message.slice(0, 120), tag: `inquiry-${inquiry.id}`, url: '/admin?tab=requests' }).catch(() => {});
    return json(res, 201, { ok: true, id: saved.rows[0].id, createdAt: saved.rows[0].created_at });
  }

  // ----- Public payment pages -----
  const publicPayment = /^\/api\/payments\/public\/([A-Za-z0-9_-]{40,60})$/.exec(path);
  if (publicPayment && req.method === 'GET') {
    const result = await pool.query('SELECT * FROM payment_requests WHERE public_token_hash=$1', [tokenHash(publicPayment[1])]);
    if (!result.rowCount) return json(res, 404, { error: 'Payment request not found.' });
    const row = result.rows[0];
    return json(res, 200, { ...paymentPublicRow(row), paymentUrl: row.status === 'pending' ? row.grow_payment_url : null, termsUrl: paymentTermsUrl });
  }
  const publicReceipt = /^\/api\/payments\/receipt\/([A-Za-z0-9_-]{40,60})$/.exec(path);
  if (publicReceipt && req.method === 'GET') {
    const result = await pool.query("SELECT * FROM payment_requests WHERE public_token_hash=$1 AND status='paid'", [tokenHash(publicReceipt[1])]);
    if (!result.rowCount) return json(res, 404, { error: 'Receipt is available after payment is confirmed.' });
    return json(res, 200, paymentPublicRow(result.rows[0]));
  }

  // ----- Grow server-to-server callbacks (secret per-payment URL) -----
  const growCallback = /^\/api\/payments\/grow\/([A-Za-z0-9_-]{40,60})$/.exec(path);
  const invoiceCallback = /^\/api\/payments\/invoices\/([A-Za-z0-9_-]{40,60})$/.exec(path);
  if ((growCallback || invoiceCallback) && req.method === 'POST') {
    const hookToken = growCallback?.[1] ?? invoiceCallback[1];
    const found = await pool.query('SELECT * FROM payment_requests WHERE webhook_token=$1', [hookToken]);
    if (!found.rowCount) return json(res, 404, { error: 'Payment request not found.' });
    const request = found.rows[0];
    const body = await readGrowCallback(req);
    const data = body?.data ?? body;
    if (invoiceCallback) {
      const invoiceUrl = cleanString(Array.isArray(body) ? body[0]?.invoiceUrl : data?.invoiceUrl, 2000);
      if (!invoiceUrl.startsWith('https://')) return json(res, 422, { error: 'Invalid invoice callback.' });
      await pool.query('UPDATE payment_requests SET official_receipt_url=$2 WHERE id=$1', [request.id, invoiceUrl]);
      return json(res, 200, { received: true });
    }
    console.log('Grow callback received for payment', request.id.slice(0, 8), 'fields:', Object.keys(data ?? {}).join(','));
    const amount = Number(data?.sum ?? data?.paymentSum ?? data?.amount);
    const success = String(data?.statusCode ?? data?.status ?? '').trim() === '2';
    const cField = cleanString(data?.cField1 ?? data?.customFields?.cField1, 64);
    if (!success || !Number.isFinite(amount) || Math.round(amount * 100) !== request.amount_ils * 100 || !data?.transactionId || (cField && cField !== request.id.replaceAll('-', ''))) {
      return json(res, 200, { received: true });
    }
    const updated = await pool.query(`UPDATE payment_requests SET status='paid', paid_source='grow', paid_at=COALESCE(paid_at,NOW()), transaction_id=$2, reference_number=$3, payment_method=$4
      WHERE id=$1 AND status <> 'paid' RETURNING *`, [request.id, cleanLine(String(data.transactionId), 100), cleanLine(data.asmachta, 100) || null, cleanLine(data.cardBrand || data.paymentType || data.transactionTypeName, 80) || null]);
    if (grow.approveUrl && data.transactionToken) {
      try {
        await growPost(grow.approveUrl, { pageCode: grow.pageCode, transactionId: data.transactionId, transactionToken: data.transactionToken, transactionTypeId: data.transactionTypeId, paymentSum: data.paymentSum ?? data.sum, number: data.number, type: data.type, code: data.code, fullName: data.fullName, payerPhone: data.payerPhone, payerEmail: data.payerEmail, cardSuffix: data.cardSuffix, cardType: data.cardType, cardTypeCode: data.cardTypeCode, cardBrand: data.cardBrand, cardBrandCode: data.cardBrandCode, cardExp: data.cardExp, firstPaymentSum: data.firstPaymentSum, periodicalPaymentSum: data.periodicalPaymentSum, status: data.status, statusCode: data.statusCode, transactionTypeName: data.transactionTypeName, paymentType: data.paymentType, asmachta: data.asmachta, description: data.description, paymentDate: data.paymentDate, processId: data.processId, processToken: data.processToken });
      } catch (error) { console.error('Grow approveTransaction failed:', error.message); }
    }
    if (updated.rowCount) await onPaymentPaid(updated.rows[0]);
    return json(res, 200, { received: true });
  }

  if (!path.startsWith('/api/admin/')) return json(res, 404, { error: 'Not found.' });

  // ----- Admin auth -----
  if (req.method !== 'GET' && req.headers['x-vetstation-admin'] !== '1') return json(res, 403, { error: 'Missing admin request header.' });
  if (req.method === 'POST' && path === '/api/admin/login') {
    if (!await rateLimit(req, 'admin-login', 10, 900)) return json(res, 429, { error: 'too_many_attempts' });
    const body = await readJson(req, 2_048);
    if (!credentialsMatch(cleanString(body.username, 200), typeof body.password === 'string' ? body.password : '')) return json(res, 401, { error: 'invalid_credentials' });
    const token = randomBytes(32).toString('base64url');
    await pool.query(`INSERT INTO admin_sessions (token_hash, credential_fp, device, expires_at) VALUES ($1,$2,$3,NOW() + INTERVAL '${sessionDays} days')`, [tokenHash(token), credentialFp, deviceLabel(req)]);
    return json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookieHeader(req, token, sessionDays * 86_400) });
  }
  const session = await currentSession(req);
  if (!session) return json(res, 401, { error: 'signed_out' }, { 'Set-Cookie': sessionCookieHeader(req, '', 0) });

  if (req.method === 'POST' && path === '/api/admin/logout') {
    const body = await readJson(req, 512).catch(() => ({}));
    if (body.everywhere === true) await pool.query('DELETE FROM admin_sessions');
    else await pool.query('DELETE FROM admin_sessions WHERE token_hash=$1', [session.hash]);
    return json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookieHeader(req, '', 0) });
  }

  if (req.method === 'GET' && path === '/api/admin/overview') {
    const [cases, money, inquiries, unread, recent] = await Promise.all([
      pool.query(`SELECT COUNT(*) FILTER (WHERE status='active')::int AS active,
        COUNT(*) FILTER (WHERE status='active' AND EXISTS (SELECT 1 FROM payment_requests p WHERE p.case_id=cases.id AND p.status='pending'))::int AS waiting,
        COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem')::int AS today FROM cases`),
      pool.query(`SELECT COALESCE(SUM(amount_ils) FILTER (WHERE status='pending'),0)::int AS outstanding,
        COALESCE(SUM(amount_ils) FILTER (WHERE status='paid' AND paid_at >= date_trunc('month', NOW() AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem'),0)::int AS month,
        COALESCE(SUM(amount_ils) FILTER (WHERE status='paid' AND paid_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem'),0)::int AS today,
        COUNT(*) FILTER (WHERE status='paid' AND paid_at >= date_trunc('month', NOW() AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem')::int AS month_count FROM payment_requests`),
      pool.query("SELECT COUNT(*) FILTER (WHERE status='new')::int AS new, COUNT(*) FILTER (WHERE follow_up_at <= CURRENT_DATE AND status <> 'closed')::int AS due FROM inquiries"),
      pool.query('SELECT COUNT(*)::int AS count FROM notifications WHERE read_at IS NULL'),
      pool.query("SELECT * FROM payment_requests WHERE status IN ('paid','pending') ORDER BY COALESCE(paid_at, created_at) DESC LIMIT 6"),
    ]);
    return json(res, 200, { cases: cases.rows[0], money: money.rows[0], inquiries: inquiries.rows[0], unread: unread.rows[0].count, recent: recent.rows.map(paymentAdminRow) });
  }

  if (req.method === 'GET' && path === '/api/admin/setup') {
    const pushCount = await pool.query('SELECT COUNT(*)::int AS count FROM push_subscriptions');
    return json(res, 200, {
      grow: growReady(), growSms: growReady() && grow.sendSms, growApprove: Boolean(grow.approveUrl),
      customerWhatsapp: whatsappReady() && Boolean(whatsapp.customerTemplate), vetWhatsapp: whatsappReady() && Boolean(whatsapp.vetTemplate),
      vetSms: twilioReady(), terms: Boolean(paymentTermsUrl), pushDevices: pushCount.rows[0].count, vetPhone: vetPhone.replace(/\d(?=\d{4})/g, '•'),
    });
  }

  // ----- Cases -----
  if (path === '/api/admin/cases' && req.method === 'GET') {
    const view = url.searchParams.get('view') ?? 'active';
    const search = cleanLine(url.searchParams.get('q'), 100);
    const where = [];
    const params = [];
    if (view === 'active') where.push("c.status='active'");
    else if (view === 'closed') where.push("c.status='closed'");
    else if (view === 'unpaid') where.push("c.status='active' AND COALESCE(p.open_count,0) > 0");
    else if (view === 'paid') where.push('COALESCE(p.paid_count,0) > 0 AND COALESCE(p.open_count,0) = 0');
    if (search) { params.push(`%${search}%`); where.push(`(c.customer_name ILIKE $1 OR c.customer_phone ILIKE $1 OR c.pet_name ILIKE $1 OR c.area ILIKE $1 OR c.notes ILIKE $1)`); }
    const [rows, counts, unread] = await Promise.all([
      pool.query(`${caseSelect} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY c.updated_at DESC LIMIT 300`, params),
      pool.query(`SELECT COUNT(*) FILTER (WHERE x.status='active')::int AS active,
        COUNT(*) FILTER (WHERE x.status='active' AND COALESCE(x.open_count,0) > 0)::int AS unpaid,
        COUNT(*) FILTER (WHERE COALESCE(x.paid_count,0) > 0 AND COALESCE(x.open_count,0) = 0)::int AS paid,
        COUNT(*) FILTER (WHERE x.status='closed')::int AS closed FROM (${caseSelect}) x`),
      pool.query('SELECT COUNT(*)::int AS count FROM notifications WHERE read_at IS NULL'),
    ]);
    return json(res, 200, { cases: rows.rows.map(caseRowOut), counts: counts.rows[0], unread: unread.rows[0].count });
  }
  if (path === '/api/admin/cases' && req.method === 'POST') {
    const body = await readJson(req, 8_192);
    const { out, errors } = readCaseInput(body, false);
    if (errors.length) return json(res, 422, { error: 'invalid_case', fields: errors });
    const id = randomUUID();
    const inquiryId = typeof body.inquiryId === 'string' && isUuid(body.inquiryId) ? body.inquiryId : null;
    await pool.query(`INSERT INTO cases (id, customer_name, customer_phone, pet_name, pet_type, area, notes, language, inquiry_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id, out.customer_name, out.customer_phone, out.pet_name, out.pet_type, out.area, out.notes, out.language, inquiryId]);
    if (inquiryId) await pool.query("UPDATE inquiries SET status=CASE WHEN status='new' THEN 'contacted' ELSE status END, contacted_at=COALESCE(contacted_at,NOW()), updated_at=NOW() WHERE id=$1", [inquiryId]);
    const row = (await pool.query(`${caseSelect} WHERE c.id=$1`, [id])).rows[0];
    return json(res, 201, { case: caseRowOut(row) });
  }
  const caseRoute = /^\/api\/admin\/cases\/([0-9a-f-]{36})(\/payments)?$/.exec(path);
  if (caseRoute) {
    const caseId = caseRoute[1];
    if (!isUuid(caseId)) return json(res, 404, { error: 'Case not found.' });
    const existing = await pool.query(`${caseSelect} WHERE c.id=$1`, [caseId]);
    if (!existing.rowCount) return json(res, 404, { error: 'Case not found.' });
    const caseRow = existing.rows[0];
    if (caseRoute[2] && req.method === 'POST') {
      if (!growReady()) return json(res, 503, { error: 'grow_not_configured' });
      if (!await rateLimit(req, 'payment-create', 30, 600)) return json(res, 429, { error: 'too_many_payments' });
      const body = await readJson(req, 4_096);
      const amountIls = Number(body.amountIls);
      const notes = cleanLine(body.notes, 500);
      if (!Number.isSafeInteger(amountIls) || amountIls < 1 || amountIls > 2_000_000) return json(res, 422, { error: 'invalid_amount' });
      const payment = await createPaymentForCase(caseRow, amountIls, notes);
      await addNotification({ kind: 'sent', caseId, paymentId: payment.id, customerName: payment.customer_name, amountIls, detail: payment.description });
      return json(res, 201, { payment: paymentAdminRow(payment) });
    }
    if (caseRoute[2]) return json(res, 405, { error: 'Method not allowed.' });
    if (req.method === 'GET') {
      const payments = await pool.query('SELECT * FROM payment_requests WHERE case_id=$1 ORDER BY created_at DESC', [caseId]);
      return json(res, 200, { case: caseRowOut(caseRow), payments: payments.rows.map(paymentAdminRow) });
    }
    if (req.method === 'PATCH') {
      const body = await readJson(req, 8_192);
      const { out, errors } = readCaseInput(body, true);
      if (errors.length) return json(res, 422, { error: 'invalid_case', fields: errors });
      const keys = Object.keys(out);
      if (!keys.length) return json(res, 422, { error: 'invalid_case', fields: [] });
      const sets = keys.map((key, index) => `${key}=$${index + 2}`);
      if (out.status === 'closed') sets.push('closed_at=COALESCE(closed_at,NOW())');
      if (out.status === 'active') sets.push('closed_at=NULL');
      await pool.query(`UPDATE cases SET ${sets.join(', ')}, updated_at=NOW() WHERE id=$1`, [caseId, ...keys.map((key) => out[key])]);
      const row = (await pool.query(`${caseSelect} WHERE c.id=$1`, [caseId])).rows[0];
      return json(res, 200, { case: caseRowOut(row) });
    }
    if (req.method === 'DELETE') {
      if (Number(caseRow.paid_count) > 0) return json(res, 409, { error: 'case_has_payments' });
      await pool.query("UPDATE payment_requests SET status='cancelled', cancelled_at=NOW() WHERE case_id=$1 AND status='pending'", [caseId]);
      await pool.query('DELETE FROM cases WHERE id=$1', [caseId]);
      return json(res, 200, { deleted: true });
    }
    return json(res, 405, { error: 'Method not allowed.' });
  }

  // ----- Payments -----
  if (path === '/api/admin/payments' && req.method === 'GET') {
    const status = url.searchParams.get('status');
    const month = url.searchParams.get('month');
    const params = [];
    const where = [];
    if (['pending', 'paid', 'cancelled'].includes(status)) { params.push(status); where.push(`status=$${params.length}`); }
    if (month && /^\d{4}-\d{2}$/.test(month)) { params.push(`${month}-01`); where.push(`COALESCE(paid_at, created_at) >= ($${params.length}::date AT TIME ZONE 'Asia/Jerusalem') AND COALESCE(paid_at, created_at) < (($${params.length}::date + INTERVAL '1 month') AT TIME ZONE 'Asia/Jerusalem')`); }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows, totals] = await Promise.all([
      pool.query(`SELECT * FROM payment_requests ${clause} ORDER BY COALESCE(paid_at, created_at) DESC LIMIT 500`, params),
      pool.query(`SELECT COALESCE(SUM(amount_ils) FILTER (WHERE status='paid'),0)::int AS paid, COALESCE(SUM(amount_ils) FILTER (WHERE status='pending'),0)::int AS pending, COUNT(*)::int AS count FROM payment_requests ${clause}`, params),
    ]);
    return json(res, 200, { payments: rows.rows.map(paymentAdminRow), totals: totals.rows[0] });
  }
  if (path === '/api/admin/payments.csv' && req.method === 'GET') {
    const rows = await pool.query('SELECT * FROM payment_requests ORDER BY created_at DESC LIMIT 10000');
    const columns = [['created_at', 'Created'], ['customer_name', 'Owner'], ['customer_phone', 'Phone'], ['description', 'Description'], ['amount_ils', 'Amount ILS'], ['status', 'Status'], ['paid_at', 'Paid at'], ['paid_source', 'Paid via'], ['payment_method', 'Method'], ['reference_number', 'Reference'], ['official_receipt_url', 'Official receipt']];
    const csv = [columns.map(([, label]) => label).join(','), ...rows.rows.map((row) => columns.map(([key]) => csvCell(row[key])).join(','))].join('\r\n');
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="vetstation-payments.csv"', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    return res.end(`﻿${csv}`);
  }
  const paymentAction = /^\/api\/admin\/payments\/([0-9a-f-]{36})\/(mark-paid|cancel)$/.exec(path);
  if (paymentAction && req.method === 'POST') {
    const body = await readJson(req, 1_024);
    if (paymentAction[2] === 'cancel') {
      const result = await pool.query("UPDATE payment_requests SET status='cancelled', cancelled_at=NOW() WHERE id=$1 AND status='pending' RETURNING *", [paymentAction[1]]);
      if (!result.rowCount) return json(res, 409, { error: 'not_pending' });
      await pool.query('UPDATE cases SET updated_at=NOW() WHERE id=$1', [result.rows[0].case_id]);
      return json(res, 200, { payment: paymentAdminRow(result.rows[0]) });
    }
    const method = ['cash', 'bit', 'transfer', 'card', 'other'].includes(body.method) ? body.method : 'other';
    const result = await pool.query(`UPDATE payment_requests SET status='paid', paid_source='manual', paid_at=NOW(), payment_method=$2
      WHERE id=$1 AND status IN ('pending','cancelled') RETURNING *`, [paymentAction[1], method]);
    if (!result.rowCount) return json(res, 409, { error: 'not_pending' });
    await onPaymentPaid(result.rows[0]);
    return json(res, 200, { payment: paymentAdminRow(result.rows[0]) });
  }

  // ----- Notifications & push -----
  if (path === '/api/admin/notifications' && req.method === 'GET') {
    const rows = await pool.query('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 80');
    return json(res, 200, { notifications: rows.rows.map((row) => ({ id: row.id, kind: row.kind, caseId: row.case_id, paymentId: row.payment_id, customerName: row.customer_name, amountIls: row.amount_ils, detail: row.detail, read: Boolean(row.read_at), createdAt: row.created_at })) });
  }
  if (path === '/api/admin/notifications/read' && req.method === 'POST') {
    await pool.query('UPDATE notifications SET read_at=NOW() WHERE read_at IS NULL');
    return json(res, 200, { ok: true });
  }
  if (path === '/api/admin/push/key' && req.method === 'GET') return json(res, 200, { publicKey: vapid.publicKey });
  if (path === '/api/admin/push/subscribe' && req.method === 'POST') {
    const body = await readJson(req, 4_096);
    const endpoint = cleanString(body?.endpoint, 1000);
    const p256dh = cleanString(body?.keys?.p256dh, 200);
    const auth = cleanString(body?.keys?.auth, 100);
    if (!endpoint.startsWith('https://') || !p256dh || !auth) return json(res, 422, { error: 'invalid_subscription' });
    await pool.query(`INSERT INTO push_subscriptions (endpoint, p256dh, auth, device) VALUES ($1,$2,$3,$4)
      ON CONFLICT (endpoint) DO UPDATE SET p256dh=EXCLUDED.p256dh, auth=EXCLUDED.auth, device=EXCLUDED.device`, [endpoint, p256dh, auth, deviceLabel(req)]);
    return json(res, 200, { ok: true });
  }
  if (path === '/api/admin/push/unsubscribe' && req.method === 'POST') {
    const body = await readJson(req, 2_048);
    await pool.query('DELETE FROM push_subscriptions WHERE endpoint=$1', [cleanString(body?.endpoint, 1000)]);
    return json(res, 200, { ok: true });
  }
  if (path === '/api/admin/push/test' && req.method === 'POST') {
    const delivered = await pushAll({ title: 'VetStation', body: 'Notifications are working on this phone.', tag: 'test', url: '/admin?tab=more' });
    return json(res, 200, { delivered });
  }

  // ----- Website requests (inquiries) -----
  if (req.method === 'GET' && path === '/api/admin/inquiries') {
    const status = url.searchParams.get('status');
    const search = cleanString(url.searchParams.get('q'), 100);
    const page = Math.max(0, Math.min(200, Number.parseInt(url.searchParams.get('page') ?? '0', 10) || 0));
    const limit = 25;
    const parts = [];
    const params = [];
    if (['new', 'contacted', 'closed'].includes(status)) { params.push(status); parts.push(`status = $${params.length}`); }
    else if (status === 'due') parts.push("follow_up_at <= CURRENT_DATE AND status <> 'closed'");
    if (search) { params.push(`%${search}%`); parts.push(`(customer_name ILIKE $${params.length} OR phone ILIKE $${params.length} OR pet_name ILIKE $${params.length} OR area ILIKE $${params.length} OR message ILIKE $${params.length})`); }
    const where = parts.length ? `WHERE ${parts.join(' AND ')}` : '';
    const countParams = [...params];
    params.push(limit + 1, page * limit);
    const [result, count, summary] = await Promise.all([
      pool.query(`SELECT i.id, i.customer_name, i.phone, i.pet_name, i.pet_type, i.area, i.service, i.message, i.language, i.status, i.internal_note, i.follow_up_at, i.contacted_at, i.created_at, i.updated_at,
        (SELECT c.id FROM cases c WHERE c.inquiry_id=i.id LIMIT 1) AS case_id FROM inquiries i ${where} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`, params),
      pool.query(`SELECT COUNT(*)::int AS count FROM inquiries ${where}`, countParams),
      pool.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='new')::int AS new, COUNT(*) FILTER (WHERE status='contacted')::int AS contacted, COUNT(*) FILTER (WHERE status='closed')::int AS closed, COUNT(*) FILTER (WHERE follow_up_at <= CURRENT_DATE AND status <> 'closed')::int AS due FROM inquiries"),
    ]);
    return json(res, 200, { inquiries: result.rows.slice(0, limit), total: count.rows[0].count, summary: summary.rows[0], page, pageSize: limit, hasMore: result.rows.length > limit });
  }
  if (req.method === 'GET' && path === '/api/admin/export.csv') {
    const result = await pool.query('SELECT created_at, customer_name, phone, pet_name, pet_type, area, service, message, language, status, internal_note, follow_up_at, contacted_at FROM inquiries ORDER BY created_at DESC LIMIT 10001');
    if (result.rows.length > 10000) return json(res, 409, { error: 'Too many records to export at once.' });
    const columns = ['created_at', 'customer_name', 'phone', 'pet_name', 'pet_type', 'area', 'service', 'message', 'language', 'status', 'internal_note', 'follow_up_at', 'contacted_at'];
    const csv = [columns.join(','), ...result.rows.map((row) => columns.map((column) => csvCell(row[column])).join(','))].join('\r\n');
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="vetstation-inquiries.csv"', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    return res.end(`﻿${csv}`);
  }
  const inquiryRoute = /^\/api\/admin\/inquiries\/([0-9a-f-]{36})$/.exec(path);
  if (inquiryRoute && req.method === 'PATCH') {
    const body = await readJson(req, 2_048);
    const status = body.status;
    const hasNote = Object.hasOwn(body, 'internalNote');
    const hasFollowUp = Object.hasOwn(body, 'followUpAt');
    const note = hasNote && typeof body.internalNote === 'string' ? cleanString(body.internalNote, 1000) : null;
    const followUp = body.followUpAt === '' || body.followUpAt === null ? null : body.followUpAt;
    if (!['new', 'contacted', 'closed'].includes(status) || (hasNote && note === null) || !(!hasFollowUp || followUp === null || validDate(followUp))) return json(res, 422, { error: 'Check the status, private note, and follow-up date.' });
    const result = await pool.query(`UPDATE inquiries SET status=$2::text, internal_note=COALESCE($3::text, internal_note), follow_up_at=CASE WHEN $5::boolean THEN $4::date ELSE follow_up_at END,
      contacted_at=CASE WHEN $2::text='contacted' AND contacted_at IS NULL THEN NOW() ELSE contacted_at END,
      updated_at=NOW() WHERE id=$1 RETURNING id, status, internal_note, follow_up_at, contacted_at, updated_at`, [inquiryRoute[1], status, note, followUp, hasFollowUp]);
    return result.rowCount ? json(res, 200, result.rows[0]) : json(res, 404, { error: 'Inquiry not found.' });
  }
  if (inquiryRoute && req.method === 'DELETE') {
    const result = await pool.query('DELETE FROM inquiries WHERE id=$1 RETURNING id', [inquiryRoute[1]]);
    return result.rowCount ? json(res, 200, { deleted: true }) : json(res, 404, { error: 'Inquiry not found.' });
  }
  return json(res, 404, { error: 'Not found.' });
}

function csvCell(value) {
  const raw = value instanceof Date ? value.toISOString() : String(value ?? '');
  const safe = /^[=+@-]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

// ---------- Static files ----------
const noCacheFiles = new Set(['index.html', 'admin.html', 'admin.js', 'admin.css', 'admin-sw.js', 'admin.webmanifest', 'payment.html', 'payment.js', 'payment.css', 'receipt.html', 'receipt.js']);
function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Method not allowed.' });
  const p = url.pathname;
  const rel = p === '/' ? 'index.html' : p === '/admin' || p === '/admin/' ? 'admin.html' : /^\/pay\/[A-Za-z0-9_-]{40,60}\/?$/.test(p) ? 'payment.html' : /^\/receipt\/[A-Za-z0-9_-]{40,60}\/?$/.test(p) ? 'receipt.html' : decodeURIComponent(p).replace(/^\/+/, '');
  if (rel.split('/').some((part) => part.startsWith('.'))) return json(res, 404, { error: 'Not found.' });
  const file = resolve(distRoot, rel);
  if (!file.startsWith(`${distRoot}${sep}`) || !existsSync(file) || !statSync(file).isFile()) return json(res, 404, { error: 'Not found.' });
  const stat = statSync(file);
  const name = file.slice(distRoot.length + 1);
  const type = mimeTypes[extname(file).toLowerCase()] ?? 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Content-Length': stat.size, 'Cache-Control': noCacheFiles.has(name) ? 'no-cache' : 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
  if (name.startsWith('admin') || name === 'payment.html' || name === 'receipt.html') { headers['X-Frame-Options'] = 'DENY'; headers['Referrer-Policy'] = 'no-referrer'; }
  res.writeHead(200, headers);
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return serveStatic(req, res, url);
  } catch (error) {
    const status = Number(error?.status) || 500;
    if (status >= 500 && error?.message !== 'grow_failed') console.error('Request failed:', error?.message ?? 'unknown error');
    if (!res.headersSent) json(res, status, { error: status >= 500 ? (error?.message === 'grow_failed' ? 'grow_failed' : 'server_error') : error.message });
    else res.destroy();
  }
});
server.listen(port, '0.0.0.0', () => console.log(`VetStation listening on ${port}; Postgres and Redis connected.`));

async function shutdown() {
  server.close();
  await Promise.allSettled([pool.end(), redis.quit()]);
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

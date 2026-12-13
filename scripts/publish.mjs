// Sends the release packages to the browser stores: Chrome Web Store (API v2),
// Firefox Add-ons (AMO API v5) and Microsoft Edge Add-ons (Publish API v1.1).
// A store is skipped, with a notice, when its secrets are not set, so a release
// still works before the store accounts exist.
//
// The first version must be submitted by hand in each store's dashboard (the
// listing, screenshots and privacy answers live there); after that every
// release goes through this script.
//
// Usage: node scripts/publish.mjs [chrome] [firefox] [edge]   (default: all)
// Needs release/WebPod-Chrome.zip and release/WebPod-Firefox.zip (npm run zip),
// and for Firefox release/WebPod-Source.zip.
import { createHmac, createSign, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const release = join(root, 'release');
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const env = process.env;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const notes = env.RELEASE_NOTES_URL ?? `https://github.com/da3m0nz/WebPod/releases/tag/v${pkg.version}`;

function need(names) {
  const missing = names.filter((n) => !env[n]);
  return missing.length ? missing : null;
}

async function json(res, what) {
  const text = await res.text();
  if (!res.ok) throw new Error(`${what}: HTTP ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

// ── Chrome Web Store ────────────────────────────────────────────────────────
// Secrets: CHROME_PUBLISHER_ID, CHROME_EXTENSION_ID, and either
// CHROME_SERVICE_ACCOUNT (the service account's JSON key, added to the
// publisher in the dashboard) or CHROME_CLIENT_ID + CHROME_CLIENT_SECRET +
// CHROME_REFRESH_TOKEN (OAuth).

async function chromeToken() {
  const scope = 'https://www.googleapis.com/auth/chromewebstore';
  let body;
  if (env.CHROME_SERVICE_ACCOUNT) {
    const sa = JSON.parse(env.CHROME_SERVICE_ACCOUNT);
    const now = Math.floor(Date.now() / 1000);
    const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claim = b64url(JSON.stringify({ iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
    const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(sa.private_key);
    body = new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64url(sig)}` });
  } else {
    body = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: env.CHROME_CLIENT_ID,
      client_secret: env.CHROME_CLIENT_SECRET,
      refresh_token: env.CHROME_REFRESH_TOKEN,
    });
  }
  const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body });
  return (await json(res, 'Chrome sign-in')).access_token;
}

async function chrome() {
  const base = ['CHROME_PUBLISHER_ID', 'CHROME_EXTENSION_ID'];
  const missing = need(base) ?? (env.CHROME_SERVICE_ACCOUNT ? null : need(['CHROME_CLIENT_ID', 'CHROME_CLIENT_SECRET', 'CHROME_REFRESH_TOKEN']));
  if (missing) return `skipped (missing ${missing.join(', ')})`;
  const token = await chromeToken();
  const auth = { Authorization: `Bearer ${token}` };
  const item = `publishers/${env.CHROME_PUBLISHER_ID}/items/${env.CHROME_EXTENSION_ID}`;
  const zip = await readFile(join(release, 'WebPod-Chrome.zip'));
  let up = await json(
    await fetch(`https://chromewebstore.googleapis.com/upload/v2/${item}:upload`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/zip' }, body: zip }),
    'Chrome upload',
  );
  for (let i = 0; up.uploadState === 'IN_PROGRESS' && i < 30; i++) {
    await sleep(10_000);
    const st = await json(await fetch(`https://chromewebstore.googleapis.com/v2/${item}:fetchStatus`, { headers: auth }), 'Chrome status');
    up = { uploadState: st.lastAsyncUploadState };
  }
  if (up.uploadState !== 'SUCCEEDED') throw new Error(`Chrome upload: ${up.uploadState}`);
  const pub = await json(
    await fetch(`https://chromewebstore.googleapis.com/v2/${item}:publish`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: '{}' }),
    'Chrome publish',
  );
  return `submitted, state ${pub.state ?? 'unknown'}`;
}

// ── Firefox Add-ons ─────────────────────────────────────────────────────────
// Secrets: AMO_JWT_ISSUER and AMO_JWT_SECRET (addons.mozilla.org →
// Developer Hub → Manage API Keys). The source package goes with every
// version because the add-on's code is bundled.

const GECKO_ID = 'webpod@yorha.software';

function amoAuth() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: env.AMO_JWT_ISSUER, jti: randomUUID(), iat: now, exp: now + 300 }));
  const sig = createHmac('sha256', env.AMO_JWT_SECRET).update(`${head}.${claim}`).digest();
  return { Authorization: `JWT ${head}.${claim}.${b64url(sig)}` };
}

async function firefox() {
  const missing = need(['AMO_JWT_ISSUER', 'AMO_JWT_SECRET']);
  if (missing) return `skipped (missing ${missing.join(', ')})`;
  const api = 'https://addons.mozilla.org/api/v5/addons';
  const form = new FormData();
  form.append('upload', new Blob([await readFile(join(release, 'WebPod-Firefox.zip'))]), 'WebPod-Firefox.zip');
  form.append('channel', 'listed');
  let up = await json(await fetch(`${api}/upload/`, { method: 'POST', headers: amoAuth(), body: form }), 'Firefox upload');
  for (let i = 0; !up.processed && i < 60; i++) {
    await sleep(10_000);
    up = await json(await fetch(`${api}/upload/${up.uuid}/`, { headers: amoAuth() }), 'Firefox validation');
  }
  if (!up.valid) throw new Error(`Firefox validation failed: ${JSON.stringify(up.validation?.messages ?? up).slice(0, 800)}`);
  const version = new FormData();
  version.append('upload', up.uuid);
  version.append('source', new Blob([await readFile(join(release, 'WebPod-Source.zip'))]), 'WebPod-Source.zip');
  version.append('approval_notes', 'Build: npm ci && npm run zip (Node 22). The Firefox package is release/WebPod-Firefox.zip. See BUILD.md in the source package.');
  version.append('release_notes', JSON.stringify({ 'en-US': `Release notes: ${notes}` }));
  const res = await fetch(`${api}/addon/${encodeURIComponent(GECKO_ID)}/versions/`, { method: 'POST', headers: amoAuth(), body: version });
  const v = await json(res, 'Firefox version');
  return `submitted version ${v.version ?? pkg.version}`;
}

// ── Microsoft Edge Add-ons ──────────────────────────────────────────────────
// Secrets: EDGE_PRODUCT_ID, EDGE_CLIENT_ID and EDGE_API_KEY (Partner Center →
// Microsoft Edge → Publish API).

async function edgeWait(url, headers, what) {
  for (let i = 0; i < 60; i++) {
    const op = await json(await fetch(url, { headers }), what);
    if (op.status === 'Succeeded') return op;
    if (op.status === 'Failed') throw new Error(`${what}: ${op.message ?? ''} ${JSON.stringify(op.errors ?? []).slice(0, 500)}`);
    await sleep(10_000);
  }
  throw new Error(`${what}: still in progress after 10 minutes`);
}

async function edge() {
  const missing = need(['EDGE_PRODUCT_ID', 'EDGE_CLIENT_ID', 'EDGE_API_KEY']);
  if (missing) return `skipped (missing ${missing.join(', ')})`;
  const base = `https://api.addons.microsoftedge.microsoft.com/v1/products/${env.EDGE_PRODUCT_ID}/submissions`;
  const headers = { Authorization: `ApiKey ${env.EDGE_API_KEY}`, 'X-ClientID': env.EDGE_CLIENT_ID };
  const up = await fetch(`${base}/draft/package`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/zip' },
    body: await readFile(join(release, 'WebPod-Chrome.zip')),
  });
  if (up.status !== 202) await json(up, 'Edge upload');
  const upOp = up.headers.get('location')?.split('/').pop();
  await edgeWait(`${base}/draft/package/operations/${upOp}`, headers, 'Edge upload');
  const pub = await fetch(base, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes: `WebPod ${pkg.version}: ${notes}` }),
  });
  if (pub.status !== 202) await json(pub, 'Edge publish');
  const pubOp = pub.headers.get('location')?.split('/').pop();
  await edgeWait(`${base}/operations/${pubOp}`, headers, 'Edge publish');
  return 'submitted';
}

const STORES = { chrome, firefox, edge };
const chosen = process.argv.slice(2).filter((a) => a in STORES);
let failed = false;
for (const name of chosen.length ? chosen : Object.keys(STORES)) {
  try {
    console.log(`${name}: ${await STORES[name]()}`);
  } catch (err) {
    failed = true;
    console.error(`${name}: FAILED: ${err instanceof Error ? err.message : err}`);
  }
}
process.exit(failed ? 1 : 0);

// Scott Hub: push notifications (daily check-in reminder, 03/12/2026).
// Phase 1: action "test" sends one notification to this phone.
// Phase 2 adds the scheduled run.
//
// Secret: VAPID_PRIVATE_KEY (43 characters, from tools/vapid-keys.html). The
// public key is in PUBLIC_KEY below. Optional VAPID_SUBJECT (mailto: or https:).
// Deploy with Verify JWT off: this function checks the user and aal2 itself.
//
// Pushes carry no payload: the service worker shows the wording itself, so no
// message encryption is needed. Only the VAPID signature is sent.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const ALLOWED_ORIGINS = ['https://shawkins-sys.github.io', 'http://localhost:8000'];
const SUBJECT_DEFAULT = 'https://shawkins-sys.github.io/Scott-Free-App/';

// ---------- base64url ----------
export function b64uToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
export function bytesToB64u(b: Uint8Array): string {
  let s = '';
  b.forEach((x) => { s += String.fromCharCode(x); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const textB64u = (t: string) => bytesToB64u(new TextEncoder().encode(t));

// ---------- VAPID (RFC 8292): ES256 JWT signed with the private key ----------
// The public key is public by design, so it lives here (same as config.js
// vapidPublicKey). Only the private key is a secret. Keep the two in step.
export const PUBLIC_KEY = 'BDULGF4hyh1GZ3hk45CsdGaeokfuAQQf4DsWi2XHarroQ_lqHTsy6p-uHMR2njn9fg3jDaSuIt1gIZgjFvTIGpE';

// Pasted secrets can carry quotes, spaces or line breaks: keep only key characters.
const clean = (v: string | undefined) => (v ?? '').replace(/[^A-Za-z0-9_-]/g, '');

// The private key (43 characters) from VAPID_PRIVATE_KEY, or from
// VAPID_PUBLIC_KEY if the two were saved the wrong way round.
export function privateKeyFromEnv(): string {
  for (const name of ['VAPID_PRIVATE_KEY', 'VAPID_PUBLIC_KEY']) {
    const v = clean(Deno.env.get(name));
    if (v.length === 43) return v;
  }
  return '';
}

let signingKey: CryptoKey | null = null;
let signingFor = '';

// Imports the private key and checks it belongs to PUBLIC_KEY.
// Throws Error('badkey') or Error('mismatch').
async function vapidKey(pub: string, priv: string): Promise<CryptoKey> {
  if (signingKey && signingFor === pub + priv) return signingKey;
  const p = b64uToBytes(pub);
  let key: CryptoKey;
  try {
    key = await crypto.subtle.importKey('jwk', {
      kty: 'EC', crv: 'P-256', d: priv,
      x: bytesToB64u(p.slice(1, 33)), y: bytesToB64u(p.slice(33, 65)), ext: true,
    }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  } catch (err) { console.error('VAPID private key could not be read', err); throw new Error('badkey'); }
  const probe = new TextEncoder().encode('scott-hub');
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, probe);
  const verifyKey = await crypto.subtle.importKey('raw', p, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verifyKey, sig, probe))) {
    console.error('VAPID private key does not match the public key in this function');
    throw new Error('mismatch');
  }
  signingKey = key; signingFor = pub + priv;
  return key;
}

export async function vapidHeader(endpoint: string, pub: string, priv: string, subject: string) {
  const aud = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const unsigned = `${textB64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${textB64u(JSON.stringify({ aud, exp, sub: subject }))}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' },
    await vapidKey(pub, priv), new TextEncoder().encode(unsigned)));
  return `vapid t=${unsigned}.${bytesToB64u(sig)}, k=${pub}`;
}

// Sends one push with no payload. Returns the push service's status code,
// or 0 when no private key is saved. Throws Error('badkey' | 'mismatch').
export async function sendPush(endpoint: string, opts: { ttl?: number } = {}) {
  const priv = privateKeyFromEnv();
  if (!priv) return 0;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(endpoint, PUBLIC_KEY, priv, Deno.env.get('VAPID_SUBJECT') || SUBJECT_DEFAULT),
      TTL: String(opts.ttl ?? 3600),
      Urgency: 'high',
      'Content-Length': '0',
    },
  });
  if (!res.ok) console.error(`Push service answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  else await res.body?.cancel();
  return res.status;
}

// Push services answer 404 or 410 when a phone's subscription has gone.
export const gone = (status: number) => status === 404 || status === 410;

function corsFor(req: Request) {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function jwtClaims(jwt: string) {
  const part = jwt.split('.')[1] ?? '';
  return JSON.parse(new TextDecoder().decode(b64uToBytes(part)));
}

if (import.meta.main) Deno.serve(async (req) => {
  const cors = corsFor(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ result: 'error' }, 405);

  let body: { action?: string; endpoint?: string } = {};
  try { body = await req.json(); } catch { /* empty body */ }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } });

  // Signed-in user with MFA (aal2) for everything the app asks for.
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
  if (userErr || !userData?.user) return json({ result: 'error', message: 'Not signed in' }, 401);
  try { if (jwtClaims(jwt).aal !== 'aal2') return json({ result: 'error', message: 'MFA required' }, 403); }
  catch { return json({ result: 'error' }, 401); }
  const userId = userData.user.id;

  if (body.action === 'test') {
    if (!privateKeyFromEnv()) return json({ result: 'notset' });
    // Only this user's own subscription for the endpoint the phone sent.
    const { data: sub } = await admin.from('push_subscriptions').select('id, endpoint')
      .eq('user_id', userId).eq('endpoint', body.endpoint ?? '').maybeSingle();
    if (!sub) return json({ result: 'nosub' });
    try {
      const status = await sendPush(sub.endpoint, { ttl: 600 });
      if (gone(status)) {
        await admin.from('push_subscriptions').delete().eq('id', sub.id);
        return json({ result: 'gone' });
      }
      return json({ result: status >= 200 && status < 300 ? 'ok' : 'error', status });
    } catch (err) {
      const reason = err instanceof Error ? err.message : '';
      if (reason === 'badkey' || reason === 'mismatch') return json({ result: reason });
      console.error(err);
      return json({ result: 'error' });
    }
  }

  return json({ result: 'error', message: 'Unknown action' }, 400);
});

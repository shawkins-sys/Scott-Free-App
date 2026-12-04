// Scott Hub: push notifications (daily check-in reminder, 03/12/2026).
// Phase 1: action "test" sends one notification to this phone.
// Phase 2 adds the scheduled run.
//
// Secrets: VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (base64url, from the key
// page in tools/vapid-keys.html). Optional VAPID_SUBJECT (mailto: or https:).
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
let signingKey: CryptoKey | null = null;

async function vapidKey(pub: string, priv: string): Promise<CryptoKey> {
  if (signingKey) return signingKey;
  const p = b64uToBytes(pub);
  if (p.length !== 65 || p[0] !== 4) throw new Error('VAPID_PUBLIC_KEY is not a P-256 public key');
  signingKey = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256', d: priv,
    x: bytesToB64u(p.slice(1, 33)), y: bytesToB64u(p.slice(33, 65)), ext: true,
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return signingKey;
}

export async function vapidHeader(endpoint: string, pub: string, priv: string, subject: string) {
  const aud = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const unsigned = `${textB64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${textB64u(JSON.stringify({ aud, exp, sub: subject }))}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' },
    await vapidKey(pub, priv), new TextEncoder().encode(unsigned)));
  return `vapid t=${unsigned}.${bytesToB64u(sig)}, k=${pub}`;
}

// Sends one push with no payload. Returns the push service's status code.
export async function sendPush(endpoint: string, opts: { ttl?: number } = {}) {
  // Pasted secrets can carry quotes, spaces or line breaks: keep only key characters.
  const clean = (v: string | undefined) => (v ?? '').replace(/[^A-Za-z0-9_-]/g, '');
  let pub = clean(Deno.env.get('VAPID_PUBLIC_KEY'));
  let priv = clean(Deno.env.get('VAPID_PRIVATE_KEY'));
  // The public key is 87 characters, the private 43. Accept them either way round.
  if (pub.length === 43 && priv.length === 87) [pub, priv] = [priv, pub];
  if (pub.length !== 87 || priv.length !== 43) {
    console.error(`VAPID key lengths wrong: public ${pub.length} (needs 87), private ${priv.length} (needs 43)`);
  }
  if (!pub || !priv) return 0; // keys not set
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(endpoint, pub, priv, Deno.env.get('VAPID_SUBJECT') || SUBJECT_DEFAULT),
      TTL: String(opts.ttl ?? 3600),
      Urgency: 'high',
      'Content-Length': '0',
    },
  });
  await res.body?.cancel();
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
    if (!Deno.env.get('VAPID_PUBLIC_KEY') || !Deno.env.get('VAPID_PRIVATE_KEY')) return json({ result: 'notset' });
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
      console.error(err);
      return json({ result: 'error' });
    }
  }

  return json({ result: 'error', message: 'Unknown action' }, 400);
});

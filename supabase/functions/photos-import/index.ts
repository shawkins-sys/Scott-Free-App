// Supabase Edge Function: photos-import
// Copies photos chosen in the Google Photos Picker into the private
// `photos` bucket, resized to fit 2048px. This runs server-side because
// Google's photo links cannot be downloaded by the browser (no CORS).
//
// Each user's photos live in their own folder: <user id>/<file name>
// (audit S1, 06/12/2026). Names sent and returned are file names only;
// this function adds the caller's folder, so nobody can touch another folder.
//
// Actions (POST JSON):
//   { action: 'import', googleToken, items: [{ id, baseUrl }] }  (up to 5 items)
//   { action: 'remove', names: ['file.jpg', ...] }
//   { action: 'migrate' }  moves photos saved before 06/12/2026 from the
//                          bucket root into the caller's folder (one-off)
//
// Only the signed-in owner with MFA (aal2) can call it.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const ALLOWED_ORIGINS = ['https://shawkins-sys.github.io', 'http://localhost:8000'];
const BUCKET = 'photos';
const MAX_ITEMS = 5;
const SIZE = 2048;
const MAX_BYTES = 15 * 1024 * 1024; // refuse anything bigger (audit S6)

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
  const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
  return JSON.parse(atob(b64));
}

const safeId = (id: string) => String(id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 120);
// A plain file name: no folders, no dots at the start.
const FILE_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,150}$/;
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

Deno.serve(async (req) => {
  const cors = corsFor(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  // Check the caller is signed in with MFA.
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  );
  const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
  if (userErr || !userData?.user) return json({ error: 'Not signed in' }, 401);
  try {
    if (jwtClaims(jwt).aal !== 'aal2') return json({ error: 'MFA required' }, 403);
  } catch {
    return json({ error: 'Not signed in' }, 401);
  }
  const folder = userData.user.id;

  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }

  if (body.action === 'remove') {
    const names: string[] = Array.isArray(body.names) ? body.names.map(String).filter((n: string) => FILE_NAME.test(n)) : [];
    if (!names.length) return json({ removed: 0 });
    const { error } = await admin.storage.from(BUCKET).remove(names.map((n) => `${folder}/${n}`));
    if (error) return json({ error: 'Could not remove old photos' }, 500);
    return json({ removed: names.length });
  }

  if (body.action === 'import') {
    const token = String(body.googleToken ?? '');
    const items = Array.isArray(body.items) ? body.items.slice(0, MAX_ITEMS) : [];
    if (!token || !items.length) return json({ error: 'Bad request' }, 400);

    const saved: string[] = [];
    const failed: string[] = [];
    for (const item of items) {
      try {
        const url = new URL(String(item.baseUrl));
        // Only ever send the Google token to Google's own photo host.
        if (url.protocol !== 'https:' || !url.hostname.endsWith('.googleusercontent.com')) throw new Error('Bad host');
        const res = await fetch(`${url.href}=w${SIZE}-h${SIZE}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error(`Google ${res.status}`);
        if (Number(res.headers.get('Content-Length') ?? 0) > MAX_BYTES) { await res.body?.cancel(); throw new Error('Too big'); }
        const type = (res.headers.get('Content-Type') ?? 'image/jpeg').split(';')[0];
        const name = `gp-${safeId(item.id)}.${EXT[type] ?? 'jpg'}`;
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes.length > MAX_BYTES) throw new Error('Too big');
        const { error } = await admin.storage.from(BUCKET).upload(`${folder}/${name}`, bytes, { contentType: type, upsert: true });
        if (error) throw error;
        saved.push(name);
      } catch (err) {
        console.error('Photo import failed', item?.id, err);
        failed.push(String(item?.id ?? ''));
      }
    }
    return json({ saved, failed });
  }

  if (body.action === 'migrate') {
    // Files saved before per-user folders sit at the bucket root. Single user
    // today, so they all belong to the caller. Folders are listed with id null.
    const { data: root, error } = await admin.storage.from(BUCKET).list('', { limit: 1000 });
    if (error) return json({ error: 'Could not list photos' }, 500);
    let moved = 0;
    for (const f of (root ?? []).filter((x) => x.id && FILE_NAME.test(x.name))) {
      const { error: mvErr } = await admin.storage.from(BUCKET).move(f.name, `${folder}/${f.name}`);
      if (mvErr) console.error('Photo move failed', f.name, mvErr); else moved++;
    }
    return json({ moved });
  }

  return json({ error: 'Unknown action' }, 400);
});

// Cloudflare Pages Functions catch-all handler for /api/*
// Deploy automatically with Cloudflare Pages — no separate Node.js backend required.
// Set GEMINI_API_KEY, BSSA_ACCESS_CODE, SESSION_SECRET, CORS_ORIGIN (optional),
// MEMES_BASE_URL / CLOUDFLARE_MEMES_BASE_URL (optional), MEMES_MANIFEST / CLOUDFLARE_MEMES_MANIFEST (optional),
// MEMES_UPLOAD_SECRET (optional), and R2 binding MEMES_BUCKET (optional)
// in Cloudflare Pages -> Settings -> Environment variables & Bindings.

interface R2PutOptionsLike {
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
}

interface R2ObjectLike {
  key: string;
  size: number;
  etag?: string;
  httpEtag?: string;
  uploaded?: Date;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
}

interface R2ObjectBodyLike extends R2ObjectLike {
  body: ReadableStream | null;
  range?: { offset: number; length: number };
}

interface R2BucketLike {
  list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<{
    objects: R2ObjectLike[];
    truncated: boolean;
    cursor?: string;
  }>;
  get(
    key: string,
    options?: { range?: Headers | { offset?: number; length?: number; suffix?: number } }
  ): Promise<R2ObjectBodyLike | null>;
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob,
    options?: R2PutOptionsLike
  ): Promise<R2ObjectLike | null>;
  delete(keys: string | string[]): Promise<void>;
}

interface PagesEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  BSSA_ACCESS_CODE?: string;
  ADMIN_ACCESS_CODE?: string;
  DEVELOPER_ACCESS_CODE?: string;
  SESSION_SECRET?: string;
  CORS_ORIGIN?: string;
  MEMES_BUCKET?: R2BucketLike;
  MEMES_BASE_URL?: string;
  MEMES_MANIFEST?: string;
  CLOUDFLARE_MEMES_BASE_URL?: string;
  CLOUDFLARE_MEMES_MANIFEST?: string;
  MEMES_UPLOAD_SECRET?: string;
}

type SessionRole = 'admin' | 'student';

interface SessionAuth {
  sub: string;
  role: SessionRole;
  isAdmin: boolean;
}

interface PagesContext {
  request: Request;
  env: PagesEnv;
  params: Record<string, string | string[]>;
}

interface CloudMemeEntry {
  key: string;
  name: string;
  url: string;
  category: 'right' | 'wrong' | 'any';
  source: 'cloudflare-r2' | 'cloudflare-cdn';
  size?: number;
}

interface AnnouncementRecord {
  id: string;
  title: string;
  body: string;
  badge: 'info' | 'update' | 'important';
  authorName: string;
  createdAt: string;
}

const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-2.5-flash';
const ANNOUNCEMENTS_R2_KEY = '_system/announcements.json';
let cachedEphemeralKey: Uint8Array | null = null;
let memoryAnnouncements: AnnouncementRecord[] = [];
const MAX_UPLOAD_BYTES = 24 * 1024 * 1024;
const ALLOWED_VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|mkv|gif)$/i;

function corsHeadersFor(req: Request, env: PagesEnv): Record<string, string> {
  const origin = (req.headers.get('Origin') || '').trim();
  if (!origin) return {};

  const configured = (env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  let allowed = false;
  if (configured.length > 0) {
    allowed = configured.includes(origin.replace(/\/+$/, ''));
  } else {
    try {
      const parsed = new URL(origin);
      const host = parsed.hostname.toLowerCase();
      allowed =
        parsed.protocol === 'https:' || host === 'localhost' || host === '127.0.0.1';
    } catch {
      allowed = false;
    }
  }

  if (!allowed) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    Vary: 'Origin',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, X-Requested-With, X-Memes-Upload-Secret, Range',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
  };
}

function jsonRes(
  req: Request,
  env: PagesEnv,
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeadersFor(req, env),
      ...extraHeaders,
    },
  });
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
}

function stripJsonFences(raw: string): string {
  const t = (raw || '').trim();
  const fenced = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : t;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes('base64,') ? b64.split('base64,')[1] || '' : b64;
  const bin = atob(clean.trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function getHmacKey(env: PagesEnv): Promise<CryptoKey> {
  let rawSecret: Uint8Array;
  if (env.SESSION_SECRET && env.SESSION_SECRET.trim()) {
    rawSecret = new TextEncoder().encode(env.SESSION_SECRET.trim());
  } else {
    if (!cachedEphemeralKey) {
      cachedEphemeralKey = crypto.getRandomValues(new Uint8Array(32));
    }
    rawSecret = cachedEphemeralKey;
  }
  const hash = await crypto.subtle.digest(
    'SHA-256',
    rawSecret.buffer.slice(rawSecret.byteOffset, rawSecret.byteOffset + rawSecret.byteLength) as ArrayBuffer
  );
  return crypto.subtle.importKey('raw', hash, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
}

async function signToken(userId: string, role: SessionRole, env: PagesEnv): Promise<string> {
  const payloadObj = { sub: userId, role, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 };
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(payloadObj)));
  const key = await getHmacKey(env);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifyToken(token: string, env: PagesEnv): Promise<SessionAuth | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const key = await getHmacKey(env);
    const sigBytes = fromBase64Url(sig);
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer.slice(sigBytes.byteOffset, sigBytes.byteOffset + sigBytes.byteLength) as ArrayBuffer,
      new TextEncoder().encode(payload)
    );
    if (!ok) return null;
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) return null;
    const role: SessionRole = parsed.role === 'admin' ? 'admin' : 'student';
    return { sub: parsed.sub, role, isAdmin: role === 'admin' };
  } catch {
    return null;
  }
}

async function sha256Equal(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const ba = new Uint8Array(ha);
  const bb = new Uint8Array(hb);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < ba.length; i++) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0;
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

async function getAuthenticatedSession(req: Request, env: PagesEnv): Promise<SessionAuth | null> {
  const cookies = parseCookies(req.headers.get('Cookie'));
  const authHeader = req.headers.get('Authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const token = bearer || cookies.bssa_session || '';
  if (!token) return null;
  return verifyToken(token, env);
}

function hasMutationCsrfCheck(req: Request, env: PagesEnv): boolean {
  const authHeader = req.headers.get('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) return true;
  if (req.headers.get('X-Requested-With') === 'XMLHttpRequest') return true;
  const origin = (req.headers.get('Origin') || '').trim();
  if (origin && Object.keys(corsHeadersFor(req, env)).length > 0) return true;
  return false;
}

async function requireAdmin(
  req: Request,
  env: PagesEnv
): Promise<{ ok: true; session: SessionAuth } | { ok: false; status: 401 | 403; error: string }> {
  if (req.method !== 'GET' && !hasMutationCsrfCheck(req, env)) {
    return { ok: false, status: 403, error: 'არავალიდური მოთხოვნის წყარო.' };
  }
  const session = await getAuthenticatedSession(req, env);
  if (!session) {
    return { ok: false, status: 401, error: 'ავტორიზაცია აუცილებელია — გაიარე ადმინის სესია.' };
  }
  if (!session.isAdmin) {
    return { ok: false, status: 403, error: 'წვდომა აკრძალულია — საჭიროა ადმინის უფლებები.' };
  }
  return { ok: true, session };
}

async function verifyPasscodeForRole(
  cleanPass: string,
  env: PagesEnv,
  adminOnly = false
): Promise<{ ok: true; role: SessionRole } | { ok: false; status: 401 | 403 | 503; error: string }> {
  const devCode = (env.DEVELOPER_ACCESS_CODE || env.ADMIN_ACCESS_CODE || '').trim().toLowerCase();
  const bssaCode = (env.BSSA_ACCESS_CODE || '').trim().toLowerCase();

  if (adminOnly && !devCode) {
    return {
      ok: false,
      status: 503,
      error: 'ADMIN_ACCESS_CODE ან DEVELOPER_ACCESS_CODE არ არის დაყენებული Cloudflare Environment Variables-ში.',
    };
  }
  if (!devCode && !bssaCode) {
    return {
      ok: false,
      status: 503,
      error: 'BSSA_ACCESS_CODE ან ADMIN_ACCESS_CODE არ არის დაყენებული Cloudflare Environment Variables-ში.',
    };
  }
  if (devCode && (await sha256Equal(cleanPass, devCode))) {
    return { ok: true, role: 'admin' };
  }
  if (bssaCode && (await sha256Equal(cleanPass, bssaCode))) {
    if (adminOnly) {
      return { ok: false, status: 403, error: 'წვდომა აკრძალულია — საჭიროა დეველოპერის კოდი.' };
    }
    return { ok: true, role: 'student' };
  }
  return { ok: false, status: 401, error: 'კოდური სიტყვა / დეველოპერის კოდი არასწორია.' };
}

function isPlaceholderEnvValue(raw: string): boolean {
  const t = raw.trim();
  if (!t) return true;
  if (/^(?:MY_|YOUR_|TEST$|DEMO$|NONE$|NULL$|UNDEFINED$|<|\[)/i.test(t)) return true;
  if (/(?:example\.com|example\.org|example\.net|yourdomain|your-domain|your-bucket|your-subdomain)/i.test(t)) {
    return true;
  }
  return false;
}

function isAllowedPublicHttpsUrl(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (isPlaceholderEnvValue(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const h = parsed.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '::1' ||
      h.endsWith('.local') ||
      h.endsWith('.internal') ||
      /^10\./.test(h) ||
      /^127\./.test(h) ||
      /^169\.254\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function resolveMemesBaseUrl(env: PagesEnv): string {
  const raw = String(env.MEMES_BASE_URL || env.CLOUDFLARE_MEMES_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (!raw || !isAllowedPublicHttpsUrl(raw)) return '';
  return raw;
}

function getRawMemesManifest(env: PagesEnv): string {
  const raw = String(env.MEMES_MANIFEST || env.CLOUDFLARE_MEMES_MANIFEST || '').trim();
  if (!raw || isPlaceholderEnvValue(raw)) return '';
  return raw;
}

function classifyMemeCategory(keyOrName: string, explicit?: string): 'right' | 'wrong' | 'any' {
  if (explicit === 'right' || explicit === 'wrong' || explicit === 'any') return explicit;
  const n = keyOrName.toLowerCase();
  if (
    n.startsWith('wrong/') ||
    n.includes('/wrong/') ||
    n.includes('wrong') ||
    n.includes('bad') ||
    n.includes('fail') ||
    n.includes('araswori') ||
    n.includes('lose')
  ) {
    return 'wrong';
  }
  if (
    n.startsWith('right/') ||
    n.includes('/right/') ||
    n.includes('right') ||
    n.includes('good') ||
    n.includes('win') ||
    n.includes('swori') ||
    n.includes('correct')
  ) {
    return 'right';
  }
  return 'any';
}

function sanitizeMemeKey(rawKey: string): string | null {
  const clean = rawKey.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!clean || clean.includes('..') || clean.length > 220) return null;
  if (!/^[A-Za-z0-9._/-]+$/.test(clean)) return null;
  if (!ALLOWED_VIDEO_EXT_RE.test(clean)) return null;
  return clean;
}

function inferVideoContentType(keyOrName: string, existing?: string): string {
  if (existing && existing.startsWith('video/')) return existing;
  if (existing === 'image/gif') return existing;
  const l = keyOrName.toLowerCase();
  if (l.endsWith('.webm')) return 'video/webm';
  if (l.endsWith('.mov')) return 'video/quicktime';
  if (l.endsWith('.mkv')) return 'video/x-matroska';
  if (l.endsWith('.gif')) return 'image/gif';
  return 'video/mp4';
}

function parseManifestMemes(raw: string | undefined): CloudMemeEntry[] {
  const text = (raw || '').trim();
  if (!text || isPlaceholderEnvValue(text)) return [];
  const entries: CloudMemeEntry[] = [];
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text) as unknown;
      if (!Array.isArray(parsed)) return [];
      parsed.forEach((item, idx) => {
        if (typeof item === 'string' && isAllowedPublicHttpsUrl(item)) {
          const cleanUrl = item.trim();
          const name = decodeURIComponent(
            cleanUrl.split('/').pop()?.split('?')[0] || `meme-${idx + 1}.mp4`
          );
          entries.push({
            key: `cdn_${idx}`,
            name,
            url: cleanUrl,
            category: classifyMemeCategory(name),
            source: 'cloudflare-cdn',
          });
        } else if (item && typeof item === 'object') {
          const obj = item as { url?: string; name?: string; category?: string };
          if (obj.url && isAllowedPublicHttpsUrl(obj.url)) {
            const cleanUrl = obj.url.trim();
            const name =
              (obj.name || '').trim() ||
              decodeURIComponent(cleanUrl.split('/').pop()?.split('?')[0] || `meme-${idx + 1}.mp4`);
            entries.push({
              key: `cdn_${idx}`,
              name,
              url: cleanUrl,
              category: classifyMemeCategory(name, obj.category),
              source: 'cloudflare-cdn',
            });
          }
        }
      });
      return entries;
    } catch {
      return [];
    }
  }
  text
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter((s) => isAllowedPublicHttpsUrl(s))
    .forEach((u, idx) => {
      const name = decodeURIComponent(u.split('/').pop()?.split('?')[0] || `meme-${idx + 1}.mp4`);
      entries.push({
        key: `cdn_${idx}`,
        name,
        url: u,
        category: classifyMemeCategory(name),
        source: 'cloudflare-cdn',
      });
    });
  return entries;
}

async function collectCloudflareMemes(env: PagesEnv): Promise<CloudMemeEntry[]> {
  const out: CloudMemeEntry[] = [];
  const baseUrl = resolveMemesBaseUrl(env);

  if (env.MEMES_BUCKET) {
    try {
      let cursor: string | undefined;
      let rounds = 0;
      do {
        const listed = await env.MEMES_BUCKET.list({ limit: 500, cursor });
        for (const obj of listed.objects || []) {
          if (!ALLOWED_VIDEO_EXT_RE.test(obj.key)) continue;
          const cleanKey = obj.key.replace(/^\/+/, '');
          const encodedPath = cleanKey
            .split('/')
            .map((seg) => encodeURIComponent(seg))
            .join('/');
          const playUrl = baseUrl
            ? `${baseUrl}/${encodedPath}`
            : `/api/media/memes/file?key=${encodeURIComponent(cleanKey)}`;
          const fileName = cleanKey.split('/').pop() || cleanKey;
          out.push({
            key: cleanKey,
            name: fileName,
            url: playUrl,
            category: classifyMemeCategory(cleanKey),
            source: 'cloudflare-r2',
            size: obj.size,
          });
        }
        cursor = listed.truncated ? listed.cursor : undefined;
        rounds += 1;
      } while (cursor && rounds < 4);
    } catch {
      // ignore R2 list errors and still check manifest
    }
  }

  const manifestEntries = parseManifestMemes(getRawMemesManifest(env));
  const seenUrls = new Set(out.map((e) => e.url));
  for (const m of manifestEntries) {
    if (!seenUrls.has(m.url)) {
      seenUrls.add(m.url);
      out.push(m);
    }
  }
  return out;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

async function inflateRawBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  await writer.write(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  await writer.close();
  const buf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(buf);
}

async function extractTextFromDocxBytes(bytes: Uint8Array): Promise<string> {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 0;
    while (offset + 30 < bytes.length) {
      const sig = view.getUint32(offset, true);
      if (sig !== 0x04034b50) {
        offset += 1;
        continue;
      }
      const flags = view.getUint16(offset + 6, true);
      const compression = view.getUint16(offset + 8, true);
      const compSize = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const nameStart = offset + 30;
      const dataStart = nameStart + nameLen + extraLen;
      const entryName = new TextDecoder().decode(bytes.subarray(nameStart, nameStart + nameLen));

      let entryEnd = dataStart + compSize;
      if ((flags & 0x08) !== 0 && compSize === 0) {
        let scan = dataStart;
        while (scan + 4 <= bytes.length) {
          if (bytes[scan] === 0x50 && bytes[scan + 1] === 0x4b && (bytes[scan + 2] === 0x03 || bytes[scan + 2] === 0x07)) {
            break;
          }
          scan++;
        }
        entryEnd = scan;
      }

      if (entryName === 'word/document.xml') {
        const slice = bytes.subarray(dataStart, Math.min(entryEnd, bytes.length));
        const xmlBytes = compression === 0 ? slice : compression === 8 ? await inflateRawBytes(slice) : new Uint8Array();
        const xml = new TextDecoder().decode(xmlBytes);
        const stripped = xml
          .replace(/<\/w:p>/g, '\n')
          .replace(/<w:tab\/>/g, ' ')
          .replace(/<w:br[^>]*\/>/g, '\n')
          .replace(/<[^>]+>/g, '');
        return decodeXmlEntities(stripped).replace(/\n{3,}/g, '\n\n').trim();
      }
      offset = Math.max(offset + 4, entryEnd);
    }
  } catch {
    // ignore malformed docx
  }
  return '';
}

async function callGeminiWithModel(
  apiKey: string,
  model: string,
  payload: Record<string, unknown>
): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    }
  );

  const rawText = await res.text();
  let data: {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    error?: { message?: string; code?: number };
  } = {};
  try {
    data = JSON.parse(rawText) as typeof data;
  } catch {
    data = { error: { message: rawText.slice(0, 220) || `Gemini HTTP ${res.status}` } };
  }

  if (!res.ok) {
    const errMsg = data?.error?.message || `Gemini API error (${res.status})`;
    const err = new Error(errMsg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return (data?.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || '')
    .join('')
    .trim();
}

async function callGeminiApi(apiKey: string, payload: Record<string, unknown>, env?: PagesEnv) {
  const primaryModel = (env?.GEMINI_MODEL || GEMINI_MODEL).trim() || GEMINI_MODEL;
  try {
    return await callGeminiWithModel(apiKey, primaryModel, payload);
  } catch (firstErr: unknown) {
    const e = firstErr as { status?: number; message?: string };
    const msg = String(e?.message || '').toLowerCase();

    // Retry without thinkingConfig if the model/key rejects thinkingLevel
    if (e?.status === 400 && msg.includes('thinking') && payload.generationConfig) {
      const genCfg = { ...(payload.generationConfig as Record<string, unknown>) };
      delete genCfg.thinkingConfig;
      return await callGeminiWithModel(apiKey, primaryModel, { ...payload, generationConfig: genCfg });
    }

    // Fallback to GEMINI_FALLBACK_MODEL only when primary model is not found (404)
    if (
      (e?.status === 404 || msg.includes('not found') || msg.includes('is not supported')) &&
      primaryModel !== GEMINI_FALLBACK_MODEL
    ) {
      try {
        return await callGeminiWithModel(apiKey, GEMINI_FALLBACK_MODEL, payload);
      } catch (secondErr: unknown) {
        const se = secondErr as { status?: number; message?: string };
        if (se?.status === 400 && String(se?.message || '').toLowerCase().includes('thinking') && payload.generationConfig) {
          const genCfg = { ...(payload.generationConfig as Record<string, unknown>) };
          delete genCfg.thinkingConfig;
          return await callGeminiWithModel(apiKey, GEMINI_FALLBACK_MODEL, { ...payload, generationConfig: genCfg });
        }
        throw secondErr;
      }
    }

    throw firstErr;
  }
}

async function loadAnnouncements(env: PagesEnv): Promise<AnnouncementRecord[]> {
  if (env.MEMES_BUCKET) {
    try {
      const obj = await env.MEMES_BUCKET.get(ANNOUNCEMENTS_R2_KEY);
      if (obj?.body) {
        const text = await new Response(obj.body).text();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          memoryAnnouncements = parsed as AnnouncementRecord[];
          return memoryAnnouncements;
        }
      }
    } catch {
      // fall through to memoryAnnouncements
    }
  }
  return memoryAnnouncements;
}

async function saveAnnouncements(env: PagesEnv, list: AnnouncementRecord[]): Promise<void> {
  memoryAnnouncements = list.slice(0, 60);
  if (env.MEMES_BUCKET) {
    try {
      await env.MEMES_BUCKET.put(ANNOUNCEMENTS_R2_KEY, JSON.stringify(memoryAnnouncements), {
        httpMetadata: { contentType: 'application/json; charset=utf-8', cacheControl: 'no-store' },
      });
    } catch {
      // ignore R2 write errors
    }
  }
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request: req, env } = context;
  const url = new URL(req.url);
  const path = url.pathname;

  if (req.method === 'OPTIONS') {
    const cors = corsHeadersFor(req, env);
    const hasOrigin = Boolean(req.headers.get('Origin'));
    return new Response(null, {
      status: hasOrigin && Object.keys(cors).length === 0 ? 403 : 204,
      headers: cors,
    });
  }

  // Minimal public health probe (operational config moved to /api/admin/status)
  if (path === '/api/health' && req.method === 'GET') {
    return jsonRes(req, env, {
      ok: true,
      runtime: 'cloudflare-pages',
      timestamp: new Date().toISOString(),
    });
  }

  // Developer-only detailed server & Cloudflare diagnostics
  if (path === '/api/admin/status' && req.method === 'GET') {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
    const memes = await collectCloudflareMemes(env);
    const manifestEntries = parseManifestMemes(getRawMemesManifest(env));
    return jsonRes(req, env, {
      ok: true,
      runtime: 'cloudflare-pages',
      geminiConfigured: Boolean((env.GEMINI_API_KEY || '').trim() && !isPlaceholderEnvValue(env.GEMINI_API_KEY || '')),
      bssaConfigured: Boolean((env.BSSA_ACCESS_CODE || '').trim()),
      adminConfigured: Boolean((env.DEVELOPER_ACCESS_CODE || env.ADMIN_ACCESS_CODE || '').trim()),
      sessionSecretConfigured: Boolean((env.SESSION_SECRET || '').trim()),
      r2Configured: Boolean(env.MEMES_BUCKET),
      memesBaseConfigured: Boolean(resolveMemesBaseUrl(env)),
      manifestConfigured: manifestEntries.length > 0,
      memesCount: memes.length,
      timestamp: new Date().toISOString(),
    });
  }

  // =========================================================================
  // Gemini AI Routes
  // =========================================================================
  if (path === '/api/gemini/chat' && req.method === 'POST') {
    if (!env.GEMINI_API_KEY) {
      return jsonRes(
        req,
        env,
        { error: 'GEMINI_API_KEY არ არის დაყენებული Cloudflare Environment Variables-ში.' },
        500
      );
    }
    try {
      const body = (await req.json()) as {
        messages?: { role: 'user' | 'model'; text: string }[];
        context?: {
          track?: string;
          subjectName?: string;
          semester?: string;
          currentQuestion?: {
            num?: number;
            question?: string;
            options?: string[];
            correctAnswer?: string;
            answer?: string;
          } | null;
        };
      };

      if (!Array.isArray(body.messages) || body.messages.length === 0) {
        return jsonRes(req, env, { error: 'შეტყობინებების სია ცარიელია.' }, 400);
      }

      const trackLabel =
        body.context?.track === 'abiturient'
          ? 'აბიტურიენტი (ეროვნული გამოცდების მომზადება)'
          : 'ბსსა სტუდენტი (ბათუმის სახელმწიფო საზღვაო აკადემია)';

      let systemInstruction = `შენ ხარ მეგობრული, ზუსტი და კომპეტენტური სასწავლო ასისტენტი (Gemini AI) ერთიან საგამოცდო პლატფორმაზე.
მომხმარებლის მიმართულება: ${trackLabel}.
მიმდინარე საგანი: ${body.context?.subjectName || 'ზოგადი'}${body.context?.semester ? ` (${body.context.semester})` : ''}.
უპასუხე ქართულ ენაზე (თუ კითხვა სხვა ენაზე არ არის დასმული, მაგ. ინგლისური ენის ტესტი).
ახსენი მკაფიოდ, სტრუქტურირებულად და გასაგებად. ფორმულები და მთავარი ცნებები გამოყავი ნათლად.`;

      if (body.context?.currentQuestion?.question) {
        const q = body.context.currentQuestion;
        systemInstruction += `\n\nმომხმარებლის ეკრანზე ამჟამად გახსნილი კითხვა (#${q.num ?? ''}):\n"${q.question}"`;
        if (Array.isArray(q.options) && q.options.length > 0) {
          systemInstruction += `\nვარიანტები: ${q.options.join(' | ')}`;
        }
        if (q.correctAnswer) systemInstruction += `\nბაზაში მითითებული სწორი პასუხი: ${q.correctAnswer}`;
        if (q.answer) systemInstruction += `\nბილეთის სწორი პასუხი: ${q.answer}`;
      }

      const contents = body.messages
        .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
        .slice(-16)
        .map((m) => ({
          role: m.role === 'model' ? 'model' : 'user',
          parts: [{ text: m.text }],
        }));

      const text = await callGeminiApi(
        env.GEMINI_API_KEY,
        {
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
        },
        env
      );

      return jsonRes(req, env, { text });
    } catch (err: unknown) {
      const e = err as { status?: number; message?: string };
      return jsonRes(
        req,
        env,
        { error: e?.message || 'Gemini AI სერვისთან დაკავშირება ვერ მოხერხდა.' },
        e?.status || 500
      );
    }
  }

  if (path === '/api/gemini/explain' && req.method === 'POST') {
    if (!env.GEMINI_API_KEY) {
      return jsonRes(
        req,
        env,
        { error: 'GEMINI_API_KEY არ არის დაყენებული Cloudflare Environment Variables-ში.' },
        500
      );
    }
    try {
      const { question, options, selectedOption, correctAnswer, answer, subjectName, track } =
        (await req.json()) as {
          question?: string;
          options?: string[];
          selectedOption?: string | null;
          correctAnswer?: string;
          answer?: string;
          subjectName?: string;
          track?: string;
        };

      if (!question || typeof question !== 'string') {
        return jsonRes(req, env, { error: 'კითხვის ტექსტი აუცილებელია.' }, 400);
      }

      const trackLabel =
        track === 'abiturient'
          ? 'აბიტურიენტი (ეროვნული გამოცდა)'
          : 'ბსსა სტუდენტი (საზღვაო აკადემია)';

      const lines = [
        `მიმართულება: ${trackLabel}`,
        `საგანი: ${subjectName || 'ზოგადი'}`,
        `კითხვა: ${question}`,
      ];
      if (Array.isArray(options) && options.length > 0) lines.push(`ვარიანტები: ${options.join(' | ')}`);
      if (selectedOption) lines.push(`სტუდენტის არჩეული პასუხი: ${selectedOption}`);
      if (correctAnswer) lines.push(`სწორი პასუხი: ${correctAnswer}`);
      if (answer) lines.push(`ბილეთის პასუხი: ${answer}`);
      lines.push(
        'მოამზადე მოკლე, ზუსტი და მეგობრული ქართულენოვანი განმარტება 3 ველად: whyWrong, correctRule, memoryTip.'
      );

      const text = await callGeminiApi(
        env.GEMINI_API_KEY,
        {
          systemInstruction: {
            parts: [
              {
                text: 'შენ ხარ ზუსტი აკადემიური ტუტორი. უპასუხე მხოლოდ მოთხოვნილი JSON სტრუქტურით, ქართულ ენაზე, ლაკონურად და გასაგებად.',
              },
            ],
          },
          contents: [{ role: 'user', parts: [{ text: lines.join('\n') }] }],
          generationConfig: {
            thinkingConfig: { thinkingLevel: 'LOW' },
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                whyWrong: { type: 'STRING' },
                correctRule: { type: 'STRING' },
                memoryTip: { type: 'STRING' },
              },
              required: ['whyWrong', 'correctRule', 'memoryTip'],
            },
          },
        },
        env
      );

      const parsed = JSON.parse(stripJsonFences(text) || '{}') as {
        whyWrong?: string;
        correctRule?: string;
        memoryTip?: string;
      };

      return jsonRes(req, env, {
        whyWrong: parsed.whyWrong || 'არჩეული ვარიანტი არ შეესაბამება საკვანძო წესს.',
        correctRule: parsed.correctRule || 'გადაამოწმე სწორი პასუხის განმარტება კონსპექტში.',
        memoryTip: parsed.memoryTip || 'დაიმახსოვრე მთავარი ტერმინი კითხვის პირობიდან.',
      });
    } catch (err: unknown) {
      const e = err as { status?: number; message?: string };
      return jsonRes(
        req,
        env,
        { error: e?.message || 'AI განმარტების მიღება ვერ მოხერხდა.' },
        e?.status || 500
      );
    }
  }

  if (path === '/api/gemini/generate-quiz' && req.method === 'POST') {
    if (!env.GEMINI_API_KEY) {
      return jsonRes(
        req,
        env,
        { error: 'GEMINI_API_KEY არ არის დაყენებული Cloudflare Environment Variables-ში.' },
        500
      );
    }
    try {
      const {
        sourceText,
        pdfBase64,
        pdfUrl,
        fileBase64,
        fileMimeType,
        fileName,
        subjectName,
        format,
        count,
        track,
      } = (await req.json()) as {
        sourceText?: string;
        pdfBase64?: string;
        pdfUrl?: string;
        fileBase64?: string;
        fileMimeType?: string;
        fileName?: string;
        subjectName?: string;
        format?: 'mc' | 'ticket';
        count?: number;
        track?: string;
      };

      const safeCount = Math.min(20, Math.max(2, Number(count) || 5));
      const quizFormat = format === 'ticket' ? 'ticket' : 'mc';

      let resolvedPdfBase64 = typeof pdfBase64 === 'string' ? pdfBase64.trim() : '';
      if (resolvedPdfBase64.includes('base64,')) {
        resolvedPdfBase64 = resolvedPdfBase64.split('base64,')[1] || '';
      }

      if (!resolvedPdfBase64 && pdfUrl && isAllowedPublicHttpsUrl(pdfUrl)) {
        try {
          const pdfFetch = await fetch(pdfUrl);
          if (pdfFetch.ok) {
            const ab = await pdfFetch.arrayBuffer();
            if (ab.byteLength > 0 && ab.byteLength <= 14 * 1024 * 1024) {
              resolvedPdfBase64 = bytesToBase64(new Uint8Array(ab));
            }
          }
        } catch {
          // ignore fetch failures
        }
      }

      let cleanText = typeof sourceText === 'string' ? sourceText.trim() : '';
      let inlineImagePart: { mimeType: string; data: string } | null = null;

      if (typeof fileBase64 === 'string' && fileBase64.trim()) {
        const rawB64 = fileBase64.includes('base64,')
          ? fileBase64.split('base64,')[1] || ''
          : fileBase64.trim();
        const lowerName = String(fileName || '').toLowerCase();
        const mime = String(fileMimeType || '').toLowerCase();

        if (mime === 'application/pdf' || lowerName.endsWith('.pdf')) {
          resolvedPdfBase64 = rawB64;
        } else if (
          mime.startsWith('image/') &&
          ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(mime)
        ) {
          inlineImagePart = { mimeType: mime, data: rawB64 };
        } else if (mime.includes('wordprocessingml') || lowerName.endsWith('.docx')) {
          const docxText = await extractTextFromDocxBytes(base64ToBytes(rawB64));
          if (docxText.length < 20) {
            return jsonRes(
              req,
              env,
              { error: 'DOCX ფაილიდან ტექსტის ამოღება ვერ მოხერხდა. სცადე PDF ან TXT ფორმატი.' },
              400
            );
          }
          cleanText = cleanText ? `${cleanText}\n\n${docxText}` : docxText;
        } else {
          const decodedText = new TextDecoder().decode(base64ToBytes(rawB64)).trim();
          cleanText = cleanText ? `${cleanText}\n\n${decodedText}` : decodedText;
        }
      }

      if (!resolvedPdfBase64 && !inlineImagePart && cleanText.length < 20) {
        return jsonRes(
          req,
          env,
          { error: 'ჩააგდე ფაილი (PDF, DOCX, TXT, სურათი) ან ჩასვი მინიმუმ 20 სიმბოლო ტექსტი.' },
          400
        );
      }

      const trackLabel =
        track === 'abiturient' ? 'აბიტურიენტების ეროვნული გამოცდა' : 'ბსსა საგამოცდო კურსი';

      const promptText =
        quizFormat === 'mc'
          ? `საგანი: ${subjectName || 'ზოგადი'} (${trackLabel}).${fileName ? `\nწყარო ფაილი: ${fileName}` : ''}
მოწოდებული მასალის მიხედვით შექმენი ზუსტად ${safeCount} სავარაუდო საგამოცდო ტესტური კითხვა ქართულ ენაზე (თუ მასალა ინგლისურადაა, საჭირო ტერმინები შეინარჩუნე).
თითოეულ კითხვას უნდა ჰქონდეს ზუსტად 4 პასუხის ვარიანტი (options) და ერთ-ერთი მათგანი სიტყვასიტყვით უნდა ემთხვეოდეს correct_answer ველს.`
          : `საგანი: ${subjectName || 'ზოგადი'} (${trackLabel}).${fileName ? `\nწყარო ფაილი: ${fileName}` : ''}
მოწოდებული მასალის მიხედვით შექმენი ზუსტად ${safeCount} სავარაუდო საგამოცდო ბილეთის კითხვა და თითოეულის სრული პასუხი (answer) ქართულ ენაზე.`;

      const parts: Record<string, unknown>[] = [];
      if (resolvedPdfBase64) {
        parts.push({ inlineData: { mimeType: 'application/pdf', data: resolvedPdfBase64 } });
      }
      if (inlineImagePart) {
        parts.push({ inlineData: inlineImagePart });
      }
      if (cleanText) {
        parts.push({ text: `სასწავლო მასალა / კონსპექტი:\n${cleanText.slice(0, 45000)}` });
      }
      parts.push({ text: promptText });

      const text = await callGeminiApi(
        env.GEMINI_API_KEY,
        {
          systemInstruction: {
            parts: [
              {
                text: 'შენ ხარ გამოცდილი პროფესორი და ტესტების ავტორი. შექმენი მხოლოდ ფაქტობრივად ზუსტი საგამოცდო კითხვები JSON ფორმატში.',
              },
            ],
          },
          contents: [{ role: 'user', parts }],
          generationConfig: {
            thinkingConfig: { thinkingLevel: 'LOW' },
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  question: { type: 'STRING' },
                  topic: { type: 'STRING' },
                  options: { type: 'ARRAY', items: { type: 'STRING' } },
                  correct_answer: { type: 'STRING' },
                  answer: { type: 'STRING' },
                },
                required:
                  quizFormat === 'mc' ? ['question', 'options', 'correct_answer'] : ['question', 'answer'],
              },
            },
          },
        },
        env
      );

      const rawList = JSON.parse(stripJsonFences(text) || '[]');
      if (!Array.isArray(rawList)) {
        return jsonRes(req, env, { error: 'AI-მ არასტანდარტული ფორმატი დააბრუნა.' }, 502);
      }

      const normalized = rawList
        .filter((q: any) => q && typeof q.question === 'string' && q.question.trim())
        .map((q: any) => {
          if (quizFormat === 'ticket') {
            return {
              question: String(q.question).trim(),
              topic: typeof q.topic === 'string' ? q.topic.trim() : undefined,
              answer: String(q.answer || q.correct_answer || '').trim(),
            };
          }
          const opts: string[] = Array.isArray(q.options)
            ? q.options.map((o: any) => String(o).trim()).filter(Boolean).slice(0, 4)
            : [];
          let correct = typeof q.correct_answer === 'string' ? q.correct_answer.trim() : '';
          if (opts.length > 0 && !opts.includes(correct)) correct = opts[0];
          return {
            question: String(q.question).trim(),
            topic: typeof q.topic === 'string' ? q.topic.trim() : undefined,
            options: opts,
            correct_answer: correct,
          };
        })
        .filter((q: any) => (quizFormat === 'ticket' ? Boolean(q.answer) : q.options.length >= 2));

      return jsonRes(req, env, { questions: normalized });
    } catch (err: unknown) {
      const e = err as { status?: number; message?: string };
      return jsonRes(
        req,
        env,
        { error: e?.message || 'კითხვების გენერაცია ვერ მოხერხდა.' },
        e?.status || 500
      );
    }
  }

  // =========================================================================
  // BSSA & Admin Passphrase Gate Routes
  // =========================================================================
  if ((path === '/api/auth/bssa/passcode' || path === '/api/auth/admin/passcode') && req.method === 'POST') {
    const { passcode, uid } = (await req.json()) as { passcode?: string; uid?: string };
    const cleanPass = String(passcode || '').trim().toLowerCase();
    if (!cleanPass) {
      return jsonRes(req, env, { error: 'გთხოვ შეიყვანო კოდური სიტყვა.' }, 400);
    }
    const adminOnly = path === '/api/auth/admin/passcode';
    const verified = await verifyPasscodeForRole(cleanPass, env, adminOnly);
    if (!verified.ok) {
      return jsonRes(req, env, { error: verified.error }, verified.status);
    }

    const studentUid = sanitizeId(String(uid || '')) || 'bssa_portal';
    const portalId = `bssa_portal:${studentUid}`;
    const token = await signToken(portalId, verified.role, env);
    const cookie = `bssa_session=${encodeURIComponent(token)}; Path=/; Max-Age=${7 * 24 * 60 * 60}; HttpOnly; SameSite=None; Secure; Partitioned`;
    const isAdmin = verified.role === 'admin';

    return jsonRes(
      req,
      env,
      {
        user: {
          id: portalId,
          uid: studentUid,
          email: '',
          name: isAdmin ? 'დეველოპერი (ბსსა)' : 'ბსსა სტუდენტი',
          faculty: '',
          studentCode: 'ST-' + studentUid.slice(-6).toUpperCase(),
          role: verified.role,
          isAdmin,
          createdAt: new Date().toISOString(),
        },
        role: verified.role,
        isAdmin,
        token,
      },
      200,
      { 'Set-Cookie': cookie }
    );
  }

  if ((path === '/api/auth/bssa/me' || path === '/api/auth/admin/me') && req.method === 'GET') {
    const session = await getAuthenticatedSession(req, env);
    if (!session) return jsonRes(req, env, { user: null, role: null, isAdmin: false });
    const studentUid = session.sub.startsWith('bssa_portal:')
      ? session.sub.slice('bssa_portal:'.length)
      : session.sub;
    return jsonRes(req, env, {
      user: {
        id: session.sub,
        uid: studentUid,
        email: '',
        name: session.isAdmin ? 'დეველოპერი (ბსსა)' : 'ბსსა სტუდენტი',
        faculty: '',
        studentCode: 'ST-' + studentUid.slice(-6).toUpperCase(),
        role: session.role,
        isAdmin: session.isAdmin,
        createdAt: new Date().toISOString(),
      },
      role: session.role,
      isAdmin: session.isAdmin,
    });
  }

  if ((path === '/api/auth/bssa/logout' || path === '/api/auth/admin/logout') && req.method === 'POST') {
    if (!hasMutationCsrfCheck(req, env)) {
      return jsonRes(req, env, { error: 'არავალიდური მოთხოვნა.' }, 403);
    }
    const cookie =
      'bssa_session=; Path=/; Max-Age=0; HttpOnly; SameSite=None; Secure; Partitioned';
    return jsonRes(req, env, { ok: true }, 200, { 'Set-Cookie': cookie });
  }

  // =========================================================================
  // Developer Broadcasts / Announcements APIs
  // =========================================================================
  if (path === '/api/announcements' && req.method === 'GET') {
    const list = await loadAnnouncements(env);
    return jsonRes(req, env, { announcements: list });
  }

  if (path === '/api/announcements' && req.method === 'POST') {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
    try {
      const bodyJson = (await req.json()) as {
        title?: string;
        body?: string;
        badge?: string;
        authorName?: string;
      };
      const cleanBody = String(bodyJson.body || '').trim().slice(0, 3000);
      if (!cleanBody) {
        return jsonRes(req, env, { error: 'განცხადების ტექსტი ცარიელია.' }, 400);
      }
      const badge: 'info' | 'update' | 'important' =
        bodyJson.badge === 'update' || bodyJson.badge === 'important' ? bodyJson.badge : 'info';
      const item: AnnouncementRecord = {
        id: 'ann_' + crypto.randomUUID(),
        title: String(bodyJson.title || 'დეველოპერის შეტყობინება').trim().slice(0, 120),
        body: cleanBody,
        badge,
        authorName: String(bodyJson.authorName || 'დეველოპერი').trim().slice(0, 80),
        createdAt: new Date().toISOString(),
      };
      const current = await loadAnnouncements(env);
      const next = [item, ...current];
      await saveAnnouncements(env, next);
      return jsonRes(req, env, { announcement: item });
    } catch {
      return jsonRes(req, env, { error: 'განცხადების გამოქვეყნება ვერ მოხერხდა.' }, 500);
    }
  }

  if (path.startsWith('/api/announcements/') && req.method === 'DELETE') {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
    const id = sanitizeId(path.slice('/api/announcements/'.length));
    const current = await loadAnnouncements(env);
    const next = current.filter((a) => a.id !== id);
    await saveAnnouncements(env, next);
    return jsonRes(req, env, { ok: true });
  }

  // =========================================================================
  // Cloudflare R2 / CDN Meme Videos APIs
  // =========================================================================
  if (path === '/api/media/memes' && req.method === 'GET') {
    try {
      const items = await collectCloudflareMemes(env);
      const manifestEntries = parseManifestMemes(getRawMemesManifest(env));
      const right = items.filter((i) => i.category === 'right').map((i) => i.url);
      const wrong = items.filter((i) => i.category === 'wrong').map((i) => i.url);
      const all = items.map((i) => i.url);
      const r2Configured = Boolean(env.MEMES_BUCKET);
      const manifestConfigured = manifestEntries.length > 0;
      const notice =
        items.length === 0 && !r2Configured && !manifestConfigured
          ? 'მიმების ღრუბლოვანი საცავი ჯერ არ არის მიბმული (MEMES_BUCKET ან ვალიდური MEMES_MANIFEST). შეგიძლია ატვირთო ვიდეოები ლოკალურად.'
          : undefined;
      return jsonRes(req, env, {
        ok: true,
        items,
        all,
        right,
        wrong,
        r2Configured,
        manifestConfigured,
        ...(notice ? { notice } : {}),
      });
    } catch {
      return jsonRes(req, env, {
        ok: true,
        items: [],
        all: [],
        right: [],
        wrong: [],
        r2Configured: false,
        manifestConfigured: false,
        notice: 'მიმების სია ამჟამად ცარიელია — აირჩიე ლოკალური ვიდეოები.',
      });
    }
  }

  if (path === '/api/media/memes/file' && req.method === 'GET') {
    if (!env.MEMES_BUCKET) {
      return jsonRes(req, env, { error: 'Cloudflare R2 MEMES_BUCKET არ არის მიბმული.' }, 503);
    }
    const cleanKey = sanitizeMemeKey(url.searchParams.get('key') || '');
    if (!cleanKey) {
      return jsonRes(req, env, { error: 'არავალიდური ვიდეოს გასაღები.' }, 400);
    }
    const obj = await env.MEMES_BUCKET.get(cleanKey, { range: req.headers });
    if (!obj || !obj.body) {
      return jsonRes(req, env, { error: 'ვიდეო ვერ მოიძებნა R2-ში.' }, 404);
    }

    const headers: Record<string, string> = {
      'Content-Type': inferVideoContentType(cleanKey, obj.httpMetadata?.contentType),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
      ...corsHeadersFor(req, env),
    };
    if (obj.httpEtag) headers.ETag = obj.httpEtag;

    let status = 200;
    if (obj.range && typeof obj.range.offset === 'number' && typeof obj.range.length === 'number') {
      const start = obj.range.offset;
      const end = start + obj.range.length - 1;
      headers['Content-Range'] = `bytes ${start}-${end}/${obj.size}`;
      headers['Content-Length'] = String(obj.range.length);
      status = 206;
    } else if (typeof obj.size === 'number') {
      headers['Content-Length'] = String(obj.size);
    }

    return new Response(obj.body, { status, headers });
  }

  if (path === '/api/media/memes/upload' && req.method === 'POST') {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
    if (!env.MEMES_BUCKET) {
      return jsonRes(
        req,
        env,
        { error: 'Cloudflare R2 (MEMES_BUCKET) არ არის კონფიგურირებული.' },
        503
      );
    }

    try {
      let fileName = '';
      let category: 'right' | 'wrong' | 'any' = 'any';
      let contentType = 'video/mp4';
      let bytes: Uint8Array | null = null;

      const reqType = (req.headers.get('Content-Type') || '').toLowerCase();
      if (reqType.includes('multipart/form-data')) {
        const fd = await req.formData();
        const fileField = fd.get('file');
        const catField = String(fd.get('category') || 'any');
        category = catField === 'right' || catField === 'wrong' ? catField : 'any';
        if (!(fileField instanceof File)) {
          return jsonRes(req, env, { error: 'ვიდეო ფაილი არ მოიძებნა.' }, 400);
        }
        fileName = fileField.name || 'meme.mp4';
        contentType = inferVideoContentType(fileName, fileField.type);
        if (fileField.size === 0 || fileField.size > MAX_UPLOAD_BYTES) {
          return jsonRes(req, env, { error: 'ფაილის ზომა უნდა იყოს 24MB-მდე.' }, 400);
        }
        bytes = new Uint8Array(await fileField.arrayBuffer());
      } else {
        const body = (await req.json()) as {
          fileName?: string;
          category?: string;
          contentType?: string;
          dataBase64?: string;
        };
        fileName = String(body.fileName || 'meme.mp4');
        category = body.category === 'right' || body.category === 'wrong' ? body.category : 'any';
        contentType = inferVideoContentType(fileName, body.contentType);
        if (!body.dataBase64) {
          return jsonRes(req, env, { error: 'ვიდეოს მონაცემები ცარიელია.' }, 400);
        }
        bytes = base64ToBytes(body.dataBase64);
        if (bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) {
          return jsonRes(req, env, { error: 'ფაილის ზომა უნდა იყოს 24MB-მდე.' }, 400);
        }
      }

      if (!ALLOWED_VIDEO_EXT_RE.test(fileName)) {
        return jsonRes(req, env, { error: 'მხარდაჭერილია .mp4, .webm, .mov, .m4v, .mkv, .gif ფაილები.' }, 400);
      }
      const safeName = fileName
        .replace(/[^A-Za-z0-9._-]/g, '_')
        .replace(/_{2,}/g, '_')
        .slice(-90);
      const r2Key = `${category}/${Date.now()}_${safeName}`;

      await env.MEMES_BUCKET.put(
        r2Key,
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
        {
          httpMetadata: {
            contentType,
            cacheControl: 'public, max-age=86400',
          },
        }
      );

      const baseUrl = resolveMemesBaseUrl(env);
      const playUrl = baseUrl
        ? `${baseUrl}/${r2Key}`
        : `/api/media/memes/file?key=${encodeURIComponent(r2Key)}`;

      return jsonRes(req, env, {
        ok: true,
        item: {
          key: r2Key,
          name: safeName,
          url: playUrl,
          category,
          source: 'cloudflare-r2',
          size: bytes.length,
        },
      });
    } catch {
      return jsonRes(req, env, { error: 'R2-ზე ატვირთვა ვერ მოხერხდა.' }, 500);
    }
  }

  if (path === '/api/media/memes/file' && req.method === 'DELETE') {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
    if (!env.MEMES_BUCKET) {
      return jsonRes(req, env, { error: 'Cloudflare R2 MEMES_BUCKET არ არის მიბმული.' }, 503);
    }
    const cleanKey = sanitizeMemeKey(url.searchParams.get('key') || '');
    if (!cleanKey) {
      return jsonRes(req, env, { error: 'არავალიდური ვიდეოს გასაღები.' }, 400);
    }
    await env.MEMES_BUCKET.delete(cleanKey);
    return jsonRes(req, env, { ok: true });
  }

  // =========================================================================
  // Media Helpers (YouTube search + Spotify oEmbed)
  // =========================================================================
  if (path === '/api/media/yt-search' && req.method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim();
    if (!q) return jsonRes(req, env, { error: 'საძიებო სიტყვა ცარიელია.' }, 400);
    try {
      const ytRes = await fetch(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=ka`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Accept-Language': 'ka,en;q=0.9',
          },
        }
      );
      if (!ytRes.ok) return jsonRes(req, env, { error: 'YouTube-თან დაკავშირება ვერ მოხერხდა.' }, 502);
      const html = await ytRes.text();
      const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
      if (!match) return jsonRes(req, env, { items: [] });
      const data = JSON.parse(match[1]);
      const sections =
        data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents ||
        [];
      const items: { id: string; title: string; channel: string; duration: string; thumb: string }[] = [];
      for (const sec of sections) {
        for (const entry of sec?.itemSectionRenderer?.contents || []) {
          const v = entry?.videoRenderer;
          if (!v?.videoId) continue;
          items.push({
            id: v.videoId,
            title:
              v.title?.runs?.map((r: { text?: string }) => r.text || '').join('') ||
              v.title?.simpleText ||
              'YouTube ვიდეო',
            channel: v.ownerText?.runs?.[0]?.text || '',
            duration: v.lengthText?.simpleText || '',
            thumb:
              v.thumbnail?.thumbnails?.[v.thumbnail.thumbnails.length - 1]?.url ||
              `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
          });
          if (items.length >= 10) break;
        }
        if (items.length >= 10) break;
      }
      return jsonRes(req, env, { items });
    } catch {
      return jsonRes(req, env, { error: 'YouTube ძებნისას მოხდა შეცდომა.' }, 500);
    }
  }

  if (path === '/api/media/resolve-spotify' && req.method === 'GET') {
    const rawUrl = (url.searchParams.get('url') || '').trim();
    if (!rawUrl) return jsonRes(req, env, { error: 'Spotify ბმული ცარიელია.' }, 400);
    try {
      let targetUrl = rawUrl;
      const uriMatch = rawUrl.match(/^spotify:(track|playlist|album|episode|show|artist):([A-Za-z0-9]+)$/i);
      if (uriMatch) targetUrl = `https://open.spotify.com/${uriMatch[1].toLowerCase()}/${uriMatch[2]}`;
      const parsed = new URL(targetUrl);
      const allowedHosts = new Set(['open.spotify.com', 'spotify.link', 'spoti.fi']);
      if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
        return jsonRes(req, env, { error: 'მხარდაჭერილია მხოლოდ Spotify ბმულები.' }, 400);
      }
      let resolvedUrl = parsed.toString();
      if (parsed.hostname.toLowerCase() !== 'open.spotify.com') {
        const redirectRes = await fetch(resolvedUrl, { method: 'GET', redirect: 'follow' });
        if (redirectRes.url && redirectRes.url.includes('open.spotify.com')) {
          resolvedUrl = redirectRes.url;
        }
      }
      const cleanMatch = resolvedUrl.match(
        /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|playlist|album|episode|show|artist)\/([A-Za-z0-9]+)/i
      );
      if (!cleanMatch) {
        return jsonRes(req, env, { error: 'Spotify კონტენტი ვერ ამოიცნო ბმულიდან.' }, 400);
      }
      const kind = cleanMatch[1].toLowerCase();
      const id = cleanMatch[2];
      const canonicalUrl = `https://open.spotify.com/${kind}/${id}`;
      let embedUrl = `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator`;
      let title = '';
      try {
        const oembedRes = await fetch(
          `https://open.spotify.com/oembed?url=${encodeURIComponent(canonicalUrl)}`
        );
        if (oembedRes.ok) {
          const oembed = (await oembedRes.json()) as { iframe_url?: string; title?: string };
          if (oembed.iframe_url) embedUrl = oembed.iframe_url;
          if (oembed.title) title = oembed.title;
        }
      } catch {
        // fallback to canonical
      }
      return jsonRes(req, env, { embedUrl, title, canonicalUrl });
    } catch {
      return jsonRes(req, env, { error: 'Spotify ბმულის გახსნა ვერ მოხერხდა.' }, 500);
    }
  }

  // Protect content & admin mutation routes with 401/403 even on serverless Cloudflare edge
  if (
    (path.startsWith('/api/library') ||
      path.startsWith('/api/lecturers') ||
      path.startsWith('/api/admin')) &&
    req.method !== 'GET'
  ) {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
  }

  return jsonRes(req, env, { error: 'API endpoint not found.' }, 404);
}

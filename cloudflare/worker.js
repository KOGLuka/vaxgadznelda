// Standalone Cloudflare Worker (for pasting directly into Cloudflare Workers Dashboard -> Edit Code).
// Environment variables / Secrets & Bindings to set in Cloudflare Worker Settings:
//   GEMINI_API_KEY            - Your Google Gemini API Key
//   BSSA_ACCESS_CODE          - Secret passphrase for BSSA student section
//   SESSION_SECRET            - (Optional) Random string for signing BSSA session tokens
//   CORS_ORIGIN               - (Optional) Comma-separated allowed frontend origins
//   MEMES_BUCKET              - (Optional) Cloudflare R2 Bucket binding for Meme Videos
//   MEMES_BASE_URL            - (Optional) Public R2 custom domain URL (also supports CLOUDFLARE_MEMES_BASE_URL)
//   MEMES_MANIFEST            - (Optional) JSON array or comma-separated HTTPS video URLs (also supports CLOUDFLARE_MEMES_MANIFEST)
//   MEMES_UPLOAD_SECRET       - (Optional) Secret header for R2 meme uploads without BSSA login

const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-2.5-flash';
const ANNOUNCEMENTS_R2_KEY = '_system/announcements.json';
let cachedEphemeralKey = null;
let memoryAnnouncements = [];
const MAX_UPLOAD_BYTES = 24 * 1024 * 1024;
const ALLOWED_VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|mkv|gif)$/i;

function corsHeadersFor(req, env) {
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
      allowed = parsed.protocol === 'https:' || host === 'localhost' || host === '127.0.0.1';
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

function jsonRes(req, env, body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeadersFor(req, env),
      ...extra,
    },
  });
}

function sanitizeId(raw) {
  return String(raw || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
}

function stripJsonFences(raw) {
  const t = String(raw || '').trim();
  const fenced = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : t;
}

function base64ToBytes(b64) {
  const clean = b64.includes('base64,') ? b64.split('base64,')[1] || '' : b64;
  const bin = atob(clean.trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function getHmacKey(env) {
  let secretBytes;
  if (env.SESSION_SECRET && String(env.SESSION_SECRET).trim()) {
    secretBytes = new TextEncoder().encode(String(env.SESSION_SECRET).trim());
  } else {
    if (!cachedEphemeralKey) cachedEphemeralKey = crypto.getRandomValues(new Uint8Array(32));
    secretBytes = cachedEphemeralKey;
  }
  const hash = await crypto.subtle.digest('SHA-256', secretBytes);
  return crypto.subtle.importKey('raw', hash, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function signToken(sub, role, env) {
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify({ sub, role, exp: Date.now() + 604800000 })));
  const key = await getHmacKey(env);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifyToken(token, env) {
  try {
    const [payload, sig] = String(token || '').split('.');
    if (!payload || !sig) return null;
    const key = await getHmacKey(env);
    const ok = await crypto.subtle.verify('HMAC', key, fromBase64Url(sig), new TextEncoder().encode(payload));
    if (!ok) return null;
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) return null;
    const role = parsed.role === 'admin' ? 'admin' : 'student';
    return { sub: parsed.sub, role, isAdmin: role === 'admin' };
  } catch {
    return null;
  }
}

async function sha256Equal(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const ba = new Uint8Array(ha);
  const bb = new Uint8Array(hb);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

function parseCookies(header) {
  const out = {};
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

async function getAuthenticatedSession(req, env) {
  const cookies = parseCookies(req.headers.get('Cookie'));
  const auth = req.headers.get('Authorization') || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const token = bearer || cookies.bssa_session || '';
  if (!token) return null;
  return verifyToken(token, env);
}

function hasMutationCsrfCheck(req, env) {
  const auth = req.headers.get('Authorization') || '';
  if (auth.startsWith('Bearer ')) return true;
  if (req.headers.get('X-Requested-With') === 'XMLHttpRequest') return true;
  const origin = (req.headers.get('Origin') || '').trim();
  if (origin && Object.keys(corsHeadersFor(req, env)).length > 0) return true;
  return false;
}

async function requireAdmin(req, env) {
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

async function verifyPasscodeForRole(cleanPass, env, adminOnly = false) {
  const devCode = (env.DEVELOPER_ACCESS_CODE || env.ADMIN_ACCESS_CODE || '').trim().toLowerCase();
  const bssaCode = (env.BSSA_ACCESS_CODE || '').trim().toLowerCase();
  if (adminOnly && !devCode) {
    return { ok: false, status: 503, error: 'ADMIN_ACCESS_CODE ან DEVELOPER_ACCESS_CODE არ არის დაყენებული Worker-ში.' };
  }
  if (!devCode && !bssaCode) {
    return { ok: false, status: 503, error: 'BSSA_ACCESS_CODE ან ADMIN_ACCESS_CODE არ არის დაყენებული Worker-ში.' };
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

function isPlaceholderEnvValue(raw) {
  const t = String(raw || '').trim();
  if (!t) return true;
  if (/^(?:MY_|YOUR_|TEST$|DEMO$|NONE$|NULL$|UNDEFINED$|<|\[)/i.test(t)) return true;
  if (/(?:example\.com|example\.org|example\.net|yourdomain|your-domain|your-bucket|your-subdomain)/i.test(t)) return true;
  return false;
}

function isAllowedPublicHttpsUrl(raw) {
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

function resolveMemesBaseUrl(env) {
  const raw = String(env.MEMES_BASE_URL || env.CLOUDFLARE_MEMES_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw || !isAllowedPublicHttpsUrl(raw)) return '';
  return raw;
}

function getRawMemesManifest(env) {
  const raw = String(env.MEMES_MANIFEST || env.CLOUDFLARE_MEMES_MANIFEST || '').trim();
  if (!raw || isPlaceholderEnvValue(raw)) return '';
  return raw;
}

function classifyMemeCategory(keyOrName, explicit) {
  if (explicit === 'right' || explicit === 'wrong' || explicit === 'any') return explicit;
  const n = String(keyOrName || '').toLowerCase();
  if (n.startsWith('wrong/') || n.includes('/wrong/') || n.includes('wrong') || n.includes('bad') || n.includes('fail') || n.includes('araswori') || n.includes('lose')) {
    return 'wrong';
  }
  if (n.startsWith('right/') || n.includes('/right/') || n.includes('right') || n.includes('good') || n.includes('win') || n.includes('swori') || n.includes('correct')) {
    return 'right';
  }
  return 'any';
}

function sanitizeMemeKey(rawKey) {
  const clean = String(rawKey || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!clean || clean.includes('..') || clean.length > 220) return null;
  if (!/^[A-Za-z0-9._/-]+$/.test(clean)) return null;
  if (!ALLOWED_VIDEO_EXT_RE.test(clean)) return null;
  return clean;
}

function inferVideoContentType(keyOrName, existing) {
  if (existing && existing.startsWith('video/')) return existing;
  if (existing === 'image/gif') return existing;
  const l = String(keyOrName || '').toLowerCase();
  if (l.endsWith('.webm')) return 'video/webm';
  if (l.endsWith('.mov')) return 'video/quicktime';
  if (l.endsWith('.mkv')) return 'video/x-matroska';
  if (l.endsWith('.gif')) return 'image/gif';
  return 'video/mp4';
}

function parseManifestMemes(raw) {
  const text = String(raw || '').trim();
  if (!text || isPlaceholderEnvValue(text)) return [];
  const entries = [];
  if (text.startsWith('[')) {
    try {
      const arr = JSON.parse(text);
      if (!Array.isArray(arr)) return [];
      arr.forEach((item, idx) => {
        if (typeof item === 'string' && isAllowedPublicHttpsUrl(item)) {
          const cleanUrl = item.trim();
          const name = decodeURIComponent(cleanUrl.split('/').pop().split('?')[0] || `meme-${idx + 1}.mp4`);
          entries.push({ key: `cdn_${idx}`, name, url: cleanUrl, category: classifyMemeCategory(name), source: 'cloudflare-cdn' });
        } else if (item && typeof item === 'object' && item.url && isAllowedPublicHttpsUrl(item.url)) {
          const cleanUrl = item.url.trim();
          const name = (item.name || '').trim() || decodeURIComponent(cleanUrl.split('/').pop().split('?')[0] || `meme-${idx + 1}.mp4`);
          entries.push({ key: `cdn_${idx}`, name, url: cleanUrl, category: classifyMemeCategory(name, item.category), source: 'cloudflare-cdn' });
        }
      });
      return entries;
    } catch {
      return [];
    }
  }
  text.split(/[\n,]+/).map((s) => s.trim()).filter((s) => isAllowedPublicHttpsUrl(s)).forEach((u, idx) => {
    const name = decodeURIComponent(u.split('/').pop().split('?')[0] || `meme-${idx + 1}.mp4`);
    entries.push({ key: `cdn_${idx}`, name, url: u, category: classifyMemeCategory(name), source: 'cloudflare-cdn' });
  });
  return entries;
}

async function collectCloudflareMemes(env) {
  const out = [];
  const baseUrl = resolveMemesBaseUrl(env);
  if (env.MEMES_BUCKET) {
    try {
      let cursor;
      let rounds = 0;
      do {
        const listed = await env.MEMES_BUCKET.list({ limit: 500, cursor });
        for (const obj of listed.objects || []) {
          if (!ALLOWED_VIDEO_EXT_RE.test(obj.key)) continue;
          const cleanKey = obj.key.replace(/^\/+/, '');
          const encodedPath = cleanKey.split('/').map((seg) => encodeURIComponent(seg)).join('/');
          const playUrl = baseUrl ? `${baseUrl}/${encodedPath}` : `/api/media/memes/file?key=${encodeURIComponent(cleanKey)}`;
          out.push({
            key: cleanKey,
            name: cleanKey.split('/').pop() || cleanKey,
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
      // ignore R2 errors
    }
  }
  const manifest = parseManifestMemes(getRawMemesManifest(env));
  const seen = new Set(out.map((e) => e.url));
  for (const m of manifest) {
    if (!seen.has(m.url)) {
      seen.add(m.url);
      out.push(m);
    }
  }
  return out;
}

function decodeXmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

async function inflateRawBytes(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  await writer.write(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  await writer.close();
  const buf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(buf);
}

async function extractTextFromDocxBytes(bytes) {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 0;
    while (offset + 30 < bytes.length) {
      if (view.getUint32(offset, true) !== 0x04034b50) {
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
          if (bytes[scan] === 0x50 && bytes[scan + 1] === 0x4b && (bytes[scan + 2] === 0x03 || bytes[scan + 2] === 0x07)) break;
          scan++;
        }
        entryEnd = scan;
      }
      if (entryName === 'word/document.xml') {
        const slice = bytes.subarray(dataStart, Math.min(entryEnd, bytes.length));
        const xmlBytes = compression === 0 ? slice : compression === 8 ? await inflateRawBytes(slice) : new Uint8Array();
        const xml = new TextDecoder().decode(xmlBytes);
        const stripped = xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, ' ').replace(/<w:br[^>]*\/>/g, '\n').replace(/<[^>]+>/g, '');
        return decodeXmlEntities(stripped).replace(/\n{3,}/g, '\n\n').trim();
      }
      offset = Math.max(offset + 4, entryEnd);
    }
  } catch {
    // ignore
  }
  return '';
}

async function callGeminiWithModel(apiKey, model, payload) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(payload),
    }
  );
  const raw = await res.text();
  let data = {};
  try {
    data = JSON.parse(raw);
  } catch {
    data = { error: { message: raw.slice(0, 220) || `Gemini HTTP ${res.status}` } };
  }
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Gemini API error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
}

async function callGemini(apiKey, payload, env) {
  const primaryModel = (env?.GEMINI_MODEL || GEMINI_MODEL).trim() || GEMINI_MODEL;
  try {
    return await callGeminiWithModel(apiKey, primaryModel, payload);
  } catch (e) {
    const msg = String(e?.message || '').toLowerCase();
    if (e?.status === 400 && msg.includes('thinking') && payload.generationConfig) {
      const genCfg = { ...payload.generationConfig };
      delete genCfg.thinkingConfig;
      return await callGeminiWithModel(apiKey, primaryModel, { ...payload, generationConfig: genCfg });
    }
    if ((e?.status === 404 || msg.includes('not found') || msg.includes('is not supported')) && primaryModel !== GEMINI_FALLBACK_MODEL) {
      try {
        return await callGeminiWithModel(apiKey, GEMINI_FALLBACK_MODEL, payload);
      } catch (se) {
        if (se?.status === 400 && String(se?.message || '').toLowerCase().includes('thinking') && payload.generationConfig) {
          const genCfg = { ...payload.generationConfig };
          delete genCfg.thinkingConfig;
          return await callGeminiWithModel(apiKey, GEMINI_FALLBACK_MODEL, { ...payload, generationConfig: genCfg });
        }
        throw se;
      }
    }
    throw e;
  }
}

async function loadAnnouncements(env) {
  if (env.MEMES_BUCKET) {
    try {
      const obj = await env.MEMES_BUCKET.get(ANNOUNCEMENTS_R2_KEY);
      if (obj?.body) {
        const parsed = JSON.parse(await new Response(obj.body).text());
        if (Array.isArray(parsed)) {
          memoryAnnouncements = parsed;
          return memoryAnnouncements;
        }
      }
    } catch {
      // ignore
    }
  }
  return memoryAnnouncements;
}

async function saveAnnouncements(env, list) {
  memoryAnnouncements = list.slice(0, 60);
  if (env.MEMES_BUCKET) {
    try {
      await env.MEMES_BUCKET.put(ANNOUNCEMENTS_R2_KEY, JSON.stringify(memoryAnnouncements), {
        httpMetadata: { contentType: 'application/json; charset=utf-8', cacheControl: 'no-store' },
      });
    } catch {
      // ignore
    }
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;

    if (req.method === 'OPTIONS') {
      const cors = corsHeadersFor(req, env);
      const hasOrigin = Boolean(req.headers.get('Origin'));
      return new Response(null, { status: hasOrigin && !Object.keys(cors).length ? 403 : 204, headers: cors });
    }

    if (path === '/api/health' && req.method === 'GET') {
      return jsonRes(req, env, {
        ok: true,
        runtime: 'cloudflare-worker',
        timestamp: new Date().toISOString(),
      });
    }

    if (path === '/api/admin/status' && req.method === 'GET') {
      const adminCheck = await requireAdmin(req, env);
      if (!adminCheck.ok) return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
      const memes = await collectCloudflareMemes(env);
      const manifest = parseManifestMemes(getRawMemesManifest(env));
      return jsonRes(req, env, {
        ok: true,
        runtime: 'cloudflare-worker',
        geminiConfigured: Boolean((env.GEMINI_API_KEY || '').trim() && !isPlaceholderEnvValue(env.GEMINI_API_KEY || '')),
        bssaConfigured: Boolean((env.BSSA_ACCESS_CODE || '').trim()),
        adminConfigured: Boolean((env.DEVELOPER_ACCESS_CODE || env.ADMIN_ACCESS_CODE || '').trim()),
        sessionSecretConfigured: Boolean((env.SESSION_SECRET || '').trim()),
        r2Configured: Boolean(env.MEMES_BUCKET),
        memesBaseConfigured: Boolean(resolveMemesBaseUrl(env)),
        manifestConfigured: manifest.length > 0,
        memesCount: memes.length,
        timestamp: new Date().toISOString(),
      });
    }

    if (path === '/api/gemini/chat' && req.method === 'POST') {
      if (!env.GEMINI_API_KEY) {
        return jsonRes(req, env, { error: 'GEMINI_API_KEY არ არის დაყენებული Worker-ში.' }, 500);
      }
      try {
        const body = await req.json();
        const trackLabel = body?.context?.track === 'abiturient' ? 'აბიტურიენტი' : 'ბსსა სტუდენტი';
        let sys = `შენ ხარ Gemini AI სასწავლო ასისტენტი (${trackLabel}). საგანი: ${body?.context?.subjectName || 'ზოგადი'}. უპასუხე ქართულად.`;
        if (body?.context?.currentQuestion?.question) {
          sys += `\nმიმდინარე კითხვა: ${body.context.currentQuestion.question}`;
          if (body.context.currentQuestion.correctAnswer) sys += `\nსწორი პასუხი: ${body.context.currentQuestion.correctAnswer}`;
        }
        const contents = (body.messages || [])
          .filter((m) => m && typeof m.text === 'string' && m.text.trim())
          .slice(-16)
          .map((m) => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: m.text }] }));
        const text = await callGemini(env.GEMINI_API_KEY, {
          systemInstruction: { parts: [{ text: sys }] },
          contents,
        }, env);
        return jsonRes(req, env, { text });
      } catch (e) {
        return jsonRes(req, env, { error: e?.message || 'Gemini AI შეცდომა.' }, e?.status || 500);
      }
    }

    if (path === '/api/gemini/explain' && req.method === 'POST') {
      if (!env.GEMINI_API_KEY) {
        return jsonRes(req, env, { error: 'GEMINI_API_KEY არ არის დაყენებული Worker-ში.' }, 500);
      }
      try {
        const { question, options, selectedOption, correctAnswer, answer, subjectName } = await req.json();
        const prompt = `საგანი: ${subjectName || 'ზოგადი'}\nკითხვა: ${question}\nვარიანტები: ${(options || []).join(' | ')}\nარჩეული: ${selectedOption || ''}\nსწორი: ${correctAnswer || answer || ''}`;
        const text = await callGemini(env.GEMINI_API_KEY, {
          systemInstruction: { parts: [{ text: 'უპასუხე მხოლოდ JSON ფორმატში ქართულად: whyWrong, correctRule, memoryTip.' }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            thinkingConfig: { thinkingLevel: 'LOW' },
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: { whyWrong: { type: 'STRING' }, correctRule: { type: 'STRING' }, memoryTip: { type: 'STRING' } },
              required: ['whyWrong', 'correctRule', 'memoryTip'],
            },
          },
        }, env);
        const parsed = JSON.parse(stripJsonFences(text) || '{}');
        return jsonRes(req, env, parsed);
      } catch (e) {
        return jsonRes(req, env, { error: e?.message || 'AI განმარტება ვერ მოხერხდა.' }, e?.status || 500);
      }
    }

    if (path === '/api/gemini/generate-quiz' && req.method === 'POST') {
      if (!env.GEMINI_API_KEY) {
        return jsonRes(req, env, { error: 'GEMINI_API_KEY არ არის დაყენებული Worker-ში.' }, 500);
      }
      try {
        const { sourceText, pdfBase64, pdfUrl, fileBase64, fileMimeType, fileName, subjectName, format, count } = await req.json();
        const safeCount = Math.min(20, Math.max(2, Number(count) || 5));
        const quizFormat = format === 'ticket' ? 'ticket' : 'mc';
        let pdfB64 = typeof pdfBase64 === 'string' ? pdfBase64.replace(/^.*base64,/, '') : '';
        if (!pdfB64 && pdfUrl && isAllowedPublicHttpsUrl(pdfUrl)) {
          try {
            const pdfRes = await fetch(pdfUrl);
            if (pdfRes.ok) {
              const ab = await pdfRes.arrayBuffer();
              if (ab.byteLength > 0 && ab.byteLength <= 14 * 1024 * 1024) pdfB64 = bytesToBase64(new Uint8Array(ab));
            }
          } catch {
            // ignore
          }
        }

        let imgPart = null;
        let cleanText = typeof sourceText === 'string' ? sourceText.trim() : '';

        if (fileBase64) {
          const rawB64 = fileBase64.includes('base64,') ? fileBase64.split('base64,')[1] : fileBase64;
          const lower = String(fileName || '').toLowerCase();
          const mime = String(fileMimeType || '').toLowerCase();
          if (mime === 'application/pdf' || lower.endsWith('.pdf')) pdfB64 = rawB64;
          else if (mime.startsWith('image/')) imgPart = { mimeType: mime, data: rawB64 };
          else if (mime.includes('wordprocessingml') || lower.endsWith('.docx')) {
            const docxText = await extractTextFromDocxBytes(base64ToBytes(rawB64));
            cleanText = (cleanText ? cleanText + '\n\n' : '') + docxText;
          } else {
            cleanText = (cleanText ? cleanText + '\n\n' : '') + new TextDecoder().decode(base64ToBytes(rawB64));
          }
        }

        const parts = [];
        if (pdfB64) parts.push({ inlineData: { mimeType: 'application/pdf', data: pdfB64 } });
        if (imgPart) parts.push({ inlineData: imgPart });
        if (cleanText) parts.push({ text: cleanText.slice(0, 45000) });
        parts.push({
          text:
            quizFormat === 'mc'
              ? `საგანი: ${subjectName}. შექმენი ზუსტად ${safeCount} კითხვა 4 ვარიანტით (options) და correct_answer ველით ქართულად.`
              : `საგანი: ${subjectName}. შექმენი ზუსტად ${safeCount} ბილეთის კითხვა და პასუხი (answer) ქართულად.`,
        });

        const text = await callGemini(env.GEMINI_API_KEY, {
          systemInstruction: { parts: [{ text: 'შექმენი ზუსტი საგამოცდო კითხვები JSON მასივად.' }] },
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
                required: quizFormat === 'mc' ? ['question', 'options', 'correct_answer'] : ['question', 'answer'],
              },
            },
          },
        }, env);
        const list = JSON.parse(stripJsonFences(text) || '[]');
        return jsonRes(req, env, { questions: Array.isArray(list) ? list : [] });
      } catch (e) {
        return jsonRes(req, env, { error: e?.message || 'გენერაცია ვერ მოხერხდა.' }, e?.status || 500);
      }
    }

    if ((path === '/api/auth/bssa/passcode' || path === '/api/auth/admin/passcode') && req.method === 'POST') {
      const { passcode, uid } = await req.json();
      const cleanPass = String(passcode || '').trim().toLowerCase();
      if (!cleanPass) {
        return jsonRes(req, env, { error: 'გთხოვ შეიყვანო კოდური სიტყვა.' }, 400);
      }
      const verified = await verifyPasscodeForRole(cleanPass, env, path === '/api/auth/admin/passcode');
      if (!verified.ok) {
        return jsonRes(req, env, { error: verified.error }, verified.status);
      }
      const studentUid = sanitizeId(uid) || 'bssa_portal';
      const portalId = `bssa_portal:${studentUid}`;
      const token = await signToken(portalId, verified.role, env);
      const isAdmin = verified.role === 'admin';
      const cookie = `bssa_session=${encodeURIComponent(token)}; Path=/; Max-Age=604800; HttpOnly; SameSite=None; Secure; Partitioned`;
      return jsonRes(
        req,
        env,
        {
          user: {
            id: portalId,
            uid: studentUid,
            email: '',
            name: isAdmin ? 'დეველოპერი (ბსსა)' : 'ბსსა სტუდენტი',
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
      const studentUid = session.sub.startsWith('bssa_portal:') ? session.sub.slice('bssa_portal:'.length) : session.sub;
      return jsonRes(req, env, {
        user: {
          id: session.sub,
          uid: studentUid,
          email: '',
          name: session.isAdmin ? 'დეველოპერი (ბსსა)' : 'ბსსა სტუდენტი',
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
      if (!hasMutationCsrfCheck(req, env)) return jsonRes(req, env, { error: 'არავალიდური მოთხოვნა.' }, 403);
      const cookie = 'bssa_session=; Path=/; Max-Age=0; HttpOnly; SameSite=None; Secure; Partitioned';
      return jsonRes(req, env, { ok: true }, 200, { 'Set-Cookie': cookie });
    }

    if (path === '/api/announcements' && req.method === 'GET') {
      const announcements = await loadAnnouncements(env);
      return jsonRes(req, env, { announcements });
    }

    if (path === '/api/announcements' && req.method === 'POST') {
      const adminCheck = await requireAdmin(req, env);
      if (!adminCheck.ok) return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
      try {
        const b = await req.json();
        const cleanBody = String(b?.body || '').trim().slice(0, 3000);
        if (!cleanBody) return jsonRes(req, env, { error: 'განცხადების ტექსტი ცარიელია.' }, 400);
        const item = {
          id: 'ann_' + crypto.randomUUID(),
          title: String(b?.title || 'დეველოპერის შეტყობინება').trim().slice(0, 120),
          body: cleanBody,
          badge: b?.badge === 'update' || b?.badge === 'important' ? b.badge : 'info',
          authorName: String(b?.authorName || 'დეველოპერი').trim().slice(0, 80),
          createdAt: new Date().toISOString(),
        };
        const current = await loadAnnouncements(env);
        await saveAnnouncements(env, [item, ...current]);
        return jsonRes(req, env, { announcement: item });
      } catch {
        return jsonRes(req, env, { error: 'განცხადების გამოქვეყნება ვერ მოხერხდა.' }, 500);
      }
    }

    if (path.startsWith('/api/announcements/') && req.method === 'DELETE') {
      const adminCheck = await requireAdmin(req, env);
      if (!adminCheck.ok) return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
      const id = sanitizeId(path.slice('/api/announcements/'.length));
      const current = await loadAnnouncements(env);
      await saveAnnouncements(env, current.filter((a) => a.id !== id));
      return jsonRes(req, env, { ok: true });
    }

    if (path === '/api/media/memes' && req.method === 'GET') {
      try {
        const items = await collectCloudflareMemes(env);
        const manifest = parseManifestMemes(getRawMemesManifest(env));
        const r2Configured = Boolean(env.MEMES_BUCKET);
        const manifestConfigured = manifest.length > 0;
        const notice =
          items.length === 0 && !r2Configured && !manifestConfigured
            ? 'მიმების ღრუბლოვანი საცავი ჯერ არ არის მიბმული (MEMES_BUCKET ან ვალიდური MEMES_MANIFEST). შეგიძლია ატვირთო ვიდეოები ლოკალურად.'
            : undefined;
        return jsonRes(req, env, {
          ok: true,
          items,
          all: items.map((i) => i.url),
          right: items.filter((i) => i.category === 'right').map((i) => i.url),
          wrong: items.filter((i) => i.category === 'wrong').map((i) => i.url),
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
      if (!cleanKey) return jsonRes(req, env, { error: 'არავალიდური ვიდეოს გასაღები.' }, 400);
      const obj = await env.MEMES_BUCKET.get(cleanKey, { range: req.headers });
      if (!obj || !obj.body) return jsonRes(req, env, { error: 'ვიდეო ვერ მოიძებნა R2-ში.' }, 404);
      const headers = {
        'Content-Type': inferVideoContentType(cleanKey, obj.httpMetadata?.contentType),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=86400',
        ...corsHeadersFor(req, env),
      };
      if (obj.httpEtag) headers.ETag = obj.httpEtag;
      let status = 200;
      if (obj.range && typeof obj.range.offset === 'number' && typeof obj.range.length === 'number') {
        headers['Content-Range'] = `bytes ${obj.range.offset}-${obj.range.offset + obj.range.length - 1}/${obj.size}`;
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
        return jsonRes(req, env, { error: 'Cloudflare R2 (MEMES_BUCKET) არ არის კონფიგურირებული.' }, 503);
      }
      try {
        let fileName = '';
        let category = 'any';
        let contentType = 'video/mp4';
        let bytes = null;
        const reqType = (req.headers.get('Content-Type') || '').toLowerCase();
        if (reqType.includes('multipart/form-data')) {
          const fd = await req.formData();
          const f = fd.get('file');
          const cat = String(fd.get('category') || 'any');
          category = cat === 'right' || cat === 'wrong' ? cat : 'any';
          if (!(f instanceof File)) return jsonRes(req, env, { error: 'ვიდეო ფაილი არ მოიძებნა.' }, 400);
          fileName = f.name || 'meme.mp4';
          contentType = inferVideoContentType(fileName, f.type);
          if (f.size === 0 || f.size > MAX_UPLOAD_BYTES) return jsonRes(req, env, { error: 'ფაილის ზომა უნდა იყოს 24MB-მდე.' }, 400);
          bytes = new Uint8Array(await f.arrayBuffer());
        } else {
          const body = await req.json();
          fileName = String(body.fileName || 'meme.mp4');
          category = body.category === 'right' || body.category === 'wrong' ? body.category : 'any';
          contentType = inferVideoContentType(fileName, body.contentType);
          if (!body.dataBase64) return jsonRes(req, env, { error: 'ვიდეოს მონაცემები ცარიელია.' }, 400);
          bytes = base64ToBytes(body.dataBase64);
          if (bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) return jsonRes(req, env, { error: 'ფაილის ზომა უნდა იყოს 24MB-მდე.' }, 400);
        }
        if (!ALLOWED_VIDEO_EXT_RE.test(fileName)) return jsonRes(req, env, { error: 'მხარდაჭერილია .mp4, .webm, .mov, .m4v, .mkv, .gif ფაილები.' }, 400);
        const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, '_').replace(/_{2,}/g, '_').slice(-90);
        const r2Key = `${category}/${Date.now()}_${safeName}`;
        await env.MEMES_BUCKET.put(r2Key, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), {
          httpMetadata: { contentType, cacheControl: 'public, max-age=86400' },
        });
        const baseUrl = resolveMemesBaseUrl(env);
        const playUrl = baseUrl ? `${baseUrl}/${r2Key}` : `/api/media/memes/file?key=${encodeURIComponent(r2Key)}`;
        return jsonRes(req, env, {
          ok: true,
          item: { key: r2Key, name: safeName, url: playUrl, category, source: 'cloudflare-r2', size: bytes.length },
        });
      } catch {
        return jsonRes(req, env, { error: 'R2-ზე ატვირთვა ვერ მოხერხდა.' }, 500);
      }
    }

    if (path === '/api/media/memes/file' && req.method === 'DELETE') {
      const adminCheck = await requireAdmin(req, env);
      if (!adminCheck.ok) return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
      if (!env.MEMES_BUCKET) return jsonRes(req, env, { error: 'Cloudflare R2 MEMES_BUCKET არ არის მიბმული.' }, 503);
      const cleanKey = sanitizeMemeKey(url.searchParams.get('key') || '');
      if (!cleanKey) return jsonRes(req, env, { error: 'არავალიდური ვიდეოს გასაღები.' }, 400);
      await env.MEMES_BUCKET.delete(cleanKey);
      return jsonRes(req, env, { ok: true });
    }

    if (path === '/api/media/yt-search' && req.method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      if (!q) return jsonRes(req, env, { error: 'საძიებო სიტყვა ცარიელია.' }, 400);
      try {
        const ytRes = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=ka`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Accept-Language': 'ka,en;q=0.9',
          },
        });
        if (!ytRes.ok) return jsonRes(req, env, { error: 'YouTube-თან დაკავშირება ვერ მოხერხდა.' }, 502);
        const html = await ytRes.text();
        const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
        if (!match) return jsonRes(req, env, { items: [] });
        const data = JSON.parse(match[1]);
        const sections = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
        const items = [];
        for (const sec of sections) {
          for (const entry of sec?.itemSectionRenderer?.contents || []) {
            const v = entry?.videoRenderer;
            if (!v?.videoId) continue;
            items.push({
              id: v.videoId,
              title: v.title?.runs?.map((r) => r.text || '').join('') || v.title?.simpleText || 'YouTube ვიდეო',
              channel: v.ownerText?.runs?.[0]?.text || '',
              duration: v.lengthText?.simpleText || '',
              thumb: v.thumbnail?.thumbnails?.[v.thumbnail.thumbnails.length - 1]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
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
        if (!['open.spotify.com', 'spotify.link', 'spoti.fi'].includes(parsed.hostname.toLowerCase())) {
          return jsonRes(req, env, { error: 'მხარდაჭერილია მხოლოდ Spotify ბმულები.' }, 400);
        }
        let resolvedUrl = parsed.toString();
        if (parsed.hostname.toLowerCase() !== 'open.spotify.com') {
          const r = await fetch(resolvedUrl, { method: 'GET', redirect: 'follow' });
          if (r.url && r.url.includes('open.spotify.com')) resolvedUrl = r.url;
        }
        const m = resolvedUrl.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|playlist|album|episode|show|artist)\/([A-Za-z0-9]+)/i);
        if (!m) return jsonRes(req, env, { error: 'Spotify კონტენტი ვერ ამოიცნო.' }, 400);
        const canonicalUrl = `https://open.spotify.com/${m[1].toLowerCase()}/${m[2]}`;
        let embedUrl = `https://open.spotify.com/embed/${m[1].toLowerCase()}/${m[2]}?utm_source=generator`;
        let title = '';
        try {
          const oRes = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(canonicalUrl)}`);
          if (oRes.ok) {
            const o = await oRes.json();
            if (o.iframe_url) embedUrl = o.iframe_url;
            if (o.title) title = o.title;
          }
        } catch {
          // ignore
        }
        return jsonRes(req, env, { embedUrl, title, canonicalUrl });
      } catch {
        return jsonRes(req, env, { error: 'Spotify ბმულის გახსნა ვერ მოხერხდა.' }, 500);
      }
    }

    if (
      (path.startsWith('/api/library') ||
        path.startsWith('/api/lecturers') ||
        path.startsWith('/api/admin')) &&
      req.method !== 'GET'
    ) {
      const adminCheck = await requireAdmin(req, env);
      if (!adminCheck.ok) return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }

    return jsonRes(req, env, { error: 'Not found' }, 404);
  },
};

var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// api/[[path]].ts
var GEMINI_MODEL = "gemini-4-hydrogen";
var GEMINI_FALLBACK_MODEL = "gemini-2.5-flash";
var ANNOUNCEMENTS_R2_KEY = "_system/announcements.json";
var cachedEphemeralKey = null;
var memoryAnnouncements = [];
var MAX_UPLOAD_BYTES = 24 * 1024 * 1024;
var ALLOWED_VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|mkv|gif)$/i;
function corsHeadersFor(req, env) {
  const origin = (req.headers.get("Origin") || "").trim();
  if (!origin) return {};
  const configured = (env.CORS_ORIGIN || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  let allowed = false;
  if (configured.length > 0) {
    allowed = configured.includes(origin.replace(/\/+$/, ""));
  } else {
    try {
      const parsed = new URL(origin);
      const host = parsed.hostname.toLowerCase();
      allowed = parsed.protocol === "https:" || host === "localhost" || host === "127.0.0.1";
    } catch {
      allowed = false;
    }
  }
  if (!allowed) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    Vary: "Origin",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With, X-Memes-Upload-Secret, Range",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Expose-Headers": "Content-Range, Accept-Ranges, Content-Length"
  };
}
__name(corsHeadersFor, "corsHeadersFor");
function jsonRes(req, env, body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeadersFor(req, env),
      ...extraHeaders
    }
  });
}
__name(jsonRes, "jsonRes");
function sanitizeId(raw) {
  return raw.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
}
__name(sanitizeId, "sanitizeId");
function stripJsonFences(raw) {
  const t = (raw || "").trim();
  const fenced = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : t;
}
__name(stripJsonFences, "stripJsonFences");
function base64ToBytes(b64) {
  const clean = b64.includes("base64,") ? b64.split("base64,")[1] || "" : b64;
  const bin = atob(clean.trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}
__name(base64ToBytes, "base64ToBytes");
function bytesToBase64(bytes) {
  let bin = "";
  const chunk = 32768;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}
__name(bytesToBase64, "bytesToBase64");
function toBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
__name(toBase64Url, "toBase64Url");
function fromBase64Url(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}
__name(fromBase64Url, "fromBase64Url");
async function getHmacKey(env) {
  let rawSecret;
  if (env.SESSION_SECRET && env.SESSION_SECRET.trim()) {
    rawSecret = new TextEncoder().encode(env.SESSION_SECRET.trim());
  } else {
    if (!cachedEphemeralKey) {
      cachedEphemeralKey = crypto.getRandomValues(new Uint8Array(32));
    }
    rawSecret = cachedEphemeralKey;
  }
  const hash = await crypto.subtle.digest(
    "SHA-256",
    rawSecret.buffer.slice(rawSecret.byteOffset, rawSecret.byteOffset + rawSecret.byteLength)
  );
  return crypto.subtle.importKey("raw", hash, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify"
  ]);
}
__name(getHmacKey, "getHmacKey");
async function signToken(userId, role, env) {
  const payloadObj = { sub: userId, role, exp: Date.now() + 7 * 24 * 60 * 60 * 1e3 };
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(payloadObj)));
  const key = await getHmacKey(env);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(sig))}`;
}
__name(signToken, "signToken");
async function verifyToken(token, env) {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const key = await getHmacKey(env);
    const sigBytes = fromBase64Url(sig);
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer.slice(sigBytes.byteOffset, sigBytes.byteOffset + sigBytes.byteLength),
      new TextEncoder().encode(payload)
    );
    if (!ok) return null;
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) return null;
    const role = parsed.role === "admin" ? "admin" : "student";
    return { sub: parsed.sub, role, isAdmin: role === "admin" };
  } catch {
    return null;
  }
}
__name(verifyToken, "verifyToken");
async function sha256Equal(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b))
  ]);
  const ba = new Uint8Array(ha);
  const bb = new Uint8Array(hb);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < ba.length; i++) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0;
}
__name(sha256Equal, "sha256Equal");
function parseCookies(header) {
  const out = {};
  if (!header) return out;
  header.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}
__name(parseCookies, "parseCookies");
async function getAuthenticatedSession(req, env) {
  const cookies = parseCookies(req.headers.get("Cookie"));
  const authHeader = req.headers.get("Authorization") || "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const token = bearer || cookies.bssa_session || "";
  if (!token) return null;
  return verifyToken(token, env);
}
__name(getAuthenticatedSession, "getAuthenticatedSession");
function hasMutationCsrfCheck(req, env) {
  const authHeader = req.headers.get("Authorization") || "";
  if (authHeader.startsWith("Bearer ")) return true;
  if (req.headers.get("X-Requested-With") === "XMLHttpRequest") return true;
  const origin = (req.headers.get("Origin") || "").trim();
  if (origin && Object.keys(corsHeadersFor(req, env)).length > 0) return true;
  return false;
}
__name(hasMutationCsrfCheck, "hasMutationCsrfCheck");
async function requireAdmin(req, env) {
  if (req.method !== "GET" && !hasMutationCsrfCheck(req, env)) {
    return { ok: false, status: 403, error: "\u10D0\u10E0\u10D0\u10D5\u10D0\u10DA\u10D8\u10D3\u10E3\u10E0\u10D8 \u10DB\u10DD\u10D7\u10EE\u10DD\u10D5\u10DC\u10D8\u10E1 \u10EC\u10E7\u10D0\u10E0\u10DD." };
  }
  const session = await getAuthenticatedSession(req, env);
  if (!session) {
    return { ok: false, status: 401, error: "\u10D0\u10D5\u10E2\u10DD\u10E0\u10D8\u10D6\u10D0\u10EA\u10D8\u10D0 \u10D0\u10E3\u10EA\u10D8\u10DA\u10D4\u10D1\u10D4\u10DA\u10D8\u10D0 \u2014 \u10D2\u10D0\u10D8\u10D0\u10E0\u10D4 \u10D0\u10D3\u10DB\u10D8\u10DC\u10D8\u10E1 \u10E1\u10D4\u10E1\u10D8\u10D0." };
  }
  if (!session.isAdmin) {
    return { ok: false, status: 403, error: "\u10EC\u10D5\u10D3\u10DD\u10DB\u10D0 \u10D0\u10D9\u10E0\u10EB\u10D0\u10DA\u10E3\u10DA\u10D8\u10D0 \u2014 \u10E1\u10D0\u10ED\u10D8\u10E0\u10DD\u10D0 \u10D0\u10D3\u10DB\u10D8\u10DC\u10D8\u10E1 \u10E3\u10E4\u10DA\u10D4\u10D1\u10D4\u10D1\u10D8." };
  }
  return { ok: true, session };
}
__name(requireAdmin, "requireAdmin");
async function verifyPasscodeForRole(cleanPass, env, adminOnly = false) {
  const devCode = (env.DEVELOPER_ACCESS_CODE || env.ADMIN_ACCESS_CODE || "").trim().toLowerCase();
  const bssaCode = (env.BSSA_ACCESS_CODE || "").trim().toLowerCase();
  if (adminOnly && !devCode) {
    return {
      ok: false,
      status: 503,
      error: "ADMIN_ACCESS_CODE \u10D0\u10DC DEVELOPER_ACCESS_CODE \u10D0\u10E0 \u10D0\u10E0\u10D8\u10E1 \u10D3\u10D0\u10E7\u10D4\u10DC\u10D4\u10D1\u10E3\u10DA\u10D8 Cloudflare Environment Variables-\u10E8\u10D8."
    };
  }
  if (!devCode && !bssaCode) {
    return {
      ok: false,
      status: 503,
      error: "BSSA_ACCESS_CODE \u10D0\u10DC ADMIN_ACCESS_CODE \u10D0\u10E0 \u10D0\u10E0\u10D8\u10E1 \u10D3\u10D0\u10E7\u10D4\u10DC\u10D4\u10D1\u10E3\u10DA\u10D8 Cloudflare Environment Variables-\u10E8\u10D8."
    };
  }
  if (devCode && await sha256Equal(cleanPass, devCode)) {
    return { ok: true, role: "admin" };
  }
  if (bssaCode && await sha256Equal(cleanPass, bssaCode)) {
    if (adminOnly) {
      return { ok: false, status: 403, error: "\u10EC\u10D5\u10D3\u10DD\u10DB\u10D0 \u10D0\u10D9\u10E0\u10EB\u10D0\u10DA\u10E3\u10DA\u10D8\u10D0 \u2014 \u10E1\u10D0\u10ED\u10D8\u10E0\u10DD\u10D0 \u10D3\u10D4\u10D5\u10D4\u10DA\u10DD\u10DE\u10D4\u10E0\u10D8\u10E1 \u10D9\u10DD\u10D3\u10D8." };
    }
    return { ok: true, role: "student" };
  }
  return { ok: false, status: 401, error: "\u10D9\u10DD\u10D3\u10E3\u10E0\u10D8 \u10E1\u10D8\u10E2\u10E7\u10D5\u10D0 / \u10D3\u10D4\u10D5\u10D4\u10DA\u10DD\u10DE\u10D4\u10E0\u10D8\u10E1 \u10D9\u10DD\u10D3\u10D8 \u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8\u10D0." };
}
__name(verifyPasscodeForRole, "verifyPasscodeForRole");
function isPlaceholderEnvValue(raw) {
  const t = raw.trim();
  if (!t) return true;
  if (/^(?:MY_|YOUR_|TEST$|DEMO$|NONE$|NULL$|UNDEFINED$|<|\[)/i.test(t)) return true;
  if (/(?:example\.com|example\.org|example\.net|yourdomain|your-domain|your-bucket|your-subdomain)/i.test(t)) {
    return true;
  }
  return false;
}
__name(isPlaceholderEnvValue, "isPlaceholderEnvValue");
function isAllowedPublicHttpsUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (isPlaceholderEnvValue(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    const h = parsed.hostname.toLowerCase();
    if (h === "localhost" || h === "127.0.0.1" || h === "::1" || h.endsWith(".local") || h.endsWith(".internal") || /^10\./.test(h) || /^127\./.test(h) || /^169\.254\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
__name(isAllowedPublicHttpsUrl, "isAllowedPublicHttpsUrl");
function resolveMemesBaseUrl(env) {
  const raw = String(env.MEMES_BASE_URL || env.CLOUDFLARE_MEMES_BASE_URL || "").trim().replace(/\/+$/, "");
  if (!raw || !isAllowedPublicHttpsUrl(raw)) return "";
  return raw;
}
__name(resolveMemesBaseUrl, "resolveMemesBaseUrl");
function getRawMemesManifest(env) {
  const raw = String(env.MEMES_MANIFEST || env.CLOUDFLARE_MEMES_MANIFEST || "").trim();
  if (!raw || isPlaceholderEnvValue(raw)) return "";
  return raw;
}
__name(getRawMemesManifest, "getRawMemesManifest");
function classifyMemeCategory(keyOrName, explicit) {
  if (explicit === "right" || explicit === "wrong" || explicit === "any") return explicit;
  const n = keyOrName.toLowerCase();
  if (n.startsWith("wrong/") || n.includes("/wrong/") || n.includes("wrong") || n.includes("bad") || n.includes("fail") || n.includes("araswori") || n.includes("lose")) {
    return "wrong";
  }
  if (n.startsWith("right/") || n.includes("/right/") || n.includes("right") || n.includes("good") || n.includes("win") || n.includes("swori") || n.includes("correct")) {
    return "right";
  }
  return "any";
}
__name(classifyMemeCategory, "classifyMemeCategory");
function sanitizeMemeKey(rawKey) {
  const clean = rawKey.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!clean || clean.includes("..") || clean.length > 220) return null;
  if (!/^[A-Za-z0-9._/-]+$/.test(clean)) return null;
  if (!ALLOWED_VIDEO_EXT_RE.test(clean)) return null;
  return clean;
}
__name(sanitizeMemeKey, "sanitizeMemeKey");
function inferVideoContentType(keyOrName, existing) {
  if (existing && existing.startsWith("video/")) return existing;
  if (existing === "image/gif") return existing;
  const l = keyOrName.toLowerCase();
  if (l.endsWith(".webm")) return "video/webm";
  if (l.endsWith(".mov")) return "video/quicktime";
  if (l.endsWith(".mkv")) return "video/x-matroska";
  if (l.endsWith(".gif")) return "image/gif";
  return "video/mp4";
}
__name(inferVideoContentType, "inferVideoContentType");
function parseManifestMemes(raw) {
  const text = (raw || "").trim();
  if (!text || isPlaceholderEnvValue(text)) return [];
  const entries = [];
  if (text.startsWith("[")) {
    try {
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) return [];
      parsed.forEach((item, idx) => {
        if (typeof item === "string" && isAllowedPublicHttpsUrl(item)) {
          const cleanUrl = item.trim();
          const name = decodeURIComponent(
            cleanUrl.split("/").pop()?.split("?")[0] || `meme-${idx + 1}.mp4`
          );
          entries.push({
            key: `cdn_${idx}`,
            name,
            url: cleanUrl,
            category: classifyMemeCategory(name),
            source: "cloudflare-cdn"
          });
        } else if (item && typeof item === "object") {
          const obj = item;
          if (obj.url && isAllowedPublicHttpsUrl(obj.url)) {
            const cleanUrl = obj.url.trim();
            const name = (obj.name || "").trim() || decodeURIComponent(cleanUrl.split("/").pop()?.split("?")[0] || `meme-${idx + 1}.mp4`);
            entries.push({
              key: `cdn_${idx}`,
              name,
              url: cleanUrl,
              category: classifyMemeCategory(name, obj.category),
              source: "cloudflare-cdn"
            });
          }
        }
      });
      return entries;
    } catch {
      return [];
    }
  }
  text.split(/[\n,]+/).map((s) => s.trim()).filter((s) => isAllowedPublicHttpsUrl(s)).forEach((u, idx) => {
    const name = decodeURIComponent(u.split("/").pop()?.split("?")[0] || `meme-${idx + 1}.mp4`);
    entries.push({
      key: `cdn_${idx}`,
      name,
      url: u,
      category: classifyMemeCategory(name),
      source: "cloudflare-cdn"
    });
  });
  return entries;
}
__name(parseManifestMemes, "parseManifestMemes");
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
          const cleanKey = obj.key.replace(/^\/+/, "");
          const encodedPath = cleanKey.split("/").map((seg) => encodeURIComponent(seg)).join("/");
          const playUrl = baseUrl ? `${baseUrl}/${encodedPath}` : `/api/media/memes/file?key=${encodeURIComponent(cleanKey)}`;
          const fileName = cleanKey.split("/").pop() || cleanKey;
          out.push({
            key: cleanKey,
            name: fileName,
            url: playUrl,
            category: classifyMemeCategory(cleanKey),
            source: "cloudflare-r2",
            size: obj.size
          });
        }
        cursor = listed.truncated ? listed.cursor : void 0;
        rounds += 1;
      } while (cursor && rounds < 4);
    } catch {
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
__name(collectCloudflareMemes, "collectCloudflareMemes");
function decodeXmlEntities(str) {
  return str.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}
__name(decodeXmlEntities, "decodeXmlEntities");
async function inflateRawBytes(bytes) {
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  await writer.write(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  await writer.close();
  const buf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(buf);
}
__name(inflateRawBytes, "inflateRawBytes");
async function extractTextFromDocxBytes(bytes) {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 0;
    while (offset + 30 < bytes.length) {
      const sig = view.getUint32(offset, true);
      if (sig !== 67324752) {
        offset += 1;
        continue;
      }
      const flags2 = view.getUint16(offset + 6, true);
      const compression = view.getUint16(offset + 8, true);
      const compSize = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const nameStart = offset + 30;
      const dataStart = nameStart + nameLen + extraLen;
      const entryName = new TextDecoder().decode(bytes.subarray(nameStart, nameStart + nameLen));
      let entryEnd = dataStart + compSize;
      if ((flags2 & 8) !== 0 && compSize === 0) {
        let scan = dataStart;
        while (scan + 4 <= bytes.length) {
          if (bytes[scan] === 80 && bytes[scan + 1] === 75 && (bytes[scan + 2] === 3 || bytes[scan + 2] === 7)) {
            break;
          }
          scan++;
        }
        entryEnd = scan;
      }
      if (entryName === "word/document.xml") {
        const slice = bytes.subarray(dataStart, Math.min(entryEnd, bytes.length));
        const xmlBytes = compression === 0 ? slice : compression === 8 ? await inflateRawBytes(slice) : new Uint8Array();
        const xml = new TextDecoder().decode(xmlBytes);
        const stripped = xml.replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, " ").replace(/<w:br[^>]*\/>/g, "\n").replace(/<[^>]+>/g, "");
        return decodeXmlEntities(stripped).replace(/\n{3,}/g, "\n\n").trim();
      }
      offset = Math.max(offset + 4, entryEnd);
    }
  } catch {
  }
  return "";
}
__name(extractTextFromDocxBytes, "extractTextFromDocxBytes");
async function callGeminiWithModel(apiKey, model, payload) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify(payload)
    }
  );
  const rawText = await res.text();
  let data = {};
  try {
    data = JSON.parse(rawText);
  } catch {
    data = { error: { message: rawText.slice(0, 220) || `Gemini HTTP ${res.status}` } };
  }
  if (!res.ok) {
    const errMsg = data?.error?.message || `Gemini API error (${res.status})`;
    const err = new Error(errMsg);
    err.status = res.status;
    throw err;
  }
  return (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
}
__name(callGeminiWithModel, "callGeminiWithModel");
async function callGeminiApi(apiKey, payload, env) {
  const primaryModel = (env?.GEMINI_MODEL || GEMINI_MODEL).trim() || GEMINI_MODEL;
  try {
    return await callGeminiWithModel(apiKey, primaryModel, payload);
  } catch (firstErr) {
    const e = firstErr;
    const msg = String(e?.message || "").toLowerCase();
    if (e?.status === 400 && msg.includes("thinking") && payload.generationConfig) {
      const genCfg = { ...payload.generationConfig };
      delete genCfg.thinkingConfig;
      return await callGeminiWithModel(apiKey, primaryModel, { ...payload, generationConfig: genCfg });
    }
    if ((e?.status === 404 || msg.includes("not found") || msg.includes("is not supported")) && primaryModel !== GEMINI_FALLBACK_MODEL) {
      try {
        return await callGeminiWithModel(apiKey, GEMINI_FALLBACK_MODEL, payload);
      } catch (secondErr) {
        const se = secondErr;
        if (se?.status === 400 && String(se?.message || "").toLowerCase().includes("thinking") && payload.generationConfig) {
          const genCfg = { ...payload.generationConfig };
          delete genCfg.thinkingConfig;
          return await callGeminiWithModel(apiKey, GEMINI_FALLBACK_MODEL, { ...payload, generationConfig: genCfg });
        }
        throw secondErr;
      }
    }
    throw firstErr;
  }
}
__name(callGeminiApi, "callGeminiApi");
async function loadAnnouncements(env) {
  if (env.MEMES_BUCKET) {
    try {
      const obj = await env.MEMES_BUCKET.get(ANNOUNCEMENTS_R2_KEY);
      if (obj?.body) {
        const text = await new Response(obj.body).text();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          memoryAnnouncements = parsed;
          return memoryAnnouncements;
        }
      }
    } catch {
    }
  }
  return memoryAnnouncements;
}
__name(loadAnnouncements, "loadAnnouncements");
async function saveAnnouncements(env, list) {
  memoryAnnouncements = list.slice(0, 60);
  if (env.MEMES_BUCKET) {
    try {
      await env.MEMES_BUCKET.put(ANNOUNCEMENTS_R2_KEY, JSON.stringify(memoryAnnouncements), {
        httpMetadata: { contentType: "application/json; charset=utf-8", cacheControl: "no-store" }
      });
    } catch {
    }
  }
}
__name(saveAnnouncements, "saveAnnouncements");
async function onRequest(context) {
  const { request: req, env } = context;
  const url = new URL(req.url);
  const path = url.pathname;
  if (req.method === "OPTIONS") {
    const cors = corsHeadersFor(req, env);
    const hasOrigin = Boolean(req.headers.get("Origin"));
    return new Response(null, {
      status: hasOrigin && Object.keys(cors).length === 0 ? 403 : 204,
      headers: cors
    });
  }
  if (path === "/api/health" && req.method === "GET") {
    return jsonRes(req, env, {
      ok: true,
      runtime: "cloudflare-pages",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  if (path === "/api/admin/status" && req.method === "GET") {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
    const memes = await collectCloudflareMemes(env);
    const manifestEntries = parseManifestMemes(getRawMemesManifest(env));
    return jsonRes(req, env, {
      ok: true,
      runtime: "cloudflare-pages",
      geminiConfigured: Boolean((env.GEMINI_API_KEY || "").trim() && !isPlaceholderEnvValue(env.GEMINI_API_KEY || "")),
      bssaConfigured: Boolean((env.BSSA_ACCESS_CODE || "").trim()),
      adminConfigured: Boolean((env.DEVELOPER_ACCESS_CODE || env.ADMIN_ACCESS_CODE || "").trim()),
      sessionSecretConfigured: Boolean((env.SESSION_SECRET || "").trim()),
      r2Configured: Boolean(env.MEMES_BUCKET),
      memesBaseConfigured: Boolean(resolveMemesBaseUrl(env)),
      manifestConfigured: manifestEntries.length > 0,
      memesCount: memes.length,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  if (path === "/api/gemini/chat" && req.method === "POST") {
    if (!env.GEMINI_API_KEY) {
      return jsonRes(
        req,
        env,
        { error: "GEMINI_API_KEY \u10D0\u10E0 \u10D0\u10E0\u10D8\u10E1 \u10D3\u10D0\u10E7\u10D4\u10DC\u10D4\u10D1\u10E3\u10DA\u10D8 Cloudflare Environment Variables-\u10E8\u10D8." },
        500
      );
    }
    try {
      const body = await req.json();
      if (!Array.isArray(body.messages) || body.messages.length === 0) {
        return jsonRes(req, env, { error: "\u10E8\u10D4\u10E2\u10E7\u10DD\u10D1\u10D8\u10DC\u10D4\u10D1\u10D4\u10D1\u10D8\u10E1 \u10E1\u10D8\u10D0 \u10EA\u10D0\u10E0\u10D8\u10D4\u10DA\u10D8\u10D0." }, 400);
      }
      const trackLabel = body.context?.track === "abiturient" ? "\u10D0\u10D1\u10D8\u10E2\u10E3\u10E0\u10D8\u10D4\u10DC\u10E2\u10D8 (\u10D4\u10E0\u10DD\u10D5\u10DC\u10E3\u10DA\u10D8 \u10D2\u10D0\u10DB\u10DD\u10EA\u10D3\u10D4\u10D1\u10D8\u10E1 \u10DB\u10DD\u10DB\u10D6\u10D0\u10D3\u10D4\u10D1\u10D0)" : "\u10D1\u10E1\u10E1\u10D0 \u10E1\u10E2\u10E3\u10D3\u10D4\u10DC\u10E2\u10D8 (\u10D1\u10D0\u10D7\u10E3\u10DB\u10D8\u10E1 \u10E1\u10D0\u10EE\u10D4\u10DA\u10DB\u10EC\u10D8\u10E4\u10DD \u10E1\u10D0\u10D6\u10E6\u10D5\u10D0\u10DD \u10D0\u10D9\u10D0\u10D3\u10D4\u10DB\u10D8\u10D0)";
      let systemInstruction = `\u10E8\u10D4\u10DC \u10EE\u10D0\u10E0 \u10DB\u10D4\u10D2\u10DD\u10D1\u10E0\u10E3\u10DA\u10D8, \u10D6\u10E3\u10E1\u10E2\u10D8 \u10D3\u10D0 \u10D9\u10DD\u10DB\u10DE\u10D4\u10E2\u10D4\u10DC\u10E2\u10E3\u10E0\u10D8 \u10E1\u10D0\u10E1\u10EC\u10D0\u10D5\u10DA\u10DD \u10D0\u10E1\u10D8\u10E1\u10E2\u10D4\u10DC\u10E2\u10D8 (Gemini AI) \u10D4\u10E0\u10D7\u10D8\u10D0\u10DC \u10E1\u10D0\u10D2\u10D0\u10DB\u10DD\u10EA\u10D3\u10DD \u10DE\u10DA\u10D0\u10E2\u10E4\u10DD\u10E0\u10DB\u10D0\u10D6\u10D4.
\u10DB\u10DD\u10DB\u10EE\u10DB\u10D0\u10E0\u10D4\u10D1\u10DA\u10D8\u10E1 \u10DB\u10D8\u10DB\u10D0\u10E0\u10D7\u10E3\u10DA\u10D4\u10D1\u10D0: ${trackLabel}.
\u10DB\u10D8\u10DB\u10D3\u10D8\u10DC\u10D0\u10E0\u10D4 \u10E1\u10D0\u10D2\u10D0\u10DC\u10D8: ${body.context?.subjectName || "\u10D6\u10DD\u10D2\u10D0\u10D3\u10D8"}${body.context?.semester ? ` (${body.context.semester})` : ""}.
\u10E3\u10DE\u10D0\u10E1\u10E3\u10EE\u10D4 \u10E5\u10D0\u10E0\u10D7\u10E3\u10DA \u10D4\u10DC\u10D0\u10D6\u10D4 (\u10D7\u10E3 \u10D9\u10D8\u10D7\u10EE\u10D5\u10D0 \u10E1\u10EE\u10D5\u10D0 \u10D4\u10DC\u10D0\u10D6\u10D4 \u10D0\u10E0 \u10D0\u10E0\u10D8\u10E1 \u10D3\u10D0\u10E1\u10DB\u10E3\u10DA\u10D8, \u10DB\u10D0\u10D2. \u10D8\u10DC\u10D2\u10DA\u10D8\u10E1\u10E3\u10E0\u10D8 \u10D4\u10DC\u10D8\u10E1 \u10E2\u10D4\u10E1\u10E2\u10D8).
\u10D0\u10EE\u10E1\u10D4\u10DC\u10D8 \u10DB\u10D9\u10D0\u10E4\u10D8\u10DD\u10D3, \u10E1\u10E2\u10E0\u10E3\u10E5\u10E2\u10E3\u10E0\u10D8\u10E0\u10D4\u10D1\u10E3\u10DA\u10D0\u10D3 \u10D3\u10D0 \u10D2\u10D0\u10E1\u10D0\u10D2\u10D4\u10D1\u10D0\u10D3. \u10E4\u10DD\u10E0\u10DB\u10E3\u10DA\u10D4\u10D1\u10D8 \u10D3\u10D0 \u10DB\u10D7\u10D0\u10D5\u10D0\u10E0\u10D8 \u10EA\u10DC\u10D4\u10D1\u10D4\u10D1\u10D8 \u10D2\u10D0\u10DB\u10DD\u10E7\u10D0\u10D5\u10D8 \u10DC\u10D0\u10D7\u10DA\u10D0\u10D3.`;
      if (body.context?.currentQuestion?.question) {
        const q = body.context.currentQuestion;
        systemInstruction += `

\u10DB\u10DD\u10DB\u10EE\u10DB\u10D0\u10E0\u10D4\u10D1\u10DA\u10D8\u10E1 \u10D4\u10D9\u10E0\u10D0\u10DC\u10D6\u10D4 \u10D0\u10DB\u10DF\u10D0\u10DB\u10D0\u10D3 \u10D2\u10D0\u10EE\u10E1\u10DC\u10D8\u10DA\u10D8 \u10D9\u10D8\u10D7\u10EE\u10D5\u10D0 (#${q.num ?? ""}):
"${q.question}"`;
        if (Array.isArray(q.options) && q.options.length > 0) {
          systemInstruction += `
\u10D5\u10D0\u10E0\u10D8\u10D0\u10DC\u10E2\u10D4\u10D1\u10D8: ${q.options.join(" | ")}`;
        }
        if (q.correctAnswer) systemInstruction += `
\u10D1\u10D0\u10D6\u10D0\u10E8\u10D8 \u10DB\u10D8\u10D7\u10D8\u10D7\u10D4\u10D1\u10E3\u10DA\u10D8 \u10E1\u10EC\u10DD\u10E0\u10D8 \u10DE\u10D0\u10E1\u10E3\u10EE\u10D8: ${q.correctAnswer}`;
        if (q.answer) systemInstruction += `
\u10D1\u10D8\u10DA\u10D4\u10D7\u10D8\u10E1 \u10E1\u10EC\u10DD\u10E0\u10D8 \u10DE\u10D0\u10E1\u10E3\u10EE\u10D8: ${q.answer}`;
      }
      const contents = body.messages.filter((m) => m && typeof m.text === "string" && m.text.trim().length > 0).slice(-16).map((m) => ({
        role: m.role === "model" ? "model" : "user",
        parts: [{ text: m.text }]
      }));
      const text = await callGeminiApi(
        env.GEMINI_API_KEY,
        {
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents
        },
        env
      );
      return jsonRes(req, env, { text });
    } catch (err) {
      const e = err;
      return jsonRes(
        req,
        env,
        { error: e?.message || "Gemini AI \u10E1\u10D4\u10E0\u10D5\u10D8\u10E1\u10D7\u10D0\u10DC \u10D3\u10D0\u10D9\u10D0\u10D5\u10E8\u10D8\u10E0\u10D4\u10D1\u10D0 \u10D5\u10D4\u10E0 \u10DB\u10DD\u10EE\u10D4\u10E0\u10EE\u10D3\u10D0." },
        e?.status || 500
      );
    }
  }
  if (path === "/api/gemini/explain" && req.method === "POST") {
    if (!env.GEMINI_API_KEY) {
      return jsonRes(
        req,
        env,
        { error: "GEMINI_API_KEY \u10D0\u10E0 \u10D0\u10E0\u10D8\u10E1 \u10D3\u10D0\u10E7\u10D4\u10DC\u10D4\u10D1\u10E3\u10DA\u10D8 Cloudflare Environment Variables-\u10E8\u10D8." },
        500
      );
    }
    try {
      const { question, options, selectedOption, correctAnswer, answer, subjectName, track } = await req.json();
      if (!question || typeof question !== "string") {
        return jsonRes(req, env, { error: "\u10D9\u10D8\u10D7\u10EE\u10D5\u10D8\u10E1 \u10E2\u10D4\u10E5\u10E1\u10E2\u10D8 \u10D0\u10E3\u10EA\u10D8\u10DA\u10D4\u10D1\u10D4\u10DA\u10D8\u10D0." }, 400);
      }
      const trackLabel = track === "abiturient" ? "\u10D0\u10D1\u10D8\u10E2\u10E3\u10E0\u10D8\u10D4\u10DC\u10E2\u10D8 (\u10D4\u10E0\u10DD\u10D5\u10DC\u10E3\u10DA\u10D8 \u10D2\u10D0\u10DB\u10DD\u10EA\u10D3\u10D0)" : "\u10D1\u10E1\u10E1\u10D0 \u10E1\u10E2\u10E3\u10D3\u10D4\u10DC\u10E2\u10D8 (\u10E1\u10D0\u10D6\u10E6\u10D5\u10D0\u10DD \u10D0\u10D9\u10D0\u10D3\u10D4\u10DB\u10D8\u10D0)";
      const lines = [
        `\u10DB\u10D8\u10DB\u10D0\u10E0\u10D7\u10E3\u10DA\u10D4\u10D1\u10D0: ${trackLabel}`,
        `\u10E1\u10D0\u10D2\u10D0\u10DC\u10D8: ${subjectName || "\u10D6\u10DD\u10D2\u10D0\u10D3\u10D8"}`,
        `\u10D9\u10D8\u10D7\u10EE\u10D5\u10D0: ${question}`
      ];
      if (Array.isArray(options) && options.length > 0) lines.push(`\u10D5\u10D0\u10E0\u10D8\u10D0\u10DC\u10E2\u10D4\u10D1\u10D8: ${options.join(" | ")}`);
      if (selectedOption) lines.push(`\u10E1\u10E2\u10E3\u10D3\u10D4\u10DC\u10E2\u10D8\u10E1 \u10D0\u10E0\u10E9\u10D4\u10E3\u10DA\u10D8 \u10DE\u10D0\u10E1\u10E3\u10EE\u10D8: ${selectedOption}`);
      if (correctAnswer) lines.push(`\u10E1\u10EC\u10DD\u10E0\u10D8 \u10DE\u10D0\u10E1\u10E3\u10EE\u10D8: ${correctAnswer}`);
      if (answer) lines.push(`\u10D1\u10D8\u10DA\u10D4\u10D7\u10D8\u10E1 \u10DE\u10D0\u10E1\u10E3\u10EE\u10D8: ${answer}`);
      lines.push(
        "\u10DB\u10DD\u10D0\u10DB\u10D6\u10D0\u10D3\u10D4 \u10DB\u10DD\u10D9\u10DA\u10D4, \u10D6\u10E3\u10E1\u10E2\u10D8 \u10D3\u10D0 \u10DB\u10D4\u10D2\u10DD\u10D1\u10E0\u10E3\u10DA\u10D8 \u10E5\u10D0\u10E0\u10D7\u10E3\u10DA\u10D4\u10DC\u10DD\u10D5\u10D0\u10DC\u10D8 \u10D2\u10D0\u10DC\u10DB\u10D0\u10E0\u10E2\u10D4\u10D1\u10D0 3 \u10D5\u10D4\u10DA\u10D0\u10D3: whyWrong, correctRule, memoryTip."
      );
      const text = await callGeminiApi(
        env.GEMINI_API_KEY,
        {
          systemInstruction: {
            parts: [
              {
                text: "\u10E8\u10D4\u10DC \u10EE\u10D0\u10E0 \u10D6\u10E3\u10E1\u10E2\u10D8 \u10D0\u10D9\u10D0\u10D3\u10D4\u10DB\u10D8\u10E3\u10E0\u10D8 \u10E2\u10E3\u10E2\u10DD\u10E0\u10D8. \u10E3\u10DE\u10D0\u10E1\u10E3\u10EE\u10D4 \u10DB\u10EE\u10DD\u10DA\u10DD\u10D3 \u10DB\u10DD\u10D7\u10EE\u10DD\u10D5\u10DC\u10D8\u10DA\u10D8 JSON \u10E1\u10E2\u10E0\u10E3\u10E5\u10E2\u10E3\u10E0\u10D8\u10D7, \u10E5\u10D0\u10E0\u10D7\u10E3\u10DA \u10D4\u10DC\u10D0\u10D6\u10D4, \u10DA\u10D0\u10D9\u10DD\u10DC\u10E3\u10E0\u10D0\u10D3 \u10D3\u10D0 \u10D2\u10D0\u10E1\u10D0\u10D2\u10D4\u10D1\u10D0\u10D3."
              }
            ]
          },
          contents: [{ role: "user", parts: [{ text: lines.join("\n") }] }],
          generationConfig: {
            thinkingConfig: { thinkingLevel: "LOW" },
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                whyWrong: { type: "STRING" },
                correctRule: { type: "STRING" },
                memoryTip: { type: "STRING" }
              },
              required: ["whyWrong", "correctRule", "memoryTip"]
            }
          }
        },
        env
      );
      const parsed = JSON.parse(stripJsonFences(text) || "{}");
      return jsonRes(req, env, {
        whyWrong: parsed.whyWrong || "\u10D0\u10E0\u10E9\u10D4\u10E3\u10DA\u10D8 \u10D5\u10D0\u10E0\u10D8\u10D0\u10DC\u10E2\u10D8 \u10D0\u10E0 \u10E8\u10D4\u10D4\u10E1\u10D0\u10D1\u10D0\u10DB\u10D4\u10D1\u10D0 \u10E1\u10D0\u10D9\u10D5\u10D0\u10DC\u10EB\u10DD \u10EC\u10D4\u10E1\u10E1.",
        correctRule: parsed.correctRule || "\u10D2\u10D0\u10D3\u10D0\u10D0\u10DB\u10DD\u10EC\u10DB\u10D4 \u10E1\u10EC\u10DD\u10E0\u10D8 \u10DE\u10D0\u10E1\u10E3\u10EE\u10D8\u10E1 \u10D2\u10D0\u10DC\u10DB\u10D0\u10E0\u10E2\u10D4\u10D1\u10D0 \u10D9\u10DD\u10DC\u10E1\u10DE\u10D4\u10E5\u10E2\u10E8\u10D8.",
        memoryTip: parsed.memoryTip || "\u10D3\u10D0\u10D8\u10DB\u10D0\u10EE\u10E1\u10DD\u10D5\u10E0\u10D4 \u10DB\u10D7\u10D0\u10D5\u10D0\u10E0\u10D8 \u10E2\u10D4\u10E0\u10DB\u10D8\u10DC\u10D8 \u10D9\u10D8\u10D7\u10EE\u10D5\u10D8\u10E1 \u10DE\u10D8\u10E0\u10DD\u10D1\u10D8\u10D3\u10D0\u10DC."
      });
    } catch (err) {
      const e = err;
      return jsonRes(
        req,
        env,
        { error: e?.message || "AI \u10D2\u10D0\u10DC\u10DB\u10D0\u10E0\u10E2\u10D4\u10D1\u10D8\u10E1 \u10DB\u10D8\u10E6\u10D4\u10D1\u10D0 \u10D5\u10D4\u10E0 \u10DB\u10DD\u10EE\u10D4\u10E0\u10EE\u10D3\u10D0." },
        e?.status || 500
      );
    }
  }
  if (path === "/api/gemini/generate-quiz" && req.method === "POST") {
    if (!env.GEMINI_API_KEY) {
      return jsonRes(
        req,
        env,
        { error: "GEMINI_API_KEY \u10D0\u10E0 \u10D0\u10E0\u10D8\u10E1 \u10D3\u10D0\u10E7\u10D4\u10DC\u10D4\u10D1\u10E3\u10DA\u10D8 Cloudflare Environment Variables-\u10E8\u10D8." },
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
        track
      } = await req.json();
      const safeCount = Math.min(20, Math.max(2, Number(count) || 5));
      const quizFormat = format === "ticket" ? "ticket" : "mc";
      let resolvedPdfBase64 = typeof pdfBase64 === "string" ? pdfBase64.trim() : "";
      if (resolvedPdfBase64.includes("base64,")) {
        resolvedPdfBase64 = resolvedPdfBase64.split("base64,")[1] || "";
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
        }
      }
      let cleanText = typeof sourceText === "string" ? sourceText.trim() : "";
      let inlineImagePart = null;
      if (typeof fileBase64 === "string" && fileBase64.trim()) {
        const rawB64 = fileBase64.includes("base64,") ? fileBase64.split("base64,")[1] || "" : fileBase64.trim();
        const lowerName = String(fileName || "").toLowerCase();
        const mime = String(fileMimeType || "").toLowerCase();
        if (mime === "application/pdf" || lowerName.endsWith(".pdf")) {
          resolvedPdfBase64 = rawB64;
        } else if (mime.startsWith("image/") && ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(mime)) {
          inlineImagePart = { mimeType: mime, data: rawB64 };
        } else if (mime.includes("wordprocessingml") || lowerName.endsWith(".docx")) {
          const docxText = await extractTextFromDocxBytes(base64ToBytes(rawB64));
          if (docxText.length < 20) {
            return jsonRes(
              req,
              env,
              { error: "DOCX \u10E4\u10D0\u10D8\u10DA\u10D8\u10D3\u10D0\u10DC \u10E2\u10D4\u10E5\u10E1\u10E2\u10D8\u10E1 \u10D0\u10DB\u10DD\u10E6\u10D4\u10D1\u10D0 \u10D5\u10D4\u10E0 \u10DB\u10DD\u10EE\u10D4\u10E0\u10EE\u10D3\u10D0. \u10E1\u10EA\u10D0\u10D3\u10D4 PDF \u10D0\u10DC TXT \u10E4\u10DD\u10E0\u10DB\u10D0\u10E2\u10D8." },
              400
            );
          }
          cleanText = cleanText ? `${cleanText}

${docxText}` : docxText;
        } else {
          const decodedText = new TextDecoder().decode(base64ToBytes(rawB64)).trim();
          cleanText = cleanText ? `${cleanText}

${decodedText}` : decodedText;
        }
      }
      if (!resolvedPdfBase64 && !inlineImagePart && cleanText.length < 20) {
        return jsonRes(
          req,
          env,
          { error: "\u10E9\u10D0\u10D0\u10D2\u10D3\u10D4 \u10E4\u10D0\u10D8\u10DA\u10D8 (PDF, DOCX, TXT, \u10E1\u10E3\u10E0\u10D0\u10D7\u10D8) \u10D0\u10DC \u10E9\u10D0\u10E1\u10D5\u10D8 \u10DB\u10D8\u10DC\u10D8\u10DB\u10E3\u10DB 20 \u10E1\u10D8\u10DB\u10D1\u10DD\u10DA\u10DD \u10E2\u10D4\u10E5\u10E1\u10E2\u10D8." },
          400
        );
      }
      const trackLabel = track === "abiturient" ? "\u10D0\u10D1\u10D8\u10E2\u10E3\u10E0\u10D8\u10D4\u10DC\u10E2\u10D4\u10D1\u10D8\u10E1 \u10D4\u10E0\u10DD\u10D5\u10DC\u10E3\u10DA\u10D8 \u10D2\u10D0\u10DB\u10DD\u10EA\u10D3\u10D0" : "\u10D1\u10E1\u10E1\u10D0 \u10E1\u10D0\u10D2\u10D0\u10DB\u10DD\u10EA\u10D3\u10DD \u10D9\u10E3\u10E0\u10E1\u10D8";
      const promptText = quizFormat === "mc" ? `\u10E1\u10D0\u10D2\u10D0\u10DC\u10D8: ${subjectName || "\u10D6\u10DD\u10D2\u10D0\u10D3\u10D8"} (${trackLabel}).${fileName ? `
\u10EC\u10E7\u10D0\u10E0\u10DD \u10E4\u10D0\u10D8\u10DA\u10D8: ${fileName}` : ""}
\u10DB\u10DD\u10EC\u10DD\u10D3\u10D4\u10D1\u10E3\u10DA\u10D8 \u10DB\u10D0\u10E1\u10D0\u10DA\u10D8\u10E1 \u10DB\u10D8\u10EE\u10D4\u10D3\u10D5\u10D8\u10D7 \u10E8\u10D4\u10E5\u10DB\u10D4\u10DC\u10D8 \u10D6\u10E3\u10E1\u10E2\u10D0\u10D3 ${safeCount} \u10E1\u10D0\u10D5\u10D0\u10E0\u10D0\u10E3\u10D3\u10DD \u10E1\u10D0\u10D2\u10D0\u10DB\u10DD\u10EA\u10D3\u10DD \u10E2\u10D4\u10E1\u10E2\u10E3\u10E0\u10D8 \u10D9\u10D8\u10D7\u10EE\u10D5\u10D0 \u10E5\u10D0\u10E0\u10D7\u10E3\u10DA \u10D4\u10DC\u10D0\u10D6\u10D4 (\u10D7\u10E3 \u10DB\u10D0\u10E1\u10D0\u10DA\u10D0 \u10D8\u10DC\u10D2\u10DA\u10D8\u10E1\u10E3\u10E0\u10D0\u10D3\u10D0\u10D0, \u10E1\u10D0\u10ED\u10D8\u10E0\u10DD \u10E2\u10D4\u10E0\u10DB\u10D8\u10DC\u10D4\u10D1\u10D8 \u10E8\u10D4\u10D8\u10DC\u10D0\u10E0\u10E9\u10E3\u10DC\u10D4).
\u10D7\u10D8\u10D7\u10DD\u10D4\u10E3\u10DA \u10D9\u10D8\u10D7\u10EE\u10D5\u10D0\u10E1 \u10E3\u10DC\u10D3\u10D0 \u10F0\u10E5\u10DD\u10DC\u10D3\u10D4\u10E1 \u10D6\u10E3\u10E1\u10E2\u10D0\u10D3 4 \u10DE\u10D0\u10E1\u10E3\u10EE\u10D8\u10E1 \u10D5\u10D0\u10E0\u10D8\u10D0\u10DC\u10E2\u10D8 (options) \u10D3\u10D0 \u10D4\u10E0\u10D7-\u10D4\u10E0\u10D7\u10D8 \u10DB\u10D0\u10D7\u10D2\u10D0\u10DC\u10D8 \u10E1\u10D8\u10E2\u10E7\u10D5\u10D0\u10E1\u10D8\u10E2\u10E7\u10D5\u10D8\u10D7 \u10E3\u10DC\u10D3\u10D0 \u10D4\u10DB\u10D7\u10EE\u10D5\u10D4\u10DD\u10D3\u10D4\u10E1 correct_answer \u10D5\u10D4\u10DA\u10E1.` : `\u10E1\u10D0\u10D2\u10D0\u10DC\u10D8: ${subjectName || "\u10D6\u10DD\u10D2\u10D0\u10D3\u10D8"} (${trackLabel}).${fileName ? `
\u10EC\u10E7\u10D0\u10E0\u10DD \u10E4\u10D0\u10D8\u10DA\u10D8: ${fileName}` : ""}
\u10DB\u10DD\u10EC\u10DD\u10D3\u10D4\u10D1\u10E3\u10DA\u10D8 \u10DB\u10D0\u10E1\u10D0\u10DA\u10D8\u10E1 \u10DB\u10D8\u10EE\u10D4\u10D3\u10D5\u10D8\u10D7 \u10E8\u10D4\u10E5\u10DB\u10D4\u10DC\u10D8 \u10D6\u10E3\u10E1\u10E2\u10D0\u10D3 ${safeCount} \u10E1\u10D0\u10D5\u10D0\u10E0\u10D0\u10E3\u10D3\u10DD \u10E1\u10D0\u10D2\u10D0\u10DB\u10DD\u10EA\u10D3\u10DD \u10D1\u10D8\u10DA\u10D4\u10D7\u10D8\u10E1 \u10D9\u10D8\u10D7\u10EE\u10D5\u10D0 \u10D3\u10D0 \u10D7\u10D8\u10D7\u10DD\u10D4\u10E3\u10DA\u10D8\u10E1 \u10E1\u10E0\u10E3\u10DA\u10D8 \u10DE\u10D0\u10E1\u10E3\u10EE\u10D8 (answer) \u10E5\u10D0\u10E0\u10D7\u10E3\u10DA \u10D4\u10DC\u10D0\u10D6\u10D4.`;
      const parts = [];
      if (resolvedPdfBase64) {
        parts.push({ inlineData: { mimeType: "application/pdf", data: resolvedPdfBase64 } });
      }
      if (inlineImagePart) {
        parts.push({ inlineData: inlineImagePart });
      }
      if (cleanText) {
        parts.push({ text: `\u10E1\u10D0\u10E1\u10EC\u10D0\u10D5\u10DA\u10DD \u10DB\u10D0\u10E1\u10D0\u10DA\u10D0 / \u10D9\u10DD\u10DC\u10E1\u10DE\u10D4\u10E5\u10E2\u10D8:
${cleanText.slice(0, 45e3)}` });
      }
      parts.push({ text: promptText });
      const text = await callGeminiApi(
        env.GEMINI_API_KEY,
        {
          systemInstruction: {
            parts: [
              {
                text: "\u10E8\u10D4\u10DC \u10EE\u10D0\u10E0 \u10D2\u10D0\u10DB\u10DD\u10EA\u10D3\u10D8\u10DA\u10D8 \u10DE\u10E0\u10DD\u10E4\u10D4\u10E1\u10DD\u10E0\u10D8 \u10D3\u10D0 \u10E2\u10D4\u10E1\u10E2\u10D4\u10D1\u10D8\u10E1 \u10D0\u10D5\u10E2\u10DD\u10E0\u10D8. \u10E8\u10D4\u10E5\u10DB\u10D4\u10DC\u10D8 \u10DB\u10EE\u10DD\u10DA\u10DD\u10D3 \u10E4\u10D0\u10E5\u10E2\u10DD\u10D1\u10E0\u10D8\u10D5\u10D0\u10D3 \u10D6\u10E3\u10E1\u10E2\u10D8 \u10E1\u10D0\u10D2\u10D0\u10DB\u10DD\u10EA\u10D3\u10DD \u10D9\u10D8\u10D7\u10EE\u10D5\u10D4\u10D1\u10D8 JSON \u10E4\u10DD\u10E0\u10DB\u10D0\u10E2\u10E8\u10D8."
              }
            ]
          },
          contents: [{ role: "user", parts }],
          generationConfig: {
            thinkingConfig: { thinkingLevel: "LOW" },
            responseMimeType: "application/json",
            responseSchema: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  question: { type: "STRING" },
                  topic: { type: "STRING" },
                  options: { type: "ARRAY", items: { type: "STRING" } },
                  correct_answer: { type: "STRING" },
                  answer: { type: "STRING" }
                },
                required: quizFormat === "mc" ? ["question", "options", "correct_answer"] : ["question", "answer"]
              }
            }
          }
        },
        env
      );
      const rawList = JSON.parse(stripJsonFences(text) || "[]");
      if (!Array.isArray(rawList)) {
        return jsonRes(req, env, { error: "AI-\u10DB \u10D0\u10E0\u10D0\u10E1\u10E2\u10D0\u10DC\u10D3\u10D0\u10E0\u10E2\u10E3\u10DA\u10D8 \u10E4\u10DD\u10E0\u10DB\u10D0\u10E2\u10D8 \u10D3\u10D0\u10D0\u10D1\u10E0\u10E3\u10DC\u10D0." }, 502);
      }
      const normalized = rawList.filter((q) => q && typeof q.question === "string" && q.question.trim()).map((q) => {
        if (quizFormat === "ticket") {
          return {
            question: String(q.question).trim(),
            topic: typeof q.topic === "string" ? q.topic.trim() : void 0,
            answer: String(q.answer || q.correct_answer || "").trim()
          };
        }
        const opts = Array.isArray(q.options) ? q.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 4) : [];
        let correct = typeof q.correct_answer === "string" ? q.correct_answer.trim() : "";
        if (opts.length > 0 && !opts.includes(correct)) correct = opts[0];
        return {
          question: String(q.question).trim(),
          topic: typeof q.topic === "string" ? q.topic.trim() : void 0,
          options: opts,
          correct_answer: correct
        };
      }).filter((q) => quizFormat === "ticket" ? Boolean(q.answer) : q.options.length >= 2);
      return jsonRes(req, env, { questions: normalized });
    } catch (err) {
      const e = err;
      return jsonRes(
        req,
        env,
        { error: e?.message || "\u10D9\u10D8\u10D7\u10EE\u10D5\u10D4\u10D1\u10D8\u10E1 \u10D2\u10D4\u10DC\u10D4\u10E0\u10D0\u10EA\u10D8\u10D0 \u10D5\u10D4\u10E0 \u10DB\u10DD\u10EE\u10D4\u10E0\u10EE\u10D3\u10D0." },
        e?.status || 500
      );
    }
  }
  if ((path === "/api/auth/bssa/passcode" || path === "/api/auth/admin/passcode") && req.method === "POST") {
    const { passcode, uid } = await req.json();
    const cleanPass = String(passcode || "").trim().toLowerCase();
    if (!cleanPass) {
      return jsonRes(req, env, { error: "\u10D2\u10D7\u10EE\u10DD\u10D5 \u10E8\u10D4\u10D8\u10E7\u10D5\u10D0\u10DC\u10DD \u10D9\u10DD\u10D3\u10E3\u10E0\u10D8 \u10E1\u10D8\u10E2\u10E7\u10D5\u10D0." }, 400);
    }
    const adminOnly = path === "/api/auth/admin/passcode";
    const verified = await verifyPasscodeForRole(cleanPass, env, adminOnly);
    if (!verified.ok) {
      return jsonRes(req, env, { error: verified.error }, verified.status);
    }
    const studentUid = sanitizeId(String(uid || "")) || "bssa_portal";
    const portalId = `bssa_portal:${studentUid}`;
    const token = await signToken(portalId, verified.role, env);
    const cookie = `bssa_session=${encodeURIComponent(token)}; Path=/; Max-Age=${7 * 24 * 60 * 60}; HttpOnly; SameSite=None; Secure; Partitioned`;
    const isAdmin = verified.role === "admin";
    return jsonRes(
      req,
      env,
      {
        user: {
          id: portalId,
          uid: studentUid,
          email: "",
          name: isAdmin ? "\u10D3\u10D4\u10D5\u10D4\u10DA\u10DD\u10DE\u10D4\u10E0\u10D8 (\u10D1\u10E1\u10E1\u10D0)" : "\u10D1\u10E1\u10E1\u10D0 \u10E1\u10E2\u10E3\u10D3\u10D4\u10DC\u10E2\u10D8",
          faculty: "",
          studentCode: "ST-" + studentUid.slice(-6).toUpperCase(),
          role: verified.role,
          isAdmin,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        },
        role: verified.role,
        isAdmin,
        token
      },
      200,
      { "Set-Cookie": cookie }
    );
  }
  if ((path === "/api/auth/bssa/me" || path === "/api/auth/admin/me") && req.method === "GET") {
    const session = await getAuthenticatedSession(req, env);
    if (!session) return jsonRes(req, env, { user: null, role: null, isAdmin: false });
    const studentUid = session.sub.startsWith("bssa_portal:") ? session.sub.slice("bssa_portal:".length) : session.sub;
    return jsonRes(req, env, {
      user: {
        id: session.sub,
        uid: studentUid,
        email: "",
        name: session.isAdmin ? "\u10D3\u10D4\u10D5\u10D4\u10DA\u10DD\u10DE\u10D4\u10E0\u10D8 (\u10D1\u10E1\u10E1\u10D0)" : "\u10D1\u10E1\u10E1\u10D0 \u10E1\u10E2\u10E3\u10D3\u10D4\u10DC\u10E2\u10D8",
        faculty: "",
        studentCode: "ST-" + studentUid.slice(-6).toUpperCase(),
        role: session.role,
        isAdmin: session.isAdmin,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      role: session.role,
      isAdmin: session.isAdmin
    });
  }
  if ((path === "/api/auth/bssa/logout" || path === "/api/auth/admin/logout") && req.method === "POST") {
    if (!hasMutationCsrfCheck(req, env)) {
      return jsonRes(req, env, { error: "\u10D0\u10E0\u10D0\u10D5\u10D0\u10DA\u10D8\u10D3\u10E3\u10E0\u10D8 \u10DB\u10DD\u10D7\u10EE\u10DD\u10D5\u10DC\u10D0." }, 403);
    }
    const cookie = "bssa_session=; Path=/; Max-Age=0; HttpOnly; SameSite=None; Secure; Partitioned";
    return jsonRes(req, env, { ok: true }, 200, { "Set-Cookie": cookie });
  }
  if (path === "/api/announcements" && req.method === "GET") {
    const list = await loadAnnouncements(env);
    return jsonRes(req, env, { announcements: list });
  }
  if (path === "/api/announcements" && req.method === "POST") {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
    try {
      const bodyJson = await req.json();
      const cleanBody = String(bodyJson.body || "").trim().slice(0, 3e3);
      if (!cleanBody) {
        return jsonRes(req, env, { error: "\u10D2\u10D0\u10DC\u10EA\u10EE\u10D0\u10D3\u10D4\u10D1\u10D8\u10E1 \u10E2\u10D4\u10E5\u10E1\u10E2\u10D8 \u10EA\u10D0\u10E0\u10D8\u10D4\u10DA\u10D8\u10D0." }, 400);
      }
      const badge = bodyJson.badge === "update" || bodyJson.badge === "important" ? bodyJson.badge : "info";
      const item = {
        id: "ann_" + crypto.randomUUID(),
        title: String(bodyJson.title || "\u10D3\u10D4\u10D5\u10D4\u10DA\u10DD\u10DE\u10D4\u10E0\u10D8\u10E1 \u10E8\u10D4\u10E2\u10E7\u10DD\u10D1\u10D8\u10DC\u10D4\u10D1\u10D0").trim().slice(0, 120),
        body: cleanBody,
        badge,
        authorName: String(bodyJson.authorName || "\u10D3\u10D4\u10D5\u10D4\u10DA\u10DD\u10DE\u10D4\u10E0\u10D8").trim().slice(0, 80),
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const current = await loadAnnouncements(env);
      const next = [item, ...current];
      await saveAnnouncements(env, next);
      return jsonRes(req, env, { announcement: item });
    } catch {
      return jsonRes(req, env, { error: "\u10D2\u10D0\u10DC\u10EA\u10EE\u10D0\u10D3\u10D4\u10D1\u10D8\u10E1 \u10D2\u10D0\u10DB\u10DD\u10E5\u10D5\u10D4\u10E7\u10DC\u10D4\u10D1\u10D0 \u10D5\u10D4\u10E0 \u10DB\u10DD\u10EE\u10D4\u10E0\u10EE\u10D3\u10D0." }, 500);
    }
  }
  if (path.startsWith("/api/announcements/") && req.method === "DELETE") {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
    const id = sanitizeId(path.slice("/api/announcements/".length));
    const current = await loadAnnouncements(env);
    const next = current.filter((a) => a.id !== id);
    await saveAnnouncements(env, next);
    return jsonRes(req, env, { ok: true });
  }
  if (path === "/api/media/memes" && req.method === "GET") {
    try {
      const items = await collectCloudflareMemes(env);
      const manifestEntries = parseManifestMemes(getRawMemesManifest(env));
      const right = items.filter((i) => i.category === "right").map((i) => i.url);
      const wrong = items.filter((i) => i.category === "wrong").map((i) => i.url);
      const all = items.map((i) => i.url);
      const r2Configured = Boolean(env.MEMES_BUCKET);
      const manifestConfigured = manifestEntries.length > 0;
      const notice = items.length === 0 && !r2Configured && !manifestConfigured ? "\u10DB\u10D8\u10DB\u10D4\u10D1\u10D8\u10E1 \u10E6\u10E0\u10E3\u10D1\u10DA\u10DD\u10D5\u10D0\u10DC\u10D8 \u10E1\u10D0\u10EA\u10D0\u10D5\u10D8 \u10EF\u10D4\u10E0 \u10D0\u10E0 \u10D0\u10E0\u10D8\u10E1 \u10DB\u10D8\u10D1\u10DB\u10E3\u10DA\u10D8 (MEMES_BUCKET \u10D0\u10DC \u10D5\u10D0\u10DA\u10D8\u10D3\u10E3\u10E0\u10D8 MEMES_MANIFEST). \u10E8\u10D4\u10D2\u10D8\u10EB\u10DA\u10D8\u10D0 \u10D0\u10E2\u10D5\u10D8\u10E0\u10D7\u10DD \u10D5\u10D8\u10D3\u10D4\u10DD\u10D4\u10D1\u10D8 \u10DA\u10DD\u10D9\u10D0\u10DA\u10E3\u10E0\u10D0\u10D3." : void 0;
      return jsonRes(req, env, {
        ok: true,
        items,
        all,
        right,
        wrong,
        r2Configured,
        manifestConfigured,
        ...notice ? { notice } : {}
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
        notice: "\u10DB\u10D8\u10DB\u10D4\u10D1\u10D8\u10E1 \u10E1\u10D8\u10D0 \u10D0\u10DB\u10DF\u10D0\u10DB\u10D0\u10D3 \u10EA\u10D0\u10E0\u10D8\u10D4\u10DA\u10D8\u10D0 \u2014 \u10D0\u10D8\u10E0\u10E9\u10D8\u10D4 \u10DA\u10DD\u10D9\u10D0\u10DA\u10E3\u10E0\u10D8 \u10D5\u10D8\u10D3\u10D4\u10DD\u10D4\u10D1\u10D8."
      });
    }
  }
  if (path === "/api/media/memes/file" && req.method === "GET") {
    if (!env.MEMES_BUCKET) {
      return jsonRes(req, env, { error: "Cloudflare R2 MEMES_BUCKET \u10D0\u10E0 \u10D0\u10E0\u10D8\u10E1 \u10DB\u10D8\u10D1\u10DB\u10E3\u10DA\u10D8." }, 503);
    }
    const cleanKey = sanitizeMemeKey(url.searchParams.get("key") || "");
    if (!cleanKey) {
      return jsonRes(req, env, { error: "\u10D0\u10E0\u10D0\u10D5\u10D0\u10DA\u10D8\u10D3\u10E3\u10E0\u10D8 \u10D5\u10D8\u10D3\u10D4\u10DD\u10E1 \u10D2\u10D0\u10E1\u10D0\u10E6\u10D4\u10D1\u10D8." }, 400);
    }
    const obj = await env.MEMES_BUCKET.get(cleanKey, { range: req.headers });
    if (!obj || !obj.body) {
      return jsonRes(req, env, { error: "\u10D5\u10D8\u10D3\u10D4\u10DD \u10D5\u10D4\u10E0 \u10DB\u10DD\u10D8\u10EB\u10D4\u10D1\u10DC\u10D0 R2-\u10E8\u10D8." }, 404);
    }
    const headers = {
      "Content-Type": inferVideoContentType(cleanKey, obj.httpMetadata?.contentType),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=86400",
      ...corsHeadersFor(req, env)
    };
    if (obj.httpEtag) headers.ETag = obj.httpEtag;
    let status = 200;
    if (obj.range && typeof obj.range.offset === "number" && typeof obj.range.length === "number") {
      const start = obj.range.offset;
      const end = start + obj.range.length - 1;
      headers["Content-Range"] = `bytes ${start}-${end}/${obj.size}`;
      headers["Content-Length"] = String(obj.range.length);
      status = 206;
    } else if (typeof obj.size === "number") {
      headers["Content-Length"] = String(obj.size);
    }
    return new Response(obj.body, { status, headers });
  }
  if (path === "/api/media/memes/upload" && req.method === "POST") {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
    if (!env.MEMES_BUCKET) {
      return jsonRes(
        req,
        env,
        { error: "Cloudflare R2 (MEMES_BUCKET) \u10D0\u10E0 \u10D0\u10E0\u10D8\u10E1 \u10D9\u10DD\u10DC\u10E4\u10D8\u10D2\u10E3\u10E0\u10D8\u10E0\u10D4\u10D1\u10E3\u10DA\u10D8." },
        503
      );
    }
    try {
      let fileName = "";
      let category = "any";
      let contentType = "video/mp4";
      let bytes = null;
      const reqType = (req.headers.get("Content-Type") || "").toLowerCase();
      if (reqType.includes("multipart/form-data")) {
        const fd = await req.formData();
        const fileField = fd.get("file");
        const catField = String(fd.get("category") || "any");
        category = catField === "right" || catField === "wrong" ? catField : "any";
        if (!(fileField instanceof File)) {
          return jsonRes(req, env, { error: "\u10D5\u10D8\u10D3\u10D4\u10DD \u10E4\u10D0\u10D8\u10DA\u10D8 \u10D0\u10E0 \u10DB\u10DD\u10D8\u10EB\u10D4\u10D1\u10DC\u10D0." }, 400);
        }
        fileName = fileField.name || "meme.mp4";
        contentType = inferVideoContentType(fileName, fileField.type);
        if (fileField.size === 0 || fileField.size > MAX_UPLOAD_BYTES) {
          return jsonRes(req, env, { error: "\u10E4\u10D0\u10D8\u10DA\u10D8\u10E1 \u10D6\u10DD\u10DB\u10D0 \u10E3\u10DC\u10D3\u10D0 \u10D8\u10E7\u10DD\u10E1 24MB-\u10DB\u10D3\u10D4." }, 400);
        }
        bytes = new Uint8Array(await fileField.arrayBuffer());
      } else {
        const body = await req.json();
        fileName = String(body.fileName || "meme.mp4");
        category = body.category === "right" || body.category === "wrong" ? body.category : "any";
        contentType = inferVideoContentType(fileName, body.contentType);
        if (!body.dataBase64) {
          return jsonRes(req, env, { error: "\u10D5\u10D8\u10D3\u10D4\u10DD\u10E1 \u10DB\u10DD\u10DC\u10D0\u10EA\u10D4\u10DB\u10D4\u10D1\u10D8 \u10EA\u10D0\u10E0\u10D8\u10D4\u10DA\u10D8\u10D0." }, 400);
        }
        bytes = base64ToBytes(body.dataBase64);
        if (bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) {
          return jsonRes(req, env, { error: "\u10E4\u10D0\u10D8\u10DA\u10D8\u10E1 \u10D6\u10DD\u10DB\u10D0 \u10E3\u10DC\u10D3\u10D0 \u10D8\u10E7\u10DD\u10E1 24MB-\u10DB\u10D3\u10D4." }, 400);
        }
      }
      if (!ALLOWED_VIDEO_EXT_RE.test(fileName)) {
        return jsonRes(req, env, { error: "\u10DB\u10EE\u10D0\u10E0\u10D3\u10D0\u10ED\u10D4\u10E0\u10D8\u10DA\u10D8\u10D0 .mp4, .webm, .mov, .m4v, .mkv, .gif \u10E4\u10D0\u10D8\u10DA\u10D4\u10D1\u10D8." }, 400);
      }
      const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, "_").replace(/_{2,}/g, "_").slice(-90);
      const r2Key = `${category}/${Date.now()}_${safeName}`;
      await env.MEMES_BUCKET.put(
        r2Key,
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        {
          httpMetadata: {
            contentType,
            cacheControl: "public, max-age=86400"
          }
        }
      );
      const baseUrl = resolveMemesBaseUrl(env);
      const playUrl = baseUrl ? `${baseUrl}/${r2Key}` : `/api/media/memes/file?key=${encodeURIComponent(r2Key)}`;
      return jsonRes(req, env, {
        ok: true,
        item: {
          key: r2Key,
          name: safeName,
          url: playUrl,
          category,
          source: "cloudflare-r2",
          size: bytes.length
        }
      });
    } catch {
      return jsonRes(req, env, { error: "R2-\u10D6\u10D4 \u10D0\u10E2\u10D5\u10D8\u10E0\u10D7\u10D5\u10D0 \u10D5\u10D4\u10E0 \u10DB\u10DD\u10EE\u10D4\u10E0\u10EE\u10D3\u10D0." }, 500);
    }
  }
  if (path === "/api/media/memes/file" && req.method === "DELETE") {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
    if (!env.MEMES_BUCKET) {
      return jsonRes(req, env, { error: "Cloudflare R2 MEMES_BUCKET \u10D0\u10E0 \u10D0\u10E0\u10D8\u10E1 \u10DB\u10D8\u10D1\u10DB\u10E3\u10DA\u10D8." }, 503);
    }
    const cleanKey = sanitizeMemeKey(url.searchParams.get("key") || "");
    if (!cleanKey) {
      return jsonRes(req, env, { error: "\u10D0\u10E0\u10D0\u10D5\u10D0\u10DA\u10D8\u10D3\u10E3\u10E0\u10D8 \u10D5\u10D8\u10D3\u10D4\u10DD\u10E1 \u10D2\u10D0\u10E1\u10D0\u10E6\u10D4\u10D1\u10D8." }, 400);
    }
    await env.MEMES_BUCKET.delete(cleanKey);
    return jsonRes(req, env, { ok: true });
  }
  if (path === "/api/media/yt-search" && req.method === "GET") {
    const q = (url.searchParams.get("q") || "").trim();
    if (!q) return jsonRes(req, env, { error: "\u10E1\u10D0\u10EB\u10D8\u10D4\u10D1\u10DD \u10E1\u10D8\u10E2\u10E7\u10D5\u10D0 \u10EA\u10D0\u10E0\u10D8\u10D4\u10DA\u10D8\u10D0." }, 400);
    try {
      const ytRes = await fetch(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=ka`,
        {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            "Accept-Language": "ka,en;q=0.9"
          }
        }
      );
      if (!ytRes.ok) return jsonRes(req, env, { error: "YouTube-\u10D7\u10D0\u10DC \u10D3\u10D0\u10D9\u10D0\u10D5\u10E8\u10D8\u10E0\u10D4\u10D1\u10D0 \u10D5\u10D4\u10E0 \u10DB\u10DD\u10EE\u10D4\u10E0\u10EE\u10D3\u10D0." }, 502);
      const html = await ytRes.text();
      const match2 = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
      if (!match2) return jsonRes(req, env, { items: [] });
      const data = JSON.parse(match2[1]);
      const sections = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
      const items = [];
      for (const sec of sections) {
        for (const entry of sec?.itemSectionRenderer?.contents || []) {
          const v = entry?.videoRenderer;
          if (!v?.videoId) continue;
          items.push({
            id: v.videoId,
            title: v.title?.runs?.map((r) => r.text || "").join("") || v.title?.simpleText || "YouTube \u10D5\u10D8\u10D3\u10D4\u10DD",
            channel: v.ownerText?.runs?.[0]?.text || "",
            duration: v.lengthText?.simpleText || "",
            thumb: v.thumbnail?.thumbnails?.[v.thumbnail.thumbnails.length - 1]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
          });
          if (items.length >= 10) break;
        }
        if (items.length >= 10) break;
      }
      return jsonRes(req, env, { items });
    } catch {
      return jsonRes(req, env, { error: "YouTube \u10EB\u10D4\u10D1\u10DC\u10D8\u10E1\u10D0\u10E1 \u10DB\u10DD\u10EE\u10D3\u10D0 \u10E8\u10D4\u10EA\u10D3\u10DD\u10DB\u10D0." }, 500);
    }
  }
  if (path === "/api/media/resolve-spotify" && req.method === "GET") {
    const rawUrl = (url.searchParams.get("url") || "").trim();
    if (!rawUrl) return jsonRes(req, env, { error: "Spotify \u10D1\u10DB\u10E3\u10DA\u10D8 \u10EA\u10D0\u10E0\u10D8\u10D4\u10DA\u10D8\u10D0." }, 400);
    try {
      let targetUrl = rawUrl;
      const uriMatch = rawUrl.match(/^spotify:(track|playlist|album|episode|show|artist):([A-Za-z0-9]+)$/i);
      if (uriMatch) targetUrl = `https://open.spotify.com/${uriMatch[1].toLowerCase()}/${uriMatch[2]}`;
      const parsed = new URL(targetUrl);
      const allowedHosts = /* @__PURE__ */ new Set(["open.spotify.com", "spotify.link", "spoti.fi"]);
      if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
        return jsonRes(req, env, { error: "\u10DB\u10EE\u10D0\u10E0\u10D3\u10D0\u10ED\u10D4\u10E0\u10D8\u10DA\u10D8\u10D0 \u10DB\u10EE\u10DD\u10DA\u10DD\u10D3 Spotify \u10D1\u10DB\u10E3\u10DA\u10D4\u10D1\u10D8." }, 400);
      }
      let resolvedUrl = parsed.toString();
      if (parsed.hostname.toLowerCase() !== "open.spotify.com") {
        const redirectRes = await fetch(resolvedUrl, { method: "GET", redirect: "follow" });
        if (redirectRes.url && redirectRes.url.includes("open.spotify.com")) {
          resolvedUrl = redirectRes.url;
        }
      }
      const cleanMatch = resolvedUrl.match(
        /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|playlist|album|episode|show|artist)\/([A-Za-z0-9]+)/i
      );
      if (!cleanMatch) {
        return jsonRes(req, env, { error: "Spotify \u10D9\u10DD\u10DC\u10E2\u10D4\u10DC\u10E2\u10D8 \u10D5\u10D4\u10E0 \u10D0\u10DB\u10DD\u10D8\u10EA\u10DC\u10DD \u10D1\u10DB\u10E3\u10DA\u10D8\u10D3\u10D0\u10DC." }, 400);
      }
      const kind = cleanMatch[1].toLowerCase();
      const id = cleanMatch[2];
      const canonicalUrl = `https://open.spotify.com/${kind}/${id}`;
      let embedUrl = `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator`;
      let title = "";
      try {
        const oembedRes = await fetch(
          `https://open.spotify.com/oembed?url=${encodeURIComponent(canonicalUrl)}`
        );
        if (oembedRes.ok) {
          const oembed = await oembedRes.json();
          if (oembed.iframe_url) embedUrl = oembed.iframe_url;
          if (oembed.title) title = oembed.title;
        }
      } catch {
      }
      return jsonRes(req, env, { embedUrl, title, canonicalUrl });
    } catch {
      return jsonRes(req, env, { error: "Spotify \u10D1\u10DB\u10E3\u10DA\u10D8\u10E1 \u10D2\u10D0\u10EE\u10E1\u10DC\u10D0 \u10D5\u10D4\u10E0 \u10DB\u10DD\u10EE\u10D4\u10E0\u10EE\u10D3\u10D0." }, 500);
    }
  }
  if ((path.startsWith("/api/library") || path.startsWith("/api/lecturers") || path.startsWith("/api/admin")) && req.method !== "GET") {
    const adminCheck = await requireAdmin(req, env);
    if (!adminCheck.ok) {
      return jsonRes(req, env, { error: adminCheck.error }, adminCheck.status);
    }
  }
  return jsonRes(req, env, { error: "API endpoint not found." }, 404);
}
__name(onRequest, "onRequest");

// ../.wrangler/tmp/pages-jEybCk/functionsRoutes-0.056979666371754556.mjs
var routes = [
  {
    routePath: "/api/:path*",
    mountPath: "/api",
    method: "",
    middlewares: [],
    modules: [onRequest]
  }
];

// ../../../../.npm/_npx/32026684e21afda6/node_modules/path-to-regexp/dist.es2015/index.js
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");

// ../../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/pages-template-worker.ts
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
export {
  pages_template_worker_default as default
};

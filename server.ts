import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import http from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';

function resolveServerPort(): number {
  const argIdx = process.argv.findIndex((a) => a === '--port' || a === '-p');
  if (argIdx !== -1 && process.argv[argIdx + 1]) {
    const cliPort = Number(process.argv[argIdx + 1]);
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  const portEq = process.argv.find((a) => a.startsWith('--port='));
  if (portEq) {
    const cliPort = Number(portEq.split('=')[1]);
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  if (!isProd && envPort && nginxPort && envPort === nginxPort) {
    return Number(process.env.DEFAULT_APP_PORT) || 3000;
  }
  return envPort || Number(process.env.DEFAULT_APP_PORT) || 3000;
}

const PORT = resolveServerPort();

const DATA_DIR = path.resolve(__dirname, '.data');
const PDF_DIR = path.join(DATA_DIR, 'pdfs');
const CHAT_FILES_DIR = path.join(DATA_DIR, 'chat-files');
const MEMES_DIR = path.join(DATA_DIR, 'memes');
const STUDY_MEDIA_DIR = path.join(DATA_DIR, 'study-media');
const DB_FILE = path.join(DATA_DIR, 'platform-db.json');

interface DirectoryStudentRecord {
  uid: string;
  studentCode: string;
  name: string;
  handle: string;
  track: 'bssa' | 'abiturient' | 'personal';
  avatarUrl?: string;
  todayAnswered: number;
  updatedAt: string;
  universityId?: string;
  universityName?: string;
  facultyId?: string;
  facultyName?: string;
  xpPoints?: number;
  accuracyPct?: number;
}

interface FriendRequestRecord {
  id: string;
  fromUid: string;
  toUid: string;
  createdAt: string;
}

interface ServerLibraryItemRecord {
  id: string;
  ownerUid: string;
  ownerName: string;
  visibility: 'personal' | 'public';
  kind: 'youtube' | 'book';
  title: string;
  category: string;
  authorOrChannel?: string;
  url?: string;
  youtubeId?: string;
  youtubePlaylistId?: string;
  playlistItems?: { title: string; youtubeId: string; duration?: string }[];
  pdfId?: string;
  notes?: string;
  createdAt: string;
}

interface ServerPdfMetaRecord {
  id: string;
  ownerUid: string;
  originalName: string;
  size: number;
  createdAt: string;
}

interface BssaUserRecord {
  id: string;
  uid: string;
  email: string;
  name: string;
  faculty?: string;
  studentCode: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface DirectMessageRecord {
  id: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
  reactions?: Record<string, string[]>;
}

interface LecturerRecord {
  id: string;
  name: string;
  title: string;
  department: string;
  subjectName: string;
  track: 'bssa' | 'abiturient' | 'both';
  email?: string;
  officeHours: string;
  roomOrLink?: string;
  bio?: string;
  ownerUid?: string;
  builtin?: boolean;
  createdAt: string;
}

interface PublicChatMessageRecord {
  id: string;
  user_id: string;
  name: string;
  avatar_url?: string | null;
  body: string | null;
  file_path?: string | null;
  file_name?: string | null;
  file_type?: string | null;
  file_url?: string | null;
  created_at: string;
  reactions?: Record<string, string[]>;
}

interface ChatFileMetaRecord {
  id: string;
  diskName: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

interface AnnouncementRecord {
  id: string;
  title: string;
  body: string;
  badge: 'info' | 'update' | 'important';
  authorName: string;
  createdAt: string;
}

interface CommentRecord {
  id: string;
  threadKey: string;
  authorUid: string;
  authorName: string;
  authorAvatar?: string;
  authorUniversity?: string;
  authorFaculty?: string;
  body: string;
  likesCount: number;
  likedBy: string[];
  parentId?: string | null;
  createdAt: string;
}

interface UserControlRecord {
  uid: string;
  status: 'active' | 'muted' | 'suspended';
  reason?: string;
  updatedAt: string;
}

type ServerChatRole = 'admin' | 'moderator' | 'lecturer' | 'vip' | 'student';

interface ServerChatRoomSettings {
  locked: boolean;
  slowModeSec: number;
  allowPollsAll: boolean;
  allowMediaAll: boolean;
  pinnedMessageId?: string | null;
  updatedAt?: string;
}

interface FeedbackRecord {
  id: string;
  uid: string;
  name: string;
  rating: number;
  category: string;
  comment: string;
  createdAt: string;
}

interface ServerDbShape {
  students: Record<string, DirectoryStudentRecord>;
  friendships: Record<string, string[]>;
  friendRequests: FriendRequestRecord[];
  libraryItems: ServerLibraryItemRecord[];
  pdfMeta: Record<string, ServerPdfMetaRecord>;
  bssaUsers: Record<string, BssaUserRecord>;
  directMessages: DirectMessageRecord[];
  publicMessages: PublicChatMessageRecord[];
  chatFileMeta: Record<string, ChatFileMetaRecord>;
  studyMediaMeta: Record<string, ChatFileMetaRecord>;
  lecturers: LecturerRecord[];
  announcements: AnnouncementRecord[];
  comments: CommentRecord[];
  userControls: Record<string, UserControlRecord>;
  chatRoles: Record<string, ServerChatRole>;
  chatSettings: ServerChatRoomSettings;
  pollVotes: Record<string, Record<string, string[]>>;
  siteConfig?: Record<string, unknown>;
  feedbacks?: FeedbackRecord[];
}

const BSSA_SESSION_KEY = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

function hashBssaPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyBssaPassword(password: string, salt: string, expectedHashHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

type SessionRole = 'admin' | 'student';

interface SessionAuthPayload {
  sub: string;
  role: SessionRole;
  isAdmin: boolean;
}

function signBssaToken(userId: string, role: SessionRole = 'student'): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, role, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', BSSA_SESSION_KEY).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyBssaToken(token: string): SessionAuthPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', BSSA_SESSION_KEY)
      .update(payload)
      .digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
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

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function setBssaSessionCookie(res: express.Response, token: string, maxAgeSec: number) {
  res.setHeader(
    'Set-Cookie',
    `bssa_session=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=None; Secure; Partitioned`
  );
}

function getAuthenticatedSession(
  req: express.Request,
  db: ServerDbShape
): { user: BssaUserRecord; role: SessionRole; isAdmin: boolean } | null {
  const cookies = parseCookies(req.headers.cookie);
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const token = bearer || cookies.bssa_session || '';
  if (!token) return null;
  const verified = verifyBssaToken(token);
  if (!verified) return null;

  const userId = verified.sub;
  if (userId.startsWith('bssa_portal:') || userId.startsWith('admin_portal:')) {
    const rawUid = userId.startsWith('admin_portal:')
      ? userId.slice('admin_portal:'.length)
      : userId.slice('bssa_portal:'.length);
    const studentUid = sanitizeId(rawUid) || 'bssa_portal';
    const stud = db.students[studentUid];
    const studentCode =
      stud?.studentCode ||
      ('ST-' + crypto.createHash('sha256').update(studentUid).digest('hex').slice(0, 6)).toUpperCase();
    return {
      user: {
        id: userId,
        uid: studentUid,
        email: '',
        name: verified.isAdmin ? stud?.name || 'ადმინისტრატორი' : stud?.name || 'ბსსა სტუდენტი',
        faculty: '',
        studentCode,
        salt: '',
        passwordHash: '',
        createdAt: stud?.updatedAt || new Date().toISOString(),
      },
      role: verified.role,
      isAdmin: verified.isAdmin,
    };
  }

  const found = db.bssaUsers[userId];
  if (!found) return null;
  return { user: found, role: verified.role, isAdmin: verified.isAdmin };
}

function sha256EqualStr(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}

function verifyPasscodeForRole(
  cleanPass: string,
  adminOnly = false
): { ok: true; role: SessionRole } | { ok: false; status: 401 | 403 | 503; error: string } {
  const candidate = cleanPass.trim().toLowerCase();
  const devCode = (process.env.DEVELOPER_ACCESS_CODE || process.env.ADMIN_ACCESS_CODE || '')
    .trim()
    .toLowerCase();
  const bssaCode = (process.env.BSSA_ACCESS_CODE || '').trim().toLowerCase();
  if (adminOnly && !devCode) {
    return {
      ok: false,
      status: 503,
      error: 'ADMIN_ACCESS_CODE ან DEVELOPER_ACCESS_CODE არ არის დაყენებული სერვერზე.',
    };
  }
  if (!devCode && !bssaCode) {
    return {
      ok: false,
      status: 503,
      error: 'BSSA_ACCESS_CODE ან ADMIN_ACCESS_CODE არ არის დაყენებული სერვერზე.',
    };
  }
  if (!candidate) {
    return { ok: false, status: 401, error: 'კოდური სიტყვა / დეველოპერის კოდი არასწორია.' };
  }
  if (devCode && sha256EqualStr(candidate, devCode)) {
    return { ok: true, role: 'admin' };
  }
  if (bssaCode && sha256EqualStr(candidate, bssaCode)) {
    if (adminOnly) {
      return { ok: false, status: 403, error: 'წვდომა აკრძალულია — საჭიროა დეველოპერის კოდი.' };
    }
    return { ok: true, role: 'student' };
  }
  return { ok: false, status: 401, error: 'კოდური სიტყვა / დეველოპერის კოდი არასწორია.' };
}

function hasMutationCsrfCheck(req: express.Request): boolean {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  if (req.headers.origin) return true;
  return false;
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  db?: ServerDbShape
): { user: BssaUserRecord; role: SessionRole; isAdmin: boolean } | null {
  if (req.method !== 'GET' && !hasMutationCsrfCheck(req)) {
    res.status(403).json({ error: 'არავალიდური მოთხოვნის წყარო.' });
    return null;
  }
  const session = getAuthenticatedSession(req, db || loadServerDb());
  if (!session) {
    res.status(401).json({ error: 'ავტორიზაცია აუცილებელია — გაიარე ადმინის სესია.' });
    return null;
  }
  if (!session.isAdmin) {
    res.status(403).json({ error: 'წვდომა აკრძალულია — საჭიროა ადმინის უფლებები.' });
    return null;
  }
  return session;
}

function publicBssaUser(u: BssaUserRecord, role: SessionRole = 'student') {
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    name: u.name,
    faculty: u.faculty || '',
    studentCode: u.studentCode,
    role,
    isAdmin: role === 'admin',
    createdAt: u.createdAt,
  };
}

function ensureDataDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(PDF_DIR)) fs.mkdirSync(PDF_DIR, { recursive: true });
  if (!fs.existsSync(CHAT_FILES_DIR)) fs.mkdirSync(CHAT_FILES_DIR, { recursive: true });
  if (!fs.existsSync(MEMES_DIR)) fs.mkdirSync(MEMES_DIR, { recursive: true });
  if (!fs.existsSync(STUDY_MEDIA_DIR)) fs.mkdirSync(STUDY_MEDIA_DIR, { recursive: true });
}

function loadServerDb(): ServerDbShape {
  ensureDataDirs();
  const empty: ServerDbShape = {
    students: {},
    friendships: {},
    friendRequests: [],
    libraryItems: [],
    pdfMeta: {},
    bssaUsers: {},
    directMessages: [],
    publicMessages: [],
    chatFileMeta: {},
    studyMediaMeta: {},
    lecturers: [],
    announcements: [],
    comments: [],
    userControls: {},
    chatRoles: {},
    chatSettings: {
      locked: false,
      slowModeSec: 0,
      allowPollsAll: true,
      allowMediaAll: true,
      pinnedMessageId: null,
    },
    pollVotes: {},
    siteConfig: undefined,
  };
  try {
    if (!fs.existsSync(DB_FILE)) return empty;
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDbShape>;
    const lecturers = Array.isArray(parsed.lecturers)
      ? parsed.lecturers.filter((l) => !l.builtin)
      : [];
    return {
      students: parsed.students && typeof parsed.students === 'object' ? parsed.students : {},
      friendships:
        parsed.friendships && typeof parsed.friendships === 'object' ? parsed.friendships : {},
      friendRequests: Array.isArray(parsed.friendRequests) ? parsed.friendRequests : [],
      libraryItems: Array.isArray(parsed.libraryItems) ? parsed.libraryItems : [],
      pdfMeta: parsed.pdfMeta && typeof parsed.pdfMeta === 'object' ? parsed.pdfMeta : {},
      bssaUsers:
        parsed.bssaUsers && typeof parsed.bssaUsers === 'object' ? parsed.bssaUsers : {},
      directMessages: Array.isArray(parsed.directMessages) ? parsed.directMessages : [],
      publicMessages: Array.isArray(parsed.publicMessages) ? parsed.publicMessages : [],
      chatFileMeta:
        parsed.chatFileMeta && typeof parsed.chatFileMeta === 'object' ? parsed.chatFileMeta : {},
      studyMediaMeta:
        parsed.studyMediaMeta && typeof parsed.studyMediaMeta === 'object'
          ? parsed.studyMediaMeta
          : {},
      lecturers,
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      userControls:
        parsed.userControls && typeof parsed.userControls === 'object' ? parsed.userControls : {},
      chatRoles:
        parsed.chatRoles && typeof parsed.chatRoles === 'object' ? parsed.chatRoles : {},
      chatSettings:
        parsed.chatSettings && typeof parsed.chatSettings === 'object'
          ? {
              locked: Boolean(parsed.chatSettings.locked),
              slowModeSec: Math.max(0, Math.min(300, Number(parsed.chatSettings.slowModeSec) || 0)),
              allowPollsAll: parsed.chatSettings.allowPollsAll !== false,
              allowMediaAll: parsed.chatSettings.allowMediaAll !== false,
              pinnedMessageId: parsed.chatSettings.pinnedMessageId || null,
              updatedAt: parsed.chatSettings.updatedAt,
            }
          : empty.chatSettings,
      pollVotes:
        parsed.pollVotes && typeof parsed.pollVotes === 'object' ? parsed.pollVotes : {},
      siteConfig:
        parsed.siteConfig && typeof parsed.siteConfig === 'object' ? parsed.siteConfig : undefined,
    };
  } catch {
    return empty;
  }
}

function saveServerDb(db: ServerDbShape) {
  ensureDataDirs();
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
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

function extractTextFromDocx(buf: Buffer): string {
  try {
    // Scan PKZIP local file headers (0x04034b50) for word/document.xml
    let offset = 0;
    while (offset + 30 < buf.length) {
      const sig = buf.readUInt32LE(offset);
      if (sig !== 0x04034b50) {
        const nextIdx = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), offset + 1);
        if (nextIdx === -1) break;
        offset = nextIdx;
        continue;
      }
      const flags = buf.readUInt16LE(offset + 6);
      const compression = buf.readUInt16LE(offset + 8);
      const compSize = buf.readUInt32LE(offset + 18);
      const nameLen = buf.readUInt16LE(offset + 26);
      const extraLen = buf.readUInt16LE(offset + 28);
      const nameStart = offset + 30;
      const dataStart = nameStart + nameLen + extraLen;
      const entryName = buf.subarray(nameStart, nameStart + nameLen).toString('utf8');

      let entryEnd = dataStart + compSize;
      if ((flags & 0x08) !== 0 && compSize === 0) {
        // Data descriptor present; locate next PK signature
        const nextPk = buf.indexOf(Buffer.from([0x50, 0x4b]), dataStart);
        entryEnd = nextPk !== -1 ? nextPk : buf.length;
      }

      if (entryName === 'word/document.xml') {
        let compressed = buf.subarray(dataStart, entryEnd);
        if (compressed.length >= 16 && compressed.subarray(compressed.length - 16, compressed.length - 12).readUInt32LE(0) === 0x08074b50) {
          compressed = compressed.subarray(0, compressed.length - 16);
        }
        const xmlBuf =
          compression === 0
            ? compressed
            : compression === 8
            ? zlib.inflateRawSync(compressed)
            : Buffer.alloc(0);
        const xml = xmlBuf.toString('utf8');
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

function getGeminiApiKeys(): string[] {
  const raw = [
    process.env.GEMINI_API_KEY || '',
    ...(process.env.GEMINI_API_KEYS || '').split(/[\s,;]+/),
  ]
    .map((k) => k.trim())
    .filter((k) => k && k !== 'MY_GEMINI_API_KEY' && k.length >= 12);
  return Array.from(new Set(raw));
}

const geminiClientsByKey = new Map<string, GoogleGenAI>();
function getGeminiClientForKey(apiKey: string): GoogleGenAI {
  let client = geminiClientsByKey.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    geminiClientsByKey.set(apiKey, client);
  }
  return client;
}

const geminiUsageStats = {
  totalRequests: 0,
  cacheHits: 0,
  fallbackCalls: 0,
};

const GEMINI_CACHE_MAX = 250;
const GEMINI_CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const geminiResponseCache = new Map<string, { value: unknown; expiresAt: number }>();

function getCachedGeminiValue<T>(key: string): T | null {
  const hit = geminiResponseCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    geminiResponseCache.delete(key);
    return null;
  }
  // Refresh LRU order
  geminiResponseCache.delete(key);
  geminiResponseCache.set(key, hit);
  geminiUsageStats.cacheHits += 1;
  return hit.value as T;
}

function setCachedGeminiValue(key: string, value: unknown) {
  if (geminiResponseCache.size >= GEMINI_CACHE_MAX) {
    const oldestKey = geminiResponseCache.keys().next().value;
    if (oldestKey) geminiResponseCache.delete(oldestKey);
  }
  geminiResponseCache.set(key, { value, expiresAt: Date.now() + GEMINI_CACHE_TTL_MS });
}

function isQuotaOrTransientError(err: any): boolean {
  const status = typeof err?.status === 'number' ? err.status : 0;
  const msg = String(err?.message || '').toLowerCase();
  return (
    status === 429 ||
    status === 503 ||
    status === 500 ||
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('overloaded') ||
    msg.includes('temporarily unavailable')
  );
}

let geminiKeyRotationCursor = 0;

async function generateWithQuotaCascade(params: {
  contents: any;
  config?: Record<string, any>;
  economyMode?: boolean;
}) {
  const keys = getGeminiApiKeys();
  if (keys.length === 0) {
    const e = new Error('GEMINI_API_KEY არ არის კონფიგურირებული სერვერზე (Settings > Secrets).') as Error & {
      status?: number;
    };
    e.status = 500;
    throw e;
  }

  geminiUsageStats.totalRequests += 1;
  const modelPlan: { model: string; thinkingLevel: ThinkingLevel }[] = params.economyMode
    ? [
        { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
      ]
    : [
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
        { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
      ];

  const startIdx = geminiKeyRotationCursor % keys.length;
  geminiKeyRotationCursor = (geminiKeyRotationCursor + 1) % keys.length;

  let lastError: any = null;

  for (let mIdx = 0; mIdx < modelPlan.length; mIdx++) {
    const plan = modelPlan[mIdx];
    if (mIdx > 0) geminiUsageStats.fallbackCalls += 1;

    for (let kOffset = 0; kOffset < keys.length; kOffset++) {
      const apiKey = keys[(startIdx + kOffset) % keys.length];
      const client = getGeminiClientForKey(apiKey);
      const maxRetries = keys.length > 1 ? 1 : 2;

      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          const mergedConfig: Record<string, any> = {
            ...(params.config || {}),
            thinkingConfig: { thinkingLevel: plan.thinkingLevel },
          };
          const response = await client.models.generateContent({
            model: plan.model,
            contents: params.contents,
            config: mergedConfig,
          });
          return { response, modelUsed: plan.model };
        } catch (err: any) {
          lastError = err;
          if (!isQuotaOrTransientError(err)) {
            throw err;
          }
          if (attempt + 1 < maxRetries) {
            await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
          }
        }
      }
    }
  }

  throw lastError || new Error('Gemini AI კვოტა დროებით დატვირთულია. სცადე 10 წამში.');
}

interface IncomingChatMessage {
  role: 'user' | 'model';
  text: string;
}

async function startServer() {
  ensureDataDirs();
  const app = express();
  app.set('trust proxy', 1);

  const configuredOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  function stripJsonFences(raw: string): string {
    const t = (raw || '').trim();
    const fenced = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    return fenced ? fenced[1].trim() : t;
  }

  function isAllowedPublicHttpsUrl(raw: string): boolean {
    try {
      const parsed = new URL(raw);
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

  const ALLOWED_VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|mkv|gif)$/i;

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

  interface ExpressMemeEntry {
    key: string;
    name: string;
    url: string;
    category: 'right' | 'wrong' | 'any';
    source: 'cloudflare-r2' | 'cloudflare-cdn';
    size?: number;
  }

  function isPlaceholderMemeEnv(raw: string): boolean {
    const t = raw.trim();
    if (!t) return true;
    if (/^(?:MY_|YOUR_|TEST$|DEMO$|NONE$|NULL$|UNDEFINED$|<|\[)/i.test(t)) return true;
    if (/(?:example\.com|example\.org|example\.net|yourdomain|your-domain|your-bucket|your-subdomain)/i.test(t)) {
      return true;
    }
    return false;
  }

  function resolveExpressMemesBaseUrl(): string {
    const raw = (process.env.MEMES_BASE_URL || process.env.CLOUDFLARE_MEMES_BASE_URL || '')
      .trim()
      .replace(/\/+$/, '');
    if (!raw || isPlaceholderMemeEnv(raw) || !isAllowedPublicHttpsUrl(raw)) return '';
    return raw;
  }

  function parseExpressManifestMemes(): ExpressMemeEntry[] {
    const text = (process.env.MEMES_MANIFEST || process.env.CLOUDFLARE_MEMES_MANIFEST || '').trim();
    if (!text || isPlaceholderMemeEnv(text)) return [];
    const entries: ExpressMemeEntry[] = [];
    if (text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text) as unknown;
        if (!Array.isArray(parsed)) return [];
        parsed.forEach((item, idx) => {
          if (typeof item === 'string' && isAllowedPublicHttpsUrl(item) && !isPlaceholderMemeEnv(item)) {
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
            if (obj.url && isAllowedPublicHttpsUrl(obj.url) && !isPlaceholderMemeEnv(obj.url)) {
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
      .filter((s) => isAllowedPublicHttpsUrl(s) && !isPlaceholderMemeEnv(s))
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

  function walkMemesDir(dir: string, prefix = ''): ExpressMemeEntry[] {
    ensureDataDirs();
    const out: ExpressMemeEntry[] = [];
    if (!fs.existsSync(dir)) return out;
    const baseUrl = resolveExpressMemesBaseUrl();
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        out.push(...walkMemesDir(full, rel));
      } else if (ent.isFile() && ALLOWED_VIDEO_EXT_RE.test(ent.name)) {
        const st = fs.statSync(full);
        const encoded = rel.split('/').map((s) => encodeURIComponent(s)).join('/');
        out.push({
          key: rel,
          name: ent.name,
          url: baseUrl ? `${baseUrl}/${encoded}` : `/api/media/memes/file?key=${encodeURIComponent(rel)}`,
          category: classifyMemeCategory(rel),
          source: 'cloudflare-r2',
          size: st.size,
        });
      }
    }
    return out;
  }

  function collectExpressMemes(): ExpressMemeEntry[] {
    const out = walkMemesDir(MEMES_DIR);
    const seen = new Set(out.map((e) => e.url));
    for (const m of parseExpressManifestMemes()) {
      if (!seen.has(m.url)) {
        seen.add(m.url);
        out.push(m);
      }
    }
    return out;
  }

  function isAuthorizedForMemeMutation(req: express.Request): boolean {
    const session = getAuthenticatedSession(req, loadServerDb());
    return Boolean(session?.isAdmin);
  }

  app.use('/api', (req, res, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    let originAllowed = false;
    if (origin) {
      if (configuredOrigins.length > 0) {
        originAllowed = configuredOrigins.includes(origin.replace(/\/+$/, ''));
      } else {
        try {
          const parsedOrigin = new URL(origin);
          const host = parsedOrigin.hostname.toLowerCase();
          originAllowed =
            parsedOrigin.protocol === 'https:' ||
            host === 'localhost' ||
            host === '127.0.0.1';
        } catch {
          originAllowed = false;
        }
      }
    }

    if (origin && originAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With, X-Memes-Upload-Secret, Range'
      );
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Range, Accept-Ranges, Content-Length'
      );
    }

    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Accel-Buffering', 'no');

    if (req.method === 'OPTIONS') {
      return res.status(origin && !originAllowed ? 403 : 204).end();
    }
    return next();
  });

  app.use('/api/media/memes/upload', express.raw({ type: 'multipart/form-data', limit: '25mb' }));
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    return res.json({
      ok: true,
      runtime: 'express',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/gemini/status', (_req, res) => {
    const keys = getGeminiApiKeys();
    return res.json({
      ok: true,
      configured: keys.length > 0,
      keyPoolCount: keys.length,
      defaultModel: 'gemini-3.1-flash-lite',
      fallbackModel: 'gemini-4-hydrogen',
      mode: 'server-managed',
    });
  });

  app.get('/api/admin/status', (req, res) => {
    const db = loadServerDb();
    if (!requireAdmin(req, res, db)) return;
    const memes = collectExpressMemes();
    const manifestEntries = parseExpressManifestMemes();
    return res.json({
      ok: true,
      runtime: 'express',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      bssaConfigured: Boolean((process.env.BSSA_ACCESS_CODE || '').trim()),
      adminConfigured: Boolean((process.env.ADMIN_ACCESS_CODE || '').trim() || (process.env.BSSA_ACCESS_CODE || '').trim()),
      r2Configured: false,
      memesBaseConfigured: Boolean(resolveExpressMemesBaseUrl()),
      manifestConfigured: manifestEntries.length > 0,
      uploadSecretConfigured: Boolean((process.env.MEMES_UPLOAD_SECRET || '').trim()),
      memesCount: memes.length,
      publicChatCount: db.publicMessages.length,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/gemini/chat', async (req, res) => {
    try {
      const { messages, context, economyMode } = req.body as {
        messages?: IncomingChatMessage[];
        economyMode?: boolean;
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

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: 'შეტყობინებების სია ცარიელია.' });
      }

      const trackLabel =
        context?.track === 'abiturient'
          ? 'აბიტურიენტი (ეროვნული გამოცდების მომზადება)'
          : context?.track === 'personal'
          ? 'პირადი სასწავლო სივრცე'
          : 'ბსსა სტუდენტი (ბათუმის სახელმწიფო საზღვაო აკადემია)';

      let systemInstruction = `შენ ხარ მეგობრული, ზუსტი და კომპეტენტური სასწავლო ასისტენტი (Gemini AI) ერთიან საგამოცდო პლატფორმაზე.
მომხმარებლის მიმართულება: ${trackLabel}.
მიმდინარე საგანი: ${context?.subjectName || 'ზოგადი'}${context?.semester ? ` (${context.semester})` : ''}.
უპასუხე ქართულ ენაზე (თუ კითხვა სხვა ენაზე არ არის დასმული). იყავი ლაკონური, სტრუქტურირებული და გასაგები.`;

      if (context?.currentQuestion?.question) {
        const q = context.currentQuestion;
        systemInstruction += `\n\nკითხვა (#${q.num ?? ''}): "${q.question}"`;
        if (Array.isArray(q.options) && q.options.length > 0) {
          systemInstruction += `\nვარიანტები: ${q.options.join(' | ')}`;
        }
        if (q.correctAnswer) {
          systemInstruction += `\nსწორი პასუხი: ${q.correctAnswer}`;
        }
        if (q.answer) {
          systemInstruction += `\nბილეთის პასუხი: ${q.answer}`;
        }
      }

      // Trim conversation window to last 8 turns to keep token usage lean
      const contents = messages
        .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
        .slice(-8)
        .map((m) => ({
          role: m.role === 'model' ? 'model' : 'user',
          parts: [{ text: m.text.slice(0, 3000) }],
        }));

      const cacheKey = crypto
        .createHash('sha256')
        .update(JSON.stringify({ systemInstruction, contents, economyMode: Boolean(economyMode) }))
        .digest('hex');

      const cached = getCachedGeminiValue<{ text: string; modelUsed: string }>(cacheKey);
      if (cached) {
        return res.json({ text: cached.text, modelUsed: cached.modelUsed, cached: true });
      }

      const { response, modelUsed } = await generateWithQuotaCascade({
        contents,
        economyMode: Boolean(economyMode),
        config: {
          systemInstruction,
        },
      });

      const text = response.text ?? '';
      if (text) {
        setCachedGeminiValue(cacheKey, { text, modelUsed });
      }
      return res.json({ text, modelUsed, cached: false });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      const msg = err?.message || 'Gemini AI სერვისთან დაკავშირება ვერ მოხერხდა.';
      return res.status(status).json({ error: msg });
    }
  });

  // Inline Wrong-Answer AI Explanation
  app.post('/api/gemini/explain', async (req, res) => {
    try {
      const {
        question,
        options,
        selectedOption,
        correctAnswer,
        answer,
        subjectName,
        track,
        economyMode,
      } = req.body as {
        question?: string;
        options?: string[];
        selectedOption?: string | null;
        correctAnswer?: string;
        answer?: string;
        subjectName?: string;
        track?: string;
        economyMode?: boolean;
      };

      if (!question || typeof question !== 'string') {
        return res.status(400).json({ error: 'კითხვის ტექსტი აუცილებელია.' });
      }

      const explainCacheKey =
        'exp:' +
        crypto
          .createHash('sha256')
          .update(
            JSON.stringify({
              q: question.trim(),
              s: selectedOption || '',
              c: correctAnswer || '',
              a: answer || '',
              subj: subjectName || '',
            })
          )
          .digest('hex');

      const cached = getCachedGeminiValue<{
        whyWrong: string;
        correctRule: string;
        memoryTip: string;
      }>(explainCacheKey);
      if (cached) {
        return res.json({ ...cached, cached: true });
      }

      const trackLabel =
        track === 'abiturient'
          ? 'აბიტურიენტი (ეროვნული გამოცდა)'
          : track === 'personal'
          ? 'პირადი სივრცე'
          : 'ბსსა სტუდენტი (საზღვაო აკადემია)';

      const promptLines = [
        `მიმართულება: ${trackLabel}`,
        `საგანი: ${subjectName || 'ზოგადი'}`,
        `კითხვა: ${question}`,
      ];
      if (Array.isArray(options) && options.length > 0) {
        promptLines.push(`ვარიანტები: ${options.join(' | ')}`);
      }
      if (selectedOption) {
        promptLines.push(`სტუდენტის არჩეული პასუხი: ${selectedOption}`);
      }
      if (correctAnswer) {
        promptLines.push(`სწორი პასუხი: ${correctAnswer}`);
      }
      if (answer) {
        promptLines.push(`ბილეთის პასუხი: ${answer}`);
      }
      promptLines.push(
        'მოამზადე მოკლე, ზუსტი და მეგობრული ქართულენოვანი განმარტება 3 ველად: whyWrong, correctRule, memoryTip.'
      );

      const { response } = await generateWithQuotaCascade({
        contents: promptLines.join('\n'),
        economyMode: Boolean(economyMode),
        config: {
          systemInstruction:
            'შენ ხარ ზუსტი აკადემიური ტუტორი. უპასუხე მხოლოდ მოთხოვნილი JSON სტრუქტურით, ქართულ ენაზე, ლაკონურად და გასაგებად.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              whyWrong: {
                type: Type.STRING,
                description: 'Why the selected answer is incorrect or tricky (1-2 concise sentences).',
              },
              correctRule: {
                type: Type.STRING,
                description: 'Core reasoning, formula, or rule behind the right answer (2-3 sentences).',
              },
              memoryTip: {
                type: Type.STRING,
                description: 'One short practical tip to remember this next time.',
              },
            },
            required: ['whyWrong', 'correctRule', 'memoryTip'],
          },
        },
      });

      const parsed = JSON.parse(stripJsonFences(response.text ?? '{}') || '{}') as {
        whyWrong?: string;
        correctRule?: string;
        memoryTip?: string;
      };

      const resultPayload = {
        whyWrong: parsed.whyWrong || 'არჩეული ვარიანტი არ შეესაბამება საკვანძო წესს.',
        correctRule: parsed.correctRule || 'გადაამოწმე სწორი პასუხის განმარტება კონსპექტში.',
        memoryTip: parsed.memoryTip || 'დაიმახსოვრე მთავარი ტერმინი კითხვის პირობიდან.',
      };
      setCachedGeminiValue(explainCacheKey, resultPayload);
      return res.json(resultPayload);
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      const msg = err?.message || 'AI განმარტების მიღება ვერ მოხერხდა.';
      return res.status(status).json({ error: msg });
    }
  });

  // AI Quiz Generator from PDF or Notes Text (Public for all users)
  app.post('/api/gemini/generate-quiz', async (req, res) => {
    try {
      const {
        sourceText,
        pdfBase64,
        pdfUrl,
        pdfId,
        fileBase64,
        fileMimeType,
        fileName,
        subjectName,
        format,
        count,
        track,
        economyMode,
      } = req.body as {
        sourceText?: string;
        pdfBase64?: string;
        pdfUrl?: string;
        pdfId?: string;
        fileBase64?: string;
        fileMimeType?: string;
        fileName?: string;
        subjectName?: string;
        format?: 'mc' | 'ticket';
        count?: number;
        track?: string;
        economyMode?: boolean;
      };

      const safeCount = Math.min(60, Math.max(1, Number(count) || 5));
      const quizFormat = format === 'ticket' ? 'ticket' : 'mc';

      let resolvedPdfBase64 = typeof pdfBase64 === 'string' ? pdfBase64.trim() : '';
      if (resolvedPdfBase64.includes('base64,')) {
        resolvedPdfBase64 = resolvedPdfBase64.split('base64,')[1] || '';
      }

      if (!resolvedPdfBase64 && pdfId) {
        const cleanPdfId = sanitizeId(pdfId);
        const diskPath = path.join(PDF_DIR, `${cleanPdfId}.pdf`);
        if (fs.existsSync(diskPath)) {
          resolvedPdfBase64 = fs.readFileSync(diskPath).toString('base64');
        }
      }

      if (!resolvedPdfBase64 && pdfUrl && isAllowedPublicHttpsUrl(pdfUrl)) {
        try {
          const pdfFetch = await fetch(pdfUrl);
          if (pdfFetch.ok) {
            const ab = await pdfFetch.arrayBuffer();
            if (ab.byteLength > 0 && ab.byteLength <= 14 * 1024 * 1024) {
              resolvedPdfBase64 = Buffer.from(ab).toString('base64');
            }
          }
        } catch {
          // ignore fetch errors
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
          if (rawB64.length > 20 * 1024 * 1024) {
            return res.status(400).json({ error: 'სურათი ძალიან დიდია (მაქს 14MB).' });
          }
          inlineImagePart = { mimeType: mime, data: rawB64 };
        } else if (
          mime.includes('wordprocessingml') ||
          lowerName.endsWith('.docx')
        ) {
          const docxText = extractTextFromDocx(Buffer.from(rawB64, 'base64'));
          if (docxText.length < 20) {
            return res.status(400).json({
              error: 'DOCX ფაილიდან ტექსტის ამოღება ვერ მოხერხდა. სცადე PDF ან TXT ფორმატი.',
            });
          }
          cleanText = cleanText ? `${cleanText}\n\n${docxText}` : docxText;
        } else {
          // Treat as UTF-8 text (.txt, .md, .csv, .json, .html, etc.)
          const decodedText = Buffer.from(rawB64, 'base64').toString('utf8').trim();
          cleanText = cleanText ? `${cleanText}\n\n${decodedText}` : decodedText;
        }
      }

      if (!resolvedPdfBase64 && !inlineImagePart && cleanText.length < 20) {
        return res.status(400).json({
          error: 'ჩააგდე ფაილი (PDF, DOCX, TXT, სურათი) ან ჩასვი მინიმუმ 20 სიმბოლო ტექსტი.',
        });
      }

      if (resolvedPdfBase64 && resolvedPdfBase64.length > 20 * 1024 * 1024) {
        return res.status(400).json({ error: 'PDF ფაილი ძალიან დიდია AI დამუშავებისთვის (მაქს 14MB).' });
      }

      const trackLabel =
        track === 'abiturient' ? 'აბიტურიენტების ეროვნული გამოცდა' : 'ბსსა საგამოცდო კურსი';

      const promptText =
        quizFormat === 'mc'
          ? `საგანი: ${subjectName || 'ზოგადი'} (${trackLabel}).${fileName ? `\nწყარო ფაილი: ${fileName}` : ''}
მოწოდებული მასალის მიხედვით შექმენი ზუსტად ${safeCount} სავარაუდო საგამოცდო ტესტური კითხვა ქართულ ენაზე (თუ მასალა ინგლისურადაა, საჭირო ტერმინები შეინარჩუნე).
ფოკუსირდი ყველაზე მნიშვნელოვან ცნებებზე, ფორმულებზე, კანონზომიერებებსა და ფაქტებზე, რომლებიც გამოცდაზე შეიძლება შეხვდეს სტუდენტს.
თითოეულ კითხვას უნდა ჰქონდეს ზუსტად 4 პასუხის ვარიანტი (options) და ერთ-ერთი მათგანი სიტყვასიტყვით უნდა ემთხვეოდეს correct_answer ველს.`
          : `საგანი: ${subjectName || 'ზოგადი'} (${trackLabel}).${fileName ? `\nწყარო ფაილი: ${fileName}` : ''}
მოწოდებული მასალის მიხედვით შექმენი ზუსტად ${safeCount} სავარაუდო საგამოცდო ბილეთის კითხვა და თითოეულის სრული, ზუსტი, ჩამოყალიბებული პასუხი (answer) ქართულ ენაზე.`;

      const parts: any[] = [];
      if (resolvedPdfBase64) {
        parts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: resolvedPdfBase64,
          },
        });
      }
      if (inlineImagePart) {
        parts.push({
          inlineData: inlineImagePart,
        });
      }
      if (cleanText) {
        parts.push({ text: `სასწავლო მასალა / კონსპექტი:\n${cleanText.slice(0, 45000)}` });
      }
      parts.push({ text: promptText });

      const { response } = await generateWithQuotaCascade({
        contents: { parts },
        economyMode: Boolean(economyMode),
        config: {
          systemInstruction:
            'შენ ხარ გამოცდილი პროფესორი და ტესტების ავტორი. შექმენი მხოლოდ ფაქტობრივად ზუსტი, მასალაზე დაფუძნებული საგამოცდო კითხვები JSON ფორმატში.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING, description: 'Exam question text.' },
                topic: { type: Type.STRING, description: 'Short topic or chapter label.' },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Exactly 4 answer choices when format is multiple choice.',
                },
                correct_answer: {
                  type: Type.STRING,
                  description: 'Must match one of the options exactly for multiple choice.',
                },
                answer: {
                  type: Type.STRING,
                  description: 'Detailed correct answer for ticket format.',
                },
              },
              required:
                quizFormat === 'mc'
                  ? ['question', 'options', 'correct_answer']
                  : ['question', 'answer'],
            },
          },
        },
      });

      const rawList = JSON.parse(stripJsonFences(response.text ?? '[]') || '[]');
      if (!Array.isArray(rawList)) {
        return res.status(502).json({ error: 'AI-მ არასტანდარტული ფორმატი დააბრუნა.' });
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
          if (opts.length > 0 && !opts.includes(correct)) {
            correct = opts[0];
          }
          return {
            question: String(q.question).trim(),
            topic: typeof q.topic === 'string' ? q.topic.trim() : undefined,
            options: opts,
            correct_answer: correct,
          };
        })
        .filter((q: any) =>
          quizFormat === 'ticket' ? Boolean(q.answer) : q.options && q.options.length >= 2
        );

      return res.json({ questions: normalized });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      const msg = err?.message || 'კითხვების გენერაცია ვერ მოხერხდა.';
      return res.status(status).json({ error: msg });
    }
  });

  // AI Exam Topic Predictor from Uploaded Study Materials
  app.post('/api/ai/exam-predict', async (req, res) => {
    try {
      const { subjectName, track, materialsText, topicStats, lang } = req.body as {
        subjectName?: string;
        track?: string;
        materialsText?: string;
        topicStats?: string;
        lang?: 'ka' | 'en';
      };

      const cleanMaterials = (materialsText || '').trim();
      const cleanStats = (topicStats || '').trim();
      if (cleanMaterials.length < 15 && cleanStats.length < 10) {
        return res.status(400).json({
          error:
            lang === 'en'
              ? 'Please upload study materials or paste syllabus text for AI analysis.'
              : 'ანალიზისთვის საჭიროა ატვირთული მასალა, კონსპექტი ან თემების ტექსტი.',
        });
      }

      const trackLabel =
        track === 'abiturient'
          ? 'National Unified Exams (Abiturient)'
          : track === 'personal'
          ? 'Personal Study Course'
          : 'BSSA Maritime Academy Exam';

      const outLang = lang === 'en' ? 'English' : 'Georgian (ქართული ენა)';

      const cacheKey =
        'predict:' +
        crypto
          .createHash('sha256')
          .update(
            JSON.stringify({
              s: subjectName || '',
              t: track || '',
              m: cleanMaterials.slice(0, 12000),
              st: cleanStats.slice(0, 3000),
              l: outLang,
            })
          )
          .digest('hex');

      const cached = getCachedGeminiValue<any>(cacheKey);
      if (cached) {
        return res.json({ ...cached, cached: true });
      }

      const prompt = `Subject: ${subjectName || 'General'} (${trackLabel}).
Uploaded Notes, PDFs & Syllabus Context:
${cleanMaterials.slice(0, 24000)}

Student Question Topics & Accuracy Telemetry:
${cleanStats.slice(0, 4000)}

Analyze the provided study materials and exam structure carefully. Predict which specific topics, formulas, concepts, and question types are MOST LIKELY to appear on the real exam, and advise what the student should prioritize. Respond strictly in ${outLang}.`;

      const { response } = await generateWithQuotaCascade({
        contents: prompt,
        config: {
          systemInstruction: `You are an expert university & national exam analyst. Output strict JSON matching the schema in ${outLang}. Make probabilityPct realistic (35-98).`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Concise 2-3 sentence overall forecast of what the exam will emphasize.',
              },
              predictedTopics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING, description: 'Topic or chapter name.' },
                    probabilityPct: {
                      type: Type.INTEGER,
                      description: 'Estimated likelihood 35 to 98.',
                    },
                    whyLikely: {
                      type: Type.STRING,
                      description: 'Brief reason why this material/topic is high-yield for the exam.',
                    },
                    keyConcepts: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: '2-4 specific formulas, terms, or subtopics likely tested.',
                    },
                  },
                  required: ['topic', 'probabilityPct', 'whyLikely', 'keyConcepts'],
                },
              },
              recommendedFocus: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3-5 actionable high-priority revision steps.',
              },
            },
            required: ['summary', 'predictedTopics', 'recommendedFocus'],
          },
        },
      });

      const parsed = JSON.parse(stripJsonFences(response.text ?? '{}') || '{}');
      const payload = {
        summary: String(parsed.summary || '').trim(),
        predictedTopics: Array.isArray(parsed.predictedTopics) ? parsed.predictedTopics.slice(0, 8) : [],
        recommendedFocus: Array.isArray(parsed.recommendedFocus)
          ? parsed.recommendedFocus.slice(0, 6)
          : [],
      };
      setCachedGeminiValue(cacheKey, payload);
      return res.json(payload);
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      const msg = err?.message || 'AI პროგნოზის გენერაცია ვერ მოხერხდა.';
      return res.status(status).json({ error: msg });
    }
  });

  // AI Knowledge Tree & Mind Map Generator
  app.post('/api/ai/knowledge-map', async (req, res) => {
    try {
      const { subjectName, topics, questionsSample, materialsText, lang } = req.body as {
        subjectName?: string;
        topics?: string[];
        questionsSample?: string[];
        materialsText?: string;
        lang?: 'ka' | 'en';
      };

      const cleanSubject = (subjectName || 'ზოგადი საგანი').trim();
      const topicList = Array.isArray(topics)
        ? topics.map((t) => String(t).trim()).filter(Boolean).slice(0, 28)
        : [];
      const qSamples = Array.isArray(questionsSample)
        ? questionsSample.map((q) => String(q).trim()).filter(Boolean).slice(0, 25)
        : [];
      const cleanMaterials = (materialsText || '').trim().slice(0, 12000);
      const outLang = lang === 'en' ? 'English' : 'Georgian (ქართული ენა)';

      const cacheKey =
        'kmap:' +
        crypto
          .createHash('sha256')
          .update(
            JSON.stringify({
              s: cleanSubject,
              t: topicList,
              q: qSamples.slice(0, 12),
              m: cleanMaterials.slice(0, 6000),
              l: outLang,
            })
          )
          .digest('hex');

      const cached = getCachedGeminiValue<any>(cacheKey);
      if (cached) {
        return res.json({ ...cached, cached: true });
      }

      const prompt = `Subject: ${cleanSubject}
Existing Question Topics: ${topicList.length > 0 ? topicList.join(', ') : 'None provided yet'}
Sample Questions:
${qSamples.length > 0 ? qSamples.map((q, i) => `${i + 1}. ${q.slice(0, 220)}`).join('\n') : 'None'}
Study Materials / Notes:
${cleanMaterials || 'None'}

Build a clear, pedagogical Knowledge Map (Mind Map) with 7 to 12 conceptual nodes arranged nicely in a canvas coordinate space of X: 95..785, Y: 70..395 (avoid overlapping nodes; place foundational concepts on the left or top-center and advanced dependent topics branching out). Create meaningful directed edges showing prerequisites and conceptual links ("from" -> "to") with concise 1-3 word Georgian/English edge labels where helpful. Reuse exact existing topic names where possible so the student can launch tests directly on those topics. Respond strictly in ${outLang}.`;

      const { response } = await generateWithQuotaCascade({
        contents: prompt,
        config: {
          systemInstruction: `You are an expert curriculum architect. Output strict JSON matching the schema in ${outLang}. Generate clean non-overlapping coordinates within X [95..785] and Y [70..395]. Every edge 'from' and 'to' MUST match one of the returned node 'id' values.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: '1-2 sentence overview of how concepts build on each other.',
              },
              nodes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING, description: 'Short unique ASCII id like n1, n2.' },
                    label: { type: Type.STRING, description: 'Concise topic or concept title (1-5 words).' },
                    x: { type: Type.INTEGER, description: 'X coordinate 95..785.' },
                    y: { type: Type.INTEGER, description: 'Y coordinate 70..395.' },
                    status: {
                      type: Type.STRING,
                      description: "One of: 'planned', 'progress', 'mastered', 'hard'.",
                    },
                    notes: {
                      type: Type.STRING,
                      description: 'Short study tip or key formula note (max 15 words).',
                    },
                  },
                  required: ['id', 'label', 'x', 'y', 'status'],
                },
              },
              edges: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    from: { type: Type.STRING, description: 'Source node id.' },
                    to: { type: Type.STRING, description: 'Target node id.' },
                    label: { type: Type.STRING, description: 'Optional 1-2 word link label.' },
                  },
                  required: ['from', 'to'],
                },
              },
            },
            required: ['summary', 'nodes', 'edges'],
          },
        },
      });

      const parsed = JSON.parse(stripJsonFences(response.text ?? '{}') || '{}');
      const rawNodes = Array.isArray(parsed.nodes) ? parsed.nodes.slice(0, 14) : [];
      const validIds = new Set<string>();
      const nodes = rawNodes.map((n: any, idx: number) => {
        const id = String(n?.id || `ai_n_${idx + 1}`).trim() || `ai_n_${idx + 1}`;
        validIds.add(id);
        const rawStatus = String(n?.status || 'planned');
        const status =
          rawStatus === 'mastered' || rawStatus === 'progress' || rawStatus === 'hard'
            ? rawStatus
            : 'planned';
        const rx = Number.isFinite(Number(n?.x)) ? Number(n.x) : 140 + (idx % 4) * 185;
        const ry = Number.isFinite(Number(n?.y)) ? Number(n.y) : 95 + Math.floor(idx / 4) * 125;
        return {
          id,
          label: String(n?.label || `თემა ${idx + 1}`).trim().slice(0, 64),
          x: Math.max(90, Math.min(790, Math.round(rx))),
          y: Math.max(65, Math.min(400, Math.round(ry))),
          status,
          notes: n?.notes ? String(n.notes).trim().slice(0, 140) : undefined,
        };
      });

      const rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
      const edges = rawEdges
        .filter(
          (e: any) =>
            e &&
            typeof e.from === 'string' &&
            typeof e.to === 'string' &&
            e.from !== e.to &&
            validIds.has(e.from) &&
            validIds.has(e.to)
        )
        .slice(0, 24)
        .map((e: any, idx: number) => ({
          id: `ai_e_${idx + 1}_${Date.now()}`,
          from: String(e.from),
          to: String(e.to),
          label: e?.label ? String(e.label).trim().slice(0, 28) : undefined,
        }));

      const payload = {
        summary: String(parsed.summary || '').trim(),
        nodes,
        edges,
      };
      setCachedGeminiValue(cacheKey, payload);
      return res.json(payload);
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      const msg = err?.message || 'AI ცოდნის ხის გენერაცია ვერ მოხერხდა.';
      return res.status(status).json({ error: msg });
    }
  });

  // Audio Transcription using gemini-3.5-transcribe
  app.post('/api/ai/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body as { audioBase64?: string; mimeType?: string };
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return res.status(400).json({ error: 'აუდიო მონაცემები არ არის მოწოდებული' });
      }
      const cleanBase64 = audioBase64.includes('base64,') ? audioBase64.split('base64,')[1] : audioBase64;
      const keys = getGeminiApiKeys();
      if (keys.length === 0) {
        return res.status(500).json({ error: 'GEMINI_API_KEY არ არის კონფიგურირებული' });
      }
      const client = getGeminiClientForKey(keys[0]);
      const audioPart = {
        inlineData: {
          mimeType: mimeType || 'audio/webm',
          data: cleanBase64,
        },
      };
      const response = await client.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            audioPart,
            { text: 'Transcribe this spoken audio accurately. Output only the plain transcribed words in the spoken language.' },
          ],
        },
      });
      return res.json({ text: (response.text || '').trim() });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'აუდიოს ტრანსკრიფცია ვერ მოხერხდა' });
    }
  });

  // Google Search Grounding using gemini-4-hydrogen (with googleSearch tool)
  app.post('/api/ai/search-grounding', async (req, res) => {
    try {
      const { prompt } = req.body as { prompt?: string };
      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ error: 'კითხვა ცარიელია' });
      }
      const keys = getGeminiApiKeys();
      if (keys.length === 0) {
        return res.status(500).json({ error: 'GEMINI_API_KEY არ არის კონფიგურირებული' });
      }
      const client = getGeminiClientForKey(keys[0]);
      const response = await client.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'შენ ხარ აკადემიური ასისტენტი. მოიძიე უახლესი და ზუსტი ინფორმაცია Google Search Grounding-ით და მოკლედ, ზუსტად უპასუხე.',
          tools: [{ googleSearch: {} }],
        },
      });
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      return res.json({
        text: response.text || '',
        groundingChunks: chunks,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Google Search Grounding შეცდომა' });
    }
  });

  // User Platform & Chat Feedback API
  app.post('/api/feedback', (req, res) => {
    try {
      const { uid, name, rating, category, comment, timestamp } = req.body || {};
      if (!comment || typeof comment !== 'string') {
        return res.status(400).json({ error: 'კომენტარი ცარიელია' });
      }
      const db = loadServerDb();
      if (!Array.isArray(db.feedbacks)) db.feedbacks = [];
      db.feedbacks.push({
        id: 'fb_' + Date.now(),
        uid: uid ? sanitizeId(String(uid)) : 'anon',
        name: String(name || 'სტუდენტი').slice(0, 100),
        rating: Math.min(5, Math.max(1, Number(rating) || 5)),
        category: String(category || 'feature').slice(0, 50),
        comment: String(comment).slice(0, 2000),
        createdAt: timestamp || new Date().toISOString(),
      });
      saveServerDb(db);
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'შეცდომა გამოხმაურებისას' });
    }
  });

  app.get('/api/feedback', (_req, res) => {
    const db = loadServerDb();
    return res.json({ feedbacks: db.feedbacks || [] });
  });

  // =========================================================================
  // Social & Friends Directory Sync APIs
  // =========================================================================
  app.post('/api/social/profile', (req, res) => {
    try {
      const {
        uid,
        replaceUid,
        studentCode,
        name,
        handle,
        track,
        avatarUrl,
        todayAnswered,
        universityId,
        universityName,
        facultyId,
        facultyName,
        xpPoints,
        accuracyPct,
      } = req.body as Partial<DirectoryStudentRecord> & { replaceUid?: string };
      if (!uid || typeof uid !== 'string' || !name || typeof name !== 'string') {
        return res.status(400).json({ error: 'არასწორი სტუდენტის პროფილი.' });
      }
      const cleanUid = sanitizeId(uid);
      if (!cleanUid) return res.status(400).json({ error: 'არასწორი UID.' });

      const db = loadServerDb();
      const cleanReplace = replaceUid && typeof replaceUid === 'string' ? sanitizeId(replaceUid) : '';
      const replaced = cleanReplace && cleanReplace !== cleanUid ? db.students[cleanReplace] : undefined;
      if (replaced) {
        delete db.students[cleanReplace];
        if (db.userControls[cleanReplace] && !db.userControls[cleanUid]) {
          db.userControls[cleanUid] = { ...db.userControls[cleanReplace], uid: cleanUid };
        }
        delete db.userControls[cleanReplace];
      }

      const existing = db.students[cleanUid] || replaced;
      const record: DirectoryStudentRecord = {
        uid: cleanUid,
        studentCode: (
          studentCode ||
          existing?.studentCode ||
          'ST-' + crypto.createHash('sha256').update(cleanUid).digest('hex').slice(0, 6)
        ).toUpperCase(),
        name: name.trim().slice(0, 80),
        handle: (handle || '@' + name.trim().toLowerCase().replace(/\s+/g, '_')).slice(0, 60),
        track: track === 'abiturient' ? 'abiturient' : track === 'personal' ? 'personal' : 'bssa',
        avatarUrl:
          typeof avatarUrl === 'string' && avatarUrl.length < 400000
            ? avatarUrl
            : existing?.avatarUrl,
        todayAnswered: Math.max(0, Number(todayAnswered) || existing?.todayAnswered || 0),
        universityId: universityId ? String(universityId).trim().slice(0, 60) : existing?.universityId,
        universityName: universityName
          ? String(universityName).trim().slice(0, 140)
          : existing?.universityName,
        facultyId: facultyId ? String(facultyId).trim().slice(0, 80) : existing?.facultyId,
        facultyName: facultyName ? String(facultyName).trim().slice(0, 160) : existing?.facultyName,
        xpPoints:
          typeof xpPoints === 'number'
            ? Math.max(0, xpPoints, existing?.xpPoints || 0)
            : existing?.xpPoints || 0,
        accuracyPct:
          typeof accuracyPct === 'number'
            ? Math.max(0, Math.min(100, accuracyPct))
            : existing?.accuracyPct || 0,
        updatedAt: new Date().toISOString(),
      };
      db.students[cleanUid] = record;
      saveServerDb(db);
      const ctrl = db.userControls[cleanUid];
      return res.json({ student: { ...record, accountStatus: ctrl?.status || 'active' } });
    } catch {
      return res.status(500).json({ error: 'პროფილის სერვერზე შენახვა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/social/heartbeat', (req, res) => {
    try {
      const uidRaw = (req.body as { uid?: string })?.uid;
      const cleanUid = sanitizeId(String(uidRaw || ''));
      if (!cleanUid) return res.status(400).json({ error: 'არასწორი UID.' });
      const db = loadServerDb();
      const nowIso = new Date().toISOString();
      if (db.students[cleanUid]) {
        db.students[cleanUid].updatedAt = nowIso;
        saveServerDb(db);
      }
      return res.json({ ok: true, updatedAt: nowIso });
    } catch {
      return res.status(500).json({ error: 'ონლაინ სტატუსის განახლება ვერ მოხერხდა.' });
    }
  });

  app.get('/api/social/control-status', (req, res) => {
    try {
      const uid = sanitizeId(String(req.query.uid || ''));
      if (!uid) return res.json({ status: 'active' });
      const db = loadServerDb();
      const ctrl = db.userControls[uid];
      return res.json({
        status: ctrl?.status || 'active',
        reason: ctrl?.reason || '',
        updatedAt: ctrl?.updatedAt || null,
      });
    } catch {
      return res.json({ status: 'active' });
    }
  });

  app.get('/api/social/search', (req, res) => {
    try {
      const uid = sanitizeId(String(req.query.uid || ''));
      const q = String(req.query.q || '').trim().toLowerCase();
      const db = loadServerDb();
      const myFriends = new Set(db.friendships[uid] || []);
      const outgoing = new Set(
        db.friendRequests.filter((r) => r.fromUid === uid).map((r) => r.toUid)
      );
      const incoming = new Set(
        db.friendRequests.filter((r) => r.toUid === uid).map((r) => r.fromUid)
      );
      const myFacultyId = db.students[uid]?.facultyId || '';
      const myUniId = db.students[uid]?.universityId || '';

      const results = Object.values(db.students)
        .filter((s) => s.uid !== uid)
        .filter((s) => (db.userControls[s.uid]?.status || 'active') !== 'suspended')
        .filter((s) => {
          if (!q) return true;
          return (
            s.name.toLowerCase().includes(q) ||
            s.handle.toLowerCase().includes(q) ||
            s.studentCode.toLowerCase().includes(q) ||
            (s.universityName || '').toLowerCase().includes(q) ||
            (s.facultyName || '').toLowerCase().includes(q)
          );
        })
        .sort((a, b) => {
          const aFac = myFacultyId && a.facultyId === myFacultyId ? 2 : myUniId && a.universityId === myUniId ? 1 : 0;
          const bFac = myFacultyId && b.facultyId === myFacultyId ? 2 : myUniId && b.universityId === myUniId ? 1 : 0;
          if (aFac !== bFac) return bFac - aFac;
          return b.updatedAt.localeCompare(a.updatedAt);
        })
        .slice(0, 40)
        .map((s) => ({
          ...s,
          accountStatus: db.userControls[s.uid]?.status || 'active',
          relation: myFriends.has(s.uid)
            ? 'friend'
            : outgoing.has(s.uid)
            ? 'outgoing'
            : incoming.has(s.uid)
            ? 'incoming'
            : 'none',
        }));

      return res.json({ students: results });
    } catch {
      return res.status(500).json({ error: 'სტუდენტების ძებნა ვერ მოხერხდა.' });
    }
  });

  function buildFriendsPayload(db: ServerDbShape, uid: string) {
    const friendIds = db.friendships[uid] || [];
    const friends = friendIds
      .map((fid) => db.students[fid])
      .filter(Boolean);

    const incomingRequests = db.friendRequests
      .filter((r) => r.toUid === uid)
      .map((r) => ({
        id: r.id,
        fromUid: r.fromUid,
        createdAt: r.createdAt,
        student: db.students[r.fromUid] || null,
      }))
      .filter((r) => r.student !== null);

    const outgoingRequests = db.friendRequests
      .filter((r) => r.fromUid === uid)
      .map((r) => ({
        id: r.id,
        toUid: r.toUid,
        createdAt: r.createdAt,
        student: db.students[r.toUid] || null,
      }))
      .filter((r) => r.student !== null);

    return { friends, incomingRequests, outgoingRequests };
  }

  app.get('/api/social/friends', (req, res) => {
    try {
      const uid = sanitizeId(String(req.query.uid || ''));
      if (!uid) return res.json({ friends: [], incomingRequests: [], outgoingRequests: [] });
      const db = loadServerDb();
      return res.json(buildFriendsPayload(db, uid));
    } catch {
      return res.status(500).json({ error: 'მეგობრების ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/social/request', (req, res) => {
    try {
      const { fromUid, targetUid, targetCode } = req.body as {
        fromUid?: string;
        targetUid?: string;
        targetCode?: string;
      };
      const cleanFrom = sanitizeId(String(fromUid || ''));
      if (!cleanFrom) return res.status(400).json({ error: 'ავტორის UID აკლია.' });

      const db = loadServerDb();
      let resolvedTarget = sanitizeId(String(targetUid || ''));
      if (!resolvedTarget && targetCode) {
        const cleanCode = targetCode.trim().toUpperCase();
        const found = Object.values(db.students).find(
          (s) => s.studentCode.toUpperCase() === cleanCode || s.handle.toLowerCase() === targetCode.trim().toLowerCase()
        );
        if (found) resolvedTarget = found.uid;
      }

      if (!resolvedTarget || !db.students[resolvedTarget]) {
        return res.status(404).json({ error: 'ამ კოდით ან სახელით სტუდენტი ვერ მოიძებნა.' });
      }
      if (resolvedTarget === cleanFrom) {
        return res.status(400).json({ error: 'საკუთარ თავს ვერ დაამატებ.' });
      }

      const myFriends = new Set(db.friendships[cleanFrom] || []);
      if (myFriends.has(resolvedTarget)) {
        return res.json({ status: 'already_friends', ...buildFriendsPayload(db, cleanFrom) });
      }

      // Check if reverse request already exists -> auto-accept!
      const reverseIdx = db.friendRequests.findIndex(
        (r) => r.fromUid === resolvedTarget && r.toUid === cleanFrom
      );
      if (reverseIdx !== -1) {
        db.friendRequests.splice(reverseIdx, 1);
        db.friendships[cleanFrom] = [...new Set([...(db.friendships[cleanFrom] || []), resolvedTarget])];
        db.friendships[resolvedTarget] = [...new Set([...(db.friendships[resolvedTarget] || []), cleanFrom])];
        saveServerDb(db);
        return res.json({ status: 'accepted', ...buildFriendsPayload(db, cleanFrom) });
      }

      const dup = db.friendRequests.some(
        (r) => r.fromUid === cleanFrom && r.toUid === resolvedTarget
      );
      if (!dup) {
        db.friendRequests.push({
          id: 'req_' + crypto.randomUUID(),
          fromUid: cleanFrom,
          toUid: resolvedTarget,
          createdAt: new Date().toISOString(),
        });
        saveServerDb(db);
      }

      return res.json({ status: 'requested', ...buildFriendsPayload(db, cleanFrom) });
    } catch {
      return res.status(500).json({ error: 'მოთხოვნის გაგზავნა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/social/respond', (req, res) => {
    try {
      const { uid, requestId, action } = req.body as {
        uid?: string;
        requestId?: string;
        action?: 'accept' | 'decline';
      };
      const cleanUid = sanitizeId(String(uid || ''));
      const db = loadServerDb();
      const idx = db.friendRequests.findIndex(
        (r) => r.id === requestId && r.toUid === cleanUid
      );
      if (idx === -1) {
        return res.status(404).json({ error: 'მოთხოვნა ვერ მოიძებნა.' });
      }
      const reqItem = db.friendRequests[idx];
      db.friendRequests.splice(idx, 1);

      if (action === 'accept') {
        db.friendships[cleanUid] = [...new Set([...(db.friendships[cleanUid] || []), reqItem.fromUid])];
        db.friendships[reqItem.fromUid] = [
          ...new Set([...(db.friendships[reqItem.fromUid] || []), cleanUid]),
        ];
      }
      saveServerDb(db);
      return res.json({ ok: true, ...buildFriendsPayload(db, cleanUid) });
    } catch {
      return res.status(500).json({ error: 'პასუხის დამუშავება ვერ მოხერხდა.' });
    }
  });

  app.delete('/api/social/friends/:friendUid', (req, res) => {
    try {
      const uid = sanitizeId(String(req.query.uid || ''));
      const friendUid = sanitizeId(String(req.params.friendUid || ''));
      const db = loadServerDb();
      if (uid && friendUid) {
        db.friendships[uid] = (db.friendships[uid] || []).filter((id) => id !== friendUid);
        db.friendships[friendUid] = (db.friendships[friendUid] || []).filter((id) => id !== uid);
        saveServerDb(db);
      }
      return res.json({ ok: true, ...buildFriendsPayload(db, uid) });
    } catch {
      return res.status(500).json({ error: 'წაშლა ვერ მოხერხდა.' });
    }
  });

  // =========================================================================
  // Server-Synced Library & PDF Storage APIs
  // =========================================================================
  app.get('/api/library/items', (req, res) => {
    try {
      const uid = sanitizeId(String(req.query.uid || ''));
      const db = loadServerDb();
      const visible = db.libraryItems.filter(
        (it) => it.visibility === 'public' || (uid && it.ownerUid === uid)
      );
      return res.json({ items: visible });
    } catch {
      return res.status(500).json({ error: 'ბიბლიოთეკის ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/library/items', (req, res) => {
    try {
      const db = loadServerDb();
      const adminSession = requireAdmin(req, res, db);
      if (!adminSession) return;
      const body = req.body as Partial<ServerLibraryItemRecord>;
      if (!body.title || !body.kind) {
        return res.status(400).json({ error: 'სათაური და მასალის ტიპი აუცილებელია.' });
      }
      const cleanPlaylist = Array.isArray(body.playlistItems)
        ? body.playlistItems
            .filter((p) => p && typeof p.youtubeId === 'string' && p.youtubeId.trim())
            .slice(0, 60)
            .map((p) => ({
              title: String(p.title || 'ვიდეო ლექცია').trim().slice(0, 140),
              youtubeId: sanitizeId(p.youtubeId),
              ...(p.duration ? { duration: String(p.duration).trim().slice(0, 20) } : {}),
            }))
        : undefined;
      const item: ServerLibraryItemRecord = {
        id: sanitizeId(body.id || '') || 'lib_' + crypto.randomUUID(),
        ownerUid: adminSession.user.uid,
        ownerName: (adminSession.user.name || body.ownerName || 'ადმინი').slice(0, 80),
        visibility: body.visibility === 'public' ? 'public' : 'personal',
        kind: body.kind === 'youtube' ? 'youtube' : 'book',
        title: String(body.title).trim().slice(0, 180),
        category: String(body.category || 'ზოგადი').trim().slice(0, 80),
        authorOrChannel: body.authorOrChannel ? String(body.authorOrChannel).trim().slice(0, 100) : undefined,
        url: body.url ? String(body.url).trim().slice(0, 500) : undefined,
        youtubeId: body.youtubeId ? sanitizeId(body.youtubeId) : undefined,
        youtubePlaylistId: body.youtubePlaylistId ? sanitizeId(body.youtubePlaylistId) : undefined,
        playlistItems: cleanPlaylist && cleanPlaylist.length ? cleanPlaylist : undefined,
        pdfId: body.pdfId ? sanitizeId(body.pdfId) : undefined,
        notes: body.notes ? String(body.notes).trim().slice(0, 1000) : undefined,
        createdAt: new Date().toISOString(),
      };
      db.libraryItems = [item, ...db.libraryItems.filter((x) => x.id !== item.id)];
      saveServerDb(db);
      return res.json({ item });
    } catch {
      return res.status(500).json({ error: 'მასალის შენახვა ვერ მოხერხდა.' });
    }
  });

  app.patch('/api/library/items/:id', (req, res) => {
    try {
      const db = loadServerDb();
      if (!requireAdmin(req, res, db)) return;
      const id = sanitizeId(req.params.id || '');
      const body = req.body as Partial<ServerLibraryItemRecord>;
      const idx = db.libraryItems.findIndex((x) => x.id === id);
      if (idx === -1) return res.status(404).json({ error: 'ელემენტი ვერ მოიძებნა.' });
      const target = db.libraryItems[idx];
      if (body.visibility === 'public' || body.visibility === 'personal') {
        target.visibility = body.visibility;
      }
      if (typeof body.title === 'string' && body.title.trim()) {
        target.title = body.title.trim().slice(0, 180);
      }
      if (typeof body.category === 'string' && body.category.trim()) {
        target.category = body.category.trim().slice(0, 80);
      }
      if (body.authorOrChannel !== undefined) {
        target.authorOrChannel = body.authorOrChannel
          ? String(body.authorOrChannel).trim().slice(0, 100)
          : undefined;
      }
      if (body.url !== undefined) {
        target.url = body.url ? String(body.url).trim().slice(0, 500) : undefined;
      }
      if (body.youtubeId !== undefined) {
        target.youtubeId = body.youtubeId ? sanitizeId(body.youtubeId) : undefined;
      }
      if (body.youtubePlaylistId !== undefined) {
        target.youtubePlaylistId = body.youtubePlaylistId
          ? sanitizeId(body.youtubePlaylistId)
          : undefined;
      }
      if (Array.isArray(body.playlistItems)) {
        const cleanPlaylist = body.playlistItems
          .filter((p) => p && typeof p.youtubeId === 'string' && p.youtubeId.trim())
          .slice(0, 60)
          .map((p) => ({
            title: String(p.title || 'ვიდეო ლექცია').trim().slice(0, 140),
            youtubeId: sanitizeId(p.youtubeId),
            ...(p.duration ? { duration: String(p.duration).trim().slice(0, 20) } : {}),
          }));
        target.playlistItems = cleanPlaylist.length ? cleanPlaylist : undefined;
      }
      if (body.notes !== undefined) {
        target.notes = body.notes ? String(body.notes).trim().slice(0, 1000) : undefined;
      }
      saveServerDb(db);
      return res.json({ item: target });
    } catch {
      return res.status(500).json({ error: 'განახლება ვერ მოხერხდა.' });
    }
  });

  app.put('/api/library/items/:id', (req, res) => {
    try {
      const db = loadServerDb();
      if (!requireAdmin(req, res, db)) return;
      const id = sanitizeId(req.params.id || '');
      const body = req.body as Partial<ServerLibraryItemRecord>;
      const idx = db.libraryItems.findIndex((x) => x.id === id);
      if (idx === -1) return res.status(404).json({ error: 'ელემენტი ვერ მოიძებნა.' });
      const target = db.libraryItems[idx];
      if (typeof body.title === 'string' && body.title.trim()) {
        target.title = body.title.trim().slice(0, 180);
      }
      if (typeof body.category === 'string' && body.category.trim()) {
        target.category = body.category.trim().slice(0, 80);
      }
      if (body.authorOrChannel !== undefined) {
        target.authorOrChannel = body.authorOrChannel
          ? String(body.authorOrChannel).trim().slice(0, 100)
          : undefined;
      }
      if (body.url !== undefined) {
        target.url = body.url ? String(body.url).trim().slice(0, 500) : undefined;
      }
      if (body.youtubeId !== undefined) {
        target.youtubeId = body.youtubeId ? sanitizeId(body.youtubeId) : undefined;
      }
      if (body.youtubePlaylistId !== undefined) {
        target.youtubePlaylistId = body.youtubePlaylistId
          ? sanitizeId(body.youtubePlaylistId)
          : undefined;
      }
      if (Array.isArray(body.playlistItems)) {
        const cleanPlaylist = body.playlistItems
          .filter((p) => p && typeof p.youtubeId === 'string' && p.youtubeId.trim())
          .slice(0, 60)
          .map((p) => ({
            title: String(p.title || 'ვიდეო ლექცია').trim().slice(0, 140),
            youtubeId: sanitizeId(p.youtubeId),
            ...(p.duration ? { duration: String(p.duration).trim().slice(0, 20) } : {}),
          }));
        target.playlistItems = cleanPlaylist.length ? cleanPlaylist : undefined;
      }
      if (body.notes !== undefined) {
        target.notes = body.notes ? String(body.notes).trim().slice(0, 1000) : undefined;
      }
      if (body.visibility === 'public' || body.visibility === 'personal') {
        target.visibility = body.visibility;
      }
      saveServerDb(db);
      return res.json({ item: target });
    } catch {
      return res.status(500).json({ error: 'განახლება ვერ მოხერხდა.' });
    }
  });

  app.delete('/api/library/items/:id', (req, res) => {
    try {
      const db = loadServerDb();
      if (!requireAdmin(req, res, db)) return;
      const id = sanitizeId(req.params.id || '');
      const target = db.libraryItems.find((x) => x.id === id);
      if (!target) return res.json({ ok: true });
      db.libraryItems = db.libraryItems.filter((x) => x.id !== id);
      if (target.pdfId && !db.libraryItems.some((x) => x.pdfId === target.pdfId)) {
        const pdfPath = path.join(PDF_DIR, `${sanitizeId(target.pdfId)}.pdf`);
        if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
        delete db.pdfMeta[target.pdfId];
      }
      saveServerDb(db);
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ error: 'წაშლა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/library/pdf', (req, res) => {
    try {
      const db = loadServerDb();
      const adminSession = requireAdmin(req, res, db);
      if (!adminSession) return;
      const { name, dataBase64 } = req.body as {
        name?: string;
        dataBase64?: string;
      };
      if (!dataBase64 || typeof dataBase64 !== 'string') {
        return res.status(400).json({ error: 'PDF ფაილი ცარიელია.' });
      }
      const cleanBase64 = dataBase64.includes('base64,')
        ? dataBase64.split('base64,')[1] || ''
        : dataBase64;
      const buf = Buffer.from(cleanBase64, 'base64');
      if (buf.length === 0 || buf.length > 18 * 1024 * 1024) {
        return res.status(400).json({ error: 'PDF ზომა უნდა იყოს 18MB-მდე.' });
      }
      // Verify %PDF header
      if (buf.subarray(0, 4).toString('ascii') !== '%PDF') {
        return res.status(400).json({ error: 'ფაილი არ არის ვალიდური PDF.' });
      }
      const pdfId = 'pdf_' + crypto.randomUUID();
      ensureDataDirs();
      fs.writeFileSync(path.join(PDF_DIR, `${pdfId}.pdf`), buf);
      const latestDb = loadServerDb();
      latestDb.pdfMeta[pdfId] = {
        id: pdfId,
        ownerUid: adminSession.user.uid,
        originalName: String(name || 'document.pdf').slice(0, 140),
        size: buf.length,
        createdAt: new Date().toISOString(),
      };
      saveServerDb(latestDb);
      return res.json({ pdfId, url: `/api/library/pdf/${pdfId}` });
    } catch {
      return res.status(500).json({ error: 'PDF ატვირთვა სერვერზე ვერ მოხერხდა.' });
    }
  });

  app.get('/api/library/pdf/:pdfId', (req, res) => {
    try {
      const pdfId = sanitizeId(req.params.pdfId || '');
      const pdfPath = path.join(PDF_DIR, `${pdfId}.pdf`);
      if (!pdfId || !fs.existsSync(pdfPath)) {
        return res.status(404).send('PDF not found.');
      }
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'inline');
      fs.createReadStream(pdfPath).pipe(res);
    } catch {
      return res.status(500).send('Failed to stream PDF.');
    }
  });

  app.get('/api/media/memes', (_req, res) => {
    try {
      const items = collectExpressMemes();
      const manifestEntries = parseExpressManifestMemes();
      const right = items.filter((i) => i.category === 'right').map((i) => i.url);
      const wrong = items.filter((i) => i.category === 'wrong').map((i) => i.url);
      const all = items.map((i) => i.url);
      const manifestConfigured = manifestEntries.length > 0;
      const notice =
        items.length === 0 && !manifestConfigured
          ? 'მიმების ღრუბლოვანი საცავი ჯერ არ არის მიბმული (MEMES_BUCKET / ვალიდური MEMES_MANIFEST). შეგიძლია აირჩიო ლოკალური ვიდეოები.'
          : undefined;
      return res.json({
        ok: true,
        items,
        all,
        right,
        wrong,
        r2Configured: false,
        manifestConfigured,
        ...(notice ? { notice } : {}),
      });
    } catch {
      return res.json({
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
  });

  app.get('/api/media/memes/file', (req, res) => {
    try {
      const cleanKey = sanitizeMemeKey(String(req.query.key || ''));
      if (!cleanKey) {
        return res.status(400).json({ error: 'არავალიდური ვიდეოს გასაღები.' });
      }
      const resolved = path.resolve(MEMES_DIR, cleanKey);
      if (!resolved.startsWith(MEMES_DIR + path.sep) || !fs.existsSync(resolved)) {
        return res.status(404).json({ error: 'ვიდეო ვერ მოიძებნა.' });
      }
      const stat = fs.statSync(resolved);
      const total = stat.size;
      const contentType = inferVideoContentType(cleanKey);
      const rangeHeader = req.headers.range;

      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');

      if (rangeHeader && /^bytes=\d*-\d*$/i.test(rangeHeader.trim())) {
        const [, rawRange] = rangeHeader.trim().split('=');
        const [startStr, endStr] = rawRange.split('-');
        let start = startStr ? parseInt(startStr, 10) : 0;
        let end = endStr ? parseInt(endStr, 10) : total - 1;
        if (Number.isNaN(start)) start = 0;
        if (Number.isNaN(end) || end >= total) end = total - 1;
        if (start > end || start >= total) {
          res.setHeader('Content-Range', `bytes */${total}`);
          return res.status(416).end();
        }
        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(chunkSize));
        return fs.createReadStream(resolved, { start, end }).pipe(res);
      }

      res.setHeader('Content-Length', String(total));
      return fs.createReadStream(resolved).pipe(res);
    } catch {
      return res.status(500).json({ error: 'ვიდეოს ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/media/memes/upload', (req, res) => {
    if (!requireAdmin(req, res)) {
      return;
    }
    try {
      let fileName = '';
      let category: 'right' | 'wrong' | 'any' = 'any';
      let buf: Buffer | null = null;

      if (Buffer.isBuffer(req.body)) {
        const ct = String(req.headers['content-type'] || '');
        const bMatch = ct.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
        const boundary = bMatch ? bMatch[1] || bMatch[2] : '';
        if (!boundary) {
          return res.status(400).json({ error: 'არავალიდური multipart მოთხოვნა.' });
        }
        const boundaryBuf = Buffer.from(`--${boundary}`);
        const sepBuf = Buffer.from('\r\n\r\n');
        let pos = req.body.indexOf(boundaryBuf);
        while (pos !== -1) {
          const partStart = pos + boundaryBuf.length;
          if (req.body.subarray(partStart, partStart + 2).toString('utf8') === '--') break;
          const headerStart = partStart + 2;
          const headerEnd = req.body.indexOf(sepBuf, headerStart);
          if (headerEnd === -1) break;
          const nextBoundary = req.body.indexOf(boundaryBuf, headerEnd + 4);
          if (nextBoundary === -1) break;

          const headersStr = req.body.subarray(headerStart, headerEnd).toString('utf8');
          const content = req.body.subarray(headerEnd + 4, nextBoundary - 2);
          const nameMatch = headersStr.match(/name="([^"]+)"/i);
          const fnameMatch = headersStr.match(/filename="([^"]*)"/i);
          const fieldName = nameMatch ? nameMatch[1] : '';
          if (fieldName === 'category') {
            const cat = content.toString('utf8').trim();
            category = cat === 'right' || cat === 'wrong' ? cat : 'any';
          } else if (fieldName === 'file') {
            fileName = fnameMatch ? path.basename(fnameMatch[1]) : 'meme.mp4';
            buf = content;
          }
          pos = nextBoundary;
        }
      } else if (req.body && typeof req.body === 'object') {
        const body = req.body as {
          fileName?: string;
          category?: string;
          dataBase64?: string;
        };
        fileName = path.basename(String(body.fileName || 'meme.mp4'));
        category = body.category === 'right' || body.category === 'wrong' ? body.category : 'any';
        if (body.dataBase64) {
          const clean = body.dataBase64.includes('base64,')
            ? body.dataBase64.split('base64,')[1] || ''
            : body.dataBase64;
          buf = Buffer.from(clean, 'base64');
        }
      }

      if (!buf || buf.length === 0 || buf.length > 24 * 1024 * 1024) {
        return res.status(400).json({ error: 'ვიდეო ფაილის ზომა უნდა იყოს 1B–24MB.' });
      }
      if (!ALLOWED_VIDEO_EXT_RE.test(fileName)) {
        return res.status(400).json({ error: 'მხარდაჭერილია .mp4, .webm, .mov, .m4v, .mkv, .gif ფაილები.' });
      }
      const safeName = fileName
        .replace(/[^A-Za-z0-9._-]/g, '_')
        .replace(/_{2,}/g, '_')
        .slice(-90);
      const relKey = `${category}/${Date.now()}_${safeName}`;
      const catDir = path.resolve(MEMES_DIR, category);
      if (!catDir.startsWith(MEMES_DIR + path.sep)) {
        return res.status(400).json({ error: 'არავალიდური კატეგორია.' });
      }
      if (!fs.existsSync(catDir)) fs.mkdirSync(catDir, { recursive: true });
      const targetPath = path.resolve(MEMES_DIR, relKey);
      if (!targetPath.startsWith(MEMES_DIR + path.sep)) {
        return res.status(400).json({ error: 'არავალიდური ფაილის გზა.' });
      }
      fs.writeFileSync(targetPath, buf);

      const baseUrl = resolveExpressMemesBaseUrl();
      const playUrl = baseUrl
        ? `${baseUrl}/${relKey}`
        : `/api/media/memes/file?key=${encodeURIComponent(relKey)}`;

      return res.json({
        ok: true,
        item: {
          key: relKey,
          name: safeName,
          url: playUrl,
          category,
          source: 'cloudflare-r2',
          size: buf.length,
        },
      });
    } catch {
      return res.status(500).json({ error: 'ვიდეოს ატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.delete('/api/media/memes/file', (req, res) => {
    if (!requireAdmin(req, res)) {
      return;
    }
    try {
      const cleanKey = sanitizeMemeKey(String(req.query.key || ''));
      if (!cleanKey) {
        return res.status(400).json({ error: 'არავალიდური ვიდეოს გასაღები.' });
      }
      const resolved = path.resolve(MEMES_DIR, cleanKey);
      if (!resolved.startsWith(MEMES_DIR + path.sep)) {
        return res.status(400).json({ error: 'არავალიდური ფაილის გზა.' });
      }
      if (fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ error: 'ვიდეოს წაშლა ვერ მოხერხდა.' });
    }
  });

  app.get('/api/media/yt-search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!q) {
        return res.status(400).json({ error: 'საძიებო სიტყვა ცარიელია.' });
      }
      const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=ka`;
      const ytRes = await fetch(searchUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'ka,en;q=0.9',
        },
      });
      if (!ytRes.ok) {
        return res.status(502).json({ error: 'YouTube-თან დაკავშირება ვერ მოხერხდა.' });
      }
      const html = await ytRes.text();
      const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
      if (!match) {
        return res.json({ items: [] });
      }
      const data = JSON.parse(match[1]);
      const sections =
        data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
          ?.contents || [];

      const items: {
        id: string;
        title: string;
        channel: string;
        duration: string;
        thumb: string;
      }[] = [];

      for (const sec of sections) {
        const list = sec?.itemSectionRenderer?.contents || [];
        for (const entry of list) {
          const v = entry?.videoRenderer;
          if (!v?.videoId) continue;
          const title =
            v.title?.runs?.map((r: { text?: string }) => r.text || '').join('') ||
            v.title?.simpleText ||
            'YouTube ვიდეო';
          const channel = v.ownerText?.runs?.[0]?.text || '';
          const duration = v.lengthText?.simpleText || '';
          const thumb =
            v.thumbnail?.thumbnails?.[v.thumbnail.thumbnails.length - 1]?.url ||
            `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;
          items.push({ id: v.videoId, title, channel, duration, thumb });
          if (items.length >= 10) break;
        }
        if (items.length >= 10) break;
      }

      return res.json({ items });
    } catch {
      return res.status(500).json({ error: 'YouTube ძებნისას მოხდა შეცდომა.' });
    }
  });

  app.get('/api/media/yt-playlist', async (req, res) => {
    try {
      const rawList = typeof req.query.list === 'string' ? req.query.list.trim() : '';
      const rawV = typeof req.query.v === 'string' ? req.query.v.trim() : '';
      const extracted = rawList.match(/([A-Za-z0-9_-]{8,80})/)?.[1] || '';
      const seedVideoId = rawV.match(/^([A-Za-z0-9_-]{11})$/)?.[1] || '';
      if (!extracted) {
        return res.status(400).json({ error: 'YouTube პლეილისტის ID არასწორია.' });
      }

      const decodeXmlEntities = (str: string) =>
        str
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;|&apos;/g, "'");

      type YtPlaylistRow = { title: string; youtubeId: string; duration?: string; channel?: string };
      const items: YtPlaylistRow[] = [];
      const seenIds = new Set<string>();
      let playlistTitle = '';
      let playlistChannel = '';

      const pushItem = (row: YtPlaylistRow) => {
        if (!row.youtubeId || seenIds.has(row.youtubeId)) return;
        seenIds.add(row.youtubeId);
        items.push(row);
      };

      const readText = (node: any): string => {
        if (!node) return '';
        if (typeof node === 'string') return node;
        if (typeof node.simpleText === 'string') return node.simpleText;
        if (Array.isArray(node.runs)) {
          return node.runs.map((r: { text?: string }) => r?.text || '').join('');
        }
        return '';
      };

      const extractInitialData = (html: string): any | null => {
        const markers = [
          'var ytInitialData = ',
          'window["ytInitialData"] = ',
          'ytInitialData = ',
        ];
        for (const marker of markers) {
          const idx = html.indexOf(marker);
          if (idx === -1) continue;
          const start = html.indexOf('{', idx + marker.length);
          if (start === -1) continue;
          const tail = html.slice(start);
          const endScript = tail.search(/;\s*<\/script>/);
          if (endScript > 0) {
            try {
              return JSON.parse(tail.slice(0, endScript));
            } catch {
              // try balanced brace scan below
            }
          }
          let depth = 0;
          let inStr = false;
          let esc = false;
          for (let i = 0; i < tail.length && i < 2_500_000; i++) {
            const ch = tail[i];
            if (inStr) {
              if (esc) esc = false;
              else if (ch === '\\') esc = true;
              else if (ch === '"') inStr = false;
            } else {
              if (ch === '"') inStr = true;
              else if (ch === '{') depth++;
              else if (ch === '}') {
                depth--;
                if (depth === 0) {
                  try {
                    return JSON.parse(tail.slice(0, i + 1));
                  } catch {
                    break;
                  }
                }
              }
            }
          }
        }
        return null;
      };

      const collectRenderers = (node: any, depth = 0): void => {
        if (!node || typeof node !== 'object' || depth > 30) return;
        if (Array.isArray(node)) {
          for (const child of node) collectRenderers(child, depth + 1);
          return;
        }
        const pv = (node as any).playlistVideoRenderer;
        if (pv && typeof pv.videoId === 'string') {
          pushItem({
            youtubeId: pv.videoId,
            title: readText(pv.title) || `ვიდეო ${items.length + 1}`,
            duration: readText(pv.lengthText) || undefined,
            channel: readText(pv.shortBylineText) || undefined,
          });
        }
        const ppv = (node as any).playlistPanelVideoRenderer;
        if (ppv && typeof ppv.videoId === 'string') {
          pushItem({
            youtubeId: ppv.videoId,
            title: readText(ppv.title) || `ვიდეო ${items.length + 1}`,
            duration: readText(ppv.lengthText) || undefined,
            channel: readText(ppv.shortBylineText) || readText(ppv.longBylineText) || undefined,
          });
        }
        const lvm = (node as any).lockupViewModel;
        if (lvm && typeof lvm.contentId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(lvm.contentId)) {
          const lvmTitle =
            lvm?.metadata?.lockupMetadataViewModel?.title?.content ||
            readText(lvm?.metadata?.lockupMetadataViewModel?.title) ||
            `ვიდეო ${items.length + 1}`;
          pushItem({
            youtubeId: lvm.contentId,
            title: lvmTitle,
          });
        }
        for (const key of Object.keys(node)) {
          if (
            key === 'playlistVideoRenderer' ||
            key === 'playlistPanelVideoRenderer' ||
            key === 'lockupViewModel'
          ) {
            continue;
          }
          const val = (node as any)[key];
          if (val && typeof val === 'object') {
            collectRenderers(val, depth + 1);
          }
        }
      };

      const ytHeaders = {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,ka;q=0.8',
        Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+678; SOCS=CAISEwgDEgk2ODE4MDEzMTQaAmVuIAEaBgiA_MC2Bg',
      };

      const extractFromYtJson = (data: any) => {
        if (!data) return;
        if (!playlistTitle) {
          playlistTitle =
            data?.metadata?.playlistMetadataRenderer?.title ||
            readText(data?.header?.playlistHeaderRenderer?.title) ||
            readText(data?.header?.pageHeaderRenderer?.pageTitle) ||
            readText(data?.contents?.twoColumnWatchNextResults?.playlist?.playlist?.title) ||
            '';
        }
        if (!playlistChannel) {
          playlistChannel =
            readText(data?.header?.playlistHeaderRenderer?.ownerText) ||
            readText(data?.contents?.twoColumnWatchNextResults?.playlist?.playlist?.ownerName) ||
            '';
        }
        const panelContents =
          data?.contents?.twoColumnWatchNextResults?.playlist?.playlist?.contents;
        if (Array.isArray(panelContents)) {
          collectRenderers(panelContents);
        }
        collectRenderers(data?.contents?.twoColumnBrowseResultsRenderer || data);
      };

      const fetchAndParsePage = async (url: string) => {
        try {
          const ytRes = await fetch(url, { headers: ytHeaders });
          if (!ytRes.ok) return;
          const html = await ytRes.text();
          const data = extractInitialData(html);
          if (data) {
            extractFromYtJson(data);
          }
          // Fallback scan for embedded JSON videoIds inside playlist HTML if still <= 1
          if (items.length <= 1) {
            const vidMatches = html.matchAll(/"playlistVideoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})"[\s\S]{0,400}?"text":"([^"]{1,140})"/g);
            for (const m of vidMatches) {
              pushItem({
                youtubeId: m[1],
                title: m[2].replace(/\\"/g, '"'),
              });
            }
          }
        } catch {
          // ignore network/parse errors on single endpoint
        }
      };

      const fetchInnertube = async (endpoint: 'browse' | 'next', payload: Record<string, unknown>) => {
        try {
          const r = await fetch(`https://www.youtube.com/youtubei/v1/${endpoint}?prettyPrint=false`, {
            method: 'POST',
            headers: {
              ...ytHeaders,
              'Content-Type': 'application/json',
              'X-YouTube-Client-Name': '1',
              'X-YouTube-Client-Version': '2.20240726.00.00',
            },
            body: JSON.stringify({
              context: {
                client: {
                  clientName: 'WEB',
                  clientVersion: '2.20240726.00.00',
                  hl: 'en',
                  gl: 'US',
                },
              },
              ...payload,
            }),
          });
          if (!r.ok) return;
          const json = await r.json();
          extractFromYtJson(json);
        } catch {
          // ignore innertube failure
        }
      };

      const isMixOrAlbum = /^(RD|OLAK)/i.test(extracted);
      if (!isMixOrAlbum) {
        await fetchAndParsePage(
          `https://www.youtube.com/playlist?list=${encodeURIComponent(extracted)}&hl=en`
        );
      }

      if (items.length <= 1 && !isMixOrAlbum) {
        await fetchInnertube('browse', {
          browseId: extracted.startsWith('VL') ? extracted : `VL${extracted}`,
        });
      }

      if (items.length <= 1 || isMixOrAlbum || seedVideoId) {
        await fetchInnertube('next', {
          playlistId: extracted,
          ...(seedVideoId ? { videoId: seedVideoId } : {}),
        });
      }

      if (items.length <= 1 || isMixOrAlbum) {
        const watchUrl = seedVideoId
          ? `https://www.youtube.com/watch?v=${encodeURIComponent(seedVideoId)}&list=${encodeURIComponent(extracted)}&hl=en`
          : `https://www.youtube.com/watch?list=${encodeURIComponent(extracted)}&hl=en`;
        await fetchAndParsePage(watchUrl);
      }

      if (items.length <= 1) {
        try {
          const feedRes = await fetch(
            `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(extracted)}`
          );
          if (feedRes.ok) {
            const xml = await feedRes.text();
            if (!playlistTitle) {
              const feedTitle = xml.match(/<feed[\s\S]*?<title>([\s\S]*?)<\/title>/i)?.[1];
              if (feedTitle) playlistTitle = decodeXmlEntities(feedTitle.trim());
            }
            if (!playlistChannel) {
              const feedAuthor = xml.match(/<feed[\s\S]*?<author>\s*<name>([\s\S]*?)<\/name>/i)?.[1];
              if (feedAuthor) playlistChannel = decodeXmlEntities(feedAuthor.trim());
            }
            const entryMatches = xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi);
            for (const m of entryMatches) {
              const block = m[1];
              const vid = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i)?.[1]?.trim();
              const ttl = block.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
              const author = block.match(/<author>\s*<name>([\s\S]*?)<\/name>/i)?.[1]?.trim();
              if (vid) {
                pushItem({
                  youtubeId: vid,
                  title: ttl ? decodeXmlEntities(ttl) : `ვიდეო ${items.length + 1}`,
                  channel: author ? decodeXmlEntities(author) : undefined,
                });
              }
            }
          }
        } catch {
          // ignore RSS errors
        }
      }

      if (items.length === 0 && seedVideoId) {
        pushItem({
          youtubeId: seedVideoId,
          title: playlistTitle || 'YouTube ვიდეო',
        });
      }

      return res.json({
        ok: true,
        playlistId: extracted,
        title: playlistTitle,
        channel: playlistChannel,
        items,
      });
    } catch {
      return res.status(500).json({ error: 'YouTube პლეილისტის წაკითხვა ვერ მოხერხდა.' });
    }
  });

  // =========================================================================
  // Live Currency Exchange Rates (GEL base, cached 6 hours + safe fallback)
  // =========================================================================
  let currencyRateCache: {
    base: string;
    rates: Record<string, number>;
    updatedAt: string;
    fetchedAtMs: number;
    source: string;
  } | null = null;

  const FALLBACK_GEL_RATES: Record<string, number> = {
    GEL: 1,
    USD: 0.365,
    EUR: 0.338,
    GBP: 0.288,
    TRY: 12.6,
    CHF: 0.322,
    JPY: 55.4,
    PLN: 1.46,
    AED: 1.34,
    CNY: 2.65,
    CAD: 0.51,
    AMD: 142.0,
    AZN: 0.62,
  };

  app.get('/api/currency/rates', async (_req, res) => {
    try {
      const now = Date.now();
      if (currencyRateCache && now - currencyRateCache.fetchedAtMs < 6 * 60 * 60 * 1000) {
        return res.json(currencyRateCache);
      }
      const apiRes = await fetch('https://open.er-api.com/v6/latest/GEL');
      if (apiRes.ok) {
        const json = (await apiRes.json()) as {
          result?: string;
          time_last_update_utc?: string;
          rates?: Record<string, number>;
        };
        if (json?.rates && typeof json.rates === 'object' && json.rates.USD) {
          const picked: Record<string, number> = { GEL: 1 };
          Object.keys(FALLBACK_GEL_RATES).forEach((code) => {
            if (typeof json.rates![code] === 'number' && json.rates![code] > 0) {
              picked[code] = json.rates![code];
            } else {
              picked[code] = FALLBACK_GEL_RATES[code];
            }
          });
          currencyRateCache = {
            base: 'GEL',
            rates: picked,
            updatedAt: json.time_last_update_utc || new Date().toISOString(),
            fetchedAtMs: now,
            source: 'open.er-api.com',
          };
          return res.json(currencyRateCache);
        }
      }
      return res.json({
        base: 'GEL',
        rates: FALLBACK_GEL_RATES,
        updatedAt: new Date().toISOString(),
        source: 'fallback',
      });
    } catch {
      return res.json({
        base: 'GEL',
        rates: currencyRateCache?.rates || FALLBACK_GEL_RATES,
        updatedAt: currencyRateCache?.updatedAt || new Date().toISOString(),
        source: 'fallback',
      });
    }
  });

  app.get('/api/media/resolve-spotify', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      if (!rawUrl) {
        return res.status(400).json({ error: 'Spotify ბმული ცარიელია.' });
      }

      let targetUrl = rawUrl;
      const uriMatch = rawUrl.match(/^spotify:(track|playlist|album|episode|show|artist):([A-Za-z0-9]+)$/i);
      if (uriMatch) {
        targetUrl = `https://open.spotify.com/${uriMatch[1].toLowerCase()}/${uriMatch[2]}`;
      }

      let parsed: URL;
      try {
        parsed = new URL(targetUrl);
      } catch {
        return res.status(400).json({ error: 'არასწორი Spotify ბმული.' });
      }

      const allowedHosts = new Set(['open.spotify.com', 'spotify.link', 'spoti.fi']);
      if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
        return res.status(400).json({ error: 'მხარდაჭერილია მხოლოდ Spotify ბმულები.' });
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
        return res.status(400).json({ error: 'Spotify კონტენტი ვერ ამოიცნო ბმულიდან.' });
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
          if (oembed.iframe_url) {
            embedUrl = oembed.iframe_url;
          }
          if (oembed.title) {
            title = oembed.title;
          }
        }
      } catch {
        // fallback to canonical embed URL
      }

      return res.json({ embedUrl, title, canonicalUrl });
    } catch {
      return res.status(500).json({ error: 'Spotify ბმულის გახსნა ვერ მოხერხდა.' });
    }
  });

  // =========================================================================
  // BSSA & Admin Passphrase Gate APIs
  // =========================================================================
  app.post('/api/auth/bssa/passcode', (req, res) => {
    try {
      const { passcode, uid } = req.body as {
        passcode?: string;
        uid?: string;
      };
      const cleanPass = String(passcode || '').trim();
      if (!cleanPass) {
        return res.status(400).json({ error: 'გთხოვ შეიყვანო კოდური სიტყვა.' });
      }
      const roleCheck = verifyPasscodeForRole(cleanPass, false);
      if (!roleCheck.ok) {
        return res.status(roleCheck.status).json({ error: roleCheck.error });
      }

      const db = loadServerDb();
      const studentUid = sanitizeId(String(uid || '')) || 'bssa_portal';
      const portalId = `${roleCheck.role === 'admin' ? 'admin_portal' : 'bssa_portal'}:${studentUid}`;
      const stud = db.students[studentUid];
      const studentCode =
        stud?.studentCode ||
        ('ST-' + crypto.createHash('sha256').update(studentUid).digest('hex').slice(0, 6)).toUpperCase();

      const user: BssaUserRecord = {
        id: portalId,
        uid: studentUid,
        email: '',
        name:
          roleCheck.role === 'admin'
            ? stud?.name || 'ადმინისტრატორი'
            : stud?.name || 'ბსსა სტუდენტი',
        faculty: '',
        studentCode,
        salt: '',
        passwordHash: '',
        createdAt: stud?.updatedAt || new Date().toISOString(),
      };

      const token = signBssaToken(portalId, roleCheck.role);
      setBssaSessionCookie(res, token, 7 * 24 * 60 * 60);
      return res.json({
        user: publicBssaUser(user, roleCheck.role),
        role: roleCheck.role,
        isAdmin: roleCheck.role === 'admin',
        token,
      });
    } catch {
      return res.status(500).json({ error: 'კოდური სიტყვის შემოწმება ვერ მოხერხდა.' });
    }
  });

  app.post('/api/auth/admin/passcode', (req, res) => {
    try {
      const { passcode, uid } = req.body as {
        passcode?: string;
        uid?: string;
      };
      const cleanPass = String(passcode || '').trim();
      if (!cleanPass) {
        return res.status(400).json({ error: 'გთხოვ შეიყვანო ადმინ-კოდი.' });
      }
      const roleCheck = verifyPasscodeForRole(cleanPass, true);
      if (!roleCheck.ok) {
        return res.status(roleCheck.status).json({ error: roleCheck.error });
      }

      const db = loadServerDb();
      const studentUid = sanitizeId(String(uid || '')) || 'admin';
      const portalId = `admin_portal:${studentUid}`;
      const stud = db.students[studentUid];
      const studentCode =
        stud?.studentCode ||
        ('AD-' + crypto.createHash('sha256').update(studentUid).digest('hex').slice(0, 6)).toUpperCase();

      const user: BssaUserRecord = {
        id: portalId,
        uid: studentUid,
        email: '',
        name: stud?.name || 'ადმინისტრატორი',
        faculty: '',
        studentCode,
        salt: '',
        passwordHash: '',
        createdAt: stud?.updatedAt || new Date().toISOString(),
      };

      const token = signBssaToken(portalId, 'admin');
      setBssaSessionCookie(res, token, 7 * 24 * 60 * 60);
      return res.json({
        user: publicBssaUser(user, 'admin'),
        role: 'admin',
        isAdmin: true,
        token,
      });
    } catch {
      return res.status(500).json({ error: 'ადმინ-კოდის შემოწმება ვერ მოხერხდა.' });
    }
  });

  app.get('/api/auth/bssa/me', (req, res) => {
    try {
      const db = loadServerDb();
      const session = getAuthenticatedSession(req, db);
      return res.json({
        user: session ? publicBssaUser(session.user, session.role) : null,
        role: session ? session.role : null,
        isAdmin: Boolean(session?.isAdmin),
      });
    } catch {
      return res.json({ user: null, role: null, isAdmin: false });
    }
  });

  app.get('/api/auth/admin/me', (req, res) => {
    try {
      const db = loadServerDb();
      const session = getAuthenticatedSession(req, db);
      return res.json({
        user: session ? publicBssaUser(session.user, session.role) : null,
        role: session ? session.role : null,
        isAdmin: Boolean(session?.isAdmin),
      });
    } catch {
      return res.json({ user: null, role: null, isAdmin: false });
    }
  });

  app.post('/api/auth/bssa/logout', (req, res) => {
    if (!hasMutationCsrfCheck(req)) {
      return res.status(403).json({ error: 'არავალიდური მოთხოვნა.' });
    }
    setBssaSessionCookie(res, '', 0);
    return res.json({ ok: true });
  });

  app.post('/api/auth/admin/logout', (req, res) => {
    if (!hasMutationCsrfCheck(req)) {
      return res.status(403).json({ error: 'არავალიდური მოთხოვნა.' });
    }
    setBssaSessionCookie(res, '', 0);
    return res.json({ ok: true });
  });

  // =========================================================================
  // Developer Broadcasts / Announcements APIs
  // =========================================================================
  app.get('/api/announcements', (_req, res) => {
    try {
      const db = loadServerDb();
      return res.json({ announcements: db.announcements || [] });
    } catch {
      return res.status(500).json({ error: 'განცხადებების ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/announcements', (req, res) => {
    try {
      const db = loadServerDb();
      if (!requireAdmin(req, res, db)) return;
      const { title, body, badge, authorName } = req.body as {
        title?: string;
        body?: string;
        badge?: string;
        authorName?: string;
      };
      const cleanBody = String(body || '').trim().slice(0, 3000);
      if (!cleanBody) {
        return res.status(400).json({ error: 'განცხადების ტექსტი ცარიელია.' });
      }
      const item: AnnouncementRecord = {
        id: 'ann_' + crypto.randomUUID(),
        title: String(title || 'დეველოპერის შეტყობინება').trim().slice(0, 120),
        body: cleanBody,
        badge: badge === 'update' || badge === 'important' ? badge : 'info',
        authorName: String(authorName || 'დეველოპერი').trim().slice(0, 80),
        createdAt: new Date().toISOString(),
      };
      db.announcements = [item, ...(db.announcements || [])].slice(0, 60);
      saveServerDb(db);
      return res.json({ announcement: item });
    } catch {
      return res.status(500).json({ error: 'განცხადების გამოქვეყნება ვერ მოხერხდა.' });
    }
  });

  app.delete('/api/announcements/:id', (req, res) => {
    try {
      const db = loadServerDb();
      if (!requireAdmin(req, res, db)) return;
      const id = sanitizeId(req.params.id || '');
      db.announcements = (db.announcements || []).filter((a) => a.id !== id);
      saveServerDb(db);
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ error: 'განცხადების წაშლა ვერ მოხერხდა.' });
    }
  });

  // =========================================================================
  // Server-Synced Public Chat Room, Roles, Polls & Moderation APIs
  // =========================================================================
  app.get('/api/chat/meta', (_req, res) => {
    try {
      const db = loadServerDb();
      return res.json({
        settings: db.chatSettings,
        roles: db.chatRoles,
        pollVotes: db.pollVotes,
      });
    } catch {
      return res.status(500).json({ error: 'ჩატის პარამეტრების ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.put('/api/chat/settings', (req, res) => {
    try {
      if (!hasMutationCsrfCheck(req)) {
        return res.status(403).json({ error: 'არავალიდური მოთხოვნის წყარო.' });
      }
      const db = loadServerDb();
      const session = getAuthenticatedSession(req, db);
      const actorUid = sanitizeId(String(req.body?.actorUid || session?.user?.uid || ''));
      const isMod = Boolean(session?.isAdmin || (actorUid && db.chatRoles[actorUid] === 'moderator') || (actorUid && db.chatRoles[actorUid] === 'admin'));
      if (!isMod) {
        return res.status(403).json({ error: 'ჩატის წესების შეცვლა შეუძლია მხოლოდ ადმინს ან მოდერატორს.' });
      }
      const body = req.body as Partial<ServerChatRoomSettings>;
      db.chatSettings = {
        locked: typeof body.locked === 'boolean' ? body.locked : db.chatSettings.locked,
        slowModeSec:
          typeof body.slowModeSec === 'number'
            ? Math.max(0, Math.min(300, Math.round(body.slowModeSec)))
            : db.chatSettings.slowModeSec,
        allowPollsAll:
          typeof body.allowPollsAll === 'boolean'
            ? body.allowPollsAll
            : db.chatSettings.allowPollsAll,
        allowMediaAll:
          typeof body.allowMediaAll === 'boolean'
            ? body.allowMediaAll
            : db.chatSettings.allowMediaAll,
        pinnedMessageId:
          body.pinnedMessageId !== undefined
            ? body.pinnedMessageId
              ? sanitizeId(String(body.pinnedMessageId))
              : null
            : db.chatSettings.pinnedMessageId || null,
        updatedAt: new Date().toISOString(),
      };
      saveServerDb(db);
      return res.json({ ok: true, settings: db.chatSettings });
    } catch {
      return res.status(500).json({ error: 'ჩატის პარამეტრების შენახვა ვერ მოხერხდა.' });
    }
  });

  app.put('/api/chat/roles/:uid', (req, res) => {
    try {
      const db = loadServerDb();
      if (!requireAdmin(req, res, db)) return;
      const targetUid = sanitizeId(req.params.uid || '');
      if (!targetUid) return res.status(400).json({ error: 'არასწორი UID.' });
      const roleRaw = String((req.body as { role?: string })?.role || 'student');
      const allowedRoles: ServerChatRole[] = ['admin', 'moderator', 'lecturer', 'vip', 'student'];
      const nextRole: ServerChatRole = allowedRoles.includes(roleRaw as ServerChatRole)
        ? (roleRaw as ServerChatRole)
        : 'student';
      if (nextRole === 'student') {
        delete db.chatRoles[targetUid];
      } else {
        db.chatRoles[targetUid] = nextRole;
      }
      saveServerDb(db);
      return res.json({ ok: true, roles: db.chatRoles });
    } catch {
      return res.status(500).json({ error: 'როლის შეცვლა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/chat/polls/vote', (req, res) => {
    try {
      const { pollId, optionId, uid, allowMultiple } = req.body as {
        pollId?: string;
        optionId?: string;
        uid?: string;
        allowMultiple?: boolean;
      };
      const cleanPollId = sanitizeId(String(pollId || ''));
      const cleanOptionId = sanitizeId(String(optionId || ''));
      const cleanUid = sanitizeId(String(uid || ''));
      if (!cleanPollId || !cleanOptionId || !cleanUid) {
        return res.status(400).json({ error: 'არასწორი ხმის მიცემის მონაცემები.' });
      }
      const db = loadServerDb();
      if (!db.pollVotes[cleanPollId] || typeof db.pollVotes[cleanPollId] !== 'object') {
        db.pollVotes[cleanPollId] = {};
      }
      const pollMap = db.pollVotes[cleanPollId];
      const existingVotes = Array.isArray(pollMap[cleanOptionId]) ? [...pollMap[cleanOptionId]] : [];
      const alreadyVotedThis = existingVotes.includes(cleanUid);

      if (!allowMultiple) {
        Object.keys(pollMap).forEach((oid) => {
          pollMap[oid] = (pollMap[oid] || []).filter((u) => u !== cleanUid);
          if (pollMap[oid].length === 0) delete pollMap[oid];
        });
        if (!alreadyVotedThis) {
          pollMap[cleanOptionId] = [...(pollMap[cleanOptionId] || []), cleanUid];
        }
      } else {
        if (alreadyVotedThis) {
          pollMap[cleanOptionId] = existingVotes.filter((u) => u !== cleanUid);
          if (pollMap[cleanOptionId].length === 0) delete pollMap[cleanOptionId];
        } else {
          pollMap[cleanOptionId] = [...existingVotes, cleanUid];
        }
      }

      saveServerDb(db);
      return res.json({ ok: true, pollId: cleanPollId, votes: db.pollVotes[cleanPollId] });
    } catch {
      return res.status(500).json({ error: 'ხმის შენახვა ვერ მოხერხდა.' });
    }
  });

  app.get('/api/chat/public', (_req, res) => {
    try {
      const db = loadServerDb();
      return res.json({ messages: db.publicMessages.slice(-150) });
    } catch {
      return res.status(500).json({ error: 'საერთო ჩატის ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/chat/public', (req, res) => {
    try {
      const { uid, name, avatarUrl, body, fileName, fileType, fileBase64 } = req.body as {
        uid?: string;
        name?: string;
        avatarUrl?: string | null;
        body?: string;
        fileName?: string;
        fileType?: string;
        fileBase64?: string;
      };
      const cleanUid = sanitizeId(String(uid || '')) || 'anon_' + crypto.randomUUID().slice(0, 8);
      const preDb = loadServerDb();
      const senderCtrl = preDb.userControls[cleanUid];
      if (senderCtrl?.status === 'suspended' || senderCtrl?.status === 'muted') {
        return res.status(403).json({
          error:
            senderCtrl.status === 'suspended'
              ? 'შენი ანგარიში დროებით შეჩერებულია ადმინისტრატორის მიერ.'
              : 'ჩატში წერა დროებით შეზღუდულია ადმინისტრატორის მიერ.',
        });
      }
      const authSess = getAuthenticatedSession(req, preDb);
      const senderRole = preDb.chatRoles[cleanUid] || 'student';
      const isPrivileged = Boolean(authSess?.isAdmin || senderRole === 'admin' || senderRole === 'moderator');

      if (preDb.chatSettings.locked && !isPrivileged) {
        return res.status(403).json({
          error: 'საერთო ჩატი დროებით დაკეტილია მოდერატორის მიერ.',
        });
      }

      if (preDb.chatSettings.slowModeSec > 0 && !isPrivileged) {
        const lastMsg = [...preDb.publicMessages]
          .reverse()
          .find((m) => m.user_id === cleanUid);
        if (lastMsg) {
          const diffSec = Math.floor((Date.now() - new Date(lastMsg.created_at).getTime()) / 1000);
          if (diffSec < preDb.chatSettings.slowModeSec) {
            return res.status(429).json({
              error: `ნელი რეჟიმი: დაელოდე კიდევ ${preDb.chatSettings.slowModeSec - diffSec} წამს.`,
            });
          }
        }
      }

      const cleanName = String(name || 'სტუდენტი').trim().slice(0, 80) || 'სტუდენტი';
      const cleanBody = typeof body === 'string' ? body.trim().slice(0, 2000) : '';

      if (cleanBody.includes('[EP_POLL:') && !preDb.chatSettings.allowPollsAll && !isPrivileged) {
        return res.status(403).json({ error: 'ამ ჩატში გამოკითხვის შექმნა მხოლოდ მოდერატორს/ლექტორს შეუძლია.' });
      }

      let fileId: string | undefined;
      let fileUrl: string | null = null;
      let cleanFileName: string | null = null;
      let cleanFileType: string | null = null;

      if (typeof fileBase64 === 'string' && fileBase64.trim()) {
        if (!preDb.chatSettings.allowMediaAll && !isPrivileged) {
          return res.status(403).json({ error: 'ამ ჩატში მედიისა და ფაილების ატვირთვა შეზღუდულია.' });
        }
        const rawB64 = fileBase64.includes('base64,')
          ? fileBase64.split('base64,')[1] || ''
          : fileBase64.trim();
        const buf = Buffer.from(rawB64, 'base64');
        if (buf.length === 0 || buf.length > 10 * 1024 * 1024) {
          return res.status(400).json({ error: 'ფაილის ზომა უნდა იყოს 10MB-მდე.' });
        }
        fileId = 'cfile_' + crypto.randomUUID();
        const diskName = `${fileId}.bin`;
        const resolved = path.resolve(CHAT_FILES_DIR, diskName);
        if (!resolved.startsWith(CHAT_FILES_DIR + path.sep)) {
          return res.status(400).json({ error: 'არავალიდური ფაილის გზა.' });
        }
        ensureDataDirs();
        fs.writeFileSync(resolved, buf);
        cleanFileName = String(fileName || 'attachment').trim().slice(0, 140);
        cleanFileType = String(fileType || 'application/octet-stream').trim().slice(0, 100);
        fileUrl = `/api/chat/files/${fileId}`;

        const dbForFile = loadServerDb();
        dbForFile.chatFileMeta[fileId] = {
          id: fileId,
          diskName,
          originalName: cleanFileName,
          mimeType: cleanFileType,
          size: buf.length,
          createdAt: new Date().toISOString(),
        };
        saveServerDb(dbForFile);
      }

      if (!cleanBody && !fileUrl) {
        return res.status(400).json({ error: 'შეტყობინება ცარიელია.' });
      }

      const db = loadServerDb();
      const record: PublicChatMessageRecord = {
        id: 'pub_' + crypto.randomUUID(),
        user_id: cleanUid,
        name: cleanName,
        avatar_url:
          typeof avatarUrl === 'string' && avatarUrl.length < 400000 ? avatarUrl : null,
        body: cleanBody || null,
        file_path: fileId || null,
        file_name: cleanFileName,
        file_type: cleanFileType,
        file_url: fileUrl,
        created_at: new Date().toISOString(),
      };
      db.publicMessages.push(record);
      if (db.publicMessages.length > 300) {
        db.publicMessages = db.publicMessages.slice(-300);
      }
      saveServerDb(db);
      return res.json({ message: record });
    } catch {
      return res.status(500).json({ error: 'საერთო ჩატში გაგზავნა ვერ მოხერხდა.' });
    }
  });

  app.get('/api/chat/files/:fileId', (req, res) => {
    try {
      const fileId = sanitizeId(req.params.fileId || '');
      if (!fileId) return res.status(404).send('File not found.');
      const db = loadServerDb();
      const meta = db.chatFileMeta[fileId];
      if (!meta) return res.status(404).send('File not found.');
      const resolved = path.resolve(CHAT_FILES_DIR, meta.diskName);
      if (!resolved.startsWith(CHAT_FILES_DIR + path.sep) || !fs.existsSync(resolved)) {
        return res.status(404).send('File not found.');
      }

      const safeInlineImages = new Set([
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
        'image/gif',
      ]);
      const lowerMime = (meta.mimeType || '').toLowerCase();
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (safeInlineImages.has(lowerMime)) {
        res.setHeader('Content-Type', lowerMime);
        res.setHeader('Content-Disposition', 'inline');
      } else {
        res.setHeader('Content-Type', 'application/octet-stream');
        const safeDownloadName = meta.originalName.replace(/["\\\r\n]/g, '_');
        res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
      }
      return fs.createReadStream(resolved).pipe(res);
    } catch {
      return res.status(500).send('Failed to stream file.');
    }
  });

  app.delete('/api/chat/public/:id', (req, res) => {
    try {
      const id = sanitizeId(req.params.id || '');
      const uid = sanitizeId(String(req.query.uid || ''));
      const db = loadServerDb();
      const target = db.publicMessages.find((m) => m.id === id);
      if (!target) return res.json({ ok: true });
      const adminSession = getAuthenticatedSession(req, db);
      const isModRole = Boolean(uid && (db.chatRoles[uid] === 'moderator' || db.chatRoles[uid] === 'admin'));
      const isAdminReq = Boolean(adminSession?.isAdmin || isModRole);
      if (!isAdminReq && (!uid || target.user_id !== uid)) {
        return res.status(403).json({ error: 'მხოლოდ საკუთარი შეტყობინების წაშლა შეგიძლია.' });
      }
      db.publicMessages = db.publicMessages.filter((m) => m.id !== id);
      if (db.chatSettings.pinnedMessageId === id) {
        db.chatSettings.pinnedMessageId = null;
      }
      if (target.file_path && db.chatFileMeta[target.file_path]) {
        const meta = db.chatFileMeta[target.file_path];
        const resolved = path.resolve(CHAT_FILES_DIR, meta.diskName);
        if (resolved.startsWith(CHAT_FILES_DIR + path.sep) && fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
        }
        delete db.chatFileMeta[target.file_path];
      }
      saveServerDb(db);
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ error: 'წაშლა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/chat/public/:id/react', (req, res) => {
    try {
      const id = sanitizeId(req.params.id || '');
      const { uid, emoji } = req.body as { uid?: string; emoji?: string };
      const cleanUid = sanitizeId(String(uid || ''));
      const cleanEmoji = String(emoji || '').trim().slice(0, 16);
      if (!id || !cleanUid || !cleanEmoji) {
        return res.status(400).json({ error: 'არასწორი რეაქციის მონაცემები.' });
      }
      const db = loadServerDb();
      const target = db.publicMessages.find((m) => m.id === id);
      if (!target) return res.status(404).json({ error: 'შეტყობინება ვერ მოიძებნა.' });
      const current = target.reactions && typeof target.reactions === 'object' ? { ...target.reactions } : {};
      const list = Array.isArray(current[cleanEmoji]) ? [...current[cleanEmoji]] : [];
      const existsIdx = list.indexOf(cleanUid);
      if (existsIdx >= 0) {
        list.splice(existsIdx, 1);
      } else {
        list.push(cleanUid);
      }
      if (list.length > 0) {
        current[cleanEmoji] = list;
      } else {
        delete current[cleanEmoji];
      }
      target.reactions = current;
      saveServerDb(db);
      return res.json({ message: target });
    } catch {
      return res.status(500).json({ error: 'რეაქციის შენახვა ვერ მოხერხდა.' });
    }
  });

  // =========================================================================
  // Private Direct Messages & Inbox APIs
  // =========================================================================
  app.get('/api/chat/dm/inbox', (req, res) => {
    try {
      const uid = sanitizeId(String(req.query.uid || ''));
      if (!uid) return res.json({ conversations: [], totalUnread: 0, recipients: [] });

      const db = loadServerDb();
      const convMap = new Map<
        string,
        {
          partnerUid: string;
          partnerName: string;
          partnerRole: 'student' | 'lecturer';
          partnerSubtitle?: string;
          partnerUpdatedAt?: string;
          lastMessage: string;
          lastAt: string;
          unreadCount: number;
        }
      >();

      const lecturerMap = new Map(db.lecturers.map((l) => [l.id, l]));

      const sortedMsgs = [...db.directMessages].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );

      for (const m of sortedMsgs) {
        if (m.fromUid !== uid && m.toUid !== uid) continue;
        const partnerUid = m.fromUid === uid ? m.toUid : m.fromUid;
        const partnerNameRaw = m.fromUid === uid ? m.toName : m.fromName;
        const lect = lecturerMap.get(partnerUid);
        const stud = db.students[partnerUid];
        const partnerName = lect?.name || stud?.name || partnerNameRaw;
        const partnerRole: 'student' | 'lecturer' = lect ? 'lecturer' : 'student';
        const partnerSubtitle = lect ? lect.subjectName : stud?.studentCode;

        if (!convMap.has(partnerUid)) {
          convMap.set(partnerUid, {
            partnerUid,
            partnerName,
            partnerRole,
            partnerSubtitle,
            partnerUpdatedAt: stud?.updatedAt || undefined,
            lastMessage: m.body,
            lastAt: m.createdAt,
            unreadCount: m.toUid === uid && !m.readAt ? 1 : 0,
          });
        } else if (m.toUid === uid && !m.readAt) {
          convMap.get(partnerUid)!.unreadCount += 1;
        }
      }

      const conversations = Array.from(convMap.values()).sort((a, b) =>
        b.lastAt.localeCompare(a.lastAt)
      );
      const totalUnread = conversations.reduce((acc, c) => acc + c.unreadCount, 0);

      // Build unified recipient picker (friends first, then directory students, then lecturers)
      const recipients: {
        uid: string;
        name: string;
        role: 'student' | 'lecturer';
        subtitle: string;
        updatedAt?: string;
      }[] = [];
      const seenUids = new Set<string>([uid]);

      (db.friendships[uid] || []).forEach((fid) => {
        const s = db.students[fid];
        if (s && !seenUids.has(s.uid)) {
          seenUids.add(s.uid);
          recipients.push({
            uid: s.uid,
            name: s.name,
            role: 'student',
            subtitle: `მეგობარი · ${s.studentCode}`,
            updatedAt: s.updatedAt,
          });
        }
      });

      Object.values(db.students).forEach((s) => {
        if (!seenUids.has(s.uid)) {
          seenUids.add(s.uid);
          recipients.push({
            uid: s.uid,
            name: s.name,
            role: 'student',
            subtitle: `${s.track === 'bssa' ? 'ბსსა' : 'აბიტურიენტი'} · ${s.studentCode}`,
            updatedAt: s.updatedAt,
          });
        }
      });

      db.lecturers.forEach((l) => {
        if (!seenUids.has(l.id)) {
          seenUids.add(l.id);
          recipients.push({
            uid: l.id,
            name: l.name,
            role: 'lecturer',
            subtitle: `ლექტორი · ${l.subjectName}`,
          });
        }
      });

      return res.json({ conversations, totalUnread, recipients });
    } catch {
      return res.status(500).json({ error: 'ინბოქსის ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.get('/api/chat/dm/thread', (req, res) => {
    try {
      const uid = sanitizeId(String(req.query.uid || ''));
      const partnerUid = sanitizeId(String(req.query.partnerUid || ''));
      if (!uid || !partnerUid) return res.json({ messages: [] });

      const db = loadServerDb();
      let dirty = false;
      const nowIso = new Date().toISOString();

      const thread = db.directMessages
        .filter(
          (m) =>
            (m.fromUid === uid && m.toUid === partnerUid) ||
            (m.fromUid === partnerUid && m.toUid === uid)
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      thread.forEach((m) => {
        if (m.toUid === uid && !m.readAt) {
          m.readAt = nowIso;
          dirty = true;
        }
      });
      if (dirty) saveServerDb(db);

      return res.json({ messages: thread });
    } catch {
      return res.status(500).json({ error: 'მიმოწერის ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/chat/dm/send', (req, res) => {
    try {
      const { fromUid, fromName, toUid, toName, body } = req.body as {
        fromUid?: string;
        fromName?: string;
        toUid?: string;
        toName?: string;
        body?: string;
      };
      const cleanFrom = sanitizeId(String(fromUid || ''));
      const cleanTo = sanitizeId(String(toUid || ''));
      const cleanBody = String(body || '').trim().slice(0, 2000);

      if (!cleanFrom || !cleanTo) {
        return res.status(400).json({ error: 'მიმღები ან გამგზავნი მითითებული არ არის.' });
      }
      if (cleanFrom === cleanTo) {
        return res.status(400).json({ error: 'საკუთარ თავს პირად შეტყობინებას ვერ გაუგზავნი.' });
      }
      if (!cleanBody) {
        return res.status(400).json({ error: 'შეტყობინების ტექსტი ცარიელია.' });
      }

      const db = loadServerDb();
      const lectTarget = db.lecturers.find((l) => l.id === cleanTo);
      const studTarget = db.students[cleanTo];

      const record: DirectMessageRecord = {
        id: 'dm_' + crypto.randomUUID(),
        fromUid: cleanFrom,
        fromName: String(fromName || db.students[cleanFrom]?.name || 'სტუდენტი').trim().slice(0, 80),
        toUid: cleanTo,
        toName: String(toName || lectTarget?.name || studTarget?.name || 'მომხმარებელი')
          .trim()
          .slice(0, 80),
        body: cleanBody,
        createdAt: new Date().toISOString(),
        readAt: null,
      };
      db.directMessages.push(record);
      if (db.directMessages.length > 2000) {
        db.directMessages = db.directMessages.slice(-2000);
      }
      saveServerDb(db);

      return res.json({ message: record });
    } catch {
      return res.status(500).json({ error: 'შეტყობინების გაგზავნა ვერ მოხერხდა.' });
    }
  });

  app.delete('/api/chat/dm/:id', (req, res) => {
    try {
      const id = sanitizeId(req.params.id || '');
      const uid = sanitizeId(String(req.query.uid || ''));
      const db = loadServerDb();
      const target = db.directMessages.find((m) => m.id === id);
      if (!target) return res.json({ ok: true });
      if (target.fromUid !== uid) {
        return res.status(403).json({ error: 'მხოლოდ საკუთარი შეტყობინების წაშლა შეგიძლია.' });
      }
      db.directMessages = db.directMessages.filter((m) => m.id !== id);
      saveServerDb(db);
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ error: 'შეტყობინების წაშლა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/chat/dm/:id/react', (req, res) => {
    try {
      const id = sanitizeId(req.params.id || '');
      const { uid, emoji } = req.body as { uid?: string; emoji?: string };
      const cleanUid = sanitizeId(String(uid || ''));
      const cleanEmoji = String(emoji || '').trim().slice(0, 16);
      if (!id || !cleanUid || !cleanEmoji) {
        return res.status(400).json({ error: 'არასწორი რეაქციის მონაცემები.' });
      }
      const db = loadServerDb();
      const target = db.directMessages.find((m) => m.id === id);
      if (!target) return res.status(404).json({ error: 'შეტყობინება ვერ მოიძებნა.' });
      const current = target.reactions && typeof target.reactions === 'object' ? { ...target.reactions } : {};
      const list = Array.isArray(current[cleanEmoji]) ? [...current[cleanEmoji]] : [];
      const existsIdx = list.indexOf(cleanUid);
      if (existsIdx >= 0) {
        list.splice(existsIdx, 1);
      } else {
        list.push(cleanUid);
      }
      if (list.length > 0) {
        current[cleanEmoji] = list;
      } else {
        delete current[cleanEmoji];
      }
      target.reactions = current;
      saveServerDb(db);
      return res.json({ message: target });
    } catch {
      return res.status(500).json({ error: 'რეაქციის შენახვა ვერ მოხერხდა.' });
    }
  });

  // =========================================================================
  // Lecturers Directory APIs
  // =========================================================================
  app.get('/api/lecturers', (_req, res) => {
    try {
      const db = loadServerDb();
      return res.json({ lecturers: db.lecturers });
    } catch {
      return res.status(500).json({ error: 'ლექტორების სიის ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/lecturers', (req, res) => {
    try {
      const db = loadServerDb();
      const adminSession = requireAdmin(req, res, db);
      if (!adminSession) return;
      const body = req.body as Partial<LecturerRecord>;
      const name = String(body.name || '').trim().slice(0, 90);
      const subjectName = String(body.subjectName || '').trim().slice(0, 120);
      if (!name || !subjectName) {
        return res.status(400).json({ error: 'ლექტორის სახელი და საგანი სავალდებულოა.' });
      }

      const item: LecturerRecord = {
        id: 'lect_' + crypto.randomUUID(),
        name,
        title: String(body.title || 'ლექტორი').trim().slice(0, 70),
        department: String(body.department || 'აკადემიური კათედრა').trim().slice(0, 90),
        subjectName,
        track:
          body.track === 'abiturient' || body.track === 'both' ? body.track : 'bssa',
        email: body.email ? String(body.email).trim().slice(0, 100) : undefined,
        officeHours: String(body.officeHours || 'შეთანხმებით').trim().slice(0, 80),
        roomOrLink: body.roomOrLink ? String(body.roomOrLink).trim().slice(0, 120) : undefined,
        bio: body.bio ? String(body.bio).trim().slice(0, 400) : undefined,
        ownerUid: adminSession.user.uid,
        builtin: false,
        createdAt: new Date().toISOString(),
      };
      db.lecturers = [item, ...db.lecturers];
      saveServerDb(db);
      return res.json({ lecturer: item });
    } catch {
      return res.status(500).json({ error: 'ლექტორის დამატება ვერ მოხერხდა.' });
    }
  });

  app.delete('/api/lecturers/:id', (req, res) => {
    try {
      const db = loadServerDb();
      if (!requireAdmin(req, res, db)) return;
      const id = sanitizeId(req.params.id || '');
      const target = db.lecturers.find((l) => l.id === id);
      if (!target) return res.json({ ok: true });
      if (target.builtin) {
        return res.status(403).json({ error: 'ძირითადი ლექტორის წაშლა შეუძლებელია.' });
      }
      db.lecturers = db.lecturers.filter((l) => l.id !== id);
      saveServerDb(db);
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ error: 'ლექტორის წაშლა ვერ მოხერხდა.' });
    }
  });

  // =========================================================================
  // Comment Sessions APIs (Quiz, Universities, Community Forum)
  // =========================================================================
  app.get('/api/comments', (req, res) => {
    try {
      const threadKey = String(req.query.threadKey || '').trim().slice(0, 140);
      const db = loadServerDb();
      const list = (db.comments || [])
        .filter((c) => !threadKey || c.threadKey === threadKey)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 120);
      return res.json({ comments: list });
    } catch {
      return res.status(500).json({ error: 'კომენტარების ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.post('/api/comments', (req, res) => {
    try {
      const {
        threadKey,
        authorUid,
        authorName,
        authorAvatar,
        authorUniversity,
        authorFaculty,
        body,
        parentId,
      } = req.body as Partial<CommentRecord>;
      const cleanThread = String(threadKey || 'general').trim().slice(0, 140) || 'general';
      const cleanUid = sanitizeId(String(authorUid || '')) || 'anon_' + crypto.randomUUID().slice(0, 8);
      const cleanBody = String(body || '').trim().slice(0, 1500);
      if (!cleanBody) {
        return res.status(400).json({ error: 'კომენტარის ტექსტი ცარიელია.' });
      }

      const db = loadServerDb();
      const ctrl = db.userControls[cleanUid];
      if (ctrl?.status === 'suspended' || ctrl?.status === 'muted') {
        return res.status(403).json({
          error:
            ctrl.status === 'suspended'
              ? 'ანგარიში დროებით შეჩერებულია ადმინისტრატორის მიერ.'
              : 'კომენტარების დატოვება შეზღუდულია ადმინისტრატორის მიერ.',
        });
      }

      const item: CommentRecord = {
        id: 'cmt_' + crypto.randomUUID(),
        threadKey: cleanThread,
        authorUid: cleanUid,
        authorName: String(authorName || 'სტუდენტი').trim().slice(0, 80) || 'სტუდენტი',
        authorAvatar:
          typeof authorAvatar === 'string' && authorAvatar.length < 400000 ? authorAvatar : undefined,
        authorUniversity: authorUniversity ? String(authorUniversity).trim().slice(0, 140) : undefined,
        authorFaculty: authorFaculty ? String(authorFaculty).trim().slice(0, 160) : undefined,
        body: cleanBody,
        likesCount: 0,
        likedBy: [],
        parentId: parentId ? sanitizeId(String(parentId)) : null,
        createdAt: new Date().toISOString(),
      };
      db.comments = [item, ...(db.comments || [])].slice(0, 1200);
      saveServerDb(db);
      return res.json({ comment: item });
    } catch {
      return res.status(500).json({ error: 'კომენტარის დამატება ვერ მოხერხდა.' });
    }
  });

  app.post('/api/comments/:id/like', (req, res) => {
    try {
      const id = sanitizeId(req.params.id || '');
      const uid = sanitizeId(String((req.body as { uid?: string })?.uid || ''));
      if (!id || !uid) return res.status(400).json({ error: 'არასწორი მოთხოვნა.' });
      const db = loadServerDb();
      const target = db.comments.find((c) => c.id === id);
      if (!target) return res.status(404).json({ error: 'კომენტარი ვერ მოიძებნა.' });
      const set = new Set(target.likedBy || []);
      if (set.has(uid)) set.delete(uid);
      else set.add(uid);
      target.likedBy = Array.from(set);
      target.likesCount = target.likedBy.length;
      saveServerDb(db);
      return res.json({ comment: target });
    } catch {
      return res.status(500).json({ error: 'მოწონება ვერ განახლდა.' });
    }
  });

  app.delete('/api/comments/:id', (req, res) => {
    try {
      const id = sanitizeId(req.params.id || '');
      const uid = sanitizeId(String(req.query.uid || ''));
      const db = loadServerDb();
      const target = db.comments.find((c) => c.id === id);
      if (!target) return res.json({ ok: true });
      const adminSession = getAuthenticatedSession(req, db);
      const isAdminReq = Boolean(adminSession?.isAdmin);
      if (!isAdminReq && (!uid || target.authorUid !== uid)) {
        return res.status(403).json({ error: 'წაშლა შეუძლია მხოლოდ ავტორს ან დეველოპერს.' });
      }
      db.comments = db.comments.filter((c) => c.id !== id);
      saveServerDb(db);
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ error: 'კომენტარის წაშლა ვერ მოხერხდა.' });
    }
  });

  // =========================================================================
  // Developer Analytics & Registered Users Control APIs (Admin Only)
  // =========================================================================
  function buildCombinedAdminUsers(db: ServerDbShape) {
    const map = new Map<string, any>();
    const codeToUid = new Map<string, string>();
    const emailToUid = new Map<string, string>();

    Object.values(db.students).forEach((s) => {
      const ctrl = db.userControls[s.uid];
      const codeKey = String(s.studentCode || '').trim().toUpperCase();
      const existingByCodeUid = codeKey.length >= 4 ? codeToUid.get(codeKey) : undefined;
      if (existingByCodeUid && map.has(existingByCodeUid)) {
        const prev = map.get(existingByCodeUid);
        const prevTs = Date.parse(prev.updatedAt || '') || 0;
        const curTs = Date.parse(s.updatedAt || '') || 0;
        if (curTs > prevTs || (s.xpPoints || 0) > (prev.xpPoints || 0)) {
          map.set(existingByCodeUid, {
            ...prev,
            name: s.name || prev.name,
            todayAnswered: Math.max(prev.todayAnswered || 0, s.todayAnswered || 0),
            xpPoints: Math.max(prev.xpPoints || 0, s.xpPoints || 0),
            updatedAt: curTs > prevTs ? s.updatedAt : prev.updatedAt,
          });
        }
        return;
      }
      map.set(s.uid, {
        uid: s.uid,
        studentCode: s.studentCode,
        name: s.name,
        handle: s.handle,
        email: '',
        track: s.track || 'bssa',
        universityId: s.universityId || '',
        universityName: s.universityName || '',
        facultyId: s.facultyId || '',
        facultyName: s.facultyName || '',
        todayAnswered: s.todayAnswered || 0,
        xpPoints: s.xpPoints || 0,
        accuracyPct: s.accuracyPct || 0,
        status: ctrl?.status || 'active',
        chatRole: db.chatRoles[s.uid] || 'student',
        reason: ctrl?.reason || '',
        updatedAt: s.updatedAt,
      });
      if (codeKey.length >= 4) codeToUid.set(codeKey, s.uid);
    });
    Object.values(db.bssaUsers).forEach((b) => {
      const codeKey = String(b.studentCode || '').trim().toUpperCase();
      const emailKey = String(b.email || '').trim().toLowerCase();
      const targetUid =
        (map.has(b.uid) && b.uid) ||
        (emailKey && emailToUid.get(emailKey)) ||
        (codeKey.length >= 4 ? codeToUid.get(codeKey) : undefined) ||
        b.uid;
      const existing = map.get(targetUid);
      const ctrl = db.userControls[b.uid] || db.userControls[targetUid];
      if (existing) {
        existing.email = b.email || existing.email;
        if (!existing.facultyName && b.faculty) existing.facultyName = b.faculty;
        if (emailKey) emailToUid.set(emailKey, targetUid);
      } else {
        map.set(b.uid, {
          uid: b.uid,
          studentCode: b.studentCode,
          name: b.name,
          handle: '@' + (b.name || 'student').toLowerCase().replace(/\s+/g, '_'),
          email: b.email || '',
          track: 'bssa',
          universityId: b.faculty ? 'bsma' : '',
          universityName: b.faculty ? 'ბათუმის სახელმწიფო საზღვაო აკადემია (ბსსა)' : '',
          facultyId: '',
          facultyName: b.faculty || '',
          todayAnswered: 0,
          xpPoints: 0,
          accuracyPct: 0,
          status: ctrl?.status || 'active',
          chatRole: db.chatRoles[b.uid] || 'student',
          reason: ctrl?.reason || '',
          updatedAt: b.createdAt,
        });
        if (emailKey) emailToUid.set(emailKey, b.uid);
        if (codeKey.length >= 4) codeToUid.set(codeKey, b.uid);
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      String(b.updatedAt).localeCompare(String(a.updatedAt))
    );
  }

  app.get('/api/admin/analytics', (req, res) => {
    const db = loadServerDb();
    if (!requireAdmin(req, res, db)) return;
    const users = buildCombinedAdminUsers(db);
    const todayPrefix = new Date().toISOString().slice(0, 10);

    const trackBreakdown: Record<'bssa' | 'abiturient' | 'personal', number> = {
      bssa: 0,
      abiturient: 0,
      personal: 0,
    };
    const uniCounts = new Map<string, number>();
    const facCounts = new Map<string, { name: string; universityName: string; count: number }>();

    let onlineUsersCount = 0;
    let activeTodayUsers = 0;
    let mutedUsers = 0;
    let suspendedUsers = 0;
    let totalQuestionsAnsweredToday = 0;
    const nowMs = Date.now();

    users.forEach((u) => {
      const t: 'bssa' | 'abiturient' | 'personal' =
        u.track === 'abiturient' || u.track === 'personal' ? u.track : 'bssa';
      trackBreakdown[t] += 1;
      if (u.status === 'muted') mutedUsers += 1;
      if (u.status === 'suspended') suspendedUsers += 1;
      const updatedMs = new Date(u.updatedAt || '').getTime();
      if (Number.isFinite(updatedMs) && nowMs - updatedMs <= 90_000) {
        onlineUsersCount += 1;
      }
      if (String(u.updatedAt || '').startsWith(todayPrefix) || u.todayAnswered > 0) {
        activeTodayUsers += 1;
      }
      totalQuestionsAnsweredToday += Number(u.todayAnswered) || 0;
      if (u.universityName) {
        uniCounts.set(u.universityName, (uniCounts.get(u.universityName) || 0) + 1);
      }
      if (u.facultyName) {
        const key = `${u.universityName || ''}::${u.facultyName}`;
        const prev = facCounts.get(key) || {
          name: u.facultyName,
          universityName: u.universityName || 'უნივერსიტეტი',
          count: 0,
        };
        prev.count += 1;
        facCounts.set(key, prev);
      }
    });

    const universityBreakdown = Array.from(uniCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    const facultyBreakdown = Array.from(facCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    return res.json({
      totalUsers: users.length,
      onlineUsersCount,
      activeTodayUsers,
      mutedUsers,
      suspendedUsers,
      totalQuestionsAnsweredToday,
      publicMessagesCount: db.publicMessages.length,
      directMessagesCount: db.directMessages.length,
      commentsCount: db.comments.length,
      libraryItemsCount: db.libraryItems.length,
      lecturersCount: db.lecturers.length,
      announcementsCount: db.announcements.length,
      trackBreakdown,
      universityBreakdown,
      facultyBreakdown,
      geminiStats: {
        totalRequests: geminiUsageStats.totalRequests,
        cacheHits: geminiUsageStats.cacheHits,
        keyCount: getGeminiApiKeys().length,
        fallbackCalls: geminiUsageStats.fallbackCalls,
      },
    });
  });

  app.get('/api/admin/users', (req, res) => {
    const db = loadServerDb();
    if (!requireAdmin(req, res, db)) return;
    return res.json({ users: buildCombinedAdminUsers(db) });
  });

  app.patch('/api/admin/users/:uid', (req, res) => {
    const db = loadServerDb();
    if (!requireAdmin(req, res, db)) return;
    const targetUid = sanitizeId(req.params.uid || '');
    if (!targetUid) return res.status(400).json({ error: 'არასწორი UID.' });

    const { status, chatRole, reason, track, universityId, universityName, facultyId, facultyName, name, resetStats } =
      req.body as {
        status?: 'active' | 'muted' | 'suspended';
        chatRole?: ServerChatRole;
        reason?: string;
        track?: 'bssa' | 'abiturient' | 'personal';
        universityId?: string;
        universityName?: string;
        facultyId?: string;
        facultyName?: string;
        name?: string;
        resetStats?: boolean;
      };

    if (status === 'active' || status === 'muted' || status === 'suspended') {
      db.userControls[targetUid] = {
        uid: targetUid,
        status,
        reason: reason ? String(reason).trim().slice(0, 200) : '',
        updatedAt: new Date().toISOString(),
      };
    }

    if (chatRole && ['admin', 'moderator', 'lecturer', 'vip', 'student'].includes(chatRole)) {
      if (chatRole === 'student') {
        delete db.chatRoles[targetUid];
      } else {
        db.chatRoles[targetUid] = chatRole;
      }
    }

    const stud = db.students[targetUid];
    if (stud) {
      if (track === 'bssa' || track === 'abiturient' || track === 'personal') stud.track = track;
      if (typeof name === 'string' && name.trim()) stud.name = name.trim().slice(0, 80);
      if (universityId !== undefined) stud.universityId = String(universityId).slice(0, 60);
      if (universityName !== undefined) stud.universityName = String(universityName).slice(0, 140);
      if (facultyId !== undefined) stud.facultyId = String(facultyId).slice(0, 80);
      if (facultyName !== undefined) stud.facultyName = String(facultyName).slice(0, 160);
      if (resetStats) {
        stud.todayAnswered = 0;
        stud.xpPoints = 0;
        stud.accuracyPct = 0;
      }
      stud.updatedAt = new Date().toISOString();
    }

    saveServerDb(db);
    const updatedUser = buildCombinedAdminUsers(db).find((u) => u.uid === targetUid) || null;
    return res.json({ ok: true, user: updatedUser });
  });

  app.delete('/api/admin/users/:uid', (req, res) => {
    const db = loadServerDb();
    if (!requireAdmin(req, res, db)) return;
    const targetUid = sanitizeId(req.params.uid || '');
    if (!targetUid) return res.status(400).json({ error: 'არასწორი UID.' });

    delete db.students[targetUid];
    delete db.userControls[targetUid];
    delete db.friendships[targetUid];
    Object.keys(db.friendships).forEach((k) => {
      db.friendships[k] = (db.friendships[k] || []).filter((fid) => fid !== targetUid);
    });
    db.friendRequests = db.friendRequests.filter(
      (r) => r.fromUid !== targetUid && r.toUid !== targetUid
    );
    Object.keys(db.bssaUsers).forEach((key) => {
      if (db.bssaUsers[key]?.uid === targetUid) {
        delete db.bssaUsers[key];
      }
    });
    saveServerDb(db);
    return res.json({ ok: true });
  });

  // =========================================================================
  // Study Media Upload & Streaming (Audio Listening + Material Images)
  // =========================================================================
  const ALLOWED_STUDY_MEDIA_MIMES = new Set([
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/ogg',
    'audio/mp4',
    'audio/x-m4a',
    'audio/m4a',
    'audio/aac',
    'audio/webm',
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
  ]);

  app.post('/api/media/study/upload', (req, res) => {
    try {
      if (!hasMutationCsrfCheck(req)) {
        return res.status(403).json({ error: 'არავალიდური მოთხოვნის წყარო.' });
      }
      const dbCheck = loadServerDb();
      const authSession = getAuthenticatedSession(req, dbCheck);
      if (authSession && dbCheck.userControls[authSession.user.uid]?.status === 'suspended') {
        return res.status(403).json({ error: 'ანგარიში დროებით შეზღუდულია.' });
      }
      const { fileName, mimeType, dataBase64 } = req.body as {
        fileName?: string;
        mimeType?: string;
        dataBase64?: string;
      };
      const cleanName = path.basename(String(fileName || 'media.bin')).slice(0, 140);
      let lowerMime = String(mimeType || '').trim().toLowerCase();
      if (!lowerMime && typeof dataBase64 === 'string' && dataBase64.startsWith('data:')) {
        const m = dataBase64.match(/^data:([^;]+);/i);
        if (m) lowerMime = m[1].toLowerCase();
      }
      if (!ALLOWED_STUDY_MEDIA_MIMES.has(lowerMime)) {
        return res.status(400).json({
          error: 'მხარდაჭერილია მხოლოდ აუდიო (MP3/WAV/OGG/M4A/WEBM) და სურათის (PNG/JPG/WEBP/GIF) ფორმატები.',
        });
      }
      if (!dataBase64 || typeof dataBase64 !== 'string') {
        return res.status(400).json({ error: 'ფაილის მონაცემები ცარიელია.' });
      }
      const cleanB64 = dataBase64.includes('base64,')
        ? dataBase64.split('base64,')[1] || ''
        : dataBase64.trim();
      const buf = Buffer.from(cleanB64, 'base64');
      if (buf.length === 0 || buf.length > 20 * 1024 * 1024) {
        return res.status(400).json({ error: 'ფაილის ზომა უნდა იყოს 20MB-მდე.' });
      }

      const fileId = 'smed_' + crypto.randomUUID();
      const diskName = `${fileId}.bin`;
      const resolved = path.resolve(STUDY_MEDIA_DIR, diskName);
      if (!resolved.startsWith(STUDY_MEDIA_DIR + path.sep)) {
        return res.status(400).json({ error: 'არავალიდური ფაილის გზა.' });
      }
      ensureDataDirs();
      fs.writeFileSync(resolved, buf);

      const db = loadServerDb();
      db.studyMediaMeta[fileId] = {
        id: fileId,
        diskName,
        originalName: cleanName,
        mimeType: lowerMime === 'image/jpg' ? 'image/jpeg' : lowerMime === 'audio/mp3' ? 'audio/mpeg' : lowerMime,
        size: buf.length,
        createdAt: new Date().toISOString(),
      };
      saveServerDb(db);

      return res.json({
        ok: true,
        fileId,
        url: `/api/media/study/${fileId}`,
        fileName: cleanName,
        mimeType: db.studyMediaMeta[fileId].mimeType,
        size: buf.length,
      });
    } catch {
      return res.status(500).json({ error: 'მედია ფაილის ატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.get('/api/media/study/:fileId', (req, res) => {
    try {
      const fileId = sanitizeId(req.params.fileId || '');
      if (!fileId) return res.status(404).send('Media not found.');
      const db = loadServerDb();
      const meta = db.studyMediaMeta[fileId];
      if (!meta) return res.status(404).send('Media not found.');
      const resolved = path.resolve(STUDY_MEDIA_DIR, meta.diskName);
      if (!resolved.startsWith(STUDY_MEDIA_DIR + path.sep) || !fs.existsSync(resolved)) {
        return res.status(404).send('Media not found.');
      }

      const stat = fs.statSync(resolved);
      const total = stat.size;
      const mime = ALLOWED_STUDY_MEDIA_MIMES.has((meta.mimeType || '').toLowerCase())
        ? meta.mimeType
        : 'application/octet-stream';

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Content-Type', mime);

      const range = req.headers.range;
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0] || '0', 10);
        const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
        if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
          return res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        }
        const safeEnd = Math.min(end, total - 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${safeEnd}/${total}`);
        res.setHeader('Content-Length', String(safeEnd - start + 1));
        return fs.createReadStream(resolved, { start, end: safeEnd }).pipe(res);
      }

      res.setHeader('Content-Length', String(total));
      return fs.createReadStream(resolved).pipe(res);
    } catch {
      return res.status(500).send('Failed to stream study media.');
    }
  });

  // =========================================================================
  // Live Visual Site Config APIs (Public Read, Admin Write)
  // =========================================================================
  function sanitizeSiteUrl(raw: unknown): string {
    const s = String(raw || '').trim().slice(0, 500);
    if (!s) return '';
    if (s.startsWith('/') && !s.startsWith('//')) return s;
    try {
      const u = new URL(s);
      if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    } catch {
      // ignore invalid URL
    }
    return '';
  }

  app.get('/api/site-config', (_req, res) => {
    try {
      const db = loadServerDb();
      return res.json({ siteConfig: db.siteConfig || null });
    } catch {
      return res.status(500).json({ error: 'საიტის კონფიგურაციის ჩატვირთვა ვერ მოხერხდა.' });
    }
  });

  app.put('/api/site-config', (req, res) => {
    try {
      const db = loadServerDb();
      if (!requireAdmin(req, res, db)) return;
      const raw = (req.body?.siteConfig ?? req.body) as Record<string, unknown>;
      if (!raw || typeof raw !== 'object') {
        return res.status(400).json({ error: 'არავალიდური კონფიგურაცია.' });
      }

      const hiddenViews = Array.isArray(raw.hiddenViews)
        ? raw.hiddenViews.map((v) => String(v).trim().slice(0, 40)).filter(Boolean)
        : [];
      const navOrder = Array.isArray(raw.navOrder)
        ? raw.navOrder.map((v) => String(v).trim().slice(0, 40)).filter(Boolean)
        : [];
      const navLabels: Record<string, string> = {};
      if (raw.navLabels && typeof raw.navLabels === 'object') {
        Object.entries(raw.navLabels as Record<string, unknown>).forEach(([k, v]) => {
          const cleanK = String(k).trim().slice(0, 40);
          const cleanV = String(v || '').trim().slice(0, 60);
          if (cleanK && cleanV) navLabels[cleanK] = cleanV;
        });
      }
      const customButtons = Array.isArray(raw.customButtons)
        ? raw.customButtons
            .slice(0, 24)
            .map((b: any) => {
              const actionType =
                b?.actionType === 'url' ? 'url' : b?.actionType === 'page' ? 'page' : 'view';
              const targetUrl = actionType === 'url' ? sanitizeSiteUrl(b?.targetUrl) : '';
              return {
                id: String(b?.id || 'btn_' + crypto.randomUUID().slice(0, 8)).slice(0, 48),
                label: String(b?.label || 'ღილაკი').trim().slice(0, 48),
                icon: String(b?.icon || '✨').trim().slice(0, 8),
                color: String(b?.color || '').trim().slice(0, 24),
                placement:
                  b?.placement === 'header' || b?.placement === 'sidebar'
                    ? b.placement
                    : 'dashboard',
                actionType,
                targetView: actionType === 'view' ? String(b?.targetView || 'dashboard').slice(0, 40) : undefined,
                targetUrl: actionType === 'url' && targetUrl ? targetUrl : undefined,
                targetPageId:
                  actionType === 'page' && b?.targetPageId
                    ? sanitizeId(String(b.targetPageId)).slice(0, 48)
                    : undefined,
              };
            })
            .filter(
              (b) =>
                b.label &&
                (b.actionType === 'view' ||
                  (b.actionType === 'url' && b.targetUrl) ||
                  (b.actionType === 'page' && b.targetPageId))
            )
        : [];

      const ALLOWED_WIDGET_KINDS = new Set([
        'chart',
        'note',
        'countdown',
        'checklist',
        'links',
        'embed',
      ]);

      const dashboardWidgets = Array.isArray(raw.dashboardWidgets)
        ? raw.dashboardWidgets.slice(0, 18).map((w: any) => {
            const kind = ALLOWED_WIDGET_KINDS.has(w?.kind) ? w.kind : 'chart';
            const rawChartPts =
              kind === 'chart' && w?.chart && typeof w.chart === 'object'
                ? Array.isArray(w.chart.data)
                  ? w.chart.data
                  : Array.isArray(w.chart.points)
                  ? w.chart.points
                  : []
                : [];
            return {
              id: String(w?.id || 'w_' + crypto.randomUUID().slice(0, 8)).slice(0, 48),
              kind,
              title: String(w?.title || 'ბლოკი').trim().slice(0, 100),
              subtitle: w?.subtitle ? String(w.subtitle).trim().slice(0, 160) : undefined,
              body: w?.body ? String(w.body).trim().slice(0, 2000) : undefined,
              accentColor: w?.accentColor ? String(w.accentColor).trim().slice(0, 24) : undefined,
              targetDate:
                kind === 'countdown' && w?.targetDate
                  ? String(w.targetDate).trim().slice(0, 40)
                  : undefined,
              checklistItems:
                kind === 'checklist' && Array.isArray(w?.checklistItems)
                  ? w.checklistItems
                      .slice(0, 20)
                      .map((item: any, idx: number) => ({
                        id: String(item?.id || `chk_${idx}`).slice(0, 40),
                        text: String(item?.text || '').trim().slice(0, 140),
                        done: Boolean(item?.done),
                      }))
                      .filter((item: any) => item.text)
                  : undefined,
              linkItems:
                kind === 'links' && Array.isArray(w?.linkItems)
                  ? w.linkItems
                      .slice(0, 16)
                      .map((lnk: any, idx: number) => {
                        const safeUrl = sanitizeSiteUrl(lnk?.url);
                        if (!safeUrl) return null;
                        return {
                          id: String(lnk?.id || `lnk_${idx}`).slice(0, 40),
                          label: String(lnk?.label || 'რესურსი').trim().slice(0, 80),
                          url: safeUrl,
                          icon: lnk?.icon ? String(lnk.icon).trim().slice(0, 8) : undefined,
                        };
                      })
                      .filter(Boolean)
                  : undefined,
              embedUrl:
                kind === 'embed' && w?.embedUrl ? sanitizeSiteUrl(w.embedUrl) || undefined : undefined,
              chart:
                kind === 'chart' && w?.chart && typeof w.chart === 'object'
                  ? {
                      id: String(w.chart.id || 'ch_' + crypto.randomUUID().slice(0, 8)).slice(0, 48),
                      title: String(w.chart.title || w?.title || 'დიაგრამა').trim().slice(0, 100),
                      type: ['pie', 'donut', 'bar', 'line', 'area'].includes(w.chart.type)
                        ? w.chart.type
                        : 'bar',
                      unit: w.chart.unit ? String(w.chart.unit).trim().slice(0, 16) : undefined,
                      data: rawChartPts.slice(0, 20).map((p: any, idx: number) => ({
                        label: String(p?.label || `პუნქტი ${idx + 1}`).trim().slice(0, 40),
                        value: Number(p?.value) || 0,
                        color: p?.color ? String(p.color).trim().slice(0, 24) : '#38bdf8',
                      })),
                    }
                  : undefined,
            };
          })
        : [];

      const textOverrides: Record<string, string> = {};
      if (raw.textOverrides && typeof raw.textOverrides === 'object') {
        Object.entries(raw.textOverrides as Record<string, unknown>).forEach(([k, v]) => {
          const cleanK = String(k).trim().slice(0, 60);
          const cleanV = String(v || '').trim().slice(0, 240);
          if (cleanK && cleanV) textOverrides[cleanK] = cleanV;
        });
      }

      const inlineElements: Record<string, Record<string, unknown>> = {};
      if (raw.inlineElements && typeof raw.inlineElements === 'object') {
        Object.entries(raw.inlineElements as Record<string, any>)
          .slice(0, 120)
          .forEach(([k, v]) => {
            const cleanK = sanitizeId(String(k));
            if (!cleanK || !v || typeof v !== 'object') return;
            const entry: Record<string, unknown> = {};
            if (typeof v.text === 'string' && v.text.trim()) entry.text = v.text.trim().slice(0, 400);
            if (typeof v.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.color.trim())) entry.color = v.color.trim();
            if (typeof v.bg === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.bg.trim())) entry.bg = v.bg.trim();
            if (typeof v.borderColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.borderColor.trim())) {
              entry.borderColor = v.borderColor.trim();
            }
            if (typeof v.fontSizePx === 'number' && v.fontSizePx >= 10 && v.fontSizePx <= 48) {
              entry.fontSizePx = Math.round(v.fontSizePx);
            }
            if (typeof v.paddingPx === 'number' && v.paddingPx >= 0 && v.paddingPx <= 40) {
              entry.paddingPx = Math.round(v.paddingPx);
            }
            if (typeof v.fontWeight === 'number' && v.fontWeight >= 400 && v.fontWeight <= 900) {
              entry.fontWeight = Math.round(v.fontWeight);
            }
            if (typeof v.radiusPx === 'number' && v.radiusPx >= 0 && v.radiusPx <= 28) {
              entry.radiusPx = Math.round(v.radiusPx);
            }
            if (typeof v.hidden === 'boolean') entry.hidden = v.hidden;
            if (Object.keys(entry).length > 0) inlineElements[cleanK] = entry;
          });
      }

      const customPages = Array.isArray(raw.customPages)
        ? raw.customPages
            .slice(0, 20)
            .map((p: any) => ({
              id: sanitizeId(String(p?.id || 'page_' + crypto.randomUUID().slice(0, 8))).slice(0, 48),
              title: String(p?.title || 'ახალი გვერდი').trim().slice(0, 80),
              subtitle: p?.subtitle ? String(p.subtitle).trim().slice(0, 160) : undefined,
              icon: String(p?.icon || '📄').trim().slice(0, 8),
              placement:
                p?.placement === 'header' || p?.placement === 'hidden' ? p.placement : 'sidebar',
              body: String(p?.body || '').trim().slice(0, 8000),
              links: Array.isArray(p?.links)
                ? p.links
                    .slice(0, 16)
                    .map((lnk: any, idx: number) => {
                      const safeUrl = sanitizeSiteUrl(lnk?.url);
                      if (!safeUrl) return null;
                      return {
                        id: String(lnk?.id || `pl_${idx}`).slice(0, 40),
                        label: String(lnk?.label || 'ბმული').trim().slice(0, 80),
                        url: safeUrl,
                      };
                    })
                    .filter(Boolean)
                : undefined,
              checklistItems: Array.isArray(p?.checklistItems)
                ? p.checklistItems
                    .slice(0, 20)
                    .map((chk: any, idx: number) => ({
                      id: String(chk?.id || `pc_${idx}`).slice(0, 40),
                      text: String(chk?.text || '').trim().slice(0, 140),
                      done: Boolean(chk?.done),
                    }))
                    .filter((c: any) => c.text)
                : undefined,
              visible: p?.visible !== false,
              updatedAt: new Date().toISOString(),
            }))
            .filter((p) => p.id && p.title)
        : [];

      const rawAnn = raw.announcementBar as any;
      const announcementBar =
        rawAnn && typeof rawAnn === 'object'
          ? {
              enabled: Boolean(rawAnn.enabled),
              text: String(rawAnn.text || '').trim().slice(0, 260),
              linkUrl: rawAnn.linkUrl ? sanitizeSiteUrl(rawAnn.linkUrl) || undefined : undefined,
              tone:
                rawAnn.tone === 'ok' || rawAnn.tone === 'warn' ? rawAnn.tone : 'accent',
            }
          : { enabled: false, text: '', tone: 'accent' };

      const rawRadius = Number(raw.cardRadiusPx);
      const cardRadiusPx =
        Number.isFinite(rawRadius) && rawRadius >= 4 && rawRadius <= 28
          ? Math.round(rawRadius)
          : undefined;

      const fontStyle =
        raw.fontStyle === 'serif' || raw.fontStyle === 'sans' || raw.fontStyle === 'institutional'
          ? raw.fontStyle
          : 'institutional';

      const sanitizedConfig = {
        brandTitle: raw.brandTitle ? String(raw.brandTitle).trim().slice(0, 80) : undefined,
        brandSubtitle: raw.brandSubtitle ? String(raw.brandSubtitle).trim().slice(0, 120) : undefined,
        welcomeHeadline: raw.welcomeHeadline
          ? String(raw.welcomeHeadline).trim().slice(0, 160)
          : undefined,
        welcomeSubheadline: raw.welcomeSubheadline
          ? String(raw.welcomeSubheadline).trim().slice(0, 400)
          : undefined,
        welcomeBannerTitle: raw.welcomeBannerTitle
          ? String(raw.welcomeBannerTitle).trim().slice(0, 120)
          : undefined,
        welcomeBannerBody: raw.welcomeBannerBody
          ? String(raw.welcomeBannerBody).trim().slice(0, 500)
          : undefined,
        footerText: raw.footerText ? String(raw.footerText).trim().slice(0, 320) : undefined,
        customAccentColor:
          typeof raw.customAccentColor === 'string' &&
          /^#[0-9a-fA-F]{3,8}$/.test(raw.customAccentColor.trim())
            ? raw.customAccentColor.trim()
            : undefined,
        cardRadiusPx,
        fontStyle,
        govStrictLook: Boolean(raw.govStrictLook),
        textOverrides,
        inlineElements,
        hiddenViews,
        navLabels,
        navOrder,
        customButtons,
        dashboardWidgets,
        customPages,
        announcementBar,
        updatedAt: new Date().toISOString(),
      };

      db.siteConfig = sanitizedConfig;
      saveServerDb(db);
      return res.json({ ok: true, siteConfig: sanitizedConfig });
    } catch {
      return res.status(500).json({ error: 'საიტის კონფიგურაციის შენახვა ვერ მოხერხდა.' });
    }
  });

  app.get(['/auth/callback', '/auth/callback/'], (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(`<!doctype html>
<html lang="ka">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ავტორიზაცია — ერთიანი საგამოცდო პლატფორმა</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0f131a;
      color: #f1f5f9;
      font-family: "Noto Sans Georgian", system-ui, -apple-system, sans-serif;
      padding: 24px;
      text-align: center;
    }
    .box {
      max-width: 380px;
      background: #181e29;
      border: 1px solid #2e394d;
      border-radius: 16px;
      padding: 24px;
    }
    h1 { margin: 0 0 8px; font-size: 18px; }
    p { margin: 0; font-size: 13px; color: #94a3b8; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="box">
    <h1>ავტორიზაცია დასრულდა</h1>
    <p id="status">მიმდინარეობს პლატფორმაზე დაბრუნება...</p>
  </div>
  <script>
    (function () {
      var search = window.location.search || '';
      var hash = window.location.hash || '';
      var href = window.location.href || '';
      if (window.opener && !window.opener.closed) {
        try {
          window.opener.postMessage(
            { type: 'EP_OAUTH_CALLBACK', search: search, hash: hash, href: href },
            '*'
          );
        } catch (e) {}
        setTimeout(function () {
          try { window.close(); } catch (e) {}
        }, 350);
      } else {
        window.location.replace('/' + search + hash);
      }
    })();
  </script>
</body>
</html>`);
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    const viteReadyPromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
          },
          appType: 'spa',
        })
      )
      .catch((err) => {
        console.error('Failed to initialize Vite dev middleware:', err);
        throw err;
      });

    app.use(async (req, res, next) => {
      try {
        const vite = await viteReadyPromise;
        return vite.middlewares(req, res, next);
      } catch (err) {
        return next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

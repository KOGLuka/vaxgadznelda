import type { SupabaseClient } from '@supabase/supabase-js';

export type MemeCategory = 'right' | 'wrong' | 'any';
export type MemeSource = 'supabase' | 'link' | 'idb' | 'r2';

export interface MemeEntry {
  id: string;
  name: string;
  category: MemeCategory;
  url: string;
  source: MemeSource;
  path?: string;
  createdAt?: string;
}

const IDB_NAME = 'study_platform_memes_v1';
const IDB_STORE = 'videos';
const IDB_VERSION = 1;
const LINKS_LOCAL_KEY = 'study_meme_links_v1';
const SUPABASE_LINKS_PATH = 'memes/links.json';
const MAX_SUPABASE_MEME_BYTES = 45 * 1024 * 1024; // 45MB safe limit for Supabase Free Tier (50MB object cap)

interface StoredIdbMemeRecord {
  id: string;
  name: string;
  category: MemeCategory;
  mime: string;
  blob: Blob;
  createdAt: string;
}

export function sanitizeMemeVideoUrl(raw: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (!isHttps && !isLocalHttp) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isSupportedVideoFile(file: File): boolean {
  return (
    file.type.startsWith('video/') ||
    file.type === 'image/gif' ||
    /\.(mp4|webm|mov|m4v|mkv|avi|gif)$/i.test(file.name)
  );
}

export function detectMemeCategory(name: string, explicit?: MemeCategory): MemeCategory {
  if (explicit && explicit !== 'any') return explicit;
  const n = (name || '').toLowerCase();
  if (n.includes('wrong') || n.includes('bad') || n.includes('fail') || n.includes('araswori')) {
    return 'wrong';
  }
  if (n.includes('right') || n.includes('good') || n.includes('win') || n.includes('swori')) {
    return 'right';
  }
  return explicit || 'any';
}

function sanitizeFilename(name: string): string {
  const cleaned = String(name || 'meme.mp4')
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
  return cleaned || `meme_${Date.now()}.mp4`;
}

// ---------------------------------------------------------------------------
// 1. IndexedDB Persistent Local Video Storage (Free, Offline, Survives Reload)
// ---------------------------------------------------------------------------
function openMemesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB მიუწვდომელია'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB ვერ გაიხსნა'));
  });
}

export async function saveLocalMemesToIdb(
  files: File[],
  forcedCategory?: MemeCategory
): Promise<MemeEntry[]> {
  const valid = files.filter(isSupportedVideoFile);
  if (!valid.length) return [];

  const db = await openMemesDb();
  const saved: MemeEntry[] = [];

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);

    valid.forEach((f, idx) => {
      const id = `idb_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
      const category = detectMemeCategory(f.name, forcedCategory);
      const createdAt = new Date().toISOString();
      const record: StoredIdbMemeRecord = {
        id,
        name: f.name,
        category,
        mime: f.type || 'video/mp4',
        blob: f,
        createdAt,
      };
      store.put(record);
      saved.push({
        id,
        name: f.name,
        category,
        url: URL.createObjectURL(f),
        source: 'idb',
        createdAt,
      });
    });

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('ვიდეოების შენახვა ვერ მოხერხდა'));
  });

  db.close();
  return saved;
}

export async function loadLocalMemesFromIdb(): Promise<MemeEntry[]> {
  try {
    const db = await openMemesDb();
    const records = await new Promise<StoredIdbMemeRecord[]>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error || new Error('წაკითხვა ვერ მოხერხდა'));
    });
    db.close();

    return records
      .filter((r) => r && r.blob)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category === 'right' || r.category === 'wrong' ? r.category : 'any',
        url: URL.createObjectURL(r.blob),
        source: 'idb' as const,
        createdAt: r.createdAt,
      }));
  } catch {
    return [];
  }
}

export async function deleteLocalMemeFromIdb(id: string): Promise<void> {
  try {
    const db = await openMemesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// 2. Direct HTTPS Video Links (Free CDN / Catbox / GitHub Raw / Dropbox)
// ---------------------------------------------------------------------------
function readLocalMemeLinks(): MemeEntry[] {
  try {
    const raw = localStorage.getItem(LINKS_LOCAL_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const out: MemeEntry[] = [];
    arr.forEach((item: any) => {
      const safeUrl = sanitizeMemeVideoUrl(item?.url || '');
      if (!safeUrl) return;
      out.push({
        id: String(item.id || `lnk_${Math.random().toString(36).slice(2, 8)}`),
        name: String(item.name || 'ვიდეო ბმული').slice(0, 120),
        category:
          item.category === 'right' || item.category === 'wrong' ? item.category : 'any',
        url: safeUrl,
        source: 'link',
        createdAt: String(item.createdAt || ''),
      });
    });
    return out;
  } catch {
    return [];
  }
}

function writeLocalMemeLinks(items: MemeEntry[]): void {
  try {
    localStorage.setItem(LINKS_LOCAL_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

async function fetchSupabaseLinksManifest(sb: SupabaseClient | null): Promise<MemeEntry[]> {
  if (!sb) return [];
  try {
    const { data, error } = await sb.storage.from('chat').download(SUPABASE_LINKS_PATH);
    if (error || !data) return [];
    const text = await data.text();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return [];
    const out: MemeEntry[] = [];
    parsed.forEach((item: any) => {
      const safeUrl = sanitizeMemeVideoUrl(item?.url || '');
      if (!safeUrl) return;
      out.push({
        id: String(item.id || `lnk_${Math.random().toString(36).slice(2, 8)}`),
        name: String(item.name || 'ვიდეო ბმული').slice(0, 120),
        category:
          item.category === 'right' || item.category === 'wrong' ? item.category : 'any',
        url: safeUrl,
        source: 'link',
        createdAt: String(item.createdAt || ''),
      });
    });
    return out;
  } catch {
    return [];
  }
}

async function saveSupabaseLinksManifest(
  sb: SupabaseClient | null,
  links: MemeEntry[]
): Promise<boolean> {
  if (!sb) return false;
  try {
    const blob = new Blob([JSON.stringify(links, null, 2)], { type: 'application/json' });
    const res = await sb.storage.from('chat').upload(SUPABASE_LINKS_PATH, blob, {
      contentType: 'application/json',
      upsert: true,
      cacheControl: '0',
    });
    return !res.error;
  } catch {
    return false;
  }
}

export async function addMemeLinkEntry(
  sb: SupabaseClient | null,
  rawUrl: string,
  title: string,
  category: MemeCategory
): Promise<{ ok: boolean; entry?: MemeEntry; cloudSaved?: boolean; error?: string }> {
  const safeUrl = sanitizeMemeVideoUrl(rawUrl);
  if (!safeUrl) {
    return {
      ok: false,
      error: 'მიუთითე სწორი HTTPS ვიდეო ბმული (მაგ: https://files.catbox.moe/video.mp4).',
    };
  }

  let derivedName = title.trim();
  if (!derivedName) {
    try {
      const u = new URL(safeUrl);
      const lastSeg = u.pathname.split('/').filter(Boolean).pop() || 'ვიდეო ბმული';
      derivedName = decodeURIComponent(lastSeg);
    } catch {
      derivedName = 'ვიდეო ბმული';
    }
  }

  const entry: MemeEntry = {
    id: `lnk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: derivedName.slice(0, 120),
    category,
    url: safeUrl,
    source: 'link',
    createdAt: new Date().toISOString(),
  };

  const cloudLinks = await fetchSupabaseLinksManifest(sb);
  const localLinks = readLocalMemeLinks();
  const merged = new Map<string, MemeEntry>();
  [...cloudLinks, ...localLinks].forEach((x) => merged.set(x.url, x));
  merged.set(entry.url, entry);

  const nextList = Array.from(merged.values());
  writeLocalMemeLinks(nextList);
  const cloudSaved = await saveSupabaseLinksManifest(sb, nextList);

  return { ok: true, entry, cloudSaved };
}

// ---------------------------------------------------------------------------
// 3. Free Shared Cloud Memes via Supabase Storage ('chat' public bucket)
// ---------------------------------------------------------------------------
export async function uploadMemeToSupabaseStorage(
  sb: SupabaseClient | null,
  file: File,
  category: MemeCategory
): Promise<{ ok: boolean; entry?: MemeEntry; error?: string }> {
  if (!sb) {
    return { ok: false, error: 'Supabase არ არის კონფიგურირებული.' };
  }
  if (!isSupportedVideoFile(file)) {
    return { ok: false, error: 'აირჩიე ვიდეო ფაილი (MP4, WebM, MOV, MKV ან GIF).' };
  }
  if (file.size > MAX_SUPABASE_MEME_BYTES) {
    return { ok: false, error: 'ფაილი 45MB-ზე დიდია (Supabase უფასო გეგმის ლიმიტი).' };
  }

  const safeName = sanitizeFilename(file.name);
  const folder = category === 'right' || category === 'wrong' ? category : 'any';
  const path = `memes/${folder}/${Date.now()}_${safeName}`;

  try {
    const up = await sb.storage.from('chat').upload(path, file, {
      contentType: file.type || 'video/mp4',
      cacheControl: '3600',
      upsert: true,
    });

    if (up.error) {
      return {
        ok: false,
        error: up.error.message || 'Supabase Storage-ზე ატვირთვა ვერ მოხერხდა.',
      };
    }

    const pub = sb.storage.from('chat').getPublicUrl(path);
    const url = pub?.data?.publicUrl;
    if (!url) {
      return { ok: false, error: 'ატვირთული ფაილის საჯარო ბმული ვერ მიიღო.' };
    }

    return {
      ok: true,
      entry: {
        id: `sb_${path}`,
        name: file.name,
        category: folder,
        url,
        source: 'supabase',
        path,
        createdAt: new Date().toISOString(),
      },
    };
  } catch {
    return { ok: false, error: 'Supabase-თან კავშირის შეცდომა.' };
  }
}

export async function loadFreeCloudMemes(sb: SupabaseClient | null): Promise<{
  entries: MemeEntry[];
  all: string[];
  right: string[];
  wrong: string[];
}> {
  const entries: MemeEntry[] = [];

  if (sb) {
    const categories: MemeCategory[] = ['right', 'wrong', 'any'];
    const listResults = await Promise.all(
      categories.map(async (cat) => {
        try {
          const { data, error } = await sb.storage.from('chat').list(`memes/${cat}`, {
            limit: 100,
            sortBy: { column: 'created_at', order: 'desc' },
          });
          if (error || !Array.isArray(data)) return [];
          return data
            .filter((obj) => obj && obj.name && !obj.name.startsWith('.') && obj.id)
            .map((obj) => {
              const path = `memes/${cat}/${obj.name}`;
              const pub = sb.storage.from('chat').getPublicUrl(path);
              return {
                id: `sb_${path}`,
                name: obj.name.replace(/^\d+_/, ''),
                category: cat,
                url: pub.data.publicUrl,
                source: 'supabase' as const,
                path,
                createdAt: obj.created_at || '',
              };
            })
            .filter((x) => Boolean(x.url));
        } catch {
          return [];
        }
      })
    );

    listResults.forEach((group) => entries.push(...group));
  }

  const [cloudLinks, localLinks] = await Promise.all([
    fetchSupabaseLinksManifest(sb),
    Promise.resolve(readLocalMemeLinks()),
  ]);

  const seenLinks = new Set<string>();
  [...cloudLinks, ...localLinks].forEach((lnk) => {
    if (!seenLinks.has(lnk.url)) {
      seenLinks.add(lnk.url);
      entries.push(lnk);
    }
  });

  const all: string[] = [];
  const right: string[] = [];
  const wrong: string[] = [];

  entries.forEach((e) => {
    if (!e.url) return;
    if (!all.includes(e.url)) all.push(e.url);
    if (e.category === 'right' && !right.includes(e.url)) right.push(e.url);
    if (e.category === 'wrong' && !wrong.includes(e.url)) wrong.push(e.url);
  });

  return { entries, all, right, wrong };
}

export async function deleteFreeCloudMeme(
  sb: SupabaseClient | null,
  entry: MemeEntry
): Promise<boolean> {
  if (entry.source === 'idb') {
    await deleteLocalMemeFromIdb(entry.id);
    return true;
  }

  if (entry.source === 'supabase' && entry.path && sb) {
    try {
      const res = await sb.storage.from('chat').remove([entry.path]);
      return !res.error;
    } catch {
      return false;
    }
  }

  if (entry.source === 'link') {
    const cloudLinks = await fetchSupabaseLinksManifest(sb);
    const localLinks = readLocalMemeLinks();
    const merged = new Map<string, MemeEntry>();
    [...cloudLinks, ...localLinks].forEach((x) => {
      if (x.url !== entry.url && x.id !== entry.id) {
        merged.set(x.url, x);
      }
    });
    const nextList = Array.from(merged.values());
    writeLocalMemeLinks(nextList);
    if (sb) {
      await saveSupabaseLinksManifest(sb, nextList);
    }
    return true;
  }

  return false;
}

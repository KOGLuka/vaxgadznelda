import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

export const PERSONAL_DRIVE_FOLDER = 'BSSA & Abiturient — პირადი მასალა';
export const LIBRARY_DRIVE_FOLDER = 'BSSA & Abiturient — ბიბლიოთეკა';

export interface DriveAuthState {
  user: User | null;
  email: string;
  displayName: string;
  photoURL: string;
  hasToken: boolean;
}

export interface DriveUploadResult {
  fileId: string;
  name: string;
  mimeType: string;
  webViewLink: string;
  previewUrl: string;
  thumbnailUrl: string;
}

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
// Security: Cache OAuth access token strictly in memory — NEVER in localStorage or sessionStorage.
let cachedAccessToken: string | null = null;
let currentAuthUser: User | null = null;
let authListenerReady = false;
const listeners = new Set<(state: DriveAuthState) => void>();
const mediaBlobUrlCache = new Map<string, string>();

function ensureFirebaseAuth(): Auth {
  if (!firebaseApp) {
    firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!firebaseAuth) {
    firebaseAuth = getAuth(firebaseApp);
  }
  if (!authListenerReady) {
    authListenerReady = true;
    onAuthStateChanged(firebaseAuth, (user) => {
      currentAuthUser = user;
      if (!user) {
        cachedAccessToken = null;
      }
      notifyListeners();
    });
  }
  return firebaseAuth;
}

export function getDriveAuthState(): DriveAuthState {
  try {
    ensureFirebaseAuth();
  } catch {
    // ignore init error if config absent
  }
  return {
    user: currentAuthUser,
    email: currentAuthUser?.email || '',
    displayName: currentAuthUser?.displayName || '',
    photoURL: currentAuthUser?.photoURL || '',
    hasToken: Boolean(cachedAccessToken),
  };
}

function notifyListeners() {
  const snapshot = getDriveAuthState();
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore subscriber error
    }
  });
}

export function onDriveAuthChanged(cb: (state: DriveAuthState) => void): () => void {
  ensureFirebaseAuth();
  listeners.add(cb);
  cb(getDriveAuthState());
  return () => {
    listeners.delete(cb);
  };
}

export function getDriveAccessToken(): string | null {
  return cachedAccessToken;
}

export async function signInWithGoogleDrive(): Promise<DriveAuthState> {
  const auth = ensureFirebaseAuth();
  const provider = new GoogleAuthProvider();
  GOOGLE_DRIVE_SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({
    prompt: 'consent',
  });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  cachedAccessToken = credential?.accessToken || null;
  currentAuthUser = result.user;
  notifyListeners();

  if (!cachedAccessToken) {
    throw new Error('Google Drive-ის წვდომის ტოკენი ვერ მოიძებნა. სცადეთ თავიდან.');
  }
  return getDriveAuthState();
}

export async function signOutGoogleDrive(): Promise<void> {
  const auth = ensureFirebaseAuth();
  cachedAccessToken = null;
  mediaBlobUrlCache.forEach((url) => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  });
  mediaBlobUrlCache.clear();
  await signOut(auth);
  currentAuthUser = null;
  notifyListeners();
}

function handleDriveUnauthorized(status: number) {
  if (status === 401) {
    cachedAccessToken = null;
    notifyListeners();
  }
}

export async function ensureDriveFolder(token: string, folderName: string): Promise<string> {
  const safeName = folderName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const query = `name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      query
    )}&fields=files(id,name)&spaces=drive`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!searchRes.ok) {
    handleDriveUnauthorized(searchRes.status);
    throw new Error('Google Drive საქაღალდის შემოწმება ვერ მოხერხდა.');
  }

  const searchData = (await searchRes.json()) as { files?: { id: string; name: string }[] };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!createRes.ok) {
    handleDriveUnauthorized(createRes.status);
    throw new Error('Google Drive საქაღალდის შექმნა ვერ მოხერხდა.');
  }

  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function uploadFileToDrive(
  token: string,
  file: File | Blob,
  options: {
    fileName: string;
    mimeType?: string;
    folderName?: string;
    makePublicReader?: boolean;
  }
): Promise<DriveUploadResult> {
  const folderId = options.folderName
    ? await ensureDriveFolder(token, options.folderName)
    : undefined;

  const metadata: {
    name: string;
    mimeType?: string;
    parents?: string[];
  } = {
    name: options.fileName,
    mimeType: options.mimeType || file.type || 'application/octet-stream',
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json; charset=UTF-8' })
  );
  form.append('file', file);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    }
  );

  if (!uploadRes.ok) {
    handleDriveUnauthorized(uploadRes.status);
    const errText = await uploadRes.text().catch(() => '');
    throw new Error(errText || 'ფაილის ატვირთვა Google Drive-ზე ვერ მოხერხდა.');
  }

  const uploaded = (await uploadRes.json()) as {
    id: string;
    name: string;
    mimeType: string;
    webViewLink?: string;
  };

  if (options.makePublicReader) {
    const permRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploaded.id)}/permissions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          role: 'reader',
          type: 'anyone',
        }),
      }
    );
    if (!permRes.ok) {
      handleDriveUnauthorized(permRes.status);
    }
  }

  const fileId = uploaded.id;
  return {
    fileId,
    name: uploaded.name || options.fileName,
    mimeType: uploaded.mimeType || metadata.mimeType || 'application/octet-stream',
    webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
    previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
    thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`,
  };
}

export async function uploadTextNoteToDrive(
  token: string,
  opts: {
    title: string;
    body: string;
    subjectName: string;
    semester?: string;
    folderName?: string;
  }
): Promise<DriveUploadResult> {
  const safeBase = (opts.title || 'კონსპექტი').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 72);
  const content = [
    opts.title,
    `საგანი: ${opts.subjectName}${opts.semester ? ` · ${opts.semester}` : ''}`,
    `თარიღი: ${new Date().toLocaleString('ka-GE')}`,
    '----------------------------------------',
    '',
    opts.body || '',
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain; charset=utf-8' });
  return uploadFileToDrive(token, blob, {
    fileName: `${safeBase}.txt`,
    mimeType: 'text/plain; charset=utf-8',
    folderName: opts.folderName || PERSONAL_DRIVE_FOLDER,
    makePublicReader: false,
  });
}

/**
 * Deletes a file from Google Drive.
 * IMPORTANT: Callers must ALWAYS obtain explicit in-app modal confirmation from the user
 * before invoking this destructive operation.
 */
export async function deleteDriveFile(token: string, fileId: string): Promise<boolean> {
  if (!token || !fileId) return false;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  if (res.status === 404) return true;
  if (!res.ok) {
    handleDriveUnauthorized(res.status);
    return false;
  }
  const cachedUrl = mediaBlobUrlCache.get(fileId);
  if (cachedUrl) {
    try {
      URL.revokeObjectURL(cachedUrl);
    } catch {
      // ignore
    }
    mediaBlobUrlCache.delete(fileId);
  }
  return true;
}

export async function fetchDriveMediaBlobUrl(
  token: string,
  fileId: string
): Promise<string | null> {
  if (!token || !fileId) return null;
  const existing = mediaBlobUrlCache.get(fileId);
  if (existing) return existing;

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  if (!res.ok) {
    handleDriveUnauthorized(res.status);
    return null;
  }
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  mediaBlobUrlCache.set(fileId, objUrl);
  return objUrl;
}

export interface DriveListedFile {
  fileId: string;
  name: string;
  mimeType: string;
  webViewLink: string;
  previewUrl: string;
  modifiedTime?: string;
  size?: string;
}

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const clean = (rawUrl || '').trim();
  if (!clean) return null;
  const pathMatch = clean.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{15,})/);
  if (pathMatch?.[1]) return pathMatch[1];
  const queryMatch = clean.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([A-Za-z0-9_-]{15,})/);
  if (queryMatch?.[1]) return queryMatch[1];
  return null;
}

export async function listAppDrivePdfs(
  token: string,
  folderName?: string
): Promise<DriveListedFile[]> {
  if (!token) return [];
  let folderId = '';
  if (folderName?.trim()) {
    try {
      const safeName = folderName.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const folderQuery = `name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
      const fRes = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          folderQuery
        )}&fields=files(id)&spaces=drive`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (fRes.ok) {
        const fData = (await fRes.json()) as { files?: { id: string }[] };
        folderId = fData.files?.[0]?.id || '';
      }
    } catch {
      // fallback to listing all app-created PDFs
    }
  }

  const queryParts = ["trashed=false", "mimeType='application/pdf'"];
  if (folderId) {
    queryParts.push(`'${folderId}' in parents`);
  }
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    queryParts.join(' and ')
  )}&orderBy=modifiedTime desc&pageSize=40&fields=files(id,name,mimeType,webViewLink,modifiedTime,size)&spaces=drive`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    handleDriveUnauthorized(res.status);
    throw new Error('Google Drive ფაილების წაკითხვა ვერ მოხერხდა.');
  }
  const data = (await res.json()) as {
    files?: {
      id: string;
      name: string;
      mimeType?: string;
      webViewLink?: string;
      modifiedTime?: string;
      size?: string;
    }[];
  };
  return (data.files || []).map((f) => ({
    fileId: f.id,
    name: f.name,
    mimeType: f.mimeType || 'application/pdf',
    webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
    previewUrl: `https://drive.google.com/file/d/${f.id}/preview`,
    modifiedTime: f.modifiedTime,
    size: f.size,
  }));
}

export async function makeDriveFilePublicReader(
  token: string,
  fileId: string
): Promise<boolean> {
  if (!token || !fileId) return false;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    }
  );
  if (!res.ok) {
    handleDriveUnauthorized(res.status);
    return false;
  }
  return true;
}

export type DriveWorkspaceKind = 'document' | 'spreadsheet' | 'presentation';

export interface DriveWorkspaceFile {
  fileId: string;
  name: string;
  kind: DriveWorkspaceKind;
  mimeType: string;
  webViewLink: string;
  embedUrl: string;
  modifiedTime?: string;
}

const WORKSPACE_MIME_BY_KIND: Record<DriveWorkspaceKind, string> = {
  document: 'application/vnd.google-apps.document',
  spreadsheet: 'application/vnd.google-apps.spreadsheet',
  presentation: 'application/vnd.google-apps.presentation',
};

export function detectWorkspaceKind(mimeType?: string): DriveWorkspaceKind {
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'spreadsheet';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'presentation';
  return 'document';
}

export function buildGoogleWorkspaceEmbedUrl(
  fileId: string,
  kind: DriveWorkspaceKind
): string {
  const safeId = encodeURIComponent(fileId);
  if (kind === 'spreadsheet') {
    return `https://docs.google.com/spreadsheets/d/${safeId}/edit?usp=sharing&rm=minimal`;
  }
  if (kind === 'presentation') {
    return `https://docs.google.com/presentation/d/${safeId}/edit?usp=sharing&rm=minimal`;
  }
  return `https://docs.google.com/document/d/${safeId}/edit?usp=sharing&embedded=true`;
}

export function extractGoogleWorkspaceId(
  rawUrl: string
): { fileId: string; kind: DriveWorkspaceKind } | null {
  const clean = (rawUrl || '').trim();
  if (!clean) return null;
  const docMatch = clean.match(/docs\.google\.com\/document\/d\/([A-Za-z0-9_-]{15,})/);
  if (docMatch?.[1]) return { fileId: docMatch[1], kind: 'document' };
  const sheetMatch = clean.match(/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]{15,})/);
  if (sheetMatch?.[1]) return { fileId: sheetMatch[1], kind: 'spreadsheet' };
  const slideMatch = clean.match(/docs\.google\.com\/presentation\/d\/([A-Za-z0-9_-]{15,})/);
  if (slideMatch?.[1]) return { fileId: slideMatch[1], kind: 'presentation' };
  return null;
}

export async function createGoogleWorkspaceFile(
  token: string,
  params: {
    kind: DriveWorkspaceKind;
    title: string;
    content?: string;
    folderName?: string;
  }
): Promise<DriveWorkspaceFile> {
  if (!token) throw new Error('Google Drive ავტორიზაცია საჭიროა.');
  const targetMime = WORKSPACE_MIME_BY_KIND[params.kind];
  const cleanTitle = (params.title || '').trim() || 'უსათაურო ფაილი';
  const parentId = await ensureDriveFolder(
    token,
    params.folderName || 'ExamPlatform Workspace'
  ).catch(() => '');

  const metadata: Record<string, unknown> = {
    name: cleanTitle,
    mimeType: targetMime,
    ...(parentId ? { parents: [parentId] } : {}),
  };

  let res: Response;
  const rawContent = (params.content || '').trim();

  if (params.kind === 'document' && rawContent) {
    const escapedHtml = rawContent.startsWith('<')
      ? rawContent
      : `<html><body style="font-family:sans-serif;line-height:1.6;">${rawContent
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\n/g, '<br/>')}</body></html>`;
    const boundary = `ep_ws_${Date.now()}`;
    const body =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: text/html; charset=UTF-8\r\n\r\n` +
      `${escapedHtml}\r\n` +
      `--${boundary}--`;
    res = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    );
  } else if (params.kind === 'spreadsheet' && rawContent) {
    const boundary = `ep_ws_${Date.now()}`;
    const body =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: text/csv; charset=UTF-8\r\n\r\n` +
      `${rawContent}\r\n` +
      `--${boundary}--`;
    res = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    );
  } else {
    res = await fetch(
      'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink,modifiedTime',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(metadata),
      }
    );
  }

  if (!res.ok) {
    handleDriveUnauthorized(res.status);
    const errText = await res.text().catch(() => '');
    throw new Error(errText || 'Google Workspace ფაილი ვერ შეიქმნა.');
  }

  const data = (await res.json()) as {
    id: string;
    name?: string;
    mimeType?: string;
    webViewLink?: string;
    modifiedTime?: string;
  };
  const kind = detectWorkspaceKind(data.mimeType || targetMime);
  return {
    fileId: data.id,
    name: data.name || cleanTitle,
    kind,
    mimeType: data.mimeType || targetMime,
    webViewLink:
      data.webViewLink ||
      (kind === 'spreadsheet'
        ? `https://docs.google.com/spreadsheets/d/${data.id}/edit`
        : kind === 'presentation'
        ? `https://docs.google.com/presentation/d/${data.id}/edit`
        : `https://docs.google.com/document/d/${data.id}/edit`),
    embedUrl: buildGoogleWorkspaceEmbedUrl(data.id, kind),
    modifiedTime: data.modifiedTime,
  };
}

export async function listAppWorkspaceFiles(
  token: string
): Promise<DriveWorkspaceFile[]> {
  if (!token) return [];
  const query =
    "trashed=false and (mimeType='application/vnd.google-apps.document' or mimeType='application/vnd.google-apps.spreadsheet' or mimeType='application/vnd.google-apps.presentation')";
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    query
  )}&orderBy=modifiedTime desc&pageSize=35&fields=files(id,name,mimeType,webViewLink,modifiedTime)&spaces=drive`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    handleDriveUnauthorized(res.status);
    throw new Error('Google Docs/Sheets სიის წაკითხვა ვერ მოხერხდა.');
  }
  const data = (await res.json()) as {
    files?: {
      id: string;
      name: string;
      mimeType?: string;
      webViewLink?: string;
      modifiedTime?: string;
    }[];
  };
  return (data.files || []).map((f) => {
    const kind = detectWorkspaceKind(f.mimeType);
    return {
      fileId: f.id,
      name: f.name,
      kind,
      mimeType: f.mimeType || WORKSPACE_MIME_BY_KIND[kind],
      webViewLink:
        f.webViewLink ||
        (kind === 'spreadsheet'
          ? `https://docs.google.com/spreadsheets/d/${f.id}/edit`
          : kind === 'presentation'
          ? `https://docs.google.com/presentation/d/${f.id}/edit`
          : `https://docs.google.com/document/d/${f.id}/edit`),
      embedUrl: buildGoogleWorkspaceEmbedUrl(f.id, kind),
      modifiedTime: f.modifiedTime,
    };
  });
}

export async function exportDriveWorkspaceFile(
  token: string,
  fileId: string,
  exportMimeType: string
): Promise<Blob> {
  if (!token || !fileId) throw new Error('ფაილის ექსპორტისთვის ავტორიზაცია საჭიროა.');
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}/export?mimeType=${encodeURIComponent(exportMimeType)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    handleDriveUnauthorized(res.status);
    throw new Error('ფაილის ექსპორტი ვერ მოხერხდა.');
  }
  return res.blob();
}


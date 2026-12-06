import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  CustomSubjectDef,
  MaterialItem,
  PdfEntry,
  PlatformStore,
  QuestionItem,
  SiteConfig,
  SubjectExamVariantGroup,
  UniversityCatalogPatch,
} from '../types';

export interface PublishedTrackCatalog {
  semesters: string[];
  deletedBuiltinSubjects: string[];
  deletedQuestionNums?: Record<string, number[]>;
  subjectMetaOverrides: Record<string, Partial<CustomSubjectDef>>;
  customSubjects: Record<string, CustomSubjectDef>;
  customQuestions: Record<string, QuestionItem[]>;
  customMaterials: MaterialItem[];
  pdfs: PdfEntry[];
  examVariants?: Record<string, SubjectExamVariantGroup[]>;
}

export interface PublishedCurriculumBundle {
  version: 1;
  updatedAt: string;
  updatedBy: string;
  siteVersion?: string;
  siteConfig?: SiteConfig;
  bssa: PublishedTrackCatalog;
  abiturient: PublishedTrackCatalog;
  universityCatalog?: UniversityCatalogPatch;
  subjectTags?: Record<string, string[]>;
  favoriteSubjects?: string[];
}

const CURRICULUM_SYNC_PATH = '_system/published_curriculum_v1.json';
const CURRICULUM_CACHE_KEY = 'published_curriculum_cache_v1';
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizePlainValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePlainValue(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      out[k] = sanitizePlainValue(v);
    }
    return out as T;
  }
  return value;
}

function safeCleanPdfList(pdfs: PdfEntry[] | undefined): PdfEntry[] {
  if (!Array.isArray(pdfs)) return [];
  const seen = new Set<string>();
  const out: PdfEntry[] = [];
  for (const p of pdfs) {
    if (!p || typeof p !== 'object') continue;
    const url = typeof p.url === 'string' ? p.url.trim() : '';
    if (!/^https?:\/\//i.test(url)) continue;
    const id = String(p.id || '').trim() || `pdf_${out.length}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      name: String(p.name || 'დოკუმენტი.pdf').slice(0, 160),
      url,
      subj: String(p.subj || ''),
      semester: String(p.semester || ''),
      folder: String(p.folder || 'საერთო მასალები'),
      path: typeof p.path === 'string' ? p.path : undefined,
    });
  }
  return out;
}

function isValidCatalog(raw: unknown): raw is PublishedTrackCatalog {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Record<string, unknown>;
  return Array.isArray(r.semesters) && typeof r.customSubjects === 'object' && r.customSubjects !== null;
}

export function extractPublishedCurriculum(
  store: PlatformStore,
  publishedPdfs: { bssa: PdfEntry[]; abiturient: PdfEntry[] },
  authorName = 'დეველოპერი'
): PublishedCurriculumBundle {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    updatedBy: authorName.trim() || 'დეველოპერი',
    siteVersion: (store.siteVersion || '2.0').trim().slice(0, 32),
    siteConfig: store.siteConfig,
    bssa: {
      semesters: store.semesters.length ? store.semesters : ['I სემესტრი', 'II სემესტრი'],
      deletedBuiltinSubjects: Array.isArray(store.deletedBuiltinSubjects)
        ? store.deletedBuiltinSubjects
        : [],
      deletedQuestionNums: store.deletedQuestionNums || {},
      subjectMetaOverrides: store.subjectMetaOverrides || {},
      customSubjects: store.customSubjects || {},
      customQuestions: store.customQuestions || {},
      customMaterials: Array.isArray(store.customMaterials) ? store.customMaterials : [],
      pdfs: safeCleanPdfList(publishedPdfs.bssa),
    },
    abiturient: {
      semesters:
        store.abiturientSemesters && store.abiturientSemesters.length
          ? store.abiturientSemesters
          : ['ძირითადი საგნები', 'არჩევითი საგნები'],
      deletedBuiltinSubjects: Array.isArray(store.abiturientDeletedBuiltinSubjects)
        ? store.abiturientDeletedBuiltinSubjects
        : [],
      deletedQuestionNums: store.abiturientDeletedQuestionNums || {},
      subjectMetaOverrides: store.abiturientSubjectMetaOverrides || {},
      customSubjects: store.abiturientCustomSubjects || {},
      customQuestions: store.abiturientCustomQuestions || {},
      customMaterials: Array.isArray(store.abiturientCustomMaterials)
        ? store.abiturientCustomMaterials
        : [],
      pdfs: safeCleanPdfList(publishedPdfs.abiturient),
      examVariants: store.abiturientExamVariants || {},
    },
    universityCatalog: store.universityCatalog,
    subjectTags: store.subjectTags || {},
    favoriteSubjects: store.favoriteSubjects || [],
  };
}

export function mergePublishedCurriculumIntoStore(
  store: PlatformStore,
  bundle: PublishedCurriculumBundle
): PlatformStore {
  const nextBySubject = { ...store.bySubject };
  const registerKeys = (customSubjects: Record<string, CustomSubjectDef>) => {
    for (const k of Object.keys(customSubjects || {})) {
      if (!nextBySubject[k]) {
        nextBySubject[k] = { answered: 0, correct: 0, wrongOrHard: 0, totalTimeSec: 0 };
      }
    }
  };
  registerKeys(bundle.bssa.customSubjects);
  registerKeys(bundle.abiturient.customSubjects);

  return {
    ...store,
    semesters: bundle.bssa.semesters.length ? bundle.bssa.semesters : store.semesters,
    deletedBuiltinSubjects: bundle.bssa.deletedBuiltinSubjects || [],
    deletedQuestionNums: bundle.bssa.deletedQuestionNums || store.deletedQuestionNums || {},
    subjectMetaOverrides: bundle.bssa.subjectMetaOverrides || {},
    customSubjects: bundle.bssa.customSubjects || {},
    customQuestions: bundle.bssa.customQuestions || {},
    customMaterials: bundle.bssa.customMaterials || [],
    abiturientSemesters: bundle.abiturient.semesters.length
      ? bundle.abiturient.semesters
      : store.abiturientSemesters,
    abiturientDeletedBuiltinSubjects: bundle.abiturient.deletedBuiltinSubjects || [],
    abiturientDeletedQuestionNums:
      bundle.abiturient.deletedQuestionNums || store.abiturientDeletedQuestionNums || {},
    abiturientSubjectMetaOverrides: bundle.abiturient.subjectMetaOverrides || {},
    abiturientCustomSubjects: bundle.abiturient.customSubjects || {},
    abiturientCustomQuestions: bundle.abiturient.customQuestions || {},
    abiturientCustomMaterials: bundle.abiturient.customMaterials || [],
    abiturientExamVariants:
      bundle.abiturient.examVariants || store.abiturientExamVariants || {},
    universityCatalog: bundle.universityCatalog || store.universityCatalog,
    bySubject: nextBySubject,
    publishedCurriculumUpdatedAt: bundle.updatedAt,
    siteVersion:
      typeof bundle.siteVersion === 'string' && bundle.siteVersion.trim()
        ? bundle.siteVersion.trim().slice(0, 32)
        : store.siteVersion || '2.0',
    siteConfig: bundle.siteConfig || store.siteConfig,
    subjectTags:
      bundle.subjectTags && Object.keys(bundle.subjectTags).length > 0
        ? { ...bundle.subjectTags, ...(store.subjectTags || {}) }
        : store.subjectTags || {},
    favoriteSubjects: Array.from(
      new Set([...(bundle.favoriteSubjects || []), ...(store.favoriteSubjects || [])])
    ),
  };
}

function saveCurriculumLocalCache(bundle: PublishedCurriculumBundle): void {
  try {
    localStorage.setItem(CURRICULUM_CACHE_KEY, JSON.stringify(bundle));
  } catch {
    // ignore quota issues
  }
}

function readCurriculumLocalCache(): PublishedCurriculumBundle | null {
  try {
    const raw = localStorage.getItem(CURRICULUM_CACHE_KEY);
    if (!raw) return null;
    const parsed = sanitizePlainValue(JSON.parse(raw)) as PublishedCurriculumBundle;
    if (
      parsed &&
      parsed.version === 1 &&
      isValidCatalog(parsed.bssa) &&
      isValidCatalog(parsed.abiturient)
    ) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function publishCurriculumToCloud(
  sb: SupabaseClient | null,
  bundle: PublishedCurriculumBundle
): Promise<{ ok: boolean; error?: string; updatedAt?: string }> {
  const cleanBundle = sanitizePlainValue(bundle);
  saveCurriculumLocalCache(cleanBundle);

  if (!sb) {
    return {
      ok: false,
      error: 'Supabase კავშირი არ არის აქტიური — ბაზა შენახულია მხოლოდ ლოკალურად.',
      updatedAt: cleanBundle.updatedAt,
    };
  }

  try {
    const jsonBlob = new Blob([JSON.stringify(cleanBundle)], { type: 'application/json' });
    let { error } = await sb.storage.from('chat').upload(CURRICULUM_SYNC_PATH, jsonBlob, {
      contentType: 'application/json',
      upsert: true,
    });

    // Note: Supabase schema.sql grants select/insert/delete on storage.objects without UPDATE policy.
    // If upsert fails on existing object, remove then insert cleanly.
    if (error) {
      await sb.storage.from('chat').remove([CURRICULUM_SYNC_PATH]);
      const retry = await sb.storage.from('chat').upload(CURRICULUM_SYNC_PATH, jsonBlob, {
        contentType: 'application/json',
        upsert: false,
      });
      error = retry.error;
    }

    if (error) {
      return {
        ok: false,
        error: error.message || 'საჯარო ბაზის ატვირთვა ვერ მოხერხდა.',
        updatedAt: cleanBundle.updatedAt,
      };
    }

    return { ok: true, updatedAt: cleanBundle.updatedAt };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'სერვერთან სინქრონიზაცია ვერ მოხერხდა.',
      updatedAt: cleanBundle.updatedAt,
    };
  }
}

export async function fetchPublishedCurriculumFromCloud(
  sb: SupabaseClient | null
): Promise<PublishedCurriculumBundle | null> {
  if (!sb) {
    return readCurriculumLocalCache();
  }

  try {
    const pub = sb.storage.from('chat').getPublicUrl(CURRICULUM_SYNC_PATH);
    const baseUrl = pub.data?.publicUrl;
    if (baseUrl) {
      const resp = await fetch(`${baseUrl}?t=${Date.now()}`, { cache: 'no-store' });
      if (resp.ok) {
        const parsed = sanitizePlainValue(await resp.json()) as PublishedCurriculumBundle;
        if (
          parsed &&
          parsed.version === 1 &&
          isValidCatalog(parsed.bssa) &&
          isValidCatalog(parsed.abiturient)
        ) {
          saveCurriculumLocalCache(parsed);
          return parsed;
        }
      }
    }
  } catch {
    // fallback to storage download below
  }

  try {
    const { data, error } = await sb.storage.from('chat').download(CURRICULUM_SYNC_PATH);
    if (!error && data) {
      const text = await data.text();
      const parsed = sanitizePlainValue(JSON.parse(text)) as PublishedCurriculumBundle;
      if (
        parsed &&
        parsed.version === 1 &&
        isValidCatalog(parsed.bssa) &&
        isValidCatalog(parsed.abiturient)
      ) {
        saveCurriculumLocalCache(parsed);
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  return readCurriculumLocalCache();
}

export async function uploadCurriculumPdfToCloud(
  sb: SupabaseClient | null,
  file: File,
  track: 'bssa' | 'abiturient',
  subj: string,
  semester: string,
  folder: string
): Promise<{ ok: boolean; entry?: PdfEntry; error?: string }> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    return { ok: false, error: 'გთხოვთ აირჩიოთ PDF ფაილი.' };
  }
  if (file.size > 35 * 1024 * 1024) {
    return { ok: false, error: 'PDF ფაილის ზომა არ უნდა აღემატებოდეს 35 MB-ს.' };
  }
  if (!sb) {
    return { ok: false, error: 'Supabase კავშირი არ არის აქტიური.' };
  }

  const id = `cpdf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `curriculum_pdfs/${track}/${id}.pdf`;

  try {
    const { error } = await sb.storage.from('chat').upload(path, file, {
      contentType: 'application/pdf',
      upsert: false,
    });
    if (error) {
      return { ok: false, error: error.message || 'PDF-ის ატვირთვა ვერ მოხერხდა.' };
    }
    const pub = sb.storage.from('chat').getPublicUrl(path);
    const url = pub.data?.publicUrl || '';
    if (!/^https?:\/\//i.test(url)) {
      return { ok: false, error: 'საჯარო PDF ბმული ვერ მიიღო სისტემამ.' };
    }
    return {
      ok: true,
      entry: {
        id,
        name: file.name,
        url,
        subj,
        semester,
        folder: folder.trim() || 'საერთო მასალები',
        path,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'PDF ატვირთვის შეცდომა.',
    };
  }
}

export async function deleteCurriculumPdfFromCloud(
  sb: SupabaseClient | null,
  entry: PdfEntry
): Promise<void> {
  if (!sb || !entry.path) return;
  try {
    await sb.storage.from('chat').remove([entry.path]);
  } catch {
    // non-fatal cleanup
  }
}

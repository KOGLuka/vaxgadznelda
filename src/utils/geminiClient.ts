import type { SupabaseClient } from '@supabase/supabase-js';
import type { InlineAiExplanation, QuestionItem } from '../types';
import { apiFetch } from './api';

export interface GeminiChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

export interface GeminiChatContext {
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
}

export interface GeminiExplainPayload {
  question: string;
  options?: string[];
  selectedOption?: string | null;
  correctAnswer?: string;
  answer?: string;
  subjectName?: string;
  track?: string;
  economyMode?: boolean;
}

export interface GeminiGenerateQuizPayload {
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
}

const LS_EXPLAIN_CACHE_KEY = 'ep_gemini_explain_cache_v1';
const LS_ECONOMY_MODE_KEY = 'ep_gemini_economy_mode';
const EXPLAIN_CACHE_MAX = 120;
const EXPLAIN_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

interface CachedExplainEntry {
  key: string;
  value: InlineAiExplanation;
  savedAt: number;
}

function buildExplainCacheKey(p: GeminiExplainPayload): string {
  return [
    (p.subjectName || '').trim().toLowerCase(),
    (p.question || '').trim(),
    (p.selectedOption || '').trim(),
    (p.correctAnswer || '').trim(),
    (p.answer || '').trim(),
  ].join('||');
}

function readExplainCache(): CachedExplainEntry[] {
  try {
    const raw = localStorage.getItem(LS_EXPLAIN_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - EXPLAIN_CACHE_TTL_MS;
    return parsed.filter(
      (e: any) => e && typeof e.key === 'string' && e.value && Number(e.savedAt) > cutoff
    );
  } catch {
    return [];
  }
}

function writeExplainCache(entries: CachedExplainEntry[]) {
  try {
    localStorage.setItem(
      LS_EXPLAIN_CACHE_KEY,
      JSON.stringify(entries.slice(-EXPLAIN_CACHE_MAX))
    );
  } catch {
    // ignore quota errors
  }
}

export function getGeminiClientCacheCount(): number {
  return readExplainCache().length;
}

export function clearGeminiClientCache(): void {
  try {
    localStorage.removeItem(LS_EXPLAIN_CACHE_KEY);
  } catch {
    // ignore
  }
}

export function getStoredGeminiEconomyMode(): boolean {
  try {
    return localStorage.getItem(LS_ECONOMY_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setStoredGeminiEconomyMode(enabled: boolean): void {
  try {
    localStorage.setItem(LS_ECONOMY_MODE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

async function postGeminiEndpoint<T>(
  path: string,
  action: 'chat' | 'explain' | 'generate-quiz',
  payload: Record<string, unknown>,
  sb?: SupabaseClient | null
): Promise<T> {
  let apiErrorMsg = '';
  let routeMissingOrNonJson = false;

  try {
    const res = await apiFetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const isJson = contentType.includes('application/json');

    if (res.ok && isJson) {
      return (await res.json()) as T;
    }

    if (isJson) {
      const errData = (await res.json().catch(() => null)) as { error?: string } | null;
      apiErrorMsg = errData?.error || `სერვერის შეცდომა (${res.status})`;
      if (res.status === 404 || res.status === 405) {
        routeMissingOrNonJson = true;
      }
    } else {
      routeMissingOrNonJson = true;
      apiErrorMsg = `Cloudflare Pages ფუნქცია (${path}) არ პასუხობს JSON ფორმატში (HTTP ${res.status}).`;
    }
  } catch {
    routeMissingOrNonJson = true;
    apiErrorMsg = `ქსელის შეცდომა ${path} მარშრუტთან დაკავშირებისას.`;
  }

  const edgeOptIn =
    typeof import.meta !== 'undefined' &&
    String(import.meta.env?.VITE_ENABLE_SUPABASE_GEMINI_EDGE || '').toLowerCase() === 'true';

  if (routeMissingOrNonJson && edgeOptIn && sb) {
    try {
      const { data, error } = await sb.functions.invoke('gemini', {
        body: { action, ...payload },
      });
      if (!error && data && !data.error) {
        return data as T;
      }
      if (data?.error) {
        throw new Error(String(data.error));
      }
      if (error && apiErrorMsg) {
        throw new Error(apiErrorMsg);
      }
    } catch (edgeEx: unknown) {
      if (apiErrorMsg) throw new Error(apiErrorMsg);
      throw edgeEx instanceof Error
        ? edgeEx
        : new Error('Gemini AI სერვისთან დაკავშირება ვერ მოხერხდა.');
    }
  }

  throw new Error(
    apiErrorMsg ||
      'Gemini AI სერვისთან დაკავშირება ვერ მოხერხდა. შეამოწმე სერვერზე GEMINI_API_KEY.'
  );
}

export async function geminiChat(
  messages: GeminiChatMessageInput[],
  context: GeminiChatContext,
  sb?: SupabaseClient | null,
  economyMode?: boolean
): Promise<string> {
  const effectiveEconomy =
    typeof economyMode === 'boolean' ? economyMode : getStoredGeminiEconomyMode();
  const data = await postGeminiEndpoint<{ text?: string }>(
    '/api/gemini/chat',
    'chat',
    { messages, context, economyMode: effectiveEconomy },
    sb
  );
  return data.text || '';
}

export async function geminiExplain(
  payload: GeminiExplainPayload,
  sb?: SupabaseClient | null
): Promise<InlineAiExplanation> {
  const cacheKey = buildExplainCacheKey(payload);
  const cachedList = readExplainCache();
  const existing = cachedList.find((c) => c.key === cacheKey);
  if (existing) {
    // Move to most-recent position
    writeExplainCache([
      ...cachedList.filter((c) => c.key !== cacheKey),
      { ...existing, savedAt: Date.now() },
    ]);
    return existing.value;
  }

  const effectiveEconomy =
    typeof payload.economyMode === 'boolean' ? payload.economyMode : getStoredGeminiEconomyMode();

  const res = await postGeminiEndpoint<InlineAiExplanation>(
    '/api/gemini/explain',
    'explain',
    { ...payload, economyMode: effectiveEconomy } as unknown as Record<string, unknown>,
    sb
  );

  if (res && res.correctRule) {
    writeExplainCache([
      ...cachedList.filter((c) => c.key !== cacheKey),
      { key: cacheKey, value: res, savedAt: Date.now() },
    ]);
  }
  return res;
}

export async function geminiGenerateQuiz(
  payload: GeminiGenerateQuizPayload,
  sb?: SupabaseClient | null
): Promise<Omit<QuestionItem, 'num'>[]> {
  const effectiveEconomy =
    typeof payload.economyMode === 'boolean' ? payload.economyMode : getStoredGeminiEconomyMode();
  const data = await postGeminiEndpoint<{ questions?: Omit<QuestionItem, 'num'>[] }>(
    '/api/gemini/generate-quiz',
    'generate-quiz',
    { ...payload, economyMode: effectiveEconomy } as unknown as Record<string, unknown>,
    sb
  );
  return Array.isArray(data.questions) ? data.questions : [];
}

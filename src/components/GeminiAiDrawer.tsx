import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Globe,
  Lightbulb,
  Loader2,
  Send,
  Sparkles,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { DeckQuestion, SubjectMeta, TrackMode } from '../types';
import { apiFetch } from '../utils/api';
import {
  geminiChat,
  getGeminiClientCacheCount,
  getStoredGeminiEconomyMode,
  setStoredGeminiEconomyMode,
} from '../utils/geminiClient';
import { MathText } from './MathText';
import { VoiceInputButton } from './VoiceInputButton';

interface AiMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  searchSources?: { title: string; uri: string }[];
}

interface GeminiAiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sb?: SupabaseClient | null;
  track: TrackMode;
  subjectMeta?: SubjectMeta;
  currentQuestion: DeckQuestion | null;
  pendingPrompt?: { text: string; nonce: number } | null;
}

const INITIAL_GREETING: AiMessage = {
  id: 'gemini-welcome',
  role: 'model',
  text: 'გამარჯობა! მე ვარ Gemini AI სასწავლო ასისტენტი. შეგიძლია მკითხო ნებისმიერი თემა, ამოცანა ან აგიხსნა მიმდინარე საგამოცდო კითხვა.',
};

export const GeminiAiDrawer: React.FC<GeminiAiDrawerProps> = ({
  isOpen,
  onClose,
  sb,
  track,
  subjectMeta,
  currentQuestion,
  pendingPrompt,
}) => {
  const [messages, setMessages] = useState<AiMessage[]>([INITIAL_GREETING]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [economyMode, setEconomyMode] = useState<boolean>(() => getStoredGeminiEconomyMode());
  const [cachedCount, setCachedCount] = useState<number>(() => getGeminiClientCacheCount());
  const [searchGrounding, setSearchGrounding] = useState<boolean>(false);
  const listRef = useRef<HTMLDivElement>(null);
  const lastHandledNonceRef = useRef<number>(0);

  useEffect(() => {
    if (isOpen) {
      setCachedCount(getGeminiClientCacheCount());
    }
  }, [isOpen]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (
      isOpen &&
      pendingPrompt &&
      pendingPrompt.text &&
      pendingPrompt.nonce !== lastHandledNonceRef.current
    ) {
      lastHandledNonceRef.current = pendingPrompt.nonce;
      setInput(pendingPrompt.text);
    }
  }, [isOpen, pendingPrompt]);

  const toggleEconomyMode = () => {
    setEconomyMode((prev) => {
      const next = !prev;
      setStoredGeminiEconomyMode(next);
      return next;
    });
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    setErrorMsg('');
    const userMsg: AiMessage = {
      id: 'u-' + Date.now(),
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      if (searchGrounding) {
        const res = await apiFetch('/api/ai/search-grounding', {
          method: 'POST',
          body: JSON.stringify({
            prompt: `საგამოცდო კონტექსტი: ${subjectMeta?.name || 'საგამოცდო საკითხი'}. კითხვა: ${trimmed}`,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'ძიების გრაუნდინგი ვერ შესრულდა');
        const aiMsg: AiMessage = {
          id: 'm-' + Date.now(),
          role: 'model',
          text: data.text || 'პასუხი ვერ მოიძებნა.',
          searchSources: data.searchSources,
        };
        setMessages((prev) => [...prev, aiMsg]);
      } else {
        const apiMessages = nextHistory
          .filter((m) => m.id !== 'gemini-welcome')
          .map((m) => ({ role: m.role, text: m.text }));

        const replyText = await geminiChat(
          apiMessages,
          {
            track,
            subjectName: subjectMeta?.name || 'ზოგადი',
            semester: subjectMeta?.semester || '',
            currentQuestion: currentQuestion
              ? {
                  num: currentQuestion.num,
                  question: currentQuestion.question,
                  options: currentQuestion.options,
                  correctAnswer: currentQuestion.correct_answer,
                  answer: currentQuestion.answer,
                }
              : null,
          },
          sb,
          economyMode
        );

        const aiMsg: AiMessage = {
          id: 'm-' + Date.now(),
          role: 'model',
          text: replyText || 'პასუხი ცარიელია.',
        };
        setMessages((prev) => [...prev, aiMsg]);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ქსელის შეცდომა Gemini AI სერვერთან დაკავშირებისას.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleExplainCurrent = () => {
    if (!currentQuestion) return;
    sendPrompt(
      `გთხოვ დეტალურად და გასაგებად ამიხსნა მიმდინარე კითხვა (#${currentQuestion.num}): "${currentQuestion.question}" — რატომ არის ეს პასუხი სწორი?`
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="gemini-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 z-[940]"
            style={{ background: 'rgba(5, 8, 18, 0.5)', backdropFilter: 'blur(2px)' }}
          />

          <motion.section
            key="gemini-drawer"
            aria-label="Gemini AI ასისტენტი"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="dl-drawer-panel fixed right-0 top-0 bottom-0 w-full sm:w-[440px] z-[950] flex flex-col"
            style={{ height: '100dvh' }}
          >
            {/* Header */}
            <div className="dl-modal-header flex items-center justify-between gap-2 px-4 py-3.5 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: 'var(--subj-soft)',
                    color: 'var(--subj-text)',
                    border: '1px solid var(--subj-accent)',
                  }}
                >
                  <Sparkles size={18} />
                </span>
                <div className="min-w-0">
                  <div className="font-extrabold text-sm sm:text-base truncate">
                    Gemini AI ასისტენტი
                  </div>
                  <div className="text-[11px] truncate tabular-nums" style={{ color: 'var(--muted)' }}>
                    {track === 'bssa'
                      ? 'ბსსა სტუდენტები'
                      : track === 'personal'
                      ? 'პირადი სივრცე'
                      : 'აბიტურიენტები'}
                    {subjectMeta ? ` · ${subjectMeta.name}` : ''}
                    {cachedCount > 0 ? ` · ქეში: ${cachedCount}` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title={
                    searchGrounding
                      ? 'Google Search Grounding ჩართულია (Gemini 4 Hydrogen)'
                      : 'ჩართე Google Search Grounding (ცოცხალი ვებ-ძიება და წყაროები)'
                  }
                  onClick={() => setSearchGrounding((v) => !v)}
                  className={`ep-btn !py-1.5 !px-2 text-[11px] min-h-[38px] flex items-center gap-1 ${
                    searchGrounding ? 'primary font-bold' : ''
                  }`}
                >
                  <Globe size={13} />
                  <span className="hidden sm:inline">Search</span>
                </button>
                <button
                  type="button"
                  title={
                    economyMode
                      ? 'ჩართულია უფასო ეკონომიური რეჟიმი (Flash Lite — მეტი დღიური ლიმიტი)'
                      : 'ჩართე უფასო ეკონომიური რეჟიმი (Flash Lite)'
                  }
                  onClick={toggleEconomyMode}
                  className={`ep-btn !py-1.5 !px-2 text-[11px] min-h-[38px] flex items-center gap-1 ${
                    economyMode ? 'primary' : ''
                  }`}
                >
                  <Zap size={13} />
                  <span className="hidden sm:inline">Lite</span>
                </button>
                <button
                  type="button"
                  title="საუბრის გასუფთავება"
                  onClick={() => {
                    setMessages([INITIAL_GREETING]);
                    setErrorMsg('');
                  }}
                  className="ep-btn !p-2 min-w-[38px] min-h-[38px] flex items-center justify-center"
                >
                  <Trash2 size={16} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="დახურვა"
                  className="ep-btn !p-2 min-w-[38px] min-h-[38px] flex items-center justify-center"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Server-managed Gemini Quota & Secrets Note */}
            <div
              className="px-3.5 py-2 text-[11px] flex items-center justify-between gap-2 shrink-0"
              style={{
                background: 'var(--sb-card)',
                borderBottom: '1px solid var(--border)',
                color: 'var(--muted)',
              }}
            >
              <span>
                Gemini API გასაღები (<code className="font-mono">GEMINI_API_KEY</code>) იმართება ავტომატურად სერვერზე (<strong>Settings &gt; Secrets</strong>) — ქეშით და უფასო კასკადით.
              </span>
            </div>

            {/* Quick actions */}
            <div
              className="px-3.5 py-2.5 flex gap-1.5 flex-wrap shrink-0"
              style={{
                background: 'var(--card-2)',
                borderBottom: '1px solid var(--border)',
              }}
            >
              {currentQuestion && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleExplainCurrent}
                  className="ep-btn active !py-1.5 !px-2.5 text-xs min-h-[34px] flex items-center gap-1.5"
                >
                  <Lightbulb size={14} />
                  <span>მიმდინარე კითხვის ახსნა (#{currentQuestion.num})</span>
                </button>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  sendPrompt(
                    `მომიზადე მოკლე და სასარგებლო კონსპექტი საგანში: ${subjectMeta?.name || 'მიმდინარე საგანი'}.`
                  )
                }
                className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5"
              >
                <FileText size={13} />
                <span>მოკლე კონსპექტი</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  sendPrompt(
                    `დამისვი 1 სავარჯიშო კითხვა საგანში „${subjectMeta?.name || 'ზოგადი'}“ და დაელოდე ჩემს პასუხს.`
                  )
                }
                className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5"
              >
                <Target size={13} />
                <span>სავარჯიშო კითხვა</span>
              </button>
              <button
                type="button"
                onClick={toggleEconomyMode}
                className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1 ${
                  economyMode ? 'active' : ''
                }`}
              >
                <Zap size={12} />
                <span>{economyMode ? 'უფასო Lite რეჟიმი: ჩართული' : 'უფასო ეკონომიური რეჟიმი'}</span>
              </button>
            </div>

            {/* Messages */}
            <div
              ref={listRef}
              className="flex-1 min-h-0 overflow-y-auto nice-scroll p-3.5 flex flex-col gap-3"
            >
              {messages.map((m) => {
                const isUser = m.role === 'user';
                return (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16 }}
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      isUser ? 'self-end' : 'self-start'
                    }`}
                    style={{
                      background: isUser ? 'var(--subj-soft)' : 'var(--card)',
                      border: isUser
                        ? '1px solid var(--subj-accent)'
                        : '1px solid var(--border)',
                      borderBottomRightRadius: isUser ? '6px' : '16px',
                      borderBottomLeftRadius: isUser ? '16px' : '6px',
                    }}
                  >
                    <div
                      className="text-[11px] font-bold mb-1 flex items-center gap-1"
                      style={{ color: isUser ? 'var(--subj-text)' : 'var(--muted)' }}
                    >
                      {!isUser && <Sparkles size={11} style={{ color: 'var(--subj-accent)' }} />}
                      <span>{isUser ? 'შენ' : 'Gemini AI'}</span>
                    </div>
                    <div>
                      <MathText text={m.text} />
                    </div>
                    {m.searchSources && m.searchSources.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-[var(--border)] text-[11px] space-y-1">
                        <div className="font-semibold text-emerald-400 flex items-center gap-1">
                          <Globe size={11} />
                          <span>Google Search წყაროები:</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {m.searchSources.slice(0, 4).map((src, sIdx) => (
                            <a
                              key={sIdx}
                              href={src.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--card-2)] hover:bg-[var(--subj-soft)] text-[10px] text-[var(--muted)] hover:text-[var(--text)] transition-colors border border-[var(--border)] max-w-[220px] truncate"
                              title={src.title || src.uri}
                            >
                              <ExternalLink size={11} className="shrink-0" />
                              <span className="truncate">{src.title || src.uri}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                );
              })}

              {loading && (
                <div
                  className="self-start rounded-2xl px-3.5 py-2.5 text-xs font-medium inline-flex items-center gap-2"
                  style={{
                    background: 'var(--card)',
                    border: '1px solid var(--border)',
                    color: 'var(--muted)',
                  }}
                >
                  <Loader2 size={13} className="animate-spin" />
                  <span>Gemini AI ფიქრობს...</span>
                </div>
              )}

              {errorMsg && (
                <div
                  className="rounded-xl px-3 py-2 text-xs font-medium flex items-center gap-1.5"
                  style={{
                    background: 'var(--bad-bg)',
                    border: '1px solid var(--bad)',
                    color: 'var(--text)',
                  }}
                >
                  <AlertTriangle size={14} className="shrink-0" style={{ color: 'var(--bad)' }} />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            {/* Composer */}
            <div
              className="flex items-center gap-2 p-2.5 sm:p-3 shrink-0"
              style={{
                background: 'var(--card)',
                borderTop: '1px solid var(--border)',
              }}
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendPrompt(input);
                  }
                }}
                placeholder={
                  searchGrounding
                    ? 'ჰკითხე Gemini-ს Google Search-ით…'
                    : 'ჰკითხე Gemini AI-ს…'
                }
                className="ep-input flex-1 min-w-0 !py-2.5 !px-3 min-h-[44px] text-sm"
              />
              <VoiceInputButton
                onTranscribed={(txt) => setInput((prev) => (prev ? prev + ' ' : '') + txt)}
                className="min-h-[44px] min-w-[38px] !p-2 shrink-0"
              />
              <button
                type="button"
                disabled={loading || !input.trim()}
                onClick={() => sendPrompt(input)}
                aria-label="გაგზავნა"
                className="ep-btn primary ep-oct-btn !px-3.5 min-h-[44px] flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
              >
                <Send size={16} />
                <span className="hidden sm:inline text-sm">კითხვა</span>
              </button>
            </div>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
};

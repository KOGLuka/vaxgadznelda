import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Flag,
  MessageSquare,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ExamConfig,
  ExamQuestionEntry,
  ExamSummary,
  InlineAiExplanation,
  QuestionItem,
  SubjectMeta,
  TrackMode,
} from '../types';
import { geminiExplain } from '../utils/geminiClient';
import { shuffleArr } from '../utils/platform';
import { MathText } from './MathText';

const LETTERS = ['A', 'B', 'C', 'D'];

interface ExamSimulatorProps {
  sb?: SupabaseClient | null;
  track: TrackMode;
  subjectMeta?: SubjectMeta;
  allQuestions: QuestionItem[];
  topics: string[];
  onRecordResult: (
    correct: number,
    wrong: number,
    elapsedSec: number,
    items?: { question: QuestionItem; isCorrect: boolean }[]
  ) => void;
  onExit: () => void;
  onAskGeminiFollowUp?: (prompt: string) => void;
}

export const ExamSimulator: React.FC<ExamSimulatorProps> = ({
  sb,
  track,
  subjectMeta,
  allQuestions,
  topics,
  onRecordResult,
  onExit,
  onAskGeminiFollowUp,
}) => {
  const isTicket = subjectMeta?.type === 'ticket';

  const [phase, setPhase] = useState<'setup' | 'running' | 'summary'>('setup');
  const [config, setConfig] = useState<ExamConfig>({
    count: Math.min(20, allQuestions.length || 20),
    durationMin: 25,
    passPct: track === 'abiturient' ? 60 : 51,
    topic: '__ALL__',
  });

  const [entries, setEntries] = useState<ExamQuestionEntry[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [startedAtMs, setStartedAtMs] = useState<number>(Date.now());
  const [summary, setSummary] = useState<ExamSummary | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('wrong');

  // Inline AI explanations per question index in summary
  const [aiExplanations, setAiExplanations] = useState<Record<number, InlineAiExplanation>>({});
  const [aiLoadingIdx, setAiLoadingIdx] = useState<number | null>(null);
  const [aiErrors, setAiErrors] = useState<Record<number, string>>({});

  const availablePool = useMemo(() => {
    if (config.topic === '__ALL__') return allQuestions;
    return allQuestions.filter((q) => q.topic === config.topic);
  }, [allQuestions, config.topic]);

  const finishExam = React.useCallback(
    (snapshotEntries?: ExamQuestionEntry[]) => {
      const list = snapshotEntries || entries;
      if (!list.length) return;

      const elapsedSec = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
      let correct = 0;
      let wrong = 0;
      let answered = 0;

      const items = list.map((e) => {
        if (isTicket) {
          if (e.ticketRating) answered++;
          const ok = e.ticketRating === 'right';
          if (ok) correct++;
          else wrong++;
          return {
            question: e.question,
            userAnswer: e.ticketRating,
            ticketRating: e.ticketRating,
            isCorrect: ok,
          };
        }
        if (e.userAnswer !== null) answered++;
        const ok = e.userAnswer !== null && e.userAnswer === e.question.correct_answer;
        if (ok) correct++;
        else wrong++;
        return {
          question: e.question,
          userAnswer: e.userAnswer,
          ticketRating: null,
          isCorrect: ok,
        };
      });

      const pct = Math.round((correct / list.length) * 100);
      const passed = pct >= config.passPct;

      onRecordResult(
        correct,
        wrong,
        elapsedSec,
        items.map((it) => ({ question: it.question, isCorrect: it.isCorrect }))
      );
      setSummary({
        total: list.length,
        answered,
        correct,
        wrong,
        pct,
        passPct: config.passPct,
        passed,
        elapsedSec,
        finishedAt: new Date().toISOString(),
        items,
      });
      setReviewFilter(wrong > 0 ? 'wrong' : 'all');
      setPhase('summary');
    },
    [entries, startedAtMs, isTicket, config.passPct, onRecordResult]
  );

  // Countdown timer
  useEffect(() => {
    if (phase !== 'running') return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          finishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, finishExam]);

  const startExam = () => {
    if (!availablePool.length) return;
    const count = Math.min(config.count, availablePool.length);
    const chosen = shuffleArr(availablePool)
      .slice(0, count)
      .map((q) => ({
        question: {
          ...q,
          options: q.options ? shuffleArr(q.options) : undefined,
        },
        userAnswer: null,
        ticketRating: null,
        revealed: false,
        flagged: false,
      }));
    setEntries(chosen);
    setCurrentIdx(0);
    setSecondsLeft(config.durationMin * 60);
    setStartedAtMs(Date.now());
    setSummary(null);
    setAiExplanations({});
    setAiErrors({});
    setPhase('running');
  };

  const requestExplain = async (idx: number) => {
    if (!summary) return;
    const item = summary.items[idx];
    if (!item || aiExplanations[idx] || aiLoadingIdx === idx) return;

    setAiLoadingIdx(idx);
    setAiErrors((p) => {
      const next = { ...p };
      delete next[idx];
      return next;
    });

    try {
      const data = await geminiExplain(
        {
          question: item.question.question,
          options: item.question.options,
          selectedOption: item.userAnswer || 'გამოტოვებული / პასუხი არ იყო მონიშნული',
          correctAnswer: item.question.correct_answer,
          answer: item.question.answer,
          subjectName: subjectMeta?.name,
          track,
        },
        sb
      );
      setAiExplanations((p) => ({ ...p, [idx]: data }));
    } catch (err: unknown) {
      setAiErrors((p) => ({
        ...p,
        [idx]: err instanceof Error ? err.message : 'AI განმარტება ვერ მოიძებნა.',
      }));
    } finally {
      setAiLoadingIdx(null);
    }
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  // 1. Setup Screen
  if (phase === 'setup') {
    const maxQ = availablePool.length;
    const presetCounts = [10, 20, 30, 40].filter((n) => n <= Math.max(10, maxQ));

    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="card space-y-5 max-w-[760px] mx-auto"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="m-0 text-lg sm:text-xl font-extrabold">
              დროიანი გამოცდის სიმულატორი
            </h2>
            <p className="text-xs sm:text-sm m-0 mt-1" style={{ color: 'var(--muted)' }}>
              {subjectMeta?.name || 'საგანი'} · სულ ბაზაში <span className="tabular-nums">{maxQ}</span> კითხვა
            </p>
          </div>
          <button type="button" onClick={onExit} className="ep-btn text-xs">
            ← ვარჯიშში დაბრუნება
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
              კითხვების რაოდენობა
            </label>
            <div className="flex flex-wrap gap-1.5">
              {presetCounts.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, count: Math.min(cnt, maxQ || cnt) }))}
                  className={`ep-btn !py-1.5 !px-3 text-xs tabular-nums min-h-[38px] ${
                    config.count === Math.min(cnt, maxQ || cnt) ? 'active' : ''
                  }`}
                >
                  {Math.min(cnt, maxQ || cnt)} კითხვა
                </button>
              ))}
              {maxQ > 0 && !presetCounts.includes(maxQ) && (
                <button
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, count: maxQ }))}
                  className={`ep-btn !py-1.5 !px-3 text-xs tabular-nums min-h-[38px] ${
                    config.count === maxQ ? 'active' : ''
                  }`}
                >
                  ყველა ({maxQ})
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
              საგამოცდო დრო
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[15, 25, 45, 60].map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, durationMin: min }))}
                  className={`ep-btn !py-1.5 !px-3 text-xs tabular-nums min-h-[38px] ${
                    config.durationMin === min ? 'active' : ''
                  }`}
                >
                  {min} წთ
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
              ჩაბარების ბარიერი (%)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[51, 60, 70, 80].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, passPct: pct }))}
                  className={`ep-btn !py-1.5 !px-3 text-xs tabular-nums min-h-[38px] ${
                    config.passPct === pct ? 'active' : ''
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          {topics.length > 0 && (
            <div>
              <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                თემა / თავი
              </label>
              <select
                value={config.topic}
                onChange={(e) => setConfig((c) => ({ ...c, topic: e.target.value }))}
                className="ep-select w-full"
              >
                <option value="__ALL__">ყველა თემა</option>
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div
          className="rounded-xl p-3 text-xs leading-relaxed"
          style={{
            background: 'var(--card-2)',
            border: '1px solid var(--border)',
            color: 'var(--muted)',
          }}
        >
          სიმულაციის დროს სწორი პასუხები დაფარულია ჩაბარებამდე. შეგიძლია მონიშნო კითხვები დროშის ღილაკით, თავისუფლად გადახვიდე ნომრებს შორის და ბოლოს ნახო დეტალური შედეგები AI ახსნით.
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={availablePool.length === 0}
            onClick={startExam}
            className="ep-btn primary !px-5 min-h-[44px] inline-flex items-center gap-2 disabled:opacity-50"
          >
            <Clock size={16} />
            <span>გამოცდის დაწყება</span>
          </button>
        </div>
      </motion.div>
    );
  }

  // 2. Active Exam Stage
  if (phase === 'running' && entries.length > 0) {
    const active = entries[currentIdx];
    const answeredCount = entries.filter((e) =>
      isTicket ? e.ticketRating !== null : e.userAnswer !== null
    ).length;
    const lowTime = secondsLeft <= 120;

    return (
      <div className="space-y-3">
        {/* Exam Top Status Strip */}
        <div
          className="card !py-3 flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: lowTime ? 'var(--bad)' : 'var(--border)' }}
        >
          <div className="flex items-center gap-3 flex-wrap">
            <span
              className="inline-flex items-center gap-1.5 text-sm sm:text-base font-extrabold tabular-nums"
              style={{ color: lowTime ? 'var(--bad)' : 'var(--text)' }}
            >
              <Clock size={16} />
              <span>{formatTimer(secondsLeft)}</span>
              {lowTime && <span className="text-xs font-bold">· დრო იწურება</span>}
            </span>

            <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
              შევსებულია: {answeredCount}/{entries.length} · ზღვარი: {config.passPct}%
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setEntries((prev) =>
                  prev.map((item, idx) =>
                    idx === currentIdx ? { ...item, flagged: !item.flagged } : item
                  )
                )
              }
              className={`ep-btn !py-1.5 !px-3 text-xs min-h-[38px] inline-flex items-center gap-1.5 ${
                active.flagged ? 'active' : ''
              }`}
            >
              <Flag size={14} />
              <span>{active.flagged ? 'მონიშნულია' : 'მონიშვნა'}</span>
            </button>

            <button
              type="button"
              onClick={() => finishExam()}
              className="ep-btn primary !py-1.5 !px-3.5 text-xs min-h-[38px]"
            >
              გამოცდის დასრულება
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-3 items-start">
          {/* Active Question Card */}
          <div className="card">
            <div className="flex items-center justify-between gap-2 text-xs mb-3" style={{ color: 'var(--muted)' }}>
              <span>
                კითხვა <b className="tabular-nums">{currentIdx + 1}</b> / {entries.length}
                {active.question.topic ? ` · ${active.question.topic}` : ''}
              </span>
              {active.flagged && (
                <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--warn)' }}>
                  <Flag size={13} strokeWidth={2} />
                  <span>გადასამოწმებელი</span>
                </span>
              )}
            </div>

            <div className="q-text">
              <MathText text={active.question.question} />
            </div>

            {!isTicket ? (
              <div className="options">
                {(active.question.options || []).map((opt, i) => {
                  const isSelected = active.userAnswer === opt;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() =>
                        setEntries((prev) =>
                          prev.map((item, idx) =>
                            idx === currentIdx ? { ...item, userAnswer: opt } : item
                          )
                        )
                      }
                      className="option-btn"
                      style={
                        isSelected
                          ? {
                              borderColor: 'var(--subj-accent)',
                              background: 'var(--subj-soft)',
                            }
                          : undefined
                      }
                    >
                      <span
                        className="opt-letter"
                        style={
                          isSelected
                            ? {
                                background: 'var(--subj-accent)',
                                color: '#fff',
                                borderColor: 'var(--subj-accent)',
                              }
                            : undefined
                        }
                      >
                        {LETTERS[i] || i + 1}
                      </span>
                      <span>
                        <MathText text={opt} />
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() =>
                    setEntries((prev) =>
                      prev.map((item, idx) =>
                        idx === currentIdx ? { ...item, revealed: !item.revealed } : item
                      )
                    )
                  }
                  className="ep-btn warn-btn"
                >
                  {active.revealed ? 'პასუხის დამალვა' : 'სწორი პასუხის ნახვა თვითშემოწმებისთვის'}
                </button>

                {active.revealed && (
                  <div className="answer-box">
                    <div className="text-xs font-bold mb-1" style={{ color: 'var(--warn)' }}>
                      სწორი პასუხი
                    </div>
                    <div className="text-sm sm:text-base leading-relaxed">
                      <MathText text={active.question.answer || ''} />
                    </div>
                  </div>
                )}

                <div className="grade-row">
                  <button
                    type="button"
                    onClick={() =>
                      setEntries((prev) =>
                        prev.map((item, idx) =>
                          idx === currentIdx ? { ...item, ticketRating: 'wrong' } : item
                        )
                      )
                    }
                    className={`ep-btn inline-flex items-center gap-1.5 ${active.ticketRating === 'wrong' ? 'active' : ''}`}
                  >
                    <XCircle size={14} strokeWidth={2} style={{ color: 'var(--bad)' }} />
                    <span>არ ვიცოდი</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEntries((prev) =>
                        prev.map((item, idx) =>
                          idx === currentIdx ? { ...item, ticketRating: 'hard' } : item
                        )
                      )
                    }
                    className={`ep-btn inline-flex items-center gap-1.5 ${active.ticketRating === 'hard' ? 'active' : ''}`}
                  >
                    <AlertTriangle size={14} strokeWidth={2} style={{ color: 'var(--warn)' }} />
                    <span>ნაწილობრივ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEntries((prev) =>
                        prev.map((item, idx) =>
                          idx === currentIdx ? { ...item, ticketRating: 'right' } : item
                        )
                      )
                    }
                    className={`ep-btn inline-flex items-center gap-1.5 ${active.ticketRating === 'right' ? 'active' : ''}`}
                  >
                    <CheckCircle2 size={14} strokeWidth={2} style={{ color: 'var(--ok)' }} />
                    <span>ზუსტად ვიცოდი</span>
                  </button>
                </div>
              </div>
            )}

            <div className="nav-row">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="ep-btn disabled:opacity-45"
              >
                ← წინა
              </button>
              <button
                type="button"
                disabled={currentIdx >= entries.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(entries.length - 1, i + 1))}
                className="ep-btn primary disabled:opacity-45"
              >
                შემდეგი →
              </button>
            </div>
          </div>

          {/* Question Grid Navigator */}
          <div className="card space-y-2.5">
            <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              კითხვების რუკა
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {entries.map((e, i) => {
                const isDone = isTicket ? e.ticketRating !== null : e.userAnswer !== null;
                const isCurr = i === currentIdx;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCurrentIdx(i)}
                    className="h-9 rounded-lg text-xs font-bold tabular-nums cursor-pointer transition-colors relative"
                    style={{
                      background: isCurr
                        ? 'var(--subj-accent)'
                        : isDone
                        ? 'var(--subj-soft)'
                        : 'var(--card-2)',
                      color: isCurr ? '#fff' : isDone ? 'var(--subj-text)' : 'var(--muted)',
                      border: `1px solid ${
                        isCurr
                          ? 'var(--subj-accent)'
                          : e.flagged
                          ? 'var(--warn)'
                          : 'var(--border)'
                      }`,
                    }}
                  >
                    {i + 1}
                    {e.flagged && (
                      <Flag
                        size={11}
                        strokeWidth={2.2}
                        className="absolute -top-1 -right-1"
                        style={{ color: 'var(--warn)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. Post-Exam Detailed Summary & AI Review
  if (phase === 'summary' && summary) {
    const visibleReview = summary.items
      .map((item, idx) => ({ item, idx }))
      .filter((x) => (reviewFilter === 'wrong' ? !x.item.isCorrect : true));

    return (
      <div className="space-y-4">
        {/* Result Summary Header Card */}
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  background: summary.passed ? 'var(--ok-bg)' : 'var(--bad-bg)',
                  color: summary.passed ? 'var(--ok)' : 'var(--bad)',
                  border: `1px solid ${summary.passed ? 'var(--ok)' : 'var(--bad)'}`,
                }}
              >
                {summary.passed ? <Award size={22} /> : <AlertTriangle size={22} />}
              </span>
              <div>
                <div className="text-lg sm:text-xl font-extrabold flex items-center gap-2">
                  <span>
                    {summary.passed
                      ? 'გამოცდა ჩაბარებულია'
                      : 'ბარიერი ვერ გადალახა'}
                  </span>
                </div>
                <div className="text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
                  {subjectMeta?.name} · ჩაბარების ზღვარი <span className="tabular-nums">{summary.passPct}%</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="ep-btn primary text-xs min-h-[38px] inline-flex items-center gap-1.5"
              >
                <RotateCcw size={14} />
                <span>ახალი გამოცდა</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="ep-btn text-xs min-h-[38px]"
              >
                ვარჯიშში დაბრუნება
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="stat-box">
              <div
                className="stat-val tabular-nums"
                style={{ color: summary.passed ? 'var(--ok)' : 'var(--bad)' }}
              >
                {summary.pct}%
              </div>
              <div className="stat-lbl">საბოლოო შედეგი</div>
            </div>
            <div className="stat-box">
              <div className="stat-val tabular-nums" style={{ color: 'var(--ok)' }}>
                {summary.correct}
              </div>
              <div className="stat-lbl">სწორი პასუხი</div>
            </div>
            <div className="stat-box">
              <div className="stat-val tabular-nums" style={{ color: 'var(--bad)' }}>
                {summary.wrong}
              </div>
              <div className="stat-lbl">შეცდომა / გამოტოვებული</div>
            </div>
            <div className="stat-box">
              <div className="stat-val tabular-nums">
                {Math.floor(summary.elapsedSec / 60)}წთ {summary.elapsedSec % 60}წმ
              </div>
              <div className="stat-lbl">დახარჯული დრო</div>
            </div>
          </div>
        </div>

        {/* Review Filter & List */}
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 text-base font-extrabold">პასუხების გარჩევა</h3>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setReviewFilter('wrong')}
                className={`ep-btn !py-1.5 !px-3 text-xs min-h-[36px] tabular-nums ${
                  reviewFilter === 'wrong' ? 'active' : ''
                }`}
              >
                მხოლოდ შეცდომები ({summary.wrong})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`ep-btn !py-1.5 !px-3 text-xs min-h-[36px] tabular-nums ${
                  reviewFilter === 'all' ? 'active' : ''
                }`}
              >
                ყველა კითხვა ({summary.total})
              </button>
            </div>
          </div>

          {visibleReview.length === 0 ? (
            <div
              className="rounded-xl p-5 text-center text-sm inline-flex items-center justify-center gap-2 w-full font-bold"
              style={{
                background: 'var(--card-2)',
                border: '1px solid var(--border)',
                color: 'var(--ok)',
              }}
            >
              <Award size={18} strokeWidth={2} />
              <span>შეცდომები არცერთ კითხვაში არ გაქვს!</span>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleReview.map(({ item, idx }) => {
                const exp = aiExplanations[idx];
                const loading = aiLoadingIdx === idx;
                const err = aiErrors[idx];

                return (
                  <div
                    key={idx}
                    className="rounded-xl p-3.5 space-y-2.5"
                    style={{
                      background: 'var(--card-2)',
                      border: `1px solid ${item.isCorrect ? 'var(--border)' : 'var(--bad)'}`,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-bold leading-snug">
                        <span className="tabular-nums mr-1.5" style={{ color: 'var(--muted)' }}>
                          {idx + 1}.
                        </span>
                        <MathText text={item.question.question} />
                      </div>
                      <span
                        className="inline-flex items-center gap-1 text-xs font-bold shrink-0"
                        style={{ color: item.isCorrect ? 'var(--ok)' : 'var(--bad)' }}
                      >
                        {item.isCorrect ? (
                          <>
                            <CheckCircle2 size={14} /> სწორია
                          </>
                        ) : (
                          <>
                            <XCircle size={14} /> შეცდომა
                          </>
                        )}
                      </span>
                    </div>

                    {!isTicket ? (
                      <div className="text-xs space-y-1">
                        <div style={{ color: item.isCorrect ? 'var(--ok)' : 'var(--bad)' }}>
                          შენი პასუხი:{' '}
                          <b>
                            <MathText text={item.userAnswer || 'გამოტოვებული'} />
                          </b>
                        </div>
                        {!item.isCorrect && (
                          <div style={{ color: 'var(--ok)' }}>
                            სწორი პასუხი:{' '}
                            <b>
                              <MathText text={item.question.correct_answer || ''} />
                            </b>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-xs space-y-1">
                        <div style={{ color: 'var(--muted)' }}>
                          სწორი პასუხი:{' '}
                          <span style={{ color: 'var(--text)' }}>
                            <MathText text={item.question.answer || ''} />
                          </span>
                        </div>
                      </div>
                    )}

                    {!item.isCorrect && (
                      <div className="pt-1 space-y-2">
                        {!exp && (
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => requestExplain(idx)}
                            className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px] inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <Sparkles size={13} style={{ color: 'var(--subj-accent)' }} />
                            <span>{loading ? 'Gemini AI ამზადებს ახსნას...' : 'ახსენი რატომ შევცდი'}</span>
                          </button>
                        )}

                        {err && (
                          <div className="text-xs inline-flex items-center gap-1.5" style={{ color: 'var(--bad)' }}>
                            <AlertTriangle size={13} strokeWidth={2} />
                            <span>{err}</span>
                          </div>
                        )}

                        {exp && (
                          <div
                            className="rounded-xl p-3.5 text-sm space-y-2 leading-relaxed"
                            style={{
                              background: 'var(--card)',
                              border: '1px solid var(--subj-accent)',
                            }}
                          >
                            <div>
                              <strong style={{ color: 'var(--bad)' }}>რატომ იყო მცდარი: </strong>
                              <MathText text={exp.whyWrong} />
                            </div>
                            <div>
                              <strong style={{ color: 'var(--ok)' }}>სწორი ლოგიკა: </strong>
                              <MathText text={exp.correctRule} />
                            </div>
                            <div>
                              <strong style={{ color: 'var(--subj-text)' }}>დაიმახსოვრე: </strong>
                              <MathText text={exp.memoryTip} />
                            </div>
                            {onAskGeminiFollowUp && (
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAskGeminiFollowUp(
                                      `ამიხსენი უფრო დეტალურად კითხვა: "${item.question.question}". სწორი პასუხია: "${
                                        item.question.correct_answer || item.question.answer || ''
                                      }".`
                                    )
                                  }
                                  className="ep-btn !py-1.5 !px-3 text-xs min-h-[32px] inline-flex items-center gap-1.5"
                                >
                                  <MessageSquare size={13} strokeWidth={2} />
                                  <span>დამაზუსტებელი კითხვა Gemini-სთან</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
};

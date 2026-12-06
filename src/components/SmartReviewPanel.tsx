import React, { useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Brain,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pin,
  Play,
  ShieldAlert,
  Sparkles,
  Target,
  Trash2,
  Zap,
} from 'lucide-react';
import type { MistakeRecord, SubjectMeta, TrackMode } from '../types';
import {
  SmartReviewGenerator,
  type HighRiskQuestion,
  type SmartReviewAnalysis,
  type SmartTheoryGuide,
  type StructuredReviewPlan,
} from '../utils/SmartReviewGenerator';
import type { AppLanguage } from '../utils/i18n';
import { t } from '../utils/i18n';
import { MathText } from './MathText';

interface SmartReviewPanelProps {
  sb?: SupabaseClient | null;
  track: TrackMode;
  currentSubj: string;
  currentSubjMeta?: SubjectMeta;
  allSubjects: SubjectMeta[];
  analysis: SmartReviewAnalysis;
  activeDeckMode?: string;
  mistakeBank?: MistakeRecord[];
  onStartStructuredSession: (plan: StructuredReviewPlan) => void;
  onJumpToQuestion: (subjKey: string, num: number) => void;
  onResolveMistake?: (id: string) => void;
  onClearResolvedMistakes?: () => void;
  onPracticeMistakes?: (mistakes: MistakeRecord[]) => void;
  onOpenMaterial?: (subjKey: string, topic?: string) => void;
  lang?: AppLanguage;
}

export const SmartReviewPanel: React.FC<SmartReviewPanelProps> = ({
  sb,
  track,
  currentSubj,
  currentSubjMeta,
  allSubjects,
  analysis,
  activeDeckMode,
  mistakeBank = [],
  onStartStructuredSession,
  onJumpToQuestion,
  onResolveMistake,
  onClearResolvedMistakes,
  onPracticeMistakes,
  onOpenMaterial,
  lang = 'ka',
}) => {
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'plan' | 'theory' | 'mistakes'>('plan');
  const [theoryScope, setTheoryScope] = useState<'subject' | 'all'>('subject');
  const [theoryBusy, setTheoryBusy] = useState(false);
  const [theoryError, setTheoryError] = useState('');
  const [theoryMap, setTheoryMap] = useState<Record<string, SmartTheoryGuide>>({});
  const [mistakeFilter, setMistakeFilter] = useState<'unresolved' | 'subject' | 'all'>('unresolved');

  const plan = analysis.structuredPlan;

  const theoryItems: HighRiskQuestion[] = useMemo(() => {
    if (theoryScope === 'subject' && analysis.subjectHighRisk.length > 0) {
      return analysis.subjectHighRisk;
    }
    return analysis.highRiskQuestions;
  }, [theoryScope, analysis]);

  // Persistent Mistake Bank filtered list
  const filteredMistakes = useMemo(() => {
    return mistakeBank.filter((m) => {
      if (m.track && m.track !== track) return false;
      if (mistakeFilter === 'unresolved' && m.resolved) return false;
      if (mistakeFilter === 'subject' && m.subjectKey !== currentSubj) return false;
      return true;
    });
  }, [mistakeBank, track, currentSubj, mistakeFilter]);

  const unresolvedCount = useMemo(() => {
    return mistakeBank.filter((m) => (!m.track || m.track === track) && !m.resolved).length;
  }, [mistakeBank, track]);

  const hasContent = analysis.hasHighRiskData || mistakeBank.length > 0;
  if (!hasContent) {
    return null;
  }

  const cacheKey = `${track}:${
    theoryScope === 'subject' && analysis.subjectHighRisk.length > 0
      ? plan?.targetSubjKey || currentSubj
      : 'ALL'
  }`;
  const currentGuide = theoryMap[cacheKey] || null;
  const targetMeta =
    allSubjects.find((s) => s.key === plan?.targetSubjKey) || currentSubjMeta;

  const handleGenerateTheory = async () => {
    if (theoryBusy || theoryItems.length === 0) return;
    setTheoryBusy(true);
    setTheoryError('');
    try {
      const guide = await SmartReviewGenerator.generateTheoryFromMistakes(sb, {
        track,
        subjectMeta: targetMeta,
        items: theoryItems,
      });
      setTheoryMap((prev) => ({ ...prev, [cacheKey]: guide }));
    } catch (err) {
      setTheoryError(
        err instanceof Error
          ? err.message
          : 'თეორიის გენერაცია ვერ მოხერხდა.'
      );
    } finally {
      setTheoryBusy(false);
    }
  };

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{
        background: 'var(--card)',
        border: `1px solid ${
          activeDeckMode === 'smart' ? 'var(--subj-accent)' : 'var(--border)'
        }`,
      }}
    >
      {/* Compact Suggestion Banner */}
      <div className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{
              background: 'var(--subj-soft)',
              color: 'var(--subj-text)',
            }}
          >
            <Target size={16} />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-extrabold flex items-center gap-1.5 flex-wrap">
              <span>Smart Review &amp; {t('mistake_bank', lang)}</span>
              {activeDeckMode === 'smart' && (
                <span className="text-[11px] font-bold" style={{ color: 'var(--ok)' }}>
                  · აქტიური სესია
                </span>
              )}
            </div>
            <div className="text-[11px] tabular-nums truncate" style={{ color: 'var(--muted)' }}>
              {plan ? `${plan.headline} · ~${plan.estimatedMinutes} წთ` : `შეცდომების ბანკი: ${unresolvedCount} გასამეორებელი`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {plan && (
            <button
              type="button"
              onClick={() => onStartStructuredSession(plan)}
              className={`ep-btn !py-1.5 !px-2.5 text-xs font-bold inline-flex items-center gap-1.5 min-h-[32px] ${
                activeDeckMode === 'smart' ? 'active' : ''
              }`}
              style={{ borderColor: 'var(--subj-accent)', color: 'var(--subj-text)' }}
            >
              <Zap size={13} />
              <span>სტრუქტურირებული სესია ({plan.totalQuestions})</span>
            </button>
          )}

          {/* Mistake Bank Button */}
          <button
            type="button"
            onClick={() => {
              setExpanded(true);
              setActiveTab('mistakes');
            }}
            className={`ep-btn !py-1.5 !px-2.5 text-xs font-bold inline-flex items-center gap-1.5 min-h-[32px] ${
              expanded && activeTab === 'mistakes' ? 'active' : ''
            }`}
            style={{ borderColor: unresolvedCount > 0 ? 'var(--bad)' : 'var(--border)' }}
          >
            <ShieldAlert size={13} style={{ color: unresolvedCount > 0 ? 'var(--bad)' : 'var(--muted)' }} />
            <span>{t('mistake_bank', lang)} ({unresolvedCount})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setExpanded(true);
              setActiveTab('theory');
              if (!currentGuide && !theoryBusy) {
                void handleGenerateTheory();
              }
            }}
            className={`ep-btn !py-1.5 !px-2.5 text-xs font-bold inline-flex items-center gap-1.5 min-h-[32px] ${
              expanded && activeTab === 'theory' ? 'active' : ''
            }`}
          >
            <BookOpen size={13} />
            <span>თეორია</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'ჩაკეცვა' : 'გაშლა'}
            className="ep-btn !p-1.5 text-xs min-h-[32px] inline-flex items-center justify-center"
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {/* Expandable Body */}
      {expanded && (
        <div
          className="px-3 pb-3 pt-2.5 space-y-3"
          style={{
            borderTop: '1px solid var(--border)',
            background: 'var(--card-2)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab('mistakes')}
                className={`ep-btn !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5 ${
                  activeTab === 'mistakes' ? 'active' : ''
                }`}
              >
                <ShieldAlert size={13} />
                <span>{t('mistake_bank', lang)} ({unresolvedCount})</span>
              </button>

              {plan && (
                <button
                  type="button"
                  onClick={() => setActiveTab('plan')}
                  className={`ep-btn !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5 ${
                    activeTab === 'plan' ? 'active' : ''
                  }`}
                >
                  <Zap size={13} />
                  <span>სტრუქტურირებული გეგმა</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('theory')}
                className={`ep-btn !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5 ${
                  activeTab === 'theory' ? 'active' : ''
                }`}
              >
                <BookOpen size={13} />
                <span>თეორია შეცდომებიდან</span>
              </button>
            </div>

            {analysis.examDaysLeft !== null && (
              <span className="text-[11px] font-semibold tabular-nums inline-flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                <Calendar size={12} />
                <span>{analysis.nearestExamTitle}: {analysis.examDaysLeft} დღე დარჩა</span>
              </span>
            )}
          </div>

          {/* TAB: MISTAKE BANK */}
          {activeTab === 'mistakes' && (
            <div className="space-y-3">
              {/* Mistake Bank Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div
                  className="inline-flex items-center gap-0.5 p-0.5 rounded-lg text-xs"
                  style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => setMistakeFilter('unresolved')}
                    className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors border-0 ${
                      mistakeFilter === 'unresolved' ? 'shadow-sm' : ''
                    }`}
                    style={{
                      background: mistakeFilter === 'unresolved' ? 'var(--subj-soft)' : 'transparent',
                      color: mistakeFilter === 'unresolved' ? 'var(--subj-text)' : 'var(--muted)',
                    }}
                  >
                    {t('unresolved_mistakes', lang)} ({unresolvedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMistakeFilter('subject')}
                    className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors border-0 ${
                      mistakeFilter === 'subject' ? 'shadow-sm' : ''
                    }`}
                    style={{
                      background: mistakeFilter === 'subject' ? 'var(--subj-soft)' : 'transparent',
                      color: mistakeFilter === 'subject' ? 'var(--subj-text)' : 'var(--muted)',
                    }}
                  >
                    {currentSubjMeta?.name || 'მიმდინარე საგანი'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMistakeFilter('all')}
                    className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors border-0 ${
                      mistakeFilter === 'all' ? 'shadow-sm' : ''
                    }`}
                    style={{
                      background: mistakeFilter === 'all' ? 'var(--subj-soft)' : 'transparent',
                      color: mistakeFilter === 'all' ? 'var(--subj-text)' : 'var(--muted)',
                    }}
                  >
                    ყველა ({mistakeBank.length})
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {onPracticeMistakes && filteredMistakes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onPracticeMistakes(filteredMistakes)}
                      className="ep-btn primary !py-1 !px-2.5 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Play size={12} />
                      <span>{t('practice_mistakes', lang)} ({filteredMistakes.length})</span>
                    </button>
                  )}

                  {onClearResolvedMistakes && mistakeBank.some((m) => m.resolved) && (
                    <button
                      type="button"
                      onClick={onClearResolvedMistakes}
                      className="ep-btn !py-1 !px-2 text-xs inline-flex items-center gap-1"
                      title={t('clear_resolved', lang)}
                    >
                      <Trash2 size={12} />
                      <span>{t('clear_resolved', lang)}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Mistake Items Grid */}
              {filteredMistakes.length === 0 ? (
                <div className="py-6 text-center space-y-1.5">
                  <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg mx-auto" style={{ background: 'var(--ok-bg)', color: 'var(--ok)' }}>
                    <Award size={18} />
                  </div>
                  <div className="text-xs font-bold text-[var(--ok)]">
                    {t('no_mistakes_yet', lang)}
                  </div>
                  <p className="text-[11px] m-0" style={{ color: 'var(--muted)' }}>
                    აქ ინახება ყველა შეცდომა, რათა არასდროს დაგეკარგოს და საფუძვლიანად გადაიმეორო.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[320px] overflow-y-auto nice-scroll pr-1">
                  {filteredMistakes.map((m) => {
                    const subjMeta = allSubjects.find((s) => s.key === m.subjectKey);
                    return (
                      <div
                        key={m.id}
                        className="rounded-xl p-3 space-y-2 text-xs flex flex-col justify-between"
                        style={{
                          background: 'var(--card)',
                          border: `1px solid ${m.resolved ? 'rgba(16,185,129,0.3)' : 'var(--border)'}`,
                        }}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span
                              className="font-extrabold text-[11px] px-1.5 py-0.5 rounded"
                              style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                            >
                              {subjMeta?.name || m.subjectKey} #{m.questionNum}
                            </span>
                            <span className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                              {new Date(m.timestamp).toLocaleDateString()}
                            </span>
                          </div>

                          <div className="font-semibold leading-relaxed line-clamp-3">
                            <MathText text={m.questionText} />
                          </div>

                          {m.userAnswer && (
                            <div className="text-[11px] leading-snug">
                              <span style={{ color: 'var(--bad)' }}>ავირჩიე: </span>
                              <MathText text={m.userAnswer} />
                            </div>
                          )}

                          {m.correctAnswer && (
                            <div className="text-[11px] leading-snug">
                              <span style={{ color: 'var(--ok)' }}>სწორია: </span>
                              <MathText text={m.correctAnswer} />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-1 pt-1 border-t border-[var(--border)]">
                          <div className="flex items-center gap-1">
                            {onOpenMaterial && (
                              <button
                                type="button"
                                onClick={() => onOpenMaterial(m.subjectKey, m.topic)}
                                title="შესაბამისი მასალა"
                                className="ep-btn !py-0.5 !px-1.5 text-[10.5px] inline-flex items-center gap-1"
                              >
                                <BookOpen size={11} />
                                <span>მასალა</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onJumpToQuestion(m.subjectKey, m.questionNum)}
                              className="ep-btn !py-0.5 !px-1.5 text-[10.5px]"
                            >
                              კითხვაზე გადასვლა
                            </button>
                          </div>

                          {onResolveMistake && !m.resolved && (
                            <button
                              type="button"
                              onClick={() => onResolveMistake(m.id)}
                              className="ep-btn !py-0.5 !px-2 text-[10.5px] font-bold inline-flex items-center gap-1"
                              style={{ color: 'var(--ok)', borderColor: 'rgba(16,185,129,0.4)' }}
                            >
                              <CheckCircle2 size={11} />
                              <span>{t('mark_as_resolved', lang)}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: STRUCTURED REVIEW PLAN */}
          {activeTab === 'plan' && plan && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {plan.phases.map((phase) => (
                  <div
                    key={phase.id}
                    className="rounded-xl p-3 space-y-2"
                    style={{
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                      borderTop: `3px solid ${
                        phase.id === 'critical'
                          ? 'var(--bad)'
                          : phase.id === 'consolidation'
                          ? 'var(--warn)'
                          : 'var(--subj-accent)'
                      }`,
                    }}
                  >
                    <div>
                      <div className="text-xs font-extrabold flex items-center justify-between gap-1">
                        <span>{phase.title}</span>
                        <span className="tabular-nums" style={{ color: 'var(--muted)' }}>
                          {phase.items.length} კითხვა
                        </span>
                      </div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                        {phase.subtitle}
                      </div>
                    </div>

                    <div className="space-y-1 max-h-[155px] overflow-y-auto nice-scroll">
                      {phase.items.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => onJumpToQuestion(item.subjKey, item.num)}
                          className="w-full text-left rounded-lg px-2 py-1.5 text-[11px] transition-colors flex items-start justify-between gap-2"
                          style={{
                            background: 'var(--surface)',
                            color: 'var(--text)',
                            border: '1px solid transparent',
                          }}
                        >
                          <span className="truncate flex-1 font-semibold">
                            #{item.num} · {item.topic || 'ზოგადი'}
                          </span>
                          <span className="tabular-nums shrink-0 font-bold" style={{ color: 'var(--bad)' }}>
                            {item.wrongCount}x
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: THEORY FROM MISTAKES */}
          {activeTab === 'theory' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTheoryScope('subject')}
                    className={`ep-btn !py-1 !px-2.5 text-xs ${
                      theoryScope === 'subject' ? 'active' : ''
                    }`}
                  >
                    {targetMeta?.name || 'მიმდინარე საგანი'} ({analysis.subjectHighRisk.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheoryScope('all')}
                    className={`ep-btn !py-1 !px-2.5 text-xs ${
                      theoryScope === 'all' ? 'active' : ''
                    }`}
                  >
                    ყველა საგანი ({analysis.highRiskQuestions.length})
                  </button>
                </div>

                <button
                  type="button"
                  disabled={theoryBusy || theoryItems.length === 0}
                  onClick={handleGenerateTheory}
                  className="ep-btn primary !py-1 !px-3 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Sparkles size={13} />
                  <span>
                    {theoryBusy ? 'AI ამზადებს თეორიას...' : 'AI თეორიის გენერაცია'}
                  </span>
                </button>
              </div>

              {theoryError && (
                <div className="text-xs font-semibold text-rose-500 inline-flex items-center gap-1.5">
                  <AlertTriangle size={13} />
                  <span>{theoryError}</span>
                </div>
              )}

              {currentGuide && (
                <div
                  className="rounded-xl p-3.5 space-y-3 text-xs sm:text-sm"
                  style={{
                    background: 'var(--card)',
                    border: '1px solid var(--subj-accent)',
                  }}
                >
                  <div className="leading-relaxed">
                    <div className="text-xs font-extrabold mb-1 inline-flex items-center gap-1.5" style={{ color: 'var(--subj-text)' }}>
                      <Brain size={14} />
                      <span>თეორიული მიმოხილვა შენი შეცდომებიდან გამომდინარე</span>
                    </div>
                    <p className="m-0 leading-relaxed">{currentGuide.overview}</p>
                  </div>

                  {currentGuide.keyConcepts.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-extrabold inline-flex items-center gap-1.5">
                        <Pin size={13} style={{ color: 'var(--subj-accent)' }} />
                        <span>ძირითადი ცნებები და კანონზომიერებები</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {currentGuide.keyConcepts.map((kc, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg p-2.5 text-xs space-y-1"
                            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                          >
                            <div className="font-extrabold" style={{ color: 'var(--subj-text)' }}>
                              {kc.concept}
                            </div>
                            <div className="leading-relaxed">{kc.explanation}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(currentGuide.commonPitfalls.length > 0 || currentGuide.quickRules.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                      {currentGuide.commonPitfalls.length > 0 && (
                        <div
                          className="rounded-lg p-2.5 space-y-1"
                          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                        >
                          <div className="font-extrabold inline-flex items-center gap-1.5" style={{ color: 'var(--bad)' }}>
                            <AlertTriangle size={13} />
                            <span>რატომ ხდება შეცდომები</span>
                          </div>
                          <ul className="m-0 pl-4 space-y-1">
                            {currentGuide.commonPitfalls.map((p, i) => (
                              <li key={i}>{p}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {currentGuide.quickRules.length > 0 && (
                        <div
                          className="rounded-lg p-2.5 space-y-1"
                          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                        >
                          <div className="font-extrabold inline-flex items-center gap-1.5" style={{ color: 'var(--ok)' }}>
                            <CheckCircle2 size={13} />
                            <span>დასამახსოვრებელი წესები</span>
                          </div>
                          <ul className="m-0 pl-4 space-y-1">
                            {currentGuide.quickRules.map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

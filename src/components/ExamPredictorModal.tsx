import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { ABITURIENT_DEFAULT_MATERIALS, DEFAULT_MATERIALS } from '../data/constants';
import type { PdfEntry, PlatformStore, SubjectMeta, TrackMode } from '../types';
import type { AppLanguage } from '../utils/i18n';
import { t } from '../utils/i18n';
import { getQuestionsForSubject } from '../utils/platform';

export interface ExamPlanState {
  targetExamName: string;
  targetDate: string;
  targetScore: number;
  dailyGoalQuestions: number;
  notes?: string;
}

interface AiExamForecastResult {
  summary: string;
  predictedTopics: {
    topic: string;
    probabilityPct: number;
    whyLikely: string;
    keyConcepts: string[];
  }[];
  recommendedFocus: string[];
}

interface ExamPredictorModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: PlatformStore;
  track: TrackMode;
  allSubjects: SubjectMeta[];
  currentSubj?: string;
  uploadedPdfs?: PdfEntry[];
  onSavePlan: (plan: ExamPlanState) => void;
  lang?: AppLanguage;
}

export const ExamPredictorModal: React.FC<ExamPredictorModalProps> = ({
  isOpen,
  onClose,
  store,
  track,
  allSubjects,
  currentSubj,
  uploadedPdfs = [],
  onSavePlan,
  lang = 'ka',
}) => {
  const [activeTab, setActiveTab] = useState<'predictor' | 'ai_forecast' | 'planner'>('predictor');

  const defaultDateStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 21);
    return d.toISOString().split('T')[0];
  }, []);

  const currentSubjMeta = useMemo(
    () => allSubjects.find((s) => s.key === currentSubj) || allSubjects[0],
    [allSubjects, currentSubj]
  );

  const [targetExamName, setTargetExamName] = useState(() => {
    const subj = allSubjects.find((s) => s.key === currentSubj);
    return subj ? `${subj.name} გამოცდა` : 'საგამოცდო ტესტირება';
  });
  const [targetDate, setTargetDate] = useState(defaultDateStr);
  const [targetScore, setTargetScore] = useState(90);
  const [dailyGoalQuestions, setDailyGoalQuestions] = useState(25);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // AI Exam Predictor from uploaded materials state
  const [extraMaterialText, setExtraMaterialText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiForecast, setAiForecast] = useState<AiExamForecastResult | null>(null);

  const subjectNotes = useMemo(() => {
    const key = currentSubj || currentSubjMeta?.key || '';
    if (!key) return [];
    const pool =
      track === 'abiturient'
        ? [...ABITURIENT_DEFAULT_MATERIALS, ...(store.abiturientCustomMaterials || [])]
        : track === 'personal'
        ? store.personalCustomMaterials || []
        : [...DEFAULT_MATERIALS, ...(store.customMaterials || [])];
    return pool.filter((m) => m.subj === key);
  }, [store, track, currentSubj, currentSubjMeta]);

  const subjectPdfs = useMemo(() => {
    const key = currentSubj || currentSubjMeta?.key || '';
    if (!key) return [];
    const seen = new Set<string>();
    return [...(store.personalDrivePdfs || []), ...uploadedPdfs].filter((p) => {
      if (p.subj !== key || seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
  }, [store.personalDrivePdfs, uploadedPdfs, currentSubj, currentSubjMeta]);

  const subjectQuestions = useMemo(() => {
    const key = currentSubj || currentSubjMeta?.key || '';
    return key ? getQuestionsForSubject(store, key, track) : [];
  }, [store, track, currentSubj, currentSubjMeta]);

  // Score prediction calculations
  const stats = store.allTime || { answered: 0, correct: 0, totalTimeSec: 0 };
  const accuracyPct =
    stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : 0;

  const currentSubjStats = currentSubj ? store.bySubject?.[currentSubj] : null;
  const subjAcc =
    currentSubjStats && currentSubjStats.answered > 0
      ? Math.round((currentSubjStats.correct / currentSubjStats.answered) * 100)
      : accuracyPct;

  const effectiveBase = subjAcc || accuracyPct || 65;
  const streakBonus = Math.min(8, (store.streakDays || 1) * 1.2);
  const volumeBonus = Math.min(10, Math.floor((stats.answered || 0) / 30) * 1.5);
  const rawPredicted = Math.min(
    99,
    Math.max(35, Math.round(effectiveBase * 0.85 + streakBonus + volumeBonus))
  );
  const rangeMin = Math.max(30, rawPredicted - 4);
  const rangeMax = Math.min(100, rawPredicted + 4);
  const passProb = Math.min(99, Math.max(20, Math.round(rawPredicted * 1.05)));

  const daysRemaining = useMemo(() => {
    if (!targetDate) return 14;
    const diffMs = new Date(targetDate).getTime() - new Date().setHours(0, 0, 0, 0);
    return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  }, [targetDate]);

  const handleSave = () => {
    onSavePlan({
      targetExamName,
      targetDate,
      targetScore,
      dailyGoalQuestions,
    });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2400);
  };

  const handleRunAiPredict = async () => {
    if (aiBusy) return;
    setAiBusy(true);
    setAiError('');
    try {
      const notesChunk = subjectNotes
        .map((n) => `[${n.title}]\n${n.body.slice(0, 2200)}`)
        .join('\n\n');
      const pdfChunk = subjectPdfs.map((p) => `PDF: ${p.name} (${p.folder || ''})`).join('\n');
      const combinedMaterials = [notesChunk, pdfChunk, extraMaterialText.trim()]
        .filter(Boolean)
        .join('\n\n');

      const topicMap: Record<string, number> = {};
      subjectQuestions.forEach((q) => {
        const tp = (q.topic || 'ზოგადი').trim();
        topicMap[tp] = (topicMap[tp] || 0) + 1;
      });
      const topicStats = Object.entries(topicMap)
        .map(([k, v]) => `${k}: ${v} კითხვა`)
        .join(', ');

      const res = await fetch('/api/ai/exam-predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: currentSubjMeta?.name || currentSubj || 'ზოგადი საგანი',
          track,
          materialsText: combinedMaterials,
          topicStats,
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'AI პროგნოზი ვერ მოხერხდა.');
      }
      setAiForecast(data as AiExamForecastResult);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI პროგნოზი ვერ მოხერხდა.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="exam-predictor-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[960] flex items-center justify-center p-3 sm:p-5"
          style={{
            background: 'rgba(5, 8, 18, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
          }}
        >
          <motion.div
            key="exam-predictor-dialog"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="dl-modal-panel w-full max-w-[740px] max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="dl-modal-header px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                  style={{
                    background: 'var(--subj-soft)',
                    color: 'var(--subj-text)',
                    border: '1px solid var(--subj-accent)',
                  }}
                >
                  <Compass size={18} />
                </span>
                <div className="min-w-0">
                  <h3 className="m-0 text-sm sm:text-base font-extrabold truncate font-serif-official">
                    {t('exam_predictor_title', lang)}
                  </h3>
                  <div className="text-[11px] font-semibold tabular-nums mt-0.5" style={{ color: 'var(--muted)' }}>
                    {currentSubjMeta?.name || 'საგანი'} · AI პროგნოზი და სასწავლო დამგეგმავი
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t('close', lang)}
                className="ep-btn !p-1.5"
              >
                <X size={15} />
              </button>
            </div>

            {/* Segmented Mode Selector */}
            <div className="px-4 pt-3 shrink-0 overflow-x-auto nice-scroll">
              <div
                className="inline-flex items-center p-0.5 rounded-lg w-full sm:w-auto"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('predictor')}
                  className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-md text-xs font-bold min-h-[32px] cursor-pointer transition-colors border-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                    activeTab === 'predictor' ? 'shadow-sm' : ''
                  }`}
                  style={{
                    background: activeTab === 'predictor' ? 'var(--card)' : 'transparent',
                    color: activeTab === 'predictor' ? 'var(--text)' : 'var(--muted)',
                  }}
                >
                  <TrendingUp size={13} />
                  <span>{t('tab_predictor', lang)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ai_forecast')}
                  className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-md text-xs font-bold min-h-[32px] cursor-pointer transition-colors border-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                    activeTab === 'ai_forecast' ? 'shadow-sm' : ''
                  }`}
                  style={{
                    background: activeTab === 'ai_forecast' ? 'var(--card)' : 'transparent',
                    color: activeTab === 'ai_forecast' ? 'var(--subj-text)' : 'var(--muted)',
                  }}
                >
                  <Sparkles size={13} />
                  <span>{t('ai_exam_predict_tab', lang)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('planner')}
                  className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-md text-xs font-bold min-h-[32px] cursor-pointer transition-colors border-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                    activeTab === 'planner' ? 'shadow-sm' : ''
                  }`}
                  style={{
                    background: activeTab === 'planner' ? 'var(--card)' : 'transparent',
                    color: activeTab === 'planner' ? 'var(--text)' : 'var(--muted)',
                  }}
                >
                  <CalendarDays size={13} />
                  <span>{t('tab_planner', lang)}</span>
                </button>
              </div>
            </div>

            {/* Tab Body */}
            <div className="flex-1 min-h-0 overflow-y-auto nice-scroll p-4 sm:p-5 space-y-4">
              {activeTab === 'predictor' ? (
                <>
                  {/* Primary Forecast Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div
                      className="rounded-xl p-3.5 space-y-1 text-center"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                        {t('predicted_score', lang)}
                      </div>
                      <div className="text-2xl sm:text-3xl font-extrabold tabular-nums" style={{ color: 'var(--subj-text)' }}>
                        {rawPredicted} <span className="text-xs font-semibold">/ 100</span>
                      </div>
                      <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                        დიაპაზონი: {rangeMin} – {rangeMax} ქულა
                      </div>
                    </div>

                    <div
                      className="rounded-xl p-3.5 space-y-1 text-center"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                        {t('pass_probability', lang)}
                      </div>
                      <div className="text-2xl sm:text-3xl font-extrabold tabular-nums" style={{ color: 'var(--ok)' }}>
                        {passProb}%
                      </div>
                      <div className="text-[11px] font-semibold" style={{ color: 'var(--ok)' }}>
                        სტაბილური მაჩვენებელი
                      </div>
                    </div>

                    <div
                      className="rounded-xl p-3.5 space-y-1 text-center"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                        {t('readiness_level', lang)}
                      </div>
                      <div className="text-2xl sm:text-3xl font-extrabold">
                        {rawPredicted >= 85 ? 'მაღალი' : rawPredicted >= 70 ? 'საშუალო' : 'მოსამზადებელი'}
                      </div>
                      <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                        სიზუსტე: {subjAcc}%
                      </div>
                    </div>
                  </div>

                  <div
                    className="rounded-xl p-3.5 space-y-2.5 text-xs leading-relaxed"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                  >
                    <div className="font-extrabold flex items-center gap-1.5" style={{ color: 'var(--subj-text)' }}>
                      <Sparkles size={14} />
                      <span>როგორ გავზარდოთ პროგნოზირებული ქულა კიდევ +10 ქულით?</span>
                    </div>
                    <ul className="m-0 pl-4 space-y-1.5" style={{ color: 'var(--text)' }}>
                      <li>
                        <strong>შეცდომების ბანკი:</strong> შეცდომების გადამეორება სმარტ რევიუს მეშვეობით საშუალოდ 7-12 ქულით ზრდის რეალურ საგამოცდო შედეგს.
                      </li>
                      <li>
                        <strong>დროის მენეჯმენტი:</strong> პასუხის საშუალო დრო შეინარჩუნე 45–60 წამის ფარგლებში, რათა საგამოცდო დრო არ ამოგეწუროთ.
                      </li>
                      <li>
                        <strong>ფოკუს რეჟიმი:</strong> ყოველდღიურად მინიმუმ 25-წუთიანი მშვიდი სესია გაიარე უყურადღებო შეცდომების შესამცირებლად.
                      </li>
                    </ul>
                  </div>
                </>
              ) : activeTab === 'ai_forecast' ? (
                <>
                  {/* Detected Uploaded Materials Summary + Extra Paste */}
                  <div
                    className="rounded-xl p-3.5 space-y-3 text-xs"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-extrabold flex items-center gap-1.5">
                        <FileText size={14} style={{ color: 'var(--subj-accent)' }} />
                        <span>
                          {lang === 'en'
                            ? 'Uploaded Notes & Materials Analyzed:'
                            : 'აღმოჩენილი ატვირთული მასალა და კონსპექტები:'}
                        </span>
                      </div>
                      <span className="tabular-nums font-bold" style={{ color: 'var(--subj-text)' }}>
                        {subjectNotes.length} კონსპექტი · {subjectPdfs.length} PDF · {subjectQuestions.length} კითხვა
                      </span>
                    </div>

                    <textarea
                      rows={3}
                      value={extraMaterialText}
                      onChange={(e) => setExtraMaterialText(e.target.value)}
                      placeholder={
                        lang === 'en'
                          ? 'Optional: paste syllabus or lecture notes here to refine what will be on the exam...'
                          : 'არასავალდებულო: დაამატე სილაბუსი ან ლექციის თემები, რათა AI-მ კიდევ უფრო ზუსტად გითხრას რა შეხვდება გამოცდაზე...'
                      }
                      className="ep-textarea w-full text-xs"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {lang === 'en'
                          ? 'Gemini analyzes uploaded notes, PDFs, and topic distribution.'
                          : 'Gemini აანალიზებს ატვირთულ მასალას და გიჩვენებს ყველაზე მაღალი ალბათობის საგამოცდო თემებს.'}
                      </span>
                      <button
                        type="button"
                        disabled={aiBusy}
                        onClick={handleRunAiPredict}
                        className="ep-btn primary ep-oct-btn !py-1.5 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Sparkles size={13} />
                        <span>
                          {aiBusy
                            ? lang === 'en'
                              ? 'Analyzing materials...'
                              : 'AI აანალიზებს...'
                            : lang === 'en'
                            ? 'Predict Exam Topics'
                            : 'რა შეხვდება გამოცდაზე?'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {aiError && (
                    <div className="text-xs font-semibold text-rose-500 px-1 flex items-center gap-1.5">
                      <AlertTriangle size={13} className="shrink-0" />
                      <span>{aiError}</span>
                    </div>
                  )}

                  {aiForecast && (
                    <div className="space-y-3">
                      {aiForecast.summary && (
                        <div
                          className="rounded-xl p-3 text-xs leading-relaxed font-semibold flex items-start gap-2"
                          style={{
                            background: 'var(--subj-soft)',
                            border: '1px solid var(--subj-accent)',
                            color: 'var(--text)',
                          }}
                        >
                          <Sparkles size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--subj-accent)' }} />
                          <span>{aiForecast.summary}</span>
                        </div>
                      )}

                      <div className="space-y-2">
                        {aiForecast.predictedTopics.map((item, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl p-3 space-y-1.5 text-xs"
                            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold text-sm">{item.topic}</span>
                              <span
                                className="px-2 py-0.5 rounded font-extrabold tabular-nums text-[11px]"
                                style={{
                                  background:
                                    item.probabilityPct >= 80
                                      ? 'rgba(16,185,129,0.16)'
                                      : 'rgba(245,158,11,0.16)',
                                  color: item.probabilityPct >= 80 ? 'var(--ok)' : 'var(--warn)',
                                }}
                              >
                                {item.probabilityPct}% ალბათობა
                              </span>
                            </div>
                            <p className="m-0 leading-relaxed" style={{ color: 'var(--muted)' }}>
                              {item.whyLikely}
                            </p>
                            {item.keyConcepts && item.keyConcepts.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {item.keyConcepts.map((kc, kIdx) => (
                                  <span
                                    key={kIdx}
                                    className="px-2 py-0.5 rounded text-[11px] font-semibold"
                                    style={{
                                      background: 'var(--card)',
                                      border: '1px solid var(--border)',
                                    }}
                                  >
                                    {kc}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {aiForecast.recommendedFocus.length > 0 && (
                        <div
                          className="rounded-xl p-3 space-y-1.5 text-xs"
                          style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                        >
                          <div className="font-extrabold flex items-center gap-1.5" style={{ color: 'var(--subj-text)' }}>
                            <CheckCircle2 size={14} />
                            <span>პრიორიტეტული გამეორების გეგმა:</span>
                          </div>
                          <ul className="m-0 pl-4 space-y-1">
                            {aiForecast.recommendedFocus.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* Planner Config */}
                  <div
                    className="rounded-xl p-4 space-y-3.5"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                          გამოცდის დასახელება:
                        </label>
                        <input
                          type="text"
                          value={targetExamName}
                          onChange={(e) => setTargetExamName(e.target.value)}
                          className="ep-input w-full"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                          {t('target_exam_date', lang)}:
                        </label>
                        <input
                          type="date"
                          value={targetDate}
                          onChange={(e) => setTargetDate(e.target.value)}
                          className="ep-input w-full"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                          სამიზნე ქულა (0-100):
                        </label>
                        <input
                          type="number"
                          min={50}
                          max={100}
                          value={targetScore}
                          onChange={(e) => setTargetScore(Number(e.target.value))}
                          className="ep-input w-full"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                          დღიური კითხვების გეგმა:
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={200}
                          value={dailyGoalQuestions}
                          onChange={(e) => setDailyGoalQuestions(Number(e.target.value))}
                          className="ep-input w-full"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="text-xs font-bold tabular-nums flex items-center gap-1.5" style={{ color: 'var(--subj-text)' }}>
                        <Clock size={13} />
                        <span>დარჩენილია: {daysRemaining} დღე</span>
                      </div>

                      <button
                        type="button"
                        onClick={handleSave}
                        className="ep-btn primary ep-oct-btn !py-1.5 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        {saveSuccess ? <Check size={13} /> : <CheckCircle2 size={13} />}
                        <span>{saveSuccess ? 'შენახულია' : 'გეგმის შენახვა'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Phased Milestones */}
                  <div className="space-y-2 text-xs">
                    <div className="font-extrabold" style={{ color: 'var(--subj-text)' }}>
                      საგამოცდო მომზადების ფაზები ({daysRemaining} დღე):
                    </div>

                    <div
                      className="rounded-xl p-3 space-y-1"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="font-bold flex items-center justify-between">
                        <span>ფაზა 1: შეცდომების ბანკი და თეორია</span>
                        <span className="text-[11px] font-semibold" style={{ color: 'var(--ok)' }}>დღეები 1 - {Math.ceil(daysRemaining * 0.35)}</span>
                      </div>
                      <p className="m-0 text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                        გაასუფთავე ყველა დაგროვილი შეცდომა სმარტ რევიუში და წაიკითხე შესაბამისი დამატებითი მასალა.
                      </p>
                    </div>

                    <div
                      className="rounded-xl p-3 space-y-1"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="font-bold flex items-center justify-between">
                        <span>ფაზა 2: თემატური ვარჯიში და სიჩქარე</span>
                        <span className="text-[11px] font-semibold" style={{ color: 'var(--warn)' }}>დღეები {Math.ceil(daysRemaining * 0.35) + 1} - {Math.ceil(daysRemaining * 0.75)}</span>
                      </div>
                      <p className="m-0 text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                        გაიარე თემატური ხის (Topic Graph) ყველა საკითხი ტაიმერით. დღეში {dailyGoalQuestions} კითხვა.
                      </p>
                    </div>

                    <div
                      className="rounded-xl p-3 space-y-1"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="font-bold flex items-center justify-between">
                        <span>ფაზა 3: სრული სიმულაცია და რევიზია</span>
                        <span className="text-[11px] font-semibold" style={{ color: 'var(--subj-accent)' }}>დღეები {Math.ceil(daysRemaining * 0.75) + 1} - {daysRemaining}</span>
                      </div>
                      <p className="m-0 text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                        ჩააბარე სრული საგამოცდო სიმულატორი გამოცდის რეალური დროითა და პირობებით.
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Layers,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { FlashcardItem, QuestionItem, SubjectMeta, TrackMode } from '../types';
import {
  computeSm2Outcome,
  formatIntervalLabel,
  isFlashcardDue,
  reviewFlashcardSM2,
} from '../utils/platform';
import { MathText, containsMathNotation } from './MathText';

interface FlashcardsViewProps {
  track: TrackMode;
  allSubjects: SubjectMeta[];
  flashcards: FlashcardItem[];
  getSubjectQuestions: (subjKey: string) => QuestionItem[];
  onUpdateFlashcards: (next: FlashcardItem[], xpEarned?: number) => void;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  track,
  allSubjects,
  flashcards,
  getSubjectQuestions,
  onUpdateFlashcards,
}) => {
  const [selectedSubj, setSelectedSubj] = useState<string>('__ALL__');
  const [studyScope, setStudyScope] = useState<'due' | 'all'>('due');
  const [flipped, setFlipped] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [reviewedInSession, setReviewedInSession] = useState(0);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newSubj, setNewSubj] = useState<string>(allSubjects[0]?.key || 'physics');
  const [importNotice, setImportNotice] = useState('');

  useEffect(() => {
    if (allSubjects.length && !allSubjects.some((s) => s.key === newSubj)) {
      setNewSubj(allSubjects[0].key);
    }
  }, [allSubjects, newSubj]);

  const trackCards = useMemo(
    () => flashcards.filter((c) => c.track === track),
    [flashcards, track]
  );

  const filteredCards = useMemo(() => {
    const bySubj =
      selectedSubj === '__ALL__'
        ? trackCards
        : trackCards.filter((c) => c.subjectKey === selectedSubj);
    if (studyScope === 'due') {
      const now = Date.now();
      return bySubj.filter((c) => isFlashcardDue(c, now));
    }
    return bySubj;
  }, [trackCards, selectedSubj, studyScope]);

  const stats = useMemo(() => {
    const now = Date.now();
    const total = trackCards.length;
    const due = trackCards.filter((c) => isFlashcardDue(c, now)).length;
    const mastered = trackCards.filter((c) => c.repetitions >= 3 && c.intervalDays >= 4).length;
    const fresh = trackCards.filter((c) => c.repetitions === 0).length;
    return { total, due, mastered, fresh };
  }, [trackCards]);

  const activeCard =
    filteredCards.length > 0
      ? filteredCards[Math.min(cardIdx, filteredCards.length - 1)]
      : null;

  useEffect(() => {
    setFlipped(false);
    setCardIdx(0);
  }, [selectedSubj, studyScope, track]);

  const handleRate = useCallback(
    (rating: 1 | 2 | 3 | 4) => {
      if (!activeCard) return;
      const updated = reviewFlashcardSM2(activeCard, rating);
      const nextList = flashcards.map((c) => (c.id === activeCard.id ? updated : c));
      const xp = rating >= 3 ? 5 : 2;
      onUpdateFlashcards(nextList, xp);
      setReviewedInSession((n) => n + 1);
      setFlipped(false);
      if (studyScope === 'all') {
        setCardIdx((prev) =>
          filteredCards.length > 1 ? (prev + 1) % filteredCards.length : 0
        );
      } else {
        setCardIdx(0);
      }
    },
    [activeCard, flashcards, onUpdateFlashcards, studyScope, filteredCards.length]
  );

  // Keyboard shortcuts inside Flashcards view: Space/Enter flip, 1..4 rate
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      if (!activeCard) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleRate(Number(e.key) as 1 | 2 | 3 | 4);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCard, flipped, handleRate]);

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFront.trim() || !newBack.trim()) return;
    const now = new Date().toISOString();
    const created: FlashcardItem = {
      id: `fc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subjectKey: newSubj || allSubjects[0]?.key || 'physics',
      track,
      front: newFront.trim(),
      back: newBack.trim(),
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
    };
    onUpdateFlashcards([created, ...flashcards], 5);
    setNewFront('');
    setNewBack('');
    setCreatorOpen(false);
  };

  const handleImportFromSubject = (subjKey: string) => {
    const targetSubj = subjKey === '__ALL__' ? allSubjects[0]?.key : subjKey;
    if (!targetSubj) return;
    const qs = getSubjectQuestions(targetSubj);
    const existingFronts = new Set(
      trackCards.filter((c) => c.subjectKey === targetSubj).map((c) => c.front.trim())
    );
    const now = new Date().toISOString();
    const toAdd: FlashcardItem[] = [];

    for (const q of qs) {
      const frontText = q.question.trim();
      const backText = (q.correct_answer || q.answer || '').trim();
      if (!frontText || !backText || existingFronts.has(frontText)) continue;
      existingFronts.add(frontText);
      toAdd.push({
        id: `fc_imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        subjectKey: targetSubj,
        track,
        front: frontText,
        back: backText,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        dueAt: now,
        createdAt: now,
      });
      if (toAdd.length >= 15) break;
    }

    if (!toAdd.length) {
      setImportNotice('ამ საგნიდან ყველა კითხვა უკვე დამატებულია ან პასუხები ცარიელია.');
      setTimeout(() => setImportNotice(''), 3500);
      return;
    }

    onUpdateFlashcards([...toAdd, ...flashcards], 10);
    setImportNotice(`დაემატა ${toAdd.length} ფლეშბარათი ტესტებიდან.`);
    setTimeout(() => setImportNotice(''), 3500);
  };

  const handleDeleteCard = (id: string) => {
    onUpdateFlashcards(flashcards.filter((c) => c.id !== id));
    setFlipped(false);
  };

  const intervalPreviews = useMemo(() => {
    if (!activeCard) return null;
    return {
      1: formatIntervalLabel(computeSm2Outcome(activeCard, 1).intervalDays),
      2: formatIntervalLabel(computeSm2Outcome(activeCard, 2).intervalDays),
      3: formatIntervalLabel(computeSm2Outcome(activeCard, 3).intervalDays),
      4: formatIntervalLabel(computeSm2Outcome(activeCard, 4).intervalDays),
    };
  }, [activeCard]);

  const subjectMap = useMemo(() => {
    const m = new Map<string, SubjectMeta>();
    allSubjects.forEach((s) => m.set(s.key, s));
    return m;
  }, [allSubjects]);

  return (
    <section className="space-y-4">
      {/* Header & KPI Strip */}
      <div
        className="rounded-2xl p-4 sm:p-5 space-y-4"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="m-0 text-lg sm:text-xl font-extrabold flex items-center gap-2">
              <Layers size={20} style={{ color: 'var(--subj-accent)' }} />
              <span>ფლეშბარათები და ინტერვალური გამეორება</span>
            </h1>
            <p className="m-0 mt-1 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
              SM-2 ჭკვიანი გამეორება — რთული საკითხები მალე ბრუნდება, ნასწავლი კი უფრო იშვიათად.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleImportFromSubject(selectedSubj)}
              className="ep-btn !py-2 !px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download size={14} />
              <span>ტესტებიდან იმპორტი</span>
            </button>
            <button
              type="button"
              onClick={() => setCreatorOpen((v) => !v)}
              className="ep-btn primary !py-2 !px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus size={14} />
              <span>ახალი ბარათი</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'დღეს გასამეორებელი', val: stats.due, accent: 'var(--subj-text)' },
            { label: 'სულ ბარათი', val: stats.total, accent: 'var(--text)' },
            { label: 'ათვისებული', val: stats.mastered, accent: 'var(--ok)' },
            { label: 'ამ სესიაში გავლილი', val: reviewedInSession, accent: 'var(--accent)' },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-xl p-3"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                {k.label}
              </div>
              <div className="text-xl font-extrabold tabular-nums mt-1" style={{ color: k.accent }}>
                {k.val}
              </div>
            </div>
          ))}
        </div>

        {importNotice && (
          <div
            className="rounded-xl px-3 py-2 text-xs font-semibold"
            style={{
              background: 'var(--subj-soft)',
              color: 'var(--subj-text)',
              border: '1px solid var(--subj-accent)',
            }}
          >
            {importNotice}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedSubj('__ALL__')}
              className="ep-btn !py-1.5 !px-3 text-xs whitespace-nowrap"
              style={{
                background: selectedSubj === '__ALL__' ? 'var(--subj-soft)' : 'var(--card-2)',
                color: selectedSubj === '__ALL__' ? 'var(--subj-text)' : 'var(--muted)',
                borderColor: selectedSubj === '__ALL__' ? 'var(--subj-accent)' : 'var(--border)',
              }}
            >
              ყველა საგანი ({trackCards.length})
            </button>
            {allSubjects.map((s) => {
              const cnt = trackCards.filter((c) => c.subjectKey === s.key).length;
              const active = selectedSubj === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSelectedSubj(s.key)}
                  className="ep-btn !py-1.5 !px-3 text-xs whitespace-nowrap tabular-nums"
                  style={{
                    background: active ? 'var(--subj-soft)' : 'var(--card-2)',
                    color: active ? 'var(--subj-text)' : 'var(--muted)',
                    borderColor: active ? 'var(--subj-accent)' : 'var(--border)',
                  }}
                >
                  {s.icon} {s.name} ({cnt})
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center gap-1 p-1 rounded-xl"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setStudyScope('due')}
              className="ep-btn !py-1 !px-2.5 text-xs whitespace-nowrap"
              style={{
                background: studyScope === 'due' ? 'var(--subj-soft)' : 'transparent',
                color: studyScope === 'due' ? 'var(--subj-text)' : 'var(--muted)',
                borderColor: studyScope === 'due' ? 'var(--subj-accent)' : 'transparent',
              }}
            >
              დღის რიგი
            </button>
            <button
              type="button"
              onClick={() => setStudyScope('all')}
              className="ep-btn !py-1 !px-2.5 text-xs whitespace-nowrap"
              style={{
                background: studyScope === 'all' ? 'var(--subj-soft)' : 'transparent',
                color: studyScope === 'all' ? 'var(--subj-text)' : 'var(--muted)',
                borderColor: studyScope === 'all' ? 'var(--subj-accent)' : 'transparent',
              }}
            >
              ყველა ბარათი
            </button>
          </div>
        </div>
      </div>

      {/* Add Custom Flashcard Form */}
      {creatorOpen && (
        <form
          onSubmit={handleAddCard}
          className="rounded-2xl p-4 space-y-3"
          style={{ background: 'var(--card)', border: '1px solid var(--subj-accent)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-sm font-extrabold">ახალი ფლეშბარათის შექმნა</h2>
            <select
              value={newSubj}
              onChange={(e) => setNewSubj(e.target.value)}
              className="ep-select !py-1.5 text-xs"
            >
              {allSubjects.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">წინა მხარე (კითხვა / ტერმინი)</label>
              <textarea
                rows={3}
                required
                value={newFront}
                onChange={(e) => setNewFront(e.target.value)}
                placeholder="მაგ: რა არის ომის კანონი წრედის უბნისთვის?"
                className="ep-input w-full text-sm resize-y"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">უკანა მხარე (პასუხი / ფორმულა)</label>
              <textarea
                rows={3}
                required
                value={newBack}
                onChange={(e) => setNewBack(e.target.value)}
                placeholder="მაგ: $I = \frac{U}{R}$ — დენის ძალა..."
                className="ep-input w-full text-sm resize-y"
              />
            </div>
          </div>

          {(containsMathNotation(newFront) || containsMathNotation(newBack)) && (
            <div
              className="rounded-xl p-3 text-xs space-y-1.5"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="font-bold" style={{ color: 'var(--subj-text)' }}>
                ფორმულის წინასწარი ნახვა:
              </div>
              {newFront.trim() && (
                <div>
                  <MathText text={newFront} />
                </div>
              )}
              {newBack.trim() && (
                <div style={{ color: 'var(--muted)' }}>
                  <MathText text={newBack} />
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setCreatorOpen(false)} className="ep-btn text-xs">
              გაუქმება
            </button>
            <button type="submit" className="ep-btn primary text-xs">
              შენახვა
            </button>
          </div>
        </form>
      )}

      {/* Active Flashcard Flip Stage */}
      {activeCard ? (
        <div
          className="rounded-2xl p-5 sm:p-8 space-y-5"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--muted)' }}>
            <div className="flex items-center gap-2 font-semibold">
              <span>{subjectMap.get(activeCard.subjectKey)?.name || activeCard.subjectKey}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                ბარათი {Math.min(cardIdx + 1, filteredCards.length)} / {filteredCards.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">გამეორებები: {activeCard.repetitions}</span>
            </div>

            <button
              type="button"
              onClick={() => handleDeleteCard(activeCard.id)}
              className="ep-btn !p-1.5 text-xs"
              title="ბარათის წაშლა"
            >
              <Trash2 size={14} />
            </button>
          </div>

          {/* Flip Card Surface */}
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="w-full min-h-[220px] sm:min-h-[260px] rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-transform duration-150 active:scale-[0.99]"
            style={{
              background: flipped ? 'var(--subj-soft)' : 'var(--card-2)',
              border: `1.5px solid ${flipped ? 'var(--subj-accent)' : 'var(--border)'}`,
              color: 'var(--text)',
            }}
          >
            <div className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: flipped ? 'var(--subj-text)' : 'var(--muted)' }}>
              {flipped ? 'პასუხი / განმარტება' : 'კითხვა / ტერმინი — დააკლიკე გადასაბრუნებლად (Space)'}
            </div>
            <div className="text-lg sm:text-xl font-bold leading-relaxed max-w-2xl whitespace-pre-wrap">
              <MathText text={flipped ? activeCard.back : activeCard.front} />
            </div>
          </button>

          {/* Rating / Flip Controls */}
          {!flipped ? (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="ep-btn primary !py-2.5 !px-6 text-sm font-extrabold flex items-center gap-2"
              >
                <RotateCw size={16} />
                <span>პასუხის ნახვა</span>
              </button>
            </div>
          ) : (
            intervalPreviews && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => handleRate(1)}
                  className="ep-btn !py-2.5 flex flex-col items-center gap-0.5"
                  style={{ borderColor: 'var(--bad)', color: 'var(--bad)' }}
                >
                  <span className="text-xs sm:text-sm font-extrabold">1. თავიდან</span>
                  <span className="text-xs opacity-85 tabular-nums">{intervalPreviews[1]}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRate(2)}
                  className="ep-btn !py-2.5 flex flex-col items-center gap-0.5"
                  style={{ borderColor: 'var(--warn)', color: 'var(--warn)' }}
                >
                  <span className="text-xs sm:text-sm font-extrabold">2. რთული</span>
                  <span className="text-xs opacity-85 tabular-nums">{intervalPreviews[2]}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRate(3)}
                  className="ep-btn !py-2.5 flex flex-col items-center gap-0.5"
                  style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
                >
                  <span className="text-xs sm:text-sm font-extrabold">3. კარგი</span>
                  <span className="text-xs opacity-85 tabular-nums">{intervalPreviews[3]}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRate(4)}
                  className="ep-btn !py-2.5 flex flex-col items-center gap-0.5"
                  style={{ borderColor: 'var(--ok)', color: 'var(--ok)' }}
                >
                  <span className="text-xs sm:text-sm font-extrabold">4. ადვილი</span>
                  <span className="text-xs opacity-85 tabular-nums">{intervalPreviews[4]}</span>
                </button>
              </div>
            )
          )}
        </div>
      ) : (
        <div
          className="rounded-2xl p-8 text-center space-y-3"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <CheckCircle2 size={36} className="mx-auto" style={{ color: 'var(--ok)' }} />
          <h2 className="m-0 text-base font-extrabold">
            {studyScope === 'due'
              ? 'დღის ყველა გასამეორებელი ბარათი დასრულებულია!'
              : 'ამ საგანში ჯერ ბარათები არ არის'}
          </h2>
          <p className="m-0 text-xs max-w-md mx-auto" style={{ color: 'var(--muted)' }}>
            შეგიძლია გადართო „ყველა ბარათი“ რეჟიმზე, შექმნა ახალი ბარათი ან ერთ კლიკზე დააიმპორტო საგნის ტესტებიდან.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {studyScope === 'due' && trackCards.length > 0 && (
              <button
                type="button"
                onClick={() => setStudyScope('all')}
                className="ep-btn primary text-xs"
              >
                ყველა ბარათის ნახვა ({trackCards.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => handleImportFromSubject(selectedSubj)}
              className="ep-btn text-xs flex items-center gap-1.5"
            >
              <Sparkles size={14} />
              <span>ტესტებიდან ბარათების შევსება</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

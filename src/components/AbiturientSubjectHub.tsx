import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  FolderPlus,
  Headphones,
  HelpCircle,
  Layers,
  PenLine,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { HudIcon } from './HudIcon';
import type { PlatformStore, SubjectExamVariantGroup, SubjectMeta } from '../types';
import {
  computeSoftAndTextFromColor,
  getQuestionsForSubject,
  getSubjectExamVariants,
} from '../utils/platform';

interface AbiturientSubjectHubProps {
  store: PlatformStore;
  semesters: string[];
  allSubjects: SubjectMeta[];
  currentSemester: string;
  currentSubj: string;
  defaultExpanded?: boolean;
  isAdmin?: boolean;
  titleOverride?: string;
  subtitleOverride?: string;
  onSelectSemester: (sem: string) => void;
  onSelectSubject?: (subjKey: string) => void;
  onStartQuizWithVariant?: (
    subjKey: string,
    opts?: {
      year?: number | null;
      variant?: string | null;
      taskKind?: 'all' | 'standard' | 'listening' | 'text_edit';
    }
  ) => void;
  onSaveSubjectExamVariants?: (subjKey: string, groups: SubjectExamVariantGroup[]) => void;
  onOpenBuilderForTask?: (opts: {
    subjKey: string;
    year?: number;
    variant?: string;
    mode?: 'standard' | 'listening' | 'text_edit';
  }) => void;
  onOpenAddGroup: () => void;
  onToggleStar?: (subjKey: string) => void;
  onToggleTag?: (subjKey: string, tagLabel: string) => void;
}

export const AbiturientSubjectHub: React.FC<AbiturientSubjectHubProps> = ({
  store,
  semesters,
  allSubjects,
  currentSemester,
  currentSubj,
  defaultExpanded,
  isAdmin = false,
  titleOverride,
  subtitleOverride,
  onSelectSemester,
  onSelectSubject,
  onStartQuizWithVariant,
  onOpenAddGroup,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [catalogExpanded, setCatalogExpanded] = useState<boolean>(
    defaultExpanded !== undefined ? defaultExpanded : true
  );

  // Popup modal state for Year & Variant & Task Format Dropboxes
  const [modalSubjKey, setModalSubjKey] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedVariant, setSelectedVariant] = useState<string>('all');
  const [selectedTaskKind, setSelectedTaskKind] = useState<'all' | 'standard' | 'listening' | 'text_edit'>('standard');

  const activeMeta = useMemo(
    () => allSubjects.find((s) => s.key === currentSubj) || allSubjects[0],
    [allSubjects, currentSubj]
  );

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allSubjects.filter((s) => {
      if (currentSemester !== '__ALL__' && s.semester !== currentSemester) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.tag || '').toLowerCase().includes(q) ||
        s.semester.toLowerCase().includes(q)
      );
    });
    return list;
  }, [allSubjects, currentSemester, searchQuery]);

  const activeColorInfo = activeMeta
    ? computeSoftAndTextFromColor(activeMeta.color || '#8b5cf6', store.theme)
    : { soft: 'var(--subj-soft)', text: 'var(--subj-text)' };

  const modalMeta = useMemo(
    () => (modalSubjKey ? allSubjects.find((s) => s.key === modalSubjKey) || null : null),
    [allSubjects, modalSubjKey]
  );

  const modalQuestions = useMemo(
    () => (modalSubjKey ? getQuestionsForSubject(store, modalSubjKey, 'abiturient') : []),
    [store, modalSubjKey]
  );

  const modalListeningQuestions = useMemo(
    () => modalQuestions.filter((q) => q.questionKind === 'listening' || Boolean(q.audioUrl)),
    [modalQuestions]
  );

  const modalTextEditQuestions = useMemo(
    () =>
      modalQuestions.filter(
        (q) => q.questionKind === 'text_edit' || Boolean(q.incorrectText && q.correctText)
      ),
    [modalQuestions]
  );

  const modalVariantGroups = useMemo(() => {
    if (!modalSubjKey) return [];
    const base = getSubjectExamVariants(store, modalSubjKey).map((g) => ({
      year: g.year,
      variants: [...g.variants],
    }));
    const byYear = new Map<number, string[]>(base.map((g) => [g.year, [...g.variants]]));
    modalQuestions.forEach((q) => {
      if (q.year && Number.isFinite(q.year)) {
        const list = byYear.get(q.year) || ['I ვარიანტი', 'II ვარიანტი'];
        if (q.variant && !list.includes(q.variant)) {
          list.push(q.variant);
        }
        byYear.set(q.year, list);
      }
    });
    return Array.from(byYear.entries())
      .map(([year, variants]) => ({ year, variants }))
      .sort((a, b) => b.year - a.year);
  }, [store, modalSubjKey, modalQuestions]);

  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    modalVariantGroups.forEach((g) => yearsSet.add(g.year));
    modalQuestions.forEach((q) => {
      if (q.year && Number.isFinite(q.year)) yearsSet.add(q.year);
    });
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [modalVariantGroups, modalQuestions]);

  const availableVariants = useMemo(() => {
    if (selectedYear === 'all') {
      const allVars = new Set<string>();
      modalVariantGroups.forEach((g) => g.variants.forEach((v) => allVars.add(v)));
      modalQuestions.forEach((q) => {
        if (q.variant) allVars.add(q.variant);
      });
      return Array.from(allVars).sort();
    }
    const numY = parseInt(selectedYear, 10);
    const grp = modalVariantGroups.find((g) => g.year === numY);
    const setVars = new Set<string>(grp ? grp.variants : []);
    modalQuestions
      .filter((q) => q.year === numY && q.variant)
      .forEach((q) => setVars.add(q.variant!));
    return Array.from(setVars).sort();
  }, [selectedYear, modalVariantGroups, modalQuestions]);

  const hasListeningTasks = useMemo(
    () => modalMeta?.key === 'eng_abi' || modalListeningQuestions.length > 0,
    [modalMeta, modalListeningQuestions]
  );

  const hasTextEditTasks = useMemo(
    () => modalMeta?.key === 'geo_lit' || modalTextEditQuestions.length > 0,
    [modalMeta, modalTextEditQuestions]
  );

  const openSubjectModal = (subjKey: string) => {
    if (modalSubjKey === subjKey) {
      setModalSubjKey(null);
      return;
    }
    setModalSubjKey(subjKey);
    const subQ = getQuestionsForSubject(store, subjKey, 'abiturient');
    const years = Array.from(
      new Set(subQ.map((q) => q.year).filter((y): y is number => Boolean(y && Number.isFinite(y))))
    ).sort((a, b) => b - a);

    if (years.length > 0) {
      setSelectedYear(String(years[0]));
    } else {
      setSelectedYear('all');
    }
    setSelectedVariant('all');
    setSelectedTaskKind('standard');
  };

  const matchingQuestions = useMemo(() => {
    return modalQuestions.filter((q) => {
      if (selectedYear !== 'all' && q.year !== parseInt(selectedYear, 10)) return false;
      if (selectedVariant !== 'all' && (q.variant || '').trim() !== selectedVariant.trim()) return false;
      if (selectedTaskKind === 'listening') {
        return q.questionKind === 'listening' || Boolean(q.audioUrl);
      }
      if (selectedTaskKind === 'text_edit') {
        return q.questionKind === 'text_edit' || Boolean(q.incorrectText && q.correctText);
      }
      if (selectedTaskKind === 'standard') {
        return (
          q.questionKind !== 'listening' &&
          !q.audioUrl &&
          q.questionKind !== 'text_edit' &&
          !(q.incorrectText && q.correctText)
        );
      }
      return true;
    });
  }, [modalQuestions, selectedYear, selectedVariant, selectedTaskKind]);

  const launchQuiz = (
    subjKey: string,
    opts?: {
      year?: number | null;
      variant?: string | null;
      taskKind?: 'all' | 'standard' | 'listening' | 'text_edit';
    }
  ) => {
    setModalSubjKey(null);
    if (onStartQuizWithVariant) {
      onStartQuizWithVariant(subjKey, opts);
    } else if (onSelectSubject) {
      onSelectSubject(subjKey);
    }
  };

  return (
    <section
      aria-label="აბიტურიენტების საგნების კატალოგი"
      className="rounded-xl p-3.5 sm:p-4 mb-4"
      style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
      }}
    >
      {/* Top Hub Summary & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
            style={{
              background: activeColorInfo.soft,
              border: `1px solid ${activeMeta?.color || 'var(--subj-accent)'}`,
            }}
          >
            <HudIcon icon={activeMeta?.icon || 'graduation'} size={18} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-extrabold text-sm sm:text-base truncate">
                {titleOverride || (activeMeta ? activeMeta.name : 'აირჩიე საგანი')}
              </span>
              <span
                className="text-xs font-bold tabular-nums"
                style={{ color: activeColorInfo.text }}
              >
                · ეროვნული გამოცდები · {allSubjects.length} საგანი
              </span>
            </div>
            <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
              {subtitleOverride || 'აირჩიე საგანი საგამოცდო წლებისა და ვარიანტების ასარჩევად'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAddGroup}
              className="ep-btn !py-1.5 !px-3 text-xs min-h-[36px] flex items-center gap-1.5"
            >
              <FolderPlus size={14} />
              <span>ჯგუფის დამატება</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCatalogExpanded((v) => !v)}
            className="ep-btn !py-1.5 !px-3 text-xs min-h-[36px] flex items-center gap-1.5"
          >
            <Layers size={14} />
            <span>{catalogExpanded ? 'ჩაკეცვა' : 'ყველა საგანი'}</span>
            {catalogExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {/* Category Buttons + Search Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
        <div className="flex items-center gap-1.5 flex-nowrap sm:flex-wrap overflow-x-auto nice-scroll pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => onSelectSemester('__ALL__')}
            className={`ep-btn !py-1.5 !px-3 text-xs min-h-[36px] whitespace-nowrap shrink-0 tabular-nums ${
              currentSemester === '__ALL__' ? 'active' : ''
            }`}
          >
            ყველა ({allSubjects.length})
          </button>
          {semesters.map((sem) => {
            const count = allSubjects.filter((s) => s.semester === sem).length;
            return (
              <button
                key={sem}
                type="button"
                onClick={() => onSelectSemester(sem)}
                className={`ep-btn !py-1.5 !px-3 text-xs min-h-[36px] whitespace-nowrap shrink-0 tabular-nums ${
                  currentSemester === sem ? 'active' : ''
                }`}
              >
                {sem} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-[240px]">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!catalogExpanded) setCatalogExpanded(true);
            }}
            placeholder="საგნის ძებნა..."
            className="ep-input w-full !pl-8 !pr-8 !py-1.5 text-xs min-h-[36px]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="ძებნის გასუფთავება"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded cursor-pointer"
              style={{ color: 'var(--muted)' }}
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Quick Swipe Strip when Collapsed */}
      {!catalogExpanded && filteredSubjects.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto nice-scroll pb-1">
          {filteredSubjects.map((m) => {
            const isActive = m.key === currentSubj;
            const totalQ = getQuestionsForSubject(store, m.key, 'abiturient').length;
            const subjColor = m.color || '#8b5cf6';
            const { soft, text } = computeSoftAndTextFromColor(subjColor, store.theme);
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => openSubjectModal(m.key)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] transition-all active:scale-95"
                style={{
                  background: isActive ? soft : 'var(--card-2)',
                  color: isActive ? text : 'var(--text)',
                  border: `1.5px solid ${isActive ? subjColor : 'var(--border)'}`,
                }}
              >
                <span>{m.icon}</span>
                <span>{m.name}</span>
                <span className="opacity-70 tabular-nums">({totalQ})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Clean Subject Cards Grid */}
      {catalogExpanded && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {filteredSubjects.map((m) => {
            const isActive = m.key === currentSubj;
            const totalQ = getQuestionsForSubject(store, m.key, 'abiturient').length;
            const subjColor = m.color || '#8b5cf6';
            const { soft, text } = computeSoftAndTextFromColor(subjColor, store.theme);
            const variantYears = getSubjectExamVariants(store, m.key);

            return (
              <button
                key={m.key}
                type="button"
                onClick={() => openSubjectModal(m.key)}
                className="group relative flex flex-col justify-between rounded-xl overflow-hidden text-left p-3 cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.99] border-0"
                style={{
                  background: isActive ? soft : 'var(--card-2)',
                  border: `1.5px solid ${isActive ? subjColor : 'var(--border)'}`,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0 transition-transform group-hover:scale-105"
                    style={{
                      background: isActive ? subjColor : soft,
                      color: isActive ? '#fff' : text,
                    }}
                  >
                    <HudIcon icon={m.icon} size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className="font-extrabold text-xs sm:text-sm leading-tight truncate"
                      style={{ color: isActive ? text : 'var(--text)' }}
                    >
                      {m.name}
                    </div>
                    <div
                      className="text-[11px] font-semibold tabular-nums mt-0.5 truncate"
                      style={{ color: isActive ? text : 'var(--muted)' }}
                    >
                      {totalQ} კითხვა · {variantYears.length || 3} წელი
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold mt-2.5 pt-2 border-t border-[var(--border)]">
                  <span style={{ color: 'var(--muted)' }}>{m.semester}</span>
                  <span
                    className="inline-flex items-center gap-1 group-hover:underline"
                    style={{ color: 'var(--subj-text)' }}
                  >
                    <span>არჩევა</span>
                    <span>→</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Dropboxes Modal: Year, Variant & Task Format */}
      <AnimatePresence>
        {modalSubjKey && modalMeta && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalSubjKey(null)}
            className="fixed inset-0 z-[988] flex items-center justify-center p-4 backdrop-blur-sm"
            style={{ background: 'rgba(10, 12, 16, 0.72)' }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="dl-modal-panel w-full max-w-[540px] max-h-[90dvh] overflow-y-auto nice-scroll p-5 sm:p-6 space-y-5 rounded-2xl shadow-2xl"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
              }}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
                    style={{
                      background: computeSoftAndTextFromColor(
                        modalMeta.color || '#8b5cf6',
                        store.theme
                      ).soft,
                      border: `1.5px solid ${modalMeta.color || 'var(--subj-accent)'}`,
                    }}
                  >
                    <HudIcon icon={modalMeta.icon} size={22} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="m-0 text-base sm:text-lg font-extrabold truncate">
                      {modalMeta.name}
                    </h2>
                    <div className="text-xs font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                      {modalMeta.semester} · ბაზაშია {modalQuestions.length} კითხვა
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setModalSubjKey(null)}
                  className="ep-btn !p-2 min-w-[36px] min-h-[36px] rounded-lg"
                  aria-label="დახურვა"
                >
                  <X size={16} />
                </button>
              </div>

              {/* The 3 Clean Dropboxes */}
              <div className="space-y-3.5">
                {/* 1. Year Dropdown */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                    <Calendar size={13} style={{ color: 'var(--subj-accent)' }} />
                    <span>საგამოცდო წელი</span>
                  </label>
                  <select
                    value={selectedYear}
                    onChange={(e) => {
                      setSelectedYear(e.target.value);
                      setSelectedVariant('all');
                    }}
                    className="ep-select w-full !py-2.5 !px-3 text-xs sm:text-sm font-semibold rounded-xl"
                  >
                    <option value="all">ყველა წელი (სრული ბაზა)</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={String(yr)}>
                        {yr} წლის გამოცდა
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Variant Dropdown */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                    <Sparkles size={13} style={{ color: 'var(--subj-accent)' }} />
                    <span>საგამოცდო ვარიანტი</span>
                  </label>
                  <select
                    value={selectedVariant}
                    onChange={(e) => setSelectedVariant(e.target.value)}
                    className="ep-select w-full !py-2.5 !px-3 text-xs sm:text-sm font-semibold rounded-xl"
                  >
                    <option value="all">ყველა ვარიანტი</option>
                    {availableVariants.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Task Format Dropdown (standard test, listening, text edit, or all) */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                    <HelpCircle size={13} style={{ color: 'var(--subj-accent)' }} />
                    <span>დავალების ტიპი / ფორმატი</span>
                  </label>
                  <select
                    value={selectedTaskKind}
                    onChange={(e) =>
                      setSelectedTaskKind(e.target.value as 'all' | 'standard' | 'listening' | 'text_edit')
                    }
                    className="ep-select w-full !py-2.5 !px-3 text-xs sm:text-sm font-semibold rounded-xl"
                  >
                    <option value="standard">სტანდარტული საგამოცდო ტესტი</option>
                    {hasListeningTasks && (
                      <option value="listening">მოსასმენი დავალებები (Audio + Test)</option>
                    )}
                    {hasTextEditTasks && (
                      <option value="text_edit">ტექსტის რედაქტირება (შეცდომების გასწორება)</option>
                    )}
                    <option value="all">ყველა ტიპის დავალება</option>
                  </select>
                </div>
              </div>

              {/* Dynamic Status / Summary Card */}
              <div
                className="rounded-xl p-3.5 space-y-2"
                style={{
                  background: 'var(--card-2)',
                  border: '1px solid var(--border)',
                }}
              >
                <div className="flex items-center justify-between text-xs font-bold flex-wrap gap-2">
                  <span style={{ color: 'var(--muted)' }}>შერჩეული პარამეტრები:</span>
                  <span
                    className="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold"
                    style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                  >
                    {matchingQuestions.length > 0 ? `${matchingQuestions.length} კითხვა` : '0 კითხვა'}
                  </span>
                </div>
                <div className="text-xs font-semibold leading-relaxed" style={{ color: 'var(--text)' }}>
                  {modalMeta.name} —{' '}
                  {selectedYear === 'all' ? 'ყველა წელი' : `${selectedYear} წელი`} ·{' '}
                  {selectedVariant === 'all' ? 'ყველა ვარიანტი' : selectedVariant} ·{' '}
                  {selectedTaskKind === 'standard'
                    ? 'სტანდარტული ტესტი'
                    : selectedTaskKind === 'listening'
                    ? 'მოსასმენი დავალება'
                    : selectedTaskKind === 'text_edit'
                    ? 'ტექსტის რედაქტირება'
                    : 'ყველა ფორმატი'}
                </div>
              </div>

              {/* Action Button: Start Test */}
              <div className="pt-2">
                <button
                  type="button"
                  disabled={matchingQuestions.length === 0}
                  onClick={() => {
                    launchQuiz(modalSubjKey, {
                      year: selectedYear === 'all' ? null : parseInt(selectedYear, 10),
                      variant: selectedVariant === 'all' ? null : selectedVariant,
                      taskKind: selectedTaskKind,
                    });
                  }}
                  className="ep-btn primary !py-3 !px-5 text-sm font-extrabold flex items-center justify-center gap-2 w-full shadow-lg disabled:opacity-40"
                >
                  <Play size={16} />
                  <span>
                    {matchingQuestions.length > 0
                      ? `ტესტის დაწყება (${matchingQuestions.length} კითხვა)`
                      : 'ამ ფილტრით კითხვები ვერ მოიძებნა'}
                  </span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

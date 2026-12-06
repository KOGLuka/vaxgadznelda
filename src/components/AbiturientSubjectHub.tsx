import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  FolderPlus,
  Headphones,
  Layers,
  PenLine,
  Pencil,
  Play,
  Plus,
  Search,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { PRESET_SUBJECT_TAGS } from '../data/constants';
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
    opts?: { year?: number | null; variant?: string | null; taskKind?: 'all' | 'listening' | 'text_edit' }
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
  onSaveSubjectExamVariants,
  onOpenBuilderForTask,
  onOpenAddGroup,
  onToggleStar,
  onToggleTag,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [editingTagsSubjKey, setEditingTagsSubjKey] = useState<string | null>(null);
  const [customTagDraft, setCustomTagDraft] = useState('');
  const [catalogExpanded, setCatalogExpanded] = useState<boolean>(
    defaultExpanded !== undefined ? defaultExpanded : false
  );

  // Popup modal for selecting Year & Variant on subject click
  const [modalSubjKey, setModalSubjKey] = useState<string | null>(null);
  const [editingVariants, setEditingVariants] = useState(false);
  const [draftGroups, setDraftGroups] = useState<SubjectExamVariantGroup[]>([]);
  const [newYearInput, setNewYearInput] = useState('2026');
  const [newVariantInputs, setNewVariantInputs] = useState<Record<number, string>>({});

  const activeMeta = useMemo(
    () => allSubjects.find((s) => s.key === currentSubj) || allSubjects[0],
    [allSubjects, currentSubj]
  );

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const favs = new Set(store.favoriteSubjects || []);
    const tagsMap = store.subjectTags || {};
    const list = allSubjects.filter((s) => {
      if (currentSemester !== '__ALL__' && s.semester !== currentSemester) return false;
      if (tagFilter === 'starred' && !favs.has(s.key)) return false;
      if (tagFilter !== 'all' && tagFilter !== 'starred') {
        if (!(tagsMap[s.key] || []).includes(tagFilter)) return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.tag || '').toLowerCase().includes(q) ||
        (tagsMap[s.key] || []).some((tg) => tg.toLowerCase().includes(q)) ||
        s.semester.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => (favs.has(b.key) ? 1 : 0) - (favs.has(a.key) ? 1 : 0));
  }, [allSubjects, currentSemester, searchQuery, tagFilter, store.favoriteSubjects, store.subjectTags]);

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

  const openSubjectModal = (subjKey: string) => {
    if (modalSubjKey === subjKey) {
      setModalSubjKey(null);
      setEditingVariants(false);
      return;
    }
    setModalSubjKey(subjKey);
    setEditingVariants(false);
    setDraftGroups(getSubjectExamVariants(store, subjKey));
  };

  const launchQuiz = (
    subjKey: string,
    opts?: { year?: number | null; variant?: string | null; taskKind?: 'all' | 'listening' | 'text_edit' }
  ) => {
    setModalSubjKey(null);
    setEditingVariants(false);
    if (onStartQuizWithVariant) {
      onStartQuizWithVariant(subjKey, opts);
    } else if (onSelectSubject) {
      onSelectSubject(subjKey);
    }
  };

  const handleAddDraftYear = () => {
    const y = parseInt(newYearInput, 10);
    if (!Number.isFinite(y) || y < 2000 || y > 2100) return;
    if (draftGroups.some((g) => g.year === y)) return;
    const next = [...draftGroups, { year: y, variants: ['I ვარიანტი', 'II ვარიანტი'] }].sort(
      (a, b) => b.year - a.year
    );
    setDraftGroups(next);
  };

  const handleRemoveDraftYear = (year: number) => {
    setDraftGroups((prev) => prev.filter((g) => g.year !== year));
  };

  const handleAddDraftVariant = (year: number) => {
    const raw = (newVariantInputs[year] || '').trim();
    if (!raw) return;
    setDraftGroups((prev) =>
      prev.map((g) => {
        if (g.year !== year) return g;
        if (g.variants.includes(raw)) return g;
        return { ...g, variants: [...g.variants, raw] };
      })
    );
    setNewVariantInputs((prev) => ({ ...prev, [year]: '' }));
  };

  const handleRemoveDraftVariant = (year: number, variantName: string) => {
    setDraftGroups((prev) =>
      prev.map((g) =>
        g.year === year ? { ...g, variants: g.variants.filter((v) => v !== variantName) } : g
      )
    );
  };

  const handleSaveVariants = () => {
    if (!modalSubjKey || !onSaveSubjectExamVariants) return;
    onSaveSubjectExamVariants(modalSubjKey, draftGroups);
    setEditingVariants(false);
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
              {subtitleOverride ||
                'დააჭირე საგანს წლებისა და ვარიანტების (მაგ: 2026 · I ვარიანტი) ასარჩევად'}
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

      {/* Synchronized Stars & Tags Filter Row */}
      {allSubjects.length > 0 && (() => {
        const usedTags = Array.from(
          new Set([
            ...PRESET_SUBJECT_TAGS,
            ...Object.values(store.subjectTags || {}).flat(),
          ])
        );
        const favCount = (store.favoriteSubjects || []).filter((k) =>
          allSubjects.some((s) => s.key === k)
        ).length;
        return (
          <div className="flex flex-wrap items-center gap-1.5 mb-3">
            <button
              type="button"
              onClick={() => setTagFilter('all')}
              className="px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap"
              style={{
                background: tagFilter === 'all' ? 'var(--subj-soft)' : 'var(--card-2)',
                color: tagFilter === 'all' ? 'var(--subj-text)' : 'var(--muted)',
                border: `1px solid ${tagFilter === 'all' ? 'var(--subj-accent)' : 'var(--border)'}`,
              }}
            >
              ყველა საგანი
            </button>
            <button
              type="button"
              onClick={() => setTagFilter((p) => (p === 'starred' ? 'all' : 'starred'))}
              className="px-2.5 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
              style={{
                background: tagFilter === 'starred' ? 'var(--subj-soft)' : 'var(--card-2)',
                color: tagFilter === 'starred' ? 'var(--subj-text)' : 'var(--muted)',
                border: `1px solid ${tagFilter === 'starred' ? 'var(--subj-accent)' : 'var(--border)'}`,
              }}
            >
              <Star size={11} className={tagFilter === 'starred' ? 'fill-current' : ''} />
              <span>რჩეულები</span>
              <span className="tabular-nums opacity-80">({favCount})</span>
            </button>
            {usedTags.map((tg) => {
              const active = tagFilter === tg;
              return (
                <button
                  key={tg}
                  type="button"
                  onClick={() => setTagFilter((p) => (p === tg ? 'all' : tg))}
                  className="px-2 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  style={{
                    background: active ? 'var(--subj-soft)' : 'var(--card-2)',
                    color: active ? 'var(--subj-text)' : 'var(--muted)',
                    border: `1px solid ${active ? 'var(--subj-accent)' : 'var(--border)'}`,
                  }}
                >
                  <Tag size={10} />
                  <span>{tg}</span>
                </button>
              );
            })}
          </div>
        );
      })()}

      {/* Horizontal Quick Swipe Strip */}
      {!catalogExpanded && filteredSubjects.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto nice-scroll pb-1">
          {filteredSubjects.map((m) => {
            const isActive = m.key === currentSubj;
            const totalQ = getQuestionsForSubject(store, m.key, 'abiturient').length;
            const subjColor = m.color || '#8b5cf6';
            const { soft, text } = computeSoftAndTextFromColor(subjColor, store.theme);
            const isStarred = (store.favoriteSubjects || []).includes(m.key);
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
                {isStarred && <Star size={11} className="fill-amber-400 text-amber-400 shrink-0" />}
                <span>{m.icon}</span>
                <span>{m.name}</span>
                <span className="opacity-70 tabular-nums">({totalQ})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Subject Cards Grid */}
      {catalogExpanded && (
        <>
          {filteredSubjects.length === 0 ? (
            <div
              className="rounded-xl p-4 text-center text-xs"
              style={{
                background: 'var(--card-2)',
                border: '1px dashed var(--border)',
                color: 'var(--muted)',
              }}
            >
              {isAdmin
                ? 'საგანი ვერ მოიძებნა. შეგიძლია შეცვალო ფილტრი ან დაამატო ახალი საგანი „მასალის ატვირთვა“ განყოფილებიდან.'
                : 'არჩეული ფილტრით საგანი ვერ მოიძებნა.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
              {filteredSubjects.map((m) => {
                const isActive = m.key === currentSubj;
                const totalQ = getQuestionsForSubject(store, m.key, 'abiturient').length;
                const subjColor = m.color || '#8b5cf6';
                const { soft, text } = computeSoftAndTextFromColor(subjColor, store.theme);
                const st = store.bySubject[m.key];
                const accuracy =
                  st && st.answered > 0 ? Math.round((st.correct / st.answered) * 100) : null;
                const variantYears = getSubjectExamVariants(store, m.key);
                const isStarred = (store.favoriteSubjects || []).includes(m.key);
                const subjTags = store.subjectTags?.[m.key] || [];
                const isTagEditorOpen = editingTagsSubjKey === m.key;

                return (
                  <div
                    key={m.key}
                    className="relative flex flex-col justify-between rounded-xl overflow-hidden transition-colors"
                    style={{
                      background: isActive ? soft : 'var(--card-2)',
                      border: `1.5px solid ${isActive ? subjColor : 'var(--border)'}`,
                    }}
                  >
                    <span
                      className="h-[2.5px] w-full shrink-0"
                      style={{ background: subjColor }}
                    />

                    <div className="flex items-stretch justify-between min-h-[54px]">
                      {/* Left Compact Clickable Area */}
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openSubjectModal(m.key)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openSubjectModal(m.key);
                          }
                        }}
                        className="flex-1 min-w-0 flex items-center gap-2 py-2 px-2.5 text-left cursor-pointer hover:bg-[var(--card-hover)]"
                      >
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
                          style={{
                            background: isActive ? subjColor : soft,
                            color: isActive ? '#fff' : text,
                          }}
                        >
                          <HudIcon icon={m.icon} size={16} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            className="font-bold text-xs leading-tight line-clamp-1"
                            style={{ color: isActive ? text : 'var(--text)' }}
                          >
                            {m.name}
                          </div>
                          <div
                            className="text-[10px] font-semibold tabular-nums mt-0.5 truncate"
                            style={{ color: isActive ? text : 'var(--muted)' }}
                          >
                            {totalQ} კითხვა · {variantYears.length} წელი
                            {accuracy !== null ? ` · ${accuracy}%` : ''}
                          </div>
                          {subjTags.length > 0 && (
                            <div
                              className="text-[9.5px] font-semibold truncate mt-0.5"
                              style={{ color: isActive ? text : 'var(--subj-text)' }}
                            >
                              {subjTags.map((tg, i) => (
                                <React.Fragment key={tg}>
                                  {i > 0 && <span style={{ color: 'var(--muted)' }}> · </span>}
                                  <span>#{tg}</span>
                                </React.Fragment>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Seamless Flush Full-Height Right Edge Strip for Tag & Star */}
                      {(onToggleTag || onToggleStar) && (
                        <div className="shrink-0 w-8 self-stretch flex flex-col border-l border-[var(--border)]">
                          {onToggleTag && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingTagsSubjKey(isTagEditorOpen ? null : m.key);
                                setCustomTagDraft('');
                              }}
                              title="თეგების მართვა"
                              className="flex-1 w-full flex items-center justify-center transition-colors cursor-pointer border-0 border-b border-[var(--border)] hover:brightness-95"
                              style={{
                                background: isTagEditorOpen ? 'var(--subj-soft)' : 'var(--card)',
                                color: isTagEditorOpen ? 'var(--subj-text)' : 'var(--muted)',
                              }}
                            >
                              <Tag size={12} />
                            </button>
                          )}
                          {onToggleStar && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleStar(m.key);
                              }}
                              title={isStarred ? 'რჩეულიდან ამოღება' : 'რჩეულში დამატება'}
                              className="flex-1 w-full flex items-center justify-center transition-colors cursor-pointer border-0 hover:brightness-95"
                              style={{
                                background: isStarred ? 'var(--warn-soft)' : 'var(--card)',
                                color: isStarred ? 'var(--warn)' : 'var(--muted)',
                              }}
                            >
                              <Star size={13} className={isStarred ? 'fill-current' : ''} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Inline Tag Popover */}
                    {isTagEditorOpen && onToggleTag && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="p-2.5 space-y-2 border-t border-[var(--border)] bg-[var(--card)]"
                      >
                        <div className="flex items-center justify-between text-[10px] font-bold text-[var(--muted)]">
                          <span>საგნის თეგები</span>
                          <button
                            type="button"
                            onClick={() => setEditingTagsSubjKey(null)}
                            className="p-0.5 hover:opacity-80"
                          >
                            <X size={12} />
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {PRESET_SUBJECT_TAGS.map((tg) => {
                            const selected = subjTags.includes(tg);
                            return (
                              <button
                                key={tg}
                                type="button"
                                onClick={() => onToggleTag(m.key, tg)}
                                className="px-2 py-0.5 rounded text-[10px] font-bold border transition-colors inline-flex items-center gap-1"
                                style={{
                                  background: selected ? 'var(--subj-soft)' : 'var(--card-2)',
                                  borderColor: selected ? 'var(--subj-accent)' : 'var(--border)',
                                  color: selected ? 'var(--subj-text)' : 'var(--muted)',
                                }}
                              >
                                {selected ? <Check size={10} /> : <Plus size={10} />}
                                <span>{tg}</span>
                              </button>
                            );
                          })}
                        </div>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!customTagDraft.trim()) return;
                            onToggleTag(m.key, customTagDraft.trim());
                            setCustomTagDraft('');
                          }}
                          className="flex items-center gap-1"
                        >
                          <input
                            type="text"
                            value={customTagDraft}
                            onChange={(e) => setCustomTagDraft(e.target.value)}
                            placeholder="ახალი თეგი..."
                            maxLength={24}
                            className="ep-input !py-1 !px-2 text-[10px] flex-1 min-h-[26px]"
                          />
                          <button
                            type="submit"
                            className="ep-btn primary !py-1 !px-2 text-[10px] min-h-[26px]"
                          >
                            +
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Years & Variants Popup Modal */}
      <AnimatePresence>
        {modalSubjKey && modalMeta && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setModalSubjKey(null);
              setEditingVariants(false);
            }}
            className="fixed inset-0 z-[988] flex items-center justify-center p-4"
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
              className="dl-modal-panel w-full max-w-[600px] max-h-[88dvh] overflow-y-auto nice-scroll p-5 space-y-4"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: computeSoftAndTextFromColor(
                        modalMeta.color || '#8b5cf6',
                        store.theme
                      ).soft,
                      border: `1px solid ${modalMeta.color || 'var(--subj-accent)'}`,
                    }}
                  >
                    <HudIcon icon={modalMeta.icon} size={20} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="m-0 text-base sm:text-lg font-extrabold truncate">
                      {modalMeta.name}
                    </h2>
                    <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                      {modalMeta.semester} · სულ {modalQuestions.length} კითხვა
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isAdmin && onSaveSubjectExamVariants && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftGroups(getSubjectExamVariants(store, modalSubjKey));
                        setEditingVariants((v) => !v);
                      }}
                      className={`ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1 ${
                        editingVariants ? 'active' : ''
                      }`}
                    >
                      <Pencil size={13} />
                      <span>{editingVariants ? 'დასრულება' : 'ედითი'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setModalSubjKey(null);
                      setEditingVariants(false);
                    }}
                    className="ep-btn !p-1.5 min-w-[34px] min-h-[34px]"
                    aria-label="დახურვა"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {!editingVariants ? (
                <>
                  {/* Quick All Questions Button */}
                  <div
                    className="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2"
                    style={{
                      background: 'var(--card-2)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="text-xs">
                      <div className="font-extrabold">ყველა წელი და ვარიანტი ერთიანად</div>
                      <div className="tabular-nums" style={{ color: 'var(--muted)' }}>
                        სრული ბაზა · {modalQuestions.length} კითხვა
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        launchQuiz(modalSubjKey, { year: null, variant: null, taskKind: 'all' })
                      }
                      className="ep-btn primary !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Play size={14} />
                      <span>ყველა კითხვის დაწყება</span>
                    </button>
                  </div>

                  {/* Dedicated English Listening & Georgian Text Editing Sections */}
                  {(modalMeta.key === 'eng_abi' || modalListeningQuestions.length > 0) && (
                    <div
                      className="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5"
                      style={{
                        background: 'var(--subj-soft)',
                        border: '1px solid var(--subj-accent)',
                      }}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{ background: 'var(--card)', color: 'var(--subj-text)' }}
                        >
                          <Headphones size={16} />
                        </span>
                        <div className="text-xs min-w-0">
                          <div className="font-extrabold" style={{ color: 'var(--subj-text)' }}>
                            მოსასმენი დავალებები (Listening + ტესტი)
                          </div>
                          <div className="tabular-nums mt-0.5" style={{ color: 'var(--muted)' }}>
                            {modalListeningQuestions.length > 0
                              ? `${modalListeningQuestions.length} აუდიო დავალება მზადაა — აუდიო ფლეიერი ტესტთან ერთად მუშაობს`
                              : isAdmin
                              ? 'მოსასმენი დავალება ჯერ არ არის ატვირთული (მასალის ატვირთვა → მოსასმენი)'
                              : 'მოსასმენი დავალებები მალე დაემატება'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={modalListeningQuestions.length === 0}
                        onClick={() =>
                          launchQuiz(modalSubjKey, {
                            year: null,
                            variant: null,
                            taskKind: 'listening',
                          })
                        }
                        className="ep-btn primary !py-2 !px-3 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-45"
                      >
                        <Headphones size={13} />
                        <span>მოსასმენის დაწყება</span>
                      </button>
                    </div>
                  )}

                  {(modalMeta.key === 'geo_lit' || modalTextEditQuestions.length > 0) && (
                    <div
                      className="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5"
                      style={{
                        background: 'var(--subj-soft)',
                        border: '1px solid var(--subj-accent)',
                      }}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{ background: 'var(--card)', color: 'var(--subj-text)' }}
                        >
                          <PenLine size={16} />
                        </span>
                        <div className="text-xs min-w-0">
                          <div className="font-extrabold" style={{ color: 'var(--subj-text)' }}>
                            ტექსტის რედაქტირება (შეცდომების გასწორება)
                          </div>
                          <div className="tabular-nums mt-0.5" style={{ color: 'var(--muted)' }}>
                            {modalTextEditQuestions.length > 0
                              ? `${modalTextEditQuestions.length} სავარჯიშო ტექსტი — გადაწერე და შეადარე ეტალონს`
                              : isAdmin
                              ? 'რედაქტირების ტექსტი ჯერ არ არის ატვირთული (მასალის ატვირთვა → ტექსტის რედაქტირება)'
                              : 'ტექსტის რედაქტირების სავარჯიშოები მალე დაემატება'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={modalTextEditQuestions.length === 0}
                        onClick={() =>
                          launchQuiz(modalSubjKey, {
                            year: null,
                            variant: null,
                            taskKind: 'text_edit',
                          })
                        }
                        className="ep-btn primary !py-2 !px-3 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-45"
                      >
                        <PenLine size={13} />
                        <span>რედაქტირების დაწყება</span>
                      </button>
                    </div>
                  )}

                  {/* Years & Variants List (with Listening & Text-Editing per Year & Variant) */}
                  <div className="space-y-3">
                    {modalVariantGroups.map((group) => {
                      const yearQuestions = modalQuestions.filter((q) => q.year === group.year);
                      const yearListening = yearQuestions.filter(
                        (q) => q.questionKind === 'listening' || Boolean(q.audioUrl)
                      );
                      const yearTextEdit = yearQuestions.filter(
                        (q) => q.questionKind === 'text_edit' || Boolean(q.incorrectText && q.correctText)
                      );
                      const showYearListening =
                        modalMeta.key === 'eng_abi' || yearListening.length > 0;
                      const showYearTextEdit =
                        modalMeta.key === 'geo_lit' || yearTextEdit.length > 0;

                      return (
                        <div
                          key={group.year}
                          className="rounded-xl p-3.5 space-y-2.5"
                          style={{
                            background: 'var(--card-2)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              <Calendar size={15} style={{ color: 'var(--subj-accent)' }} />
                              <span className="text-sm font-extrabold tabular-nums">
                                {group.year} წლის გამოცდა
                              </span>
                              <span className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                                ({yearQuestions.length} კითხვა)
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              {showYearListening && (
                                <button
                                  type="button"
                                  disabled={yearListening.length === 0}
                                  onClick={() =>
                                    launchQuiz(modalSubjKey, {
                                      year: group.year,
                                      variant: null,
                                      taskKind: 'listening',
                                    })
                                  }
                                  className="ep-btn !py-1 !px-2 text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-45"
                                  style={{ color: 'var(--subj-text)' }}
                                >
                                  <Headphones size={11} />
                                  <span>მოსასმენი ({yearListening.length})</span>
                                </button>
                              )}
                              {showYearTextEdit && (
                                <button
                                  type="button"
                                  disabled={yearTextEdit.length === 0}
                                  onClick={() =>
                                    launchQuiz(modalSubjKey, {
                                      year: group.year,
                                      variant: null,
                                      taskKind: 'text_edit',
                                    })
                                  }
                                  className="ep-btn !py-1 !px-2 text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-45"
                                  style={{ color: 'var(--subj-text)' }}
                                >
                                  <PenLine size={11} />
                                  <span>რედაქტირება ({yearTextEdit.length})</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  launchQuiz(modalSubjKey, { year: group.year, variant: null })
                                }
                                className="ep-btn !py-1 !px-2.5 text-xs font-bold"
                              >
                                {group.year} · ყველა ვარიანტი
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {group.variants.map((variantName) => {
                              const varQs = modalQuestions.filter(
                                (q) => q.year === group.year && q.variant === variantName
                              );
                              const varListen = varQs.filter(
                                (q) => q.questionKind === 'listening' || Boolean(q.audioUrl)
                              );
                              const varTextEdit = varQs.filter(
                                (q) =>
                                  q.questionKind === 'text_edit' ||
                                  Boolean(q.incorrectText && q.correctText)
                              );
                              const showVarListen =
                                modalMeta.key === 'eng_abi' || varListen.length > 0;
                              const showVarTextEdit =
                                modalMeta.key === 'geo_lit' || varTextEdit.length > 0;

                              return (
                                <div
                                  key={variantName}
                                  className="rounded-xl p-2.5 space-y-2"
                                  style={{
                                    background: 'var(--card)',
                                    border: '1px solid var(--border)',
                                  }}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      launchQuiz(modalSubjKey, {
                                        year: group.year,
                                        variant: variantName,
                                      })
                                    }
                                    className="w-full flex items-center justify-between gap-2 bg-transparent border-0 p-0 cursor-pointer text-left text-xs font-bold"
                                    style={{ color: 'var(--text)' }}
                                  >
                                    <span className="truncate">
                                      {group.year} · {variantName}
                                    </span>
                                    <span
                                      className="tabular-nums shrink-0 text-[11px]"
                                      style={{ color: 'var(--subj-text)' }}
                                    >
                                      {varQs.length > 0 ? `${varQs.length} კითხვა` : 'ვარჯიში'}
                                    </span>
                                  </button>

                                  {(showVarListen || showVarTextEdit || (isAdmin && onOpenBuilderForTask)) && (
                                    <div className="flex flex-wrap items-center gap-1.5 pt-1" style={{ borderTop: '1px solid var(--border)' }}>
                                      {showVarListen && (
                                        <button
                                          type="button"
                                          disabled={varListen.length === 0}
                                          onClick={() =>
                                            launchQuiz(modalSubjKey, {
                                              year: group.year,
                                              variant: variantName,
                                              taskKind: 'listening',
                                            })
                                          }
                                          className="ep-btn !py-1 !px-2 text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-45"
                                        >
                                          <Headphones size={11} />
                                          <span>მოსასმენი ({varListen.length})</span>
                                        </button>
                                      )}
                                      {showVarTextEdit && (
                                        <button
                                          type="button"
                                          disabled={varTextEdit.length === 0}
                                          onClick={() =>
                                            launchQuiz(modalSubjKey, {
                                              year: group.year,
                                              variant: variantName,
                                              taskKind: 'text_edit',
                                            })
                                          }
                                          className="ep-btn !py-1 !px-2 text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-45"
                                        >
                                          <PenLine size={11} />
                                          <span>რედაქტირება ({varTextEdit.length})</span>
                                        </button>
                                      )}
                                      {isAdmin && onOpenBuilderForTask && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setModalSubjKey(null);
                                            setEditingVariants(false);
                                            onOpenBuilderForTask({
                                              subjKey: modalSubjKey,
                                              year: group.year,
                                              variant: variantName,
                                              mode:
                                                modalMeta.key === 'eng_abi'
                                                  ? 'listening'
                                                  : modalMeta.key === 'geo_lit'
                                                  ? 'text_edit'
                                                  : 'standard',
                                            });
                                          }}
                                          className="ep-btn !py-1 !px-2 text-[11px] font-bold inline-flex items-center gap-1 ml-auto"
                                          style={{ color: 'var(--subj-text)' }}
                                          title="დაამატე დავალება ამ წელსა და ვარიანტზე"
                                        >
                                          <Plus size={11} />
                                          <span>დამატება</span>
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                /* Developer Editor for Subject Years & Variants */
                <div className="space-y-3 text-xs">
                  <div
                    className="rounded-xl p-3 flex flex-wrap items-center gap-2"
                    style={{
                      background: 'var(--card-2)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <input
                      type="number"
                      min={2005}
                      max={2040}
                      value={newYearInput}
                      onChange={(e) => setNewYearInput(e.target.value)}
                      placeholder="მაგ: 2026"
                      className="ep-input w-28 !py-1.5 text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={handleAddDraftYear}
                      className="ep-btn primary !py-1.5 !px-3 text-xs inline-flex items-center gap-1"
                    >
                      <Plus size={13} />
                      <span>წლის დამატება</span>
                    </button>
                  </div>

                  {draftGroups.map((g) => (
                    <div
                      key={g.year}
                      className="rounded-xl p-3 space-y-2"
                      style={{
                        background: 'var(--card-2)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-sm tabular-nums">{g.year} წელი</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftYear(g.year)}
                          className="ep-btn danger-btn !py-1 !px-2 text-[11px] inline-flex items-center gap-1"
                        >
                          <Trash2 size={12} />
                          <span>წლის წაშლა</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {g.variants.map((v) => (
                          <div
                            key={v}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
                            style={{
                              background: 'var(--card)',
                              border: '1px solid var(--border)',
                            }}
                          >
                            <span className="font-semibold">{v}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftVariant(g.year, v)}
                              className="bg-transparent border-0 p-0 cursor-pointer"
                              style={{ color: 'var(--bad)' }}
                              title="წაშლა"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newVariantInputs[g.year] || ''}
                          onChange={(e) =>
                            setNewVariantInputs((prev) => ({
                              ...prev,
                              [g.year]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddDraftVariant(g.year);
                            }
                          }}
                          placeholder="მაგ: III ვარიანტი"
                          className="ep-input flex-1 !py-1 text-xs min-h-[32px]"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddDraftVariant(g.year)}
                          className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px]"
                        >
                          + ვარიანტი
                        </button>
                      </div>
                    </div>
                  ))}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingVariants(false)}
                      className="ep-btn text-xs"
                    >
                      გაუქმება
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveVariants}
                      className="ep-btn primary ep-oct-btn text-xs font-bold"
                    >
                      წლების და ვარიანტების შენახვა
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

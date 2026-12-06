import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Delete,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Sigma,
  Sparkles,
  Star,
  Unlock,
} from 'lucide-react';
import {
  FORMULA_STAGES,
  isFormulaAnswerCorrect,
  type FormulaStageDef,
} from '../data/formulaStages';
import type { FormulaStageProgress } from '../types';

interface FormulaStagesViewProps {
  progress: Record<string, FormulaStageProgress>;
  onBackDashboard: () => void;
  onCompleteStage: (stageId: string, stars: number, attempts: number, hintsUsed: number) => void;
}

export const FormulaStagesView: React.FC<FormulaStagesViewProps> = ({
  progress,
  onBackDashboard,
  onCompleteStage,
}) => {
  const [activeStageId, setActiveStageId] = useState<string | null>(null);
  const [practiceAllUnlocked, setPracticeAllUnlocked] = useState(false);

  // Active challenge state
  const [formulaInput, setFormulaInput] = useState('');
  const [hintsRevealed, setHintsRevealed] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [wrongMsg, setWrongMsg] = useState('');
  const [solvedInfo, setSolvedInfo] = useState<{ stars: number } | null>(null);

  const totalMaxStars = FORMULA_STAGES.length * 3; // 42
  const earnedStars = useMemo(
    () =>
      FORMULA_STAGES.reduce((acc, s) => acc + Math.min(3, Math.max(0, progress[s.id]?.stars || 0)), 0),
    [progress]
  );
  const overallPct = totalMaxStars > 0 ? Math.round((earnedStars / totalMaxStars) * 100) : 0;

  // Determine unlocked stages sequentially (#1 always unlocked, #k unlocked if #(k-1) has >= 1 star)
  const stageStates = useMemo(() => {
    let firstIncompleteIdx = FORMULA_STAGES.findIndex((s) => (progress[s.id]?.stars || 0) === 0);
    if (firstIncompleteIdx < 0) firstIncompleteIdx = FORMULA_STAGES.length - 1;

    return FORMULA_STAGES.map((stage, idx) => {
      const stars = Math.min(3, Math.max(0, progress[stage.id]?.stars || 0));
      const prevStars = idx === 0 ? 1 : progress[FORMULA_STAGES[idx - 1].id]?.stars || 0;
      const unlocked = practiceAllUnlocked || idx === 0 || prevStars > 0 || stars > 0;
      const isNextFocus = idx === firstIncompleteIdx && unlocked;
      return { stage, stars, unlocked, isNextFocus };
    });
  }, [progress, practiceAllUnlocked]);

  const activeStage: FormulaStageDef | null = useMemo(
    () => FORMULA_STAGES.find((s) => s.id === activeStageId) || null,
    [activeStageId]
  );

  const openStageChallenge = (stage: FormulaStageDef) => {
    setActiveStageId(stage.id);
    setFormulaInput('');
    setHintsRevealed(0);
    setAttempts(0);
    setWrongMsg('');
    setSolvedInfo(null);
  };

  const potentialStars = Math.max(1, 3 - hintsRevealed - Math.min(2, attempts));

  const handleSubmitFormula = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeStage || solvedInfo) return;
    if (!formulaInput.trim()) {
      setWrongMsg('ჯერ ჩაწერე ფორმულა ველში ან გამოიყენე ქვედა ღილაკები.');
      return;
    }

    if (isFormulaAnswerCorrect(activeStage, formulaInput)) {
      const earned = potentialStars;
      setWrongMsg('');
      setSolvedInfo({ stars: earned });
      onCompleteStage(activeStage.id, earned, attempts + 1, hintsRevealed);
    } else {
      setAttempts((a) => a + 1);
      setWrongMsg(
        hintsRevealed < activeStage.hints.length
          ? 'ფორმულა ჯერ არ ემთხვევა — სცადე ხელახლა ან გახსენი მინიშნება.'
          : 'ფორმულა არ ემთხვევა. შეამოწმე ფრჩხილები, ნიშნები და ცვლადების სახელები.'
      );
    }
  };

  const nextStage = useMemo(() => {
    if (!activeStage) return null;
    const idx = FORMULA_STAGES.findIndex((s) => s.id === activeStage.id);
    return idx >= 0 && idx + 1 < FORMULA_STAGES.length ? FORMULA_STAGES[idx + 1] : null;
  }, [activeStage]);

  return (
    <section className="space-y-4">
      {/* Top Progress Header (Matches Reference Structure inside HUD Theme) */}
      <div className="dl-subcard rounded-lg p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={() => (activeStage ? setActiveStageId(null) : onBackDashboard())}
              className="ep-btn !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft size={14} />
              <span>{activeStage ? 'ეტაპებზე' : 'მთავარი'}</span>
            </button>
            <div className="min-w-0">
              <h1 className="m-0 text-lg sm:text-xl font-extrabold font-dl-hud tracking-tight flex items-center gap-2">
                <Sigma size={20} style={{ color: 'var(--subj-accent)' }} />
                <span>მათემატიკური ფორმულები</span>
              </h1>
              <p className="m-0 text-xs sm:text-sm mt-0.5 leading-relaxed" style={{ color: 'var(--muted)' }}>
                ისწავლე ან გაიმეორე ფორმულები ეტაპობრივად — ჩაწერე გამოსახულება და დახურე თითოეული ეტაპი 3 ვარსკვლავზე.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPracticeAllUnlocked((v) => !v)}
              className={`ep-btn !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5 ${
                practiceAllUnlocked ? 'active' : ''
              }`}
              title="ყველა ეტაპის თავისუფალი გახსნა"
            >
              {practiceAllUnlocked ? <Unlock size={13} /> : <Lock size={13} />}
              <span>{practiceAllUnlocked ? 'თავისუფალი წვდომა' : 'თანმიმდევრული'}</span>
            </button>
          </div>
        </div>

        {/* ★ 0 / 42 Star Progress Bar */}
        <div className="flex items-center gap-3 pt-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-sm font-extrabold tabular-nums shrink-0">
            <Star size={16} className="fill-amber-400 text-amber-400" />
            <span style={{ color: 'var(--text)' }}>{earnedStars}</span>
            <span style={{ color: 'var(--muted)' }}>/ {totalMaxStars}</span>
          </div>
          <div
            className="flex-1 h-2.5 rounded-full overflow-hidden"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${overallPct}%`,
                background: 'var(--subj-accent)',
              }}
            />
          </div>
          <span className="font-mono text-xs font-bold tabular-nums shrink-0" style={{ color: 'var(--subj-text)' }}>
            {overallPct}%
          </span>
        </div>
      </div>

      {/* Main Content: Stage Map Path OR Active Challenge Workspace */}
      {!activeStage ? (
        <div className="dl-subpane rounded-lg p-4 sm:p-8 relative overflow-hidden">
          <div className="max-w-2xl mx-auto relative py-2">
            {stageStates.map(({ stage, stars, unlocked, isNextFocus }, idx) => {
              const isLast = idx === stageStates.length - 1;
              const isCompleted = stars > 0;
              const isHighlight = isNextFocus || (idx === 0 && stars === 0);

              return (
                <div
                  key={stage.id}
                  className="relative flex items-start gap-4 sm:gap-6 pb-8 last:pb-2"
                >
                  {/* Vertical Dotted Connector Line between Octagon Nodes */}
                  {!isLast && (
                    <div
                      aria-hidden="true"
                      className="absolute left-[31px] sm:left-[35px] top-[72px] bottom-0 w-0 border-l-[3px] border-dotted"
                      style={{
                        borderColor: isCompleted
                          ? 'var(--subj-accent)'
                          : 'color-mix(in srgb, var(--muted) 38%, transparent)',
                      }}
                    />
                  )}

                  {/* Left Column: 3-Star Cluster + Octagonal Stage Node */}
                  <div className="flex flex-col items-center shrink-0 w-[64px] sm:w-[72px]">
                    {/* 3 Curved Stars Above Octagon */}
                    <div className="flex items-end justify-center gap-0.5 mb-1.5">
                      {[1, 2, 3].map((sIdx) => {
                        const filled = stars >= sIdx;
                        const middleLift = sIdx === 2 ? '-translate-y-1' : '';
                        return (
                          <Star
                            key={sIdx}
                            size={sIdx === 2 ? 15 : 13}
                            className={`${middleLift} ${
                              filled
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-[var(--muted)] opacity-45'
                            }`}
                          />
                        );
                      })}
                    </div>

                    {/* Octagonal Node (Border Shell + Inner Octagon) */}
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => unlocked && openStageChallenge(stage)}
                      aria-label={`ეტაპი #${stage.order}: ${stage.title}`}
                      className="relative w-14 h-14 sm:w-16 sm:h-16 ep-oct-node p-[2px] flex items-center justify-center transition-transform cursor-pointer disabled:cursor-not-allowed hover:scale-105 disabled:hover:scale-100 border-0"
                      style={{
                        background: isHighlight
                          ? 'var(--subj-accent)'
                          : isCompleted
                          ? 'var(--ok)'
                          : unlocked
                          ? 'var(--dl-border-strong)'
                          : 'color-mix(in srgb, var(--muted) 30%, transparent)',
                        boxShadow: isHighlight
                          ? '0 0 18px color-mix(in srgb, var(--subj-accent) 45%, transparent)'
                          : 'none',
                      }}
                    >
                      <span
                        className="w-full h-full ep-oct-node flex items-center justify-center font-mono text-lg sm:text-xl font-extrabold"
                        style={{
                          background: isHighlight
                            ? 'var(--card)'
                            : isCompleted
                            ? 'var(--ok-bg)'
                            : 'var(--card-2)',
                          color: isHighlight
                            ? 'var(--subj-text)'
                            : isCompleted
                            ? 'var(--ok)'
                            : unlocked
                            ? 'var(--text)'
                            : 'var(--muted)',
                        }}
                      >
                        {unlocked ? (
                          stage.order
                        ) : (
                          <Lock size={17} />
                        )}
                      </span>
                    </button>
                  </div>

                  {/* Right Column: Octagonal Callout Card (for Active/Unlocked) or Compact Row (for Locked) */}
                  <div className="flex-1 min-w-0 pt-5">
                    {unlocked ? (
                      <div
                        className="ep-oct-shell w-full max-w-md cursor-pointer"
                        style={
                          {
                            '--oct-border': isHighlight
                              ? 'var(--subj-accent)'
                              : isCompleted
                              ? 'var(--ok)'
                              : 'var(--dl-border-strong)',
                            '--oct-fill': isHighlight
                              ? 'color-mix(in srgb, var(--subj-soft) 55%, var(--card))'
                              : 'var(--card)',
                            '--oct-text': 'var(--text)',
                          } as React.CSSProperties
                        }
                        onClick={() => openStageChallenge(stage)}
                      >
                        <div className="ep-oct-shell-inner !justify-between px-4 py-3 text-left">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="px-2 py-0.5 rounded text-[11px] font-extrabold uppercase tracking-wide inline-flex items-center gap-1"
                                style={{
                                  background: isCompleted ? 'var(--ok)' : 'var(--subj-accent)',
                                  color: '#0e1012',
                                }}
                              >
                                {isCompleted ? (
                                  <>
                                    <CheckCircle2 size={11} />
                                    <span>{stars}/3 ★</span>
                                  </>
                                ) : (
                                  <>
                                    <Play size={10} />
                                    <span>დაწყება</span>
                                  </>
                                )}
                              </span>
                              <span className="font-mono text-xs font-bold" style={{ color: 'var(--subj-text)' }}>
                                #{stage.order}
                              </span>
                              <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                                · {stage.category}
                              </span>
                            </div>
                            <div className="text-sm sm:text-base font-extrabold truncate">
                              {stage.title}
                            </div>
                          </div>

                          <ArrowRight size={17} className="shrink-0" style={{ color: 'var(--subj-text)' }} />
                        </div>
                      </div>
                    ) : (
                      <div className="px-2 py-2 opacity-65 select-none">
                        <div className="font-mono text-xs font-bold" style={{ color: 'var(--muted)' }}>
                          #{stage.order}
                        </div>
                        <div className="text-sm font-bold" style={{ color: 'var(--muted)' }}>
                          {stage.title}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Interactive Formula Input & Progressive Hints View */
        <div className="dl-subcard rounded-lg p-5 sm:p-6 space-y-5 max-w-3xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3" style={{ borderBottom: '1px solid var(--border)' }}>
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-11 h-11 ep-oct-node p-[2px] flex items-center justify-center shrink-0"
                style={{ background: 'var(--subj-accent)' }}
              >
                <span
                  className="w-full h-full ep-oct-node flex items-center justify-center font-mono font-extrabold text-sm"
                  style={{ background: 'var(--card)', color: 'var(--subj-text)' }}
                >
                  #{activeStage.order}
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--subj-text)' }}>
                  {activeStage.category}
                </div>
                <h2 className="m-0 text-base sm:text-lg font-extrabold truncate">{activeStage.title}</h2>
              </div>
            </div>

            {/* Live Star Cap Preview */}
            <div
              className="px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-bold"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <span style={{ color: 'var(--muted)' }}>შეფასება:</span>
              <span className="inline-flex items-center gap-0.5">
                {[1, 2, 3].map((i) => (
                  <Star
                    key={i}
                    size={14}
                    className={
                      (solvedInfo ? solvedInfo.stars : potentialStars) >= i
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-[var(--muted)] opacity-35'
                    }
                  />
                ))}
              </span>
            </div>
          </div>

          <p className="m-0 text-sm sm:text-base font-semibold leading-relaxed">
            {activeStage.prompt}
          </p>

          {/* Formula Equation Input Bar */}
          <form onSubmit={handleSubmitFormula} className="space-y-3">
            <div
              className="p-3.5 sm:p-4 rounded-lg flex flex-col sm:flex-row sm:items-center gap-3"
              style={{ background: 'var(--card-2)', border: '1px solid var(--dl-border-strong)' }}
            >
              <div
                className="font-mono text-base sm:text-lg font-extrabold shrink-0"
                style={{ color: 'var(--subj-text)' }}
              >
                {activeStage.lhs}
              </div>

              <input
                type="text"
                value={formulaInput}
                onChange={(e) => {
                  setFormulaInput(e.target.value);
                  setWrongMsg('');
                }}
                disabled={Boolean(solvedInfo)}
                placeholder={activeStage.placeholder}
                autoFocus
                className="ep-input flex-1 min-w-0 font-mono text-sm sm:text-base !py-2.5"
              />

              {formulaInput && !solvedInfo && (
                <button
                  type="button"
                  onClick={() => setFormulaInput((v) => v.slice(0, -1))}
                  title="ბოლო სიმბოლოს წაშლა"
                  aria-label="წაშლა"
                  className="ep-btn !p-2 min-w-[38px] min-h-[38px] flex items-center justify-center shrink-0"
                >
                  <Delete size={15} />
                </button>
              )}
            </div>

            {/* Quick Math Keypad Symbols */}
            {!solvedInfo && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold mr-1" style={{ color: 'var(--muted)' }}>
                  სიმბოლოები:
                </span>
                {activeStage.keypadSymbols.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => {
                      setFormulaInput((prev) => prev + sym);
                      setWrongMsg('');
                    }}
                    className="ep-btn !py-1 !px-2.5 font-mono text-xs font-bold min-h-[32px]"
                  >
                    {sym}
                  </button>
                ))}
              </div>
            )}

            {/* Action & Progressive Hints Bar */}
            {!solvedInfo && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={hintsRevealed >= activeStage.hints.length}
                  onClick={() => setHintsRevealed((h) => Math.min(activeStage.hints.length, h + 1))}
                  className="ep-btn ep-oct-btn !py-2 !px-4 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Lightbulb size={15} style={{ color: 'var(--warn)' }} />
                  <span>
                    მინიშნება ({hintsRevealed}/{activeStage.hints.length})
                  </span>
                </button>

                <button
                  type="submit"
                  className="ep-btn primary ep-oct-btn !py-2.5 !px-6 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2"
                >
                  <CheckCircle2 size={16} />
                  <span>შემოწმება</span>
                </button>
              </div>
            )}
          </form>

          {/* Revealed Hints Stack */}
          {hintsRevealed > 0 && (
            <div className="space-y-2">
              {activeStage.hints.slice(0, hintsRevealed).map((hint, i) => (
                <div
                  key={i}
                  className="px-3.5 py-2.5 rounded-lg text-xs sm:text-sm flex items-start gap-2"
                  style={{
                    background: 'var(--warn-bg)',
                    border: '1px solid var(--warn)',
                    color: 'var(--text)',
                  }}
                >
                  <Lightbulb size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--warn)' }} />
                  <div>
                    <strong className="mr-1">მინიშნება #{i + 1}:</strong>
                    {hint}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Validation Feedback */}
          {wrongMsg && !solvedInfo && (
            <div className="feedback bad !mt-2 text-xs sm:text-sm font-semibold">
              {wrongMsg}
            </div>
          )}

          {/* Success Banner & Next Stage CTA */}
          {solvedInfo && (
            <div className="feedback ok !mt-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base">
                  <Sparkles size={17} style={{ color: 'var(--ok)' }} />
                  <span>ეტაპი #{activeStage.order} დახურულია!</span>
                </div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3].map((i) => (
                    <Star
                      key={i}
                      size={18}
                      className={
                        solvedInfo.stars >= i
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-[var(--muted)] opacity-35'
                      }
                    />
                  ))}
                </div>
              </div>

              <div
                className="px-3.5 py-2.5 rounded-lg font-mono text-sm sm:text-base font-extrabold"
                style={{ background: 'var(--card)', border: '1px solid var(--ok)' }}
              >
                {activeStage.displayFormula}
              </div>

              <p className="m-0 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text)' }}>
                {activeStage.explanation}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openStageChallenge(activeStage)}
                  className="ep-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RotateCcw size={13} />
                  <span>ხელახლა (3★-ზე)</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveStageId(null)}
                    className="ep-btn !py-2 !px-4 text-xs font-bold"
                  >
                    ეტაპების რუკა
                  </button>
                  {nextStage && (
                    <button
                      type="button"
                      onClick={() => openStageChallenge(nextStage)}
                      className="ep-btn primary ep-oct-btn !py-2 !px-4 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5"
                    >
                      <span>შემდეგი ეტაპი (#{nextStage.order})</span>
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Star Criteria Footnote */}
          <div className="text-[11px] pt-2" style={{ borderTop: '1px solid var(--border)', color: 'var(--muted)' }}>
            ვარსკვლავების წესი: მინიშნებისა და შეცდომის გარეშე = 3 ★ · 1 მინიშნება ან შეცდომა = 2 ★ · 2+ = 1 ★.
          </div>
        </div>
      )}
    </section>
  );
};

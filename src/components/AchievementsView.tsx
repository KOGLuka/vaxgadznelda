import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import type { PlatformStore } from '../types';
import {
  ACHIEVEMENT_CATEGORIES,
  evaluateAchievements,
  type AchievementCategory,
} from '../utils/achievements';
import { HudIcon } from './HudIcon';

interface AchievementsViewProps {
  store: PlatformStore;
  friendsCount: number;
  libraryCount: number;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  store,
  friendsCount,
  libraryCount,
}) => {
  const [cat, setCat] = useState<'all' | AchievementCategory>('all');

  const summary = useMemo(
    () => evaluateAchievements({ store, friendsCount, libraryCount }),
    [store, friendsCount, libraryCount]
  );

  const visible = useMemo(() => {
    const list =
      cat === 'all' ? summary.items : summary.items.filter((i) => i.category === cat);
    return [...list].sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  }, [summary.items, cat]);

  const level = Math.floor(summary.totalXp / 200) + 1;
  const levelProgressPct = Math.round(((summary.totalXp % 200) / 200) * 100);

  return (
    <div id="view-achievements" className="card space-y-4">
      {/* Header & XP Overview */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-lg font-extrabold flex items-center gap-2">
            <Award size={20} style={{ color: 'var(--subj-accent)' }} />
            <span>მიღწევები (Achievements)</span>
          </h2>
          <div className="sub mt-0.5">
            შეასრულე სასწავლო, საგამოცდო და სოციალური მიზნები და დააგროვე XP ქულები
          </div>
        </div>

        <div
          className="rounded-xl px-3.5 py-2 flex items-center gap-4 tabular-nums"
          style={{
            background: 'var(--card-2)',
            border: '1px solid var(--subj-accent)',
          }}
        >
          <div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              გახსნილი
            </div>
            <div className="text-base font-extrabold" style={{ color: 'var(--subj-text)' }}>
              {summary.unlockedCount}/{summary.items.length}
            </div>
          </div>
          <div className="h-7 w-px" style={{ background: 'var(--border)' }} />
          <div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              დონე {level}
            </div>
            <div className="text-base font-extrabold" style={{ color: 'var(--ok)' }}>
              {summary.totalXp} XP
            </div>
          </div>
        </div>
      </div>

      {/* Level progress bar */}
      <div
        className="rounded-xl p-3 space-y-1.5"
        style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
      >
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={14} style={{ color: 'var(--subj-accent)' }} />
            <span>პროგრესი დონე {level + 1}-მდე</span>
          </span>
          <span className="tabular-nums" style={{ color: 'var(--muted)' }}>
            {summary.totalXp % 200}/200 XP
          </span>
        </div>
        <div
          className="w-full h-2 rounded-full overflow-hidden"
          style={{ background: 'var(--card)' }}
        >
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${levelProgressPct}%`, background: 'var(--subj-accent)' }}
          />
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {ACHIEVEMENT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`ep-btn !py-1.5 !px-3 text-xs min-h-[36px] ${
              cat === c.id ? 'active' : ''
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Achievement Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {visible.map((ach) => (
          <div
            key={ach.id}
            className="rounded-2xl p-4 flex flex-col justify-between gap-3"
            style={{
              background: ach.unlocked ? 'var(--subj-soft)' : 'var(--card-2)',
              border: `1px solid ${ach.unlocked ? 'var(--subj-accent)' : 'var(--border)'}`,
              opacity: ach.unlocked ? 1 : 0.85,
            }}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <span
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: 'var(--card)',
                    border: '1px solid var(--border)',
                    color: ach.unlocked ? 'var(--subj-accent)' : 'var(--muted)',
                  }}
                >
                  <HudIcon icon={ach.icon} size={19} />
                </span>
                <div className="min-w-0">
                  <div className="font-extrabold text-sm leading-snug">{ach.title}</div>
                  <div className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {ach.description}
                  </div>
                </div>
              </div>

              <span
                className="shrink-0 inline-flex items-center gap-1 text-xs font-extrabold tabular-nums"
                style={{ color: ach.unlocked ? 'var(--ok)' : 'var(--muted)' }}
              >
                {ach.unlocked ? <CheckCircle2 size={15} /> : <Lock size={13} />}
                <span>+{ach.xp}</span>
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                <span style={{ color: ach.unlocked ? 'var(--ok)' : 'var(--muted)' }}>
                  {ach.unlocked
                    ? `გახსნილია${
                        ach.unlockedAt
                          ? ` · ${new Date(ach.unlockedAt).toLocaleDateString('ka-GE')}`
                          : ''
                      }`
                    : 'მიმდინარეობს'}
                </span>
                <span>
                  {ach.current}/{ach.target} ({ach.pct}%)
                </span>
              </div>
              <div
                className="w-full h-1.5 rounded-full overflow-hidden"
                style={{ background: 'var(--card)' }}
              >
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${ach.pct}%`,
                    background: ach.unlocked ? 'var(--ok)' : 'var(--subj-accent)',
                  }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

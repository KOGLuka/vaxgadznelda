import React, { useEffect, useState } from 'react';
import { CheckCircle2, Minus, Plus, Target } from 'lucide-react';
import type { PlatformStore, StudyGoalConfig } from '../types';
import { getGoalProgress } from '../utils/platform';

interface GoalTrackerCardProps {
  store: PlatformStore;
  variant?: 'compact' | 'full';
  onUpdateGoal: (next: StudyGoalConfig) => void;
  onOpenStatsDashboard?: () => void;
}

export const GoalTrackerCard: React.FC<GoalTrackerCardProps> = ({
  store,
  variant = 'full',
  onUpdateGoal,
  onOpenStatsDashboard,
}) => {
  const progress = getGoalProgress(store);
  const { config, period, target, current, todayAnswered, weekAnswered, pct, remaining, completed, weekDays } =
    progress;

  const [targetInput, setTargetInput] = useState(String(target));
  const [editingInline, setEditingInline] = useState(false);

  useEffect(() => {
    setTargetInput(String(target));
  }, [target, period]);

  const setPeriod = (nextPeriod: 'daily' | 'weekly') => {
    onUpdateGoal({ ...config, period: nextPeriod });
  };

  const setTargetValue = (val: number) => {
    const min = period === 'weekly' ? 5 : 1;
    const max = period === 'weekly' ? 2000 : 500;
    const clamped = Math.max(min, Math.min(max, Math.round(val) || min));
    if (period === 'weekly') {
      onUpdateGoal({ ...config, weeklyTarget: clamped });
    } else {
      onUpdateGoal({ ...config, dailyTarget: clamped });
    }
  };

  const adjustTarget = (delta: number) => {
    setTargetValue(target + delta);
  };

  const commitInput = () => {
    const parsed = parseInt(targetInput, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      setTargetValue(parsed);
    } else {
      setTargetInput(String(target));
    }
    setEditingInline(false);
  };

  const stepAmount = period === 'weekly' ? 10 : 5;
  const presets = period === 'weekly' ? [50, 100, 150, 250] : [10, 20, 35, 50];

  if (variant === 'compact') {
    return (
      <section
        aria-label="მიზნის პროგრესი"
        className="rounded-xl px-3.5 py-2.5 flex flex-col gap-2"
        style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap shrink-0">
              <Target
                size={15}
                style={{ color: completed ? 'var(--ok)' : 'var(--subj-accent)' }}
              />
              <span>{period === 'daily' ? 'დღის მიზანი' : 'კვირის მიზანი'}</span>
            </span>

            <div
              className="inline-flex items-center p-0.5 rounded-lg"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <button
                type="button"
                onClick={() => setPeriod('daily')}
                className="px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  background: period === 'daily' ? 'var(--subj-soft)' : 'transparent',
                  color: period === 'daily' ? 'var(--subj-text)' : 'var(--muted)',
                }}
              >
                დღიური
              </button>
              <button
                type="button"
                onClick={() => setPeriod('weekly')}
                className="px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  background: period === 'weekly' ? 'var(--subj-soft)' : 'transparent',
                  color: period === 'weekly' ? 'var(--subj-text)' : 'var(--muted)',
                }}
              >
                კვირის
              </button>
            </div>

            <span className="text-xs font-bold tabular-nums whitespace-nowrap">
              {current}/{target} კითხვა
            </span>
            <span className="text-xs font-semibold tabular-nums whitespace-nowrap" style={{ color: completed ? 'var(--ok)' : 'var(--muted)' }}>
              · {pct}% ·{' '}
              {completed ? (
                <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--ok)' }}>
                  <CheckCircle2 size={13} />
                  <span>შესრულებულია</span>
                </span>
              ) : (
                <span>დარჩა {remaining}</span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => adjustTarget(-stepAmount)}
              title={`მიზნის შემცირება (-${stepAmount})`}
              aria-label="მიზნის შემცირება"
              className="ep-btn !p-1 min-w-[28px] min-h-[28px] flex items-center justify-center"
            >
              <Minus size={12} />
            </button>

            {editingInline ? (
              <input
                type="number"
                min={1}
                max={2000}
                autoFocus
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                onBlur={commitInput}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitInput();
                  if (e.key === 'Escape') {
                    setTargetInput(String(target));
                    setEditingInline(false);
                  }
                }}
                className="ep-input !py-0.5 !px-1.5 text-xs w-[58px] min-h-[28px] text-center tabular-nums"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingInline(true)}
                title="დააკლიკე მიზნის შესაცვლელად"
                className="px-2 py-0.5 rounded-md text-xs font-bold tabular-nums cursor-pointer min-h-[28px] whitespace-nowrap"
                style={{
                  background: 'var(--card-2)',
                  color: 'var(--text)',
                  border: '1px solid var(--border)',
                }}
              >
                მიზანი: {target}
              </button>
            )}

            <button
              type="button"
              onClick={() => adjustTarget(stepAmount)}
              title={`მიზნის გაზრდა (+${stepAmount})`}
              aria-label="მიზნის გაზრდა"
              className="ep-btn !p-1 min-w-[28px] min-h-[28px] flex items-center justify-center"
            >
              <Plus size={12} />
            </button>

            {onOpenStatsDashboard && (
              <button
                type="button"
                onClick={onOpenStatsDashboard}
                className="text-[11px] font-semibold underline-offset-2 hover:underline cursor-pointer px-1.5 whitespace-nowrap"
                style={{ color: 'var(--subj-text)' }}
              >
                დეტალები
              </button>
            )}
          </div>
        </div>

        <div
          className="w-full h-2 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
        >
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              background: completed ? 'var(--ok)' : 'var(--subj-accent)',
            }}
          />
        </div>
      </section>
    );
  }

  // Full Dashboard View (StatsView)
  const maxWeekDay = Math.max(
    config.dailyTarget,
    ...weekDays.map((d) => d.answered),
    1
  );

  return (
    <section
      aria-label="დღიური და კვირის მიზნის ტრეკერი"
      className="rounded-2xl p-4 sm:p-5 mb-4 space-y-4"
      style={{
        background: 'var(--card-2)',
        border: '1px solid var(--border)',
      }}
    >
      {/* Header Row: Title + Period Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Target
              size={18}
              style={{ color: completed ? 'var(--ok)' : 'var(--subj-accent)' }}
            />
            <h3 className="m-0 text-base font-extrabold">
              მიზნის ტრეკერი ({period === 'daily' ? 'დღიური გეგმა' : 'კვირის გეგმა'})
            </h3>
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            დღეს გაცემულია <strong className="tabular-nums">{todayAnswered}</strong> · ამ კვირაში{' '}
            <strong className="tabular-nums">{weekAnswered}</strong> კითხვა
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <button
            type="button"
            onClick={() => setPeriod('daily')}
            className="px-3 py-1.5 rounded-lg text-xs font-bold min-h-[34px] cursor-pointer whitespace-nowrap transition-colors"
            style={{
              background: period === 'daily' ? 'var(--subj-soft)' : 'transparent',
              color: period === 'daily' ? 'var(--subj-text)' : 'var(--muted)',
            }}
          >
            დღიური მიზანი
          </button>
          <button
            type="button"
            onClick={() => setPeriod('weekly')}
            className="px-3 py-1.5 rounded-lg text-xs font-bold min-h-[34px] cursor-pointer whitespace-nowrap transition-colors"
            style={{
              background: period === 'weekly' ? 'var(--subj-soft)' : 'transparent',
              color: period === 'weekly' ? 'var(--subj-text)' : 'var(--muted)',
            }}
          >
            კვირის მიზანი
          </button>
        </div>
      </div>

      {/* Main Progress Bar + Dual-Coded Status */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums">
            {current} <span className="text-sm font-semibold" style={{ color: 'var(--muted)' }}>/ {target} კითხვა</span>
          </div>
          <div
            className="text-xs sm:text-sm font-bold tabular-nums inline-flex items-center gap-1.5"
            style={{ color: completed ? 'var(--ok)' : 'var(--text)' }}
          >
            {completed ? (
              <>
                <CheckCircle2 size={15} />
                <span>100% · მიზანი შესრულებულია!</span>
              </>
            ) : (
              <span>
                {pct}% · დარჩა {remaining} კითხვა
              </span>
            )}
          </div>
        </div>

        <div
          className="w-full h-3.5 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              background: completed ? 'var(--ok)' : 'var(--subj-accent)',
            }}
          />
        </div>
      </div>

      {/* Target Adjustment Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold mr-1" style={{ color: 'var(--muted)' }}>
            სამიზნე რაოდენობა:
          </span>
          <button
            type="button"
            onClick={() => adjustTarget(-stepAmount)}
            aria-label="მიზნის შემცირება"
            className="ep-btn !py-1 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1"
          >
            <Minus size={13} />
            <span className="tabular-nums">{stepAmount}</span>
          </button>
          <input
            type="number"
            min={1}
            max={2000}
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            onBlur={commitInput}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitInput();
            }}
            aria-label="მიზნობრივი კითხვების რაოდენობა"
            className="ep-input !py-1 !px-2 text-xs w-[76px] min-h-[34px] text-center font-bold tabular-nums"
          />
          <button
            type="button"
            onClick={() => adjustTarget(stepAmount)}
            aria-label="მიზნის გაზრდა"
            className="ep-btn !py-1 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1"
          >
            <Plus size={13} />
            <span className="tabular-nums">{stepAmount}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setTargetValue(p)}
              className={`ep-btn !py-1 !px-2.5 text-xs min-h-[32px] tabular-nums ${
                target === p ? 'active' : ''
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* 7-Day Weekly Activity Strip */}
      <div
        className="pt-3 grid grid-cols-7 gap-1.5 sm:gap-2"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        {weekDays.map((d) => {
          const fillH = Math.min(100, Math.round((d.answered / maxWeekDay) * 100));
          const metDaily = d.answered >= config.dailyTarget;
          return (
            <div key={d.key} className="flex flex-col items-center gap-1">
              <div
                className="text-[10px] font-bold tabular-nums"
                style={{ color: metDaily ? 'var(--ok)' : 'var(--muted)' }}
              >
                {d.answered}
              </div>
              <div
                className="w-full h-10 rounded-lg flex items-end overflow-hidden p-0.5"
                style={{
                  background: 'var(--card)',
                  border: `1px solid ${d.isToday ? 'var(--subj-accent)' : 'var(--border)'}`,
                }}
              >
                <div
                  className="w-full rounded-sm transition-all duration-300"
                  style={{
                    height: `${Math.max(d.answered > 0 ? 14 : 0, fillH)}%`,
                    background: metDaily ? 'var(--ok)' : 'var(--subj-accent)',
                  }}
                />
              </div>
              <div
                className="text-[10px] font-bold"
                style={{ color: d.isToday ? 'var(--subj-text)' : 'var(--muted)' }}
              >
                {d.label}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

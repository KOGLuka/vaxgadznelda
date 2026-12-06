import React, { useEffect, useState } from 'react';
import { Check, Flame, Pause, Play, RotateCcw } from 'lucide-react';
import type { AppLanguage } from '../utils/i18n';

interface DyingLightClockPanelProps {
  timerMode: 'study' | 'break';
  secondsLeft: number;
  timerRunning: boolean;
  onSwitchTimerMode: (mode: 'study' | 'break') => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  xpTotal: number;
  goalCurrent: number;
  goalTarget: number;
  streakDays?: number;
  lang?: AppLanguage;
  compact?: boolean;
}

const WEEK_DAYS = [
  { key: 'mon', label: 'ორშ' },
  { key: 'tue', label: 'სამ' },
  { key: 'wed', label: 'ოთხ' },
  { key: 'thu', label: 'ხუთ' },
  { key: 'fri', label: 'პარ' },
  { key: 'sat', label: 'შაბ' },
  { key: 'sun', label: 'კვი' },
];

function AnalogWatchFace({
  hours,
  minutes,
  seconds,
  size = 86,
  timerProgressPct,
  timerActive,
}: {
  hours: number;
  minutes: number;
  seconds: number;
  size?: number;
  timerProgressPct?: number;
  timerActive?: boolean;
}) {
  const secAngle = seconds * 6;
  const minAngle = minutes * 6 + seconds * 0.1;
  const hourAngle = (hours % 12) * 30 + minutes * 0.5;
  const r = 42;
  const circ = 2 * Math.PI * r;
  const dashOffset =
    typeof timerProgressPct === 'number'
      ? circ - (Math.max(0, Math.min(100, timerProgressPct)) / 100) * circ
      : circ;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="block shrink-0"
      aria-label="ანალოგური საათი ისრებით"
    >
      <circle
        cx="50"
        cy="50"
        r="46"
        fill="var(--card-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />

      {typeof timerProgressPct === 'number' && (
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={timerActive ? 'var(--subj-accent)' : 'var(--border)'}
          strokeWidth="2.2"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform="rotate(-90 50 50)"
          style={{ transition: 'stroke-dashoffset 0.4s linear, stroke 0.2s ease' }}
        />
      )}

      {Array.from({ length: 12 }).map((_, i) => {
        const isCardinal = i % 3 === 0;
        const angle = i * 30;
        return (
          <line
            key={i}
            x1="50"
            y1={isCardinal ? '10' : '12'}
            x2="50"
            y2={isCardinal ? '19' : '16.5'}
            stroke="var(--text)"
            strokeOpacity={isCardinal ? '0.92' : '0.52'}
            strokeWidth={isCardinal ? '1.8' : '1.1'}
            strokeLinecap="round"
            transform={`rotate(${angle} 50 50)`}
          />
        );
      })}

      <line
        x1="50"
        y1="54"
        x2="50"
        y2="27"
        stroke="var(--text)"
        strokeWidth="2.6"
        strokeLinecap="round"
        transform={`rotate(${hourAngle} 50 50)`}
      />

      <line
        x1="50"
        y1="56"
        x2="50"
        y2="17"
        stroke="var(--text)"
        strokeWidth="1.9"
        strokeLinecap="round"
        transform={`rotate(${minAngle} 50 50)`}
      />

      <line
        x1="50"
        y1="58"
        x2="50"
        y2="15"
        stroke="var(--subj-accent)"
        strokeWidth="1.15"
        strokeLinecap="round"
        transform={`rotate(${secAngle} 50 50)`}
      />

      <circle cx="50" cy="50" r="3.1" fill="var(--subj-accent)" />
      <circle cx="50" cy="50" r="1.3" fill="var(--card)" />
    </svg>
  );
}

export const DyingLightClockPanel: React.FC<DyingLightClockPanelProps> = ({
  timerMode,
  secondsLeft,
  timerRunning,
  onSwitchTimerMode,
  onToggleTimer,
  onResetTimer,
  xpTotal,
  goalCurrent,
  goalTarget,
  streakDays = 0,
  lang = 'ka',
  compact = false,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hours24 = now.getHours();
  const hours12 = hours24 % 12 || 12;
  const mins = now.getMinutes();
  const secs = now.getSeconds();
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const digitalClock = `${String(hours12).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  const totalTimerSec = timerMode === 'study' ? 25 * 60 : 5 * 60;
  const timerProgressPct = Math.round(((totalTimerSec - secondsLeft) / totalTimerSec) * 100);
  const tMins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const tSecs = String(secondsLeft % 60).padStart(2, '0');

  // Today day of week index: 0 = Mon (ორშ), ..., 6 = Sun (კვი)
  const todayDayIdx = (now.getDay() + 6) % 7;

  if (compact) {
    return (
      <div className="dl-clock-compact flex lg:hidden items-center justify-between gap-2.5 px-3 py-2.5 mb-2.5 rounded-xl border border-[var(--border)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <AnalogWatchFace
            hours={hours24}
            minutes={mins}
            seconds={secs}
            size={42}
            timerProgressPct={timerProgressPct}
            timerActive={timerRunning}
          />
          <div className="min-w-0">
            <div className="font-mono text-sm font-bold tracking-tight tabular-nums leading-none">
              {digitalClock}
              <span className="text-[11px] ml-1" style={{ color: 'var(--muted)' }}>{ampm}</span>
            </div>
            <div className="text-xs font-mono tabular-nums mt-1 flex items-center gap-1.5 flex-wrap" style={{ color: 'var(--subj-text)' }}>
              <span>XP {xpTotal}</span>
              <span style={{ color: 'var(--border)' }}>·</span>
              <span>{goalCurrent}/{goalTarget}</span>
              <span style={{ color: 'var(--border)' }}>·</span>
              <span className="inline-flex items-center gap-0.5 text-[#ff5426] font-bold" title={lang === 'en' ? 'Daily Streak' : 'დღიური სტრიკი'}>
                <Flame size={12} className="fill-[#ff5426]" />
                <span>{streakDays} {lang === 'en' ? (streakDays === 1 ? 'day' : 'days') : 'დღე'}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex rounded-md overflow-hidden" style={{ border: '1px solid var(--border)' }}>
            <button
              type="button"
              onClick={() => onSwitchTimerMode('study')}
              className="px-2.5 py-1 text-xs font-bold cursor-pointer border-0 min-h-[30px]"
              style={{
                background: timerMode === 'study' ? 'var(--subj-soft)' : 'transparent',
                color: timerMode === 'study' ? 'var(--subj-text)' : 'var(--muted)',
              }}
            >
              25
            </button>
            <button
              type="button"
              onClick={() => onSwitchTimerMode('break')}
              className="px-2.5 py-1 text-xs font-bold cursor-pointer border-0 min-h-[30px]"
              style={{
                background: timerMode === 'break' ? 'var(--subj-soft)' : 'transparent',
                color: timerMode === 'break' ? 'var(--subj-text)' : 'var(--muted)',
              }}
            >
              5
            </button>
          </div>
          <span
            className="font-mono text-sm font-bold tabular-nums px-1"
            style={{ color: secondsLeft === 0 ? 'var(--ok)' : 'var(--text)' }}
          >
            {tMins}:{tSecs}
          </span>
          <button
            type="button"
            onClick={onToggleTimer}
            aria-label={timerRunning ? 'პაუზა' : 'დაწყება'}
            className="w-8 h-8 rounded-md flex items-center justify-center cursor-pointer"
            style={{
              background: timerRunning ? 'var(--warn-bg)' : 'var(--subj-soft)',
              border: `1px solid ${timerRunning ? 'var(--warn)' : 'var(--subj-accent)'}`,
              color: timerRunning ? 'var(--text)' : 'var(--subj-text)',
            }}
          >
            {timerRunning ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <button
            type="button"
            onClick={onResetTimer}
            aria-label="განულება"
            className="w-8 h-8 rounded-md flex items-center justify-center cursor-pointer"
            style={{
              background: 'var(--card-2)',
              border: '1px solid var(--border)',
              color: 'var(--muted)',
            }}
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <aside
      aria-label={lang === 'en' ? 'Clock and Focus Timer' : 'საათი და ფოკუს-ტაიმერი'}
      className="dl-clock-rail hidden lg:flex flex-col items-center justify-between py-4 px-3 shrink-0 select-none overflow-y-auto nice-scroll gap-3"
    >
      <div className="w-full flex flex-col items-center gap-3">
        {/* Digital & Analog Watch */}
        <div className="text-center">
          <div className="font-mono text-[1.28rem] font-bold tracking-tight tabular-nums leading-none">
            {digitalClock}
            <span className="text-xs ml-0.5 font-semibold" style={{ color: 'var(--muted)' }}>
              {ampm}
            </span>
          </div>
        </div>

        <div className="py-0.5">
          <AnalogWatchFace
            hours={hours24}
            minutes={mins}
            seconds={secs}
            size={88}
            timerProgressPct={timerProgressPct}
            timerActive={timerRunning}
          />
        </div>

        {/* Focus Timer Section */}
        <div
          className="w-full pt-2.5 flex flex-col items-center gap-2"
          style={{ borderTop: '1px solid var(--border)' }}
        >
          <span className="text-[10px] font-dl-hud font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            {lang === 'en' ? 'FOCUS TIMER' : 'ფოკუს-ტაიმერი'}
          </span>

          <div className="flex items-center gap-1.5 w-full">
            <button
              type="button"
              onClick={() => onSwitchTimerMode('study')}
              className="flex-1 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors min-h-[28px]"
              style={{
                background: timerMode === 'study' ? 'var(--subj-soft)' : 'transparent',
                color: timerMode === 'study' ? 'var(--subj-text)' : 'var(--muted)',
                border: `1px solid ${timerMode === 'study' ? 'var(--subj-accent)' : 'var(--border)'}`,
              }}
            >
              25წთ
            </button>
            <button
              type="button"
              onClick={() => onSwitchTimerMode('break')}
              className="flex-1 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors min-h-[28px]"
              style={{
                background: timerMode === 'break' ? 'var(--subj-soft)' : 'transparent',
                color: timerMode === 'break' ? 'var(--subj-text)' : 'var(--muted)',
                border: `1px solid ${timerMode === 'break' ? 'var(--subj-accent)' : 'var(--border)'}`,
              }}
            >
              5წთ
            </button>
          </div>

          <div
            className="font-mono text-xl font-extrabold tabular-nums tracking-tight leading-none my-0.5"
            style={{ color: secondsLeft === 0 ? 'var(--ok)' : 'var(--text)' }}
          >
            {tMins}:{tSecs}
          </div>

          <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--card-2)' }}>
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${timerProgressPct}%`,
                background: timerMode === 'study' ? 'var(--subj-accent)' : 'var(--ok)',
              }}
            />
          </div>

          <div className="flex items-center gap-1.5 w-full mt-0.5">
            <button
              type="button"
              onClick={onToggleTimer}
              aria-label={timerRunning ? 'პაუზა' : 'დაწყება'}
              className="flex-1 py-1 px-2 rounded-lg text-xs font-bold min-h-[30px] flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                background: timerRunning ? 'var(--warn-bg)' : 'var(--subj-soft)',
                border: `1px solid ${timerRunning ? 'var(--warn)' : 'var(--subj-accent)'}`,
                color: timerRunning ? 'var(--text)' : 'var(--subj-text)',
              }}
            >
              {timerRunning ? <Pause size={12} /> : <Play size={12} />}
              <span>{timerRunning ? 'პაუზა' : 'სტარტი'}</span>
            </button>
            <button
              type="button"
              onClick={onResetTimer}
              title="განულება"
              aria-label="ტაიმერის განულება"
              className="w-7 h-[30px] rounded-lg flex items-center justify-center cursor-pointer"
              style={{
                background: 'var(--card-2)',
                border: '1px solid var(--border)',
                color: 'var(--muted)',
              }}
            >
              <RotateCcw size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Right-Hand Tactical Streak Banner (Matching Screenshot Design) */}
      <div className="w-full space-y-2.5 pt-1">
        <div
          className="w-full rounded-2xl p-3 flex flex-col gap-2.5 transition-all shadow-sm"
          style={{
            background: 'linear-gradient(145deg, rgba(255, 126, 66, 0.14) 0%, rgba(255, 84, 38, 0.06) 100%), var(--card)',
            border: '1px solid rgba(255, 110, 48, 0.28)',
          }}
        >
          {/* Header Row with Flame + Day Count */}
          <div className="flex items-center gap-2.5">
            <div className="relative shrink-0">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#ff7e42] to-[#ff4514] text-white shadow-md shadow-orange-500/25">
                <Flame size={20} className="fill-white stroke-white" />
              </div>
            </div>
            <div className="min-w-0 flex-1 text-left">
              <div className="text-lg font-black tracking-tight leading-none text-[#ff5426]">
                {streakDays} <span className="text-xs font-extrabold text-[#d2431a]">დღე ზედიზედ</span>
              </div>
              <div className="text-[10.5px] font-semibold text-[#b84c26] dark:text-[#ff9270] mt-1 leading-tight line-clamp-1">
                {streakDays === 0
                  ? 'ივარჯიშე დღეს და აანთე სტრიკი'
                  : 'სტრიკი აქტიურია! ყოჩაღ!'}
              </div>
            </div>
          </div>

          {/* 7 Weekday Circles Row */}
          <div className="grid grid-cols-7 gap-1 w-full pt-0.5">
            {WEEK_DAYS.map((d, idx) => {
              const isToday = idx === todayDayIdx;
              const studied = isToday
                ? goalCurrent > 0 || streakDays > 0
                : idx < todayDayIdx
                ? streakDays >= todayDayIdx - idx
                : false;

              return (
                <div key={d.key} className="flex flex-col items-center gap-1">
                  <span
                    className={`text-[9.5px] font-bold tracking-tight ${
                      isToday ? 'text-[#ff5426]' : 'text-gray-400 dark:text-gray-400'
                    }`}
                  >
                    {d.label}
                  </span>
                  <div className="w-5 h-5 flex items-center justify-center">
                    {studied ? (
                      <span className="w-5 h-5 rounded-full bg-[#ff5426] text-white flex items-center justify-center shadow-xs">
                        <Check size={10} strokeWidth={3} />
                      </span>
                    ) : isToday ? (
                      <span className="w-5 h-5 rounded-full border-2 border-[#ff5426] flex items-center justify-center">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#ff5426]" />
                      </span>
                    ) : (
                      <span className="w-5 h-5 rounded-full border border-dashed border-gray-400/50 bg-gray-200/40 dark:bg-gray-800/40" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Streak Legend */}
          <div className="flex items-center justify-between text-[9.5px] font-semibold text-[#8a523e] dark:text-[#ffab91] pt-2 border-t border-[rgba(255,110,48,0.2)] w-full">
            <div className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-full bg-[#ff5426] text-white flex items-center justify-center text-[7px] shrink-0">
                <Check size={8} strokeWidth={3} />
              </span>
              <span>ივარჯიშე</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-[#ff5426] flex items-center justify-center shrink-0">
                <span className="w-1 h-1 rounded-full bg-[#ff5426]" />
              </span>
              <span className="text-[#ff5426] font-bold">დღეს</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-full border border-dashed border-gray-400/60 bg-gray-300/30 shrink-0" />
              <span>გარეშე</span>
            </div>
          </div>
        </div>

        {/* Compact XP / Goal Indicator */}
        <div
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-mono tabular-nums"
          style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
        >
          <span className="font-bold text-[#ff5426]">XP {xpTotal.toLocaleString()}</span>
          <span style={{ color: 'var(--muted)' }}>მიზანი: {goalCurrent}/{goalTarget}</span>
        </div>
      </div>
    </aside>
  );
};

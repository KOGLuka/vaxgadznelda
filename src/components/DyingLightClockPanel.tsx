import React, { useEffect, useState } from 'react';
import { Flame, Pause, Play, RotateCcw } from 'lucide-react';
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

  if (compact) {
    return (
      <div className="dl-clock-compact flex lg:hidden items-center justify-between gap-2.5 px-3 py-2.5 mb-2.5 rounded-lg">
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
              <span className="inline-flex items-center gap-0.5 text-amber-400 font-bold" title={lang === 'en' ? 'Daily Streak' : 'დღიური სტრიკი'}>
                <Flame size={12} className="fill-amber-400" />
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
      className="dl-clock-rail hidden lg:flex flex-col items-center justify-between py-4 px-3.5 shrink-0 select-none"
    >
      <div className="w-full flex flex-col items-center gap-3">
        <div className="text-center">
          <div className="font-mono text-[1.32rem] font-bold tracking-tight tabular-nums leading-none">
            {digitalClock}
            <span className="text-xs ml-0.5 font-semibold" style={{ color: 'var(--muted)' }}>
              {ampm}
            </span>
          </div>
        </div>

        <div className="py-1">
          <AnalogWatchFace
            hours={hours24}
            minutes={mins}
            seconds={secs}
            size={94}
            timerProgressPct={timerProgressPct}
            timerActive={timerRunning}
          />
        </div>

        <div
          className="w-full pt-3 mt-1 flex flex-col items-center gap-2"
          style={{ borderTop: '1px solid var(--border)' }}
        >
          <span className="text-[11px] font-dl-hud font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            {lang === 'en' ? 'FOCUS TIMER' : 'ფოკუს-ტაიმერი'}
          </span>

          <div className="flex items-center gap-1.5 w-full">
            <button
              type="button"
              onClick={() => onSwitchTimerMode('study')}
              className="flex-1 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors min-h-[30px]"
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
              className="flex-1 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors min-h-[30px]"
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
            className="font-mono text-2xl font-extrabold tabular-nums tracking-tight leading-none my-0.5"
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
              className="flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold min-h-[34px] flex items-center justify-center gap-1.5 cursor-pointer"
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
              className="w-8 h-[34px] rounded-lg flex items-center justify-center cursor-pointer"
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

      <div
        className="w-full pt-3 text-center space-y-2"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <div className="space-y-1">
          <div
            className="text-[11px] font-dl-hud font-bold uppercase tracking-wider flex items-center justify-center gap-1"
            style={{ color: 'var(--subj-text)' }}
          >
            <Flame size={12} />
            <span>{lang === 'en' ? 'XP POINTS' : 'ქულა / XP'}</span>
          </div>
          <div className="font-mono text-xl font-bold tracking-tight tabular-nums leading-none">
            {xpTotal.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--muted)' }}>
            {lang === 'en' ? 'GOAL' : 'მიზანი'} {goalCurrent}/{goalTarget}
          </div>
        </div>

        {/* Daily Study Streak Section */}
        <div
          className="w-full pt-2.5 flex flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-2"
          style={{
            background: 'var(--dl-subcard-bg)',
            border: '1px solid var(--border)',
          }}
        >
          <div
            className="text-[11px] font-dl-hud font-bold uppercase tracking-wider flex items-center justify-center gap-1.5"
            style={{ color: 'var(--subj-accent)' }}
          >
            <Flame size={13} className="text-amber-400 fill-amber-400" />
            <span>{lang === 'en' ? 'DAY STREAK' : 'სტრიკი'}</span>
          </div>
          <div className="font-mono text-xl font-black tracking-tight tabular-nums leading-none flex items-baseline gap-1" style={{ color: 'var(--text)' }}>
            <span className="text-amber-400">{streakDays}</span>
            <span className="text-[11px] font-sans font-bold" style={{ color: 'var(--muted)' }}>
              {lang === 'en' ? (streakDays === 1 ? 'day' : 'days') : 'დღე'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
};

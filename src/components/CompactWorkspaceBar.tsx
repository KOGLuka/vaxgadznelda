import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calculator,
  Clock,
  ExternalLink,
  Focus,
  Globe,
  GraduationCap,
  Keyboard,
  Menu,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DEFAULT_SITE_CONFIG, isLightTheme } from '../utils/platform';
import type { AppLanguage } from '../utils/i18n';
import { t } from '../utils/i18n';
import type { PlatformStore, TrackMode, MainView, SiteConfig, SubjectMeta } from '../types';
import { HudIcon } from './HudIcon';

interface CompactWorkspaceBarProps {
  store: PlatformStore;
  track: TrackMode;
  activeView: MainView;
  muted: boolean;
  examActive: boolean;
  isAdmin?: boolean;
  siteConfig?: SiteConfig;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  onSelectTrack: (t: TrackMode) => void;
  onSelectView: (view: MainView) => void;
  onToggleMute: () => void;
  onResetSubject: () => void;
  onOpenExamSetup: () => void;
  onOpenGemini?: () => void;
  onToggleTheme?: () => void;
  onOpenWelcome?: () => void;
  onOpenCompactCalc?: () => void;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
  activeCustomPageId?: string | null;
  onSelectCustomPage?: (pageId: string) => void;
  subjects?: SubjectMeta[];
  currentSubj?: string;
  onSelectSubject?: (key: string) => void;
  studyTimerSec?: number;
  studyTimerRunning?: boolean;
  onToggleStudyTimer?: () => void;
  onResetStudyTimer?: () => void;
  lang?: AppLanguage;
  onToggleLanguage?: () => void;
}

function getKeyboardShortcuts(lang: AppLanguage): { keys: string[]; label: string }[] {
  if (lang === 'en') {
    return [
      { keys: ['Q', 'E'], label: 'Previous / Next HUD tab' },
      { keys: ['F1', 'F2'], label: 'Previous / Next track' },
      { keys: ['1', '4'], label: 'Select answer / Grade' },
      { keys: ['←', '→'], label: 'Previous / Next question' },
      { keys: ['S'], label: 'Reveal ticket answer' },
      { keys: ['Alt', 'C'], label: 'Compact calculator' },
      { keys: ['Alt', 'G'], label: 'Gemini AI assistant' },
      { keys: ['Alt', 'S'], label: 'Take screenshot' },
    ];
  }
  return [
    { keys: ['Q', 'E'], label: 'წინა / შემდეგი HUD ჩანართი' },
    { keys: ['F1', 'F2'], label: 'წინა / შემდეგი მიმართულება' },
    { keys: ['1', '4'], label: 'პასუხის არჩევა / შეფასება' },
    { keys: ['←', '→'], label: 'წინა / შემდეგი კითხვა' },
    { keys: ['S'], label: 'ბილეთის პასუხის გახსნა' },
    { keys: ['Alt', 'C'], label: 'კომპაქტური კალკულატორი' },
    { keys: ['Alt', 'G'], label: 'Gemini AI ასისტენტი' },
    { keys: ['Alt', 'S'], label: 'ეკრანის სქრინშოთი' },
  ];
}

function isSafeNavUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  return url.startsWith('https://') || url.startsWith('http://');
}

export const CompactWorkspaceBar: React.FC<CompactWorkspaceBarProps> = ({
  store,
  track,
  activeView,
  muted,
  examActive,
  isAdmin = false,
  siteConfig = DEFAULT_SITE_CONFIG,
  sidebarOpen = false,
  onToggleSidebar,
  onSelectTrack,
  onSelectView,
  onToggleMute,
  onResetSubject,
  onOpenExamSetup,
  onToggleTheme,
  onOpenWelcome,
  onOpenCompactCalc,
  focusMode = false,
  onToggleFocusMode,
  activeCustomPageId = null,
  onSelectCustomPage,
  subjects = [],
  currentSubj = '',
  onSelectSubject,
  studyTimerSec = 1500,
  studyTimerRunning = false,
  onToggleStudyTimer,
  onResetStudyTimer,
  lang = 'ka',
  onToggleLanguage,
}) => {
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const shortcutsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shortcutsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (shortcutsRef.current && !shortcutsRef.current.contains(e.target as Node)) {
        setShortcutsOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShortcutsOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [shortcutsOpen]);

  const hiddenSet = new Set(siteConfig.hiddenViews || []);
  const navLabels = siteConfig.navLabels || {};

  const navTabs: { id: MainView; defaultLabel: string; adminOnly?: boolean }[] = [
    { id: 'dashboard', defaultLabel: 'მთავარი' },
    { id: 'quiz', defaultLabel: 'ტესტები' },
    { id: 'formulas', defaultLabel: 'ფორმულები' },
    { id: 'materials', defaultLabel: 'დამატებითი მასალა' },
    { id: 'personal_builder', defaultLabel: 'პირადი ატვირთვა' },
    { id: 'builder', defaultLabel: 'ბაზის მართვა', adminOnly: true },
  ];

  const visibleNavTabs = navTabs.filter(
    (tab) => (!tab.adminOnly || isAdmin) && (tab.id === 'dashboard' || !hiddenSet.has(tab.id))
  );
  const headerCustomBtns = (siteConfig.customButtons || []).filter(
    (b) => b.visible !== false && b.placement === 'header'
  );
  const headerCustomPages = (siteConfig.customPages || []).filter(
    (p) => p.visible !== false && p.placement === 'header'
  );

  const fmtFocusTimer = (totalSec: number) => {
    const safe = Math.max(0, Math.floor(totalSec));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (focusMode) {
    return (
      <header
        className="workspace-header flex flex-wrap items-center justify-between gap-2 pb-3 mb-3"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-tight"
            style={{ color: 'var(--subj-text)' }}
          >
            <Focus size={15} />
            <span>{t('focus_mode', lang)}</span>
          </span>

          {subjects.length > 0 && onSelectSubject && (
            <select
              value={currentSubj}
              onChange={(e) => onSelectSubject(e.target.value)}
              aria-label={lang === 'en' ? 'Select subject' : 'საგნის არჩევა'}
              className="ep-select !py-1.5 !px-2.5 text-xs sm:text-sm font-semibold min-h-[36px] max-w-[185px] sm:max-w-[240px]"
            >
              {subjects.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <Clock size={14} style={{ color: 'var(--subj-text)' }} />
            <span
              className="text-xs sm:text-sm font-extrabold tabular-nums font-mono px-1 min-w-[48px] text-center"
              style={{ color: studyTimerSec === 0 ? 'var(--ok)' : 'var(--text)' }}
            >
              {fmtFocusTimer(studyTimerSec)}
            </span>
            {onToggleStudyTimer && (
              <button
                type="button"
                onClick={onToggleStudyTimer}
                title={studyTimerRunning ? 'ტაიმერის პაუზა' : 'ტაიმერის ჩართვა'}
                aria-label={studyTimerRunning ? 'ტაიმერის პაუზა' : 'ტაიმერის ჩართვა'}
                className="w-8 h-8 rounded-md flex items-center justify-center cursor-pointer bg-transparent border-0 hover:bg-[var(--card-hover)]"
                style={{ color: 'var(--text)' }}
              >
                {studyTimerRunning ? <Pause size={14} /> : <Play size={14} />}
              </button>
            )}
            {onResetStudyTimer && (
              <button
                type="button"
                onClick={onResetStudyTimer}
                title="ტაიმერის განულება (25:00)"
                aria-label="ტაიმერის განულება"
                className="w-8 h-8 rounded-md flex items-center justify-center cursor-pointer bg-transparent border-0 hover:bg-[var(--card-hover)]"
                style={{ color: 'var(--muted)' }}
              >
                <RotateCcw size={13} />
              </button>
            )}
          </div>

          {onOpenCompactCalc && (
            <button
              type="button"
              onClick={onOpenCompactCalc}
              title="კომპაქტური კალკულატორი (Alt + C)"
              aria-label="კომპაქტური კალკულატორი"
              className="ep-btn !p-1.5 w-8 h-8 min-h-[34px] flex items-center justify-center"
            >
              <Calculator size={15} />
            </button>
          )}

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              title={isLightTheme(store.theme) ? 'ღამის თემაზე გადართვა' : 'დღის თემაზე გადართვა'}
              aria-label="დღე/ღამის თემის შეცვლა"
              className="ep-btn !p-1.5 w-8 h-8 min-h-[34px] flex items-center justify-center"
            >
              {isLightTheme(store.theme) ? <Moon size={15} /> : <Sun size={15} />}
            </button>
          )}

          {onToggleLanguage && (
            <button
              type="button"
              onClick={onToggleLanguage}
              title={lang === 'en' ? 'ქართულზე გადართვა' : 'Switch to English'}
              aria-label="ენა / Language"
              className="ep-btn !py-1 !px-2.5 text-xs font-bold min-h-[34px] inline-flex items-center gap-1"
            >
              <Globe size={13} />
              <span>{lang === 'en' ? 'EN' : 'ქარ'}</span>
            </button>
          )}

          {onToggleFocusMode && (
            <button
              type="button"
              onClick={onToggleFocusMode}
              className="ep-btn primary !py-1.5 !px-3 text-xs min-h-[34px] inline-flex items-center gap-1.5"
            >
              <X size={14} />
              <span>{t('exit_focus', lang)}</span>
            </button>
          )}
        </div>
      </header>
    );
  }

  const cycleNavTab = (dir: -1 | 1) => {
    if (visibleNavTabs.length === 0) return;
    const curIdx = visibleNavTabs.findIndex((item) => item.id === activeView);
    const baseIdx = curIdx >= 0 ? curIdx : 0;
    const nextIdx = (baseIdx + dir + visibleNavTabs.length) % visibleNavTabs.length;
    onSelectView(visibleNavTabs[nextIdx].id);
  };

  return (
    <header className="relative workspace-header dl-hud-header flex flex-col">
      {/* Top Rim: Stepped Track Tabs + Brand + Utility Controls */}
      <div className="dl-hud-top-rim">
        <div className="flex items-end gap-2 w-full sm:w-auto min-w-0 flex-wrap">
          {/* Differentiated Track Tabs */}
          <div
            className="dl-track-mount max-w-full overflow-x-auto nice-scroll"
            aria-label={lang === 'en' ? 'Select track' : 'მიმართულების არჩევა'}
          >
            {(
              [
                { id: 'abiturient', label: lang === 'en' ? 'Abitur.' : 'აბიტურ.', tint: '#f59e0b' },
                { id: 'bssa', label: t('track_bssa', lang), tint: '#22e574' },
                { id: 'personal', label: t('track_personal', lang), tint: '#38bdf8' },
              ] as { id: TrackMode; label: string; tint: string }[]
            ).map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => onSelectTrack(tr.id)}
                className={`dl-track-tab ${track === tr.id ? 'active' : ''}`}
                style={{ '--track-tint': tr.tint } as React.CSSProperties}
              >
                {tr.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenWelcome}
            title="მისასალმებელი გვერდის ნახვა"
            className="hidden lg:inline-flex items-center gap-1.5 shrink-0 bg-transparent border-0 pb-1.5 px-1 cursor-pointer text-left opacity-90 hover:opacity-100 transition-opacity"
            style={{ color: 'var(--text)' }}
          >
            <GraduationCap size={15} style={{ color: 'var(--subj-accent)' }} />
            <span className="text-[13px] font-bold tracking-tight whitespace-nowrap font-dl-hud">
              {siteConfig.brandTitle && siteConfig.brandTitle !== 'ერთიანი საგამოცდო პლატფორმა'
                ? siteConfig.brandTitle
                : t('brandTitle', lang)}
            </span>
          </button>
        </div>

        {/* Utility Cluster + Primary Exam CTA (wraps cleanly on narrow mobile) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-1.5 pb-1.5 w-full sm:w-auto min-w-0" ref={shortcutsRef}>
          <div
            className="inline-flex items-center gap-0.5 p-0.5 rounded-lg max-w-full overflow-x-auto nice-scroll"
            style={{ background: 'var(--dl-subcard-bg)', border: '1px solid var(--border)' }}
          >
            {onOpenCompactCalc && (
              <button
                type="button"
                onClick={onOpenCompactCalc}
                title="კომპაქტური კალკულატორი (Alt + C)"
                aria-label="კომპაქტური კალკულატორი"
                className="w-8 h-8 rounded-md flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                style={{ color: 'var(--text)' }}
              >
                <Calculator size={15} />
              </button>
            )}

            {onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                title={focusMode ? 'ფოკუსის რეჟიმის გამორთვა' : 'ფოკუსის რეჟიმი (მშვიდი კითხვა)'}
                aria-label="ფოკუსის რეჟიმი"
                aria-pressed={focusMode}
                className="w-8 h-8 rounded-md flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                style={{
                  background: focusMode ? 'var(--subj-soft)' : 'transparent',
                  color: focusMode ? 'var(--subj-text)' : 'var(--text)',
                }}
              >
                <Focus size={15} />
              </button>
            )}

            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                title={isLightTheme(store.theme) ? 'ღამის თემაზე გადართვა' : 'დღის თემაზე გადართვა'}
                aria-label="დღე/ღამის თემის შეცვლა"
                className="w-8 h-8 rounded-md flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                style={{ color: 'var(--text)' }}
              >
                {isLightTheme(store.theme) ? <Moon size={15} /> : <Sun size={15} />}
              </button>
            )}

            {onToggleLanguage && (
              <button
                type="button"
                onClick={onToggleLanguage}
                title={lang === 'en' ? 'ქართულზე გადართვა' : 'Switch to English'}
                aria-label="ენა / Language"
                className="px-2.5 h-8 rounded-md text-xs font-bold cursor-pointer transition-colors hover:bg-[var(--card-hover)] border-0 inline-flex items-center gap-1"
                style={{ background: 'transparent', color: 'var(--text)' }}
              >
                <Globe size={13} />
                <span>{lang === 'en' ? 'EN' : 'ქარ'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShortcutsOpen((v) => !v)}
              title="კლავიშებისა და მალსახმობების ცნობარი"
              aria-label="კლავიშების ცნობარი"
              aria-expanded={shortcutsOpen}
              className="ep-focus-hide w-8 h-8 rounded-md hidden sm:flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
              style={{
                background: shortcutsOpen ? 'var(--subj-soft)' : 'transparent',
                color: shortcutsOpen ? 'var(--subj-text)' : 'var(--text)',
              }}
            >
              <Keyboard size={15} />
            </button>

            <button
              id="btnMute"
              type="button"
              onClick={onToggleMute}
              title={muted ? 'ხმა გათიშულია' : 'ხმა ჩართულია'}
              aria-label={muted ? 'ხმის ჩართვა' : 'ხმის გათიშვა'}
              className="ep-focus-hide w-8 h-8 rounded-md flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
              style={{ color: 'var(--text)' }}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>

            <button
              id="btnResetSubject"
              type="button"
              onClick={onResetSubject}
              title="მიმდინარე საგნის განულება"
              aria-label="საგნის განულება"
              className="ep-focus-hide w-8 h-8 rounded-md flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
              style={{ color: 'var(--text)' }}
            >
              <RotateCcw size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenExamSetup}
            className="ep-btn primary ep-oct-btn !py-1.5 !px-4 text-xs min-h-[34px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 font-dl-hud"
          >
            <Clock size={13} />
            <span>{examActive ? t('exam_in_progress', lang) : t('start_exam', lang)}</span>
          </button>

          <AnimatePresence>
            {shortcutsOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className="absolute right-3 top-[48px] z-[780] w-[310px] max-w-[calc(100vw-24px)] rounded-xl p-3.5 shadow-2xl space-y-2.5"
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--dl-border-strong)',
                }}
              >
                <div
                  className="flex items-center justify-between gap-2 pb-2"
                  style={{ borderBottom: '1px solid var(--border)' }}
                >
                  <span className="text-xs font-extrabold font-dl-hud tracking-wide">
                    {lang === 'en' ? 'Keyboard Shortcuts' : 'კლავიშების მალსახმობები'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShortcutsOpen(false)}
                    className="bg-transparent border-0 p-1 cursor-pointer rounded-md hover:bg-[var(--card-hover)]"
                    style={{ color: 'var(--muted)' }}
                    aria-label={t('close', lang)}
                  >
                    <X size={15} />
                  </button>
                </div>
                <div className="space-y-2">
                  {getKeyboardShortcuts(lang).map((sc) => (
                    <div key={sc.label} className="flex items-center justify-between gap-2 text-xs">
                      <span style={{ color: 'var(--muted)' }}>{sc.label}</span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        {sc.keys.map((k, i) => (
                          <React.Fragment key={k}>
                            {i > 0 && (
                              <span className="text-xs" style={{ color: 'var(--muted)' }}>
                                +
                              </span>
                            )}
                            <kbd className="kbd-key">{k}</kbd>
                          </React.Fragment>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Reference-Matched Primary HUD Navigation Strip: [☰] [Q]  TAB1  TAB2  TAB3  TAB4  [E] */}
      <div className="dl-hud-navstrip">
        <div className="flex items-center gap-2 shrink-0">
          {onToggleSidebar && (
            <button
              id="sbToggle"
              type="button"
              className="sb-toggle"
              title="მენიუ"
              aria-label="მენიუს გახსნა/დახურვა"
              aria-expanded={sidebarOpen}
              onClick={onToggleSidebar}
            >
              {sidebarOpen ? <X size={15} /> : <Menu size={15} />}
            </button>
          )}
          <button
            type="button"
            onClick={() => cycleNavTab(-1)}
            title={lang === 'en' ? 'Previous tab (Q)' : 'წინა სექცია (Q)'}
            aria-label={lang === 'en' ? 'Previous tab (Q)' : 'წინა სექცია (Q)'}
            className="dl-keycap shrink-0 hidden sm:inline-flex"
          >
            Q
          </button>
        </div>

        <nav
          aria-label="ძირითადი სასწავლო ნავიგაცია"
          className="flex-1 min-w-0 flex items-center justify-start sm:justify-center gap-1.5 sm:gap-5 overflow-x-auto nice-scroll"
        >
          {visibleNavTabs.map((tab) => {
            const isActive = activeView === tab.id;
            const label = navLabels[tab.id] || t(('nav_' + tab.id) as any, lang) || tab.defaultLabel;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectView(tab.id)}
                className={`dl-nav-btn ${isActive ? 'active' : ''}`}
              >
                {label}
              </button>
            );
          })}

          {headerCustomBtns.map((btn) =>
            btn.actionType === 'url' && isSafeNavUrl(btn.targetUrl) ? (
              <a
                key={btn.id}
                href={btn.targetUrl}
                target={btn.targetUrl!.startsWith('http') ? '_blank' : undefined}
                rel={btn.targetUrl!.startsWith('http') ? 'noopener noreferrer' : undefined}
                className="dl-nav-btn gap-1.5 no-underline"
              >
                <HudIcon icon={btn.icon} size={14} />
                <span>{btn.label}</span>
                <ExternalLink size={11} />
              </a>
            ) : btn.actionType === 'page' && btn.targetPageId ? (
              <button
                key={btn.id}
                type="button"
                onClick={() => onSelectCustomPage?.(btn.targetPageId!)}
                className={`dl-nav-btn gap-1.5 ${
                  activeView === 'custom_page' && activeCustomPageId === btn.targetPageId ? 'active' : ''
                }`}
              >
                <HudIcon icon={btn.icon} size={14} />
                <span>{btn.label}</span>
              </button>
            ) : (
              <button
                key={btn.id}
                type="button"
                onClick={() => btn.targetView && onSelectView(btn.targetView as MainView)}
                className="dl-nav-btn gap-1.5"
              >
                <HudIcon icon={btn.icon} size={14} />
                <span>{btn.label}</span>
              </button>
            )
          )}

          {headerCustomPages.map((pg) => {
            const isActive = activeView === 'custom_page' && activeCustomPageId === pg.id;
            return (
              <button
                key={pg.id}
                type="button"
                onClick={() => onSelectCustomPage?.(pg.id)}
                className={`dl-nav-btn gap-1.5 ${isActive ? 'active' : ''}`}
              >
                <HudIcon icon={pg.icon || '📄'} size={14} />
                <span>{pg.title}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => cycleNavTab(1)}
          title={lang === 'en' ? 'Next tab (E)' : 'შემდეგი სექცია (E)'}
          aria-label={lang === 'en' ? 'Next tab (E)' : 'შემდეგი სექცია (E)'}
          className="dl-keycap shrink-0 hidden sm:inline-flex"
        >
          E
        </button>
      </div>
    </header>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Calculator,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  ExternalLink,
  HeartPulse,
  Layers,
  Library,
  LogIn,
  LogOut,
  MessageCircle,
  MessageSquare,
  Minus,
  Network,
  Plus,
  Save,
  Settings,
  Shield,
  Sigma,
  Sparkles,
  Swords,
  Target,
  Trophy,
  UserCheck,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { BssaUser, MainView, SiteConfig, StudyGoalConfig, TrackMode, UserProfile } from '../types';
import { getInlineStyle, getInlineText } from '../utils/inlineEditor';
import { DEFAULT_SITE_CONFIG, getInitials } from '../utils/platform';
import type { ParamSection } from './ParametersModal';
import { t, type AppLanguage } from '../utils/i18n';
import { HudIcon } from './HudIcon';

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  onCloseMobile: () => void;
  track: TrackMode;
  activeView: MainView;
  onSelectTrack: (track: TrackMode) => void;
  onSelectView: (view: MainView) => void;
  profile: UserProfile;
  onSaveName: (name: string) => Promise<void> | void;
  onUpdateAvatar: (dataUrl: string) => void;
  onOpenChat: () => void;
  onOpenFriends: () => void;
  friendsCount: number;
  onOpenGemini: () => void;
  onOpenParameters: (section?: ParamSection) => void;
  isAuthenticated: boolean;
  bssaUser: BssaUser | null;
  isAdmin?: boolean;
  onBssaLogout: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  unreadChatCount: number;
  achievementsUnlocked: number;
  achievementsTotal: number;
  todayAnswered: number;
  weekAnswered: number;
  goalConfig: StudyGoalConfig;
  onUpdateGoal: (next: StudyGoalConfig) => void;
  muted: boolean;
  onTriggerScreenshot: (mode: 'app' | 'screen') => void;
  dueFlashcardsCount?: number;
  siteConfig?: SiteConfig;
  activeCustomPageId?: string | null;
  onSelectCustomPage?: (pageId: string) => void;
  lang?: AppLanguage;
  onToggleLanguage?: () => void;
  onOpenTopicTree?: () => void;
  onOpenExamPredictor?: () => void;
  timerMode?: 'study' | 'break';
  studyTimerSec?: number;
  studyTimerRunning?: boolean;
  onSwitchTimerMode?: (mode: 'study' | 'break') => void;
  onToggleStudyTimer?: () => void;
  onResetStudyTimer?: () => void;
}

const STUDY_VIEWS: MainView[] = ['quiz', 'flashcards', 'materials', 'library', 'lecturers', 'schedule'];
const RESULTS_VIEWS: MainView[] = ['stats', 'achievements', 'duel'];
const COMMUNITY_VIEWS: MainView[] = ['universities', 'comments'];
const TOOLS_VIEWS: MainView[] = ['personal_builder', 'builder', 'calculator', 'wellness', 'tools', 'whiteboard', 'math3d', 'admin'];

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onToggle,
  onCloseMobile,
  track,
  activeView,
  onSelectView,
  profile,
  onSaveName,
  onUpdateAvatar,
  onOpenChat,
  onOpenFriends,
  friendsCount,
  onOpenGemini,
  onOpenParameters,
  isAuthenticated,
  bssaUser,
  isAdmin = false,
  onBssaLogout,
  onOpenAuth,
  onLogout,
  unreadChatCount,
  achievementsUnlocked,
  achievementsTotal,
  todayAnswered,
  weekAnswered,
  goalConfig,
  onUpdateGoal,
  onTriggerScreenshot,
  dueFlashcardsCount = 0,
  siteConfig = DEFAULT_SITE_CONFIG,
  activeCustomPageId = null,
  onSelectCustomPage,
  lang = 'ka',
  onOpenTopicTree,
  onOpenExamPredictor,
}) => {
  const [nameInput, setNameInput] = useState(profile.name);
  const [savedNotice, setSavedNotice] = useState(false);
  const [studentSettingsOpen, setStudentSettingsOpen] = useState(false);

  // Collapsible sidebar dropdown sections — all collapsed by default for a clean workspace
  const [studyGroupOpen, setStudyGroupOpen] = useState<boolean>(false);
  const [resultsGroupOpen, setResultsGroupOpen] = useState<boolean>(false);
  const [communityGroupOpen, setCommunityGroupOpen] = useState<boolean>(false);
  const [toolsGroupOpen, setToolsGroupOpen] = useState<boolean>(false);
  const [focusWidgetOpen, setFocusWidgetOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameInput(profile.name);
  }, [profile.name]);

  const activeGoalTarget =
    goalConfig.period === 'weekly' ? goalConfig.weeklyTarget : goalConfig.dailyTarget;
  const activeGoalCurrent =
    goalConfig.period === 'weekly' ? weekAnswered : todayAnswered;

  const adjustGoal = (delta: number) => {
    if (goalConfig.period === 'weekly') {
      const next = Math.max(5, Math.min(2000, goalConfig.weeklyTarget + delta));
      onUpdateGoal({ ...goalConfig, weeklyTarget: next });
    } else {
      const next = Math.max(1, Math.min(500, goalConfig.dailyTarget + delta));
      onUpdateGoal({ ...goalConfig, dailyTarget: next });
    }
  };

  const goalPct =
    activeGoalTarget > 0 ? Math.min(100, Math.round((activeGoalCurrent / activeGoalTarget) * 100)) : 0;

  const handleSave = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    await onSaveName(trimmed);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const closeMobileIfNeeded = () => {
    if (window.innerWidth < 1100) onCloseMobile();
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onUpdateAvatar(canvas.toDataURL('image/jpeg', 0.85));
        } else if (typeof reader.result === 'string') {
          onUpdateAvatar(reader.result);
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <>
      {isOpen && (
        <div
          className="sb-backdrop min-[1100px]:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside id="sbPanel" className="sb-panel nice-scroll" aria-label="გვერდითი მენიუ">
        {/* Compact Header Bar inside Sidebar (with close button on mobile/desktop) */}
        <div className="flex items-center justify-between gap-2 pb-2 mb-0.5" style={{ borderBottom: '1px solid var(--border)' }}>
          <span className="font-dl-hud text-xs font-bold tracking-wide" style={{ color: 'var(--subj-text)' }}>
            {lang === 'en' ? 'NAVIGATION MENU' : 'სწრაფი მენიუ'}
          </span>
          <button
            type="button"
            onClick={onToggle}
            title="მენიუს დახურვა"
            aria-label="მენიუს დახურვა"
            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer border-0 hover:bg-[var(--card-hover)]"
            style={{ background: 'transparent', color: 'var(--muted)' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Profile Card */}
        <div id="sbProf" className="sb-prof-card">
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  className="w-10 h-10 rounded-full object-cover border border-[var(--border)]"
                />
              ) : (
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs"
                  style={{
                    background: 'var(--subj-soft)',
                    color: 'var(--subj-text)',
                    border: '1px solid var(--subj-accent)',
                  }}
                >
                  {getInitials(profile.name)}
                </div>
              )}
              <button
                type="button"
                title="ფოტოს შეცვლა"
                onClick={() => fileRef.current?.click()}
                className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center cursor-pointer"
                style={{
                  background: 'var(--subj-accent)',
                  color: '#fff',
                  border: '1.5px solid var(--card)',
                }}
              >
                <Camera size={10} />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoChange}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <div className="font-bold text-sm truncate" id="sbMail">
                  {profile.name}
                </div>
                <span
                  className="inline-flex items-center gap-1 text-xs font-semibold shrink-0"
                  style={{ color: 'var(--ok)' }}
                  title="ონლაინ რეჟიმი აქტიურია"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--ok)]" />
                </span>
              </div>
              <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                {profile.email || 'სტუდენტის პროფილი'}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStudentSettingsOpen((v) => !v)}
              aria-expanded={studentSettingsOpen}
              title="სტუდენტის პარამეტრები"
              className="ep-btn !p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center"
            >
              <ChevronDown
                size={14}
                className={`transition-transform duration-150 ${
                  studentSettingsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {studentSettingsOpen && (
            <div
              className="mt-2.5 pt-2.5 space-y-1.5"
              style={{ borderTop: '1px solid var(--border)' }}
            >
              <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                სტუდენტის პარამეტრები
              </div>
              <input
                id="sbName"
                type="text"
                className="ep-input w-full !py-1.5 !px-2.5 text-xs min-h-[34px]"
                placeholder="შეიყვანე სახელი…"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave();
                }}
              />
              <button
                id="sbSave"
                type="button"
                className="sb-item-btn justify-center !py-1.5 text-xs min-h-[34px]"
                onClick={handleSave}
              >
                {savedNotice ? (
                  <Check size={14} className="shrink-0" style={{ color: 'var(--ok)' }} />
                ) : (
                  <Save size={14} className="shrink-0" />
                )}
                <span>{savedNotice ? 'შენახულია' : 'სახელის შენახვა'}</span>
              </button>
              <button
                type="button"
                className="sb-item-btn !py-1.5 text-xs min-h-[34px]"
                onClick={() => fileRef.current?.click()}
              >
                <Camera size={14} className="shrink-0" />
                <span>ფოტოს შეცვლა</span>
              </button>
              <button
                type="button"
                className="sb-item-btn !py-1.5 text-xs min-h-[34px]"
                onClick={() => {
                  onOpenParameters('account');
                  closeMobileIfNeeded();
                }}
              >
                <UserCog size={14} className="shrink-0" />
                <span>ანგარიშის მართვა</span>
              </button>
            </div>
          )}
        </div>

        {/* Dropdown 1: Study & Materials (Secondary & Extended Modules) */}
        <div className="sb-dropdown-box">
          <button
            type="button"
            onClick={() => setStudyGroupOpen((v) => !v)}
            aria-expanded={studyGroupOpen}
            className="sb-dropdown-trigger"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <BookOpen size={14} style={{ color: 'var(--subj-accent)' }} />
              <span className="truncate">{t('study_and_materials', lang)}</span>
            </span>
            <ChevronDown
              size={14}
              className={`shrink-0 transition-transform duration-150 ${
                studyGroupOpen ? 'rotate-180' : ''
              }`}
              style={{ color: 'var(--muted)' }}
            />
          </button>

          {studyGroupOpen && (
            <div className="sb-dropdown-list">
              <button
                id="sbFormulas"
                type="button"
                className={`sb-item-btn ${activeView === 'formulas' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('formulas');
                  closeMobileIfNeeded();
                }}
              >
                <Sigma size={15} className="shrink-0" style={{ color: 'var(--subj-accent)' }} />
                <span className="truncate">{siteConfig.navLabels?.formulas || t('nav_formulas', lang)}</span>
              </button>

              <button
                id="sbFlashcards"
                type="button"
                className={`sb-item-btn justify-between ${activeView === 'flashcards' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('flashcards');
                  closeMobileIfNeeded();
                }}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Layers size={15} className="shrink-0" />
                  <span className="truncate">{t('nav_flashcards', lang)}</span>
                </span>
                {dueFlashcardsCount > 0 && (
                  <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--subj-text)' }}>
                    {dueFlashcardsCount}
                  </span>
                )}
              </button>

              {!(siteConfig.hiddenViews || []).includes('library') && (
                <button
                  id="sbLibrary"
                  type="button"
                  className={`sb-item-btn ${activeView === 'library' ? 'active' : ''}`}
                  onClick={() => {
                    onSelectView('library');
                    closeMobileIfNeeded();
                  }}
                >
                  <Library size={15} className="shrink-0" />
                  <span className="truncate">{siteConfig.navLabels?.library || t('nav_library', lang)}</span>
                </button>
              )}

              {onOpenTopicTree && (
                <button
                  type="button"
                  className="sb-item-btn"
                  onClick={() => {
                    onOpenTopicTree();
                    closeMobileIfNeeded();
                  }}
                >
                  <Network size={15} className="shrink-0" style={{ color: 'var(--subj-accent)' }} />
                  <span className="truncate">{t('open_study_tree', lang)}</span>
                </button>
              )}

              {onOpenExamPredictor && (
                <button
                  type="button"
                  className="sb-item-btn"
                  onClick={() => {
                    onOpenExamPredictor();
                    closeMobileIfNeeded();
                  }}
                >
                  <Compass size={15} className="shrink-0" style={{ color: 'var(--subj-accent)' }} />
                  <span className="truncate">{t('open_exam_predictor', lang)}</span>
                </button>
              )}

              {track === 'bssa' && bssaUser && (
                <>
                  <button
                    type="button"
                    className={`sb-item-btn ${activeView === 'lecturers' ? 'active' : ''}`}
                    onClick={() => {
                      onSelectView('lecturers');
                      closeMobileIfNeeded();
                    }}
                  >
                    <UserCheck size={15} className="shrink-0" />
                    <span className="truncate">{t('nav_lecturers', lang)}</span>
                  </button>

                  <button
                    type="button"
                    className={`sb-item-btn ${activeView === 'schedule' ? 'active' : ''}`}
                    onClick={() => {
                      onSelectView('schedule');
                      closeMobileIfNeeded();
                    }}
                  >
                    <CalendarDays size={15} className="shrink-0" />
                    <span className="truncate">{t('nav_schedule', lang)}</span>
                  </button>
                </>
              )}

              {(siteConfig.customButtons || [])
                .filter((b) => b.visible !== false && b.placement === 'sidebar')
                .map((btn) =>
                  btn.actionType === 'url' && btn.targetUrl ? (
                    <a
                      key={btn.id}
                      href={btn.targetUrl}
                      target={btn.targetUrl.startsWith('http') ? '_blank' : undefined}
                      rel={btn.targetUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                      className="sb-item-btn justify-between no-underline"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <HudIcon icon={btn.icon} size={14} />
                        <span className="truncate">{btn.label}</span>
                      </span>
                      <ExternalLink size={12} className="shrink-0 opacity-70" />
                    </a>
                  ) : btn.actionType === 'page' && btn.targetPageId ? (
                    <button
                      key={btn.id}
                      type="button"
                      className={`sb-item-btn ${
                        activeView === 'custom_page' && activeCustomPageId === btn.targetPageId
                          ? 'active'
                          : ''
                      }`}
                      onClick={() => {
                        onSelectCustomPage?.(btn.targetPageId!);
                        closeMobileIfNeeded();
                      }}
                    >
                      <HudIcon icon={btn.icon} size={14} />
                      <span className="truncate">{btn.label}</span>
                    </button>
                  ) : (
                    <button
                      key={btn.id}
                      type="button"
                      className={`sb-item-btn ${
                        btn.targetView && activeView === btn.targetView ? 'active' : ''
                      }`}
                      onClick={() => {
                        if (btn.targetView) onSelectView(btn.targetView as MainView);
                        closeMobileIfNeeded();
                      }}
                    >
                      <HudIcon icon={btn.icon} size={14} />
                      <span className="truncate">{btn.label}</span>
                    </button>
                  )
                )}

              {(siteConfig.customPages || [])
                .filter((p) => p.visible !== false && p.placement === 'sidebar')
                .map((pg) => (
                  <button
                    key={pg.id}
                    type="button"
                    className={`sb-item-btn ${
                      activeView === 'custom_page' && activeCustomPageId === pg.id ? 'active' : ''
                    }`}
                    onClick={() => {
                      onSelectCustomPage?.(pg.id);
                      closeMobileIfNeeded();
                    }}
                  >
                    <HudIcon icon={pg.icon || '📄'} size={14} />
                    <span className="truncate">{pg.title}</span>
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* Dropdown 2: Results & Duel */}
        <div className="sb-dropdown-box">
          <button
            type="button"
            onClick={() => setResultsGroupOpen((v) => !v)}
            aria-expanded={resultsGroupOpen}
            className="sb-dropdown-trigger"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Trophy size={14} style={{ color: 'var(--subj-accent)' }} />
              <span className="truncate">{t('results_and_duel', lang)}</span>
            </span>
            <ChevronDown
              size={14}
              className={`shrink-0 transition-transform duration-150 ${
                resultsGroupOpen ? 'rotate-180' : ''
              }`}
              style={{ color: 'var(--muted)' }}
            />
          </button>

          {resultsGroupOpen && (
            <div className="sb-dropdown-list">
              <button
                id="sbStats"
                type="button"
                className={`sb-item-btn ${activeView === 'stats' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('stats');
                  closeMobileIfNeeded();
                }}
              >
                <BarChart3 size={15} className="shrink-0" />
                <span className="truncate">{t('nav_stats', lang)}</span>
              </button>

              <button
                type="button"
                className={`sb-item-btn justify-between ${
                  activeView === 'achievements' ? 'active' : ''
                }`}
                onClick={() => {
                  onSelectView('achievements');
                  closeMobileIfNeeded();
                }}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Award size={15} className="shrink-0" />
                  <span className="truncate">{t('nav_achievements', lang)}</span>
                </span>
                <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                  {achievementsUnlocked}/{achievementsTotal}
                </span>
              </button>

              <button
                id="sbQuizDuel"
                type="button"
                className={`sb-item-btn ${activeView === 'duel' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('duel');
                  closeMobileIfNeeded();
                }}
              >
                <Swords size={15} className="shrink-0" />
                <span className="truncate">{t('nav_duel', lang)}</span>
              </button>
            </div>
          )}
        </div>

        {/* Dropdown 3: Community & AI */}
        <div className="sb-dropdown-box">
          <button
            type="button"
            onClick={() => setCommunityGroupOpen((v) => !v)}
            aria-expanded={communityGroupOpen}
            className="sb-dropdown-trigger"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Users size={14} style={{ color: 'var(--subj-accent)' }} />
              <span className="truncate">{t('community_and_ai', lang)}</span>
              {unreadChatCount > 0 && (
                <span
                  className="text-xs font-bold px-1.5 rounded-full tabular-nums"
                  style={{ background: 'var(--subj-accent)', color: 'var(--subj-on-accent)' }}
                >
                  {unreadChatCount}
                </span>
              )}
            </span>
            <ChevronDown
              size={14}
              className={`shrink-0 transition-transform duration-150 ${
                communityGroupOpen ? 'rotate-180' : ''
              }`}
              style={{ color: 'var(--muted)' }}
            />
          </button>

          {communityGroupOpen && (
            <div className="sb-dropdown-list">
              <button
                id="sbGemini"
                type="button"
                className="sb-item-btn"
                onClick={() => {
                  onOpenGemini();
                  closeMobileIfNeeded();
                }}
              >
                <Sparkles size={15} className="shrink-0" style={{ color: 'var(--subj-accent)' }} />
                <span className="truncate">Gemini AI ასისტენტი</span>
              </button>

              <button
                id="sbUniversities"
                type="button"
                className={`sb-item-btn ${activeView === 'universities' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('universities');
                  closeMobileIfNeeded();
                }}
              >
                <Building2 size={15} className="shrink-0" />
                <span className="truncate">{t('nav_universities', lang)}</span>
              </button>

              <button
                id="sbComments"
                type="button"
                className={`sb-item-btn ${activeView === 'comments' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('comments');
                  closeMobileIfNeeded();
                }}
              >
                <MessageSquare size={15} className="shrink-0" />
                <span className="truncate">{t('nav_comments', lang)}</span>
              </button>

              <button
                id="sbFriends"
                type="button"
                className="sb-item-btn justify-between"
                onClick={() => {
                  onOpenFriends();
                  closeMobileIfNeeded();
                }}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Users size={15} className="shrink-0" />
                  <span className="truncate">{lang === 'en' ? 'Friends' : 'მეგობრები'}</span>
                </span>
                {friendsCount > 0 && (
                  <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                    {friendsCount}
                  </span>
                )}
              </button>

              <button
                id="sbChat"
                type="button"
                className="sb-item-btn justify-between"
                onClick={() => {
                  onOpenChat();
                  closeMobileIfNeeded();
                }}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <MessageCircle size={15} className="shrink-0" />
                  <span className="truncate">{t('chat_title', lang)}</span>
                </span>
                {unreadChatCount > 0 && (
                  <span
                    className="text-xs font-bold px-1.5 rounded-full tabular-nums"
                    style={{ background: 'var(--subj-accent)', color: 'var(--subj-on-accent)' }}
                  >
                    {unreadChatCount}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Dropdown 4: Tools & Creation */}
        <div className="sb-dropdown-box">
          <button
            type="button"
            onClick={() => setToolsGroupOpen((v) => !v)}
            aria-expanded={toolsGroupOpen}
            className="sb-dropdown-trigger"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Wrench size={14} style={{ color: 'var(--subj-accent)' }} />
              <span className="truncate">{t('tools_and_upload', lang)}</span>
            </span>
            <ChevronDown
              size={14}
              className={`shrink-0 transition-transform duration-150 ${
                toolsGroupOpen ? 'rotate-180' : ''
              }`}
              style={{ color: 'var(--muted)' }}
            />
          </button>

          {toolsGroupOpen && (
            <div className="sb-dropdown-list">
              <button
                id="sbCalculator"
                type="button"
                data-inline-id="nav_calculator"
                data-inline-label="მენიუ: კალკულატორი"
                style={getInlineStyle(siteConfig, 'nav_calculator')}
                className={`sb-item-btn ${activeView === 'calculator' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('calculator');
                  closeMobileIfNeeded();
                }}
              >
                <Calculator size={15} className="shrink-0" />
                <span className="truncate">
                  {getInlineText(siteConfig, 'nav_calculator', t('nav_calculator', lang))}
                </span>
              </button>

              <button
                id="sbWellness"
                type="button"
                data-inline-id="nav_wellness"
                data-inline-label="მენიუ: ყოფაცხოვრება და To-Do"
                style={getInlineStyle(siteConfig, 'nav_wellness')}
                className={`sb-item-btn ${activeView === 'wellness' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('wellness');
                  closeMobileIfNeeded();
                }}
              >
                <HeartPulse size={15} className="shrink-0" />
                <span className="truncate">
                  {getInlineText(siteConfig, 'nav_wellness', t('nav_wellness', lang))}
                </span>
              </button>

              <button
                id="sbFileTools"
                type="button"
                className={`sb-item-btn ${activeView === 'tools' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('tools');
                  closeMobileIfNeeded();
                }}
              >
                <ArrowRightLeft size={15} className="shrink-0" />
                <span className="truncate">{t('file_tools_nav', lang)}</span>
              </button>

              <button
                type="button"
                className={`sb-item-btn ${activeView === 'whiteboard' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('whiteboard');
                  closeMobileIfNeeded();
                }}
              >
                <Sparkles size={15} className="shrink-0 text-amber-400" />
                <span className="truncate">{t('whiteboard_nav', lang)}</span>
              </button>

              <button
                type="button"
                className={`sb-item-btn ${activeView === 'math3d' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('math3d');
                  closeMobileIfNeeded();
                }}
              >
                <Calculator size={15} className="shrink-0 text-blue-400" />
                <span className="truncate">{t('math3d_nav', lang)}</span>
              </button>

              <button
                id="sbScreenshot"
                type="button"
                className="sb-item-btn justify-between"
                onClick={() => {
                  closeMobileIfNeeded();
                  onTriggerScreenshot('app');
                }}
                title="სქრინშოთის გადაღება (Alt + S)"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Camera size={15} className="shrink-0" />
                  <span className="truncate">{t('screenshot_nav', lang)}</span>
                </span>
                <kbd
                  className="text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0"
                  style={{
                    background: 'var(--card-2)',
                    color: 'var(--muted)',
                    border: '1px solid var(--border)',
                  }}
                >
                  Alt+S
                </kbd>
              </button>

              {isAdmin && (
                <button
                  id="sbAdminConsole"
                  type="button"
                  className={`sb-item-btn ${activeView === 'admin' ? 'active' : ''}`}
                  onClick={() => {
                    onSelectView('admin');
                    closeMobileIfNeeded();
                  }}
                >
                  <Shield size={15} className="shrink-0" style={{ color: 'var(--subj-accent)' }} />
                  <span className="truncate">{t('nav_admin', lang)}</span>
                </button>
              )}

              <button
                id="sbBuilder"
                type="button"
                className={`sb-item-btn ${activeView === 'builder' ? 'active' : ''}`}
                onClick={() => {
                  onSelectView('builder');
                  closeMobileIfNeeded();
                }}
              >
                <Layers size={15} className="shrink-0" style={{ color: 'var(--subj-accent)' }} />
                <span className="truncate">{lang === 'en' ? 'Database Management' : 'ბაზის მართვა'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Study Goal Card (Pomodoro lives in HUD clock rail) */}
        <div className="sb-prof-card space-y-2">
          <button
            type="button"
            onClick={() => setFocusWidgetOpen((v) => !v)}
            aria-expanded={focusWidgetOpen}
            className="w-full flex items-center justify-between gap-2 bg-transparent border-0 p-0 cursor-pointer text-left"
            style={{ color: 'var(--text)' }}
          >
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <Target size={14} style={{ color: goalPct >= 100 ? 'var(--ok)' : 'var(--subj-accent)' }} />
              <span>{goalConfig.period === 'daily' ? 'დღის მიზანი' : 'კვირის მიზანი'}</span>
            </span>
            <span
              className="flex items-center gap-1.5 text-xs font-bold tabular-nums shrink-0"
              style={{ color: goalPct >= 100 ? 'var(--ok)' : 'var(--subj-text)' }}
            >
              <span>
                {activeGoalCurrent}/{activeGoalTarget}
              </span>
              <ChevronDown
                size={13}
                className={`transition-transform duration-150 ${
                  focusWidgetOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>

          {focusWidgetOpen && (
            <div className="space-y-2.5 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGoal({
                      ...goalConfig,
                      period: goalConfig.period === 'daily' ? 'weekly' : 'daily',
                    })
                  }
                  title="დღიურ / კვირის მიზანზე გადართვა"
                  className="text-xs font-bold cursor-pointer hover:underline bg-transparent border-0 p-0"
                  style={{ color: 'var(--subj-text)' }}
                >
                  {goalConfig.period === 'daily' ? 'კვირისაზე გადართვა' : 'დღიურზე გადართვა'}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => adjustGoal(goalConfig.period === 'weekly' ? -10 : -5)}
                    aria-label="მიზნის შემცირება"
                    className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                  >
                    <Minus size={12} />
                  </button>
                  <span className="text-xs font-extrabold tabular-nums px-1">
                    {activeGoalCurrent}/{activeGoalTarget}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustGoal(goalConfig.period === 'weekly' ? 10 : 5)}
                    aria-label="მიზნის გაზრდა"
                    className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                  >
                    <Plus size={12} />
                  </button>
                </div>
              </div>

              <div
                className="w-full h-1.5 rounded-full overflow-hidden"
                style={{ background: 'var(--card-2)' }}
              >
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${goalPct}%`,
                    background: goalPct >= 100 ? 'var(--ok)' : 'var(--subj-accent)',
                  }}
                />
              </div>
              <div
                className="text-xs font-semibold flex items-center gap-1"
                style={{ color: goalPct >= 100 ? 'var(--ok)' : 'var(--muted)' }}
              >
                {goalPct >= 100 ? (
                  <>
                    <CheckCircle2 size={12} />
                    <span>მიზანი შესრულებულია</span>
                  </>
                ) : (
                  <span>შესრულებულია {goalPct}%</span>
                )}
              </div>
            </div>
          )}
        </div>

        <div style={{ flex: '1 0 12px' }} />

        <div className="space-y-1 pt-2 shrink-0" style={{ borderTop: '1px solid var(--border)' }}>

          <button
            type="button"
            className={`sb-item-btn ${activeView === 'info' ? 'active' : ''}`}
            onClick={() => {
              onSelectView('info');
              closeMobileIfNeeded();
            }}
          >
            <BookOpen size={16} className="shrink-0" />
            <span>{t('rules_and_guide', lang)}</span>
          </button>

          <button
            type="button"
            className="sb-item-btn"
            onClick={() => {
              onOpenParameters('main');
              closeMobileIfNeeded();
            }}
          >
            <Settings size={16} className="shrink-0" />
            <span>{t('settings_nav', lang)}</span>
          </button>

          {bssaUser && (
            <button
              type="button"
              className="sb-item-btn"
              onClick={() => {
                onBssaLogout();
                closeMobileIfNeeded();
              }}
            >
              <LogOut size={16} className="shrink-0" />
              <span className="truncate">
                {lang === 'en' ? 'Log out BSSA' : 'ბსსა პორტალიდან გასვლა'}
              </span>
            </button>
          )}

          {isAuthenticated ? (
            <button
              type="button"
              className="sb-item-btn"
              onClick={() => {
                onLogout();
                closeMobileIfNeeded();
              }}
            >
              <LogOut size={16} className="shrink-0" />
              <span>{t('logout_nav', lang)}</span>
            </button>
          ) : (
            <button
              type="button"
              className="sb-item-btn"
              onClick={() => {
                onOpenAuth();
                closeMobileIfNeeded();
              }}
            >
              <LogIn size={16} className="shrink-0" />
              <span>{t('login_nav', lang)}</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

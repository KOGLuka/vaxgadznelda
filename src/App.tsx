import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Award,
  Bookmark,
  BookOpen,
  Calculator,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  Film,
  Flag,
  Focus,
  Headphones,
  Layers,
  Layout,
  LayoutGrid,
  Lightbulb,
  Mail,
  Megaphone,
  MessageSquare,
  Monitor,
  MousePointerClick,
  Pencil,
  PenLine,
  PlayCircle,
  Plus,
  RotateCcw,
  Share2,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  StickyNote,
  Tag,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { AuthSuccessProfileMeta } from './components/AuthModal';
import type { BuilderSubTab, CreateQMode, CreatedShareInfo } from './components/BuilderView';
import type { CelebrationKind, CelebrationTrigger } from './components/CelebrationEffects';
import type { DmPartnerTarget } from './components/ChatDrawer';
import { CommentsSection } from './components/CommentsSection';
import { CompactWorkspaceBar } from './components/CompactWorkspaceBar';
import { DashboardView } from './components/DashboardView';
import { DyingLightClockPanel } from './components/DyingLightClockPanel';
import dlAmbientBackdrop from './assets/images/dl_ambient_backdrop_1796319955760.jpg';
import type { ToolsSubTab } from './components/FileToolsView';
import { HudIcon } from './components/HudIcon';
import { MathText } from './components/MathText';
import type { ExternalYoutubePlay, MusicTrack } from './components/MediaPanel';
import { MobileBottomNav } from './components/MobileBottomNav';
import type { ParamSection } from './components/ParametersModal';
import type { InfoTabId } from './components/PlatformInfoView';
import { Sidebar } from './components/Sidebar';
import { SmartReviewPanel } from './components/SmartReviewPanel';
import type { ExamPlanState } from './components/ExamPredictorModal';

const AbiturientSubjectHub = React.lazy(() =>
  import('./components/AbiturientSubjectHub').then((m) => ({ default: m.AbiturientSubjectHub }))
);
const AiQuizGeneratorModal = React.lazy(() =>
  import('./components/AiQuizGeneratorModal').then((m) => ({ default: m.AiQuizGeneratorModal }))
);
const AuthModal = React.lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const BssaAuthGate = React.lazy(() =>
  import('./components/BssaAuthGate').then((m) => ({ default: m.BssaAuthGate }))
);
const BuilderView = React.lazy(() =>
  import('./components/BuilderView').then((m) => ({ default: m.BuilderView }))
);
const CelebrationEffects = React.lazy(() =>
  import('./components/CelebrationEffects').then((m) => ({ default: m.CelebrationEffects }))
);
const ChatDrawer = React.lazy(() =>
  import('./components/ChatDrawer').then((m) => ({ default: m.ChatDrawer }))
);
const CompactCalculatorModal = React.lazy(() =>
  import('./components/CompactCalculatorModal').then((m) => ({ default: m.CompactCalculatorModal }))
);
const ExamPredictorModal = React.lazy(() =>
  import('./components/ExamPredictorModal').then((m) => ({ default: m.ExamPredictorModal }))
);
const ExamSimulator = React.lazy(() =>
  import('./components/ExamSimulator').then((m) => ({ default: m.ExamSimulator }))
);
const FlashcardsView = React.lazy(() =>
  import('./components/FlashcardsView').then((m) => ({ default: m.FlashcardsView }))
);
const FormulaStagesView = React.lazy(() =>
  import('./components/FormulaStagesView').then((m) => ({ default: m.FormulaStagesView }))
);
const FriendsDrawer = React.lazy(() =>
  import('./components/FriendsDrawer').then((m) => ({ default: m.FriendsDrawer }))
);
const GeminiAiDrawer = React.lazy(() =>
  import('./components/GeminiAiDrawer').then((m) => ({ default: m.GeminiAiDrawer }))
);
const InlineVisualEditor = React.lazy(() =>
  import('./components/InlineVisualEditor').then((m) => ({ default: m.InlineVisualEditor }))
);
const MaterialsView = React.lazy(() =>
  import('./components/MaterialsView').then((m) => ({ default: m.MaterialsView }))
);
const MediaPanel = React.lazy(() =>
  import('./components/MediaPanel').then((m) => ({ default: m.MediaPanel }))
);
const MissionPassedOverlay = React.lazy(() =>
  import('./components/MissionPassedOverlay').then((m) => ({ default: m.MissionPassedOverlay }))
);
const ParametersModal = React.lazy(() =>
  import('./components/ParametersModal').then((m) => ({ default: m.ParametersModal }))
);
const RelevantMaterialsModal = React.lazy(() =>
  import('./components/RelevantMaterialsModal').then((m) => ({ default: m.RelevantMaterialsModal }))
);
const SiteBuilderPanel = React.lazy(() =>
  import('./components/SiteBuilderPanel').then((m) => ({ default: m.SiteBuilderPanel }))
);
const TopicSkillTreeModal = React.lazy(() =>
  import('./components/TopicSkillTreeModal').then((m) => ({ default: m.TopicSkillTreeModal }))
);
const WelcomeLanding = React.lazy(() =>
  import('./components/WelcomeLanding').then((m) => ({ default: m.WelcomeLanding }))
);

const AchievementsView = React.lazy(() =>
  import('./components/AchievementsView').then((m) => ({ default: m.AchievementsView }))
);
const CalculatorsView = React.lazy(() =>
  import('./components/CalculatorsView').then((m) => ({ default: m.CalculatorsView }))
);
const CommentsView = React.lazy(() =>
  import('./components/CommentsView').then((m) => ({ default: m.CommentsView }))
);
const CustomPageView = React.lazy(() =>
  import('./components/CustomPageView').then((m) => ({ default: m.CustomPageView }))
);
const DeveloperConsoleView = React.lazy(() =>
  import('./components/DeveloperConsoleView').then((m) => ({ default: m.DeveloperConsoleView }))
);
const FileToolsView = React.lazy(() =>
  import('./components/FileToolsView').then((m) => ({ default: m.FileToolsView }))
);
const LecturersView = React.lazy(() =>
  import('./components/LecturersView').then((m) => ({ default: m.LecturersView }))
);
const LibraryView = React.lazy(() =>
  import('./components/LibraryView').then((m) => ({ default: m.LibraryView }))
);
const PlatformInfoView = React.lazy(() =>
  import('./components/PlatformInfoView').then((m) => ({ default: m.PlatformInfoView }))
);
const QuizDuelView = React.lazy(() =>
  import('./components/QuizDuelView').then((m) => ({ default: m.QuizDuelView }))
);
const ScheduleCalendarView = React.lazy(() =>
  import('./components/ScheduleCalendarView').then((m) => ({ default: m.ScheduleCalendarView }))
);
const StatsView = React.lazy(() =>
  import('./components/StatsView').then((m) => ({ default: m.StatsView }))
);
const UniversitiesView = React.lazy(() =>
  import('./components/UniversitiesView').then((m) => ({ default: m.UniversitiesView }))
);
const WellnessTodoView = React.lazy(() =>
  import('./components/WellnessTodoView').then((m) => ({ default: m.WellnessTodoView }))
);
const UniversityWhiteboardView = React.lazy(() =>
  import('./components/UniversityWhiteboardView').then((m) => ({ default: m.UniversityWhiteboardView }))
);
const MathPlotter3DView = React.lazy(() =>
  import('./components/MathPlotter3DView').then((m) => ({ default: m.MathPlotter3DView }))
);
import {
  ABITURIENT_BUILTIN_DATA,
  ABITURIENT_DEFAULT_MATERIALS,
  BUILTIN_DATA,
  DEFAULT_MATERIALS,
  PRESET_SUBJECT_TAGS,
  PROFILE_STORAGE_KEY,
  STORAGE_KEY,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from './data/constants';
import { getEffectiveUniversities } from './data/universities';
import type {
  AutoThemeConfig,
  BssaUser,
  CalendarEvent,
  DeckQuestion,
  DirectoryStudent,
  FriendItem,
  InlineAiExplanation,
  LecturerItem,
  LibraryItem,
  LifestyleLogEntry,
  MainView,
  MaterialChartSpec,
  MaterialImageEntry,
  MaterialItem,
  MindMapEdge,
  MindMapGraph,
  MindMapNode,
  MistakeRecord,
  PdfEntry,
  PlatformStore,
  PublicShareIndexEntry,
  QuestionItem,
  QuestionTelemetryEntry,
  SavedDeckProgress,
  ScheduleSlot,
  SiteConfig,
  StudyGoalConfig,
  SubjectDeckState,
  SubjectExamVariantGroup,
  SubjectMeta,
  SubjectStats,
  SubjectType,
  ThemeId,
  TodoItem,
  TrackMode,
  UniversityCatalogPatch,
  UserControlRecord,
  UserProfile,
} from './types';
import {
  ACHIEVEMENT_DEFINITIONS,
  evaluateAchievements,
} from './utils/achievements';
import { apiFetch, apiUrl, setAuthToken } from './utils/api';
import { geminiExplain } from './utils/geminiClient';
import {
  PERSONAL_DRIVE_FOLDER,
  LIBRARY_DRIVE_FOLDER,
  deleteDriveFile,
  getDriveAccessToken,
  getDriveAuthState,
  onDriveAuthChanged,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  uploadFileToDrive,
  uploadTextNoteToDrive,
  type DriveAuthState,
} from './utils/googleDrive';
import {
  addMemeLinkEntry,
  deleteFreeCloudMeme,
  loadFreeCloudMemes,
  loadLocalMemesFromIdb,
  saveLocalMemesToIdb,
  uploadMemeToSupabaseStorage,
  type MemeCategory,
  type MemeEntry,
} from './utils/memeStorage';
import {
  DEFAULT_SITE_CONFIG,
  buildDeckFromQuestions,
  computeSoftAndTextFromColor,
  computeWeakTopicInsights,
  createDefaultStore,
  filterDeck,
  getAllSubjectsMeta,
  getGoalProgress,
  getOrCreateClientUid,
  getQuestionsForSubject,
  getSemestersForTrack,
  getTrackLabel,
  hydrateDeckFromSaved,
  isFlashcardDue,
  isLightTheme,
  loadLastWorkspaceSession,
  loadSavedDecksMap,
  loadStore,
  makeStudentCode,
  questionCompositeKey,
  resolveAutoTheme,
  saveLastWorkspaceSession,
  saveSavedDecksMap,
  serializeDeckProgress,
  shuffleArr,
  todayKey,
} from './utils/platform';
import {
  captureAppViewport,
  captureDisplayScreen,
  type CapturedScreenshot,
} from './utils/screenshot';
import {
  createSbLibraryItem,
  deleteSbLibraryItem,
  deleteSbStudentProfile,
  fetchSbFriendsState,
  fetchSbLibraryItems,
  fetchSbMyControlStatus,
  sanitizeUid,
  sendSbDm,
  sendSbFriendRequest,
  sendSbPublicMessage,
  updateSbLibraryItem,
  updateSbLibraryVisibility,
  upsertSbStudentProfile,
} from './utils/supabaseService';
import {
  deleteCurriculumPdfFromCloud,
  extractPublishedCurriculum,
  fetchPublishedCurriculumFromCloud,
  mergePublishedCurriculumIntoStore,
  publishCurriculumToCloud,
  uploadCurriculumPdfToCloud,
} from './utils/curriculumSync';
import {
  buildPersonalShareBundle,
  encodeShareChatMarker,
  fetchPersonalShareFromCloud,
  fetchPublicShareCatalog,
  incrementPublicShareImportCount,
  isValidShareCode,
  mergeShareBundleIntoPersonalStore,
  mergeShareBundleIntoTrackStore,
  parseAndValidateImportJson,
  publishPersonalShareToCloud,
  removeFromPublicShareCatalog,
  type JsonImportKind,
} from './utils/personalShare';
import { compareEditedText } from './utils/textDiff';
import { getInlineStyle, getInlineText } from './utils/inlineEditor';
import {
  SmartReviewGenerator,
  type StructuredReviewPlan,
} from './utils/SmartReviewGenerator';
import { findRelevantMaterials } from './utils/materialMatcher';
import { playTimerChime } from './utils/timerAudio';
import { t } from './utils/i18n';

const LETTERS = ['A', 'B', 'C', 'D'];
const LS_UID = 'study_cloud_uid';

function loadProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        name: p.name || 'სტუდენტი',
        email: p.email || '',
        avatarUrl: p.avatarUrl || '',
        universityId: p.universityId || '',
        universityName: p.universityName || '',
        facultyId: p.facultyId || '',
        facultyName: p.facultyName || '',
      };
    }
  } catch {
    // ignore
  }
  return { name: 'სტუდენტი', email: '', avatarUrl: '' };
}

export default function App() {
  const [store, setStore] = useState<PlatformStore>(() => loadStore());
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [initialWorkspace] = useState(() => loadLastWorkspaceSession());
  const [track, setTrack] = useState<TrackMode>(() => initialWorkspace?.track || 'abiturient');
  const [currentSemester, setCurrentSemester] = useState<string>(
    () => initialWorkspace?.semester || '__ALL__'
  );
  const [currentSubj, setCurrentSubj] = useState<string>(
    () => initialWorkspace?.subjKey || 'math_abi'
  );
  const [activeView, setActiveView] = useState<MainView>(() => {
    try {
      const saved = localStorage.getItem('ep_active_view');
      if (saved && typeof saved === 'string') return saved as MainView;
    } catch {
      // ignore
    }
    return 'dashboard';
  });
  useEffect(() => {
    try {
      localStorage.setItem('ep_active_view', activeView);
    } catch {
      // ignore
    }
  }, [activeView]);
  useEffect(() => {
    saveLastWorkspaceSession({
      track,
      subjKey: currentSubj,
      semester: currentSemester,
    });
  }, [track, currentSubj, currentSemester]);
  const [newSemesterInput, setNewSemesterInput] = useState('');
  const [autoNext, setAutoNext] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ep_auto_next') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('ep_auto_next', autoNext ? '1' : '0');
    } catch {
      // ignore
    }
  }, [autoNext]);
  const [jumpInput, setJumpInput] = useState('');
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ep_sound_muted') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('ep_sound_muted', muted ? '1' : '0');
    } catch {
      // ignore
    }
  }, [muted]);

  // Sidebars, modals, drawers
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('sb_open');
      if (saved === '1') return true;
      if (saved === '0') return false;
      return typeof window !== 'undefined' && window.innerWidth >= 1100;
    } catch {
      return false;
    }
  });
  const [paramsOpen, setParamsOpen] = useState(false);
  const [paramSection, setParamSection] = useState<ParamSection>('main');
  const [addSemesterOpen, setAddSemesterOpen] = useState(false);
  const [geminiOpen, setGeminiOpen] = useState(false);
  const [geminiPendingPrompt, setGeminiPendingPrompt] = useState<{
    text: string;
    nonce: number;
  } | null>(null);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatDraftMention, setChatDraftMention] = useState<{ text: string; nonce: number } | null>(
    null
  );
  const [externalYoutubePlay, setExternalYoutubePlay] = useState<ExternalYoutubePlay | null>(null);
  const [unreadChat, setUnreadChat] = useState(0);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'signup'>('login');
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash || '';
    if (
      params.get('share') ||
      params.get('friend') ||
      params.get('info') ||
      params.get('code') ||
      hash.includes('access_token=')
    ) {
      return false;
    }
    try {
      return sessionStorage.getItem('ep_entered_v1') !== '1';
    } catch {
      return true;
    }
  });
  const [editingFooterVersion, setEditingFooterVersion] = useState(false);
  const [footerVersionDraft, setFooterVersionDraft] = useState(() => store.siteVersion || '2.0');
  const [savingVersion, setSavingVersion] = useState(false);
  const [abiturientHubStep, setAbiturientHubStep] = useState(false);
  const [remoteSiteConfig, setRemoteSiteConfig] = useState<SiteConfig | null>(null);
  const [noCodeDrawerOpen, setNoCodeDrawerOpen] = useState(false);
  const [inlineEditMode, setInlineEditMode] = useState(false);
  const [compactCalcOpen, setCompactCalcOpen] = useState(false);
  const [activeCustomPageId, setActiveCustomPageId] = useState<string | null>(null);
  const [subjectFilterMode, setSubjectFilterMode] = useState<string>('all');
  const [editingTagsSubjKey, setEditingTagsSubjKey] = useState<string | null>(null);
  const [customTagDraft, setCustomTagDraft] = useState('');
  const [builderTarget, setBuilderTarget] = useState<{
    tab?: BuilderSubTab;
    mode?: CreateQMode;
    subjectKey?: string;
    year?: number;
    variant?: string;
    nonce: number;
  }>({ nonce: 0 });
  const lastMainViewRef = useRef<'dashboard' | 'quiz'>('dashboard');
  const hudWindowRef = useRef<HTMLDivElement>(null);
  const [listeningRate, setListeningRate] = useState<0.85 | 1 | 1.15>(1);
  const [ttsSpeaking, setTtsSpeaking] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [textEditDraft, setTextEditDraft] = useState('');
  const quizAudioRef = useRef<HTMLAudioElement | null>(null);
  const [examSimActive, setExamSimActive] = useState(false);
  const [missionPassedOpen, setMissionPassedOpen] = useState(false);
  const [finishConfirmOpen, setFinishConfirmOpen] = useState(false);
  const [subjectCatalogCollapsed, setSubjectCatalogCollapsed] = useState(true);
  const [quizToolsOpen, setQuizToolsOpen] = useState(false);
  const [topicTreeOpen, setTopicTreeOpen] = useState(false);
  const [topicTreeSubjKey, setTopicTreeSubjKey] = useState<string>('');
  const [examPredictorOpen, setExamPredictorOpen] = useState(false);
  const [relevantMaterialsModal, setRelevantMaterialsModal] = useState<{
    open: boolean;
    subjKey: string;
    topic?: string;
  }>({ open: false, subjKey: '' });
  const quizCatalogRef = useRef<HTMLDivElement>(null);
  const [aiGenOpen, setAiGenOpen] = useState(false);
  const [aiGenPreselectedLibItem, setAiGenPreselectedLibItem] = useState<LibraryItem | null>(null);
  const [aiGenPreloadedFile, setAiGenPreloadedFile] = useState<File | null>(null);
  const [aiGenDefaultSubj, setAiGenDefaultSubj] = useState<string>('');
  const [inlineExplanations, setInlineExplanations] = useState<Record<string, InlineAiExplanation>>(
    {}
  );
  const [inlineLoadingKey, setInlineLoadingKey] = useState<string | null>(null);
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});
  const [serverLibraryItems, setServerLibraryItems] = useState<LibraryItem[]>([]);
  const [serverFriendsCount, setServerFriendsCount] = useState<number | null>(null);
  const [directoryFriends, setDirectoryFriends] = useState<DirectoryStudent[]>([]);
  const [infoTab, setInfoTab] = useState<InfoTabId>('guide');
  const [shareBannerMsg, setShareBannerMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [publicCatalog, setPublicCatalog] = useState<PublicShareIndexEntry[]>([]);
  const [publicCatalogLoading, setPublicCatalogLoading] = useState(false);
  const [themeNowTick, setThemeNowTick] = useState<Date>(() => new Date());
  const [openNoteKey, setOpenNoteKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [flaggedQNums, setFlaggedQNums] = useState<Record<string, boolean>>({});
  const [eliminatedOptsMap, setEliminatedOptsMap] = useState<Record<string, string[]>>({});
  const [questionMapOpen, setQuestionMapOpen] = useState(false);
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [scratchpadText, setScratchpadText] = useState('');
  const [studyTimerMode, setStudyTimerMode] = useState<'study' | 'break'>(() => {
    try {
      const saved = localStorage.getItem('ep_timer_mode');
      if (saved === 'study' || saved === 'break') return saved;
    } catch {
      // ignore
    }
    return 'study';
  });
  useEffect(() => {
    try {
      localStorage.setItem('ep_timer_mode', studyTimerMode);
    } catch {
      // ignore
    }
  }, [studyTimerMode]);
  const [studyTimerSec, setStudyTimerSec] = useState(25 * 60);
  const [studyTimerRunning, setStudyTimerRunning] = useState(false);

  const handleSwitchTimerMode = useCallback((mode: 'study' | 'break') => {
    setStudyTimerRunning(false);
    setStudyTimerMode(mode);
    setStudyTimerSec(mode === 'study' ? 25 * 60 : 5 * 60);
  }, []);

  const handleToggleStudyTimer = useCallback(() => {
    setStudyTimerSec((prev) => (prev === 0 ? (studyTimerMode === 'study' ? 25 * 60 : 5 * 60) : prev));
    setStudyTimerRunning((v) => !v);
  }, [studyTimerMode]);

  const handleResetStudyTimer = useCallback(() => {
    setStudyTimerRunning(false);
    setStudyTimerSec(studyTimerMode === 'study' ? 25 * 60 : 5 * 60);
  }, [studyTimerMode]);
  const cleanedGuestUidsRef = useRef<Set<string>>(new Set());
  const [bssaUser, setBssaUser] = useState<BssaUser | null>(null);
  const [bssaToken, setBssaToken] = useState<string>('');
  const isAdmin = Boolean(bssaUser?.isAdmin || bssaUser?.role === 'admin');
  const canManageContent = isAdmin || track === 'personal';
  const lang = store.language || 'ka';
  const navigateOrToggleView = useCallback(
    (view: MainView, allowToggleCollapse = true) => {
      setExamSimActive(false);
      if (view === 'dashboard' || view === 'quiz') {
        lastMainViewRef.current = view;
        setActiveView(view);
        return;
      }
      if (view === 'personal_builder') {
        setTrack('personal');
        setAbiturientHubStep(false);
      } else if (view === 'builder') {
        if (!isAdmin) {
          setTrack('personal');
          setAbiturientHubStep(false);
          setActiveView((prev) =>
            allowToggleCollapse && prev === 'personal_builder'
              ? lastMainViewRef.current || 'dashboard'
              : 'personal_builder'
          );
          return;
        }
        if (track === 'personal') {
          setTrack('bssa');
          setAbiturientHubStep(false);
        }
      }
      setActiveView((prev) => {
        if (allowToggleCollapse && prev === view) {
          return lastMainViewRef.current || 'dashboard';
        }
        return view;
      });
    },
    [isAdmin, track]
  );
  const [dmUnreadCount, setDmUnreadCount] = useState(0);
  const [dmTargetPartner, setDmTargetPartner] = useState<DmPartnerTarget | null>(null);
  const [myControlStatus, setMyControlStatus] = useState<UserControlRecord | null>(null);
  const [quizCommentsOpen, setQuizCommentsOpen] = useState(false);
  const [mediaActiveTab, setMediaActiveTab] = useState<'memes' | 'yt' | 'music' | 'pomodoro'>('memes');
  const [ytTheaterMode, setYtTheaterMode] = useState(false);
  const [librarySyncBusy, setLibrarySyncBusy] = useState(false);
  const [librarySyncNotice, setLibrarySyncNotice] = useState('');
  const [achievementToast, setAchievementToast] = useState<{
    title: string;
    icon: string;
    xp: number;
  } | null>(null);

  // File Converter, Photo/Video Editor & Screenshot shortcut states
  const [toolsSubTab, setToolsSubTab] = useState<ToolsSubTab>('converter');
  const [editorImageTarget, setEditorImageTarget] = useState<{ file: File; nonce: number } | null>(
    null
  );
  const [editorVideoTarget, setEditorVideoTarget] = useState<{ file: File; nonce: number } | null>(
    null
  );
  const [converterFileTarget, setConverterFileTarget] = useState<{
    file: File;
    nonce: number;
  } | null>(null);
  const [lastScreenshot, setLastScreenshot] = useState<CapturedScreenshot | null>(null);
  const [screenshotToastOpen, setScreenshotToastOpen] = useState(false);
  const [screenshotBusy, setScreenshotBusy] = useState(false);
  const [screenshotError, setScreenshotError] = useState('');
  const screenshotBusyRef = useRef(false);

  const handleTriggerScreenshot = useCallback(async (mode: 'app' | 'screen' = 'app') => {
    if (screenshotBusyRef.current) return;
    screenshotBusyRef.current = true;
    setScreenshotBusy(true);
    setScreenshotError('');
    try {
      const shot =
        mode === 'screen' ? await captureDisplayScreen() : await captureAppViewport();
      setLastScreenshot((prev) => {
        if (prev?.url) {
          try {
            URL.revokeObjectURL(prev.url);
          } catch {
            // ignore
          }
        }
        return shot;
      });
      setScreenshotToastOpen(true);
    } catch (err) {
      setScreenshotError(
        err instanceof Error ? err.message : 'სქრინშოთის გადაღება ვერ მოხერხდა.'
      );
      setScreenshotToastOpen(true);
    } finally {
      screenshotBusyRef.current = false;
      setScreenshotBusy(false);
    }
  }, []);

  const openParameters = useCallback(
    (section: ParamSection = 'main') => {
      setParamsOpen((wasOpen) => {
        if (wasOpen && (section === 'main' || paramSection === section)) {
          return false;
        }
        setParamSection(section);
        return true;
      });
    },
    [paramSection]
  );

  // Celebration visual effects (suppressed cleanly in Focus Mode)
  const [celebration, setCelebration] = useState<CelebrationTrigger | null>(null);
  const celebrationNonceRef = useRef(0);
  const fireCelebration = useCallback((kind: CelebrationKind) => {
    if (storeRef.current?.focusMode) return;
    celebrationNonceRef.current += 1;
    setCelebration({ kind, nonce: celebrationNonceRef.current });
  }, []);

  // Media states (Cloudflare R2/CDN + Free Supabase/Links + IndexedDB Local Memes + Music)
  const [memeCardVisible, setMemeCardVisible] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ep_media_player_open') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('ep_media_player_open', memeCardVisible ? '1' : '0');
    } catch {
      // ignore
    }
  }, [memeCardVisible]);
  const [cloudMemes, setCloudMemes] = useState<{
    right: string[];
    wrong: string[];
    all: string[];
    r2Configured: boolean;
    loading: boolean;
    notice?: string;
  }>({ right: [], wrong: [], all: [], r2Configured: false, loading: false });
  const [freeCloudMemes, setFreeCloudMemes] = useState<{
    entries: MemeEntry[];
    right: string[];
    wrong: string[];
    all: string[];
  }>({ entries: [], right: [], wrong: [], all: [] });
  const [idbMemes, setIdbMemes] = useState<{
    entries: MemeEntry[];
    right: string[];
    wrong: string[];
    all: string[];
  }>({ entries: [], right: [], wrong: [], all: [] });
  const [currentMemeUrl, setCurrentMemeUrl] = useState('');
  const [memeTitle, setMemeTitle] = useState('მიმების ფლეიერი');
  const [memeReaction, setMemeReaction] = useState<'right' | 'wrong' | null>(null);
  const [memePlayNonce, setMemePlayNonce] = useState(0);
  const lastMemeIdxRef = useRef({ right: -1, wrong: -1, any: -1 });
  const sbClientRef = useRef<SupabaseClient | null>(null);

  const allMemes = useMemo(
    () => Array.from(new Set([...cloudMemes.all, ...freeCloudMemes.all, ...idbMemes.all])),
    [cloudMemes.all, freeCloudMemes.all, idbMemes.all]
  );
  const rightMemes = useMemo(
    () => Array.from(new Set([...cloudMemes.right, ...freeCloudMemes.right, ...idbMemes.right])),
    [cloudMemes.right, freeCloudMemes.right, idbMemes.right]
  );
  const wrongMemes = useMemo(
    () => Array.from(new Set([...cloudMemes.wrong, ...freeCloudMemes.wrong, ...idbMemes.wrong])),
    [cloudMemes.wrong, freeCloudMemes.wrong, idbMemes.wrong]
  );
  const allMemeEntries = useMemo(
    () => [...freeCloudMemes.entries, ...idbMemes.entries],
    [freeCloudMemes.entries, idbMemes.entries]
  );

  const refreshFreeMemes = useCallback(async (sbOverride?: SupabaseClient | null) => {
    const sb = sbOverride !== undefined ? sbOverride : sbClientRef.current;
    const [cloudFree, idbList] = await Promise.all([
      loadFreeCloudMemes(sb),
      loadLocalMemesFromIdb(),
    ]);
    setFreeCloudMemes(cloudFree);

    const idbAll: string[] = [];
    const idbRight: string[] = [];
    const idbWrong: string[] = [];
    idbList.forEach((e) => {
      if (!e.url) return;
      idbAll.push(e.url);
      if (e.category === 'right') idbRight.push(e.url);
      else if (e.category === 'wrong') idbWrong.push(e.url);
    });
    setIdbMemes({ entries: idbList, all: idbAll, right: idbRight, wrong: idbWrong });
  }, []);

  const loadCloudMemes = useCallback(async () => {
    setCloudMemes((prev) => ({ ...prev, loading: true }));
    refreshFreeMemes().catch(() => {
      // ignore
    });
    try {
      const res = await apiFetch('/api/media/memes');
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) {
        setCloudMemes((prev) => ({ ...prev, loading: false }));
        return;
      }
      const data = (await res.json()) as {
        all?: string[];
        right?: string[];
        wrong?: string[];
        r2Configured?: boolean;
        notice?: string;
      };
      const toPlayable = (arr?: string[]) =>
        Array.isArray(arr)
          ? arr.filter((u) => typeof u === 'string' && u.trim()).map((u) => apiUrl(u.trim()))
          : [];
      const nextAll = toPlayable(data.all);
      const nextRight = toPlayable(data.right);
      const nextWrong = toPlayable(data.wrong);
      setCloudMemes({
        all: nextAll,
        right: nextRight,
        wrong: nextWrong,
        r2Configured: Boolean(data.r2Configured),
        loading: false,
        notice: typeof data.notice === 'string' ? data.notice : undefined,
      });
    } catch {
      setCloudMemes((prev) => ({
        ...prev,
        loading: false,
        notice: 'Cloudflare R2 მიუწვდომელია — შეგიძლია გამოიყენო უფასო Supabase, HTTPS ბმული ან IndexedDB.',
      }));
    }
  }, [refreshFreeMemes]);

  const handleUploadMemeToCloudflare = useCallback(
    async (
      file: File,
      category: 'right' | 'wrong' | 'any',
      uploadSecret?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!isAdmin) {
        return { ok: false, error: 'მხოლოდ დეველოპერს შეუძლია ვიდეოების ატვირთვა.' };
      }
      try {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('category', category);
        const headers: Record<string, string> = {};
        if (uploadSecret) {
          headers['X-Memes-Upload-Secret'] = uploadSecret;
        }
        const res = await apiFetch('/api/media/memes/upload', {
          method: 'POST',
          headers,
          body: fd,
        });
        const ct = res.headers.get('content-type') || '';
        const data = ct.includes('application/json') ? await res.json() : null;
        if (!res.ok || !data?.ok) {
          return {
            ok: false,
            error: data?.error || `სერვერის შეცდომა (${res.status})`,
          };
        }
        await loadCloudMemes();
        if (data?.item?.url) {
          setMemeCardVisible(true);
          setCurrentMemeUrl(apiUrl(String(data.item.url)));
          setMemeTitle(
            category === 'right'
              ? 'სწორია!'
              : category === 'wrong'
              ? 'არასწორია / რთული'
              : 'მიმების ფლეიერი'
          );
          setMemeReaction(category === 'right' ? 'right' : category === 'wrong' ? 'wrong' : null);
          setMemePlayNonce((n) => n + 1);
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'სერვერთან დაკავშირება ვერ მოხერხდა.' };
      }
    },
    [isAdmin, loadCloudMemes]
  );

  const handleUploadMemeToSupabase = useCallback(
    async (file: File, category: MemeCategory): Promise<{ ok: boolean; error?: string }> => {
      if (!isAdmin) {
        return { ok: false, error: 'მხოლოდ დეველოპერს შეუძლია ვიდეოების ატვირთვა.' };
      }
      const res = await uploadMemeToSupabaseStorage(sbClientRef.current, file, category);
      if (!res.ok) return { ok: false, error: res.error };
      await refreshFreeMemes();
      if (res.entry?.url) {
        setMemeCardVisible(true);
        setCurrentMemeUrl(res.entry.url);
        setMemeTitle(
          category === 'right'
            ? 'სწორია!'
            : category === 'wrong'
            ? 'არასწორია / რთული'
            : 'მიმების ფლეიერი'
        );
        setMemeReaction(category === 'right' ? 'right' : category === 'wrong' ? 'wrong' : null);
        setMemePlayNonce((n) => n + 1);
      }
      return { ok: true };
    },
    [isAdmin, refreshFreeMemes]
  );

  const handleAddMemeLink = useCallback(
    async (url: string, title: string, category: MemeCategory): Promise<{ ok: boolean; error?: string }> => {
      if (!isAdmin) {
        return { ok: false, error: 'მხოლოდ დეველოპერს შეუძლია ვიდეო ბმულების დამატება.' };
      }
      const res = await addMemeLinkEntry(sbClientRef.current, url, title, category);
      if (!res.ok) return { ok: false, error: res.error };
      await refreshFreeMemes();
      if (res.entry?.url) {
        setMemeCardVisible(true);
        setCurrentMemeUrl(res.entry.url);
        setMemeTitle(
          category === 'right'
            ? 'სწორია!'
            : category === 'wrong'
            ? 'არასწორია / რთული'
            : 'მიმების ფლეიერი'
        );
        setMemeReaction(category === 'right' ? 'right' : category === 'wrong' ? 'wrong' : null);
        setMemePlayNonce((n) => n + 1);
      }
      return { ok: true };
    },
    [isAdmin, refreshFreeMemes]
  );

  const handleDeleteMemeEntry = useCallback(
    async (entry: MemeEntry) => {
      if (!isAdmin) return;
      if (currentMemeUrl === entry.url) {
        setCurrentMemeUrl('');
      }
      if (entry.source === 'idb' && entry.url.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(entry.url);
        } catch {
          // ignore
        }
      }
      await deleteFreeCloudMeme(sbClientRef.current, entry);
      await refreshFreeMemes();
    },
    [isAdmin, currentMemeUrl, refreshFreeMemes]
  );

  const handleSelectMemeEntry = useCallback((entry: MemeEntry) => {
    setMemeCardVisible(true);
    setCurrentMemeUrl(entry.url);
    setMemeTitle(entry.name || 'მიმების ფლეიერი');
    setMemeReaction(entry.category === 'right' ? 'right' : entry.category === 'wrong' ? 'wrong' : null);
    setMemePlayNonce((n) => n + 1);
  }, []);

  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  const [currentTrackIdx, setCurrentTrackIdx] = useState(-1);

  // PDFs & Published Global Curriculum Sync + Google Drive Auth State
  const [driveAuth, setDriveAuth] = useState<DriveAuthState>(() => getDriveAuthState());
  useEffect(() => onDriveAuthChanged(setDriveAuth), []);
  const [uploadedPdfs, setUploadedPdfs] = useState<PdfEntry[]>([]);
  const [publishedPdfs, setPublishedPdfs] = useState<{ bssa: PdfEntry[]; abiturient: PdfEntry[] }>({
    bssa: [],
    abiturient: [],
  });
  const [isPublishingGlobal, setIsPublishingGlobal] = useState(false);
  const urlDeepLinkHandledRef = useRef(false);

  // Deck state map keyed by `${track}:${subjKey}` + persistent localStorage cache
  const [deckMap, setDeckMap] = useState<Record<string, SubjectDeckState>>({});
  const savedDecksRef = useRef<Record<string, SavedDeckProgress>>(loadSavedDecksMap());
  const questionStartTimeRef = useRef<number>(Date.now());

  // Supabase state
  const [sbClient, setSbClient] = useState<SupabaseClient | null>(null);
  const [me, setMe] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState('ლოკალური რეჟიმი');
  const cloudReadyRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const useServerSocialFallbackRef = useRef(false);
  const useServerLibraryFallbackRef = useRef(false);

  const rawClientUid = useMemo(() => getOrCreateClientUid(me?.id), [me?.id]);
  const clientUid = bssaUser?.uid || rawClientUid;

  const checkBssaSession = useCallback(async () => {
    try {
      setAuthToken(bssaToken);
      const headers: Record<string, string> = {};
      if (bssaToken) headers.Authorization = `Bearer ${bssaToken}`;
      const r = await apiFetch('/api/auth/bssa/me', { headers });
      if (!r.ok) return;
      const d = await r.json();
      if (d?.user) {
        const u = d.user as BssaUser;
        const resolvedRole = d.role === 'admin' || u.role === 'admin' ? 'admin' : 'student';
        setBssaUser({
          ...u,
          role: resolvedRole,
          isAdmin: Boolean(d.isAdmin ?? u.isAdmin ?? resolvedRole === 'admin'),
        });
      } else {
        setBssaUser(null);
      }
    } catch {
      // ignore offline
    }
  }, [bssaToken]);

  // Scrub any legacy sessionStorage token, check existing BSSA/Admin session & load meme videos on boot
  useEffect(() => {
    try {
      sessionStorage.removeItem('bssa_session_token');
    } catch {
      // ignore
    }
    checkBssaSession();
    loadCloudMemes();
  }, [checkBssaSession, loadCloudMemes]);

  // Sync sidebar body class (never offset layout while WelcomeShowcase is displayed)
  useEffect(() => {
    document.body.classList.toggle('sb-open', sidebarOpen && !showWelcome);
    try {
      localStorage.setItem('sb_open', sidebarOpen ? '1' : '0');
    } catch {
      // ignore
    }
  }, [sidebarOpen, showWelcome]);

  // Save profile locally
  const persistProfile = useCallback((next: UserProfile) => {
    setProfile(next);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  // Derived track data
  const semesters = useMemo(() => getSemestersForTrack(store, track), [store, track]);
  const allSubjects = useMemo(() => getAllSubjectsMeta(store, track), [store, track]);

  const visibleSubjects = useMemo(() => {
    const base =
      currentSemester === '__ALL__'
        ? allSubjects
        : allSubjects.filter((s) => s.semester === currentSemester);
    const favs = new Set(store.favoriteSubjects || []);
    const tagsMap = store.subjectTags || {};
    const filtered = base.filter((s) => {
      if (subjectFilterMode === 'starred') return favs.has(s.key);
      if (subjectFilterMode !== 'all') {
        return (tagsMap[s.key] || []).includes(subjectFilterMode);
      }
      return true;
    });
    return [...filtered].sort((a, b) => {
      const aFav = favs.has(a.key) ? 1 : 0;
      const bFav = favs.has(b.key) ? 1 : 0;
      return bFav - aFav;
    });
  }, [allSubjects, currentSemester, store.favoriteSubjects, store.subjectTags, subjectFilterMode]);

  const currentSubjMeta = useMemo(
    () => allSubjects.find((s) => s.key === currentSubj) || allSubjects[0],
    [allSubjects, currentSubj]
  );

  // Minute ticker when Auto Day/Night Theme is enabled
  useEffect(() => {
    if (!store.autoThemeConfig?.enabled) return;
    setThemeNowTick(new Date());
    const id = window.setInterval(() => setThemeNowTick(new Date()), 60000);
    return () => window.clearInterval(id);
  }, [store.autoThemeConfig?.enabled]);

  const effectiveTheme: ThemeId = useMemo(() => {
    if (store.autoThemeConfig?.enabled) {
      return resolveAutoTheme(store.autoThemeConfig, themeNowTick);
    }
    return store.theme || 'midnight';
  }, [store.autoThemeConfig, store.theme, themeNowTick]);

  const lastHeartbeatAtRef = useRef<number>(0);

  // Real-time presence heartbeat every 4 minutes (optimized for 5,000 users on Supabase Free Tier)
  useEffect(() => {
    if (!clientUid) return;
    let alive = true;
    const ping = async (force = false) => {
      if (!alive || document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (!force && now - lastHeartbeatAtRef.current < 180_000) return;
      lastHeartbeatAtRef.current = now;
      try {
        await apiFetch('/api/social/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid: clientUid }),
        });
      } catch {
        // optional
      }
      if (sbClient && !useServerSocialFallbackRef.current) {
        try {
          await sbClient
            .from('student_profiles')
            .update({ updated_at: new Date().toISOString() })
            .eq('uid', clientUid);
        } catch {
          // optional
        }
      }
    };
    void ping(true);
    const intervalId = window.setInterval(() => {
      void ping(false);
    }, 240_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') void ping(false);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [clientUid, sbClient]);

  const storeRef = useRef<PlatformStore>(store);
  useEffect(() => {
    storeRef.current = store;
  }, [store]);

  // Persist store locally + cloud debounced (5s debounce to conserve Supabase Free-Tier writes)
  const saveStore = useCallback(
    (nextStore: PlatformStore) => {
      setStore(nextStore);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
      } catch {
        // ignore
      }
      if (cloudReadyRef.current && sbClient && me) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(async () => {
          const { error } = await sbClient
            .from('progress')
            .upsert({ user_id: me.id, data: nextStore, updated_at: new Date().toISOString() });
          setCloudStatus(error ? 'შენახვა ვერ მოხერხდა' : 'პროგრესი შენახულია');
        }, 5000);
      }
    },
    [sbClient, me]
  );

  // Shared synchronized Star & Tag handlers across BSSA & Abiturient tracks
  const findRelatedSubjectKeys = useCallback(
    (subjKey: string): string[] => {
      const bssaList = getAllSubjectsMeta(store, 'bssa');
      const abitList = getAllSubjectsMeta(store, 'abiturient');
      const persList = getAllSubjectsMeta(store, 'personal');
      const combined = [...bssaList, ...abitList, ...persList];
      const target = combined.find((s) => s.key === subjKey);
      if (!target) return [subjKey];
      const normName = target.name.trim().toLowerCase();
      const matched = combined
        .filter((s) => s.key === subjKey || s.name.trim().toLowerCase() === normName)
        .map((s) => s.key);
      return Array.from(new Set([subjKey, ...matched]));
    },
    [store]
  );

  const handleToggleSubjectStar = useCallback(
    (subjKey: string) => {
      const keysToSync = findRelatedSubjectKeys(subjKey);
      const prev = store.favoriteSubjects || [];
      const shouldAdd = !prev.includes(subjKey);
      const next = shouldAdd
        ? Array.from(new Set([...prev, ...keysToSync]))
        : prev.filter((k) => !keysToSync.includes(k));
      saveStore({ ...store, favoriteSubjects: next });
    },
    [findRelatedSubjectKeys, saveStore, store]
  );

  const handleToggleSubjectTag = useCallback(
    (subjKey: string, tagLabel: string) => {
      const clean = tagLabel.trim();
      if (!clean) return;
      const keysToSync = findRelatedSubjectKeys(subjKey);
      const prevMap = store.subjectTags || {};
      const currentlySelected = (prevMap[subjKey] || []).includes(clean);
      const nextMap = { ...prevMap };
      keysToSync.forEach((k) => {
        const list = nextMap[k] || [];
        const updated = currentlySelected
          ? list.filter((t) => t !== clean)
          : Array.from(new Set([...list, clean]));
        if (updated.length === 0) delete nextMap[k];
        else nextMap[k] = updated;
      });
      saveStore({ ...store, subjectTags: nextMap });
    },
    [findRelatedSubjectKeys, saveStore, store]
  );

  // Automatic 1-minute active screen time tracker (updates React + localStorage quietly without cloud write spam)
  useEffect(() => {
    if (showWelcome) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setStore((prev) => {
        const day = todayKey();
        const existing: LifestyleLogEntry = prev.lifestyleLogs?.[day] || {
          date: day,
          sleepHours: 7.5,
          sleepQuality: 4,
          screenTimeMin: 0,
          waterGlasses: 0,
          activityMin: 0,
          moodScore: 3,
          updatedAt: new Date().toISOString(),
        };
        const nextStore: PlatformStore = {
          ...prev,
          lifestyleLogs: {
            ...(prev.lifestyleLogs || {}),
            [day]: {
              ...existing,
              date: day,
              screenTimeMin: (existing.screenTimeMin || 0) + 1,
              updatedAt: new Date().toISOString(),
            },
          },
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
        } catch {
          // ignore
        }
        return nextStore;
      });
    }, 60_000);
    return () => window.clearInterval(id);
  }, [showWelcome]);

  const handleUpdateGoal = useCallback(
    (nextGoal: StudyGoalConfig) => {
      try {
        localStorage.setItem('study_daily_goal', String(nextGoal.dailyTarget));
      } catch {
        // ignore
      }
      saveStore({ ...store, goal: nextGoal });
    },
    [store, saveStore]
  );

  const goalProgress = useMemo(() => getGoalProgress(store), [store]);

  const effectiveUniversities = useMemo(
    () => getEffectiveUniversities(store.universityCatalog),
    [store.universityCatalog]
  );

  const handlePublishGlobalCurriculum = useCallback(
    async (
      storeOverride?: PlatformStore,
      pdfsOverride?: { bssa: PdfEntry[]; abiturient: PdfEntry[] }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!isAdmin) {
        return { ok: false, error: 'მხოლოდ დეველოპერს შეუძლია საერთო ბაზის გამოქვეყნება.' };
      }
      setIsPublishingGlobal(true);
      try {
        const targetStore = storeOverride || store;
        const targetPdfs = pdfsOverride || publishedPdfs;
        const bundle = extractPublishedCurriculum(
          targetStore,
          targetPdfs,
          bssaUser?.name || profile.name || 'დეველოპერი'
        );
        const res = await publishCurriculumToCloud(sbClientRef.current, bundle);
        if (res.ok && res.updatedAt) {
          const updatedStore: PlatformStore = {
            ...targetStore,
            publishedCurriculumUpdatedAt: res.updatedAt,
          };
          setStore(updatedStore);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedStore));
          } catch {
            // ignore
          }
        }
        return res;
      } finally {
        setIsPublishingGlobal(false);
      }
    },
    [isAdmin, store, publishedPdfs, bssaUser?.name, profile.name]
  );

  const handleUpdateSiteVersion = useCallback(
    async (nextVersionRaw: string) => {
      if (!isAdmin) return;
      const clean = nextVersionRaw.trim().slice(0, 32);
      if (!clean) return;
      const nextStore: PlatformStore = {
        ...store,
        siteVersion: clean,
      };
      saveStore(nextStore);
      setFooterVersionDraft(clean);
      await handlePublishGlobalCurriculum(nextStore);
    },
    [isAdmin, store, saveStore, handlePublishGlobalCurriculum]
  );

  const effectiveSiteConfig = useMemo<SiteConfig>(() => {
    const localTs = store.siteConfig?.updatedAt || '';
    const remoteTs = remoteSiteConfig?.updatedAt || '';
    const chosen = remoteTs > localTs ? remoteSiteConfig : store.siteConfig || remoteSiteConfig;
    return { ...DEFAULT_SITE_CONFIG, ...(chosen || {}) };
  }, [store.siteConfig, remoteSiteConfig]);

  // Apply theme, global custom accent/radius, strict static accent lock & subject accent CSS variables
  useEffect(() => {
    document.body.dataset.theme = effectiveTheme;
    document.body.dataset.subj = currentSubj || 'custom';
    document.body.classList.toggle(
      'gov-strict-look',
      Boolean(
        effectiveSiteConfig?.govStrictLook ||
          effectiveTheme === 'gov-strict' ||
          effectiveTheme === 'gov-dark'
      )
    );
    document.body.classList.toggle('font-serif-body', effectiveSiteConfig?.fontStyle === 'serif');
    document.body.classList.toggle('ep-focus-mode', Boolean(store.focusMode));
    document.body.classList.toggle('ep-flat-mode', Boolean(store.disable3d));
    const customAccent = effectiveSiteConfig?.customAccentColor?.trim();
    const isStrictLocked =
      Boolean(store.strictStaticAccent) ||
      effectiveTheme === 'gov-strict' ||
      effectiveTheme === 'gov-dark';
    const staticAccent =
      store.staticAccentColor && /^#[0-9a-fA-F]{3,8}$/.test(store.staticAccentColor.trim())
        ? store.staticAccentColor.trim()
        : effectiveTheme === 'gov-dark'
          ? '#4f83cc'
          : '#1b365d';
    const accent =
      customAccent && /^#[0-9a-fA-F]{3,8}$/.test(customAccent)
        ? customAccent
        : isStrictLocked
          ? staticAccent
          : currentSubjMeta?.color || '#e59332';
    const { soft, text } = computeSoftAndTextFromColor(accent, effectiveTheme);
    const hexClean = accent.replace('#', '');
    const fullHex =
      hexClean.length === 3
        ? hexClean
            .split('')
            .map((c) => c + c)
            .join('')
        : hexClean.padEnd(6, '0').slice(0, 6);
    const r = parseInt(fullHex.slice(0, 2), 16) || 0;
    const g = parseInt(fullHex.slice(2, 4), 16) || 0;
    const b = parseInt(fullHex.slice(4, 6), 16) || 0;
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const onAccent = luminance > 0.52 ? '#0e1012' : '#ffffff';
    document.body.style.setProperty('--subj-accent', accent);
    document.body.style.setProperty('--subj-soft', soft);
    document.body.style.setProperty('--subj-text', text);
    document.body.style.setProperty('--subj-on-accent', onAccent);
    const radiusPx = Math.min(28, Math.max(2, Number(effectiveSiteConfig?.cardRadiusPx) || 3));
    document.body.style.setProperty('--ep-card-radius', `${radiusPx}px`);
  }, [
    effectiveTheme,
    currentSubj,
    currentSubjMeta,
    store.strictStaticAccent,
    store.staticAccentColor,
    store.focusMode,
    store.disable3d,
    effectiveSiteConfig?.customAccentColor,
    effectiveSiteConfig?.cardRadiusPx,
    effectiveSiteConfig?.govStrictLook,
    effectiveSiteConfig?.fontStyle,
  ]);

  // Dying Light 3D Floating Window Mouse-Tracking Parallax (Demand-driven, settles to 0 CPU at rest)
  useEffect(() => {
    const el = hudWindowRef.current;
    if (!el || typeof window === 'undefined' || showWelcome) return;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (coarse || reduced || store.focusMode || store.disable3d) {
      el.style.setProperty('--dl-rx', '0deg');
      el.style.setProperty('--dl-ry', '0deg');
      return;
    }

    let targetRx = 0.45;
    let targetRy = -0.95;
    let targetGx = 50;
    let targetGy = 18;
    let curRx = 0.45;
    let curRy = -0.95;
    let curGx = 50;
    let curGy = 18;
    let rafId = 0;

    const tick = () => {
      rafId = 0;
      const dRx = targetRx - curRx;
      const dRy = targetRy - curRy;
      const dGx = targetGx - curGx;
      const dGy = targetGy - curGy;

      curRx += dRx * 0.14;
      curRy += dRy * 0.14;
      curGx += dGx * 0.14;
      curGy += dGy * 0.14;

      const settled =
        Math.abs(dRx) < 0.008 &&
        Math.abs(dRy) < 0.008 &&
        Math.abs(dGx) < 0.15 &&
        Math.abs(dGy) < 0.15;

      if (settled) {
        curRx = targetRx;
        curRy = targetRy;
        curGx = targetGx;
        curGy = targetGy;
      }

      el.style.setProperty('--dl-rx', `${curRx.toFixed(2)}deg`);
      el.style.setProperty('--dl-ry', `${curRy.toFixed(2)}deg`);
      el.style.setProperty('--dl-gx', `${curGx.toFixed(1)}%`);
      el.style.setProperty('--dl-gy', `${curGy.toFixed(1)}%`);

      if (!settled && document.visibilityState === 'visible') {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (!rafId && document.visibilityState === 'visible') {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const onResize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      if (vw < 1024) {
        targetRx = 0;
        targetRy = 0;
        schedule();
      }
    };

    const onMove = (e: MouseEvent) => {
      if (vw < 1024) return;
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (targetTag === 'CANVAS') {
        targetRx = 0;
        targetRy = 0;
        schedule();
        return;
      }
      const nx = Math.max(-1, Math.min(1, (e.clientX / (vw || 1)) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, (e.clientY / (vh || 1)) * 2 - 1));
      targetRy = nx * 3.4;
      targetRx = -ny * 2.4;
      targetGx = Math.round(((nx + 1) / 2) * 100);
      targetGy = Math.round(((ny + 1) / 2) * 100);
      schedule();
    };

    const onLeave = () => {
      targetRx = 0.45;
      targetRy = -0.95;
      targetGx = 50;
      targetGy = 18;
      schedule();
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    schedule();

    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('mouseleave', onLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [store.focusMode, store.disable3d, activeView, showWelcome]);

  useEffect(() => {
    if (!studyTimerRunning) return;
    const id = setInterval(() => {
      setStudyTimerSec((prev) => {
        if (prev <= 1) {
          setStudyTimerRunning(false);
          playTimerChime(!muted && storeRef.current?.timerSoundEnabled !== false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [studyTimerRunning, muted]);

  useEffect(() => {
    let alive = true;
    apiFetch('/api/site-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d?.siteConfig) {
          setRemoteSiteConfig(d.siteConfig as SiteConfig);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const handlePublishSiteConfig = useCallback(
    async (nextConfig: SiteConfig): Promise<{ ok: boolean; error?: string }> => {
      if (!isAdmin) {
        return { ok: false, error: 'მხოლოდ დეველოპერს შეუძლია საიტის კონფიგურაციის გამოქვეყნება.' };
      }
      const stamped: SiteConfig = {
        ...nextConfig,
        updatedAt: new Date().toISOString(),
      };
      const nextStore: PlatformStore = {
        ...store,
        siteConfig: stamped,
      };
      saveStore(nextStore);
      setRemoteSiteConfig(stamped);
      let serverOk = false;
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (bssaToken) headers.Authorization = `Bearer ${bssaToken}`;
        const res = await apiFetch('/api/site-config', {
          method: 'PUT',
          headers,
          body: JSON.stringify(stamped),
        });
        serverOk = res.ok;
      } catch {
        // fallback to cloud curriculum publish
      }
      const cloudRes = await handlePublishGlobalCurriculum(nextStore);
      if (serverOk || cloudRes.ok) {
        return { ok: true };
      }
      return { ok: false, error: cloudRes.error || 'სერვერზე გამოქვეყნება ვერ მოხერხდა.' };
    },
    [isAdmin, store, saveStore, bssaToken, handlePublishGlobalCurriculum]
  );

  const handleToggleQuickTheme = useCallback(() => {
    const nextTheme: ThemeId = isLightTheme(effectiveTheme) ? 'midnight' : 'daylight';
    saveStore({
      ...store,
      theme: nextTheme,
      autoThemeConfig: store.autoThemeConfig
        ? { ...store.autoThemeConfig, enabled: false }
        : undefined,
    });
  }, [effectiveTheme, store, saveStore]);

  const handleEnterPlatform = useCallback(
    (opts?: { track?: TrackMode; view?: MainView }) => {
      try {
        sessionStorage.setItem('ep_entered_v1', '1');
      } catch {
        // ignore
      }
      setShowWelcome(false);
      const targetTrack: TrackMode = opts?.track || 'abiturient';
      setTrack(targetTrack);
      setCurrentSemester('__ALL__');
      const nextSubs = getAllSubjectsMeta(store, targetTrack);
      const preferredSubj =
        targetTrack === 'abiturient' && nextSubs.some((s) => s.key === 'math_abi')
          ? 'math_abi'
          : nextSubs[0]?.key || '';
      setCurrentSubj(preferredSubj);
      setAbiturientHubStep(targetTrack === 'abiturient' && (!opts?.view || opts.view === 'quiz'));
      if (opts?.view) {
        setExamSimActive(false);
        const resolvedView =
          opts.view === 'builder' && (targetTrack === 'personal' || !isAdmin)
            ? 'personal_builder'
            : opts.view;
        setActiveView(resolvedView);
      }
    },
    [store, isAdmin]
  );

  // Supabase initialization (never redirects to missing login.html)
  useEffect(() => {
    const syncGlobalCurriculumFromCloud = async (sbInstance: SupabaseClient | null) => {
      try {
        const bundle = await fetchPublishedCurriculumFromCloud(sbInstance);
        if (!bundle) return;
        setPublishedPdfs({
          bssa: bundle.bssa.pdfs || [],
          abiturient: bundle.abiturient.pdfs || [],
        });
        setStore((prev) => {
          const merged = mergePublishedCurriculumIntoStore(prev, bundle);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
          return merged;
        });
      } catch {
        // ignore cloud fetch failure
      }
    };

    const configured =
      SUPABASE_URL.startsWith('http') && !SUPABASE_ANON_KEY.startsWith('PASTE');
    if (!configured) {
      setCloudStatus('ლოკალური რეჟიმი');
      syncGlobalCurriculumFromCloud(null);
      return;
    }
    const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    sbClientRef.current = sb;
    setSbClient(sb);
    refreshFreeMemes(sb);
    syncGlobalCurriculumFromCloud(sb);
    fetchPublicShareCatalog(sb).then(setPublicCatalog).catch(() => {});

    const startUser = async (user: User) => {
      setMe(user);
      const userName =
        (user.user_metadata?.name as string) ||
        (user.email ? user.email.split('@')[0] : 'სტუდენტი');
      const userAvatar = (user.user_metadata?.avatar_url as string) || '';
      const metaUniId = (user.user_metadata?.university_id as string) || '';
      const metaUniName = (user.user_metadata?.university_name as string) || '';
      const metaFacId = (user.user_metadata?.faculty_id as string) || '';
      const metaFacName = (user.user_metadata?.faculty_name as string) || '';
      setProfile((prev) => {
        const merged: UserProfile = {
          name: userName || prev.name,
          email: user.email || prev.email,
          avatarUrl: userAvatar || prev.avatarUrl,
          universityId: metaUniId || prev.universityId || '',
          universityName: metaUniName || prev.universityName || '',
          facultyId: metaFacId || prev.facultyId || '',
          facultyName: metaFacName || prev.facultyName || '',
        };
        try {
          localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
        return merged;
      });

      let prevUid: string | null = null;
      try {
        prevUid = localStorage.getItem(LS_UID);
      } catch {
        // ignore
      }

      const { data: row } = await sb
        .from('progress')
        .select('data')
        .eq('user_id', user.id)
        .maybeSingle();

      try {
        if (row && row.data && Object.keys(row.data).length) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(row.data));
        } else if (prevUid && prevUid !== user.id) {
          localStorage.removeItem(STORAGE_KEY);
        }
        localStorage.setItem(LS_UID, user.id);
      } catch {
        // ignore
      }

      let loaded = loadStore();
      const cloudBundle = await fetchPublishedCurriculumFromCloud(sb);
      if (cloudBundle) {
        loaded = mergePublishedCurriculumIntoStore(loaded, cloudBundle);
        setPublishedPdfs({
          bssa: cloudBundle.bssa.pdfs || [],
          abiturient: cloudBundle.abiturient.pdfs || [],
        });
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(loaded));
        } catch {
          // ignore
        }
      }
      setStore(loaded);
      cloudReadyRef.current = true;

      // Load PDFs from Supabase
      const { data: pdfRows } = await sb.from('pdfs').select('*').order('created_at');
      if (pdfRows && pdfRows.length) {
        const su = await sb.storage
          .from('pdfs')
          .createSignedUrls(
            pdfRows.map((r: any) => r.path),
            21600
          );
        const urls: Record<string, string> = {};
        (su.data || []).forEach((x: any) => {
          if (x.signedUrl && x.path) urls[x.path] = x.signedUrl;
        });
        const entries: PdfEntry[] = [];
        pdfRows.forEach((r: any) => {
          if (!urls[r.path]) return;
          entries.push({
            id: r.id,
            name: r.name,
            url: urls[r.path],
            subj: r.subj,
            semester: r.semester,
            folder: r.folder || '',
            path: r.path,
          });
        });
        if (entries.length) {
          setUploadedPdfs((prev) => {
            const existingIds = new Set(prev.map((p) => p.id));
            return [...prev, ...entries.filter((e) => !existingIds.has(e.id))];
          });
        }
      }

      setCloudStatus('სინქრონიზებულია');
    };

    sb.auth.getSession().then(({ data }) => {
      if (data?.session?.user) {
        startUser(data.session.user);
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        startUser(session.user);
      } else {
        setMe(null);
        cloudReadyRef.current = false;
        setCloudStatus('ლოკალური რეჟიმი');
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [refreshFreeMemes]);

  // Ensure currentSubj is valid for current track & semester
  useEffect(() => {
    if (!allSubjects.length) {
      if (currentSubj !== '') setCurrentSubj('');
      return;
    }
    if (currentSemester === '__ALL__') {
      if (!allSubjects.some((s) => s.key === currentSubj)) {
        setCurrentSubj(allSubjects[0].key);
      }
      return;
    }
    const semSubs = allSubjects.filter((s) => s.semester === currentSemester);
    if (!semSubs.some((s) => s.key === currentSubj)) {
      setCurrentSubj(semSubs.length ? semSubs[0].key : '');
    }
  }, [allSubjects, currentSemester, currentSubj]);

  const trackBookmarkedNums = useMemo(() => {
    const set = new Set<number>();
    if (!currentSubj) return set;
    const prefix = `${track}:${currentSubj}:`;
    (store.bookmarkedQuestions || []).forEach((k) => {
      if (k.startsWith(prefix)) {
        const n = Number(k.slice(prefix.length));
        if (Number.isFinite(n)) set.add(n);
      }
    });
    return set;
  }, [store.bookmarkedQuestions, track, currentSubj]);

  const combinedMaterials = useMemo(() => {
    if (track === 'abiturient') {
      return [...ABITURIENT_DEFAULT_MATERIALS, ...(store.abiturientCustomMaterials || [])];
    }
    if (track === 'personal') {
      return [...(store.personalCustomMaterials || [])];
    }
    return [...DEFAULT_MATERIALS, ...(store.customMaterials || [])];
  }, [track, store.customMaterials, store.abiturientCustomMaterials, store.personalCustomMaterials]);

  const allTrackSubjects = useMemo<Record<TrackMode, SubjectMeta[]>>(
    () => ({
      bssa: getAllSubjectsMeta(store, 'bssa'),
      abiturient: getAllSubjectsMeta(store, 'abiturient'),
      personal: getAllSubjectsMeta(store, 'personal'),
    }),
    [store]
  );

  const allTrackSemesters = useMemo<Record<TrackMode, string[]>>(
    () => ({
      bssa: getSemestersForTrack(store, 'bssa'),
      abiturient: getSemestersForTrack(store, 'abiturient'),
      personal: getSemestersForTrack(store, 'personal'),
    }),
    [store]
  );

  const allTrackMaterials = useMemo<Record<TrackMode, MaterialItem[]>>(
    () => ({
      bssa: [...DEFAULT_MATERIALS, ...(store.customMaterials || [])],
      abiturient: [...ABITURIENT_DEFAULT_MATERIALS, ...(store.abiturientCustomMaterials || [])],
      personal: [...(store.personalCustomMaterials || [])],
    }),
    [store.customMaterials, store.abiturientCustomMaterials, store.personalCustomMaterials]
  );

  const allTrackPdfs = useMemo<Record<TrackMode, PdfEntry[]>>(() => {
    const bssaPub = publishedPdfs.bssa || [];
    const bssaSeen = new Set(bssaPub.map((p) => p.id));
    const abitPub = publishedPdfs.abiturient || [];
    const abitSeen = new Set(abitPub.map((p) => p.id));
    const bssaSubs = new Set(allTrackSubjects.bssa.map((s) => s.key));
    const abitSubs = new Set(allTrackSubjects.abiturient.map((s) => s.key));
    const persSubs = new Set(allTrackSubjects.personal.map((s) => s.key));
    const personalSaved = store.personalDrivePdfs || [];
    const personalSavedIds = new Set(personalSaved.map((p) => p.id));
    const personalFromUploaded = uploadedPdfs.filter(
      (p) =>
        !personalSavedIds.has(p.id) &&
        p.subj !== 'library' &&
        (persSubs.has(p.subj) || (!bssaSubs.has(p.subj) && !abitSubs.has(p.subj)))
    );
    return {
      bssa: [...bssaPub, ...uploadedPdfs.filter((p) => !bssaSeen.has(p.id) && bssaSubs.has(p.subj))],
      abiturient: [...abitPub, ...uploadedPdfs.filter((p) => !abitSeen.has(p.id) && abitSubs.has(p.subj))],
      personal: [...personalSaved, ...personalFromUploaded],
    };
  }, [publishedPdfs, uploadedPdfs, store.personalDrivePdfs, allTrackSubjects]);

  const smartReviewAnalysis = useMemo(
    () =>
      SmartReviewGenerator.analyze(
        store,
        track,
        allSubjects,
        currentSubj,
        combinedMaterials
      ),
    [store, track, allSubjects, currentSubj, combinedMaterials]
  );

  const smartTargetNumsForSubj = useMemo(() => {
    const set = new Set<number>();
    if (!currentSubj) return set;
    Object.values(store.questionTelemetry || {}).forEach((e) => {
      if (e && e.track === track && e.subjKey === currentSubj && (e.wrongCount || 0) > 0) {
        set.add(e.num);
      }
    });
    return set;
  }, [store.questionTelemetry, track, currentSubj]);

  const smartOrderedNumsForSubj = useMemo(() => {
    if (!currentSubj) return undefined;
    if (
      smartReviewAnalysis.structuredPlan &&
      smartReviewAnalysis.structuredPlan.targetSubjKey === currentSubj
    ) {
      return smartReviewAnalysis.structuredPlan.orderedQuestionNums;
    }
    return smartReviewAnalysis.subjectHighRisk.map((item) => item.num);
  }, [currentSubj, smartReviewAnalysis]);

  const activeTreeSubj = topicTreeSubjKey || currentSubj;
  const activeTreeSubjMeta = useMemo(
    () => allSubjects.find((s) => s.key === activeTreeSubj) || currentSubjMeta,
    [allSubjects, activeTreeSubj, currentSubjMeta]
  );
  const activeTreeQuestions = useMemo(
    () => (activeTreeSubj ? getQuestionsForSubject(store, activeTreeSubj, track) : []),
    [store, activeTreeSubj, track]
  );
  const activeTreeMaterialsText = useMemo(() => {
    if (!activeTreeSubj) return '';
    const notes = combinedMaterials
      .filter((m) => m.subj === activeTreeSubj)
      .map((m) => `[${m.title}]\n${m.body.slice(0, 1800)}`)
      .join('\n\n');
    const pdfs = (allTrackPdfs[track] || [])
      .filter((p) => p.subj === activeTreeSubj)
      .map((p) => `PDF: ${p.name} (${p.folder || ''})`)
      .join('\n');
    return [notes, pdfs].filter(Boolean).join('\n\n').slice(0, 12000);
  }, [combinedMaterials, allTrackPdfs, track, activeTreeSubj]);

  const topicTreeTelemetry = useMemo(() => {
    const out: Record<string, { answered: number; correct: number }> = {};
    if (!activeTreeSubj) return out;
    Object.values(store.questionTelemetry || {}).forEach((e) => {
      if (e && e.track === track && e.subjKey === activeTreeSubj) {
        const answered = e.attempts || 0;
        const correct = Math.max(0, answered - (e.wrongCount || 0));
        out[String(e.num)] = { answered, correct };
      }
    });
    return out;
  }, [store.questionTelemetry, track, activeTreeSubj]);

  const deckFilterOptions = useMemo(
    () => ({
      bookmarkedNums: trackBookmarkedNums,
      smartTargetNums: smartTargetNumsForSubj,
      smartOrderedNums: smartOrderedNumsForSubj,
    }),
    [trackBookmarkedNums, smartTargetNumsForSubj, smartOrderedNumsForSubj]
  );

  // Helper to get or initialize deck state for a subject
  const deckKey = currentSubj ? `${track}:${currentSubj}` : '';

  const ensureDeck = useCallback(
    (subj: string, tr: TrackMode, semFilter: string): SubjectDeckState => {
      const k = `${tr}:${subj}`;
      const existing = deckMap[k];
      if (existing) return existing;
      const raw = getQuestionsForSubject(store, subj, tr);
      const meta = getAllSubjectsMeta(store, tr).find((s) => s.key === subj);
      const savedLocal = savedDecksRef.current[k];
      const savedCloud = store.savedTestProgress?.[k];
      let saved = savedLocal || savedCloud;
      if (savedLocal && savedCloud) {
        saved =
          (savedCloud.updatedAt || '') > (savedLocal.updatedAt || '')
            ? savedCloud
            : savedLocal;
      }
      return hydrateDeckFromSaved(raw, saved, subj, meta, semFilter, {
        bookmarkedNums: trackBookmarkedNums,
        smartTargetNums: smartTargetNumsForSubj,
        smartOrderedNums: smartOrderedNumsForSubj,
      });
    },
    [deckMap, store, trackBookmarkedNums, smartTargetNumsForSubj, smartOrderedNumsForSubj]
  );

  // Lazily initialize active deck in state when subject changes
  useEffect(() => {
    if (!currentSubj) return;
    const k = `${track}:${currentSubj}`;
    if (!deckMap[k]) {
      const created = ensureDeck(currentSubj, track, currentSemester);
      setDeckMap((prev) => ({ ...prev, [k]: created }));
    }
  }, [currentSubj, track, currentSemester, deckMap, ensureDeck]);

  // Persist active quiz progress whenever deckMap changes ("Continue where you left off")
  useEffect(() => {
    let changed = false;
    const nextMap = { ...savedDecksRef.current };
    Object.entries(deckMap).forEach(([k, state]) => {
      const sep = k.indexOf(':');
      if (sep <= 0) return;
      const tr = k.slice(0, sep) as TrackMode;
      const subjKey = k.slice(sep + 1);
      const serialized = serializeDeckProgress(tr, subjKey, state);
      const hasProgress =
        Object.keys(serialized.answersByNum).length > 0 ||
        serialized.currentIdx > 0 ||
        serialized.mode !== 'all' ||
        serialized.topic !== '__ALL__' ||
        Boolean(serialized.examYear) ||
        Boolean(serialized.examVariant) ||
        (serialized.taskKind && serialized.taskKind !== 'all');
      if (!hasProgress) return;
      const prev = nextMap[k];
      if (
        !prev ||
        prev.currentIdx !== serialized.currentIdx ||
        prev.mode !== serialized.mode ||
        prev.topic !== serialized.topic ||
        prev.examYear !== serialized.examYear ||
        prev.examVariant !== serialized.examVariant ||
        prev.taskKind !== serialized.taskKind ||
        (prev.weakNums?.length || 0) !== (serialized.weakNums?.length || 0) ||
        (prev.activeNums?.length || 0) !== (serialized.activeNums?.length || 0) ||
        JSON.stringify(prev.answersByNum || {}) !== JSON.stringify(serialized.answersByNum || {})
      ) {
        nextMap[k] = serialized;
        changed = true;
      }
    });
    if (changed) {
      savedDecksRef.current = nextMap;
      saveSavedDecksMap(nextMap);
    }
  }, [deckMap]);

  const activeDeckState = deckKey ? deckMap[deckKey] || ensureDeck(currentSubj, track, currentSemester) : null;

  const updateDeckState = useCallback(
    (subj: string, updater: (prev: SubjectDeckState) => SubjectDeckState) => {
      const k = `${track}:${subj}`;
      setDeckMap((prev) => {
        const base = prev[k] || ensureDeck(subj, track, currentSemester);
        return { ...prev, [k]: updater(base) };
      });
    },
    [track, currentSemester, ensureDeck]
  );

  // Re-apply filters ONLY when currentSemester explicitly changes on the same track & subject
  const prevFilterCtxRef = useRef({ track, currentSubj, currentSemester });
  useEffect(() => {
    const prevCtx = prevFilterCtxRef.current;
    prevFilterCtxRef.current = { track, currentSubj, currentSemester };
    if (!currentSubj) return;
    if (
      prevCtx.track !== track ||
      prevCtx.currentSubj !== currentSubj ||
      prevCtx.currentSemester === currentSemester
    ) {
      return;
    }
    const k = `${track}:${currentSubj}`;
    setDeckMap((prev) => {
      const base = prev[k];
      if (!base) return prev;
      const meta = allSubjects.find((s) => s.key === currentSubj);
      const filtered = filterDeck(base, currentSubj, meta, currentSemester, deckFilterOptions);
      return {
        ...prev,
        [k]: {
          ...base,
          activeDeck: filtered,
          currentIdx: 0,
        },
      };
    });
  }, [currentSemester, currentSubj, track, allSubjects, deckFilterOptions]);

  // Meme triggers (respects collapsed media player state — never auto-opens panel on answer)
  const playMemeFromPool = useCallback(
    (pool: string[], titleText: string, modeKey: 'right' | 'wrong' | 'any', openPanel = false) => {
      if (openPanel && !storeRef.current?.focusMode) {
        setMemeCardVisible(true);
      }
      setMemeTitle(titleText);
      setMemeReaction(modeKey === 'right' ? 'right' : modeKey === 'wrong' ? 'wrong' : null);
      if (!pool.length) {
        setCurrentMemeUrl('');
        return;
      }
      let idx = Math.floor(Math.random() * pool.length);
      if (pool.length > 1 && idx === lastMemeIdxRef.current[modeKey]) {
        idx = (idx + 1) % pool.length;
      }
      lastMemeIdxRef.current[modeKey] = idx;
      setCurrentMemeUrl(pool[idx]);
      setMemePlayNonce((n) => n + 1);
    },
    []
  );

  const triggerMeme = useCallback(
    (isGood: boolean) => {
      if (!allMemes.length) {
        setMemeReaction(isGood ? 'right' : 'wrong');
        setCurrentMemeUrl('');
        return;
      }
      const pool = isGood
        ? rightMemes.length
          ? rightMemes
          : allMemes
        : wrongMemes.length
        ? wrongMemes
        : allMemes;
      playMemeFromPool(
        pool,
        isGood ? 'სწორია!' : 'არასწორია / რთული',
        isGood ? 'right' : 'wrong',
        false
      );
    },
    [allMemes, rightMemes, wrongMemes, playMemeFromPool]
  );

  // Telemetry recording (including per-question weak-topic analytics & persistent Mistake Bank)
  const recordAnswerTelemetry = useCallback(
    (
      subj: string,
      isCorrectOrEasy: boolean,
      elapsedSec: number,
      questionItem?: QuestionItem,
      mistakeInfo?: {
        userAnswer?: string | null;
        correctAnswer?: string;
        rating?: 'wrong' | 'hard' | 'right';
      }
    ) => {
      const safeSec = Math.max(0.2, Math.min(elapsedSec, 600));
      const day = todayKey();
      const nowIso = new Date().toISOString();
      const prevSubj = store.bySubject[subj] || {
        answered: 0,
        correct: 0,
        wrongOrHard: 0,
        totalTimeSec: 0,
      };
      const prevDay = store.daily[day] || { answered: 0, correct: 0, timeSec: 0 };

      // Update daily streak if studying on a new day
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      let nextStreak = store.streakDays || 0;
      if (store.lastStudyDate !== day) {
        nextStreak = store.lastStudyDate === yesterday ? nextStreak + 1 : 1;
      }

      const prevTelemetry = store.questionTelemetry || {};
      let nextTelemetry = prevTelemetry;
      let nextMistakeBank = store.mistakeBank || [];
      const activeDeckForSubj = deckMap[`${track}:${subj}`];
      const resolvedYearRaw = questionItem?.year ?? activeDeckForSubj?.examYear ?? undefined;
      const resolvedYear =
        typeof resolvedYearRaw === 'number' && Number.isFinite(resolvedYearRaw)
          ? resolvedYearRaw
          : undefined;
      const resolvedVariant =
        questionItem?.variant || activeDeckForSubj?.examVariant || undefined;

      if (questionItem) {
        const qKey = questionCompositeKey(track, subj, questionItem.num);
        const existingQ = prevTelemetry[qKey];
        const nextEntry: QuestionTelemetryEntry = {
          key: qKey,
          track,
          subjKey: subj,
          num: questionItem.num,
          topic: questionItem.topic || existingQ?.topic,
          year: resolvedYear ?? existingQ?.year,
          variant: resolvedVariant || existingQ?.variant,
          question: (questionItem.question || '').slice(0, 140),
          attempts: (existingQ?.attempts || 0) + 1,
          wrongCount: (existingQ?.wrongCount || 0) + (isCorrectOrEasy ? 0 : 1),
          totalTimeSec: (existingQ?.totalTimeSec || 0) + safeSec,
          lastAnsweredAt: nowIso,
          lastWrongAt: !isCorrectOrEasy ? nowIso : existingQ?.lastWrongAt,
        };
        nextTelemetry = { ...prevTelemetry, [qKey]: nextEntry };

        const mistakeId = `${track}:${subj}:${questionItem.num}`;
        if (!isCorrectOrEasy) {
          const newRecord: MistakeRecord = {
            id: mistakeId,
            questionNum: questionItem.num,
            questionText: questionItem.question,
            subjectKey: subj,
            track,
            userAnswer: mistakeInfo?.userAnswer ?? null,
            correctAnswer:
              mistakeInfo?.correctAnswer ??
              questionItem.correct_answer ??
              questionItem.correctText ??
              questionItem.answer ??
              '',
            rating: mistakeInfo?.rating ?? 'wrong',
            timestamp: Date.now(),
            resolved: false,
            topic: questionItem.topic,
          };
          const existsIdx = nextMistakeBank.findIndex((m) => m.id === mistakeId);
          if (existsIdx >= 0) {
            nextMistakeBank = nextMistakeBank.map((m, i) => (i === existsIdx ? newRecord : m));
          } else {
            nextMistakeBank = [newRecord, ...nextMistakeBank].slice(0, 500);
          }
        } else if (nextMistakeBank.some((m) => m.id === mistakeId && !m.resolved)) {
          nextMistakeBank = nextMistakeBank.map((m) =>
            m.id === mistakeId ? { ...m, resolved: true } : m
          );
        }
      }

      let nextAbitYearStats = store.abiturientYearStats || {};
      if (track === 'abiturient' && resolvedYear) {
        const yearKey = String(resolvedYear);
        const prevYearMap = nextAbitYearStats[yearKey] || {};
        const prevYearSubj: SubjectStats = prevYearMap[subj] || {
          answered: 0,
          correct: 0,
          wrongOrHard: 0,
          totalTimeSec: 0,
        };
        nextAbitYearStats = {
          ...nextAbitYearStats,
          [yearKey]: {
            ...prevYearMap,
            [subj]: {
              answered: prevYearSubj.answered + 1,
              correct: prevYearSubj.correct + (isCorrectOrEasy ? 1 : 0),
              wrongOrHard: prevYearSubj.wrongOrHard + (isCorrectOrEasy ? 0 : 1),
              totalTimeSec: prevYearSubj.totalTimeSec + safeSec,
            },
          },
        };
      }

      const nextStore: PlatformStore = {
        ...store,
        xpPoints: (store.xpPoints || 0) + (isCorrectOrEasy ? 10 : 3),
        streakDays: nextStreak,
        lastStudyDate: day,
        questionTelemetry: nextTelemetry,
        mistakeBank: nextMistakeBank,
        abiturientYearStats: nextAbitYearStats,
        savedTestProgress: savedDecksRef.current,
        allTime: {
          answered: store.allTime.answered + 1,
          correct: store.allTime.correct + (isCorrectOrEasy ? 1 : 0),
          wrongOrHard: store.allTime.wrongOrHard + (isCorrectOrEasy ? 0 : 1),
          totalTimeSec: store.allTime.totalTimeSec + safeSec,
        },
        bySubject: {
          ...store.bySubject,
          [subj]: {
            answered: prevSubj.answered + 1,
            correct: prevSubj.correct + (isCorrectOrEasy ? 1 : 0),
            wrongOrHard: prevSubj.wrongOrHard + (isCorrectOrEasy ? 0 : 1),
            totalTimeSec: prevSubj.totalTimeSec + safeSec,
          },
        },
        daily: {
          ...store.daily,
          [day]: {
            answered: prevDay.answered + 1,
            correct: prevDay.correct + (isCorrectOrEasy ? 1 : 0),
            timeSec: prevDay.timeSec + safeSec,
          },
        },
      };
      saveStore(nextStore);
    },
    [store, saveStore, track, deckMap]
  );

  const selectOption = useCallback(
    (chosen: string) => {
      if (!currentSubj || !activeDeckState) return;
      const item = activeDeckState.activeDeck[activeDeckState.currentIdx];
      if (!item || item.selected !== null) return;

      const elapsed = (Date.now() - questionStartTimeRef.current) / 1000;
      const ok = chosen === item.correct_answer;

      updateDeckState(currentSubj, (prev) => {
        const nextWeak = new Set(prev.weakNums);
        if (ok) nextWeak.delete(item.num);
        else nextWeak.add(item.num);

        const nextActive = prev.activeDeck.map((q, idx) =>
          idx === prev.currentIdx ? { ...q, selected: chosen, timeSec: elapsed } : q
        );
        const nextAll = prev.allDeck.map((q) =>
          q.num === item.num ? { ...q, selected: chosen, timeSec: elapsed } : q
        );
        return { ...prev, activeDeck: nextActive, allDeck: nextAll, weakNums: nextWeak };
      });

      recordAnswerTelemetry(currentSubj, ok, elapsed, item, {
        userAnswer: chosen,
        correctAnswer: item.correct_answer,
        rating: ok ? 'right' : 'wrong',
      });
      triggerMeme(ok);
      if (ok) {
        fireCelebration('answer');
      }

      const isLastQuestion =
        activeDeckState.activeDeck.length > 0 &&
        activeDeckState.currentIdx >= activeDeckState.activeDeck.length - 1;

      if (isLastQuestion) {
        setTimeout(() => {
          setMissionPassedOpen(true);
        }, 420);
      } else if (autoNext && ok) {
        setTimeout(() => {
          updateDeckState(currentSubj, (prev) => {
            if (prev.currentIdx < prev.activeDeck.length - 1) {
              questionStartTimeRef.current = Date.now();
              return { ...prev, currentIdx: prev.currentIdx + 1 };
            }
            return prev;
          });
        }, 650);
      }
    },
    [currentSubj, activeDeckState, autoNext, updateDeckState, recordAnswerTelemetry, triggerMeme, fireCelebration]
  );

  const revealTicketAnswer = useCallback(() => {
    if (!currentSubj || currentSubjMeta?.type !== 'ticket') return;
    updateDeckState(currentSubj, (prev) => ({
      ...prev,
      activeDeck: prev.activeDeck.map((q, idx) =>
        idx === prev.currentIdx ? { ...q, revealed: true } : q
      ),
    }));
  }, [currentSubj, currentSubjMeta, updateDeckState]);

  const gradeTicket = useCallback(
    (ratingVal: 'wrong' | 'hard' | 'right') => {
      if (!currentSubj || !activeDeckState || currentSubjMeta?.type !== 'ticket') return;
      const item = activeDeckState.activeDeck[activeDeckState.currentIdx];
      if (!item) return;

      const elapsed =
        typeof item.timeSec === 'number'
          ? item.timeSec
          : (Date.now() - questionStartTimeRef.current) / 1000;
      const isGood = ratingVal === 'right';

      updateDeckState(currentSubj, (prev) => {
        const nextWeak = new Set(prev.weakNums);
        if (isGood) nextWeak.delete(item.num);
        else nextWeak.add(item.num);

        const nextActive = prev.activeDeck.map((q, idx) =>
          idx === prev.currentIdx
            ? { ...q, timeSec: elapsed, revealed: true, rating: ratingVal }
            : q
        );
        const nextAll = prev.allDeck.map((q) =>
          q.num === item.num
            ? { ...q, timeSec: elapsed, revealed: true, rating: ratingVal }
            : q
        );
        return { ...prev, activeDeck: nextActive, allDeck: nextAll, weakNums: nextWeak };
      });

      recordAnswerTelemetry(currentSubj, isGood, elapsed, item, {
        correctAnswer: item.answer,
        rating: ratingVal,
      });
      triggerMeme(isGood);
      if (isGood) {
        fireCelebration('answer');
      }
      if (
        activeDeckState.activeDeck.length > 0 &&
        activeDeckState.currentIdx >= activeDeckState.activeDeck.length - 1
      ) {
        setTimeout(() => {
          setMissionPassedOpen(true);
        }, 420);
      }
    },
    [currentSubj, activeDeckState, currentSubjMeta, updateDeckState, recordAnswerTelemetry, triggerMeme, fireCelebration]
  );

  const submitTextEdit = useCallback(
    (draftRaw: string) => {
      if (!currentSubj || !activeDeckState) return;
      const item = activeDeckState.activeDeck[activeDeckState.currentIdx];
      if (!item || item.textEditSubmitted) return;
      const cleanDraft = draftRaw.trim();
      if (!cleanDraft) return;

      const diffRes = compareEditedText(
        item.incorrectText || '',
        cleanDraft,
        item.correctText || item.correct_answer || ''
      );
      const elapsed = (Date.now() - questionStartTimeRef.current) / 1000;
      const ok = diffRes.accuracyPct >= 85;
      const markerVal = `__TEXT_EDIT_${diffRes.accuracyPct}%__`;

      updateDeckState(currentSubj, (prev) => {
        const nextWeak = new Set(prev.weakNums);
        if (ok) nextWeak.delete(item.num);
        else nextWeak.add(item.num);

        const patchQ = (q: DeckQuestion): DeckQuestion => ({
          ...q,
          selected: markerVal,
          timeSec: elapsed,
          editedTextDraft: cleanDraft,
          textEditSubmitted: true,
          textEditScorePct: diffRes.accuracyPct,
        });

        return {
          ...prev,
          activeDeck: prev.activeDeck.map((q, idx) => (idx === prev.currentIdx ? patchQ(q) : q)),
          allDeck: prev.allDeck.map((q) => (q.num === item.num ? patchQ(q) : q)),
          weakNums: nextWeak,
        };
      });

      recordAnswerTelemetry(currentSubj, ok, elapsed, item, {
        userAnswer: cleanDraft,
        correctAnswer: item.correctText || item.correct_answer,
        rating: ok ? 'right' : 'wrong',
      });
      triggerMeme(ok);
      if (ok) {
        fireCelebration('answer');
      }
      if (
        activeDeckState.activeDeck.length > 0 &&
        activeDeckState.currentIdx >= activeDeckState.activeDeck.length - 1
      ) {
        setTimeout(() => {
          setMissionPassedOpen(true);
        }, 420);
      }
    },
    [currentSubj, activeDeckState, updateDeckState, recordAnswerTelemetry, triggerMeme, fireCelebration]
  );

  const handleToggleLanguage = useCallback(() => {
    saveStore({
      ...store,
      language: (store.language || 'ka') === 'en' ? 'ka' : 'en',
    });
  }, [store, saveStore]);

  const handleRestartCurrentTest = useCallback(() => {
    if (!currentSubj) return;
    const k = `${track}:${currentSubj}`;
    if (savedDecksRef.current[k]) {
      const nextSaved = { ...savedDecksRef.current };
      delete nextSaved[k];
      savedDecksRef.current = nextSaved;
      saveSavedDecksMap(nextSaved);
    }
    if (store.savedTestProgress?.[k]) {
      const nextSavedStore = { ...store.savedTestProgress };
      delete nextSavedStore[k];
      saveStore({ ...store, savedTestProgress: nextSavedStore });
    }
    updateDeckState(currentSubj, (p) => {
      const resetQ = (q: DeckQuestion): DeckQuestion => ({
        ...q,
        selected: null,
        revealed: false,
        rating: null,
        timeSec: null,
        editedTextDraft: undefined,
        textEditSubmitted: false,
        textEditScorePct: undefined,
      });
      return {
        ...p,
        allDeck: p.allDeck.map(resetQ),
        activeDeck: p.activeDeck.map(resetQ),
        currentIdx: 0,
      };
    });
    setTextEditDraft('');
    setMissionPassedOpen(false);
    questionStartTimeRef.current = Date.now();
  }, [currentSubj, track, store, saveStore, updateDeckState]);

  const handleChooseNewSubject = useCallback(() => {
    setMissionPassedOpen(false);
    setExamSimActive(false);
    setActiveView('quiz');
    if (track === 'abiturient') {
      setAbiturientHubStep(true);
    } else {
      setTimeout(() => {
        quizCatalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }, [track]);

  const retryTextEdit = useCallback(() => {
    if (!currentSubj || !activeDeckState) return;
    const item = activeDeckState.activeDeck[activeDeckState.currentIdx];
    if (!item) return;
    questionStartTimeRef.current = Date.now();
    updateDeckState(currentSubj, (prev) => ({
      ...prev,
      activeDeck: prev.activeDeck.map((q, idx) =>
        idx === prev.currentIdx
          ? { ...q, selected: null, textEditSubmitted: false, textEditScorePct: undefined }
          : q
      ),
      allDeck: prev.allDeck.map((q) =>
        q.num === item.num
          ? { ...q, selected: null, textEditSubmitted: false, textEditScorePct: undefined }
          : q
      ),
    }));
  }, [currentSubj, activeDeckState, updateDeckState]);

  // Global Screenshot (Alt+S / Ctrl+Shift+S), Gemini AI (Alt+G) & Compact Calculator (Alt+C) shortcuts
  useEffect(() => {
    const onGlobalShortcut = (e: KeyboardEvent) => {
      const isAltS = e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyS';
      const isCtrlShiftS = (e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.code === 'KeyS';
      if (isAltS || isCtrlShiftS) {
        e.preventDefault();
        handleTriggerScreenshot('app');
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyG' && !showWelcome) {
        e.preventDefault();
        setGeminiOpen((v) => !v);
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyC' && !showWelcome) {
        e.preventDefault();
        setCompactCalcOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onGlobalShortcut);
    return () => window.removeEventListener('keydown', onGlobalShortcut);
  }, [handleTriggerScreenshot, showWelcome]);

  // Keyboard shortcuts (1-4, S, ArrowLeft/ArrowRight)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (addSemesterOpen && e.key === 'Escape') {
        setAddSemesterOpen(false);
        return;
      }
      if (
        paramsOpen ||
        authModalOpen ||
        chatOpen ||
        geminiOpen ||
        addSemesterOpen ||
        friendsOpen ||
        aiGenOpen ||
        compactCalcOpen ||
        examSimActive
      )
        return;
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      if (
        activeView !== 'quiz' ||
        (track === 'abiturient' && abiturientHubStep) ||
        !currentSubj ||
        !activeDeckState
      )
        return;
      const item = activeDeckState.activeDeck[activeDeckState.currentIdx];
      if (!item) return;

      if (currentSubjMeta?.type === 'ticket') {
        if (
          e.key.toLowerCase() === 's' &&
          !e.altKey &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.shiftKey
        )
          revealTicketAnswer();
        else if (e.key === '1' && item.revealed) gradeTicket('wrong');
        else if (e.key === '2' && item.revealed) gradeTicket('hard');
        else if (e.key === '3' && item.revealed) gradeTicket('right');
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (item.options && item.options[idx] !== undefined && item.selected === null) {
          selectOption(item.options[idx]);
        }
      }

      if (e.key === 'ArrowRight') {
        if (activeDeckState.currentIdx < activeDeckState.activeDeck.length - 1) {
          questionStartTimeRef.current = Date.now();
          updateDeckState(currentSubj, (p) => ({ ...p, currentIdx: p.currentIdx + 1 }));
        }
      } else if (e.key === 'ArrowLeft') {
        if (activeDeckState.currentIdx > 0) {
          questionStartTimeRef.current = Date.now();
          updateDeckState(currentSubj, (p) => ({ ...p, currentIdx: p.currentIdx - 1 }));
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [
    paramsOpen,
    authModalOpen,
    chatOpen,
    geminiOpen,
    addSemesterOpen,
    friendsOpen,
    aiGenOpen,
    compactCalcOpen,
    examSimActive,
    activeView,
    track,
    abiturientHubStep,
    currentSubj,
    currentSubjMeta,
    activeDeckState,
    revealTicketAnswer,
    gradeTicket,
    selectOption,
    updateDeckState,
  ]);

  // Handlers for profile & auth
  const handleSaveName = async (newName: string) => {
    persistProfile({ ...profile, name: newName });
    if (sbClient && me) {
      await sbClient.auth.updateUser({ data: { name: newName } });
    }
  };

  const handleUpdateAvatar = async (dataUrl: string) => {
    persistProfile({ ...profile, avatarUrl: dataUrl });
    if (sbClient && me) {
      try {
        await sbClient.auth.updateUser({ data: { avatar_url: dataUrl } });
      } catch {
        // ignore if metadata size restricted
      }
    }
  };

  const handleSaveUniversityFaculty = useCallback(
    async (meta: {
      universityId: string;
      universityName: string;
      facultyId: string;
      facultyName: string;
    }) => {
      persistProfile({
        ...profile,
        universityId: meta.universityId,
        universityName: meta.universityName,
        facultyId: meta.facultyId,
        facultyName: meta.facultyName,
      });
      if (sbClient && me) {
        try {
          await sbClient.auth.updateUser({
            data: {
              university_id: meta.universityId,
              university_name: meta.universityName,
              faculty_id: meta.facultyId,
              faculty_name: meta.facultyName,
            },
          });
        } catch {
          // ignore metadata error
        }
      }
    },
    [profile, persistProfile, sbClient, me]
  );

  const handleSaveUniversityCatalog = useCallback(
    async (patch: UniversityCatalogPatch) => {
      if (!isAdmin) return;
      const nextStore: PlatformStore = {
        ...store,
        universityCatalog: patch,
      };
      saveStore(nextStore);
      await handlePublishGlobalCurriculum(nextStore);
    },
    [isAdmin, store, saveStore, handlePublishGlobalCurriculum]
  );

  const handleSaveSubjectExamVariants = useCallback(
    (subjKey: string, groups: SubjectExamVariantGroup[]) => {
      if (!isAdmin) return;
      const nextStore: PlatformStore = {
        ...store,
        abiturientExamVariants: {
          ...(store.abiturientExamVariants || {}),
          [subjKey]: groups,
        },
      };
      saveStore(nextStore);
      void handlePublishGlobalCurriculum(nextStore);
    },
    [isAdmin, store, saveStore, handlePublishGlobalCurriculum]
  );

  const handleBssaAuthenticated = useCallback(
    (user: BssaUser, token: string) => {
      const resolvedRole = user.role === 'admin' || user.isAdmin ? 'admin' : 'student';
      const normalized: BssaUser = {
        ...user,
        role: resolvedRole,
        isAdmin: resolvedRole === 'admin',
      };
      setAuthToken(token);
      setBssaUser(normalized);
      setBssaToken(token);
      persistProfile({
        ...profile,
        name: normalized.name || profile.name,
        email: normalized.email || profile.email,
      });
    },
    [profile, persistProfile]
  );

  const handleAdminLogin = useCallback(
    async (passcode: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiFetch('/api/auth/admin/passcode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode, uid: clientUid }),
        });
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) {
          return {
            ok: false,
            error: `სერვერმა HTML/არასწორი პასუხი დააბრუნა (${res.status}). შეამოწმეთ Cloudflare Pages-ზე functions/api და API URL პარამეტრები.`,
          };
        }
        const data = await res.json();
        if (!res.ok || !data?.user) {
          return { ok: false, error: data?.error || 'დეველოპერის კოდი არასწორია.' };
        }
        handleBssaAuthenticated(
          { ...(data.user as BssaUser), role: 'admin', isAdmin: true },
          String(data.token || '')
        );
        return { ok: true };
      } catch {
        return { ok: false, error: 'სერვერთან დაკავშირება ვერ მოხერხდა.' };
      }
    },
    [clientUid, handleBssaAuthenticated]
  );

  const handleBssaLogout = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (bssaToken) headers.Authorization = `Bearer ${bssaToken}`;
      await apiFetch('/api/auth/bssa/logout', {
        method: 'POST',
        headers,
      });
    } catch {
      // ignore
    }
    setAuthToken('');
    setBssaUser(null);
    setBssaToken('');
    setExamSimActive(false);
    setAiGenOpen(false);
    if (!me) {
      try {
        localStorage.removeItem(PROFILE_STORAGE_KEY);
        sessionStorage.removeItem('ep_entered_v1');
      } catch {
        // ignore
      }
      setProfile({ name: 'სტუდენტი', email: '', avatarUrl: '' });
      setParamsOpen(false);
      setChatOpen(false);
      setFriendsOpen(false);
      setGeminiOpen(false);
      setAuthModalOpen(false);
      setActiveView('dashboard');
      setShowWelcome(true);
      try {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      } catch {
        // ignore
      }
    }
  }, [bssaToken, me]);

  const handleLogout = async () => {
    if (sbClient) {
      try {
        await sbClient.auth.signOut({ scope: 'local' });
      } catch {
        // ignore signOut failure
      }
    }
    try {
      Object.keys(localStorage).forEach((k) => {
        if (/^(sb-|supabase\.auth)/i.test(k) || k.includes('auth-token')) {
          localStorage.removeItem(k);
        }
      });
      localStorage.removeItem(LS_UID);
      localStorage.removeItem(PROFILE_STORAGE_KEY);
    } catch {
      // ignore
    }
    try {
      Object.keys(sessionStorage).forEach((k) => {
        if (
          /^(sb-|supabase\.auth)/i.test(k) ||
          k.includes('auth-token') ||
          k === 'bssa_session_token' ||
          k === 'ep_entered_v1'
        ) {
          sessionStorage.removeItem(k);
        }
      });
    } catch {
      // ignore
    }
    setMe(null);
    cloudReadyRef.current = false;
    setCloudStatus('ლოკალური რეჟიმი');
    setProfile({ name: 'სტუდენტი', email: '', avatarUrl: '' });
    setUploadedPdfs([]);
    setServerFriendsCount(null);
    setDmUnreadCount(0);
    setUnreadChat(0);
    setParamsOpen(false);
    setChatOpen(false);
    setFriendsOpen(false);
    setGeminiOpen(false);
    setAuthModalOpen(false);
    setActiveView('dashboard');
    await handleBssaLogout();
    setShowWelcome(true);
    try {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      // ignore
    }
  };

  // Track switch (BSSA vs Abiturient vs Personal) — preserves current active view & recent saved subject
  const handleSelectTrack = (nextTrack: TrackMode) => {
    setTrack(nextTrack);
    setCurrentSemester('__ALL__');
    const nextSubs = getAllSubjectsMeta(store, nextTrack);
    const recentSaved = Object.values(savedDecksRef.current)
      .filter((d) => d.track === nextTrack && nextSubs.some((s) => s.key === d.subjKey))
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))[0];
    setCurrentSubj(recentSaved?.subjKey || nextSubs[0]?.key || '');
    if (activeView === 'personal_builder' && nextTrack !== 'personal') {
      setActiveView(isAdmin ? 'builder' : 'quiz');
    } else if (activeView === 'builder' && nextTrack === 'personal') {
      setActiveView('personal_builder');
    }
    if (activeView === 'quiz') {
      setExamSimActive(false);
      setAbiturientHubStep(nextTrack === 'abiturient');
    } else {
      setAbiturientHubStep(nextTrack === 'abiturient');
    }
    questionStartTimeRef.current = Date.now();
  };

  // PC HUD Keyboard Shortcuts: Q/E (prev/next main tab), F1/F2 (prev/next track)
  useEffect(() => {
    const onHudKeys = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || showWelcome || store.focusMode) return;
      if (
        paramsOpen ||
        authModalOpen ||
        chatOpen ||
        geminiOpen ||
        addSemesterOpen ||
        friendsOpen ||
        aiGenOpen ||
        compactCalcOpen ||
        examSimActive
      ) {
        return;
      }
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = (activeEl?.tagName || '').toUpperCase();
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || activeEl?.isContentEditable) return;

      if (e.code === 'KeyQ' || e.code === 'KeyE') {
        const hiddenSet = new Set(effectiveSiteConfig.hiddenViews || []);
        const navOrder: MainView[] = (
          ['dashboard', 'quiz', 'formulas', 'materials', 'personal_builder', ...(isAdmin ? (['builder'] as MainView[]) : [])] as MainView[]
        ).filter((v) => v === 'dashboard' || !hiddenSet.has(v));
        if (navOrder.length > 1) {
          e.preventDefault();
          const curIdx = navOrder.indexOf(activeView);
          const base = curIdx >= 0 ? curIdx : 0;
          const dir = e.code === 'KeyQ' ? -1 : 1;
          navigateOrToggleView(navOrder[(base + dir + navOrder.length) % navOrder.length], true);
        }
        return;
      }

      if (e.key === 'F1' || e.key === 'F2') {
        e.preventDefault();
        const order: TrackMode[] = ['abiturient', 'bssa', 'personal'];
        const idx = order.indexOf(track);
        const nextIdx = e.key === 'F1' ? (idx + 2) % order.length : (idx + 1) % order.length;
        handleSelectTrack(order[nextIdx]);
      }
    };
    window.addEventListener('keydown', onHudKeys);
    return () => window.removeEventListener('keydown', onHudKeys);
  });

  // Semesters & Subjects CRUD (Developer for BSSA/Abiturient; Any user in Personal track)
  const handleCreateSemesterDirect = (semName: string) => {
    if (!canManageContent) return;
    const val = semName.trim();
    if (!val) return;
    const nextStore = { ...store };
    if (track === 'abiturient') {
      const list = [...(nextStore.abiturientSemesters || ['ძირითადი საგნები'])];
      if (!list.includes(val)) list.push(val);
      nextStore.abiturientSemesters = list;
    } else if (track === 'personal') {
      const list = [...(nextStore.personalSemesters || ['პირადი'])];
      if (!list.includes(val)) list.push(val);
      nextStore.personalSemesters = list;
    } else {
      const list = [...nextStore.semesters];
      if (!list.includes(val)) list.push(val);
      nextStore.semesters = list;
    }
    saveStore(nextStore);
    if (isAdmin && (track === 'bssa' || track === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
    setCurrentSemester(val);
  };

  const handleAddSemester = () => {
    if (!canManageContent) return;
    const val = newSemesterInput.trim();
    if (!val) return;
    handleCreateSemesterDirect(val);
    setNewSemesterInput('');
    setAddSemesterOpen(false);
  };

  const handleDeleteSemester = (semName: string) => {
    if (!canManageContent) return;
    if (semesters.length <= 1) return;
    const remaining = semesters.filter((s) => s !== semName);
    const fallbackSem = remaining[0];
    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));

    if (track === 'abiturient') {
      nextStore.abiturientSemesters = remaining;
      Object.keys(nextStore.abiturientCustomSubjects || {}).forEach((k) => {
        if (nextStore.abiturientCustomSubjects![k].semester === semName) {
          nextStore.abiturientCustomSubjects![k].semester = fallbackSem;
        }
      });
      Object.keys(nextStore.abiturientSubjectMetaOverrides || {}).forEach((k) => {
        if (nextStore.abiturientSubjectMetaOverrides![k].semester === semName) {
          nextStore.abiturientSubjectMetaOverrides![k].semester = fallbackSem;
        }
      });
      Object.keys(nextStore.abiturientCustomQuestions || {}).forEach((k) => {
        (nextStore.abiturientCustomQuestions![k] || []).forEach((q) => {
          if (q.semester === semName) q.semester = fallbackSem;
        });
      });
      (nextStore.abiturientCustomMaterials || []).forEach((m) => {
        if (m.semester === semName) m.semester = fallbackSem;
      });
    } else if (track === 'personal') {
      nextStore.personalSemesters = remaining;
      Object.keys(nextStore.personalCustomSubjects || {}).forEach((k) => {
        if (nextStore.personalCustomSubjects![k].semester === semName) {
          nextStore.personalCustomSubjects![k].semester = fallbackSem;
        }
      });
      Object.keys(nextStore.personalSubjectMetaOverrides || {}).forEach((k) => {
        if (nextStore.personalSubjectMetaOverrides![k].semester === semName) {
          nextStore.personalSubjectMetaOverrides![k].semester = fallbackSem;
        }
      });
      Object.keys(nextStore.personalCustomQuestions || {}).forEach((k) => {
        (nextStore.personalCustomQuestions![k] || []).forEach((q) => {
          if (q.semester === semName) q.semester = fallbackSem;
        });
      });
      (nextStore.personalCustomMaterials || []).forEach((m) => {
        if (m.semester === semName) m.semester = fallbackSem;
      });
    } else {
      nextStore.semesters = remaining;
      Object.keys(nextStore.customSubjects || {}).forEach((k) => {
        if (nextStore.customSubjects[k].semester === semName) {
          nextStore.customSubjects[k].semester = fallbackSem;
        }
      });
      Object.keys(nextStore.subjectMetaOverrides || {}).forEach((k) => {
        if (nextStore.subjectMetaOverrides[k].semester === semName) {
          nextStore.subjectMetaOverrides[k].semester = fallbackSem;
        }
      });
      Object.keys(nextStore.customQuestions || {}).forEach((k) => {
        (nextStore.customQuestions[k] || []).forEach((q) => {
          if (q.semester === semName) q.semester = fallbackSem;
        });
      });
      (nextStore.customMaterials || []).forEach((m) => {
        if (m.semester === semName) m.semester = fallbackSem;
      });
    }

    if (currentSemester === semName) setCurrentSemester('__ALL__');
    saveStore(nextStore);
    if (isAdmin && (track === 'bssa' || track === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
  };

  const handleUpdateSubjectStyle = (subjKey: string, tag: string, color: string, sem: string) => {
    if (!canManageContent) return;
    const meta = allSubjects.find((s) => s.key === subjKey);
    if (!meta) return;
    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
    if (track === 'abiturient') {
      if (meta.builtin) {
        nextStore.abiturientSubjectMetaOverrides = {
          ...(nextStore.abiturientSubjectMetaOverrides || {}),
          [subjKey]: {
            ...((nextStore.abiturientSubjectMetaOverrides || {})[subjKey] || {}),
            tag,
            color,
            semester: sem,
          },
        };
      } else if (nextStore.abiturientCustomSubjects?.[subjKey]) {
        nextStore.abiturientCustomSubjects[subjKey].tag = tag;
        nextStore.abiturientCustomSubjects[subjKey].color = color;
        nextStore.abiturientCustomSubjects[subjKey].semester = sem;
      }
    } else if (track === 'personal') {
      if (nextStore.personalCustomSubjects?.[subjKey]) {
        nextStore.personalCustomSubjects[subjKey].tag = tag;
        nextStore.personalCustomSubjects[subjKey].color = color;
        nextStore.personalCustomSubjects[subjKey].semester = sem;
      }
    } else {
      if (meta.builtin) {
        nextStore.subjectMetaOverrides = {
          ...nextStore.subjectMetaOverrides,
          [subjKey]: {
            ...(nextStore.subjectMetaOverrides[subjKey] || {}),
            tag,
            color,
            semester: sem,
          },
        };
      } else if (nextStore.customSubjects[subjKey]) {
        nextStore.customSubjects[subjKey].tag = tag;
        nextStore.customSubjects[subjKey].color = color;
        nextStore.customSubjects[subjKey].semester = sem;
      }
    }
    saveStore(nextStore);
    if (isAdmin && (track === 'bssa' || track === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
  };

  const handleDeleteSubject = (subjKey: string) => {
    if (!canManageContent) return;
    const meta = allSubjects.find((s) => s.key === subjKey);
    if (!meta) return;
    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
    if (track === 'abiturient') {
      if (meta.builtin) {
        const del = nextStore.abiturientDeletedBuiltinSubjects || [];
        if (!del.includes(subjKey)) del.push(subjKey);
        nextStore.abiturientDeletedBuiltinSubjects = del;
      } else {
        delete nextStore.abiturientCustomSubjects?.[subjKey];
        delete nextStore.abiturientCustomQuestions?.[subjKey];
      }
    } else if (track === 'personal') {
      delete nextStore.personalCustomSubjects?.[subjKey];
      delete nextStore.personalCustomQuestions?.[subjKey];
    } else {
      if (meta.builtin) {
        if (!nextStore.deletedBuiltinSubjects.includes(subjKey)) {
          nextStore.deletedBuiltinSubjects.push(subjKey);
        }
      } else {
        delete nextStore.customSubjects[subjKey];
        delete nextStore.customQuestions[subjKey];
      }
    }
    setDeckMap((prev) => {
      const copy = { ...prev };
      delete copy[`${track}:${subjKey}`];
      return copy;
    });
    saveStore(nextStore);
    if (isAdmin && (track === 'bssa' || track === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
  };

  const handleCreateSubject = (
    name: string,
    semester: string,
    type: SubjectType,
    tag: string,
    color: string,
    icon: string = 'book'
  ) => {
    if (!canManageContent) return;
    const key = 'subj_' + Date.now();
    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
    if (track === 'abiturient') {
      nextStore.abiturientCustomSubjects = {
        ...(nextStore.abiturientCustomSubjects || {}),
        [key]: { name, icon, semester, type, tag, color, track: 'abiturient' },
      };
      nextStore.abiturientCustomQuestions = {
        ...(nextStore.abiturientCustomQuestions || {}),
        [key]: [],
      };
    } else if (track === 'personal') {
      nextStore.personalCustomSubjects = {
        ...(nextStore.personalCustomSubjects || {}),
        [key]: { name, icon: icon || 'folder', semester, type, tag, color, track: 'personal' },
      };
      nextStore.personalCustomQuestions = {
        ...(nextStore.personalCustomQuestions || {}),
        [key]: [],
      };
    } else {
      nextStore.customSubjects[key] = { name, icon, semester, type, tag, color, track: 'bssa' };
      nextStore.customQuestions[key] = [];
    }
    if (!nextStore.bySubject[key]) {
      nextStore.bySubject[key] = { answered: 0, correct: 0, wrongOrHard: 0, totalTimeSec: 0 };
    }
    saveStore(nextStore);
    if (isAdmin && (track === 'bssa' || track === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
    if (currentSemester !== '__ALL__' && currentSemester !== semester) {
      setCurrentSemester(semester);
    }
    setCurrentSubj(key);
  };

  const handleSaveQuestion = (
    subjKey: string,
    semester: string,
    q: Omit<QuestionItem, 'num'>
  ): number => {
    if (!canManageContent) return 0;
    const existing = getQuestionsForSubject(store, subjKey, track);
    const nextNum = existing.reduce((m, x) => Math.max(m, x.num || 0), 0) + 1;
    const newItem: QuestionItem = { ...q, num: nextNum, semester };

    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
    if (track === 'abiturient') {
      if (!nextStore.abiturientCustomQuestions) nextStore.abiturientCustomQuestions = {};
      if (!nextStore.abiturientCustomQuestions[subjKey]) {
        nextStore.abiturientCustomQuestions[subjKey] = [];
      }
      nextStore.abiturientCustomQuestions[subjKey].push(newItem);
    } else if (track === 'personal') {
      if (!nextStore.personalCustomQuestions) nextStore.personalCustomQuestions = {};
      if (!nextStore.personalCustomQuestions[subjKey]) {
        nextStore.personalCustomQuestions[subjKey] = [];
      }
      nextStore.personalCustomQuestions[subjKey].push(newItem);
    } else {
      if (!nextStore.customQuestions[subjKey]) nextStore.customQuestions[subjKey] = [];
      nextStore.customQuestions[subjKey].push(newItem);
    }
    saveStore(nextStore);
    if (isAdmin && (track === 'bssa' || track === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }

    // Refresh deck for that subject
    setDeckMap((prev) => {
      const copy = { ...prev };
      delete copy[`${track}:${subjKey}`];
      return copy;
    });

    return nextNum;
  };

  const handleDeleteQuestion = (subjKey: string, qNum: number) => {
    if (!canManageContent) return;
    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
    if (track === 'abiturient') {
      if (nextStore.abiturientCustomQuestions?.[subjKey]) {
        nextStore.abiturientCustomQuestions[subjKey] = nextStore.abiturientCustomQuestions[
          subjKey
        ].filter((q) => q.num !== qNum);
      }
      if (!nextStore.abiturientDeletedQuestionNums) nextStore.abiturientDeletedQuestionNums = {};
      const list = nextStore.abiturientDeletedQuestionNums[subjKey] || [];
      if (!list.includes(qNum)) list.push(qNum);
      nextStore.abiturientDeletedQuestionNums[subjKey] = list;
    } else if (track === 'personal') {
      if (nextStore.personalCustomQuestions?.[subjKey]) {
        nextStore.personalCustomQuestions[subjKey] = nextStore.personalCustomQuestions[
          subjKey
        ].filter((q) => q.num !== qNum);
      }
      if (!nextStore.personalDeletedQuestionNums) nextStore.personalDeletedQuestionNums = {};
      const list = nextStore.personalDeletedQuestionNums[subjKey] || [];
      if (!list.includes(qNum)) list.push(qNum);
      nextStore.personalDeletedQuestionNums[subjKey] = list;
    } else {
      if (nextStore.customQuestions?.[subjKey]) {
        nextStore.customQuestions[subjKey] = nextStore.customQuestions[subjKey].filter(
          (q) => q.num !== qNum
        );
      }
      if (!nextStore.deletedQuestionNums) nextStore.deletedQuestionNums = {};
      const list = nextStore.deletedQuestionNums[subjKey] || [];
      if (!list.includes(qNum)) list.push(qNum);
      nextStore.deletedQuestionNums[subjKey] = list;
    }
    saveStore(nextStore);
    setDeckMap((prev) => {
      const copy = { ...prev };
      delete copy[`${track}:${subjKey}`];
      return copy;
    });
    if (isAdmin && (track === 'bssa' || track === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
  };

  const handleUpdateQuestion = (
    subjKey: string,
    qNum: number,
    updated: Omit<QuestionItem, 'num'>
  ) => {
    if (!canManageContent) return;
    const existing = getQuestionsForSubject(store, subjKey, track);
    const prevItem = existing.find((x) => x.num === qNum);
    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
    const maxNum = existing.reduce((m, x) => Math.max(m, x.num || 0), 0);

    const applyUpdate = (
      arrKey: 'customQuestions' | 'abiturientCustomQuestions' | 'personalCustomQuestions',
      delKey: 'deletedQuestionNums' | 'abiturientDeletedQuestionNums' | 'personalDeletedQuestionNums'
    ) => {
      if (!nextStore[arrKey]) nextStore[arrKey] = {};
      const arr = nextStore[arrKey]![subjKey] || [];
      const idx = arr.findIndex((q) => q.num === qNum);
      if (idx >= 0) {
        arr[idx] = {
          ...(prevItem || {}),
          ...updated,
          num: qNum,
          semester: updated.semester || prevItem?.semester,
        };
        nextStore[arrKey]![subjKey] = arr;
      } else {
        if (!nextStore[delKey]) nextStore[delKey] = {};
        const delList = nextStore[delKey]![subjKey] || [];
        if (!delList.includes(qNum)) delList.push(qNum);
        nextStore[delKey]![subjKey] = delList;
        nextStore[arrKey]![subjKey] = [
          ...arr,
          {
            ...(prevItem || {}),
            ...updated,
            num: maxNum + 1,
            semester: updated.semester || prevItem?.semester,
          },
        ];
      }
    };

    if (track === 'abiturient') {
      applyUpdate('abiturientCustomQuestions', 'abiturientDeletedQuestionNums');
    } else if (track === 'personal') {
      applyUpdate('personalCustomQuestions', 'personalDeletedQuestionNums');
    } else {
      applyUpdate('customQuestions', 'deletedQuestionNums');
    }

    saveStore(nextStore);
    setDeckMap((prev) => {
      const copy = { ...prev };
      delete copy[`${track}:${subjKey}`];
      return copy;
    });
    if (isAdmin && (track === 'bssa' || track === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
  };

  // Persistent IndexedDB local meme folder/files handler (Developer only)
  const handlePickMemesFolder = async (filesList: FileList, explicitCat?: MemeCategory) => {
    if (!isAdmin) return;
    const saved = await saveLocalMemesToIdb(Array.from(filesList), explicitCat);
    if (!saved.length) return;
    await refreshFreeMemes();
    const first = saved[0];
    if (first?.url) {
      setMemeCardVisible(true);
      setCurrentMemeUrl(first.url);
      setMemeTitle(
        first.category === 'right'
          ? 'სწორია!'
          : first.category === 'wrong'
          ? 'არასწორია / რთული'
          : 'მიმების ფლეიერი'
      );
      setMemeReaction(first.category === 'right' ? 'right' : first.category === 'wrong' ? 'wrong' : null);
      setMemePlayNonce((n) => n + 1);
    }
  };

  const handlePickMusicFolder = (filesList: FileList) => {
    const files = Array.from(filesList).filter(
      (f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac)$/i.test(f.name)
    );
    if (!files.length) return;
    const list: MusicTrack[] = files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) }));
    setMusicTracks(list);
    setCurrentTrackIdx(0);
  };

  const handleExportJson = () => {
    const payload = {
      theme: store.theme,
      goal: store.goal,
      semesters: store.semesters,
      deletedBuiltinSubjects: store.deletedBuiltinSubjects,
      subjectMetaOverrides: store.subjectMetaOverrides,
      customSubjects: store.customSubjects,
      customQuestions: store.customQuestions,
      customMaterials: store.customMaterials,
      deletedQuestionNums: store.deletedQuestionNums,
      ytPresets: store.ytPresets,
      abiturientSemesters: store.abiturientSemesters,
      abiturientDeletedBuiltinSubjects: store.abiturientDeletedBuiltinSubjects,
      abiturientSubjectMetaOverrides: store.abiturientSubjectMetaOverrides,
      abiturientCustomSubjects: store.abiturientCustomSubjects,
      abiturientCustomQuestions: store.abiturientCustomQuestions,
      abiturientCustomMaterials: store.abiturientCustomMaterials,
      abiturientDeletedQuestionNums: store.abiturientDeletedQuestionNums,
      abiturientExamVariants: store.abiturientExamVariants,
      universityCatalog: store.universityCatalog,
      personalSemesters: store.personalSemesters,
      personalCustomSubjects: store.personalCustomSubjects,
      personalCustomQuestions: store.personalCustomQuestions,
      personalCustomMaterials: store.personalCustomMaterials,
      personalDeletedQuestionNums: store.personalDeletedQuestionNums,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gamocdis-platforma-baza.json';
    a.click();
  };

  const handleExportSubjectJson = (subjKey: string) => {
    const meta = allSubjects.find((s) => s.key === subjKey);
    const questions = getQuestionsForSubject(store, subjKey, track);
    const payload = {
      subjectKey: subjKey,
      subjectName: meta?.name || subjKey,
      track,
      type: meta?.type || 'mc',
      semester: meta?.semester || semesters[0] || '',
      exportedAt: new Date().toISOString(),
      questions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${subjKey}-questions.json`;
    a.click();
  };

  const handleImportJson = async (
    file: File,
    fallbackSubjKey?: string,
    targetTrackOverride?: TrackMode,
    importKind: JsonImportKind = 'auto'
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      const rawText = await file.text();
      const parsed = parseAndValidateImportJson(rawText, importKind);
      const destTrack: TrackMode = isAdmin ? (targetTrackOverride || track) : 'personal';

      if (parsed.kind === 'error') {
        return { ok: false, message: parsed.error };
      }

      if (parsed.kind === 'share_bundle') {
        const finalTrack: TrackMode = isAdmin ? destTrack : 'personal';
        const merged =
          finalTrack === 'personal'
            ? mergeShareBundleIntoPersonalStore(store, parsed.bundle)
            : mergeShareBundleIntoTrackStore(store, parsed.bundle, finalTrack);
        saveStore(merged.nextStore);
        setDeckMap({});
        setTrack(finalTrack);
        setCurrentSemester('__ALL__');
        setAbiturientHubStep(false);
        if (merged.firstSubjectKey) {
          setCurrentSubj(merged.firstSubjectKey);
        }
        if (isAdmin && (finalTrack === 'bssa' || finalTrack === 'abiturient')) {
          void handlePublishGlobalCurriculum(merged.nextStore);
        }
        const trackLabel = getTrackLabel(finalTrack, true);
        const itemWord = importKind === 'ticket' ? 'ბილეთი' : 'კითხვა';
        return {
          ok: true,
          message: `${trackLabel}-ში დაემატა: ${merged.addedSubjects} საგანი, ${merged.addedQuestions} ${itemWord} და ${merged.addedMaterials} კონსპექტი.`,
        };
      }

      if (parsed.kind === 'questions_only') {
        const destSubs = allTrackSubjects[destTrack] || allSubjects;
        const explicitTargetMeta =
          fallbackSubjKey && fallbackSubjKey.trim()
            ? destSubs.find((s) => s.key === fallbackSubjKey)
            : undefined;

        const inferredSubjType: SubjectType =
          parsed.inferredSubjectType ||
          (importKind === 'ticket'
            ? 'ticket'
            : importKind === 'mc'
            ? 'mc'
            : parsed.questions.every((q) => !q.options?.length && !q.incorrectText)
            ? 'ticket'
            : 'mc');

        if (!explicitTargetMeta) {
          const defaultName =
            inferredSubjType === 'ticket' ? 'იმპორტირებული ბილეთები' : 'იმპორტირებული ტესტი';
          const subjTitle = file.name.replace(/\.json$/i, '').slice(0, 60) || defaultName;
          const destSem = (allTrackSemesters[destTrack] || semesters)[0] || 'ჩემი საგნები';
          const autoBundle = {
            schemaVersion: 1 as const,
            title: subjTitle,
            authorName: profile.name || 'სტუდენტი',
            createdAt: new Date().toISOString(),
            subjects: [
              {
                key: inferredSubjType === 'ticket' ? 'json_tickets_import' : 'json_mc_import',
                name: subjTitle,
                type: inferredSubjType,
                semester: destSem,
                tag: inferredSubjType === 'ticket' ? 'ბილეთები' : 'JSON ტესტი',
                color: inferredSubjType === 'ticket' ? '#6366f1' : '#10b981',
                questions: parsed.questions.map((q, idx) => ({ ...q, num: idx + 1 })),
                materials: parsed.materials || [],
              },
            ],
          };
          const merged =
            destTrack === 'personal'
              ? mergeShareBundleIntoPersonalStore(store, autoBundle)
              : mergeShareBundleIntoTrackStore(store, autoBundle, destTrack);
          saveStore(merged.nextStore);
          setDeckMap({});
          setTrack(destTrack);
          setCurrentSemester('__ALL__');
          setAbiturientHubStep(false);
          if (merged.firstSubjectKey) setCurrentSubj(merged.firstSubjectKey);
          if (isAdmin && (destTrack === 'bssa' || destTrack === 'abiturient')) {
            void handlePublishGlobalCurriculum(merged.nextStore);
          }
          const trackLabel = getTrackLabel(destTrack, true);
          return {
            ok: true,
            message: `${trackLabel}-ში შეიქმნა „${subjTitle}“ (${merged.addedQuestions} ${
              inferredSubjType === 'ticket' ? 'ბილეთი' : 'ტესტური კითხვა'
            }).`,
          };
        }

        if (importKind === 'ticket' && explicitTargetMeta.type !== 'ticket') {
          return {
            ok: false,
            message: `„${explicitTargetMeta.name}“ არის 4-პასუხიანი ტესტების საგანი. ბილეთების ასატვირთად აირჩიე ბილეთების საგანი ან „ახალი საგნის შექმნა ფაილიდან“.`,
          };
        }

        if (importKind === 'mc' && explicitTargetMeta.type === 'ticket') {
          return {
            ok: false,
            message: `„${explicitTargetMeta.name}“ არის ბილეთების საგანი. 4-პასუხიანი ტესტებისთვის აირჩიე ტესტების საგანი ან „ახალი საგნის შექმნა ფაილიდან“.`,
          };
        }

        const targetKey = explicitTargetMeta.key;
        const destSem = (allTrackSemesters[destTrack] || semesters)[0] || '';
        const existing = getQuestionsForSubject(store, targetKey, destTrack);
        let nextNum = existing.reduce((m, x) => Math.max(m, x.num || 0), 0);
        const stamped: QuestionItem[] = parsed.questions.map((q) => {
          nextNum += 1;
          return { ...q, num: nextNum, semester: q.semester || destSem };
        });

        const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
        if (destTrack === 'abiturient') {
          if (!nextStore.abiturientCustomQuestions) nextStore.abiturientCustomQuestions = {};
          nextStore.abiturientCustomQuestions[targetKey] = [
            ...(nextStore.abiturientCustomQuestions[targetKey] || []),
            ...stamped,
          ];
        } else if (destTrack === 'personal') {
          if (!nextStore.personalCustomQuestions) nextStore.personalCustomQuestions = {};
          nextStore.personalCustomQuestions[targetKey] = [
            ...(nextStore.personalCustomQuestions[targetKey] || []),
            ...stamped,
          ];
        } else {
          if (!nextStore.customQuestions[targetKey]) nextStore.customQuestions[targetKey] = [];
          nextStore.customQuestions[targetKey].push(...stamped);
        }

        if (parsed.materials && parsed.materials.length > 0) {
          const addedMats = parsed.materials.map((m, idx) => ({
            id: `m-${Date.now()}-${idx}`,
            subj: targetKey,
            semester: m.semester || destSem,
            builtin: false,
            title: m.title,
            body: m.body,
          }));
          if (destTrack === 'abiturient') {
            nextStore.abiturientCustomMaterials = [
              ...addedMats,
              ...(nextStore.abiturientCustomMaterials || []),
            ];
          } else if (destTrack === 'personal') {
            nextStore.personalCustomMaterials = [
              ...addedMats,
              ...(nextStore.personalCustomMaterials || []),
            ];
          } else {
            nextStore.customMaterials = [...addedMats, ...(nextStore.customMaterials || [])];
          }
        }

        saveStore(nextStore);
        setDeckMap((prev) => {
          const copy = { ...prev };
          delete copy[`${destTrack}:${targetKey}`];
          return copy;
        });
        if (isAdmin && (destTrack === 'bssa' || destTrack === 'abiturient')) {
          void handlePublishGlobalCurriculum(nextStore);
        }
        return {
          ok: true,
          message: `${getTrackLabel(destTrack, true)} · „${explicitTargetMeta.name}“-ში დაემატა ${parsed.questions.length} ${
            importKind === 'ticket' || explicitTargetMeta.type === 'ticket' ? 'ბილეთი' : 'კითხვა'
          }.`,
        };
      }

      // Case 4: Platform backup JSON
      const imp = parsed.data as Record<string, any>;
      const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
      if (imp.theme) nextStore.theme = imp.theme;
      if (imp.goal) nextStore.goal = imp.goal;

      if (isAdmin) {
        if (Array.isArray(imp.semesters)) {
          nextStore.semesters = [...new Set([...nextStore.semesters, ...imp.semesters])];
        }
        if (Array.isArray(imp.deletedBuiltinSubjects)) {
          nextStore.deletedBuiltinSubjects = imp.deletedBuiltinSubjects;
        }
        if (imp.subjectMetaOverrides) {
          nextStore.subjectMetaOverrides = {
            ...nextStore.subjectMetaOverrides,
            ...imp.subjectMetaOverrides,
          };
        }
        if (imp.customSubjects) {
          nextStore.customSubjects = { ...nextStore.customSubjects, ...imp.customSubjects };
        }
        if (imp.customQuestions) {
          Object.keys(imp.customQuestions).forEach((k) => {
            nextStore.customQuestions[k] = [
              ...(nextStore.customQuestions[k] || []),
              ...(imp.customQuestions[k] || []),
            ];
          });
        }
        if (Array.isArray(imp.customMaterials)) {
          nextStore.customMaterials = [...imp.customMaterials, ...nextStore.customMaterials];
        }
        if (Array.isArray(imp.abiturientSemesters)) {
          nextStore.abiturientSemesters = [
            ...new Set([...(nextStore.abiturientSemesters || []), ...imp.abiturientSemesters]),
          ];
        }
        if (imp.abiturientCustomSubjects) {
          nextStore.abiturientCustomSubjects = {
            ...(nextStore.abiturientCustomSubjects || {}),
            ...imp.abiturientCustomSubjects,
          };
        }
        if (imp.abiturientCustomQuestions) {
          if (!nextStore.abiturientCustomQuestions) nextStore.abiturientCustomQuestions = {};
          Object.keys(imp.abiturientCustomQuestions).forEach((k) => {
            nextStore.abiturientCustomQuestions![k] = [
              ...(nextStore.abiturientCustomQuestions![k] || []),
              ...(imp.abiturientCustomQuestions[k] || []),
            ];
          });
        }
      }

      if (Array.isArray(imp.personalSemesters)) {
        nextStore.personalSemesters = [
          ...new Set([...(nextStore.personalSemesters || ['პირადი']), ...imp.personalSemesters]),
        ];
      }
      if (imp.personalCustomSubjects) {
        nextStore.personalCustomSubjects = {
          ...(nextStore.personalCustomSubjects || {}),
          ...imp.personalCustomSubjects,
        };
      }
      if (imp.personalCustomQuestions) {
        if (!nextStore.personalCustomQuestions) nextStore.personalCustomQuestions = {};
        Object.keys(imp.personalCustomQuestions).forEach((k) => {
          nextStore.personalCustomQuestions![k] = [
            ...(nextStore.personalCustomQuestions![k] || []),
            ...(imp.personalCustomQuestions[k] || []),
          ];
        });
      }
      if (Array.isArray(imp.personalCustomMaterials)) {
        nextStore.personalCustomMaterials = [
          ...imp.personalCustomMaterials,
          ...(nextStore.personalCustomMaterials || []),
        ];
      }

      saveStore(nextStore);
      setDeckMap({});
      if (isAdmin) {
        void handlePublishGlobalCurriculum(nextStore);
      }
      return { ok: true, message: 'JSON სარეზერვო ბაზა წარმატებით ჩაიტვირთა.' };
    } catch {
      return { ok: false, message: 'ფაილის წაკითხვა ვერ მოხერხდა.' };
    }
  };

  // Materials & PDFs
  const displayedMaterialsPdfs = useMemo(() => {
    if (track === 'bssa' || track === 'abiturient') {
      const pubList = publishedPdfs[track] || [];
      const seen = new Set(pubList.map((p) => p.id));
      return [...pubList, ...uploadedPdfs.filter((p) => !seen.has(p.id))];
    }
    const savedPersonal = store.personalDrivePdfs || [];
    const seenPersonal = new Set(savedPersonal.map((p) => p.id));
    return [...savedPersonal, ...uploadedPdfs.filter((p) => !seenPersonal.has(p.id))];
  }, [track, publishedPdfs, uploadedPdfs, store.personalDrivePdfs]);

  const handleAddMaterial = async (
    subj: string,
    semester: string,
    title: string,
    body: string,
    extras?: {
      targetTrack?: TrackMode;
      images?: MaterialImageEntry[];
      charts?: MaterialChartSpec[];
      driveFileId?: string;
      driveWebViewLink?: string;
      storageSource?: 'drive' | 'server' | 'local';
    }
  ) => {
    const effTrack: TrackMode = extras?.targetTrack || track;
    if (!isAdmin && effTrack !== 'personal') return;

    const driveToken = getDriveAccessToken();
    let finalImages = extras?.images ? [...extras.images] : undefined;
    let driveFileId = extras?.driveFileId;
    let driveWebViewLink = extras?.driveWebViewLink;
    let storageSource = extras?.storageSource;

    if (driveToken && effTrack === 'personal') {
      if (finalImages && finalImages.length > 0) {
        const syncedImgs: MaterialImageEntry[] = [];
        for (const img of finalImages) {
          if (img.driveFileId) {
            syncedImgs.push({ ...img, url: '', storageSource: 'drive' });
            continue;
          }
          if (img.url && img.url.startsWith('data:')) {
            try {
              const blobRes = await fetch(img.url);
              const blob = await blobRes.blob();
              const uploaded = await uploadFileToDrive(driveToken, blob, {
                fileName: img.name || `${img.caption || 'image'}.png`,
                mimeType: blob.type || 'image/png',
                folderName: PERSONAL_DRIVE_FOLDER,
                makePublicReader: false,
              });
              syncedImgs.push({
                ...img,
                url: '',
                driveFileId: uploaded.fileId,
                driveWebViewLink: uploaded.webViewLink,
                storageSource: 'drive',
              });
              continue;
            } catch {
              // keep original image entry on fallback
            }
          }
          syncedImgs.push(img);
        }
        finalImages = syncedImgs;
      }

      if (!driveFileId && body.trim()) {
        try {
          const subjLabel =
            allTrackSubjects[effTrack]?.find((s) => s.key === subj)?.name || subj;
          const upNote = await uploadTextNoteToDrive(driveToken, {
            title,
            body,
            subjectName: subjLabel,
            semester,
            folderName: PERSONAL_DRIVE_FOLDER,
          });
          driveFileId = upNote.fileId;
          driveWebViewLink = upNote.webViewLink;
          storageSource = 'drive';
        } catch {
          // keep local note if Drive note upload fails
        }
      }
    }

    const item: MaterialItem = {
      id: 'm-' + Date.now(),
      subj,
      semester,
      builtin: false,
      title,
      body,
      images: finalImages && finalImages.length > 0 ? finalImages : undefined,
      charts: extras?.charts && extras.charts.length > 0 ? extras.charts : undefined,
      driveFileId,
      driveWebViewLink,
      storageSource,
    };
    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
    if (effTrack === 'abiturient') {
      nextStore.abiturientCustomMaterials = [item, ...(nextStore.abiturientCustomMaterials || [])];
    } else if (effTrack === 'personal') {
      nextStore.personalCustomMaterials = [item, ...(nextStore.personalCustomMaterials || [])];
    } else {
      nextStore.customMaterials = [item, ...(nextStore.customMaterials || [])];
    }
    saveStore(nextStore);
    if (isAdmin && (effTrack === 'bssa' || effTrack === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
  };

  const handleDeleteMaterial = async (id: string, targetTrack?: TrackMode) => {
    const effTrack: TrackMode = targetTrack || track;
    if (!isAdmin && effTrack !== 'personal') return;

    const sourceList =
      effTrack === 'abiturient'
        ? store.abiturientCustomMaterials || []
        : effTrack === 'personal'
        ? store.personalCustomMaterials || []
        : store.customMaterials || [];
    const targetMat = sourceList.find((m) => m.id === id);

    const driveToken = getDriveAccessToken();
    if (driveToken && targetMat) {
      if (targetMat.driveFileId) {
        await deleteDriveFile(driveToken, targetMat.driveFileId);
      }
      if (Array.isArray(targetMat.images)) {
        for (const img of targetMat.images) {
          if (img.driveFileId) {
            await deleteDriveFile(driveToken, img.driveFileId);
          }
        }
      }
    }

    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
    if (effTrack === 'abiturient') {
      nextStore.abiturientCustomMaterials = (nextStore.abiturientCustomMaterials || []).filter(
        (m) => m.id !== id
      );
    } else if (effTrack === 'personal') {
      nextStore.personalCustomMaterials = (nextStore.personalCustomMaterials || []).filter(
        (m) => m.id !== id
      );
    } else {
      nextStore.customMaterials = (nextStore.customMaterials || []).filter((m) => m.id !== id);
    }
    saveStore(nextStore);
    if (isAdmin && (effTrack === 'bssa' || effTrack === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
  };

  const handleUpdateMaterial = (
    id: string,
    patch: { title: string; body: string; subj: string; semester: string },
    targetTrack?: TrackMode
  ) => {
    const effTrack: TrackMode = targetTrack || track;
    if (!isAdmin && effTrack !== 'personal') return;
    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
    const applyPatch = (list: MaterialItem[]) =>
      list.map((m) =>
        m.id === id
          ? {
              ...m,
              title: patch.title,
              body: patch.body,
              subj: patch.subj,
              semester: patch.semester,
            }
          : m
      );
    if (effTrack === 'abiturient') {
      nextStore.abiturientCustomMaterials = applyPatch(nextStore.abiturientCustomMaterials || []);
    } else if (effTrack === 'personal') {
      nextStore.personalCustomMaterials = applyPatch(nextStore.personalCustomMaterials || []);
    } else {
      nextStore.customMaterials = applyPatch(nextStore.customMaterials || []);
    }
    saveStore(nextStore);
    if (isAdmin && (effTrack === 'bssa' || effTrack === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
  };

  const handleUploadPdfs = async (
    files: FileList,
    subj: string,
    sem: string,
    folder: string,
    targetTrack?: TrackMode
  ): Promise<{ ok: boolean; error?: string; usedDrive?: boolean }> => {
    const effTrack: TrackMode = targetTrack || track;
    if (!isAdmin && effTrack !== 'personal') {
      return { ok: false, error: 'ატვირთვა დაშვებულია მხოლოდ პირად სივრცეში.' };
    }
    const list = Array.from(files).filter(
      (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
    );
    if (!list.length) {
      return { ok: false, error: 'გთხოვთ აირჩიოთ PDF ფაილი.' };
    }

    // Developer uploads in BSSA / Abiturient go directly to public curriculum storage so every user sees them
    if (isAdmin && (effTrack === 'bssa' || effTrack === 'abiturient')) {
      let nextPdfs = { ...publishedPdfs };
      for (const file of list) {
        setCloudStatus('⏳ საჯარო PDF იტვირთება…');
        const up = await uploadCurriculumPdfToCloud(
          sbClientRef.current,
          file,
          effTrack,
          subj,
          sem,
          folder
        );
        if (up.ok && up.entry) {
          nextPdfs = {
            ...nextPdfs,
            [effTrack]: [up.entry, ...(nextPdfs[effTrack] || [])],
          };
        } else {
          setCloudStatus(up.error ? up.error : 'PDF ვერ აიტვირთა');
        }
      }
      setPublishedPdfs(nextPdfs);
      await handlePublishGlobalCurriculum(store, nextPdfs);
      setCloudStatus('PDF გამოქვეყნდა ყველასთვის');
      return { ok: true, usedDrive: false };
    }

    // Personal Space: prioritize user's own Google Drive so the server isn't loaded
    const driveToken = getDriveAccessToken();
    if (effTrack === 'personal' && driveToken) {
      const addedDrivePdfs: PdfEntry[] = [];
      for (const file of list) {
        try {
          setCloudStatus('PDF იტვირთება Google Drive-ზე…');
          const up = await uploadFileToDrive(driveToken, file, {
            fileName: file.name,
            mimeType: file.type || 'application/pdf',
            folderName: PERSONAL_DRIVE_FOLDER,
            makePublicReader: false,
          });
          const id = 'pdf_drv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
          addedDrivePdfs.push({
            id,
            name: file.name,
            url: up.previewUrl,
            subj,
            semester: sem,
            folder,
            driveFileId: up.fileId,
            driveWebViewLink: up.webViewLink,
            drivePreviewUrl: up.previewUrl,
            storageSource: 'drive',
          });
        } catch (err) {
          setCloudStatus('Google Drive-ზე ატვირთვა ვერ მოხერხდა');
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Google Drive-ზე ატვირთვა ვერ მოხერხდა.',
          };
        }
      }
      if (addedDrivePdfs.length > 0) {
        saveStore({
          ...store,
          personalDrivePdfs: [...addedDrivePdfs, ...(store.personalDrivePdfs || [])],
        });
        setCloudStatus('PDF შენახულია Google Drive-ში');
      }
      return { ok: true, usedDrive: true };
    }

    for (const file of list) {
      const id = 'pdf_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      const entry: PdfEntry = {
        id,
        name: file.name,
        url: URL.createObjectURL(file),
        subj,
        semester: sem,
        folder,
        storageSource: 'local',
      };
      setUploadedPdfs((prev) => [...prev, entry]);

      if (cloudReadyRef.current && sbClient && me) {
        if (file.size > 25 * 1024 * 1024) {
          setCloudStatus('PDF 25MB-ზე დიდია');
          continue;
        }
        setCloudStatus('PDF იტვირთება…');
        const path = `${me.id}/${entry.id}.pdf`;
        const up = await sbClient.storage
          .from('pdfs')
          .upload(path, file, { contentType: 'application/pdf', upsert: true });
        if (up.error) {
          setCloudStatus('PDF ვერ აიტვირთა');
          continue;
        }
        const ins = await sbClient.from('pdfs').insert({
          id: entry.id,
          user_id: me.id,
          name: entry.name,
          subj: entry.subj,
          semester: entry.semester,
          folder: entry.folder || '',
          path,
        });
        if (ins.error) {
          setCloudStatus('PDF სია ვერ შეინახა');
          continue;
        }
        const su = await sbClient.storage.from('pdfs').createSignedUrl(path, 21600);
        if (su.data?.signedUrl) {
          try {
            URL.revokeObjectURL(entry.url);
          } catch {
            // ignore
          }
          setUploadedPdfs((prev) =>
            prev.map((p) => (p.id === id ? { ...p, url: su.data!.signedUrl, path } : p))
          );
        }
        setCloudStatus('PDF შენახულია');
      }
    }
    return { ok: true, usedDrive: false };
  };

  const handleRemovePdf = async (id: string, targetTrack?: TrackMode) => {
    const effTrack: TrackMode = targetTrack || track;
    if (!isAdmin && effTrack !== 'personal') return;
    const pubBssa = publishedPdfs.bssa.find((p) => p.id === id);
    const pubAbit = publishedPdfs.abiturient.find((p) => p.id === id);
    const pubMatch = pubBssa || pubAbit;
    if (pubMatch && isAdmin) {
      const nextPdfs = {
        bssa: publishedPdfs.bssa.filter((p) => p.id !== id),
        abiturient: publishedPdfs.abiturient.filter((p) => p.id !== id),
      };
      setPublishedPdfs(nextPdfs);
      await deleteCurriculumPdfFromCloud(sbClientRef.current, pubMatch);
      await handlePublishGlobalCurriculum(store, nextPdfs);
      return;
    }

    const driveMatch = (store.personalDrivePdfs || []).find((p) => p.id === id);
    if (driveMatch) {
      const driveToken = getDriveAccessToken();
      if (driveToken && driveMatch.driveFileId) {
        await deleteDriveFile(driveToken, driveMatch.driveFileId);
      }
      saveStore({
        ...store,
        personalDrivePdfs: (store.personalDrivePdfs || []).filter((p) => p.id !== id),
      });
      return;
    }

    const removed = uploadedPdfs.find((p) => p.id === id);
    setUploadedPdfs((prev) => prev.filter((p) => p.id !== id));
    if (removed?.driveFileId) {
      const driveToken = getDriveAccessToken();
      if (driveToken) {
        await deleteDriveFile(driveToken, removed.driveFileId);
      }
    }
    if (removed?.url && removed.url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(removed.url);
      } catch {
        // ignore
      }
    }
    if (cloudReadyRef.current && sbClient && me && removed) {
      const path = removed.path || `${me.id}/${removed.id}.pdf`;
      await sbClient.storage.from('pdfs').remove([path]);
      await sbClient.from('pdfs').delete().eq('id', removed.id);
    }
  };

  const lastProfileStructKeyRef = useRef<string>('');
  const lastProfileStatsSyncRef = useRef<number>(0);

  // Sync student profile, friends count, and shared library items (Supabase-first with API fallback; stats throttled to 60s)
  useEffect(() => {
    const isAnonymousPlaceholder =
      !me &&
      !bssaUser &&
      (!profile.name.trim() || profile.name.trim() === 'სტუდენტი') &&
      (store.allTime.answered || 0) === 0;
    if (isAnonymousPlaceholder) return;

    const structKey = [
      clientUid,
      me?.id || '',
      bssaUser?.uid || '',
      profile.name,
      profile.email || '',
      profile.avatarUrl || '',
      profile.universityId || '',
      profile.facultyId || '',
      track,
    ].join('|');
    const structChanged = structKey !== lastProfileStructKeyRef.current;
    const elapsed = Date.now() - lastProfileStatsSyncRef.current;
    const delayMs = structChanged ? 600 : elapsed >= 60_000 ? 1500 : Math.max(1500, 60_000 - elapsed);

    const todayAnswered = store.daily[todayKey()]?.answered || 0;
    const t = setTimeout(async () => {
      try {
        lastProfileStructKeyRef.current = structKey;
        lastProfileStatsSyncRef.current = Date.now();
        const studentCode = makeStudentCode(
          bssaUser?.uid || me?.id || clientUid || profile.email || profile.name
        );
        const totalAns = store.allTime.answered || 0;
        const accuracyPct = totalAns > 0 ? Math.round((store.allTime.correct / totalAns) * 100) : 0;

        let guestUidToReplace = '';
        if (bssaUser?.uid || me?.id) {
          try {
            const storedGuestUid = localStorage.getItem('unified_client_uid_v1') || '';
            if (
              storedGuestUid &&
              storedGuestUid !== clientUid &&
              !cleanedGuestUidsRef.current.has(storedGuestUid)
            ) {
              guestUidToReplace = storedGuestUid;
              cleanedGuestUidsRef.current.add(storedGuestUid);
            }
          } catch {
            // ignore storage access issues
          }
        }

        const profilePayload = {
          uid: clientUid,
          studentCode,
          name: profile.name,
          handle: '@' + (profile.name || 'student').toLowerCase().replace(/\s+/g, '_'),
          track,
          avatarUrl: profile.avatarUrl || undefined,
          universityId: profile.universityId || undefined,
          universityName: profile.universityName || undefined,
          facultyId: profile.facultyId || undefined,
          facultyName: profile.facultyName || undefined,
          todayAnswered,
          xpPoints: store.xpPoints || store.allTime.correct * 10,
          duelWins: store.duelWins || 0,
          streakDays: store.streakDays || 0,
          accuracyPct,
          ...(guestUidToReplace ? { replaceUid: guestUidToReplace } : {}),
        };

        if (sbClient && !useServerSocialFallbackRef.current) {
          const sbRes = await upsertSbStudentProfile(sbClient, profilePayload);
          if (guestUidToReplace) {
            deleteSbStudentProfile(sbClient, guestUidToReplace).catch(() => {});
          }
          if (sbRes.ok || !sbRes.fallback) return;
          useServerSocialFallbackRef.current = true;
        }

        await apiFetch('/api/social/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(profilePayload),
        });
      } catch {
        // ignore offline sync error
      }
    }, delayMs);
    return () => clearTimeout(t);
  }, [
    sbClient,
    clientUid,
    me?.id,
    bssaUser?.uid,
    profile.name,
    profile.email,
    profile.avatarUrl,
    profile.universityId,
    profile.universityName,
    profile.facultyId,
    profile.facultyName,
    track,
    store.daily,
    store.xpPoints,
    store.duelWins,
    store.streakDays,
    store.allTime.answered,
    store.allTime.correct,
  ]);

  // Fetch user control status (active | muted | suspended)
  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        if (sbClient) {
          const sbStatus = await fetchSbMyControlStatus(sbClient, clientUid);
          if (active && sbStatus.status !== 'active') {
            setMyControlStatus(sbStatus);
            return;
          }
        }
        const res = await apiFetch(`/api/social/control-status?uid=${encodeURIComponent(clientUid)}`);
        if (res.ok && active) {
          const data = (await res.json()) as UserControlRecord;
          setMyControlStatus(data);
          return;
        }
        if (active) setMyControlStatus(null);
      } catch {
        // ignore offline
      }
    };
    loadStatus();
    return () => {
      active = false;
    };
  }, [sbClient, clientUid]);

  const refreshServerLibrary = useCallback(async () => {
    try {
      if (sbClient && !useServerLibraryFallbackRef.current) {
        const sbRes = await fetchSbLibraryItems(sbClient, clientUid);
        if (sbRes.ok) {
          setServerLibraryItems(sbRes.data);
          return;
        }
        if (!sbRes.fallback) return;
        useServerLibraryFallbackRef.current = true;
      }

      const res = await apiFetch(`/api/library/items?uid=${encodeURIComponent(clientUid)}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items)) {
          setServerLibraryItems(data.items);
        }
      }
    } catch {
      // ignore offline
    }
  }, [sbClient, clientUid]);

  const handleSyncLibrary = useCallback(async () => {
    if (librarySyncBusy) return;
    setLibrarySyncBusy(true);
    setLibrarySyncNotice('');
    try {
      let pushedCount = 0;
      const localItems = store.libraryItems || [];
      if (isAdmin && localItems.length > 0) {
        const serverIds = new Set(serverLibraryItems.map((x) => x.id));
        const pending = localItems.filter((x) => !serverIds.has(x.id));
        for (const item of pending) {
          const itemToPush: LibraryItem = {
            ...item,
            ownerUid: item.ownerUid || clientUid,
            ownerName: item.ownerName || profile.name || 'დეველოპერი',
          };
          let pushed = false;
          if (sbClient) {
            const sbRes = await createSbLibraryItem(sbClient, itemToPush);
            if (sbRes.ok) {
              pushed = true;
            }
          }
          if (!pushed) {
            try {
              const apiRes = await apiFetch('/api/library/items', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(itemToPush),
              });
              if (apiRes.ok) pushed = true;
            } catch {
              // ignore
            }
          }
          if (pushed) pushedCount += 1;
        }
      }

      useServerLibraryFallbackRef.current = false;
      await refreshServerLibrary();

      if (pushedCount > 0) {
        setLibrarySyncNotice(`${pushedCount} მასალა გაიგზავნა ყველა მომხმარებლისთვის და ბიბლიოთეკა სინქრონიზდა.`);
      } else {
        setLibrarySyncNotice('ბიბლიოთეკა სინქრონიზებულია — ყველა საჯარო მასალა განახლდა.');
      }
    } catch {
      setLibrarySyncNotice('სინქრონიზაცია ვერ მოხერხდა. შეამოწმეთ კავშირი.');
    } finally {
      setLibrarySyncBusy(false);
      window.setTimeout(() => {
        setLibrarySyncNotice((curr) =>
          curr.includes('ბიბლიოთეკა') || curr.includes('სინქრონიზაცია') ? '' : curr
        );
      }, 4500);
    }
  }, [
    librarySyncBusy,
    store.libraryItems,
    isAdmin,
    serverLibraryItems,
    clientUid,
    profile.name,
    sbClient,
    refreshServerLibrary,
  ]);

  const refreshDirectoryFriends = useCallback(async () => {
    try {
      if (sbClient && !useServerSocialFallbackRef.current) {
        const sbRes = await fetchSbFriendsState(sbClient, clientUid);
        if (sbRes.ok) {
          setServerFriendsCount(sbRes.data.friends.length);
          setDirectoryFriends(sbRes.data.friends);
          return;
        }
        if (!sbRes.fallback) return;
        useServerSocialFallbackRef.current = true;
      }
      const r = await apiFetch(`/api/social/friends?uid=${encodeURIComponent(clientUid)}`);
      if (r.ok) {
        const d = await r.json();
        if (d && Array.isArray(d.friends)) {
          setServerFriendsCount(d.friends.length);
          setDirectoryFriends(d.friends);
        }
      }
    } catch {
      // ignore offline
    }
  }, [sbClient, clientUid]);

  useEffect(() => {
    refreshServerLibrary();
    refreshDirectoryFriends();
  }, [sbClient, clientUid, refreshServerLibrary, refreshDirectoryFriends]);

  const mergedLibraryItems = useMemo(() => {
    const map = new Map<string, LibraryItem>();
    serverLibraryItems.forEach((it) => map.set(it.id, it));
    (store.libraryItems || []).forEach((it) => {
      if (!map.has(it.id)) map.set(it.id, it);
    });
    return Array.from(map.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
  }, [serverLibraryItems, store.libraryItems]);

  // Library & Friends handlers (Google Drive + Supabase/API fallback)
  const handleUploadLibraryPdf = async (
    file: File,
    category: string,
    options?: { targetStorage?: 'drive' | 'server'; folderName?: string }
  ): Promise<{
    pdfId: string;
    pdfUrl: string;
    driveFileId?: string;
    driveWebViewLink?: string;
    drivePreviewUrl?: string;
    storageSource?: 'drive' | 'server' | 'local';
  }> => {
    if (!isAdmin) {
      throw new Error('მხოლოდ ადმინისტრატორს შეუძლია PDF-ის ატვირთვა.');
    }
    const id = 'pdf_lib_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);

    // 0. Prioritize Admin's Google Drive (public reader permission) unless user explicitly chose server
    const driveToken = getDriveAccessToken();
    const preferDrive = options?.targetStorage !== 'server';
    if (driveToken && preferDrive) {
      try {
        const up = await uploadFileToDrive(driveToken, file, {
          fileName: file.name,
          mimeType: file.type || 'application/pdf',
          folderName: options?.folderName?.trim() || LIBRARY_DRIVE_FOLDER,
          makePublicReader: true,
        });
        const entry: PdfEntry = {
          id,
          name: file.name,
          url: up.previewUrl,
          subj: 'library',
          semester: category || 'ბიბლიოთეკა',
          folder: 'ბიბლიოთეკა',
          driveFileId: up.fileId,
          driveWebViewLink: up.webViewLink,
          drivePreviewUrl: up.previewUrl,
          storageSource: 'drive',
        };
        setUploadedPdfs((prev) => [...prev, entry]);
        return {
          pdfId: id,
          pdfUrl: up.previewUrl,
          driveFileId: up.fileId,
          driveWebViewLink: up.webViewLink,
          drivePreviewUrl: up.previewUrl,
          storageSource: 'drive',
        };
      } catch {
        // fall through to Supabase / server fallback if Drive upload fails
      }
    }

    // 1. Try Supabase Storage ('pdfs' bucket)
    if (sbClient && file.size <= 25 * 1024 * 1024) {
      try {
        const ownerDir = sanitizeUid(me?.id || clientUid) || 'public';
        const storagePath = `library/${ownerDir}/${id}.pdf`;
        const up = await sbClient.storage.from('pdfs').upload(storagePath, file, {
          contentType: file.type || 'application/pdf',
          upsert: true,
        });
        if (!up.error) {
          const pub = sbClient.storage.from('pdfs').getPublicUrl(storagePath);
          const signed = await sbClient.storage.from('pdfs').createSignedUrl(storagePath, 86400);
          const resolvedUrl = signed.data?.signedUrl || pub.data?.publicUrl;
          if (resolvedUrl) {
            const entry: PdfEntry = {
              id,
              name: file.name,
              url: resolvedUrl,
              subj: 'library',
              semester: category || 'ბიბლიოთეკა',
              folder: 'ბიბლიოთეკა',
              path: storagePath,
            };
            setUploadedPdfs((prev) => [...prev, entry]);
            return { pdfId: id, pdfUrl: resolvedUrl, storageSource: 'server' };
          }
        }
      } catch {
        // fall through to API / blob fallback
      }
    }

    // 2. Try /api/library/pdf
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read error'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch('/api/library/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: clientUid, name: file.name, dataBase64: base64 }),
      });
      if (res.ok) {
        const data = await res.json();
        const fullUrl = apiUrl(String(data.url || ''));
        const entry: PdfEntry = {
          id: data.pdfId,
          name: file.name,
          url: fullUrl,
          subj: 'library',
          semester: category || 'ბიბლიოთეკა',
          folder: 'ბიბლიოთეკა',
        };
        setUploadedPdfs((prev) => [...prev, entry]);
        return { pdfId: data.pdfId, pdfUrl: fullUrl };
      }
    } catch {
      // fallback to local blob
    }

    const localUrl = URL.createObjectURL(file);
    setUploadedPdfs((prev) => [
      ...prev,
      {
        id,
        name: file.name,
        url: localUrl,
        subj: 'library',
        semester: category || 'ბიბლიოთეკა',
        folder: 'ბიბლიოთეკა',
      },
    ]);
    return { pdfId: id, pdfUrl: localUrl };
  };

  const handleAddLibraryItem = async (item: Omit<LibraryItem, 'id' | 'createdAt'>) => {
    if (!isAdmin) return;
    const draft: LibraryItem = {
      ...item,
      ownerUid: clientUid,
      ownerName: profile.name,
      id: 'lib_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      createdAt: new Date().toISOString(),
    };

    if (sbClient && !useServerLibraryFallbackRef.current) {
      const sbRes = await createSbLibraryItem(sbClient, draft);
      if (sbRes.ok) {
        setServerLibraryItems((prev) => [sbRes.data, ...prev.filter((x) => x.id !== sbRes.data.id)]);
        return;
      }
      if (sbRes.fallback) {
        useServerLibraryFallbackRef.current = true;
      }
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (bssaToken) headers.Authorization = `Bearer ${bssaToken}`;
      const res = await apiFetch('/api/library/items', {
        method: 'POST',
        headers,
        body: JSON.stringify(draft),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.item) {
          setServerLibraryItems((prev) => [data.item, ...prev.filter((x) => x.id !== data.item.id)]);
          return;
        }
      }
    } catch {
      // fallback to local store
    }
    saveStore({
      ...store,
      libraryItems: [draft, ...(store.libraryItems || [])],
    });
  };

  const handleUpdateLibraryItem = async (id: string, patch: Partial<LibraryItem>) => {
    if (!isAdmin) return;
    setServerLibraryItems((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    if ((store.libraryItems || []).some((x) => x.id === id)) {
      saveStore({
        ...store,
        libraryItems: (store.libraryItems || []).map((x) => (x.id === id ? { ...x, ...patch } : x)),
      });
    }

    if (sbClient && !useServerLibraryFallbackRef.current) {
      const sbRes = await updateSbLibraryItem(sbClient, id, patch);
      if (sbRes.ok) {
        return;
      }
      if (sbRes.fallback) {
        useServerLibraryFallbackRef.current = true;
      }
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (bssaToken) headers.Authorization = `Bearer ${bssaToken}`;
      const res = await apiFetch(`/api/library/items/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ ...patch, uid: clientUid }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.item) {
          setServerLibraryItems((prev) => prev.map((x) => (x.id === id ? data.item : x)));
        }
      }
    } catch {
      // ignore offline
    }
  };

  const handleToggleLibraryVisibility = async (
    id: string,
    nextVisibility: 'personal' | 'public'
  ) => {
    if (!isAdmin) return;
    if (sbClient && !useServerLibraryFallbackRef.current) {
      const sbRes = await updateSbLibraryVisibility(sbClient, id, nextVisibility);
      if (sbRes.ok) {
        setServerLibraryItems((prev) =>
          prev.map((x) => (x.id === id ? { ...x, visibility: nextVisibility } : x))
        );
        return;
      }
      if (sbRes.fallback) {
        useServerLibraryFallbackRef.current = true;
      }
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (bssaToken) headers.Authorization = `Bearer ${bssaToken}`;
      const res = await apiFetch(`/api/library/items/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ uid: clientUid, visibility: nextVisibility }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.item) {
          setServerLibraryItems((prev) => prev.map((x) => (x.id === id ? data.item : x)));
          return;
        }
      }
    } catch {
      // ignore
    }
    saveStore({
      ...store,
      libraryItems: (store.libraryItems || []).map((x) =>
        x.id === id ? { ...x, visibility: nextVisibility } : x
      ),
    });
  };

  const handleDeleteLibraryItem = async (id: string) => {
    if (!isAdmin) return;
    const target = mergedLibraryItems.find((x) => x.id === id);
    if (target?.driveFileId) {
      const driveToken = getDriveAccessToken();
      if (driveToken) {
        await deleteDriveFile(driveToken, target.driveFileId);
      }
    }
    if (target?.pdfId) {
      await handleRemovePdf(target.pdfId);
    }
    setServerLibraryItems((prev) => prev.filter((x) => x.id !== id));

    let deletedInSb = false;
    if (sbClient && !useServerLibraryFallbackRef.current) {
      const sbRes = await deleteSbLibraryItem(sbClient, id);
      if (sbRes.ok) {
        deletedInSb = true;
      } else if (sbRes.fallback) {
        useServerLibraryFallbackRef.current = true;
      }
    }
    if (!deletedInSb && (!sbClient || useServerLibraryFallbackRef.current)) {
      try {
        const headers: Record<string, string> = {};
        if (bssaToken) headers.Authorization = `Bearer ${bssaToken}`;
        await apiFetch(
          `/api/library/items/${encodeURIComponent(id)}?uid=${encodeURIComponent(clientUid)}`,
          { method: 'DELETE', headers }
        );
      } catch {
        // ignore
      }
    }

    if ((store.libraryItems || []).some((x) => x.id === id)) {
      saveStore({
        ...store,
        libraryItems: (store.libraryItems || []).filter((x) => x.id !== id),
      });
    }
  };

  const handleAddFriend = (friend: Omit<FriendItem, 'addedAt'>) => {
    const list = store.friends || [];
    if (list.some((f) => f.id === friend.id || f.handle.toLowerCase() === friend.handle.toLowerCase())) {
      return;
    }
    const created: FriendItem = { ...friend, addedAt: new Date().toISOString() };
    saveStore({ ...store, friends: [created, ...list] });
  };

  const handleRemoveFriend = (id: string) => {
    saveStore({
      ...store,
      friends: (store.friends || []).filter((f) => f.id !== id),
    });
  };

  // Inline AI Wrong-Answer Explanation inside Quiz Card
  const getExplainKey = (q: DeckQuestion) =>
    `${track}:${currentSubj}:${q.num}:${q.selected || q.rating || 'x'}`;

  const requestInlineExplanation = async (q: DeckQuestion) => {
    const k = getExplainKey(q);
    if (inlineExplanations[k] || inlineLoadingKey === k) return;

    setInlineLoadingKey(k);
    setInlineErrors((p) => {
      const next = { ...p };
      delete next[k];
      return next;
    });

    try {
      const data = await geminiExplain(
        {
          question: q.question,
          options: q.options,
          selectedOption: q.selected || (q.rating ? `ბილეთის შეფასება: ${q.rating}` : null),
          correctAnswer: q.correct_answer,
          answer: q.answer,
          subjectName: currentSubjMeta?.name,
          track,
        },
        sbClient
      );
      setInlineExplanations((p) => ({ ...p, [k]: data as InlineAiExplanation }));
    } catch (err) {
      setInlineErrors((p) => ({
        ...p,
        [k]: err instanceof Error ? err.message : 'ქსელის შეცდომა Gemini AI სერვერთან.',
      }));
    } finally {
      setInlineLoadingKey(null);
    }
  };

  // Bulk import AI-generated questions (Developer for BSSA/Abiturient; Any user in Personal track)
  const handleImportGeneratedQuestions = (
    subjKey: string,
    semester: string,
    questions: Omit<QuestionItem, 'num'>[]
  ) => {
    if (!canManageContent) return;
    const existing = getQuestionsForSubject(store, subjKey, track);
    let nextNum = existing.reduce((m, x) => Math.max(m, x.num || 0), 0);
    const stamped: QuestionItem[] = questions.map((q) => {
      nextNum += 1;
      return { ...q, num: nextNum, semester };
    });

    const nextStore: PlatformStore = JSON.parse(JSON.stringify(store));
    if (track === 'abiturient') {
      if (!nextStore.abiturientCustomQuestions) nextStore.abiturientCustomQuestions = {};
      nextStore.abiturientCustomQuestions[subjKey] = [
        ...(nextStore.abiturientCustomQuestions[subjKey] || []),
        ...stamped,
      ];
    } else if (track === 'personal') {
      if (!nextStore.personalCustomQuestions) nextStore.personalCustomQuestions = {};
      nextStore.personalCustomQuestions[subjKey] = [
        ...(nextStore.personalCustomQuestions[subjKey] || []),
        ...stamped,
      ];
    } else {
      if (!nextStore.customQuestions[subjKey]) nextStore.customQuestions[subjKey] = [];
      nextStore.customQuestions[subjKey].push(...stamped);
    }
    saveStore(nextStore);
    if (isAdmin && (track === 'bssa' || track === 'abiturient')) {
      void handlePublishGlobalCurriculum(nextStore);
    }
    setDeckMap((prev) => {
      const copy = { ...prev };
      delete copy[`${track}:${subjKey}`];
      return copy;
    });
  };

  // Personal Space Sharing, Code Import, Chat & Friend Share helpers
  const personalSubjects = useMemo(() => getAllSubjectsMeta(store, 'personal'), [store]);

  const showShareToast = useCallback((ok: boolean, text: string) => {
    setShareBannerMsg({ ok, text });
    setTimeout(() => {
      setShareBannerMsg((curr) => (curr?.text === text ? null : curr));
    }, 6000);
  }, []);

  const refreshPublicCatalog = useCallback(async () => {
    setPublicCatalogLoading(true);
    try {
      const list = await fetchPublicShareCatalog(sbClientRef.current);
      setPublicCatalog(list);
    } finally {
      setPublicCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPublicCatalog();
  }, [refreshPublicCatalog]);

  const handleRemoveCatalogEntry = useCallback(async (shareCode: string) => {
    if (!isAdmin) return;
    const next = await removeFromPublicShareCatalog(sbClientRef.current, shareCode);
    setPublicCatalog(next);
  }, [isAdmin]);

  const handleToggleBookmark = useCallback(
    (subjKey: string, num: number) => {
      const compKey = questionCompositeKey(track, subjKey, num);
      const list = store.bookmarkedQuestions || [];
      const exists = list.includes(compKey);
      const next = exists ? list.filter((x) => x !== compKey) : [compKey, ...list];
      saveStore({ ...store, bookmarkedQuestions: next });
    },
    [track, store, saveStore]
  );

  const handleSaveQuestionNote = useCallback(
    (compKey: string, text: string) => {
      const trimmed = text.trim();
      const prevNotes = { ...(store.questionNotes || {}) };
      if (trimmed) prevNotes[compKey] = trimmed.slice(0, 2000);
      else delete prevNotes[compKey];
      saveStore({ ...store, questionNotes: prevNotes });
    },
    [store, saveStore]
  );

  const handlePomodoroSessionComplete = useCallback(
    (focusMinutes: number) => {
      const prev = store.pomodoroStats || { completedSessions: 0, totalFocusMinutes: 0 };
      saveStore({
        ...store,
        xpPoints: (store.xpPoints || 0) + 15,
        pomodoroStats: {
          completedSessions: prev.completedSessions + 1,
          totalFocusMinutes: prev.totalFocusMinutes + Math.max(1, focusMinutes),
          lastSessionAt: new Date().toISOString(),
        },
      });
    },
    [store, saveStore]
  );

  const handleStartStructuredSmartReview = useCallback(
    (plan: StructuredReviewPlan) => {
      const chosenSubj = plan.targetSubjKey;
      if (!chosenSubj) return;

      const meta = allSubjects.find((s) => s.key === chosenSubj);
      const raw = getQuestionsForSubject(store, chosenSubj, track);
      const allDeck = buildDeckFromQuestions(raw);
      const smartSet = new Set<number>(plan.orderedQuestionNums);
      Object.values(store.questionTelemetry || {}).forEach((e) => {
        if (e && e.track === track && e.subjKey === chosenSubj && (e.wrongCount || 0) > 0) {
          smartSet.add(e.num);
        }
      });
      const existingDeck = deckMap[`${track}:${chosenSubj}`];
      const baseState: SubjectDeckState = {
        mode: 'smart',
        topic: '__ALL__',
        allDeck: existingDeck?.allDeck || allDeck,
        activeDeck: [],
        currentIdx: 0,
        weakNums: existingDeck?.weakNums || smartSet,
      };
      const bmSet = new Set<number>();
      const bmPrefix = `${track}:${chosenSubj}:`;
      (store.bookmarkedQuestions || []).forEach((k) => {
        if (k.startsWith(bmPrefix)) {
          const n = Number(k.slice(bmPrefix.length));
          if (Number.isFinite(n)) bmSet.add(n);
        }
      });
      baseState.activeDeck = filterDeck(baseState, chosenSubj, meta, '__ALL__', {
        bookmarkedNums: bmSet,
        smartTargetNums: smartSet,
        smartOrderedNums: plan.orderedQuestionNums,
      });
      if (baseState.activeDeck.length === 0) {
        baseState.mode = 'exam';
        baseState.activeDeck = filterDeck(baseState, chosenSubj, meta, '__ALL__');
      }

      setCurrentSemester('__ALL__');
      setCurrentSubj(chosenSubj);
      setAbiturientHubStep(false);
      setExamSimActive(false);
      setDeckMap((prev) => ({ ...prev, [`${track}:${chosenSubj}`]: baseState }));
      setActiveView('quiz');
      questionStartTimeRef.current = Date.now();
    },
    [store, track, allSubjects, deckMap]
  );

  const handleJumpToSmartQuestion = useCallback(
    (subjKey: string, num: number) => {
      if (!subjKey) return;
      const meta = allSubjects.find((s) => s.key === subjKey);
      const raw = getQuestionsForSubject(store, subjKey, track);
      const allDeck = buildDeckFromQuestions(raw);
      const existingDeck = deckMap[`${track}:${subjKey}`];
      const baseAll = existingDeck?.allDeck || allDeck;
      const targetIdxInAll = Math.max(0, baseAll.findIndex((q) => q.num === num));
      const nextState: SubjectDeckState = {
        mode: 'all',
        topic: '__ALL__',
        allDeck: baseAll,
        activeDeck: baseAll,
        currentIdx: targetIdxInAll,
        weakNums: existingDeck?.weakNums || new Set<number>(),
      };
      const bmSet = new Set<number>();
      const bmPrefix = `${track}:${subjKey}:`;
      (store.bookmarkedQuestions || []).forEach((k) => {
        if (k.startsWith(bmPrefix)) {
          const n = Number(k.slice(bmPrefix.length));
          if (Number.isFinite(n)) bmSet.add(n);
        }
      });
      nextState.activeDeck = filterDeck(nextState, subjKey, meta, '__ALL__', {
        bookmarkedNums: bmSet,
      });
      const idxInActive = nextState.activeDeck.findIndex((q) => q.num === num);
      nextState.currentIdx = idxInActive >= 0 ? idxInActive : 0;

      setCurrentSemester('__ALL__');
      setCurrentSubj(subjKey);
      setAbiturientHubStep(false);
      setExamSimActive(false);
      setDeckMap((prev) => ({ ...prev, [`${track}:${subjKey}`]: nextState }));
      setActiveView('quiz');
      questionStartTimeRef.current = Date.now();
    },
    [allSubjects, store, track, deckMap]
  );

  const handleStartSmartReview = useCallback(
    (targetSubjKey?: string, _topic?: string) => {
      const targetAnalysis = targetSubjKey
        ? SmartReviewGenerator.analyze(store, track, allSubjects, targetSubjKey, combinedMaterials)
        : smartReviewAnalysis;
      if (
        targetAnalysis.structuredPlan &&
        (!targetSubjKey || targetAnalysis.structuredPlan.targetSubjKey === targetSubjKey)
      ) {
        handleStartStructuredSmartReview(targetAnalysis.structuredPlan);
        return;
      }

      const insights = computeWeakTopicInsights(store, track, allSubjects);
      const chosenSubj =
        targetSubjKey || insights.clusters[0]?.subjKey || currentSubj || allSubjects[0]?.key || '';
      if (!chosenSubj) return;

      const meta = allSubjects.find((s) => s.key === chosenSubj);
      const raw = getQuestionsForSubject(store, chosenSubj, track);
      const allDeck = buildDeckFromQuestions(raw);
      const smartSet = new Set<number>();
      Object.values(store.questionTelemetry || {}).forEach((e) => {
        if (e && e.track === track && e.subjKey === chosenSubj && (e.wrongCount || 0) > 0) {
          smartSet.add(e.num);
        }
      });
      const existingDeck = deckMap[`${track}:${chosenSubj}`];
      const baseState: SubjectDeckState = {
        mode: 'smart',
        topic: '__ALL__',
        allDeck: existingDeck?.allDeck || allDeck,
        activeDeck: [],
        currentIdx: 0,
        weakNums: existingDeck?.weakNums || smartSet,
      };
      const bmSet = new Set<number>();
      const bmPrefix = `${track}:${chosenSubj}:`;
      (store.bookmarkedQuestions || []).forEach((k) => {
        if (k.startsWith(bmPrefix)) {
          const n = Number(k.slice(bmPrefix.length));
          if (Number.isFinite(n)) bmSet.add(n);
        }
      });
      baseState.activeDeck = filterDeck(baseState, chosenSubj, meta, '__ALL__', {
        bookmarkedNums: bmSet,
        smartTargetNums: smartSet,
        smartOrderedNums: targetAnalysis.structuredPlan?.orderedQuestionNums,
      });
      if (baseState.activeDeck.length === 0) {
        baseState.mode = 'exam';
        baseState.activeDeck = filterDeck(baseState, chosenSubj, meta, '__ALL__');
      }

      setCurrentSemester('__ALL__');
      setCurrentSubj(chosenSubj);
      setAbiturientHubStep(false);
      setExamSimActive(false);
      setDeckMap((prev) => ({ ...prev, [`${track}:${chosenSubj}`]: baseState }));
      setActiveView('quiz');
      questionStartTimeRef.current = Date.now();
    },
    [
      store,
      track,
      allSubjects,
      combinedMaterials,
      smartReviewAnalysis,
      handleStartStructuredSmartReview,
      currentSubj,
      deckMap,
    ]
  );

  const handleCreatePersonalShare = useCallback(
    async (
      subjectKeys: string[],
      customTitle?: string,
      options?: { publishToCatalog?: boolean; category?: string }
    ): Promise<CreatedShareInfo | null> => {
      const bundle = buildPersonalShareBundle(
        store,
        subjectKeys,
        profile.name || bssaUser?.name || 'სტუდენტი',
        customTitle
      );
      if (!bundle.subjects.length) return null;
      const questionCount = bundle.subjects.reduce((sum, s) => sum + s.questions.length, 0);
      const materialCount = bundle.subjects.reduce((sum, s) => sum + s.materials.length, 0);
      const res = await publishPersonalShareToCloud(sbClientRef.current, bundle, options);
      if (!res.shareCode || !res.shareUrl) return null;
      if (options?.publishToCatalog) {
        refreshPublicCatalog();
      }
      return {
        shareCode: res.shareCode,
        shareUrl: res.shareUrl,
        title: bundle.title,
        questionCount,
        materialCount,
        cloudSynced: res.ok,
        warning: res.ok ? undefined : res.error,
      };
    },
    [store, profile.name, bssaUser?.name, refreshPublicCatalog]
  );

  const handleImportShareCode = useCallback(
    async (codeRaw: string): Promise<{ ok: boolean; message: string }> => {
      const res = await fetchPersonalShareFromCloud(sbClientRef.current, codeRaw);
      if (!res.ok || !res.bundle) {
        return { ok: false, message: res.error || 'გაზიარებული კრებული ვერ მოიძებნა.' };
      }
      const merged = mergeShareBundleIntoPersonalStore(store, res.bundle);
      saveStore(merged.nextStore);
      setDeckMap({});
      setTrack('personal');
      setCurrentSemester('__ALL__');
      setAbiturientHubStep(false);
      if (merged.firstSubjectKey) {
        setCurrentSubj(merged.firstSubjectKey);
      }
      setActiveView('quiz');
      incrementPublicShareImportCount(sbClientRef.current, codeRaw)
        .then(setPublicCatalog)
        .catch(() => {});
      const msg = `იმპორტირებულია: „${res.bundle.title}“ (+${merged.addedSubjects} საგანი, +${merged.addedQuestions} კითხვა, +${merged.addedMaterials} კონსპექტი)`;
      showShareToast(true, msg);
      return { ok: true, message: msg };
    },
    [store, saveStore, showShareToast]
  );

  const handleBuildShareMarkerForSubject = useCallback(
    async (subjectKey: string): Promise<string | null> => {
      const created = await handleCreatePersonalShare([subjectKey]);
      if (!created) return null;
      return encodeShareChatMarker(
        created.shareCode,
        created.title,
        created.questionCount,
        created.materialCount
      );
    },
    [handleCreatePersonalShare]
  );

  const handleSendShareToPublicChat = useCallback(
    async (share: CreatedShareInfo): Promise<boolean> => {
      const marker = encodeShareChatMarker(
        share.shareCode,
        share.title,
        share.questionCount,
        share.materialCount
      );
      const body = `${marker}\nგაგიზიარეთ სასწავლო კრებული „${share.title}“ — იმპორტი პირდაპირ 1 კლიკით ან ბმულით: ${share.shareUrl}`;

      if (sbClientRef.current) {
        const sbRes = await sendSbPublicMessage(sbClientRef.current, {
          userId: me?.id || clientUid,
          name: profile.name || 'სტუდენტი',
          body,
        });
        if (sbRes.ok) return true;
      }

      try {
        const res = await apiFetch('/api/chat/public', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: clientUid,
            name: profile.name || 'სტუდენტი',
            body,
          }),
        });
        return res.ok;
      } catch {
        return false;
      }
    },
    [me?.id, clientUid, profile.name]
  );

  const handleSendShareToFriend = useCallback(
    async (friendUid: string, share: CreatedShareInfo): Promise<boolean> => {
      const friend = directoryFriends.find((f) => f.uid === friendUid);
      const marker = encodeShareChatMarker(
        share.shareCode,
        share.title,
        share.questionCount,
        share.materialCount
      );
      const body = `${marker}\nგაგიზიარეთ ჩემი სასწავლო კრებული „${share.title}“ (${share.questionCount} კითხვა, ${share.materialCount} კონსპექტი). ბმული: ${share.shareUrl}`;

      if (sbClientRef.current) {
        const sbRes = await sendSbDm(sbClientRef.current, {
          fromUid: clientUid,
          fromName: profile.name || 'სტუდენტი',
          toUid: friendUid,
          toName: friend?.name || 'მეგობარი',
          body,
        });
        if (sbRes.ok) return true;
      }

      try {
        const res = await apiFetch('/api/social/dm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fromUid: clientUid,
            fromName: profile.name || 'სტუდენტი',
            toUid: friendUid,
            toName: friend?.name || 'მეგობარი',
            body,
          }),
        });
        return res.ok;
      } catch {
        return false;
      }
    },
    [directoryFriends, clientUid, profile.name]
  );

  const handleShareSubjectWithFriend = useCallback(
    async (friendUid: string, friendName: string, subjectKey: string): Promise<boolean> => {
      const created = await handleCreatePersonalShare([subjectKey]);
      if (!created) return false;
      const marker = encodeShareChatMarker(
        created.shareCode,
        created.title,
        created.questionCount,
        created.materialCount
      );
      const body = `${marker}\nგაგიზიარეთ სასწავლო საგანი „${created.title}“ (${created.questionCount} კითხვა). ბმული: ${created.shareUrl}`;

      if (sbClientRef.current) {
        const sbRes = await sendSbDm(sbClientRef.current, {
          fromUid: clientUid,
          fromName: profile.name || 'სტუდენტი',
          toUid: friendUid,
          toName: friendName,
          body,
        });
        if (sbRes.ok) return true;
      }
      try {
        const res = await apiFetch('/api/social/dm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fromUid: clientUid,
            fromName: profile.name || 'სტუდენტი',
            toUid: friendUid,
            toName: friendName,
            body,
          }),
        });
        return res.ok;
      } catch {
        return false;
      }
    },
    [handleCreatePersonalShare, clientUid, profile.name]
  );

  // URL Deep-links (?share=PS-..., ?friend=ST-..., ?info=...)
  useEffect(() => {
    if (urlDeepLinkHandledRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const infoParam = params.get('info');
    const shareParam = params.get('share');
    const friendParam = params.get('friend');
    if (!infoParam && !shareParam && !friendParam) {
      urlDeepLinkHandledRef.current = true;
      return;
    }

    urlDeepLinkHandledRef.current = true;

    if (
      infoParam === 'guide' ||
      infoParam === 'schema' ||
      infoParam === 'rules' ||
      infoParam === 'contact'
    ) {
      setInfoTab(infoParam);
      setActiveView('info');
    }

    const cleanUrlParams = () => {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('info');
        url.searchParams.delete('share');
        url.searchParams.delete('friend');
        window.history.replaceState({}, '', url.toString());
      } catch {
        // ignore
      }
    };

    if (shareParam && isValidShareCode(shareParam)) {
      void (async () => {
        const res = await handleImportShareCode(shareParam);
        if (!res.ok) {
          showShareToast(false, res.message);
        }
        cleanUrlParams();
      })();
    } else if (friendParam && /^ST-[A-Z0-9]{4,10}$/i.test(friendParam.trim())) {
      const code = friendParam.trim().toUpperCase();
      void (async () => {
        if (sbClientRef.current) {
          const r = await sendSbFriendRequest(sbClientRef.current, clientUid, { targetCode: code });
          if (r.ok) {
            showShareToast(true, `მეგობრობის მოთხოვნა გაიგზავნა (${code})`);
            refreshDirectoryFriends();
          } else {
            showShareToast(false, r.error || `მომხმარებელი კოდით ${code} ვერ მოიძებნა.`);
          }
        } else {
          setFriendsOpen(true);
        }
        cleanUrlParams();
      })();
    } else {
      cleanUrlParams();
    }
  }, [clientUid, handleImportShareCode, refreshDirectoryFriends, showShareToast]);

  // Record timed exam simulator totals into stats (including Abiturient per-year breakdown)
  const handleRecordExamResult = useCallback(
    (
      correct: number,
      wrong: number,
      elapsedSec: number,
      items?: { question: QuestionItem; isCorrect: boolean }[]
    ) => {
      if (!currentSubj) return;
      const total = correct + wrong;
      const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
      const day = todayKey();
      const prevSubj = store.bySubject[currentSubj] || {
        answered: 0,
        correct: 0,
        wrongOrHard: 0,
        totalTimeSec: 0,
      };
      const prevDay = store.daily[day] || { answered: 0, correct: 0, timeSec: 0 };

      let nextAbitYearStats = store.abiturientYearStats || {};
      if (track === 'abiturient' && Array.isArray(items) && items.length > 0) {
        const perItemSec = items.length > 0 ? elapsedSec / items.length : 0;
        const cloned: Record<string, Record<string, SubjectStats>> = { ...nextAbitYearStats };
        items.forEach(({ question, isCorrect }) => {
          const y = question.year ?? deckMap[`${track}:${currentSubj}`]?.examYear;
          if (typeof y !== 'number' || !Number.isFinite(y)) return;
          const yk = String(y);
          const prevY = cloned[yk] ? { ...cloned[yk] } : {};
          const prevS: SubjectStats = prevY[currentSubj] || {
            answered: 0,
            correct: 0,
            wrongOrHard: 0,
            totalTimeSec: 0,
          };
          prevY[currentSubj] = {
            answered: prevS.answered + 1,
            correct: prevS.correct + (isCorrect ? 1 : 0),
            wrongOrHard: prevS.wrongOrHard + (isCorrect ? 0 : 1),
            totalTimeSec: prevS.totalTimeSec + perItemSec,
          };
          cloned[yk] = prevY;
        });
        nextAbitYearStats = cloned;
      }

      if (pct >= 51) {
        fireCelebration('exam');
      }
      setMissionPassedOpen(true);

      saveStore({
        ...store,
        xpPoints: (store.xpPoints || 0) + (pct >= 51 ? 99 : 25),
        examsPassed: (store.examsPassed || 0) + (pct >= 51 ? 1 : 0),
        bestExamPct: Math.max(store.bestExamPct || 0, pct),
        abiturientYearStats: nextAbitYearStats,
        allTime: {
          answered: store.allTime.answered + total,
          correct: store.allTime.correct + correct,
          wrongOrHard: store.allTime.wrongOrHard + wrong,
          totalTimeSec: store.allTime.totalTimeSec + elapsedSec,
        },
        bySubject: {
          ...store.bySubject,
          [currentSubj]: {
            answered: prevSubj.answered + total,
            correct: prevSubj.correct + correct,
            wrongOrHard: prevSubj.wrongOrHard + wrong,
            totalTimeSec: prevSubj.totalTimeSec + elapsedSec,
          },
        },
        daily: {
          ...store.daily,
          [day]: {
            answered: prevDay.answered + total,
            correct: prevDay.correct + correct,
            timeSec: prevDay.timeSec + elapsedSec,
          },
        },
      });
    },
    [currentSubj, track, deckMap, store, saveStore, fireCelebration]
  );

  // Schedule & Calendar persistence helpers
  const handleSaveSchedule = useCallback(
    (next: ScheduleSlot[]) => {
      saveStore({ ...store, scheduleItems: next });
    },
    [store, saveStore]
  );

  const handleSaveCalendarEvents = useCallback(
    (next: CalendarEvent[]) => {
      saveStore({ ...store, calendarEvents: next });
    },
    [store, saveStore]
  );

  const handleAddConsultationToSchedule = useCallback(
    (slot: Omit<ScheduleSlot, 'id'>) => {
      const created: ScheduleSlot = {
        ...slot,
        id: 'sch_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      };
      saveStore({
        ...store,
        scheduleItems: [...(store.scheduleItems || []), created],
      });
    },
    [store, saveStore]
  );

  const effectiveFriendsCount =
    serverFriendsCount !== null ? serverFriendsCount : (store.friends || []).length;

  const achievementEval = useMemo(
    () =>
      evaluateAchievements({
        store,
        friendsCount: effectiveFriendsCount,
        libraryCount: mergedLibraryItems.length,
      }),
    [store, effectiveFriendsCount, mergedLibraryItems.length]
  );

  // Auto-unlock newly reached achievements and show subtle toast + celebration
  useEffect(() => {
    if (achievementEval.newlyUnlocked.length === 0) return;
    const nowIso = new Date().toISOString();
    const nextUnlocked = { ...(store.unlockedAchievements || {}) };
    achievementEval.newlyUnlocked.forEach((ach) => {
      if (!nextUnlocked[ach.id]) nextUnlocked[ach.id] = nowIso;
    });
    saveStore({ ...store, unlockedAchievements: nextUnlocked });

    const first = achievementEval.newlyUnlocked[0];
    setAchievementToast({ title: first.title, icon: first.icon, xp: first.xp });
    fireCelebration('achievement');
    const t = setTimeout(() => setAchievementToast(null), 4500);
    return () => clearTimeout(t);
  }, [achievementEval.newlyUnlocked, store, saveStore, fireCelebration]);

  const bssaGateActive =
    track === 'bssa' && !bssaUser && ['quiz', 'builder'].includes(activeView);

  // Quiz computed stats
  const totalDeckLen = activeDeckState?.activeDeck.length || 0;
  const currentQ =
    activeDeckState && totalDeckLen > 0
      ? activeDeckState.activeDeck[activeDeckState.currentIdx]
      : null;
  const isTicketMode = currentSubjMeta?.type === 'ticket';

  let sessRight = 0;
  let sessWrong = 0;
  let sessTime = 0;
  let sessTimeCnt = 0;
  const currentQKey = currentQ ? `${track}:${currentSubj}:${currentQ.num}` : '';

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTtsSpeaking(false);
    setTranscriptOpen(false);
    setTextEditDraft(currentQ?.editedTextDraft ?? '');
  }, [currentQKey]);

  (activeDeckState?.activeDeck || []).forEach((q) => {
    if (typeof q.timeSec === 'number') {
      sessTime += q.timeSec;
      sessTimeCnt++;
    }
    if (isTicketMode) {
      if (q.rating === 'right') sessRight++;
      else if (q.rating === 'wrong' || q.rating === 'hard') sessWrong++;
    } else if (q.textEditSubmitted) {
      if ((q.textEditScorePct || 0) >= 85) sessRight++;
      else sessWrong++;
    } else if (q.selected !== null) {
      if (q.selected === q.correct_answer) sessRight++;
      else sessWrong++;
    }
  });
  const sessDone = sessRight + sessWrong;
  const sessPct = sessDone > 0 ? Math.round((sessRight / sessDone) * 100) : 0;
  const avgSec = sessTimeCnt > 0 ? (sessTime / sessTimeCnt).toFixed(1) : '0.0';

  const physicsTopics = useMemo(() => {
    if (track !== 'bssa' || currentSubj !== 'physics') return [];
    return [...new Set((BUILTIN_DATA.physics || []).map((q) => q.topic).filter(Boolean))] as string[];
  }, [track, currentSubj]);

  const dueFlashcardsCount = useMemo(() => {
    const now = Date.now();
    return (store.flashcards || []).filter((c) => c.track === track && isFlashcardDue(c, now)).length;
  }, [store.flashcards, track]);

  const welcomeTotals = useMemo(() => {
    const tracks: TrackMode[] = ['bssa', 'abiturient'];
    let subjectsCount = 0;
    let questionsCount = 0;
    tracks.forEach((tr) => {
      const metas = getAllSubjectsMeta(store, tr);
      subjectsCount += metas.length;
      metas.forEach((m) => {
        questionsCount += getQuestionsForSubject(store, m.key, tr).length;
      });
    });
    return { subjectsCount, questionsCount };
  }, [store]);

  // Saved in-progress tests for "Continue where you left off" cards on Dashboard
  const resumeCards = useMemo(() => {
    const merged: Record<string, SavedDeckProgress> = {};
    const addCandidate = (entry?: SavedDeckProgress) => {
      if (!entry || !entry.deckKey) return;
      const prev = merged[entry.deckKey];
      if (!prev || (entry.updatedAt || '') > (prev.updatedAt || '')) {
        merged[entry.deckKey] = entry;
      }
    };
    Object.values(store.savedTestProgress || {}).forEach(addCandidate);
    Object.values(savedDecksRef.current || {}).forEach(addCandidate);
    Object.entries(deckMap).forEach(([k, state]) => {
      const sep = k.indexOf(':');
      if (sep <= 0) return;
      const tr = k.slice(0, sep) as TrackMode;
      const subjKey = k.slice(sep + 1);
      addCandidate(serializeDeckProgress(tr, subjKey, state));
    });

    return Object.values(merged)
      .map((entry) => {
        const meta = (allTrackSubjects[entry.track] || []).find((s) => s.key === entry.subjKey);
        if (!meta) return null;
        const totalCount =
          Array.isArray(entry.activeNums) && entry.activeNums.length > 0
            ? entry.activeNums.length
            : getQuestionsForSubject(store, entry.subjKey, entry.track).length;
        const answeredCount = Object.keys(entry.answersByNum || {}).length;
        const hasProgress =
          totalCount > 0 &&
          (answeredCount > 0 ||
            (entry.currentIdx || 0) > 0 ||
            Boolean(entry.examYear) ||
            Boolean(entry.examVariant) ||
            entry.mode !== 'all');
        if (!hasProgress) return null;
        return {
          deckKey: entry.deckKey,
          track: entry.track,
          subjKey: entry.subjKey,
          subjName: meta.name,
          icon: meta.icon || 'book',
          color: meta.color || '#38bdf8',
          currentIdx: Math.max(0, Math.min(entry.currentIdx || 0, Math.max(0, totalCount - 1))),
          totalCount,
          answeredCount,
          examYear: entry.examYear ?? null,
          examVariant: entry.examVariant ?? null,
          updatedAt: entry.updatedAt || '',
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }, [store, deckMap, allTrackSubjects]);

  if (showWelcome) {
    return (
      <Suspense fallback={<div className="min-h-screen w-full" style={{ background: 'var(--bg)' }} />}>
        <WelcomeLanding
          siteVersion={store.siteVersion || '2.0'}
          siteConfig={effectiveSiteConfig}
          isAdmin={isAdmin}
          isAuthenticated={Boolean(me || bssaUser)}
          userName={bssaUser?.name || profile.name}
          isLightTheme={isLightTheme(effectiveTheme)}
          disable3d={Boolean(store.disable3d)}
          universities={effectiveUniversities}
          totalSubjectsCount={welcomeTotals.subjectsCount}
          totalQuestionsCount={welcomeTotals.questionsCount}
          onToggleTheme={handleToggleQuickTheme}
          onOpenAuth={(mode) => {
            setAuthInitialMode(mode);
            setAuthModalOpen(true);
          }}
          onEnterPlatform={handleEnterPlatform}
          onUpdateSiteVersion={handleUpdateSiteVersion}
        />

        {authModalOpen && (
          <AuthModal
            isOpen={authModalOpen}
            initialMode={authInitialMode}
            onClose={() => setAuthModalOpen(false)}
            sb={sbClient}
            universities={effectiveUniversities}
            onSuccess={(meta?: AuthSuccessProfileMeta) => {
              setCloudStatus('სინქრონიზებულია');
              if (meta && (meta.name || meta.universityId || meta.facultyId)) {
                persistProfile({
                  ...profile,
                  name: meta.name || profile.name,
                  universityId: meta.universityId || profile.universityId,
                  universityName: meta.universityName || profile.universityName,
                  facultyId: meta.facultyId || profile.facultyId,
                  facultyName: meta.facultyName || profile.facultyName,
                });
              }
              handleEnterPlatform();
            }}
          />
        )}
      </Suspense>
    );
  }

  const xpTotalHud = store.xpPoints || store.allTime.correct * 10;
  const currentStreakDays = store.streakDays || (goalProgress.current > 0 ? 1 : 0);
  const showHudClockRail =
    !store.focusMode &&
    !examSimActive &&
    activeView !== 'whiteboard' &&
    activeView !== 'math3d';

  return (
    <>
    <div className="app-shell">
      <div
        className="dl-backdrop-layer"
        aria-hidden="true"
        style={{ backgroundImage: `url(${dlAmbientBackdrop})` }}
      />
      <div className="dl-backdrop-vignette" aria-hidden="true" />
      {celebration && (
        <Suspense fallback={null}>
          <CelebrationEffects trigger={celebration} />
        </Suspense>
      )}

      <div ref={hudWindowRef} className="dl-hud-stage">
        <Sidebar
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen((v) => !v)}
          onCloseMobile={() => setSidebarOpen(false)}
          track={track}
          activeView={activeView}
          onSelectTrack={handleSelectTrack}
          onSelectView={(view) => navigateOrToggleView(view, true)}
          profile={profile}
          onSaveName={handleSaveName}
          onUpdateAvatar={handleUpdateAvatar}
          onOpenChat={() => setChatOpen((v) => !v)}
          onOpenFriends={() => setFriendsOpen((v) => !v)}
          friendsCount={effectiveFriendsCount}
          onOpenGemini={() => setGeminiOpen((v) => !v)}
          onOpenParameters={openParameters}
          isAuthenticated={Boolean(me || bssaUser)}
          bssaUser={bssaUser}
          isAdmin={isAdmin}
          onBssaLogout={handleBssaLogout}
          onOpenAuth={() => setAuthModalOpen((v) => !v)}
          onLogout={handleLogout}
          unreadChatCount={unreadChat + dmUnreadCount}
          achievementsUnlocked={achievementEval.unlockedCount}
          achievementsTotal={ACHIEVEMENT_DEFINITIONS.length}
          todayAnswered={goalProgress.todayAnswered}
          weekAnswered={goalProgress.weekAnswered}
          goalConfig={goalProgress.config}
          onUpdateGoal={handleUpdateGoal}
          muted={muted}
          onTriggerScreenshot={handleTriggerScreenshot}
          dueFlashcardsCount={dueFlashcardsCount}
          siteConfig={effectiveSiteConfig}
          activeCustomPageId={activeCustomPageId}
          onSelectCustomPage={(pageId) => {
            setExamSimActive(false);
            setActiveCustomPageId(pageId);
            setActiveView('custom_page');
          }}
          lang={lang}
          onToggleLanguage={handleToggleLanguage}
          onOpenTopicTree={() => {
            setTopicTreeSubjKey(currentSubj);
            setTopicTreeOpen(true);
          }}
          onOpenExamPredictor={() => setExamPredictorOpen(true)}
          timerMode={studyTimerMode}
          studyTimerSec={studyTimerSec}
          studyTimerRunning={studyTimerRunning}
          onSwitchTimerMode={handleSwitchTimerMode}
          onToggleStudyTimer={handleToggleStudyTimer}
          onResetStudyTimer={handleResetStudyTimer}
        />

        <div className="wrap dl-hud-window">
          <CompactWorkspaceBar
            store={store}
            track={track}
            activeView={activeView}
            muted={muted}
            examActive={examSimActive}
            isAdmin={isAdmin}
            siteConfig={effectiveSiteConfig}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((v) => !v)}
            onSelectTrack={handleSelectTrack}
            onSelectView={(v) => navigateOrToggleView(v, true)}
            onToggleMute={() => setMuted((m) => !m)}
            onResetSubject={() => {
              if (!currentSubj) return;
              setDeckMap((prev) => {
                const copy = { ...prev };
                delete copy[`${track}:${currentSubj}`];
                return copy;
              });
              questionStartTimeRef.current = Date.now();
            }}
            onOpenExamSetup={() => {
              if (activeView === 'quiz' && examSimActive) {
                setExamSimActive(false);
                return;
              }
              setActiveView('quiz');
              if (track === 'bssa' && !bssaUser) {
                setExamSimActive(false);
                return;
              }
              setExamSimActive(true);
            }}
            onOpenGemini={() => setGeminiOpen((v) => !v)}
            onToggleTheme={handleToggleQuickTheme}
            onOpenWelcome={() => setShowWelcome(true)}
            onOpenCompactCalc={() => setCompactCalcOpen((v) => !v)}
            focusMode={Boolean(store.focusMode)}
            onToggleFocusMode={() => {
              const next = !store.focusMode;
              saveStore({ ...store, focusMode: next });
              if (next && activeView !== 'quiz') {
                setActiveView('quiz');
              }
            }}
            subjects={allSubjects}
            currentSubj={currentSubj}
            onSelectSubject={(k) => {
              setCurrentSubj(k);
              setExamSimActive(false);
              if (activeView !== 'quiz') setActiveView('quiz');
            }}
            studyTimerSec={studyTimerSec}
            studyTimerRunning={studyTimerRunning}
            onToggleStudyTimer={handleToggleStudyTimer}
            onResetStudyTimer={handleResetStudyTimer}
            activeCustomPageId={activeCustomPageId}
            onSelectCustomPage={(pageId) => {
              setExamSimActive(false);
              setActiveCustomPageId(pageId);
              setActiveView('custom_page');
            }}
            lang={lang}
            onToggleLanguage={handleToggleLanguage}
          />

          <div className="dl-hud-main-row">
            <div className="dl-hud-body nice-scroll">
              {showHudClockRail &&
                !(activeView === 'quiz' && !examSimActive && !(track === 'abiturient' && abiturientHubStep)) && (
                  <DyingLightClockPanel
                    compact
                    timerMode={studyTimerMode}
                    secondsLeft={studyTimerSec}
                    timerRunning={studyTimerRunning}
                    onSwitchTimerMode={handleSwitchTimerMode}
                    onToggleTimer={handleToggleStudyTimer}
                    onResetTimer={handleResetStudyTimer}
                    xpTotal={xpTotalHud}
                    goalCurrent={goalProgress.current}
                    goalTarget={goalProgress.target}
                    streakDays={currentStreakDays}
                    lang={lang}
                  />
                )}
        {effectiveSiteConfig.announcementBar?.enabled &&
          effectiveSiteConfig.announcementBar.text?.trim() && (
            <div
              className="ep-focus-hide mb-3 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
              style={{
                background:
                  effectiveSiteConfig.announcementBar.tone === 'ok'
                    ? 'var(--ok-bg)'
                    : effectiveSiteConfig.announcementBar.tone === 'warn'
                    ? 'var(--warn-bg)'
                    : 'var(--subj-soft)',
                border: `1px solid ${
                  effectiveSiteConfig.announcementBar.tone === 'ok'
                    ? 'var(--ok)'
                    : effectiveSiteConfig.announcementBar.tone === 'warn'
                    ? 'var(--warn)'
                    : 'var(--subj-accent)'
                }`,
                color: 'var(--text)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0 font-semibold">
                <Megaphone size={14} className="shrink-0" />
                <span className="truncate">{effectiveSiteConfig.announcementBar.text}</span>
              </div>
              {effectiveSiteConfig.announcementBar.linkUrl &&
                (effectiveSiteConfig.announcementBar.linkUrl.startsWith('http://') ||
                  effectiveSiteConfig.announcementBar.linkUrl.startsWith('https://')) && (
                  <a
                    href={effectiveSiteConfig.announcementBar.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold underline shrink-0"
                    style={{ color: 'var(--subj-text)' }}
                  >
                    <span>ბმული</span>
                    <ExternalLink size={12} />
                  </a>
                )}
            </div>
          )}

        {(myControlStatus?.status === 'muted' || myControlStatus?.status === 'suspended') && (
          <div
            className="mb-3 rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs"
            style={{
              background: 'var(--bad-bg)',
              border: '1px solid var(--bad)',
              color: 'var(--text)',
            }}
          >
            <ShieldAlert size={16} className="shrink-0" style={{ color: 'var(--bad)' }} />
            <div className="min-w-0">
              <span className="font-extrabold">
                {myControlStatus.status === 'suspended'
                  ? 'ანგარიში დროებით შეზღუდულია ადმინისტრატორის მიერ.'
                  : 'ჩატი და კომენტარების სესია დროებით შეზღუდულია.'}
              </span>
              {myControlStatus.reason && (
                <span className="ml-1.5" style={{ color: 'var(--muted)' }}>
                  ({myControlStatus.reason})
                </span>
              )}
            </div>
          </div>
        )}

        <Suspense
          fallback={
            <div className="card p-6 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              სექცია იტვირთება...
            </div>
          }
        >
        {/* BSSA Authorization Gate for BSSA Student Section */}
        {bssaGateActive ? (
          <BssaAuthGate
            clientUid={clientUid}
            onAuthenticated={handleBssaAuthenticated}
            onSwitchToAbiturient={() => handleSelectTrack('abiturient')}
          />
        ) : (
          <>
            {/* 1. Quiz View (Practice Mode, Abiturient Subject Hub, OR Timed Exam Simulator) */}
            {activeView === 'quiz' && (
          examSimActive ? (
            <ExamSimulator
              sb={sbClient}
              track={track}
              subjectMeta={currentSubjMeta}
              allQuestions={getQuestionsForSubject(store, currentSubj, track)}
              topics={physicsTopics}
              onRecordResult={handleRecordExamResult}
              onExit={() => setExamSimActive(false)}
              onAskGeminiFollowUp={(promptText) => {
                setGeminiPendingPrompt({ text: promptText, nonce: Date.now() });
                setGeminiOpen(true);
              }}
            />
          ) : track === 'abiturient' && abiturientHubStep ? (
            <div id="view-quiz" className="space-y-3">
              <AbiturientSubjectHub
                store={store}
                semesters={semesters}
                allSubjects={allSubjects}
                currentSemester={currentSemester}
                currentSubj={currentSubj}
                defaultExpanded
                isAdmin={isAdmin}
                titleOverride="აბიტურიენტები — აირჩიე საგანი"
                subtitleOverride="დააჭირე საგანს წლებისა და ვარიანტების ფანჯრის გასახსნელად"
                onSelectSemester={setCurrentSemester}
                onSelectSubject={(subjKey) => {
                  setCurrentSubj(subjKey);
                  setAbiturientHubStep(false);
                  setExamSimActive(false);
                  questionStartTimeRef.current = Date.now();
                }}
                onStartQuizWithVariant={(subjKey, opts) => {
                  const k = `abiturient:${subjKey}`;
                  const reqYear = opts?.year ?? null;
                  const reqVariant = opts?.variant ?? null;
                  const reqTaskKind = opts?.taskKind || 'all';
                  const meta = getAllSubjectsMeta(store, 'abiturient').find((s) => s.key === subjKey);
                  const existingLive = deckMap[k];
                  const savedLocal = savedDecksRef.current[k];
                  const savedCloud = store.savedTestProgress?.[k];
                  const existingSaved =
                    savedLocal && savedCloud
                      ? (savedCloud.updatedAt || '') > (savedLocal.updatedAt || '')
                        ? savedCloud
                        : savedLocal
                      : savedLocal || savedCloud;

                  const matchesFilter = (st?: {
                    examYear?: number | null;
                    examVariant?: string | null;
                    taskKind?: 'all' | 'listening' | 'text_edit';
                  }) =>
                    Boolean(st) &&
                    (st!.examYear ?? null) === reqYear &&
                    (st!.examVariant ?? null) === reqVariant &&
                    (st!.taskKind || 'all') === reqTaskKind;

                  if (matchesFilter(existingLive)) {
                    setCurrentSubj(subjKey);
                    setAbiturientHubStep(false);
                    setExamSimActive(false);
                    setActiveView('quiz');
                    questionStartTimeRef.current = Date.now();
                    return;
                  }

                  const raw = getQuestionsForSubject(store, subjKey, 'abiturient');
                  let nextState: SubjectDeckState;
                  if (matchesFilter(existingSaved)) {
                    nextState = hydrateDeckFromSaved(raw, existingSaved, subjKey, meta, currentSemester, {
                      bookmarkedNums: trackBookmarkedNums,
                      smartTargetNums: smartTargetNumsForSubj,
                      smartOrderedNums: smartOrderedNumsForSubj,
                    });
                  } else {
                    const allDeck = buildDeckFromQuestions(raw);
                    nextState = {
                      mode: 'all',
                      topic: '__ALL__',
                      examYear: reqYear,
                      examVariant: reqVariant,
                      taskKind: reqTaskKind,
                      allDeck,
                      activeDeck: allDeck,
                      currentIdx: 0,
                      weakNums: new Set(),
                    };
                    nextState.activeDeck = filterDeck(nextState, subjKey, meta, currentSemester, {
                      bookmarkedNums: trackBookmarkedNums,
                      smartTargetNums: smartTargetNumsForSubj,
                      smartOrderedNums: smartOrderedNumsForSubj,
                    });
                  }
                  setDeckMap((prev) => ({ ...prev, [k]: nextState }));
                  setCurrentSubj(subjKey);
                  setAbiturientHubStep(false);
                  setExamSimActive(false);
                  setActiveView('quiz');
                  questionStartTimeRef.current = Date.now();
                }}
                onSaveSubjectExamVariants={handleSaveSubjectExamVariants}
                onOpenBuilderForTask={(opts) => {
                  setTrack('abiturient');
                  setCurrentSubj(opts.subjKey);
                  setBuilderTarget({
                    tab: 'questions',
                    mode: opts.mode || 'standard',
                    subjectKey: opts.subjKey,
                    year: opts.year,
                    variant: opts.variant,
                    nonce: Date.now(),
                  });
                  setAbiturientHubStep(false);
                  setActiveView(isAdmin ? 'builder' : 'personal_builder');
                }}
                onOpenAddGroup={() => {
                  setNewSemesterInput('');
                  setAddSemesterOpen((v) => !v);
                }}
                onToggleStar={handleToggleSubjectStar}
                onToggleTag={handleToggleSubjectTag}
              />
            </div>
          ) : (
            <div id="view-quiz" className="space-y-2.5">
              {/* Compact Quiz Header + Stats Strip + 1-Click Focus Mode + Collapsible Tools & Subjects */}
              <div
                className="rounded-xl p-2.5 sm:p-3 space-y-2"
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-sm sm:text-base shrink-0"
                      style={{
                        background: 'var(--subj-soft)',
                        border: '1px solid var(--subj-accent)',
                      }}
                    >
                      {currentSubjMeta?.icon || <BookOpen size={15} />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="m-0 text-sm sm:text-base font-extrabold truncate font-serif-official">
                          {currentSubjMeta?.name || 'აირჩიე საგანი'}
                        </h2>
                        <span className="text-[11px] sm:text-xs font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                          {getTrackLabel(track, true)} ·{' '}
                          {currentSubj ? getQuestionsForSubject(store, currentSubj, track).length : 0} კითხვა
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {track === 'abiturient' && (
                      <button
                        type="button"
                        className="ep-focus-hide ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] font-bold inline-flex items-center gap-1.5"
                        style={{ borderColor: 'var(--subj-accent)', color: 'var(--subj-text)' }}
                        onClick={() => setAbiturientHubStep(true)}
                      >
                        <Layers size={13} />
                        <span className="hidden sm:inline">წლები და ვარიანტები</span>
                        <span className="sm:hidden">წლები</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => saveStore({ ...store, focusMode: !store.focusMode })}
                      aria-pressed={Boolean(store.focusMode)}
                      title="ფოკუს რეჟიმი — ყურადღების გაფანტვის გარეშე (არჩევანი ინახება)"
                      className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] font-bold inline-flex items-center gap-1.5 ${
                        store.focusMode ? 'active' : ''
                      }`}
                      style={
                        store.focusMode
                          ? {
                              background: 'var(--subj-soft)',
                              borderColor: 'var(--subj-accent)',
                              color: 'var(--subj-text)',
                            }
                          : undefined
                      }
                    >
                      <Focus size={14} />
                      <span>{store.focusMode ? 'ფოკუსი: ჩართ.' : 'ფოკუს რეჟიმი'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQuizToolsOpen((v) => !v)}
                      aria-expanded={quizToolsOpen}
                      title="ფილტრები, Smart Review, რუკა, შავი ფურცელი, მინაწერი და სხვა ხელსაწყოები"
                      className={`ep-focus-hide ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] font-bold inline-flex items-center gap-1.5 ${
                        quizToolsOpen ? 'active' : ''
                      }`}
                    >
                      <SlidersHorizontal size={13} />
                      <span>ხელსაწყოები</span>
                      {quizToolsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSubjectCatalogCollapsed((v) => !v)}
                      aria-expanded={!subjectCatalogCollapsed}
                      title={
                        subjectCatalogCollapsed
                          ? lang === 'en'
                            ? 'Expand subject selector'
                            : 'საგნების პანელის გაშლა'
                          : lang === 'en'
                          ? 'Collapse subject selector'
                          : 'საგნების პანელის აკეცვა'
                      }
                      className={`ep-focus-hide ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] font-bold inline-flex items-center gap-1 ${
                        !subjectCatalogCollapsed ? 'active' : ''
                      }`}
                    >
                      {subjectCatalogCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                      <span>
                        {subjectCatalogCollapsed
                          ? lang === 'en'
                            ? 'Subjects'
                            : 'საგნები'
                          : lang === 'en'
                          ? 'Collapse'
                          : 'აკეცვა'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Clear Session Stats Strip with Georgian Labels & Descriptive Tooltips */}
                <div
                  className="flex items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-bold tabular-nums px-2.5 py-1.5 rounded-lg flex-wrap"
                  style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                >
                  <span title="მიმდინარე კითხვა / სულ კითხვები ამ ტესტში">
                    კითხვა:{' '}
                    {totalDeckLen > 0 ? `${(activeDeckState?.currentIdx || 0) + 1}/${totalDeckLen}` : '0/0'}
                  </span>
                  <span aria-hidden="true" style={{ color: 'var(--border)' }}>|</span>
                  <span
                    className="inline-flex items-center gap-1"
                    style={{ color: 'var(--ok)' }}
                    title="სწორი პასუხების რაოდენობა მიმდინარე სესიაში"
                  >
                    <CheckCircle2 size={13} />
                    <span>სწორი: {sessRight}</span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1"
                    style={{ color: 'var(--bad)' }}
                    title="შეცდომების რაოდენობა მიმდინარე სესიაში"
                  >
                    <XCircle size={13} />
                    <span>შეცდომა: {sessWrong}</span>
                  </span>
                  <span title="სწორი პასუხების წილი პროცენტებში (სიზუსტე)">
                    სიზუსტე: {sessPct}%
                  </span>
                  <span
                    className="inline-flex items-center gap-1"
                    style={{ color: 'var(--muted)' }}
                    title="ერთ კითხვაზე დახარჯული საშუალო დრო წამებში"
                  >
                    <Clock size={12} />
                    <span>საშ. დრო: {avgSec} წმ</span>
                  </span>
                  {activeDeckState && (activeDeckState.currentIdx > 0 || sessDone > 0) && (
                    <>
                      <span aria-hidden="true" style={{ color: 'var(--border)' }}>|</span>
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-extrabold"
                        style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
                        title="პროგრესი ავტომატურად შენახულია — გასვლის შემდეგაც ზუსტად აქ გააგრძელებ"
                      >
                        <PlayCircle size={12} />
                        <span>გაგრძელება</span>
                      </span>
                    </>
                  )}
                </div>

                {!subjectCatalogCollapsed && (
                  <div className="ep-focus-hide space-y-2.5 pt-1">
                {/* Horizontal Semesters Bar + Inline '+' Button */}
                {(track === 'bssa' || track === 'personal') && (semesters.length > 0 || canManageContent) && (
                  <div className="flex items-center gap-1.5 overflow-x-auto nice-scroll pb-0.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setCurrentSemester('__ALL__')}
                      className="ep-btn !py-1.5 !px-3 text-xs font-bold whitespace-nowrap shrink-0 min-h-[32px]"
                      style={{
                        background: currentSemester === '__ALL__' ? 'var(--subj-soft)' : 'var(--card-2)',
                        color: currentSemester === '__ALL__' ? 'var(--subj-text)' : 'var(--muted)',
                        borderColor: currentSemester === '__ALL__' ? 'var(--subj-accent)' : 'var(--border)',
                      }}
                    >
                      {track === 'personal' ? 'ყველა კატეგორია' : 'ყველა სემესტრი'}
                    </button>
                    {semesters.map((sem) => {
                      const active = currentSemester === sem;
                      return (
                        <button
                          key={sem}
                          type="button"
                          onClick={() => setCurrentSemester(sem)}
                          className="ep-btn !py-1.5 !px-3 text-xs font-bold whitespace-nowrap shrink-0 min-h-[32px]"
                          style={{
                            background: active ? 'var(--subj-soft)' : 'var(--card-2)',
                            color: active ? 'var(--subj-text)' : 'var(--muted)',
                            borderColor: active ? 'var(--subj-accent)' : 'var(--border)',
                          }}
                        >
                          {sem}
                        </button>
                      );
                    })}
                    {canManageContent && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewSemesterInput('');
                          setAddSemesterOpen((v) => !v);
                        }}
                        title={track === 'personal' ? 'ახალი კატეგორიის დამატება' : 'ახალი სემესტრის დამატება'}
                        aria-label={track === 'personal' ? 'ახალი კატეგორიის დამატება' : 'ახალი სემესტრის დამატება'}
                        className="ep-btn primary !p-1.5 min-w-[32px] min-h-[32px] shrink-0 flex items-center justify-center"
                      >
                        <Plus size={14} />
                      </button>
                    )}
                  </div>
                )}

                {/* Subject Favorites & Tags Filter Strip */}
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
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setSubjectFilterMode('all')}
                        className="px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap"
                        style={{
                          background: subjectFilterMode === 'all' ? 'var(--subj-soft)' : 'var(--card-2)',
                          color: subjectFilterMode === 'all' ? 'var(--subj-text)' : 'var(--muted)',
                          border: `1px solid ${subjectFilterMode === 'all' ? 'var(--subj-accent)' : 'var(--border)'}`,
                        }}
                      >
                        ყველა საგანი
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSubjectFilterMode((prev) => (prev === 'starred' ? 'all' : 'starred'))
                        }
                        className="px-2.5 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                        style={{
                          background: subjectFilterMode === 'starred' ? 'var(--subj-soft)' : 'var(--card-2)',
                          color: subjectFilterMode === 'starred' ? 'var(--subj-text)' : 'var(--muted)',
                          border: `1px solid ${subjectFilterMode === 'starred' ? 'var(--subj-accent)' : 'var(--border)'}`,
                        }}
                      >
                        <Star size={11} className={subjectFilterMode === 'starred' ? 'fill-current' : ''} />
                        <span>რჩეულები</span>
                        <span className="tabular-nums opacity-80">({favCount})</span>
                      </button>
                      {usedTags.map((tagName) => {
                        const active = subjectFilterMode === tagName;
                        return (
                          <button
                            key={tagName}
                            type="button"
                            onClick={() =>
                              setSubjectFilterMode((prev) => (prev === tagName ? 'all' : tagName))
                            }
                            className="px-2 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                            style={{
                              background: active ? 'var(--subj-soft)' : 'var(--card-2)',
                              color: active ? 'var(--subj-text)' : 'var(--muted)',
                              border: `1px solid ${active ? 'var(--subj-accent)' : 'var(--border)'}`,
                            }}
                          >
                            <Tag size={10} />
                            <span>{tagName}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}

                {/* Prominent Enlarged Subject Selector Grid */}
                {visibleSubjects.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1" style={{ color: 'var(--muted)' }}>
                    <span>
                      {subjectFilterMode !== 'all'
                        ? 'არჩეული ფილტრით საგნები არ მოიძებნა.'
                        : 'ამ მიმართულებაში საგნები ჯერ არ არის.'}
                    </span>
                    <div className="flex items-center gap-2">
                      {subjectFilterMode !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setSubjectFilterMode('all')}
                          className="ep-btn !py-1 !px-2.5 text-xs"
                        >
                          ფილტრის გასუფთავება
                        </button>
                      )}
                      {canManageContent && (
                        <button
                          type="button"
                          onClick={() => setActiveView(track === 'personal' || !isAdmin ? 'personal_builder' : 'builder')}
                          className="ep-btn primary !py-1.5 !px-3 text-xs inline-flex items-center gap-1"
                        >
                          <Plus size={13} />
                          <span>საგნის შექმნა</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div
                    ref={quizCatalogRef}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 pt-1"
                  >
                    {visibleSubjects.map((m) => {
                      const totalQ = getQuestionsForSubject(store, m.key, track).length;
                      const isActive = m.key === currentSubj;
                      const isStarred = (store.favoriteSubjects || []).includes(m.key);
                      const subjTags = store.subjectTags?.[m.key] || [];
                      const isStrictLocked =
                        Boolean(store.strictStaticAccent) ||
                        effectiveTheme === 'gov-strict' ||
                        effectiveTheme === 'gov-dark';
                      const colorInfo = computeSoftAndTextFromColor(m.color || '#38bdf8', effectiveTheme);
                      const cardSoftBg = isStrictLocked ? 'var(--subj-soft)' : colorInfo.soft;
                      const cardText = isStrictLocked ? 'var(--subj-text)' : colorInfo.text;
                      const cardBorder = isStrictLocked
                        ? 'var(--subj-accent)'
                        : m.color || 'var(--subj-accent)';
                      const isTagEditorOpen = editingTagsSubjKey === m.key;

                      return (
                        <div
                          key={m.key}
                          className="relative rounded-xl flex flex-col transition-colors overflow-hidden"
                          style={{
                            background: isActive ? cardSoftBg : 'var(--card-2)',
                            color: isActive ? cardText : 'var(--text)',
                            border: `1.5px solid ${isActive ? cardBorder : 'var(--border)'}`,
                          }}
                        >
                          <div className="flex items-stretch justify-between">
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => {
                                setCurrentSubj(m.key);
                                setExamSimActive(false);
                                setSubjectCatalogCollapsed(true);
                                questionStartTimeRef.current = Date.now();
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setCurrentSubj(m.key);
                                  setExamSimActive(false);
                                  setSubjectCatalogCollapsed(true);
                                  questionStartTimeRef.current = Date.now();
                                }
                              }}
                              className="min-h-[54px] py-2 px-2.5 flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer hover:bg-[var(--card-hover)]"
                            >
                              <span
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
                                style={{
                                  background: isActive ? 'var(--card)' : cardSoftBg,
                                  border: `1px solid ${isStrictLocked ? 'var(--border)' : m.color || 'var(--border)'}`,
                                }}
                              >
                                {m.icon}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-xs font-extrabold leading-tight line-clamp-1">{m.name}</span>
                                <span
                                  className="block text-[10px] font-semibold tabular-nums truncate mt-0.5"
                                  style={{ color: isActive ? cardText : 'var(--muted)' }}
                                >
                                  {totalQ} {lang === 'en' ? 'Q' : 'კითხვა'}{m.semester ? ` · ${m.semester}` : ''}
                                </span>
                                {subjTags.length > 0 && (
                                  <span
                                    className="block text-[9.5px] font-semibold truncate mt-0.5"
                                    style={{ color: isActive ? cardText : 'var(--subj-text)' }}
                                  >
                                    {subjTags.map((tg, i) => (
                                      <React.Fragment key={tg}>
                                        {i > 0 && <span style={{ color: 'var(--muted)' }}> · </span>}
                                        <span>#{tg}</span>
                                      </React.Fragment>
                                    ))}
                                  </span>
                                )}
                              </span>
                            </div>

                            {/* Seamless Full-Height Right Edge Action Dock for Tag & Star */}
                            <div className="ep-focus-hide shrink-0 w-8 self-stretch flex flex-col border-l border-[var(--border)]">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingTagsSubjKey(isTagEditorOpen ? null : m.key);
                                  setCustomTagDraft('');
                                }}
                                title={lang === 'en' ? 'Manage tags' : 'თეგების მართვა'}
                                aria-label={lang === 'en' ? 'Manage tags' : 'თეგების მართვა'}
                                className="flex-1 w-full flex items-center justify-center transition-colors cursor-pointer border-0 border-b border-[var(--border)]"
                                style={{
                                  background: isTagEditorOpen ? 'var(--subj-soft)' : 'transparent',
                                  color: isTagEditorOpen ? 'var(--subj-text)' : 'var(--muted)',
                                }}
                              >
                                <Tag size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleSubjectStar(m.key);
                                }}
                                title={isStarred ? (lang === 'en' ? 'Remove star' : 'რჩეულიდან ამოღება') : (lang === 'en' ? 'Add star' : 'რჩეულში დამატება')}
                                aria-label={isStarred ? 'რჩეულიდან ამოღება' : 'რჩეულში დამატება'}
                                className="flex-1 w-full flex items-center justify-center transition-colors cursor-pointer border-0"
                                style={{
                                  background: isStarred ? 'var(--warn-soft)' : 'transparent',
                                  color: isStarred ? 'var(--warn)' : 'var(--muted)',
                                }}
                              >
                                <Star size={13} className={isStarred ? 'fill-current' : ''} />
                              </button>
                            </div>
                          </div>

                          {/* Inline Tag Manager Popover */}
                          {isTagEditorOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="p-2.5 space-y-2 rounded-b-xl"
                              style={{
                                background: 'var(--card)',
                                borderTop: '1px solid var(--border)',
                              }}
                            >
                              <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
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
                                      onClick={() => handleToggleSubjectTag(m.key, tg)}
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
                                  if (!subjTags.includes(customTagDraft.trim())) {
                                    handleToggleSubjectTag(m.key, customTagDraft.trim());
                                  }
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
                                  className="ep-input !py-1 !px-2 text-[11px] flex-1 min-h-[28px]"
                                />
                                <button
                                  type="submit"
                                  className="ep-btn primary !py-1 !px-2 text-[11px] min-h-[28px]"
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
                  </div>
                )}
              </div>

              {/* Consolidated Collapsible "ხელსაწყოები" Drawer (Collapsed by Default During Quiz) */}
              {quizToolsOpen && !store.focusMode && (
                <div
                  className="ep-focus-hide rounded-xl p-3 space-y-3"
                  style={{
                    background: 'var(--card)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {showHudClockRail && (
                    <div className="lg:hidden">
                      <DyingLightClockPanel
                        compact
                        timerMode={studyTimerMode}
                        secondsLeft={studyTimerSec}
                        timerRunning={studyTimerRunning}
                        onSwitchTimerMode={handleSwitchTimerMode}
                        onToggleTimer={handleToggleStudyTimer}
                        onResetTimer={handleResetStudyTimer}
                        xpTotal={xpTotalHud}
                        goalCurrent={goalProgress.current}
                        goalTarget={goalProgress.target}
                        streakDays={currentStreakDays}
                        lang={lang}
                      />
                    </div>
                  )}

                  {/* Question-Specific & Study Tools */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {currentSubj && currentQ && (() => {
                      const compKey = questionCompositeKey(track, currentSubj, currentQ.num);
                      const isBm = (store.bookmarkedQuestions || []).includes(compKey);
                      const hasNote = Boolean((store.questionNotes || {})[compKey]);
                      const noteOpen = openNoteKey === compKey;
                      const isFlagged = Boolean(flaggedQNums[compKey]);
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setFlaggedQNums((prev) => ({
                                ...prev,
                                [compKey]: !prev[compKey],
                              }))
                            }
                            title="კითხვის მონიშვნა დროშით გადასამოწმებლად"
                            className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5 ${
                              isFlagged ? 'active' : ''
                            }`}
                            style={isFlagged ? { color: 'var(--warn)', borderColor: 'var(--warn)' } : undefined}
                          >
                            <Flag size={13} fill={isFlagged ? 'currentColor' : 'none'} />
                            <span>{isFlagged ? t('quiz_flagged', lang) : t('quiz_flag', lang)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuestionMapOpen((v) => !v)}
                            title="კითხვების რუკა (სწრაფი ნავიგაცია)"
                            className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5 ${
                              questionMapOpen ? 'active' : ''
                            }`}
                          >
                            <LayoutGrid size={13} />
                            <span>{t('quiz_map', lang)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setScratchpadOpen((v) => !v)}
                            title="შავი ფურცელი (ჩანაწერებისთვის)"
                            className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5 ${
                              scratchpadOpen || scratchpadText.trim() ? 'active' : ''
                            }`}
                          >
                            <PenLine size={13} />
                            <span>{t('quiz_scratchpad', lang)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleBookmark(currentSubj, currentQ.num)}
                            title={isBm ? 'რჩეულებიდან ამოშლა' : 'რჩეულებში შენახვა'}
                            className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5 ${
                              isBm ? 'active' : ''
                            }`}
                          >
                            <Bookmark size={13} fill={isBm ? 'currentColor' : 'none'} />
                            <span>{isBm ? t('quiz_bookmarked_badge', lang) : t('quiz_bookmark', lang)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (noteOpen) {
                                setOpenNoteKey(null);
                              } else {
                                setOpenNoteKey(compKey);
                                setNoteDraft((store.questionNotes || {})[compKey] || '');
                              }
                            }}
                            title="პირადი მინაწერი კითხვაზე"
                            className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5 ${
                              hasNote || noteOpen ? 'active' : ''
                            }`}
                          >
                            <StickyNote size={13} />
                            <span>{hasNote ? t('quiz_note_done', lang) : t('quiz_note', lang)}</span>
                          </button>
                        </>
                      );
                    })()}

                    <button
                      type="button"
                      className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5 font-bold ${
                        memeCardVisible ? 'active' : ''
                      }`}
                      onClick={() => setMemeCardVisible((v) => !v)}
                    >
                      <Film size={13} />
                      <span>{memeCardVisible ? 'მედია ფლეიერი: ჩართ.' : 'მედია ფლეიერი'}</span>
                    </button>

                    <button
                      type="button"
                      className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1 font-bold"
                      onClick={() => setCompactCalcOpen((v) => !v)}
                      title="კომპაქტური კალკულატორი და კონვერტერი (Alt+C)"
                    >
                      <Calculator size={13} />
                      <span>კალკულატორი</span>
                    </button>

                    <button
                      type="button"
                      className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1 font-bold"
                      style={{ borderColor: 'var(--subj-accent)', color: 'var(--subj-text)' }}
                      onClick={() => setGeminiOpen((v) => !v)}
                      title="Gemini AI ასისტენტის გახსნა (Alt+G)"
                    >
                      <Sparkles size={13} />
                      <span>AI ტუტორი</span>
                    </button>
                  </div>

                  {/* Filters & Deck Mode Controls */}
                  <div className="flex items-center gap-2 flex-wrap pt-1" style={{ borderTop: '1px solid var(--border)' }}>
                    <div
                      className="inline-flex items-center gap-0.5 p-0.5 rounded-lg flex-wrap"
                      style={{
                        background: 'var(--card-2)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <button
                        type="button"
                        className={`px-2.5 py-1 rounded-md text-xs font-bold min-h-[30px] cursor-pointer transition-colors ${
                          activeDeckState?.mode === 'all' ? 'shadow-sm' : ''
                        }`}
                        style={{
                          background: activeDeckState?.mode === 'all' ? 'var(--subj-soft)' : 'transparent',
                          color: activeDeckState?.mode === 'all' ? 'var(--subj-text)' : 'var(--muted)',
                        }}
                        onClick={() => {
                          if (!currentSubj) return;
                          updateDeckState(currentSubj, (p) => {
                            const next = { ...p, mode: 'all' as const, currentIdx: 0 };
                            next.activeDeck = filterDeck(next, currentSubj, currentSubjMeta, currentSemester, deckFilterOptions);
                            return next;
                          });
                          questionStartTimeRef.current = Date.now();
                        }}
                      >
                        {t('quiz_all', lang)}
                      </button>

                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md text-xs font-bold min-h-[30px] cursor-pointer transition-colors tabular-nums"
                        style={{
                          background: activeDeckState?.mode === 'wrong' ? 'var(--subj-soft)' : 'transparent',
                          color: activeDeckState?.mode === 'wrong' ? 'var(--subj-text)' : 'var(--muted)',
                        }}
                        onClick={() => {
                          if (!currentSubj) return;
                          updateDeckState(currentSubj, (p) => {
                            const next = { ...p, mode: 'wrong' as const, currentIdx: 0 };
                            next.activeDeck = filterDeck(next, currentSubj, currentSubjMeta, currentSemester, deckFilterOptions);
                            return next;
                          });
                          questionStartTimeRef.current = Date.now();
                        }}
                      >
                        {t('quiz_mistakes', lang)} ({activeDeckState?.weakNums.size || 0})
                      </button>

                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md text-xs font-bold min-h-[30px] cursor-pointer transition-colors tabular-nums"
                        style={{
                          background: activeDeckState?.mode === 'exam' ? 'var(--subj-soft)' : 'transparent',
                          color: activeDeckState?.mode === 'exam' ? 'var(--subj-text)' : 'var(--muted)',
                        }}
                        onClick={() => {
                          if (!currentSubj) return;
                          updateDeckState(currentSubj, (p) => {
                            const next = { ...p, mode: 'exam' as const, currentIdx: 0 };
                            next.activeDeck = filterDeck(next, currentSubj, currentSubjMeta, currentSemester, deckFilterOptions);
                            return next;
                          });
                          questionStartTimeRef.current = Date.now();
                        }}
                      >
                        {t('quiz_random', lang)} ({currentSubj === 'it' ? 30 : 20})
                      </button>

                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md text-xs font-bold min-h-[30px] cursor-pointer transition-colors tabular-nums"
                        style={{
                          background: activeDeckState?.mode === 'bookmarked' ? 'var(--subj-soft)' : 'transparent',
                          color: activeDeckState?.mode === 'bookmarked' ? 'var(--subj-text)' : 'var(--muted)',
                        }}
                        onClick={() => {
                          if (!currentSubj) return;
                          updateDeckState(currentSubj, (p) => {
                            const next = { ...p, mode: 'bookmarked' as const, currentIdx: 0 };
                            next.activeDeck = filterDeck(next, currentSubj, currentSubjMeta, currentSemester, deckFilterOptions);
                            return next;
                          });
                          questionStartTimeRef.current = Date.now();
                        }}
                      >
                        {t('quiz_bookmarked', lang)} ({trackBookmarkedNums.size})
                      </button>

                      {smartTargetNumsForSubj.size > 0 && (
                        <button
                          type="button"
                          className="px-2.5 py-1 rounded-md text-xs font-bold min-h-[30px] cursor-pointer transition-colors tabular-nums"
                          style={{
                            background: activeDeckState?.mode === 'smart' ? 'var(--subj-soft)' : 'transparent',
                            color: activeDeckState?.mode === 'smart' ? 'var(--subj-text)' : 'var(--muted)',
                          }}
                          onClick={() => {
                            if (!currentSubj) return;
                            updateDeckState(currentSubj, (p) => {
                              const next = { ...p, mode: 'smart' as const, currentIdx: 0 };
                              next.activeDeck = filterDeck(next, currentSubj, currentSubjMeta, currentSemester, deckFilterOptions);
                              return next;
                            });
                            questionStartTimeRef.current = Date.now();
                          }}
                        >
                          {t('quiz_smart', lang)} ({smartTargetNumsForSubj.size})
                        </button>
                      )}
                    </div>

                    {/* Listening / Text-Editing Specialized Sub-Mode Filter */}
                    {(() => {
                      const deckItems = activeDeckState?.allDeck || [];
                      const listenCount = deckItems.filter(
                        (q) => q.questionKind === 'listening' || Boolean(q.audioUrl)
                      ).length;
                      const textEditCount = deckItems.filter(
                        (q) =>
                          q.questionKind === 'text_edit' ||
                          (Boolean(q.incorrectText) && Boolean(q.correctText))
                      ).length;
                      if (!listenCount && !textEditCount) return null;
                      const activeTaskKind = activeDeckState?.taskKind || 'all';
                      return (
                        <div
                          className="inline-flex items-center gap-0.5 p-0.5 rounded-lg flex-wrap"
                          style={{
                            background: 'var(--card-2)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (!currentSubj) return;
                              updateDeckState(currentSubj, (p) => {
                                const next = { ...p, taskKind: 'all' as const, currentIdx: 0 };
                                next.activeDeck = filterDeck(next, currentSubj, currentSubjMeta, currentSemester, deckFilterOptions);
                                return next;
                              });
                            }}
                            className="px-2 py-1 rounded-md text-xs font-bold min-h-[30px] cursor-pointer"
                            style={{
                              background: activeTaskKind === 'all' ? 'var(--subj-soft)' : 'transparent',
                              color: activeTaskKind === 'all' ? 'var(--subj-text)' : 'var(--muted)',
                            }}
                          >
                            ყველა ტიპი
                          </button>
                          {listenCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!currentSubj) return;
                                updateDeckState(currentSubj, (p) => {
                                  const next = { ...p, taskKind: 'listening' as const, currentIdx: 0 };
                                  next.activeDeck = filterDeck(next, currentSubj, currentSubjMeta, currentSemester, deckFilterOptions);
                                  return next;
                                });
                              }}
                              className="px-2 py-1 rounded-md text-xs font-bold min-h-[30px] cursor-pointer inline-flex items-center gap-1 tabular-nums"
                              style={{
                                background: activeTaskKind === 'listening' ? 'var(--subj-soft)' : 'transparent',
                                color: activeTaskKind === 'listening' ? 'var(--subj-text)' : 'var(--muted)',
                              }}
                            >
                              <Headphones size={12} />
                              <span>მოსასმენი ({listenCount})</span>
                            </button>
                          )}
                          {textEditCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!currentSubj) return;
                                updateDeckState(currentSubj, (p) => {
                                  const next = { ...p, taskKind: 'text_edit' as const, currentIdx: 0 };
                                  next.activeDeck = filterDeck(next, currentSubj, currentSubjMeta, currentSemester, deckFilterOptions);
                                  return next;
                                });
                              }}
                              className="px-2 py-1 rounded-md text-xs font-bold min-h-[30px] cursor-pointer inline-flex items-center gap-1 tabular-nums"
                              style={{
                                background: activeTaskKind === 'text_edit' ? 'var(--subj-soft)' : 'transparent',
                                color: activeTaskKind === 'text_edit' ? 'var(--subj-text)' : 'var(--muted)',
                              }}
                            >
                              <PenLine size={12} />
                              <span>რედაქტირება ({textEditCount})</span>
                            </button>
                          )}
                        </div>
                      );
                    })()}

                    {physicsTopics.length > 0 && (
                      <select
                        className="ep-select !py-1 text-xs min-h-[34px]"
                        value={activeDeckState?.topic || '__ALL__'}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDeckState('physics', (p) => {
                            const next = { ...p, topic: val, currentIdx: 0 };
                            next.activeDeck = filterDeck(next, 'physics', currentSubjMeta, currentSemester, deckFilterOptions);
                            return next;
                          });
                          questionStartTimeRef.current = Date.now();
                        }}
                      >
                        <option value="__ALL__">ყველა კვირა ({(BUILTIN_DATA.physics || []).length})</option>
                        {physicsTopics.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      className="ep-btn !py-1 !px-2.5 text-xs min-h-[34px]"
                      onClick={() => {
                        if (!currentSubj) return;
                        updateDeckState(currentSubj, (p) => ({
                          ...p,
                          activeDeck: shuffleArr(p.activeDeck),
                          currentIdx: 0,
                        }));
                        questionStartTimeRef.current = Date.now();
                      }}
                    >
                      {t('quiz_shuffle', lang)}
                    </button>

                    <label
                      className="inline-flex items-center gap-1.5 text-xs cursor-pointer px-2 py-1 rounded-lg min-h-[34px]"
                      style={{
                        color: 'var(--muted)',
                        background: 'var(--card-2)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={autoNext}
                        onChange={(e) => setAutoNext(e.target.checked)}
                      />
                      <span>{t('quiz_auto_next', lang)}</span>
                    </label>

                    {(activeDeckState?.examYear || activeDeckState?.examVariant) && (
                      <button
                        type="button"
                        className="ep-btn active !py-1 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1 tabular-nums"
                        title="წლისა და ვარიანტის ფილტრის გასუფთავება"
                        onClick={() => {
                          if (!currentSubj) return;
                          updateDeckState(currentSubj, (p) => {
                            const next: SubjectDeckState = {
                              ...p,
                              examYear: null,
                              examVariant: null,
                              currentIdx: 0,
                            };
                            next.activeDeck = filterDeck(
                              next,
                              currentSubj,
                              currentSubjMeta,
                              currentSemester,
                              deckFilterOptions
                            );
                            return next;
                          });
                          questionStartTimeRef.current = Date.now();
                        }}
                      >
                        <span>{[activeDeckState.examYear, activeDeckState.examVariant].filter(Boolean).join(' · ')}</span>
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  {/* Smart Review Block */}
                  <SmartReviewPanel
                    sb={sbClient}
                    track={track}
                    currentSubj={currentSubj}
                    currentSubjMeta={currentSubjMeta}
                    allSubjects={allSubjects}
                    analysis={smartReviewAnalysis}
                    activeDeckMode={activeDeckState?.mode}
                    mistakeBank={store.mistakeBank || []}
                    lang={lang}
                    onStartStructuredSession={handleStartStructuredSmartReview}
                    onJumpToQuestion={handleJumpToSmartQuestion}
                    onResolveMistake={(id) => {
                      saveStore({
                        ...store,
                        mistakeBank: (store.mistakeBank || []).map((m) =>
                          m.id === id ? { ...m, resolved: !m.resolved } : m
                        ),
                      });
                    }}
                    onClearResolvedMistakes={() => {
                      saveStore({
                        ...store,
                        mistakeBank: (store.mistakeBank || []).filter((m) => !m.resolved),
                      });
                    }}
                    onPracticeMistakes={(mistakes) => {
                      if (!mistakes.length) return;
                      const firstSubj = mistakes[0].subjectKey;
                      const meta = allSubjects.find((s) => s.key === firstSubj);
                      const targetNums = new Set(
                        mistakes.filter((m) => m.subjectKey === firstSubj).map((m) => m.questionNum)
                      );
                      const raw = getQuestionsForSubject(store, firstSubj, track);
                      const allDeck = buildDeckFromQuestions(raw);
                      const nextDeck: SubjectDeckState = {
                        mode: 'wrong',
                        topic: '__ALL__',
                        allDeck,
                        activeDeck: allDeck.filter((q) => targetNums.has(q.num)),
                        currentIdx: 0,
                        weakNums: targetNums,
                      };
                      if (nextDeck.activeDeck.length === 0) {
                        nextDeck.activeDeck = filterDeck(nextDeck, firstSubj, meta, '__ALL__', deckFilterOptions);
                      }
                      setCurrentSubj(firstSubj);
                      setExamSimActive(false);
                      setDeckMap((prev) => ({ ...prev, [`${track}:${firstSubj}`]: nextDeck }));
                      setActiveView('quiz');
                      questionStartTimeRef.current = Date.now();
                    }}
                    onOpenMaterial={(subjKey, topic) =>
                      setRelevantMaterialsModal({ open: true, subjKey, topic })
                    }
                  />
                </div>
              )}

              <div className="progress-wrap !mb-0">
                <div
                  className="progress-fill"
                  style={{ width: totalDeckLen > 0 ? `${(sessDone / totalDeckLen) * 100}%` : '0%' }}
                />
              </div>

              <div
                className={`grid-layout ${
                  !memeCardVisible || store.focusMode
                    ? 'quiz-media-collapsed'
                    : mediaActiveTab === 'yt'
                    ? ytTheaterMode
                      ? 'yt-theater'
                      : 'yt-wide'
                    : ''
                }`}
              >
                <div className="card">
                  {!currentSubj || !currentQ ? (
                    <div className="space-y-3">
                      <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                        {currentSubjMeta ? currentSubjMeta.name : 'საგანი არ არის'}
                      </div>
                      <div className="q-text flex items-center gap-2">
                        {!currentSubj ? (
                          track === 'personal'
                            ? 'პირად სივრცეში ჯერ საგნები არ გაქვს დამატებული. შექმენი შენი პირველი საგანი, ბილეთი ან ტესტი!'
                            : 'არჩეულ სემესტრში საგნები არ არის.'
                        ) : activeDeckState?.mode === 'wrong' ? (
                          <>
                            <Award size={18} style={{ color: 'var(--ok)' }} />
                            <span>ამ საგანში/სემესტრში მონიშნული შეცდომები არ გაქვს</span>
                          </>
                        ) : activeDeckState?.mode === 'bookmarked' ? (
                          <>
                            <Star size={18} style={{ color: 'var(--warn)' }} />
                            <span>ამ საგანში „რჩეულებში“ შენახული კითხვები ჯერ არ გაქვს</span>
                          </>
                        ) : (
                          'არჩეულ ფილტრში კითხვები არ მოიძებნა.'
                        )}
                      </div>
                      {canManageContent && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setActiveView(track === 'personal' || !isAdmin ? 'personal_builder' : 'builder')}
                            className="ep-btn primary text-xs inline-flex items-center gap-1.5"
                          >
                            <Plus size={13} />
                            <span>შექმენი საგანი და ტესტი</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Ultra-clean single-line question metadata & active indicators */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2.5" style={{ color: 'var(--muted)' }}>
                        <span className="font-semibold truncate">
                          {[
                            currentSubjMeta?.name,
                            `#${currentQ.num}`,
                            currentQ.semester || currentSubjMeta?.semester,
                            currentQ.topic || '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        <div className="flex items-center gap-2 font-semibold tabular-nums shrink-0">
                          {(() => {
                            const compKey = questionCompositeKey(track, currentSubj, currentQ.num);
                            const isBm = (store.bookmarkedQuestions || []).includes(compKey);
                            const hasNote = Boolean((store.questionNotes || {})[compKey]);
                            const isFlagged = Boolean(flaggedQNums[compKey]);
                            if (!isBm && !hasNote && !isFlagged) return null;
                            return (
                              <span className="inline-flex items-center gap-1.5">
                                {isFlagged && (
                                  <span title="მონიშნული კითხვა" style={{ color: 'var(--warn)' }}>
                                    <Flag size={12} fill="currentColor" />
                                  </span>
                                )}
                                {isBm && (
                                  <span title="რჩეული კითხვა" style={{ color: 'var(--subj-text)' }}>
                                    <Bookmark size={12} fill="currentColor" />
                                  </span>
                                )}
                                {hasNote && (
                                  <span title="აქვს პირადი მინაწერი" style={{ color: 'var(--subj-text)' }}>
                                    <StickyNote size={12} />
                                  </span>
                                )}
                              </span>
                            );
                          })()}
                          <span className="inline-flex items-center gap-1">
                            {isTicketMode ? (
                              currentQ.rating === 'right' ? (
                                <>
                                  <CheckCircle2 size={13} style={{ color: 'var(--ok)' }} />
                                  <span style={{ color: 'var(--ok)' }}>სწორი</span>
                                </>
                              ) : currentQ.rating === 'hard' ? (
                                <>
                                  <AlertTriangle size={13} style={{ color: 'var(--warn)' }} />
                                  <span style={{ color: 'var(--warn)' }}>რთული</span>
                                </>
                              ) : currentQ.rating === 'wrong' ? (
                                <>
                                  <XCircle size={13} style={{ color: 'var(--bad)' }} />
                                  <span style={{ color: 'var(--bad)' }}>არასწორი</span>
                                </>
                              ) : (
                                'გახსენი პასუხი'
                              )
                            ) : currentQ.textEditSubmitted ? (
                              (currentQ.textEditScorePct || 0) >= 85 ? (
                                <>
                                  <CheckCircle2 size={13} style={{ color: 'var(--ok)' }} />
                                  <span style={{ color: 'var(--ok)' }}>{currentQ.textEditScorePct}% სიზუსტე</span>
                                </>
                              ) : (
                                <>
                                  <AlertTriangle size={13} style={{ color: 'var(--warn)' }} />
                                  <span style={{ color: 'var(--warn)' }}>{currentQ.textEditScorePct}% სიზუსტე</span>
                                </>
                              )
                            ) : currentQ.questionKind === 'text_edit' ||
                              (currentQ.incorrectText && currentQ.correctText) ? (
                              'გადაწერე სწორად'
                            ) : currentQ.selected !== null ? (
                              currentQ.selected === currentQ.correct_answer ? (
                                <>
                                  <CheckCircle2 size={13} style={{ color: 'var(--ok)' }} />
                                  <span style={{ color: 'var(--ok)' }}>სწორია</span>
                                </>
                              ) : (
                                <>
                                  <XCircle size={13} style={{ color: 'var(--bad)' }} />
                                  <span style={{ color: 'var(--bad)' }}>არასწორია</span>
                                </>
                              )
                            ) : (
                              'აირჩიე პასუხი'
                            )}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {typeof currentQ.timeSec === 'number'
                              ? `${currentQ.timeSec.toFixed(1)} წმ`
                              : 'მიმდინარეობს'}
                          </span>
                        </div>
                      </div>

                      <div className="q-text">
                        <MathText text={currentQ.question} />
                      </div>

                      {/* English Listening Audio Player Panel */}
                      {(currentQ.audioUrl || currentQ.questionKind === 'listening') && (
                        <div
                          className="rounded-xl p-3.5 mb-3 space-y-2.5"
                          style={{
                            background: 'var(--card-2)',
                            border: '1px solid var(--subj-accent)',
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--subj-text)' }}>
                              <Headphones size={15} />
                              <span>{currentQ.listeningTitle || 'მოსასმენი დავალება · Listening Audio'}</span>
                            </div>

                            <div className="flex items-center gap-1">
                              {([0.85, 1, 1.15] as const).map((rate) => (
                                <button
                                  key={rate}
                                  type="button"
                                  onClick={() => {
                                    setListeningRate(rate);
                                    if (quizAudioRef.current) {
                                      quizAudioRef.current.playbackRate = rate;
                                    }
                                  }}
                                  className={`ep-btn !py-1 !px-2.5 text-xs min-h-[30px] tabular-nums ${
                                    listeningRate === rate ? 'active' : ''
                                  }`}
                                >
                                  {rate}x
                                </button>
                              ))}
                            </div>
                          </div>

                          {currentQ.audioUrl?.startsWith('tts:') ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
                                  if (ttsSpeaking) {
                                    window.speechSynthesis.cancel();
                                    setTtsSpeaking(false);
                                    return;
                                  }
                                  const parts = (currentQ.audioUrl || '').split(':');
                                  const lang = parts[1] || 'en-US';
                                  const textToSpeak = parts.slice(2).join(':') || currentQ.audioTranscript || '';
                                  window.speechSynthesis.cancel();
                                  const utter = new SpeechSynthesisUtterance(textToSpeak);
                                  utter.lang = lang === 'en' ? 'en-US' : lang;
                                  utter.rate = listeningRate;
                                  utter.onend = () => setTtsSpeaking(false);
                                  utter.onerror = () => setTtsSpeaking(false);
                                  setTtsSpeaking(true);
                                  window.speechSynthesis.speak(utter);
                                }}
                                className="ep-btn primary !py-1.5 !px-3.5 text-xs inline-flex items-center gap-1.5"
                              >
                                {ttsSpeaking ? <Square size={12} /> : <Volume2 size={14} />}
                                <span>{ttsSpeaking ? 'გაჩერება' : 'აუდიოს მოსმენა'}</span>
                              </button>
                              <span className="text-xs" style={{ color: 'var(--muted)' }}>
                                მოუსმინე ჩანაწერს და უპასუხე ქვემოთ მოცემულ კითხვას
                              </span>
                            </div>
                          ) : currentQ.audioUrl ? (
                            <audio
                              key={currentQ.audioUrl}
                              ref={quizAudioRef}
                              controls
                              preload="metadata"
                              onPlay={() => {
                                if (quizAudioRef.current) {
                                  quizAudioRef.current.playbackRate = listeningRate;
                                }
                              }}
                              src={
                                currentQ.audioUrl.startsWith('/api/')
                                  ? apiUrl(currentQ.audioUrl)
                                  : currentQ.audioUrl
                              }
                              className="w-full"
                            />
                          ) : null}

                          {currentQ.audioTranscript && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => setTranscriptOpen((v) => !v)}
                                className="ep-btn !py-1 !px-2.5 text-xs min-h-[30px]"
                              >
                                {transcriptOpen
                                  ? 'ტრანსკრიპტის დამალვა'
                                  : 'ტექსტის ჩვენება (ტრანსკრიპტი)'}
                              </button>
                              {transcriptOpen && (
                                <p
                                  className="mt-2 mb-0 text-xs sm:text-sm leading-relaxed p-3 rounded-lg"
                                  style={{ background: 'var(--card)', color: 'var(--text)' }}
                                >
                                  {currentQ.audioTranscript}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {!isTicketMode &&
                      (currentQ.questionKind === 'text_edit' ||
                        (Boolean(currentQ.incorrectText) && Boolean(currentQ.correctText))) ? (
                        <div className="space-y-3">
                          <div
                            className="rounded-xl p-3.5 space-y-1.5"
                            style={{
                              background: 'var(--card-2)',
                              border: '1px solid var(--border)',
                            }}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className="text-xs font-extrabold inline-flex items-center gap-1.5"
                                style={{ color: 'var(--bad)' }}
                              >
                                <PenLine size={14} />
                                <span>არასწორი ტექსტი (იპოვე და გაასწორე შეცდომები)</span>
                              </span>
                              {!currentQ.textEditSubmitted && (
                                <button
                                  type="button"
                                  onClick={() => setTextEditDraft(currentQ.incorrectText || '')}
                                  className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px]"
                                >
                                  საწყისი ტექსტის გადმოტანა რედაქტორში
                                </button>
                              )}
                            </div>
                            <div className="text-sm sm:text-base leading-relaxed select-text">
                              {currentQ.incorrectText}
                            </div>
                          </div>

                          <div className="space-y-2">
                            <label className="block text-xs font-bold" style={{ color: 'var(--muted)' }}>
                              გადაწერე გამართული ტექსტი ქვემოთ:
                            </label>
                            <textarea
                              rows={5}
                              disabled={Boolean(currentQ.textEditSubmitted)}
                              value={
                                currentQ.textEditSubmitted
                                  ? currentQ.editedTextDraft || textEditDraft
                                  : textEditDraft
                              }
                              onChange={(e) => setTextEditDraft(e.target.value)}
                              placeholder="გადაწერე ტექსტი სწორი პუნქტუაციით, ორთოგრაფიითა და სტილით..."
                              className="ep-textarea w-full text-sm sm:text-base leading-relaxed"
                            />
                            {!currentQ.textEditSubmitted ? (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs" style={{ color: 'var(--muted)' }}>
                                  შემოწმების შემდეგ ნახავ შედეგს (% სიზუსტე) და ზუსტ შედარებას სწორ ტექსტთან
                                </span>
                                <button
                                  type="button"
                                  disabled={!textEditDraft.trim()}
                                  onClick={() => submitTextEdit(textEditDraft)}
                                  className="ep-btn primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                                >
                                  <Check size={14} />
                                  <span>შემოწმება და შედარება</span>
                                </button>
                              </div>
                            ) : (
                              (() => {
                                const diff = compareEditedText(
                                  currentQ.incorrectText || '',
                                  currentQ.editedTextDraft || textEditDraft,
                                  currentQ.correctText || currentQ.correct_answer || ''
                                );
                                const isGoodScore = diff.accuracyPct >= 85;
                                return (
                                  <div className="space-y-3 pt-1">
                                    <div
                                      className={`feedback !mt-0 ${isGoodScore ? 'ok' : 'bad'}`}
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5">
                                          {isGoodScore ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                                          <span>
                                            {isGoodScore
                                              ? `შესანიშნავი რედაქტირება! სიზუსტე: ${diff.accuracyPct}%`
                                              : `სიზუსტე: ${diff.accuracyPct}% (${diff.missingCount + diff.extraCount} შეუსაბამობა)`}
                                          </span>
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setTextEditDraft(currentQ.editedTextDraft || '');
                                            retryTextEdit();
                                          }}
                                          className="ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
                                        >
                                          <RotateCcw size={12} />
                                          <span>თავიდან ცდა</span>
                                        </button>
                                      </div>
                                    </div>

                                    <div
                                      className="rounded-xl p-3.5 space-y-2"
                                      style={{
                                        background: 'var(--card-2)',
                                        border: '1px solid var(--border)',
                                      }}
                                    >
                                      <div className="text-xs font-extrabold" style={{ color: 'var(--subj-text)' }}>
                                        შედარება სწორ ტექსტთან:
                                      </div>
                                      <div className="text-sm leading-relaxed flex flex-wrap gap-x-1 gap-y-1">
                                        {diff.segments.map((tok, idx) => {
                                          if (tok.kind === 'same') {
                                            return <span key={idx}>{tok.text}</span>;
                                          }
                                          if (tok.kind === 'extra') {
                                            return (
                                              <span
                                                key={idx}
                                                className="px-1 rounded line-through"
                                                style={{
                                                  background: 'rgba(239,68,68,0.16)',
                                                  color: 'var(--bad)',
                                                }}
                                                title="ზედმეტი ან არასწორი ფორმა"
                                              >
                                                {tok.text}
                                              </span>
                                            );
                                          }
                                          return (
                                            <span
                                              key={idx}
                                              className="px-1.5 rounded font-bold underline decoration-2"
                                              style={{
                                                background: 'rgba(16,185,129,0.16)',
                                                color: 'var(--ok)',
                                              }}
                                              title="გამორჩენილი / სწორი სიტყვა"
                                            >
                                              {tok.text}
                                            </span>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    <div
                                      className="rounded-xl p-3.5 space-y-1"
                                      style={{
                                        background: 'rgba(16,185,129,0.08)',
                                        border: '1px solid rgba(16,185,129,0.35)',
                                      }}
                                    >
                                      <div className="text-xs font-extrabold" style={{ color: 'var(--ok)' }}>
                                        სწორი ტექსტი (ეტალონი):
                                      </div>
                                      <div className="text-sm leading-relaxed">
                                        {currentQ.correctText || currentQ.correct_answer}
                                      </div>
                                      {currentQ.textEditHint && (
                                        <div className="text-xs pt-1 flex items-start gap-1.5" style={{ color: 'var(--muted)' }}>
                                          <Lightbulb size={13} className="shrink-0 mt-0.5" style={{ color: 'var(--warn)' }} />
                                          <span>მინიშნება: {currentQ.textEditHint}</span>
                                        </div>
                                      )}
                                    </div>

                                    {!isGoodScore && (() => {
                                      const matched = findRelevantMaterials(
                                        store,
                                        track,
                                        currentSubj,
                                        currentQ.topic,
                                        currentQ.question,
                                        allTrackPdfs[track]
                                      );
                                      if (matched.length === 0) return null;
                                      return (
                                        <div
                                          className="rounded-xl p-3 space-y-2 text-xs"
                                          style={{
                                            background: 'var(--card-2)',
                                            border: '1px solid var(--subj-accent)',
                                          }}
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-extrabold inline-flex items-center gap-1.5" style={{ color: 'var(--subj-text)' }}>
                                              <BookOpen size={14} />
                                              <span>{t('recommended_conspectus', lang)}</span>
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setRelevantMaterialsModal({
                                                  open: true,
                                                  subjKey: currentSubj,
                                                  topic: currentQ.topic,
                                                })
                                              }
                                              className="ep-btn !py-1 !px-2.5 text-xs min-h-[30px]"
                                            >
                                              {t('view_all_materials', lang)} ({matched.length})
                                            </button>
                                          </div>
                                          <div className="space-y-1.5">
                                            {matched.slice(0, 2).map((m) => (
                                              <div key={m.id} className="p-2.5 rounded-lg" style={{ background: 'var(--card)' }}>
                                                <div className="text-xs sm:text-[13px] font-bold truncate">{m.title}</div>
                                                <div className="text-xs line-clamp-2 mt-0.5 leading-relaxed" style={{ color: 'var(--muted)' }}>
                                                  {m.bodySnippet}
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      );
                                    })()}
                                  </div>
                                );
                              })()
                            )}
                          </div>
                        </div>
                      ) : !isTicketMode ? (
                        <>
                          <div className="options">
                            {(currentQ.options || []).map((opt, i) => {
                              const done = currentQ.selected !== null;
                              const compKey = questionCompositeKey(track, currentSubj, currentQ.num);
                              const elimList = eliminatedOptsMap[compKey] || [];
                              const isEliminated = !done && elimList.includes(opt);
                              let cls = 'option-btn';
                              if (done) {
                                if (opt === currentQ.correct_answer) cls += ' correct';
                                else if (opt === currentQ.selected) cls += ' wrong';
                              }
                              return (
                                <div key={i} className="flex items-stretch gap-1.5">
                                  <button
                                    type="button"
                                    disabled={done}
                                    className={`${cls} flex-1 min-w-0 ${isEliminated ? 'line-through opacity-45' : ''}`}
                                    onClick={() => selectOption(opt)}
                                  >
                                    <span className="opt-letter">{LETTERS[i] || i + 1}</span>
                                    <span className="min-w-0 text-left">
                                      <MathText text={opt} />
                                    </span>
                                  </button>
                                  {!done && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEliminatedOptsMap((prev) => {
                                          const cur = prev[compKey] || [];
                                          const next = cur.includes(opt)
                                            ? cur.filter((x) => x !== opt)
                                            : [...cur, opt];
                                          return { ...prev, [compKey]: next };
                                        })
                                      }
                                      title={isEliminated ? 'გამორიცხვის გაუქმება' : 'ვარიანტის გამორიცხვა'}
                                      aria-label={isEliminated ? 'გამორიცხვის გაუქმება' : 'ვარიანტის გამორიცხვა'}
                                      className="ep-btn !px-2.5 shrink-0 text-xs font-bold inline-flex items-center justify-center"
                                      style={
                                        isEliminated
                                          ? { borderColor: 'var(--warn)', color: 'var(--warn)' }
                                          : { color: 'var(--muted)' }
                                      }
                                    >
                                      {isEliminated ? <RotateCcw size={13} /> : <X size={13} />}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {currentQ.selected !== null && (() => {
                            const isOk = currentQ.selected === currentQ.correct_answer;
                            const expKey = getExplainKey(currentQ);
                            const exp = inlineExplanations[expKey];
                            const expLoading = inlineLoadingKey === expKey;
                            const expErr = inlineErrors[expKey];

                            return (
                              <div className="space-y-2.5 mt-3">
                                <div className={`feedback !mt-0 ${isOk ? 'ok' : 'bad'}`}>
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 flex-wrap">
                                      {isOk ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                                      <span>
                                        {isOk ? 'სწორია! (' : 'არასწორია. სწორი პასუხია: '}
                                        <MathText text={currentQ.correct_answer || ''} />
                                        {isOk ? ')' : ''}
                                      </span>
                                    </span>

                                    {!isOk && !exp && (
                                      <button
                                        type="button"
                                        disabled={expLoading}
                                        onClick={() => requestInlineExplanation(currentQ)}
                                        className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                                        style={{
                                          background: 'var(--card)',
                                          borderColor: 'var(--subj-accent)',
                                          color: 'var(--subj-text)',
                                        }}
                                      >
                                        <Sparkles size={13} />
                                        <span>
                                          {expLoading ? 'AI ფიქრობს...' : 'ახსენი რატომ შევცდი'}
                                        </span>
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {expErr && (
                                  <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--bad)' }}>
                                    <AlertTriangle size={13} />
                                    <span>{expErr}</span>
                                  </div>
                                )}

                                {exp && (
                                  <div
                                    className="rounded-xl p-3.5 text-sm space-y-2.5 leading-relaxed"
                                    style={{
                                      background: 'var(--card-2)',
                                      border: '1px solid var(--subj-accent)',
                                    }}
                                  >
                                    <div>
                                      <strong style={{ color: 'var(--bad)' }}>რატომ არის მცდარი: </strong>
                                      <MathText text={exp.whyWrong} />
                                    </div>
                                    <div>
                                      <strong style={{ color: 'var(--ok)' }}>სწორი ლოგიკა: </strong>
                                      <MathText text={exp.correctRule} />
                                    </div>
                                    <div>
                                      <strong style={{ color: 'var(--subj-text)' }}>დაიმახსოვრე: </strong>
                                      <MathText text={exp.memoryTip} />
                                    </div>
                                    <div className="pt-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setGeminiPendingPrompt({
                                            text: `ამიხსენი კიდევ უფრო დეტალურად კითხვა #${currentQ.num}: "${currentQ.question}" (ავირჩიე "${currentQ.selected}", სწორია "${currentQ.correct_answer}").`,
                                            nonce: Date.now(),
                                          });
                                          setGeminiOpen(true);
                                        }}
                                        className="ep-btn !py-1.5 !px-3 text-xs min-h-[32px] inline-flex items-center gap-1.5"
                                      >
                                        <MessageSquare size={13} />
                                        <span>დამაზუსტებელი კითხვა Gemini-სთან</span>
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {!isOk && (() => {
                                  const matched = findRelevantMaterials(
                                    store,
                                    track,
                                    currentSubj,
                                    currentQ.topic,
                                    currentQ.question,
                                    allTrackPdfs[track]
                                  );
                                  if (matched.length === 0) return null;
                                  return (
                                    <div
                                      className="rounded-xl p-3 space-y-2 text-xs"
                                      style={{
                                        background: 'var(--card-2)',
                                        border: '1px solid var(--subj-accent)',
                                      }}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-extrabold inline-flex items-center gap-1.5" style={{ color: 'var(--subj-text)' }}>
                                          <BookOpen size={14} />
                                          <span>{t('recommended_conspectus', lang)}</span>
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setRelevantMaterialsModal({
                                              open: true,
                                              subjKey: currentSubj,
                                              topic: currentQ.topic,
                                            })
                                          }
                                          className="ep-btn !py-1 !px-2.5 text-xs min-h-[30px]"
                                        >
                                          {t('view_all_materials', lang)} ({matched.length})
                                        </button>
                                      </div>
                                      <div className="space-y-1.5">
                                        {matched.slice(0, 2).map((m) => (
                                          <div key={m.id} className="p-2.5 rounded-lg" style={{ background: 'var(--card)' }}>
                                            <div className="text-xs sm:text-[13px] font-bold truncate">{m.title}</div>
                                            <div className="text-xs line-clamp-2 mt-0.5 leading-relaxed" style={{ color: 'var(--muted)' }}>
                                              {m.bodySnippet}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })()}
                              </div>
                            );
                          })()}
                        </>
                      ) : (
                        <div>
                          <button
                            type="button"
                            onClick={revealTicketAnswer}
                            className="ep-btn warn-btn inline-flex items-center gap-1.5"
                          >
                            {currentQ.revealed && <Check size={14} />}
                            <span>{currentQ.revealed ? 'პასუხი ნაჩვენებია' : 'პასუხის ჩვენება'}</span>
                          </button>

                          {currentQ.revealed && (() => {
                            const expKey = getExplainKey(currentQ);
                            const exp = inlineExplanations[expKey];
                            const expLoading = inlineLoadingKey === expKey;
                            const expErr = inlineErrors[expKey];
                            const showExplainBtn =
                              currentQ.rating === 'wrong' || currentQ.rating === 'hard';

                            return (
                              <>
                                <div className="answer-box">
                                  <div
                                    className="text-xs font-bold mb-1"
                                    style={{ color: 'var(--warn)' }}
                                  >
                                    სწორი პასუხი
                                  </div>
                                  <div className="text-base leading-relaxed">
                                    <MathText text={currentQ.answer || ''} />
                                  </div>
                                </div>
                                <div className="grade-row">
                                  <button
                                    type="button"
                                    onClick={() => gradeTicket('wrong')}
                                    className="ep-btn inline-flex items-center justify-center gap-1.5"
                                    style={{
                                      borderColor: 'rgba(239,68,68,0.5)',
                                      color: 'var(--bad)',
                                    }}
                                  >
                                    <XCircle size={14} />
                                    <span>არასწორი / ვერ გავეცი</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => gradeTicket('hard')}
                                    className="ep-btn inline-flex items-center justify-center gap-1.5"
                                    style={{
                                      borderColor: 'rgba(245,158,11,0.5)',
                                      color: 'var(--warn)',
                                    }}
                                  >
                                    <AlertTriangle size={14} />
                                    <span>რთული / ნაწილობრივ</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => gradeTicket('right')}
                                    className="ep-btn inline-flex items-center justify-center gap-1.5"
                                    style={{
                                      borderColor: 'rgba(34,197,94,0.5)',
                                      color: 'var(--ok)',
                                    }}
                                  >
                                    <CheckCircle2 size={14} />
                                    <span>სწორი / ადვილი</span>
                                  </button>
                                </div>

                                {showExplainBtn && !exp && (
                                  <div className="mt-2.5">
                                    <button
                                      type="button"
                                      disabled={expLoading}
                                      onClick={() => requestInlineExplanation(currentQ)}
                                      className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                                      style={{
                                        borderColor: 'var(--subj-accent)',
                                        color: 'var(--subj-text)',
                                      }}
                                    >
                                      <Sparkles size={13} />
                                      <span>
                                        {expLoading
                                          ? 'AI ამზადებს განმარტებას...'
                                          : 'ახსენი მარტივად Gemini AI-ით'}
                                      </span>
                                    </button>
                                  </div>
                                )}

                                {expErr && (
                                  <div className="text-xs mt-2 flex items-center gap-1.5" style={{ color: 'var(--bad)' }}>
                                    <AlertTriangle size={13} />
                                    <span>{expErr}</span>
                                  </div>
                                )}

                                {exp && (
                                  <div
                                    className="rounded-xl p-3.5 text-xs sm:text-sm space-y-2 leading-relaxed mt-2.5"
                                    style={{
                                      background: 'var(--card-2)',
                                      border: '1px solid var(--subj-accent)',
                                    }}
                                  >
                                    <div>
                                      <strong style={{ color: 'var(--warn)' }}>მთავარი სირთულე: </strong>
                                      <MathText text={exp.whyWrong} />
                                    </div>
                                    <div>
                                      <strong style={{ color: 'var(--ok)' }}>არსი / წესი: </strong>
                                      <MathText text={exp.correctRule} />
                                    </div>
                                    <div>
                                      <strong style={{ color: 'var(--subj-text)' }}>დაიმახსოვრე: </strong>
                                      <MathText text={exp.memoryTip} />
                                    </div>
                                  </div>
                                )}

                                {showExplainBtn && (() => {
                                  const matched = findRelevantMaterials(
                                    store,
                                    track,
                                    currentSubj,
                                    currentQ.topic,
                                    currentQ.question,
                                    allTrackPdfs[track]
                                  );
                                  if (matched.length === 0) return null;
                                  return (
                                    <div
                                      className="rounded-xl p-3 space-y-2 text-xs mt-2.5"
                                      style={{
                                        background: 'var(--card-2)',
                                        border: '1px solid var(--subj-accent)',
                                      }}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-extrabold inline-flex items-center gap-1.5" style={{ color: 'var(--subj-text)' }}>
                                          <BookOpen size={13} />
                                          <span>{t('recommended_conspectus', lang)}</span>
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setRelevantMaterialsModal({
                                              open: true,
                                              subjKey: currentSubj,
                                              topic: currentQ.topic,
                                            })
                                          }
                                          className="ep-btn !py-0.5 !px-2 text-[11px]"
                                        >
                                          {t('view_all_materials', lang)} ({matched.length})
                                        </button>
                                      </div>
                                      <div className="space-y-1.5">
                                        {matched.slice(0, 2).map((m) => (
                                          <div key={m.id} className="p-2 rounded-lg" style={{ background: 'var(--card)' }}>
                                            <div className="font-bold truncate">{m.title}</div>
                                            <div className="text-[11px] line-clamp-2 mt-0.5" style={{ color: 'var(--muted)' }}>
                                              {m.bodySnippet}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })()}
                              </>
                            );
                          })()}
                        </div>
                      )}

                      {/* Question Map, Scratchpad & Personal Note Drawers placed below options so questions stay at top */}
                      {(() => {
                        const compKey = questionCompositeKey(track, currentSubj, currentQ.num);
                        const savedNote = (store.questionNotes || {})[compKey] || '';
                        const noteOpen = openNoteKey === compKey;
                        if (!noteOpen && !savedNote) return null;
                        return (
                          <div
                            className="rounded-xl p-3 mt-3 space-y-2 text-xs sm:text-[13px]"
                            style={{
                              background: 'var(--card-2)',
                              border: '1px solid var(--border)',
                            }}
                          >
                            {noteOpen ? (
                              <>
                                <div className="font-bold flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5">
                                    <StickyNote size={14} style={{ color: 'var(--subj-accent)' }} />
                                    <span>პირადი მინაწერი ამ კითხვაზე</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setOpenNoteKey(null)}
                                    className="ep-btn !py-1 !px-2.5 text-xs min-h-[30px]"
                                  >
                                    დახურვა
                                  </button>
                                </div>
                                <textarea
                                  rows={2}
                                  value={noteDraft}
                                  onChange={(e) => setNoteDraft(e.target.value)}
                                  placeholder="ჩაწერე ფორმულა, მინიშნება ან დასამახსოვრებელი დეტალი..."
                                  className="ep-textarea w-full text-sm"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleSaveQuestionNote(compKey, noteDraft);
                                      setOpenNoteKey(null);
                                    }}
                                    className="ep-btn primary !py-1.5 !px-3 text-xs"
                                  >
                                    შენახვა
                                  </button>
                                  {savedNote && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleSaveQuestionNote(compKey, '');
                                        setNoteDraft('');
                                        setOpenNoteKey(null);
                                      }}
                                      className="ep-btn danger !py-1.5 !px-2.5 text-xs"
                                    >
                                      წაშლა
                                    </button>
                                  )}
                                </div>
                              </>
                            ) : (
                              <div className="flex items-start justify-between gap-2">
                                <div className="leading-relaxed flex items-start gap-1.5">
                                  <StickyNote size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--subj-text)' }} />
                                  <div>
                                    <strong style={{ color: 'var(--subj-text)' }}>მინაწერი: </strong>
                                    <MathText text={savedNote} />
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenNoteKey(compKey);
                                    setNoteDraft(savedNote);
                                  }}
                                  className="ep-btn !py-1 !px-2.5 text-xs min-h-[30px] shrink-0"
                                >
                                  შეცვლა
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {questionMapOpen && activeDeckState && (
                        <div
                          className="rounded-xl p-3 mt-3 space-y-2 text-xs"
                          style={{
                            background: 'var(--card-2)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold inline-flex items-center gap-1.5">
                              <LayoutGrid size={14} style={{ color: 'var(--subj-accent)' }} />
                              <span>კითხვების რუკა ({activeDeckState.activeDeck.length})</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setQuestionMapOpen(false)}
                              className="ep-btn !py-1 !px-2.5 text-xs min-h-[30px]"
                            >
                              დახურვა
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5 max-h-[168px] overflow-y-auto nice-scroll pr-1">
                            {activeDeckState.activeDeck.map((item, idx) => {
                              const k = questionCompositeKey(track, currentSubj, item.num);
                              const isCur = idx === activeDeckState.currentIdx;
                              const flagged = Boolean(flaggedQNums[k]);
                              const answeredRight =
                                item.rating === 'right' ||
                                (item.selected !== null && item.selected === item.correct_answer) ||
                                (item.textEditSubmitted && (item.textEditScorePct || 0) >= 85);
                              const answeredWrong =
                                item.rating === 'wrong' ||
                                item.rating === 'hard' ||
                                (item.selected !== null && item.selected !== item.correct_answer) ||
                                (item.textEditSubmitted && (item.textEditScorePct || 0) < 85);
                              return (
                                <button
                                  key={`${item.num}-${idx}`}
                                  type="button"
                                  onClick={() => {
                                    questionStartTimeRef.current = Date.now();
                                    updateDeckState(currentSubj, (p) => ({ ...p, currentIdx: idx }));
                                  }}
                                  className="min-w-[36px] h-8 px-2 rounded-lg text-xs font-bold tabular-nums cursor-pointer transition-colors relative"
                                  style={{
                                    background: isCur
                                      ? 'var(--subj-soft)'
                                      : answeredRight
                                      ? 'rgba(16,185,129,0.16)'
                                      : answeredWrong
                                      ? 'rgba(239,68,68,0.16)'
                                      : 'var(--card)',
                                    border: isCur
                                      ? '1.5px solid var(--subj-accent)'
                                      : flagged
                                      ? '1.5px solid var(--warn)'
                                      : '1px solid var(--border)',
                                    color: answeredRight
                                      ? 'var(--ok)'
                                      : answeredWrong
                                      ? 'var(--bad)'
                                      : isCur
                                      ? 'var(--subj-text)'
                                      : 'var(--text)',
                                  }}
                                  title={`კითხვა #${item.num}${flagged ? ' (მონიშნული)' : ''}`}
                                >
                                  {idx + 1}
                                  {flagged && (
                                    <span
                                      aria-hidden="true"
                                      className="inline-block w-1.5 h-1.5 rounded-full ml-0.5 align-top"
                                      style={{ background: 'var(--warn)' }}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {scratchpadOpen && (
                        <div
                          className="rounded-xl p-3 mt-3 space-y-2 text-xs"
                          style={{
                            background: 'var(--card-2)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold inline-flex items-center gap-1.5">
                              <PenLine size={14} style={{ color: 'var(--subj-accent)' }} />
                              <span>შავი ფურცელი (ჩანაწერები)</span>
                            </span>
                            <div className="flex items-center gap-1.5">
                              {scratchpadText.trim() && (
                                <button
                                  type="button"
                                  onClick={() => setScratchpadText('')}
                                  className="ep-btn !py-1 !px-2.5 text-xs min-h-[30px]"
                                >
                                  გასუფთავება
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setScratchpadOpen(false)}
                                className="ep-btn !py-1 !px-2.5 text-xs min-h-[30px]"
                              >
                                დახურვა
                              </button>
                            </div>
                          </div>
                          <textarea
                            rows={3}
                            value={scratchpadText}
                            onChange={(e) => setScratchpadText(e.target.value)}
                            placeholder="გამოთვლები, მონახაზები ან შუალედური ნაბიჯები..."
                            className="ep-textarea w-full text-xs leading-relaxed"
                          />
                        </div>
                      )}

                    <div className="nav-row">
                      <button
                        type="button"
                        className="ep-btn"
                        disabled={!activeDeckState || activeDeckState.currentIdx <= 0}
                        onClick={() => {
                          if (!activeDeckState || activeDeckState.currentIdx <= 0) return;
                          questionStartTimeRef.current = Date.now();
                          updateDeckState(currentSubj, (p) => ({
                            ...p,
                            currentIdx: p.currentIdx - 1,
                          }));
                        }}
                      >
                        {t('quiz_prev', lang)}
                      </button>

                      <div className="jump-box">
                        <input
                          type="number"
                          min={1}
                          max={totalDeckLen || 1}
                          placeholder="№"
                          value={jumpInput}
                          onChange={(e) => setJumpInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const v = parseInt(jumpInput, 10);
                              if (!v || !activeDeckState) return;
                              const found = activeDeckState.activeDeck.findIndex(
                                (x) => x.num === v
                              );
                              if (found !== -1) {
                                questionStartTimeRef.current = Date.now();
                                updateDeckState(currentSubj, (p) => ({ ...p, currentIdx: found }));
                              } else if (v >= 1 && v <= activeDeckState.activeDeck.length) {
                                questionStartTimeRef.current = Date.now();
                                updateDeckState(currentSubj, (p) => ({ ...p, currentIdx: v - 1 }));
                              }
                            }
                          }}
                          className="ep-input w-[72px]"
                        />
                        <button
                          type="button"
                          className="ep-btn"
                          onClick={() => {
                            const v = parseInt(jumpInput, 10);
                            if (!v || !activeDeckState) return;
                            const found = activeDeckState.activeDeck.findIndex(
                              (x) => x.num === v
                            );
                            if (found !== -1) {
                              questionStartTimeRef.current = Date.now();
                              updateDeckState(currentSubj, (p) => ({ ...p, currentIdx: found }));
                            } else if (v >= 1 && v <= activeDeckState.activeDeck.length) {
                              questionStartTimeRef.current = Date.now();
                              updateDeckState(currentSubj, (p) => ({ ...p, currentIdx: v - 1 }));
                            }
                          }}
                        >
                          {t('quiz_jump', lang)}
                        </button>
                      </div>

                      {activeDeckState && activeDeckState.currentIdx < activeDeckState.activeDeck.length - 1 && (
                        <button
                          type="button"
                          className="ep-btn primary"
                          onClick={() => {
                            if (!activeDeckState) return;
                            questionStartTimeRef.current = Date.now();
                            updateDeckState(currentSubj, (p) => ({
                              ...p,
                              currentIdx: p.currentIdx + 1,
                            }));
                          }}
                        >
                          {t('quiz_next', lang)}
                        </button>
                      )}
                    </div>

                    {/* Separated Secondary Footer Actions: Restart + New Subject grouped, Finish Test secondary with Confirmation */}
                    <div
                      className="mt-3 pt-3 flex flex-wrap items-center justify-between gap-2"
                      style={{ borderTop: '1px solid var(--border)' }}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          className="ep-btn text-xs font-bold inline-flex items-center gap-1.5"
                          onClick={handleRestartCurrentTest}
                        >
                          <RotateCcw size={13} />
                          <span>{t('restart_test', lang)}</span>
                        </button>
                        <button
                          type="button"
                          className="ep-btn text-xs font-bold inline-flex items-center gap-1.5"
                          onClick={handleChooseNewSubject}
                        >
                          <BookOpen size={13} />
                          <span>{t('new_subject', lang)}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        className="ep-btn text-xs font-bold inline-flex items-center gap-1.5"
                        onClick={() => setFinishConfirmOpen(true)}
                      >
                        <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                        <span>{t('finish_test', lang)}</span>
                      </button>
                    </div>

                    <div className="hint">
                      <span className="font-semibold">კლავიატურა:</span>
                      <span className="inline-flex items-center gap-1.5">
                        <kbd className="kbd-key">1–4</kbd>
                        <span>პასუხი</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <kbd className="kbd-key">S</kbd>
                        <span>ბილეთის პასუხი</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <kbd className="kbd-key">← / →</kbd>
                        <span>ნავიგაცია</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <kbd className="kbd-key">Alt+G</kbd>
                        <span>Gemini AI</span>
                      </span>
                    </div>

                    {currentQ && currentSubj && (
                      <div className="ep-focus-hide mt-3 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
                        <button
                          type="button"
                          onClick={() => setQuizCommentsOpen((v) => !v)}
                          className="ep-btn !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <MessageSquare size={14} style={{ color: 'var(--subj-accent)' }} />
                          <span>
                            {quizCommentsOpen
                              ? 'კომენტარების სესიის დამალვა'
                              : `კითხვის #${currentQ.num} კომენტარების სესია`}
                          </span>
                        </button>

                        {quizCommentsOpen && (
                          <div className="mt-3">
                            <CommentsSection
                              sb={sbClient}
                              clientUid={clientUid}
                              profile={profile}
                              threadKey={`quiz:${track}:${currentSubj}:q${currentQ.num}`}
                              title={`კომენტარები · ${currentSubjMeta?.name || currentSubj} #${currentQ.num}`}
                              subtitle="გაუზიარე ამოხსნის გზა, კითხვა ან შენიშვნა სხვა სტუდენტებს"
                              isAdmin={isAdmin}
                              myControlStatus={myControlStatus}
                              compact
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {memeCardVisible && !store.focusMode && (
                <div className="side-stack">
                  <MediaPanel
                    visible={true}
                    onHide={() => setMemeCardVisible(false)}
                    currentMemeUrl={currentMemeUrl}
                    memeTitle={memeTitle}
                    memeReaction={memeReaction}
                    memePlayNonce={memePlayNonce}
                    memesTotalCount={allMemes.length}
                    rightMemesCount={rightMemes.length}
                    wrongMemesCount={wrongMemes.length}
                    cloudMemesCount={cloudMemes.all.length + freeCloudMemes.all.length}
                    localMemesCount={idbMemes.all.length}
                    r2Configured={cloudMemes.r2Configured}
                    supabaseConfigured={Boolean(sbClient)}
                    memesLoading={cloudMemes.loading}
                    memesNotice={cloudMemes.notice}
                    muted={muted}
                    isAdmin={isAdmin}
                    memeEntries={allMemeEntries}
                    onNextMeme={() => playMemeFromPool(allMemes, 'მიმების ფლეიერი', 'any', true)}
                    onRefreshCloudMemes={loadCloudMemes}
                    onUploadMemeToCloudflare={isAdmin ? handleUploadMemeToCloudflare : undefined}
                    onUploadMemeToSupabase={isAdmin ? handleUploadMemeToSupabase : undefined}
                    onAddMemeLink={isAdmin ? handleAddMemeLink : undefined}
                    onDeleteMemeEntry={isAdmin ? handleDeleteMemeEntry : undefined}
                    onSelectMemeEntry={handleSelectMemeEntry}
                    onPickMemesFiles={isAdmin ? handlePickMemesFolder : undefined}
                    musicTracks={musicTracks}
                    currentTrackIdx={currentTrackIdx}
                    onPrevTrack={() =>
                      setCurrentTrackIdx((i) =>
                        musicTracks.length ? ((i - 1 + musicTracks.length) % musicTracks.length) : -1
                      )
                    }
                    onNextTrack={() =>
                      setCurrentTrackIdx((i) =>
                        musicTracks.length ? ((i + 1) % musicTracks.length) : -1
                      )
                    }
                    externalYoutubePlay={externalYoutubePlay}
                    pomodoroStats={store.pomodoroStats}
                    onPomodoroSessionComplete={handlePomodoroSessionComplete}
                    ytExpanded={ytTheaterMode}
                    onToggleYtExpanded={() => setYtTheaterMode((v) => !v)}
                    onMediaTabChange={setMediaActiveTab}
                  />
                </div>
              )}
            </div>
            </div>
          )
        )}

            {/* 2. Role-Separated Upload Studios: Personal Studio vs Developer (BSSA & Abiturient) Studio */}
            {(activeView === 'personal_builder' || activeView === 'builder') && (
              <BuilderView
                studioScope={
                  activeView === 'personal_builder' || !isAdmin ? 'personal' : 'developer'
                }
                theme={effectiveTheme}
                track={
                  activeView === 'personal_builder' || !isAdmin
                    ? 'personal'
                    : track === 'abiturient'
                    ? 'abiturient'
                    : 'bssa'
                }
                semesters={
                  activeView === 'personal_builder' || !isAdmin
                    ? allTrackSemesters.personal
                    : semesters
                }
                allSubjects={
                  activeView === 'personal_builder' || !isAdmin
                    ? allTrackSubjects.personal
                    : allSubjects
                }
                allTrackSubjects={allTrackSubjects}
                allTrackSemesters={allTrackSemesters}
                allTrackMaterials={allTrackMaterials}
                allTrackPdfs={allTrackPdfs}
                isAdmin={isAdmin}
                canManageContent={
                  activeView === 'personal_builder' ? true : canManageContent
                }
                driveAuth={driveAuth}
                onConnectDrive={signInWithGoogleDrive}
                friends={directoryFriends}
                publishedUpdatedAt={store.publishedCurriculumUpdatedAt}
                isPublishingGlobal={isPublishingGlobal}
                onPublishGlobalCurriculum={() => handlePublishGlobalCurriculum()}
                onSwitchToPersonal={() => {
                  handleSelectTrack('personal');
                  setActiveView('personal_builder');
                }}
                onSwitchTrack={handleSelectTrack}
                onCreateSubject={handleCreateSubject}
                onCreateSemesterDirect={handleCreateSemesterDirect}
                onDeleteSemester={handleDeleteSemester}
                onUpdateSubjectStyle={handleUpdateSubjectStyle}
                onDeleteSubject={handleDeleteSubject}
                onSaveQuestion={handleSaveQuestion}
                onUpdateQuestion={handleUpdateQuestion}
                getQuestionsForSubject={(subjKey) =>
                  getQuestionsForSubject(
                    store,
                    subjKey,
                    activeView === 'personal_builder' || !isAdmin ? 'personal' : track
                  )
                }
                onDeleteQuestion={handleDeleteQuestion}
                onAddMaterial={handleAddMaterial}
                onDeleteMaterial={handleDeleteMaterial}
                onUploadPdfs={handleUploadPdfs}
                onRemovePdf={handleRemovePdf}
                onOpenLibrary={() => setActiveView('library')}
                onOpenPdfStudio={() => {
                  setToolsSubTab('ilovepdf');
                  setActiveView('tools');
                }}
                initialSubTab={builderTarget.tab}
                initialCreateMode={builderTarget.mode}
                initialSubjectKey={builderTarget.subjectKey}
                initialYear={builderTarget.year}
                initialVariant={builderTarget.variant}
                initialTargetNonce={builderTarget.nonce}
                onOpenAiGenerator={(subjKey, droppedFile) => {
                  if (!canManageContent && activeView !== 'personal_builder') return;
                  setAiGenPreselectedLibItem(null);
                  setAiGenPreloadedFile(droppedFile || null);
                  setAiGenDefaultSubj(subjKey || currentSubj);
                  setAiGenOpen(true);
                }}
                onExportSubjectJson={handleExportSubjectJson}
                onExportAllJson={handleExportJson}
                onImportJson={handleImportJson}
                onCreatePersonalShare={handleCreatePersonalShare}
                onImportShareCode={handleImportShareCode}
                onSendShareToPublicChat={handleSendShareToPublicChat}
                onSendShareToFriend={handleSendShareToFriend}
                onOpenSchemaDocs={() => {
                  setInfoTab('schema');
                  setActiveView('info');
                }}
                publicCatalog={publicCatalog}
                publicCatalogLoading={publicCatalogLoading}
                onRefreshPublicCatalog={refreshPublicCatalog}
                onRemoveCatalogEntry={handleRemoveCatalogEntry}
              />
            )}

            {/* 4. Materials View (Unified Multi-Track Sections Reader + Inline Upload Popup + Google Drive) */}
            {activeView === 'materials' && (
              <MaterialsView
                theme={effectiveTheme}
                track={track}
                allSubjects={allSubjects}
                semesters={semesters}
                materials={combinedMaterials}
                pdfs={displayedMaterialsPdfs}
                allTrackMaterials={allTrackMaterials}
                allTrackPdfs={allTrackPdfs}
                allTrackSubjects={allTrackSubjects}
                allTrackSemesters={allTrackSemesters}
                isAdmin={isAdmin}
                driveAuth={driveAuth}
                onConnectDrive={signInWithGoogleDrive}
                onAddMaterial={handleAddMaterial}
                onUploadPdfs={handleUploadPdfs}
                onOpenUploadView={() => {
                  if (!isAdmin || track === 'personal') {
                    handleSelectTrack('personal');
                    setBuilderTarget({ tab: 'notes_pdf', nonce: Date.now() });
                    setActiveView('personal_builder');
                  } else {
                    setBuilderTarget({ tab: 'notes_pdf', nonce: Date.now() });
                    setActiveView('builder');
                  }
                }}
                onUpdateMaterial={handleUpdateMaterial}
                onDeleteMaterial={handleDeleteMaterial}
                onRemovePdf={handleRemovePdf}
                onOpenLecturers={() => setActiveView('lecturers')}
                onOpenSchedule={() => setActiveView('schedule')}
                onOpenPersonalShare={() => {
                  handleSelectTrack('personal');
                  setBuilderTarget({ tab: 'share', nonce: Date.now() });
                  setActiveView('personal_builder');
                }}
                onPublishGlobalCurriculum={() => handlePublishGlobalCurriculum()}
              />
            )}
          </>
        )}
        </Suspense>

        <Suspense
          fallback={
            <div className="card p-6 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              სექცია იტვირთება...
            </div>
          }
        >
        {/* 3. Stats View */}
        {activeView === 'stats' && (
          <StatsView
            store={store}
            theme={effectiveTheme}
            track={track}
            allSubjects={allSubjects}
            onUpdateGoal={handleUpdateGoal}
            onOpenAchievements={() => setActiveView('achievements')}
            onStartSmartReview={handleStartSmartReview}
            onClearAllStats={() => {
              localStorage.removeItem(STORAGE_KEY);
              const reset = createDefaultStore();
              saveStore(reset);
            }}
          />
        )}

        {/* 5. Library View */}
        {activeView === 'library' && (
          <LibraryView
            items={mergedLibraryItems}
            pdfs={uploadedPdfs}
            allSubjects={allSubjects}
            currentUid={clientUid}
            isAdmin={isAdmin}
            driveAuth={driveAuth}
            onConnectDrive={signInWithGoogleDrive}
            onDisconnectDrive={signOutGoogleDrive}
            syncBusy={librarySyncBusy}
            syncNotice={librarySyncNotice}
            onSyncLibrary={handleSyncLibrary}
            onAddItem={handleAddLibraryItem}
            onUpdateItem={handleUpdateLibraryItem}
            onToggleVisibility={handleToggleLibraryVisibility}
            onDeleteItem={handleDeleteLibraryItem}
            onUploadLibraryPdf={handleUploadLibraryPdf}
            onPlayInMediaPanel={(opts) => {
              setMemeCardVisible(true);
              setExternalYoutubePlay({ ...opts, nonce: Date.now() });
              setActiveView('quiz');
            }}
            onOpenAiGenerator={(pdfItem) => {
              if (!isAdmin) return;
              setAiGenPreselectedLibItem(pdfItem || null);
              setAiGenPreloadedFile(null);
              setAiGenDefaultSubj(currentSubj);
              setAiGenOpen(true);
            }}
          />
        )}

        {/* 6. Lecturers Directory View */}
        {activeView === 'lecturers' && (
          <LecturersView
            sb={sbClient}
            track={track}
            clientUid={clientUid}
            isAdmin={isAdmin}
            onMessageLecturer={(lect: LecturerItem) => {
              setDmTargetPartner({
                uid: lect.id,
                name: lect.name,
                role: 'lecturer',
                nonce: Date.now(),
              });
              setChatOpen(true);
            }}
            onAddConsultationToSchedule={(slot) => {
              handleAddConsultationToSchedule(slot);
            }}
          />
        )}

        {/* 7. Editable Weekly Schedule & Monthly Calendar */}
        {activeView === 'schedule' && (
          <ScheduleCalendarView
            scheduleItems={store.scheduleItems || []}
            calendarEvents={store.calendarEvents || []}
            onSaveSchedule={handleSaveSchedule}
            onSaveEvents={handleSaveCalendarEvents}
          />
        )}

        {/* 8. Achievements View */}
        {activeView === 'achievements' && (
          <AchievementsView
            store={store}
            friendsCount={effectiveFriendsCount}
            libraryCount={mergedLibraryItems.length}
          />
        )}

        {/* 0. Unified Student Dashboard Home */}
        {activeView === 'dashboard' && (
          <DashboardView
            store={store}
            track={track}
            profile={profile}
            bssaUser={bssaUser}
            clientUid={clientUid}
            allSubjects={allSubjects}
            sb={sbClient}
            siteConfig={effectiveSiteConfig}
            onNavigate={(view) => {
              setExamSimActive(false);
              if (view === 'personal_builder') {
                setTrack('personal');
                setAbiturientHubStep(false);
                setActiveView('personal_builder');
                return;
              }
              if (view === 'builder' && (!isAdmin || track === 'personal')) {
                setTrack('personal');
                setAbiturientHubStep(false);
                setActiveView('personal_builder');
                return;
              }
              setActiveView(view);
            }}
            onSelectSubjectAndQuiz={(subjKey) => {
              setCurrentSubj(subjKey);
              setAbiturientHubStep(false);
              setExamSimActive(false);
              setActiveView('quiz');
              questionStartTimeRef.current = Date.now();
            }}
            onUpdateGoal={handleUpdateGoal}
            onOpenGemini={() => setGeminiOpen(true)}
            onOpenExamSim={() => {
              setActiveView('quiz');
              if (track === 'bssa' && !bssaUser) {
                setExamSimActive(false);
                return;
              }
              setExamSimActive(true);
            }}
            onStartSmartReview={handleStartSmartReview}
            publicCatalog={publicCatalog}
            publicCatalogLoading={publicCatalogLoading}
            onRefreshPublicCatalog={refreshPublicCatalog}
            onImportPublicShare={handleImportShareCode}
            onSelectCustomPage={(pageId) => {
              setExamSimActive(false);
              setActiveCustomPageId(pageId);
              setActiveView('custom_page');
            }}
            resumeCards={resumeCards}
            onResumeTest={(tr, subjKey) => {
              setTrack(tr);
              setCurrentSemester('__ALL__');
              setCurrentSubj(subjKey);
              setAbiturientHubStep(false);
              setExamSimActive(false);
              setActiveView('quiz');
              questionStartTimeRef.current = Date.now();
            }}
          />
        )}

        {/* 9b. Progressive Formula Stages */}
        {activeView === 'formulas' && (
          <FormulaStagesView
            progress={store.formulaStageProgress || {}}
            onBackDashboard={() => setActiveView('dashboard')}
            onCompleteStage={(stageId, stars, attempts, hintsUsed) => {
              const prev = store.formulaStageProgress?.[stageId];
              const prevStars = prev?.stars || 0;
              const bestStars = Math.max(prevStars, stars);
              const gainedStars = Math.max(0, bestStars - prevStars);
              const xpGain = gainedStars * 25 + (prev ? 0 : 15);
              if (xpGain > 0) fireCelebration('achievement');
              saveStore({
                ...store,
                xpPoints: (store.xpPoints || 0) + xpGain,
                formulaStageProgress: {
                  ...(store.formulaStageProgress || {}),
                  [stageId]: {
                    stars: bestStars,
                    hintsUsed: prev ? Math.min(prev.hintsUsed, hintsUsed) : hintsUsed,
                    bestAttempts: prev
                      ? Math.min(prev.bestAttempts, Math.max(1, attempts))
                      : Math.max(1, attempts),
                    completedAt: new Date().toISOString(),
                  },
                },
              });
            }}
          />
        )}

        {/* 10. Spaced Repetition Flashcards View */}
        {activeView === 'flashcards' && (
          <FlashcardsView
            track={track}
            allSubjects={allSubjects}
            flashcards={store.flashcards || []}
            getSubjectQuestions={(subjKey) => getQuestionsForSubject(store, subjKey, track)}
            onUpdateFlashcards={(nextCards, xpEarned = 0) => {
              saveStore({
                ...store,
                flashcards: nextCards,
                xpPoints: (store.xpPoints || 0) + xpEarned,
              });
            }}
          />
        )}

        {/* 11. 1v1 Friendly Quiz Duel & Leaderboard View */}
        {activeView === 'duel' && (
          <QuizDuelView
            sb={sbClient}
            track={track}
            allSubjects={allSubjects}
            clientUid={clientUid}
            profile={profile}
            friends={store.friends || []}
            xpPoints={store.xpPoints || store.allTime.correct * 10}
            duelWins={store.duelWins || 0}
            duelPlayed={store.duelPlayed || 0}
            todayAnswered={goalProgress.todayAnswered}
            accuracyPct={
              store.allTime.answered > 0
                ? Math.round((store.allTime.correct / store.allTime.answered) * 100)
                : 0
            }
            streakDays={store.streakDays || 0}
            getSubjectQuestions={(subjKey) => getQuestionsForSubject(store, subjKey, track)}
            onRecordDuelOutcome={(won, xpEarned) => {
              if (won) fireCelebration('duel');
              saveStore({
                ...store,
                duelPlayed: (store.duelPlayed || 0) + 1,
                duelWins: (store.duelWins || 0) + (won ? 1 : 0),
                xpPoints: (store.xpPoints || 0) + xpEarned,
              });
            }}
            onInviteFriendDm={async (friend, roomCode, subjectName) => {
              const inviteMsg = `გიწვევ 1v1 ქვიზ-დუელში (${subjectName})! ოთახის კოდი: ${roomCode}`;
              if (sbClient) {
                await sendSbDm(sbClient, {
                  fromUid: clientUid,
                  fromName: profile.name || 'სტუდენტი',
                  toUid: friend.id,
                  toName: friend.name,
                  body: inviteMsg,
                });
              }
            }}
          />
        )}

        {/* 12. GPA & National Exam Competitive Score Calculator */}
        {activeView === 'calculator' && (
          <CalculatorsView
            track={track}
            gpaCourses={store.gpaCourses || []}
            examScenarios={store.examScoreScenarios || []}
            onSaveGpaCourses={(next) => saveStore({ ...store, gpaCourses: next })}
            onSaveExamScenarios={(next) => saveStore({ ...store, examScoreScenarios: next })}
          />
        )}

        {/* 8b. To-Do List & Daily Lifestyle Wellness Care */}
        {activeView === 'wellness' && (
          <WellnessTodoView
            todoItems={store.todoItems || []}
            lifestyleLogs={store.lifestyleLogs || {}}
            onSaveTodos={(next: TodoItem[]) => saveStore({ ...store, todoItems: next })}
            onUpdateLifestyleDay={(dayKey: string, entry: LifestyleLogEntry) =>
              saveStore({
                ...store,
                lifestyleLogs: {
                  ...(store.lifestyleLogs || {}),
                  [dayKey]: entry,
                },
              })
            }
          />
        )}

        {/* 9. Universal File Converter, Screenshot & Photo/Video Editor View */}
        {activeView === 'tools' && (
          <FileToolsView
            activeSubTab={toolsSubTab}
            onChangeSubTab={setToolsSubTab}
            driveAuth={driveAuth}
            onConnectDrive={signInWithGoogleDrive}
            externalImageForEditor={editorImageTarget}
            externalVideoForEditor={editorVideoTarget}
            externalFileForConverter={converterFileTarget}
            onSendImageToEditor={(file) => {
              setEditorImageTarget({ file, nonce: Date.now() });
              setToolsSubTab('photo');
              setActiveView('tools');
            }}
            onSendVideoToEditor={(file) => {
              setEditorVideoTarget({ file, nonce: Date.now() });
              setToolsSubTab('video');
              setActiveView('tools');
            }}
            onSendFileToConverter={(file) => {
              setConverterFileTarget({ file, nonce: Date.now() });
              setToolsSubTab('converter');
              setActiveView('tools');
            }}
            onTriggerScreenshot={handleTriggerScreenshot}
            screenshotBusy={screenshotBusy}
            lastScreenshot={lastScreenshot}
          />
        )}

        {/* University Electronic Whiteboard */}
        {activeView === 'whiteboard' && <UniversityWhiteboardView />}

        {/* Math Plotter & 3D Models */}
        {activeView === 'math3d' && <MathPlotter3DView />}

        {/* Mission Passed Overlay */}
        {missionPassedOpen && (
          <Suspense fallback={null}>
            <MissionPassedOverlay
              isOpen={missionPassedOpen}
              onClose={() => setMissionPassedOpen(false)}
              onRestartTest={handleRestartCurrentTest}
              onChooseNewSubject={handleChooseNewSubject}
              missionName={
                lang === 'en'
                  ? 'Test / Exam Completed Successfully!'
                  : 'გამოცდა / ტესტი წარმატებით დასრულდა!'
              }
              lang={lang}
            />
          </Suspense>
        )}

        {/* Finish Test Confirmation Dialog */}
        {finishConfirmOpen && (() => {
          const unansweredQuizCount = (activeDeckState?.activeDeck || []).filter((item) => {
            if (isTicketMode) return !item.rating;
            if (item.questionKind === 'text_edit' || (item.incorrectText && item.correctText)) {
              return !item.textEditSubmitted;
            }
            return item.selected === null;
          }).length;
          return (
            <div
              className="fixed inset-0 z-[1050] flex items-center justify-center p-4"
              style={{ background: 'rgba(6, 8, 12, 0.72)', backdropFilter: 'blur(4px)' }}
              onClick={() => setFinishConfirmOpen(false)}
            >
              <div
                className="dl-modal-panel w-full max-w-md overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="dl-modal-header flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      background: 'var(--warn-bg)',
                      border: '1px solid var(--warn)',
                      color: 'var(--warn)',
                    }}
                  >
                    <AlertTriangle size={17} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="m-0 text-sm sm:text-base font-extrabold font-dl-hud">ტესტის დასრულება?</h3>
                  </div>
                </div>
                <div className="p-5 space-y-4">
                  <p className="m-0 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {unansweredQuizCount > 0
                      ? `დარჩა ${unansweredQuizCount} კითხვა უპასუხო.`
                      : 'ყველა კითხვაზე პასუხი გაცემულია — დავასრულოთ ტესტი?'}
                  </p>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setFinishConfirmOpen(false)}
                      className="ep-btn ep-oct-btn text-xs font-bold"
                    >
                      გაგრძელება
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFinishConfirmOpen(false);
                        fireCelebration('exam');
                        setMissionPassedOpen(true);
                      }}
                      className="ep-btn primary ep-oct-btn text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 size={14} />
                      <span>ტესტის დასრულება</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* 13. Official Platform Info, Guide, JSON Schema, Rules & Author Contacts */}
        {activeView === 'info' && (
          <PlatformInfoView
            initialTab={infoTab}
            isAdmin={isAdmin}
            onNavigate={(view) => {
              setExamSimActive(false);
              setActiveView(view);
            }}
            onSwitchTrack={(tr) => handleSelectTrack(tr)}
            onOpenFriends={() => setFriendsOpen(true)}
            onOpenChat={() => setChatOpen(true)}
          />
        )}

        {/* 14. Georgian Universities, Faculties, Quotas & Subjects Directory */}
        {activeView === 'universities' && (
          <UniversitiesView
            sb={sbClient}
            clientUid={clientUid}
            profile={profile}
            isAdmin={isAdmin}
            myControlStatus={myControlStatus}
            universities={effectiveUniversities}
            universityCatalog={store.universityCatalog}
            onSaveUniversityCatalog={handleSaveUniversityCatalog}
            onSelectUniversityFaculty={async (uni, fac) => {
              await handleSaveUniversityFaculty({
                universityId: uni.id,
                universityName: uni.name,
                facultyId: fac.id,
                facultyName: fac.name,
              });
            }}
            onOpenFriends={() => setFriendsOpen(true)}
          />
        )}

        {/* 15. Thematic Comment Session View */}
        {activeView === 'comments' && (
          <CommentsView
            sb={sbClient}
            clientUid={clientUid}
            profile={profile}
            isAdmin={isAdmin}
            myControlStatus={myControlStatus}
          />
        )}

        {/* 16. Developer Console: User Analytics & Moderation Controls */}
        {activeView === 'admin' && (
          <DeveloperConsoleView
            sb={sbClient}
            clientUid={clientUid}
            profile={profile}
            bssaToken={bssaToken}
            isAdmin={isAdmin}
            universities={effectiveUniversities}
            onNavigate={(view) => setActiveView(view)}
            siteConfig={effectiveSiteConfig}
            isPublishingSiteConfig={isPublishingGlobal}
            onPublishSiteConfig={handlePublishSiteConfig}
            onOpenInlineVisualEditor={() => setInlineEditMode(true)}
            onOpenNoCodeStudio={() => setNoCodeDrawerOpen(true)}
            subjectsCount={allSubjects.length}
            questionsCount={allSubjects.reduce(
              (acc, s) => acc + getQuestionsForSubject(store, s.key, track).length,
              0
            )}
          />
        )}

        {/* 17. Developer-Created Custom Pages */}
        {activeView === 'custom_page' && (
          <CustomPageView
            page={
              (effectiveSiteConfig.customPages || []).find((p) => p.id === activeCustomPageId) ||
              (effectiveSiteConfig.customPages || [])[0] ||
              null
            }
            onBackDashboard={() => setActiveView('dashboard')}
          />
        )}
        </Suspense>

        <footer
          className="mt-8 pt-6 pb-24 md:pb-6"
          style={{
            borderTop: '1px solid var(--border)',
            color: 'var(--muted)',
          }}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs mb-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 font-extrabold text-sm" style={{ color: 'var(--text)' }}>
                <BookOpen size={15} style={{ color: 'var(--subj-accent)' }} />
                <span
                  data-inline-id="footer_brand_title"
                  data-inline-label="ფუტერის სათაური"
                  style={getInlineStyle(effectiveSiteConfig, 'footer_brand_title')}
                >
                  {getInlineText(
                    effectiveSiteConfig,
                    'footer_brand_title',
                    effectiveSiteConfig.brandTitle || 'ერთიანი საგამოცდო პლატფორმა'
                  )}
                </span>
              </div>
              <p
                data-inline-id="footer_desc"
                data-inline-label="ფუტერის აღწერა"
                className="m-0 leading-relaxed text-[11px]"
                style={getInlineStyle(effectiveSiteConfig, 'footer_desc')}
              >
                {getInlineText(
                  effectiveSiteConfig,
                  'footer_desc',
                  effectiveSiteConfig.footerText ||
                    'ბსსა სტუდენტების, აბიტურიენტებისა და პირადი სასწავლო სივრცის ინტერაქტიული საგანმანათლებლო პორტალი — ტესტები, ბილეთები, AI რეპეტიტორი და სასწავლო კრებულების გაზიარება.'
                )}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="font-extrabold text-[11px] uppercase tracking-wider" style={{ color: 'var(--text)' }}>
                სწრაფი ნავიგაცია და წესები
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setInfoTab('guide');
                    setActiveView('info');
                  }}
                  className="text-left hover:underline font-semibold"
                  style={{ color: 'var(--muted)' }}
                >
                  ინსტრუქციები
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInfoTab('schema');
                    setActiveView('info');
                  }}
                  className="text-left hover:underline font-semibold"
                  style={{ color: 'var(--muted)' }}
                >
                  JSON სქემა
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInfoTab('rules');
                    setActiveView('info');
                  }}
                  className="text-left hover:underline font-semibold"
                  style={{ color: 'var(--muted)' }}
                >
                  წესები და უფლებები
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInfoTab('contact');
                    setActiveView('info');
                  }}
                  className="text-left hover:underline font-semibold"
                  style={{ color: 'var(--muted)' }}
                >
                  ავტორი და კონტაქტი
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-extrabold text-[11px] uppercase tracking-wider" style={{ color: 'var(--text)' }}>
                ავტორი და მხარდაჭერა
              </div>
              <div className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                Luka Rokva
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="mailto:rokva.luka555@gmail.com"
                  className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-2"
                  style={{ color: 'var(--subj-text)' }}
                >
                  <Mail size={12} />
                  <span>rokva.luka555@gmail.com</span>
                </a>
              </div>
            </div>
          </div>

          <div
            className="pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]"
            style={{ borderTop: '1px solid var(--border)' }}
          >
            <span>© {new Date().getFullYear()} ერთიანი საგამოცდო პლატფორმა · ყველა უფლება დაცულია</span>
            <div className="flex flex-wrap items-center gap-2">
              <span>ავტორი: Luka Rokva ·</span>
              {isAdmin && editingFooterVersion ? (
                <span className="inline-flex items-center gap-1.5">
                  <input
                    type="text"
                    value={footerVersionDraft}
                    onChange={(e) => setFooterVersionDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        setSavingVersion(true);
                        void handleUpdateSiteVersion(footerVersionDraft).finally(() => {
                          setSavingVersion(false);
                          setEditingFooterVersion(false);
                        });
                      } else if (e.key === 'Escape') {
                        setEditingFooterVersion(false);
                      }
                    }}
                    aria-label="საიტის ვერსია"
                    className="ep-input !py-0.5 !px-2 text-[11px] w-24 min-h-[26px]"
                  />
                  <button
                    type="button"
                    disabled={savingVersion}
                    onClick={() => {
                      setSavingVersion(true);
                      void handleUpdateSiteVersion(footerVersionDraft).finally(() => {
                        setSavingVersion(false);
                        setEditingFooterVersion(false);
                      });
                    }}
                    className="ep-btn primary !p-1 min-w-[26px] min-h-[26px] flex items-center justify-center"
                    title="ვერსიის შენახვა"
                  >
                    <Check size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingFooterVersion(false)}
                    className="ep-btn !p-1 min-w-[26px] min-h-[26px] flex items-center justify-center"
                    title="გაუქმება"
                  >
                    <X size={12} />
                  </button>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <span>ვერსია {store.siteVersion || '2.0'}</span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setFooterVersionDraft(store.siteVersion || '2.0');
                        setEditingFooterVersion(true);
                      }}
                      className="ep-btn !py-0.5 !px-2 text-[10px] min-h-[24px] inline-flex items-center gap-1"
                      title="საიტის ვერსიის შეცვლა"
                    >
                      <Pencil size={10} />
                      <span>შეცვლა</span>
                    </button>
                  )}
                </span>
              )}
            </div>
          </div>
        </footer>
            </div>

            {showHudClockRail && (
              <DyingLightClockPanel
                timerMode={studyTimerMode}
                secondsLeft={studyTimerSec}
                timerRunning={studyTimerRunning}
                onSwitchTimerMode={handleSwitchTimerMode}
                onToggleTimer={handleToggleStudyTimer}
                onResetTimer={handleResetStudyTimer}
                xpTotal={xpTotalHud}
                goalCurrent={goalProgress.current}
                goalTarget={goalProgress.target}
                streakDays={currentStreakDays}
                lang={lang}
              />
            )}
          </div>

        {/* Dying Light Bottom Tactical HUD Footer Strip */}
        <div
          className="dl-hud-footer ep-focus-hide px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-dl-hud tracking-wider shrink-0"
          style={{
            background: 'var(--dl-footer-bg)',
            borderTop: '1px solid var(--border)',
            color: 'var(--text)',
          }}
        >
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => {
                const order: TrackMode[] = ['bssa', 'abiturient', 'personal'];
                const idx = order.indexOf(track);
                handleSelectTrack(order[(idx + 2) % order.length]);
              }}
              className="inline-flex items-center gap-1.5 bg-transparent border-0 p-0 cursor-pointer text-xs font-dl-hud tracking-wider transition-opacity hover:opacity-90"
              style={{ color: 'inherit' }}
            >
              <span className="dl-keycap">F1</span>
              <span>{lang === 'en' ? 'PREVIOUS TRACK' : 'წინა მიმართულება'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const order: TrackMode[] = ['bssa', 'abiturient', 'personal'];
                const idx = order.indexOf(track);
                handleSelectTrack(order[(idx + 1) % order.length]);
              }}
              className="inline-flex items-center gap-1.5 bg-transparent border-0 p-0 cursor-pointer text-xs font-dl-hud tracking-wider transition-opacity hover:opacity-90"
              style={{ color: 'inherit' }}
            >
              <span className="dl-keycap">F2</span>
              <span>{lang === 'en' ? 'NEXT TRACK' : 'შემდეგი მიმართულება'}</span>
            </button>
          </div>
          <div className="flex items-center gap-3 tabular-nums text-[11px]" style={{ color: 'var(--muted)' }}>
            <span>
              {track === 'bssa' ? 'ბსსა' : track === 'personal' ? 'პირადი სივრცე' : 'აბიტურიენტი'}
            </span>
            <span>·</span>
            <span className="font-bold" style={{ color: 'var(--subj-text)' }}>
              {goalProgress.current}/{goalProgress.target} {lang === 'en' ? 'DAILY' : 'მიზანი'}
            </span>
          </div>
        </div>
        </div>
      </div>

      {/* Parameters Pop-up Modal (პარამეტრები) */}
      {paramsOpen && (
        <Suspense fallback={null}>
          <ParametersModal
            sb={sbClient}
            isOpen={paramsOpen}
            initialSection={paramSection}
            onClose={() => setParamsOpen(false)}
            theme={effectiveTheme}
            onSelectTheme={(t: ThemeId) =>
              saveStore({
                ...store,
                theme: t,
                autoThemeConfig: store.autoThemeConfig
                  ? { ...store.autoThemeConfig, enabled: false }
                  : undefined,
              })
            }
            strictStaticAccent={Boolean(store.strictStaticAccent)}
            staticAccentColor={store.staticAccentColor || '#1b365d'}
            onUpdateStrictStaticAccent={(enabled: boolean, color?: string) =>
              saveStore({
                ...store,
                strictStaticAccent: enabled,
                ...(color ? { staticAccentColor: color } : {}),
              })
            }
            focusMode={Boolean(store.focusMode)}
            onToggleFocusMode={(enabled: boolean) => saveStore({ ...store, focusMode: enabled })}
            disable3d={Boolean(store.disable3d)}
            onToggleDisable3d={(disabled: boolean) => saveStore({ ...store, disable3d: disabled })}
            autoThemeConfig={store.autoThemeConfig}
            onUpdateAutoThemeConfig={(cfg: AutoThemeConfig) =>
              saveStore({ ...store, autoThemeConfig: cfg })
            }
            muted={muted}
            onToggleMute={() => setMuted((m) => !m)}
            onPickMemesFolder={handlePickMemesFolder}
            onPickMusicFolder={handlePickMusicFolder}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            memesCount={allMemes.length}
            cloudMemesCount={cloudMemes.all.length + freeCloudMemes.all.length}
            localMemesCount={idbMemes.all.length}
            r2Configured={cloudMemes.r2Configured}
            supabaseConfigured={Boolean(sbClient)}
            memeEntries={allMemeEntries}
            onRefreshCloudMemes={loadCloudMemes}
            onUploadMemeToCloudflare={handleUploadMemeToCloudflare}
            onUploadMemeToSupabase={handleUploadMemeToSupabase}
            onAddMemeLink={handleAddMemeLink}
            onDeleteMemeEntry={handleDeleteMemeEntry}
            onServerConfigChanged={() => {
              loadCloudMemes();
              checkBssaSession();
              refreshServerLibrary();
            }}
            musicCount={musicTracks.length}
            profile={profile}
            track={track}
            cloudStatus={cloudStatus}
            isAuthenticated={Boolean(me || bssaUser)}
            isAdmin={isAdmin}
            canManageContent={canManageContent}
            onSwitchToPersonal={() => handleSelectTrack('personal')}
            onAdminLogin={handleAdminLogin}
            onAdminLogout={handleBssaLogout}
            onSaveName={handleSaveName}
            onUpdateAvatar={handleUpdateAvatar}
            onUpdateUniversityFaculty={handleSaveUniversityFaculty}
            universities={effectiveUniversities}
            onOpenAdminConsole={() => setActiveView('admin')}
            onOpenGemini={() => setGeminiOpen(true)}
            onOpenAuth={() => setAuthModalOpen(true)}
            onLogout={handleLogout}
            driveAuth={driveAuth}
            onConnectDrive={signInWithGoogleDrive}
            onDisconnectDrive={signOutGoogleDrive}
            onPublishGlobalCurriculum={() => handlePublishGlobalCurriculum()}
            publishedCurriculumUpdatedAt={store.publishedCurriculumUpdatedAt}
          />
        </Suspense>
      )}

      {/* Interactive Knowledge Tree & Mind Map Modal */}
      {topicTreeOpen && (
        <Suspense fallback={null}>
          <TopicSkillTreeModal
            isOpen={topicTreeOpen}
            onClose={() => setTopicTreeOpen(false)}
            subjectMeta={activeTreeSubjMeta}
            allSubjects={allSubjects}
            allQuestions={activeTreeQuestions}
            userAnswerTelemetry={topicTreeTelemetry}
            materialsText={activeTreeMaterialsText}
            onSelectSubject={(subjKey) => setTopicTreeSubjKey(subjKey)}
            onSelectTopicForPractice={(topicName) => {
              const targetSubj = activeTreeSubj || currentSubj;
              if (!targetSubj) return;
              const targetMeta = allSubjects.find((s) => s.key === targetSubj) || activeTreeSubjMeta;
              const subjQuestions = getQuestionsForSubject(store, targetSubj, track);
              const cleanName = topicName.trim().toLowerCase();
              const exactMatch = subjQuestions.find(
                (q) => (q.topic || '').trim().toLowerCase() === cleanName
              )?.topic;
              const fuzzyTopic =
                exactMatch ||
                subjQuestions.find(
                  (q) =>
                    (q.topic && q.topic.toLowerCase().includes(cleanName)) ||
                    (q.topic && cleanName.includes(q.topic.toLowerCase()))
                )?.topic ||
                '__ALL__';

              if (targetSubj !== currentSubj) {
                setCurrentSubj(targetSubj);
              }
              setExamSimActive(false);
              updateDeckState(targetSubj, (p) => {
                const next: SubjectDeckState = {
                  ...p,
                  mode: 'all',
                  topic: fuzzyTopic,
                  currentIdx: 0,
                };
                next.activeDeck = filterDeck(next, targetSubj, targetMeta, currentSemester, deckFilterOptions);
                return next;
              });
              setActiveView('quiz');
              setTopicTreeOpen(false);
              questionStartTimeRef.current = Date.now();
            }}
            onOpenTopicMaterials={(topicName) => {
              const targetSubj = activeTreeSubj || currentSubj;
              setTopicTreeOpen(false);
              setRelevantMaterialsModal({ open: true, subjKey: targetSubj, topic: topicName });
            }}
            mindMapGraph={
              (store.mindMaps || []).find((g) => g.id === `${track}:${activeTreeSubj || 'global'}`) ||
              (store.mindMaps || []).find((g) => g.subjectKey === activeTreeSubj)
            }
            onSaveMindMap={(nodes: MindMapNode[], edges: MindMapEdge[]) => {
              const targetSubj = activeTreeSubj || currentSubj || 'global';
              const mapId = `${track}:${targetSubj}`;
              const nextGraph: MindMapGraph = {
                id: mapId,
                title: activeTreeSubjMeta?.name || (lang === 'en' ? 'Knowledge Map' : 'ცოდნის რუკა'),
                subjectKey: targetSubj,
                nodes,
                edges,
                updatedAt: new Date().toISOString(),
              };
              const prevMaps = store.mindMaps || [];
              const exists = prevMaps.some((g) => g.id === mapId);
              saveStore({
                ...store,
                mindMaps: exists
                  ? prevMaps.map((g) => (g.id === mapId ? nextGraph : g))
                  : [...prevMaps, nextGraph],
              });
            }}
            lang={lang}
          />
        </Suspense>
      )}

      {/* Exam Score Predictor, AI Material Forecast & Study Planner Modal */}
      {examPredictorOpen && (
        <Suspense fallback={null}>
          <ExamPredictorModal
            isOpen={examPredictorOpen}
            onClose={() => setExamPredictorOpen(false)}
            store={store}
            track={track}
            allSubjects={allSubjects}
            currentSubj={currentSubj}
            uploadedPdfs={allTrackPdfs[track]}
            onSavePlan={(examPlan: ExamPlanState) => saveStore({ ...store, examPlan })}
            lang={lang}
          />
        </Suspense>
      )}

      {/* Relevant Study Materials Cross-Link Modal */}
      {relevantMaterialsModal.open && (
        <Suspense fallback={null}>
          <RelevantMaterialsModal
            isOpen={relevantMaterialsModal.open}
            onClose={() => setRelevantMaterialsModal((p) => ({ ...p, open: false }))}
            materials={findRelevantMaterials(
              store,
              track,
              relevantMaterialsModal.subjKey,
              relevantMaterialsModal.topic,
              '',
              allTrackPdfs[track]
            )}
            subjectName={allSubjects.find((s) => s.key === relevantMaterialsModal.subjKey)?.name}
            topic={relevantMaterialsModal.topic}
            lang={lang}
          />
        </Suspense>
      )}

      {/* AI Quiz Generator Modal */}
      {aiGenOpen && (
        <Suspense fallback={null}>
          <AiQuizGeneratorModal
            sb={sbClient}
            isOpen={aiGenOpen}
            onClose={() => {
              setAiGenOpen(false);
              setAiGenPreloadedFile(null);
            }}
            track={track}
            semesters={semesters}
            allSubjects={allSubjects}
            defaultSubjKey={aiGenDefaultSubj || currentSubj}
            libraryPdfs={mergedLibraryItems.filter((it) => Boolean(it.pdfId))}
            preselectedLibraryItem={aiGenPreselectedLibItem}
            preloadedFile={aiGenPreloadedFile}
            onImportQuestions={handleImportGeneratedQuestions}
          />
        </Suspense>
      )}

      {/* Gemini AI Tutor Drawer */}
      {geminiOpen && (
        <Suspense fallback={null}>
          <GeminiAiDrawer
            sb={sbClient}
            isOpen={geminiOpen}
            onClose={() => setGeminiOpen(false)}
            track={track}
            subjectMeta={currentSubjMeta}
            currentQuestion={currentQ}
            pendingPrompt={geminiPendingPrompt}
          />
        </Suspense>
      )}

      {/* Friends Search & Management Drawer */}
      {friendsOpen && (
        <Suspense fallback={null}>
          <FriendsDrawer
            isOpen={friendsOpen}
            onClose={() => {
              setFriendsOpen(false);
              refreshDirectoryFriends();
            }}
            sb={sbClient}
            me={me}
            clientUid={clientUid}
            profile={profile}
            track={track}
            friends={store.friends || []}
            personalSubjects={personalSubjects}
            onAddFriend={handleAddFriend}
            onRemoveFriend={handleRemoveFriend}
            onSyncServerFriendsCount={(cnt) => setServerFriendsCount(cnt)}
            onMessageFriend={(friend) => {
              setFriendsOpen(false);
              setDmTargetPartner({
                uid: friend.uid,
                name: friend.name,
                role: 'student',
                nonce: Date.now(),
              });
              setChatOpen(true);
            }}
            onStartDuelWithFriend={() => {
              setFriendsOpen(false);
              setActiveView('duel');
            }}
            onShareSubjectWithFriend={handleShareSubjectWithFriend}
            myControlStatus={myControlStatus}
          />
        </Suspense>
      )}

      {/* Refined Chat & DM Inbox Drawer */}
      <Suspense fallback={null}>
        <ChatDrawer
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
          sb={sbClient}
          me={me}
          clientUid={clientUid}
          profile={profile}
          isDeveloper={isAdmin}
          personalSubjects={personalSubjects}
          onImportSharedCode={handleImportShareCode}
          onBuildShareMarkerForSubject={handleBuildShareMarkerForSubject}
          onOpenAuth={() => setAuthModalOpen(true)}
          onUnreadIncrement={() => setUnreadChat((c) => c + 1)}
          onClearUnread={() => setUnreadChat(0)}
          onDmUnreadChange={setDmUnreadCount}
          onDmSent={() => saveStore({ ...store, dmSentCount: (store.dmSentCount || 0) + 1 })}
          draftMention={chatDraftMention}
          initialDmPartner={dmTargetPartner}
          myControlStatus={myControlStatus}
        />
      </Suspense>

      {/* Optional Supabase Auth Modal */}
      {authModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={authModalOpen}
            initialMode={authInitialMode}
            onClose={() => setAuthModalOpen(false)}
            sb={sbClient}
            universities={effectiveUniversities}
            onSuccess={(meta?: AuthSuccessProfileMeta) => {
              setCloudStatus('სინქრონიზებულია');
              if (meta && (meta.name || meta.universityId || meta.facultyId)) {
                persistProfile({
                  ...profile,
                  name: meta.name || profile.name,
                  universityId: meta.universityId || profile.universityId,
                  universityName: meta.universityName || profile.universityName,
                  facultyId: meta.facultyId || profile.facultyId,
                  facultyName: meta.facultyName || profile.facultyName,
                });
              }
              handleEnterPlatform();
            }}
          />
        </Suspense>
      )}

      {/* Add Semester Pop-up Modal */}
      <AnimatePresence>
        {addSemesterOpen && (
          <motion.div
            key="add-semester-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setAddSemesterOpen(false)}
            className="fixed inset-0 z-[985] flex items-center justify-center p-4"
            style={{
              background: 'rgba(5, 8, 18, 0.68)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
          >
            <motion.div
              key="add-semester-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-semester-title"
              initial={{ opacity: 0, scale: 0.92, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 440, damping: 28, mass: 0.75 }}
              onClick={(e) => e.stopPropagation()}
              className="dl-modal-panel w-full max-w-[440px] overflow-hidden"
            >
              <div className="dl-modal-header flex items-center justify-between gap-2 px-5 py-3.5">
                <h2 id="add-semester-title" className="m-0 text-base font-extrabold inline-flex items-center gap-2">
                  <CalendarDays size={16} style={{ color: 'var(--subj-accent)' }} />
                  <span>
                    {track === 'bssa'
                      ? 'ახალი სემესტრის დამატება'
                      : track === 'personal'
                      ? 'პირადი ჯგუფის/კატეგორიის დამატება'
                      : 'ახალი ჯგუფის დამატება'}
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => setAddSemesterOpen(false)}
                  aria-label="დახურვა"
                  className="ep-btn !p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-5">
                <p className="text-xs mb-3" style={{ color: 'var(--muted)' }}>
                  {track === 'bssa'
                    ? 'შეიყვანე სემესტრის დასახელება (მაგ: II სემესტრი, III სემესტრი).'
                    : track === 'personal'
                    ? 'შეიყვანე პირადი ჯგუფის ან კატეგორიის დასახელება (მაგ: გამოცდები, უნარები).'
                    : 'შეიყვანე საგნების ჯგუფის დასახელება (მაგ: არჩევითი საგნები).'}
                </p>

                <input
                  type="text"
                  autoFocus
                  value={newSemesterInput}
                  onChange={(e) => setNewSemesterInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddSemester();
                  }}
                  placeholder={
                    track === 'bssa'
                      ? 'მაგ: III სემესტრი'
                      : track === 'personal'
                      ? 'მაგ: ჩემი კონსპექტები'
                      : 'მაგ: არჩევითი საგნები'
                  }
                  className="ep-input w-full mb-4"
                />

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddSemesterOpen(false)}
                    className="ep-btn"
                  >
                    გაუქმება
                  </button>
                  <button
                    type="button"
                    disabled={!newSemesterInput.trim()}
                    onClick={handleAddSemester}
                    className="ep-btn primary ep-oct-btn inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus size={14} />
                    <span>დამატება</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share / Deep-link Notification Toast */}
      <AnimatePresence>
        {shareBannerMsg && (
          <motion.div
            key="share-toast"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-[978] max-w-[440px] w-[calc(100vw-32px)] rounded-2xl p-3.5 shadow-2xl flex items-center gap-3"
            style={{
              background: 'var(--card)',
              border: `1px solid ${shareBannerMsg.ok ? 'var(--ok)' : 'var(--bad)'}`,
              color: 'var(--text)',
            }}
          >
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: shareBannerMsg.ok ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)',
                color: shareBannerMsg.ok ? 'var(--ok)' : 'var(--bad)',
              }}
            >
              <Share2 size={16} />
            </span>
            <div className="min-w-0 flex-1 text-xs font-bold leading-snug">
              {shareBannerMsg.text}
            </div>
            <button
              type="button"
              onClick={() => setShareBannerMsg(null)}
              aria-label="დახურვა"
              className="ep-btn !p-1 shrink-0"
            >
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle Achievement Unlock Toast */}
      <AnimatePresence>
        {achievementToast && (
          <motion.div
            key="ach-toast"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-20 md:bottom-5 right-4 z-[970] max-w-[320px] rounded-2xl p-3.5 shadow-xl flex items-center gap-3 cursor-pointer"
            style={{
              background: 'var(--card)',
              border: '1px solid var(--subj-accent)',
              color: 'var(--text)',
            }}
            onClick={() => {
              setAchievementToast(null);
              setActiveView('achievements');
            }}
          >
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}
            >
              <HudIcon icon={achievementToast.icon} size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold flex items-center gap-1" style={{ color: 'var(--ok)' }}>
                <Award size={12} />
                <span>ახალი მიღწევა გაიხსნა!</span>
              </div>
              <div className="text-xs font-extrabold truncate">{achievementToast.title}</div>
              <div className="text-[11px] tabular-nums" style={{ color: 'var(--subj-text)' }}>
                +{achievementToast.xp} XP
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Screenshot Shortcut Quick Action Toast */}
      <AnimatePresence>
        {screenshotToastOpen && (lastScreenshot || screenshotError) && (
          <motion.div
            key="screenshot-toast"
            data-screenshot-ignore="1"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            className="fixed bottom-20 md:bottom-5 left-4 z-[975] w-[min(360px,calc(100vw-32px))] rounded-2xl p-3.5 shadow-2xl space-y-2.5"
            style={{
              background: 'var(--card)',
              border: '1px solid var(--subj-accent)',
              color: 'var(--text)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold">
                <Camera size={14} style={{ color: 'var(--subj-accent)' }} />
                <span>სქრინშოთი მზადაა</span>
              </div>
              <button
                type="button"
                onClick={() => setScreenshotToastOpen(false)}
                className="ep-btn !p-1"
                aria-label="დახურვა"
              >
                <X size={13} />
              </button>
            </div>

            {screenshotError ? (
              <div className="text-xs font-semibold" style={{ color: 'var(--bad)' }}>
                {screenshotError}
              </div>
            ) : lastScreenshot ? (
              <>
                <div className="flex items-center gap-2.5">
                  <img
                    src={lastScreenshot.url}
                    alt="სქრინშოთი"
                    className="w-20 h-14 object-cover rounded-lg shrink-0"
                    style={{ border: '1px solid var(--border)' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">{lastScreenshot.file.name}</div>
                    <div className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                      {lastScreenshot.width}×{lastScreenshot.height} px
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const a = document.createElement('a');
                      a.href = lastScreenshot.url;
                      a.download = lastScreenshot.file.name;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                    }}
                    className="ep-btn primary !py-1.5 !px-2 text-xs flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <Download size={13} />
                    <span>ჩამოტვირთვა</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditorImageTarget({ file: lastScreenshot.file, nonce: Date.now() });
                      setToolsSubTab('photo');
                      setActiveView('tools');
                      setScreenshotToastOpen(false);
                    }}
                    className="ep-btn !py-1.5 !px-2 text-xs flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <Pencil size={13} />
                    <span>ფოტო ედიტორი</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setConverterFileTarget({ file: lastScreenshot.file, nonce: Date.now() });
                      setToolsSubTab('converter');
                      setActiveView('tools');
                      setScreenshotToastOpen(false);
                    }}
                    className="ep-btn !py-1.5 !px-2 text-xs flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <ArrowRightLeft size={13} />
                    <span>კონვერტაცია</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTriggerScreenshot('screen')}
                    className="ep-btn !py-1.5 !px-2 text-xs flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <Monitor size={13} />
                    <span>ეკრანი</span>
                  </button>
                </div>
              </>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Always-Accessible Study Calculator Popup */}
      {compactCalcOpen && (
        <Suspense fallback={null}>
          <CompactCalculatorModal
            isOpen={compactCalcOpen}
            onClose={() => setCompactCalcOpen(false)}
            onOpenFullCalculator={() => {
              setCompactCalcOpen(false);
              setActiveView('calculator');
            }}
          />
        </Suspense>
      )}

      {/* Developer Live Inline Visual Editor & No-Code Studio Drawer (Launched from Admin Console) */}
      {isAdmin && (inlineEditMode || noCodeDrawerOpen) && (
        <Suspense fallback={null}>
          {inlineEditMode && (
            <InlineVisualEditor
              active={isAdmin && inlineEditMode}
              siteConfig={effectiveSiteConfig}
              isPublishing={isPublishingGlobal}
              onPreviewLive={(draftCfg) => setRemoteSiteConfig(draftCfg)}
              onPublishSiteConfig={handlePublishSiteConfig}
              onOpenFullStudio={() => {
                setInlineEditMode(false);
                setNoCodeDrawerOpen(true);
              }}
              onOpenCustomPage={(pageId) => {
                setActiveCustomPageId(pageId);
                setActiveView('custom_page');
              }}
              onClose={() => setInlineEditMode(false)}
            />
          )}

          <AnimatePresence>
            {noCodeDrawerOpen && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setNoCodeDrawerOpen(false)}
                  className="fixed inset-0 z-[940]"
                  style={{ background: 'rgba(2, 6, 23, 0.58)', backdropFilter: 'blur(4px)' }}
                />
                <motion.aside
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                  className="dl-drawer-panel fixed top-0 right-0 bottom-0 z-[950] w-full max-w-[96vw] xl:max-w-[1380px] flex flex-col overflow-hidden"
                >
                  <div className="dl-modal-header px-4 py-3 flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 font-extrabold text-sm">
                      <Layout size={16} style={{ color: 'var(--subj-accent)' }} />
                      <span>ლაივ No-Code სტუდია</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNoCodeDrawerOpen(false)}
                      className="ep-btn !p-1.5 min-w-[34px] min-h-[34px]"
                      aria-label="დახურვა"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto nice-scroll p-4">
                    <SiteBuilderPanel
                      siteConfig={effectiveSiteConfig}
                      isPublishing={isPublishingGlobal}
                      onPublishSiteConfig={handlePublishSiteConfig}
                      onPreviewLive={(draftCfg) => setRemoteSiteConfig(draftCfg)}
                    />
                  </div>
                </motion.aside>
              </>
            )}
          </AnimatePresence>
        </Suspense>
      )}
    </div>

    {/* Mobile Bottom Navigation rendered outside app-shell perspective container */}
    <MobileBottomNav
      activeView={activeView}
      sidebarOpen={sidebarOpen}
      geminiOpen={geminiOpen}
      onSelectView={(view) => {
        setSidebarOpen(false);
        setGeminiOpen(false);
        navigateOrToggleView(view, true);
      }}
      onToggleSidebar={() => setSidebarOpen((v) => !v)}
      onOpenGemini={() => {
        setSidebarOpen(false);
        setGeminiOpen((v) => !v);
      }}
    />
    </>
  );
}

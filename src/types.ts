export type TrackMode = 'bssa' | 'abiturient' | 'personal';

export type ThemeId =
  | 'midnight'
  | 'nord'
  | 'oled'
  | 'daylight'
  | 'warm-paper'
  | 'gov-strict'
  | 'gov-dark';

export type MainView =
  | 'dashboard'
  | 'quiz'
  | 'flashcards'
  | 'duel'
  | 'calculator'
  | 'wellness'
  | 'universities'
  | 'comments'
  | 'builder'
  | 'personal_builder'
  | 'stats'
  | 'materials'
  | 'library'
  | 'lecturers'
  | 'schedule'
  | 'achievements'
  | 'tools'
  | 'info'
  | 'admin'
  | 'custom_page'
  | 'whiteboard'
  | 'math3d'
  | 'formulas';

export type SubjectType = 'mc' | 'ticket';

export type QuestionKind = 'mc' | 'ticket' | 'listening' | 'text_edit';

export interface QuestionItem {
  num: number;
  topic?: string;
  semester?: string;
  year?: number;
  variant?: string;
  questionKind?: QuestionKind;
  question: string;
  options?: string[];
  correct_answer?: string;
  answer?: string;
  difficulty?: string;
  // Listening task (e.g. Abiturient English)
  audioUrl?: string;
  audioName?: string;
  listeningGroupId?: string;
  listeningTitle?: string;
  audioTranscript?: string;
  // Text editing task (e.g. Abiturient Georgian)
  incorrectText?: string;
  correctText?: string;
  textEditHint?: string;
}

export interface SubjectExamVariantGroup {
  year: number;
  variants: string[];
}

export interface UniversityCurriculumYear {
  year: 1 | 2 | 3 | 4;
  subjects: string[];
}

export interface UniversityFaculty {
  id: string;
  name: string;
  degree: 'ბაკალავრიატი' | 'ერთსაფეხურიანი' | 'მაგისტრატურა';
  places: number;
  tuitionGel: number;
  mandatorySubjects: string[];
  electiveSubjects: string[];
  notes?: string;
  curriculumYears?: UniversityCurriculumYear[];
}

export interface UniversityInfo {
  id: string;
  name: string;
  shortName: string;
  city: string;
  type: 'სახელმწიფო' | 'კერძო';
  naecCode: string;
  website?: string;
  description: string;
  faculties: UniversityFaculty[];
}

export interface UniversityCatalogPatch {
  overrides: Record<string, UniversityInfo>;
  custom: UniversityInfo[];
  deletedIds: string[];
}

export interface DeckQuestion extends QuestionItem {
  selected: string | null;
  revealed: boolean;
  rating: 'right' | 'hard' | 'wrong' | null;
  timeSec: number | null;
  editedTextDraft?: string;
  textEditSubmitted?: boolean;
  textEditScorePct?: number;
}

export interface SubjectMeta {
  key: string;
  name: string;
  icon: string;
  type: SubjectType;
  builtin: boolean;
  semester: string;
  tag: string;
  color: string;
  track?: TrackMode;
}

export interface SubjectStats {
  answered: number;
  correct: number;
  wrongOrHard: number;
  totalTimeSec: number;
}

export interface DailyStats {
  answered: number;
  correct: number;
  timeSec: number;
}

export type MaterialChartType = 'pie' | 'donut' | 'bar' | 'line' | 'area';

export interface MaterialChartPoint {
  label: string;
  value: number;
  color: string;
}

export interface MaterialChartSpec {
  id: string;
  type: MaterialChartType;
  title: string;
  unit?: string;
  data: MaterialChartPoint[];
}

export interface MaterialImageEntry {
  id: string;
  url: string;
  name?: string;
  caption?: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  storageSource?: 'drive' | 'server' | 'local';
}

export interface MaterialItem {
  id: string;
  subj: string;
  semester: string;
  builtin: boolean;
  title: string;
  body: string;
  track?: TrackMode;
  images?: MaterialImageEntry[];
  charts?: MaterialChartSpec[];
  driveFileId?: string;
  driveWebViewLink?: string;
  storageSource?: 'drive' | 'server' | 'local';
}

export interface PdfEntry {
  id: string;
  name: string;
  url: string;
  subj: string;
  semester: string;
  folder: string;
  path?: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  drivePreviewUrl?: string;
  storageSource?: 'drive' | 'server' | 'local';
}

export interface CustomSubjectDef {
  name: string;
  icon?: string;
  semester: string;
  type: SubjectType;
  tag: string;
  color: string;
  track?: TrackMode;
}

export interface MistakeRecord {
  id: string;
  questionNum: number;
  questionText: string;
  subjectKey: string;
  track: TrackMode;
  userAnswer?: string | null;
  correctAnswer?: string;
  rating?: 'wrong' | 'hard' | 'right' | null;
  timestamp: number;
  explanation?: string;
  resolved?: boolean;
  topic?: string;
}

export interface ExamPlanState {
  targetExamName: string;
  targetDate: string;
  targetScore: number;
  dailyGoalQuestions: number;
  notes?: string;
}

export type AppLanguage = 'ka' | 'en';

export type MindMapNodeStatus = 'mastered' | 'progress' | 'planned' | 'hard';

export interface MindMapNode {
  id: string;
  label: string;
  x: number;
  y: number;
  status: MindMapNodeStatus;
  color?: string;
  notes?: string;
  subjectKey?: string;
}

export interface MindMapEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface MindMapGraph {
  id: string;
  title: string;
  subjectKey?: string;
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  updatedAt: string;
}


export interface StudyGoalConfig {
  period: 'daily' | 'weekly';
  dailyTarget: number;
  weeklyTarget: number;
}

export type WeekdayIdx = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface ScheduleSlot {
  id: string;
  day: WeekdayIdx;
  startTime: string;
  endTime: string;
  title: string;
  kind: 'lecture' | 'seminar' | 'lab' | 'consultation' | 'study';
  lecturer?: string;
  location?: string;
  color: string;
  completed?: boolean;
}

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  time?: string;
  title: string;
  kind: 'exam' | 'midterm' | 'deadline' | 'consultation' | 'study';
  notes?: string;
  color: string;
  done?: boolean;
}

export interface FlashcardItem {
  id: string;
  subjectKey: string;
  track: TrackMode;
  front: string;
  back: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueAt: string; // ISO timestamp
  lastReviewedAt?: string;
  createdAt: string;
}

export interface GpaCourseEntry {
  id: string;
  semesterName: string;
  title: string;
  credits: number;
  score: number; // 0..100
}

export interface ExamSubjectScore {
  key: string;
  label: string;
  rawScore: number;
  maxScore: number;
  coefficient: number;
  enabled: boolean;
}

export interface ExamScoreScenario {
  id: string;
  title: string;
  subjects: ExamSubjectScore[];
  updatedAt: string;
}

export interface QuizDuelRoom {
  id: string;
  roomCode: string;
  hostUid: string;
  hostName: string;
  guestUid?: string | null;
  guestName?: string | null;
  track: TrackMode;
  subjectKey: string;
  subjectName: string;
  questionCount: number;
  questionSeed: number;
  status: 'waiting' | 'active' | 'finished';
  hostScore: number;
  guestScore: number;
  hostProgress: number;
  guestProgress: number;
  hostFinished: boolean;
  guestFinished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeaderboardEntry {
  uid: string;
  studentCode: string;
  name: string;
  track: TrackMode;
  avatarUrl?: string;
  todayAnswered: number;
  xpPoints: number;
  duelWins: number;
  streakDays: number;
  accuracyPct: number;
  updatedAt: string;
}

export interface PlatformStore {
  theme: ThemeId;
  semesters: string[];
  deletedSemesters: string[];
  deletedBuiltinSubjects: string[];
  deletedQuestionNums?: Record<string, number[]>;
  subjectMetaOverrides: Record<string, Partial<CustomSubjectDef>>;
  customSubjects: Record<string, CustomSubjectDef>;
  customQuestions: Record<string, QuestionItem[]>;
  allTime: SubjectStats;
  bySubject: Record<string, SubjectStats>;
  daily: Record<string, DailyStats>;
  goal?: StudyGoalConfig;
  customMaterials: MaterialItem[];
  ytPresets: { title: string; url: string }[];
  // Abiturient track storage kept separate so BSSA data is untouched
  abiturientSemesters?: string[];
  abiturientDeletedBuiltinSubjects?: string[];
  abiturientDeletedQuestionNums?: Record<string, number[]>;
  abiturientSubjectMetaOverrides?: Record<string, Partial<CustomSubjectDef>>;
  abiturientCustomSubjects?: Record<string, CustomSubjectDef>;
  abiturientCustomQuestions?: Record<string, QuestionItem[]>;
  abiturientCustomMaterials?: MaterialItem[];
  abiturientExamVariants?: Record<string, SubjectExamVariantGroup[]>;
  // Personal workspace track storage (user-editable without developer role)
  personalSemesters?: string[];
  personalDeletedBuiltinSubjects?: string[];
  personalDeletedQuestionNums?: Record<string, number[]>;
  personalSubjectMetaOverrides?: Record<string, Partial<CustomSubjectDef>>;
  personalCustomSubjects?: Record<string, CustomSubjectDef>;
  personalCustomQuestions?: Record<string, QuestionItem[]>;
  personalCustomMaterials?: MaterialItem[];
  personalDrivePdfs?: PdfEntry[];
  // Dynamic Universities & Faculties Catalog (Developer-managed)
  universityCatalog?: UniversityCatalogPatch;
  // Library & Friends
  libraryItems?: LibraryItem[];
  friends?: FriendItem[];
  // Schedule, Calendar & Achievements
  scheduleItems?: ScheduleSlot[];
  calendarEvents?: CalendarEvent[];
  unlockedAchievements?: Record<string, string>;
  examsPassed?: number;
  bestExamPct?: number;
  dmSentCount?: number;
  // Flashcards, Calculators, XP & Duels
  flashcards?: FlashcardItem[];
  gpaCourses?: GpaCourseEntry[];
  examScoreScenarios?: ExamScoreScenario[];
  xpPoints?: number;
  streakDays?: number;
  lastStudyDate?: string;
  duelWins?: number;
  duelPlayed?: number;
  publishedCurriculumUpdatedAt?: string;
  siteVersion?: string;
  siteConfig?: SiteConfig;
  // Auto Day/Night Theme, Static Accent, Bookmarks, Subject Stars/Tags, Personal Notes, Question Telemetry, Pomodoro, To-Do & Lifestyle
  autoThemeConfig?: AutoThemeConfig;
  strictStaticAccent?: boolean;
  staticAccentColor?: string;
  focusMode?: boolean;
  disable3d?: boolean;
  favoriteSubjects?: string[];
  subjectTags?: Record<string, string[]>;
  bookmarkedQuestions?: string[];
  questionNotes?: Record<string, string>;
  questionTelemetry?: Record<string, QuestionTelemetryEntry>;
  pomodoroStats?: PomodoroStats;
  todoItems?: TodoItem[];
  lifestyleLogs?: Record<string, LifestyleLogEntry>;
  // Language, Persistent Mistake Bank, Exam Plan, Audio, Mind Maps & Dev Buttons
  language?: AppLanguage;
  mistakeBank?: MistakeRecord[];
  examPlan?: ExamPlanState;
  mindMaps?: MindMapGraph[];
  timerSoundEnabled?: boolean;
  devButtonsVisible?: boolean;
  // Abiturient year-by-year & subject-by-subject stats + Persistent Continue-Where-You-Left-Off test progress
  abiturientYearStats?: Record<string, Record<string, SubjectStats>>;
  savedTestProgress?: Record<string, SavedDeckProgress>;
  formulaStageProgress?: Record<string, FormulaStageProgress>;
  lastActiveWorkspace?: { track: TrackMode; subjKey: string; semester: string };
}

export interface FormulaStageProgress {
  stars: number; // 1..3
  completedAt: string;
  bestAttempts: number;
  hintsUsed: number;
}

export interface SavedQuestionAnswerState {
  selected: string | null;
  revealed: boolean;
  rating: 'right' | 'hard' | 'wrong' | null;
  timeSec: number | null;
  editedTextDraft?: string;
  textEditSubmitted?: boolean;
  textEditScorePct?: number;
}

export interface SavedDeckProgress {
  deckKey: string;
  track: TrackMode;
  subjKey: string;
  mode: 'all' | 'wrong' | 'exam' | 'bookmarked' | 'smart';
  topic: string;
  examYear?: number | null;
  examVariant?: string | null;
  taskKind?: 'all' | 'standard' | 'listening' | 'text_edit';
  currentIdx: number;
  activeNums: number[];
  weakNums: number[];
  answersByNum: Record<number, SavedQuestionAnswerState>;
  updatedAt: string;
}

export type TodoPriority = 'high' | 'medium' | 'low';
export type TodoCategory = 'study' | 'lifestyle' | 'deadline' | 'personal';

export interface TodoItem {
  id: string;
  title: string;
  done: boolean;
  priority: TodoPriority;
  category: TodoCategory;
  dueDate?: string;
  createdAt: string;
}

export interface LifestyleLogEntry {
  date: string; // YYYY-MM-DD
  sleepHours: number;
  sleepQuality: 1 | 2 | 3 | 4 | 5;
  screenTimeMin: number; // auto-tracked + manual adjustment
  screenLimitMin?: number;
  waterGlasses: number; // 0..15
  activityMin: number;
  moodScore: 1 | 2 | 3 | 4 | 5;
  note?: string;
  updatedAt: string;
}

export type SiteCustomButtonPlacement = 'header' | 'sidebar' | 'dashboard';

export interface SiteCustomButton {
  id: string;
  label: string;
  icon?: string;
  color: string;
  placement: SiteCustomButtonPlacement;
  actionType: 'view' | 'url' | 'page';
  targetView?: MainView;
  targetUrl?: string;
  targetPageId?: string;
  visible?: boolean;
}

export type SiteWidgetKind =
  | 'chart'
  | 'note'
  | 'countdown'
  | 'checklist'
  | 'links'
  | 'embed';

export interface SiteChecklistItem {
  id: string;
  text: string;
  done?: boolean;
}

export interface SiteLinkItem {
  id: string;
  label: string;
  url: string;
  icon?: string;
}

export interface SiteDashboardWidget {
  id: string;
  title: string;
  subtitle?: string;
  kind: SiteWidgetKind;
  body?: string;
  accentColor?: string;
  chart?: MaterialChartSpec;
  targetDate?: string;
  checklistItems?: SiteChecklistItem[];
  linkItems?: SiteLinkItem[];
  embedUrl?: string;
  visible?: boolean;
}

export interface SiteCustomPage {
  id: string;
  title: string;
  subtitle?: string;
  icon: string;
  placement: 'sidebar' | 'header' | 'hidden';
  body: string;
  links?: SiteLinkItem[];
  checklistItems?: SiteChecklistItem[];
  visible?: boolean;
  updatedAt?: string;
}

export interface SiteAnnouncementBar {
  enabled: boolean;
  text: string;
  linkUrl?: string;
  tone?: 'accent' | 'ok' | 'warn';
}

export interface InlineElementOverride {
  text?: string;
  color?: string;
  bg?: string;
  borderColor?: string;
  fontSizePx?: number;
  paddingPx?: number;
  fontWeight?: number;
  radiusPx?: number;
  hidden?: boolean;
}

export interface SiteConfig {
  brandTitle: string;
  brandSubtitle?: string;
  welcomeHeadline?: string;
  welcomeSubheadline?: string;
  welcomeBannerTitle?: string;
  welcomeBannerBody?: string;
  footerText?: string;
  customAccentColor?: string;
  cardRadiusPx?: number;
  fontStyle?: 'institutional' | 'serif' | 'sans';
  govStrictLook?: boolean;
  textOverrides?: Record<string, string>;
  inlineElements?: Record<string, InlineElementOverride>;
  hiddenViews: MainView[];
  navLabels: Partial<Record<MainView, string>>;
  navOrder: MainView[];
  customButtons: SiteCustomButton[];
  dashboardWidgets: SiteDashboardWidget[];
  customPages?: SiteCustomPage[];
  announcementBar?: SiteAnnouncementBar;
  updatedAt?: string;
}

export interface AutoThemeConfig {
  enabled: boolean;
  dayTheme: ThemeId;
  nightTheme: ThemeId;
  dayStartHour: number; // default 7 (07:00)
  nightStartHour: number; // default 20 (20:00)
}

export interface QuestionTelemetryEntry {
  key: string;
  track: TrackMode;
  subjKey: string;
  num: number;
  topic?: string;
  question: string;
  attempts: number;
  wrongCount: number;
  totalTimeSec: number;
  lastAnsweredAt: string;
  lastWrongAt?: string;
  year?: number;
  variant?: string;
}

export interface PomodoroStats {
  completedSessions: number;
  totalFocusMinutes: number;
  lastSessionAt?: string;
}

export interface PublicShareIndexEntry {
  shareCode: string;
  title: string;
  authorName: string;
  category: string;
  subjectTypes: SubjectType[];
  subjectCount: number;
  questionCount: number;
  materialCount: number;
  accentColor: string;
  tags: string[];
  importsCount: number;
  createdAt: string;
}

export interface LibraryPlaylistEntry {
  title: string;
  youtubeId: string;
  duration?: string;
}

export interface LibraryItem {
  id: string;
  kind: 'youtube' | 'book';
  title: string;
  category: string;
  authorOrChannel?: string;
  url?: string;
  youtubeId?: string;
  youtubePlaylistId?: string;
  playlistItems?: LibraryPlaylistEntry[];
  pdfId?: string;
  pdfUrl?: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  drivePreviewUrl?: string;
  storageSource?: 'drive' | 'server' | 'local';
  notes?: string;
  ownerUid?: string;
  ownerName?: string;
  visibility?: 'personal' | 'public';
  createdAt: string;
}

export interface FriendItem {
  id: string;
  name: string;
  handle: string;
  track?: TrackMode;
  avatarUrl?: string;
  studentCode?: string;
  todayAnswered?: number;
  addedAt: string;
}

export interface DirectoryStudent {
  uid: string;
  studentCode: string;
  name: string;
  handle: string;
  track: TrackMode;
  avatarUrl?: string;
  todayAnswered: number;
  updatedAt: string;
  universityId?: string;
  universityName?: string;
  facultyId?: string;
  facultyName?: string;
  xpPoints?: number;
  accuracyPct?: number;
  accountStatus?: UserControlStatus;
  relation?: 'friend' | 'outgoing' | 'incoming' | 'none';
}

export interface FriendRequestEntry {
  id: string;
  fromUid?: string;
  toUid?: string;
  createdAt: string;
  student: DirectoryStudent;
}

export interface BssaUser {
  id: string;
  uid: string;
  email: string;
  name: string;
  faculty?: string;
  studentCode: string;
  role?: 'admin' | 'student';
  isAdmin?: boolean;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
  reactions?: Record<string, string[]>;
}

export interface DmConversation {
  partnerUid: string;
  partnerName: string;
  partnerRole: 'student' | 'lecturer';
  partnerSubtitle?: string;
  partnerUpdatedAt?: string;
  lastMessage: string;
  lastAt: string;
  unreadCount: number;
}

export interface DmRecipient {
  uid: string;
  name: string;
  role: 'student' | 'lecturer';
  subtitle: string;
  updatedAt?: string;
}

export interface LecturerItem {
  id: string;
  name: string;
  title: string;
  department: string;
  subjectName: string;
  track: TrackMode | 'both';
  email?: string;
  officeHours: string;
  roomOrLink?: string;
  bio?: string;
  ownerUid?: string;
  builtin?: boolean;
  createdAt: string;
}

export interface InlineAiExplanation {
  whyWrong: string;
  correctRule: string;
  memoryTip: string;
}

export interface ExamConfig {
  count: number;
  durationMin: number;
  passPct: number;
  topic: string;
}

export interface ExamQuestionEntry {
  question: QuestionItem;
  userAnswer: string | null;
  ticketRating: 'right' | 'hard' | 'wrong' | null;
  revealed: boolean;
  flagged: boolean;
}

export interface ExamSummary {
  total: number;
  answered: number;
  correct: number;
  wrong: number;
  pct: number;
  passPct: number;
  passed: boolean;
  elapsedSec: number;
  finishedAt: string;
  items: {
    question: QuestionItem;
    userAnswer: string | null;
    ticketRating: 'right' | 'hard' | 'wrong' | null;
    isCorrect: boolean;
  }[];
}

export interface SubjectDeckState {
  mode: 'all' | 'wrong' | 'exam' | 'bookmarked' | 'smart';
  topic: string;
  examYear?: number | null;
  examVariant?: string | null;
  taskKind?: 'all' | 'standard' | 'listening' | 'text_edit';
  allDeck: DeckQuestion[];
  activeDeck: DeckQuestion[];
  currentIdx: number;
  weakNums: Set<number>;
}

export interface ChatMessage {
  id: string;
  user_id: string;
  name: string;
  avatar_url?: string | null;
  body: string | null;
  file_path?: string | null;
  file_name?: string | null;
  file_type?: string | null;
  file_url?: string | null;
  created_at: string;
  reactions?: Record<string, string[]>;
}

export interface UserProfile {
  name: string;
  email: string;
  avatarUrl: string;
  universityId?: string;
  universityName?: string;
  facultyId?: string;
  facultyName?: string;
}

export interface DeveloperAnnouncement {
  id: string;
  title: string;
  body: string;
  badge: 'info' | 'update' | 'important';
  authorName: string;
  createdAt: string;
}

export interface CommentItem {
  id: string;
  threadKey: string;
  authorUid: string;
  authorName: string;
  authorAvatar?: string;
  authorUniversity?: string;
  authorFaculty?: string;
  body: string;
  likesCount: number;
  likedBy?: string[];
  parentId?: string | null;
  createdAt: string;
}

export type UserControlStatus = 'active' | 'muted' | 'suspended';

export interface UserControlRecord {
  uid: string;
  status: UserControlStatus;
  reason?: string;
  updatedAt: string;
}

export type ChatRole = 'admin' | 'moderator' | 'lecturer' | 'vip' | 'student';

export interface ChatRoomSettings {
  locked: boolean;
  slowModeSec: number;
  allowPollsAll: boolean;
  allowMediaAll: boolean;
  pinnedMessageId?: string | null;
  updatedAt?: string;
}

export interface ChatPollOption {
  id: string;
  text: string;
  votes: string[];
}

export interface ChatPollData {
  id: string;
  question: string;
  allowMultiple: boolean;
  closed?: boolean;
  options: ChatPollOption[];
}

export interface AdminUserSummary {
  uid: string;
  studentCode: string;
  name: string;
  handle: string;
  email?: string;
  track: TrackMode;
  universityId?: string;
  universityName?: string;
  facultyId?: string;
  facultyName?: string;
  todayAnswered: number;
  xpPoints: number;
  accuracyPct: number;
  status: UserControlStatus;
  chatRole?: ChatRole;
  reason?: string;
  updatedAt: string;
}

export interface AdminAnalyticsSummary {
  totalUsers: number;
  onlineUsersCount?: number;
  activeTodayUsers: number;
  mutedUsers: number;
  suspendedUsers: number;
  totalQuestionsAnsweredToday: number;
  publicMessagesCount: number;
  directMessagesCount: number;
  commentsCount: number;
  libraryItemsCount: number;
  lecturersCount: number;
  announcementsCount: number;
  trackBreakdown: Record<TrackMode, number>;
  universityBreakdown: { name: string; count: number }[];
  facultyBreakdown: { name: string; universityName: string; count: number }[];
  geminiStats?: {
    totalRequests: number;
    cacheHits: number;
    keyCount: number;
    fallbackCalls: number;
  };
}



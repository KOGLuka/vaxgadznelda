import {
  ABITURIENT_BUILTIN_DATA,
  ABITURIENT_SUBJ_STYLES,
  BUILTIN_DATA,
  DEFAULT_SUBJ_STYLES,
  STORAGE_KEY,
} from '../data/constants';
import type {
  AutoThemeConfig,
  DeckQuestion,
  ExamScoreScenario,
  FlashcardItem,
  GpaCourseEntry,
  MainView,
  PlatformStore,
  QuestionItem,
  QuestionTelemetryEntry,
  SavedDeckProgress,
  SavedQuestionAnswerState,
  SiteConfig,
  StudyGoalConfig,
  SubjectDeckState,
  SubjectExamVariantGroup,
  SubjectMeta,
  ThemeId,
  TrackMode,
} from '../types';

export const DEFAULT_SITE_ORDER: MainView[] = [
  'dashboard',
  'quiz',
  'formulas',
  'flashcards',
  'materials',
  'library',
  'stats',
  'achievements',
  'duel',
  'universities',
  'comments',
  'personal_builder',
  'builder',
  'calculator',
  'wellness',
  'tools',
  'info',
];

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandTitle: 'ერთიანი საგამოცდო პლატფორმა',
  brandSubtitle: 'საერთო საგანმანათლებლო პორტალი',
  welcomeHeadline: 'აკადემიური მზადების ერთიანი სივრცე',
  welcomeSubheadline:
    'სასწავლო მასალები, ტესტები, მოსასმენი დავალებები, ტექსტის რედაქტირება და AI ასისტენტი ერთ სივრცეში.',
  footerText: '',
  customAccentColor: '',
  cardRadiusPx: 10,
  fontStyle: 'institutional',
  govStrictLook: false,
  textOverrides: {},
  inlineElements: {},
  hiddenViews: [],
  navLabels: {},
  navOrder: DEFAULT_SITE_ORDER,
  customButtons: [],
  dashboardWidgets: [],
  customPages: [],
  announcementBar: { enabled: false, text: '', tone: 'accent' },
};

export const ONLINE_THRESHOLD_MS = 360_000;

export function isUserOnline(updatedAt?: string | null): boolean {
  if (!updatedAt) return false;
  const ms = new Date(updatedAt).getTime();
  if (!Number.isFinite(ms)) return false;
  return Date.now() - ms <= ONLINE_THRESHOLD_MS;
}

export function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getTrackLabel(track: TrackMode, short = false): string {
  if (track === 'abiturient') return short ? 'აბიტურიენტი' : 'აბიტურიენტები';
  if (track === 'personal') return short ? 'პირადი' : 'პირადი სივრცე';
  return short ? 'ბსსა' : 'ბსსა სტუდენტები';
}

export function createDefaultStore(): PlatformStore {
  return {
    theme: 'midnight',
    semesters: ['I სემესტრი', 'II სემესტრი'],
    deletedSemesters: [],
    deletedBuiltinSubjects: [],
    subjectMetaOverrides: {},
    customSubjects: {},
    customQuestions: {},
    allTime: { answered: 0, correct: 0, wrongOrHard: 0, totalTimeSec: 0 },
    bySubject: {
      physics: { answered: 0, correct: 0, wrongOrHard: 0, totalTimeSec: 0 },
      sea: { answered: 0, correct: 0, wrongOrHard: 0, totalTimeSec: 0 },
      it: { answered: 0, correct: 0, wrongOrHard: 0, totalTimeSec: 0 },
    },
    daily: {},
    goal: { period: 'daily', dailyTarget: 20, weeklyTarget: 100 },
    customMaterials: [],
    ytPresets: [{ title: 'Lo-Fi Study Beats', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk' }],
    abiturientSemesters: ['ძირითადი საგნები', 'არჩევითი საგნები'],
    abiturientDeletedBuiltinSubjects: [],
    abiturientSubjectMetaOverrides: {},
    abiturientCustomSubjects: {},
    abiturientCustomQuestions: {},
    abiturientCustomMaterials: [],
    personalSemesters: ['ჩემი საგნები', 'პირადი ბილეთები'],
    personalDeletedBuiltinSubjects: [],
    personalSubjectMetaOverrides: {},
    personalCustomSubjects: {},
    personalCustomQuestions: {},
    personalCustomMaterials: [],
    libraryItems: [],
    friends: [],
    scheduleItems: [
      {
        id: 'sch_seed_1',
        day: 0,
        startTime: '10:00',
        endTime: '11:30',
        title: 'ფიზიკა (მექანიკა და თერმოდინამიკა)',
        kind: 'lecture',
        location: 'აუდიტორია 204',
        color: '#38bdf8',
      },
      {
        id: 'sch_seed_2',
        day: 2,
        startTime: '12:00',
        endTime: '13:30',
        title: 'საზღვაო ინგლისური',
        kind: 'seminar',
        location: 'აუდიტორია 312',
        color: '#22c55e',
      },
      {
        id: 'sch_seed_3',
        day: 4,
        startTime: '14:00',
        endTime: '15:30',
        title: 'ინფორმაციული ტექნოლოგიები',
        kind: 'lab',
        location: 'IT ლაბი #2',
        color: '#a855f7',
      },
    ],
    calendarEvents: [],
    unlockedAchievements: {},
    examsPassed: 0,
    bestExamPct: 0,
    dmSentCount: 0,
    flashcards: createStarterFlashcards(),
    gpaCourses: createStarterGpaCourses(),
    examScoreScenarios: createStarterExamScenarios(),
    xpPoints: 0,
    streakDays: 0,
    lastStudyDate: '',
    duelWins: 0,
    duelPlayed: 0,
    autoThemeConfig: {
      enabled: false,
      dayTheme: 'daylight',
      nightTheme: 'midnight',
      dayStartHour: 7,
      nightStartHour: 20,
    },
    strictStaticAccent: false,
    staticAccentColor: '#1b365d',
    focusMode: false,
    disable3d: false,
    favoriteSubjects: [],
    subjectTags: {},
    bookmarkedQuestions: [],
    questionNotes: {},
    questionTelemetry: {},
    pomodoroStats: { completedSessions: 0, totalFocusMinutes: 0 },
    todoItems: [],
    lifestyleLogs: {},
    siteVersion: '2.0',
    language: 'ka',
    mistakeBank: [],
    timerSoundEnabled: true,
    devButtonsVisible: false,
    abiturientYearStats: {},
    savedTestProgress: {},
    formulaStageProgress: {},
  };
}

function createStarterFlashcards(): FlashcardItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'fc_seed_1',
      subjectKey: 'physics',
      track: 'bssa',
      front: 'ნიუტონის მეორე კანონი (ძალა და აჩქარება)',
      back: 'F = m · a — სხეულის აჩქარება პირდაპირპროპორციულია მოქმედი ძალის და უკუპროპორციულია მასის.',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
    },
    {
      id: 'fc_seed_2',
      subjectKey: 'physics',
      track: 'bssa',
      front: 'არქიმედეს ძალის ფორმულა სითხეში',
      back: 'Fₐ = ρ · g · V — სადაც ρ სითხის სიმკვრივეა, V კი ჩაძირული სხეულის ნაწილის მოცულობა.',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
    },
    {
      id: 'fc_seed_3',
      subjectKey: 'sea',
      track: 'bssa',
      front: 'რას ნიშნავს საზღვაო ტერმინი "Starboard" და "Port"?',
      back: 'Starboard — გემის მარჯვენა ბორტი (მწვანე სანავიგაციო შუქი); Port — მარცხენა ბორტი (წითელი შუქი).',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
    },
    {
      id: 'fc_seed_4',
      subjectKey: 'it',
      track: 'bssa',
      front: 'OSI მოდელის რომელ დონეზე მუშაობს IP მისამართები და როუტერები?',
      back: 'ქსელურ დონეზე (Layer 3 — Network Layer). ტრანსპორტის დონეზე (Layer 4) მუშაობს TCP/UDP.',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
    },
    {
      id: 'fc_seed_5',
      subjectKey: 'math',
      track: 'abiturient',
      front: 'კვადრატული განტოლების დისკრიმინანტი და ფესვები (ax² + bx + c = 0)',
      back: 'D = b² - 4ac; როცა D > 0, x₁,₂ = (-b ± √D) / (2a). ვიეტის თეორემა: x₁+x₂ = -b/a, x₁·x₂ = c/a.',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
    },
    {
      id: 'fc_seed_6',
      subjectKey: 'georgian',
      track: 'abiturient',
      front: 'რა მხატვრული ხერხია „მზე მოჩვენება“ ან „გამჭვირვალე სიჩუმე“?',
      back: 'ოქსიმორონი (ან ეპითეტი/მეტაფორული შეხამება), როცა ორი ერთმანეთის გამომრიცხავი ცნება ერთდება ახალი აზრის შესაქმნელად.',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      dueAt: now,
      createdAt: now,
    },
  ];
}

function createStarterGpaCourses(): GpaCourseEntry[] {
  return [
    {
      id: 'gpa_seed_1',
      semesterName: 'I სემესტრი',
      title: 'ფიზიკა I',
      credits: 6,
      score: 92,
    },
    {
      id: 'gpa_seed_2',
      semesterName: 'I სემესტრი',
      title: 'საზღვაო ინგლისური',
      credits: 5,
      score: 86,
    },
    {
      id: 'gpa_seed_3',
      semesterName: 'I სემესტრი',
      title: 'ინფორმაციული ტექნოლოგიები',
      credits: 5,
      score: 95,
    },
  ];
}

function createStarterExamScenarios(): ExamScoreScenario[] {
  return [
    {
      id: 'exam_sc_1',
      title: 'საინჟინრო / IT მიმართულება',
      updatedAt: new Date().toISOString(),
      subjects: [
        { key: 'geo', label: 'ქართული ენა და ლიტერატურა', rawScore: 52, maxScore: 60, coefficient: 4, enabled: true },
        { key: 'eng', label: 'უცხო ენა (ინგლისური)', rawScore: 68, maxScore: 70, coefficient: 3, enabled: true },
        { key: 'math', label: 'მათემატიკა', rawScore: 44, maxScore: 51, coefficient: 5, enabled: true },
        { key: 'hist', label: 'ისტორია', rawScore: 45, maxScore: 60, coefficient: 0, enabled: false },
        { key: 'phys', label: 'არჩევითი (ფიზიკა / ქიმია / ბიოლოგია)', rawScore: 0, maxScore: 75, coefficient: 0, enabled: false },
      ],
    },
  ];
}

export function loadStore(): PlatformStore {
  const def = createDefaultStore();
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('unified_study_platform_v3') ||
      localStorage.getItem('unified_study_platform_v2') ||
      localStorage.getItem('unified_study_platform_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...def,
        theme: (parsed.theme as ThemeId) || def.theme,
        semesters:
          Array.isArray(parsed.semesters) && parsed.semesters.length ? parsed.semesters : def.semesters,
        deletedSemesters: Array.isArray(parsed.deletedSemesters) ? parsed.deletedSemesters : [],
        deletedBuiltinSubjects: Array.isArray(parsed.deletedBuiltinSubjects)
          ? parsed.deletedBuiltinSubjects
          : [],
        deletedQuestionNums:
          parsed.deletedQuestionNums && typeof parsed.deletedQuestionNums === 'object'
            ? parsed.deletedQuestionNums
            : {},
        subjectMetaOverrides: parsed.subjectMetaOverrides || {},
        customSubjects: parsed.customSubjects || {},
        customQuestions: parsed.customQuestions || {},
        allTime: parsed.allTime || def.allTime,
        bySubject: parsed.bySubject || def.bySubject,
        daily: parsed.daily || {},
        goal:
          parsed.goal && typeof parsed.goal === 'object'
            ? {
                period: parsed.goal.period === 'weekly' ? 'weekly' : 'daily',
                dailyTarget: Math.max(1, Number(parsed.goal.dailyTarget) || 20),
                weeklyTarget: Math.max(5, Number(parsed.goal.weeklyTarget) || 100),
              }
            : (() => {
                let legacyDaily = 20;
                try {
                  const saved = parseInt(localStorage.getItem('study_daily_goal') || '20', 10);
                  if (Number.isFinite(saved) && saved >= 5) legacyDaily = saved;
                } catch {
                  // ignore
                }
                return { period: 'daily' as const, dailyTarget: legacyDaily, weeklyTarget: 100 };
              })(),
        customMaterials: Array.isArray(parsed.customMaterials) ? parsed.customMaterials : [],
        ytPresets: Array.isArray(parsed.ytPresets) ? parsed.ytPresets : def.ytPresets,
        abiturientSemesters:
          Array.isArray(parsed.abiturientSemesters) && parsed.abiturientSemesters.length
            ? parsed.abiturientSemesters
            : def.abiturientSemesters,
        abiturientDeletedBuiltinSubjects: Array.isArray(parsed.abiturientDeletedBuiltinSubjects)
          ? parsed.abiturientDeletedBuiltinSubjects
          : [],
        abiturientDeletedQuestionNums:
          parsed.abiturientDeletedQuestionNums && typeof parsed.abiturientDeletedQuestionNums === 'object'
            ? parsed.abiturientDeletedQuestionNums
            : {},
        abiturientSubjectMetaOverrides: parsed.abiturientSubjectMetaOverrides || {},
        abiturientCustomSubjects: parsed.abiturientCustomSubjects || {},
        abiturientCustomQuestions: parsed.abiturientCustomQuestions || {},
        abiturientCustomMaterials: Array.isArray(parsed.abiturientCustomMaterials)
          ? parsed.abiturientCustomMaterials
          : [],
        abiturientExamVariants:
          parsed.abiturientExamVariants && typeof parsed.abiturientExamVariants === 'object'
            ? parsed.abiturientExamVariants
            : {},
        personalSemesters:
          Array.isArray(parsed.personalSemesters) && parsed.personalSemesters.length
            ? parsed.personalSemesters
            : def.personalSemesters,
        personalDeletedBuiltinSubjects: Array.isArray(parsed.personalDeletedBuiltinSubjects)
          ? parsed.personalDeletedBuiltinSubjects
          : [],
        personalDeletedQuestionNums:
          parsed.personalDeletedQuestionNums && typeof parsed.personalDeletedQuestionNums === 'object'
            ? parsed.personalDeletedQuestionNums
            : {},
        personalSubjectMetaOverrides: parsed.personalSubjectMetaOverrides || {},
        personalCustomSubjects: parsed.personalCustomSubjects || {},
        personalCustomQuestions: parsed.personalCustomQuestions || {},
        personalCustomMaterials: Array.isArray(parsed.personalCustomMaterials)
          ? parsed.personalCustomMaterials
          : [],
        universityCatalog:
          parsed.universityCatalog && typeof parsed.universityCatalog === 'object'
            ? parsed.universityCatalog
            : undefined,
        libraryItems: Array.isArray(parsed.libraryItems) ? parsed.libraryItems : [],
        friends: Array.isArray(parsed.friends) ? parsed.friends : [],
        scheduleItems: Array.isArray(parsed.scheduleItems) ? parsed.scheduleItems : def.scheduleItems,
        calendarEvents: Array.isArray(parsed.calendarEvents) ? parsed.calendarEvents : [],
        unlockedAchievements:
          parsed.unlockedAchievements && typeof parsed.unlockedAchievements === 'object'
            ? parsed.unlockedAchievements
            : {},
        examsPassed: Number(parsed.examsPassed) || 0,
        bestExamPct: Number(parsed.bestExamPct) || 0,
        dmSentCount: Number(parsed.dmSentCount) || 0,
        flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : def.flashcards,
        gpaCourses: Array.isArray(parsed.gpaCourses) ? parsed.gpaCourses : def.gpaCourses,
        examScoreScenarios:
          Array.isArray(parsed.examScoreScenarios) && parsed.examScoreScenarios.length
            ? parsed.examScoreScenarios
            : def.examScoreScenarios,
        xpPoints: Number(parsed.xpPoints) || 0,
        streakDays: Number(parsed.streakDays) || 0,
        lastStudyDate: typeof parsed.lastStudyDate === 'string' ? parsed.lastStudyDate : '',
        duelWins: Number(parsed.duelWins) || 0,
        duelPlayed: Number(parsed.duelPlayed) || 0,
        autoThemeConfig:
          parsed.autoThemeConfig && typeof parsed.autoThemeConfig === 'object'
            ? {
                enabled: Boolean(parsed.autoThemeConfig.enabled),
                dayTheme: (parsed.autoThemeConfig.dayTheme as ThemeId) || 'daylight',
                nightTheme: (parsed.autoThemeConfig.nightTheme as ThemeId) || 'midnight',
                dayStartHour:
                  typeof parsed.autoThemeConfig.dayStartHour === 'number'
                    ? Math.max(4, Math.min(12, parsed.autoThemeConfig.dayStartHour))
                    : 7,
                nightStartHour:
                  typeof parsed.autoThemeConfig.nightStartHour === 'number'
                    ? Math.max(16, Math.min(23, parsed.autoThemeConfig.nightStartHour))
                    : 20,
              }
            : {
                enabled: false,
                dayTheme: 'daylight',
                nightTheme: 'midnight',
                dayStartHour: 7,
                nightStartHour: 20,
              },
        strictStaticAccent: Boolean(parsed.strictStaticAccent),
        staticAccentColor:
          typeof parsed.staticAccentColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(parsed.staticAccentColor.trim())
            ? parsed.staticAccentColor.trim()
            : '#1b365d',
        focusMode: Boolean(parsed.focusMode),
        disable3d: Boolean(parsed.disable3d),
        favoriteSubjects: Array.isArray(parsed.favoriteSubjects)
          ? parsed.favoriteSubjects.filter((x: unknown): x is string => typeof x === 'string')
          : [],
        subjectTags:
          parsed.subjectTags && typeof parsed.subjectTags === 'object' ? parsed.subjectTags : {},
        bookmarkedQuestions: Array.isArray(parsed.bookmarkedQuestions)
          ? parsed.bookmarkedQuestions.filter((x: unknown): x is string => typeof x === 'string')
          : [],
        questionNotes:
          parsed.questionNotes && typeof parsed.questionNotes === 'object'
            ? parsed.questionNotes
            : {},
        questionTelemetry:
          parsed.questionTelemetry && typeof parsed.questionTelemetry === 'object'
            ? parsed.questionTelemetry
            : {},
        pomodoroStats:
          parsed.pomodoroStats && typeof parsed.pomodoroStats === 'object'
            ? {
                completedSessions: Number(parsed.pomodoroStats.completedSessions) || 0,
                totalFocusMinutes: Number(parsed.pomodoroStats.totalFocusMinutes) || 0,
                lastSessionAt:
                  typeof parsed.pomodoroStats.lastSessionAt === 'string'
                    ? parsed.pomodoroStats.lastSessionAt
                    : undefined,
              }
            : { completedSessions: 0, totalFocusMinutes: 0 },
        todoItems: Array.isArray(parsed.todoItems) ? parsed.todoItems : [],
        lifestyleLogs:
          parsed.lifestyleLogs && typeof parsed.lifestyleLogs === 'object' ? parsed.lifestyleLogs : {},
        siteVersion:
          typeof parsed.siteVersion === 'string' && parsed.siteVersion.trim()
            ? parsed.siteVersion.trim().slice(0, 32)
            : def.siteVersion,
        siteConfig:
          parsed.siteConfig && typeof parsed.siteConfig === 'object'
            ? {
                ...DEFAULT_SITE_CONFIG,
                ...parsed.siteConfig,
                hiddenViews: Array.isArray(parsed.siteConfig.hiddenViews)
                  ? parsed.siteConfig.hiddenViews
                  : [],
                navLabels:
                  parsed.siteConfig.navLabels && typeof parsed.siteConfig.navLabels === 'object'
                    ? parsed.siteConfig.navLabels
                    : {},
                navOrder:
                  Array.isArray(parsed.siteConfig.navOrder) && parsed.siteConfig.navOrder.length
                    ? parsed.siteConfig.navOrder
                    : DEFAULT_SITE_ORDER,
                customButtons: Array.isArray(parsed.siteConfig.customButtons)
                  ? parsed.siteConfig.customButtons
                  : [],
                dashboardWidgets: Array.isArray(parsed.siteConfig.dashboardWidgets)
                  ? parsed.siteConfig.dashboardWidgets
                  : [],
                customPages: Array.isArray(parsed.siteConfig.customPages)
                  ? parsed.siteConfig.customPages
                  : [],
                announcementBar:
                  parsed.siteConfig.announcementBar &&
                  typeof parsed.siteConfig.announcementBar === 'object'
                    ? parsed.siteConfig.announcementBar
                    : { enabled: false, text: '', tone: 'accent' },
                textOverrides:
                  parsed.siteConfig.textOverrides &&
                  typeof parsed.siteConfig.textOverrides === 'object'
                    ? parsed.siteConfig.textOverrides
                    : {},
                inlineElements:
                  parsed.siteConfig.inlineElements &&
                  typeof parsed.siteConfig.inlineElements === 'object'
                    ? parsed.siteConfig.inlineElements
                    : {},
                footerText:
                  typeof parsed.siteConfig.footerText === 'string'
                    ? parsed.siteConfig.footerText
                    : '',
                customAccentColor:
                  typeof parsed.siteConfig.customAccentColor === 'string'
                    ? parsed.siteConfig.customAccentColor
                    : '',
                cardRadiusPx:
                  typeof parsed.siteConfig.cardRadiusPx === 'number'
                    ? parsed.siteConfig.cardRadiusPx
                    : undefined,
                fontStyle:
                  parsed.siteConfig.fontStyle === 'serif' ||
                  parsed.siteConfig.fontStyle === 'sans' ||
                  parsed.siteConfig.fontStyle === 'institutional'
                    ? parsed.siteConfig.fontStyle
                    : 'institutional',
                govStrictLook: Boolean(parsed.siteConfig.govStrictLook),
              }
            : undefined,
        language: parsed.language === 'en' ? 'en' : 'ka',
        mistakeBank: Array.isArray(parsed.mistakeBank) ? parsed.mistakeBank : [],
        examPlan:
          parsed.examPlan && typeof parsed.examPlan === 'object' ? parsed.examPlan : undefined,
        mindMaps: Array.isArray(parsed.mindMaps) ? parsed.mindMaps : [],
        timerSoundEnabled: parsed.timerSoundEnabled !== false,
        devButtonsVisible: Boolean(parsed.devButtonsVisible),
        abiturientYearStats:
          parsed.abiturientYearStats && typeof parsed.abiturientYearStats === 'object'
            ? parsed.abiturientYearStats
            : {},
        savedTestProgress:
          parsed.savedTestProgress && typeof parsed.savedTestProgress === 'object'
            ? parsed.savedTestProgress
            : {},
        formulaStageProgress:
          parsed.formulaStageProgress && typeof parsed.formulaStageProgress === 'object'
            ? parsed.formulaStageProgress
            : {},
        lastActiveWorkspace:
          parsed.lastActiveWorkspace && typeof parsed.lastActiveWorkspace === 'object'
            ? parsed.lastActiveWorkspace
            : undefined,
      };
    }
  } catch {
    // fallback to defaults
  }
  return def;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#38bdf8').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return { r: 56, g: 189, b: 248 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function isLightTheme(theme: ThemeId): boolean {
  return theme === 'daylight' || theme === 'warm-paper' || theme === 'gov-strict';
}

export function computeSoftAndTextFromColor(
  hex: string,
  theme: ThemeId
): { soft: string; text: string } {
  const { r, g, b } = hexToRgb(hex);
  const light = isLightTheme(theme);
  const soft = light ? `rgba(${r}, ${g}, ${b}, 0.14)` : `rgba(${r}, ${g}, ${b}, 0.20)`;
  if (light) {
    const dr = Math.max(0, Math.round(r * 0.52));
    const dg = Math.max(0, Math.round(g * 0.52));
    const db = Math.max(0, Math.round(b * 0.52));
    return { soft, text: `rgb(${dr}, ${dg}, ${db})` };
  }
  const lr = Math.min(255, Math.round(r * 0.58 + 255 * 0.42));
  const lg = Math.min(255, Math.round(g * 0.58 + 255 * 0.42));
  const lb = Math.min(255, Math.round(b * 0.58 + 255 * 0.42));
  return { soft, text: `rgb(${lr}, ${lg}, ${lb})` };
}

export function shuffleArr<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function formatDuration(sec: number): string {
  const s = Math.round(sec || 0);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins === 0) return `${rem} წმ`;
  const hrs = Math.floor(mins / 60);
  const mRem = mins % 60;
  if (hrs === 0) return `${mins} წთ ${rem} წმ`;
  return `${hrs} სთ ${mRem} წთ`;
}

export function getSemestersForTrack(store: PlatformStore, track: TrackMode): string[] {
  if (track === 'abiturient') {
    return store.abiturientSemesters && store.abiturientSemesters.length
      ? store.abiturientSemesters
      : ['ძირითადი საგნები', 'არჩევითი საგნები'];
  }
  if (track === 'personal') {
    return store.personalSemesters && store.personalSemesters.length
      ? store.personalSemesters
      : ['ჩემი საგნები', 'პირადი ბილეთები'];
  }
  return store.semesters.length ? store.semesters : ['I სემესტრი', 'II სემესტრი'];
}

export function getAllSubjectsMeta(store: PlatformStore, track: TrackMode): SubjectMeta[] {
  const semesters = getSemestersForTrack(store, track);
  const fallbackSem =
    semesters[0] ||
    (track === 'abiturient'
      ? 'ძირითადი საგნები'
      : track === 'personal'
      ? 'ჩემი საგნები'
      : 'I სემესტრი');

  if (track === 'personal') {
    const customSubs = store.personalCustomSubjects || {};
    return Object.keys(customSubs).map((k) => {
      const cs = customSubs[k];
      const sem = cs.semester && semesters.includes(cs.semester) ? cs.semester : fallbackSem;
      return {
        key: k,
        name: cs.name,
        icon: cs.icon || '📁',
        type: cs.type || 'mc',
        builtin: false,
        semester: sem,
        tag: cs.tag || '',
        color: cs.color || '#10b981',
        track: 'personal',
      };
    });
  }

  if (track === 'abiturient') {
    const deleted = store.abiturientDeletedBuiltinSubjects || [];
    const overrides = store.abiturientSubjectMetaOverrides || {};
    const customSubs = store.abiturientCustomSubjects || {};

    const baseKeys = Object.keys(ABITURIENT_SUBJ_STYLES);
    const activeBase: SubjectMeta[] = baseKeys
      .filter((k) => !deleted.includes(k))
      .map((k) => {
        const defStyle = ABITURIENT_SUBJ_STYLES[k];
        const ov = overrides[k] || {};
        const sem =
          ov.semester && semesters.includes(ov.semester)
            ? ov.semester
            : semesters.includes(defStyle.semester)
            ? defStyle.semester
            : fallbackSem;
        return {
          key: k,
          name: ov.name || defStyle.name,
          icon: defStyle.icon,
          type: defStyle.type,
          builtin: true,
          semester: sem,
          tag: ov.tag !== undefined ? ov.tag : defStyle.tag,
          color: ov.color || defStyle.color,
          track: 'abiturient',
        };
      });

    const extra: SubjectMeta[] = Object.keys(customSubs).map((k) => {
      const cs = customSubs[k];
      const sem = cs.semester && semesters.includes(cs.semester) ? cs.semester : fallbackSem;
      return {
        key: k,
        name: cs.name,
        icon: cs.icon || '📘',
        type: cs.type || 'mc',
        builtin: false,
        semester: sem,
        tag: cs.tag || '',
        color: cs.color || '#a855f7',
        track: 'abiturient',
      };
    });

    return [...activeBase, ...extra];
  }

  const deleted = store.deletedBuiltinSubjects || [];
  const overrides = store.subjectMetaOverrides || {};
  const customSubs = store.customSubjects || {};

  const baseKeys = ['physics', 'sea', 'it'];
  const activeBase: SubjectMeta[] = baseKeys
    .filter((k) => !deleted.includes(k))
    .map((k) => {
      const defStyle = DEFAULT_SUBJ_STYLES[k];
      const ov = overrides[k] || {};
      const sem =
        ov.semester && semesters.includes(ov.semester)
          ? ov.semester
          : semesters.includes(defStyle.semester)
          ? defStyle.semester
          : fallbackSem;
      return {
        key: k,
        name: ov.name || defStyle.name,
        icon: defStyle.icon,
        type: defStyle.type,
        builtin: true,
        semester: sem,
        tag: ov.tag !== undefined ? ov.tag : defStyle.tag,
        color: ov.color || defStyle.color,
        track: 'bssa',
      };
    });

  const extra: SubjectMeta[] = Object.keys(customSubs).map((k) => {
    const cs = customSubs[k];
    const sem = cs.semester && semesters.includes(cs.semester) ? cs.semester : fallbackSem;
    return {
      key: k,
      name: cs.name,
      icon: cs.icon || '📘',
      type: cs.type || 'mc',
      builtin: false,
      semester: sem,
      tag: cs.tag || '',
      color: cs.color || '#a855f7',
      track: 'bssa',
    };
  });

  return [...activeBase, ...extra];
}

export function getQuestionsForSubject(
  store: PlatformStore,
  subj: string,
  track: TrackMode
): QuestionItem[] {
  const allMeta = getAllSubjectsMeta(store, track);
  const meta = allMeta.find((m) => m.key === subj);
  const semesters = getSemestersForTrack(store, track);
  const fallbackSem = meta?.semester || semesters[0] || 'I სემესტრი';

  if (track === 'personal') {
    const delNums = new Set((store.personalDeletedQuestionNums || {})[subj] || []);
    return ((store.personalCustomQuestions || {})[subj] || [])
      .filter((q) => !delNums.has(q.num))
      .map((q) => ({
        ...q,
        semester: q.semester && semesters.includes(q.semester) ? q.semester : fallbackSem,
      }));
  }

  if (track === 'abiturient') {
    const deleted = store.abiturientDeletedBuiltinSubjects || [];
    const delNums = new Set((store.abiturientDeletedQuestionNums || {})[subj] || []);
    const builtIn = deleted.includes(subj)
      ? []
      : (ABITURIENT_BUILTIN_DATA[subj] || [])
          .filter((q) => !delNums.has(q.num))
          .map((q) => ({
            ...q,
            semester: q.semester && semesters.includes(q.semester) ? q.semester : fallbackSem,
          }));
    const added = ((store.abiturientCustomQuestions || {})[subj] || [])
      .filter((q) => !delNums.has(q.num))
      .map((q) => ({
        ...q,
        semester: q.semester && semesters.includes(q.semester) ? q.semester : fallbackSem,
      }));
    return [...builtIn, ...added];
  }

  const deleted = store.deletedBuiltinSubjects || [];
  const delNums = new Set((store.deletedQuestionNums || {})[subj] || []);
  const builtIn = deleted.includes(subj)
    ? []
    : (BUILTIN_DATA[subj] || [])
        .filter((q) => !delNums.has(q.num))
        .map((q) => ({
          ...q,
          semester: q.semester && semesters.includes(q.semester) ? q.semester : fallbackSem,
        }));
  const added = (store.customQuestions[subj] || [])
    .filter((q) => !delNums.has(q.num))
    .map((q) => ({
      ...q,
      semester: q.semester && semesters.includes(q.semester) ? q.semester : fallbackSem,
    }));
  return [...builtIn, ...added];
}

export function getSubjectExamVariants(
  store: PlatformStore,
  subjKey: string
): SubjectExamVariantGroup[] {
  const configured = store.abiturientExamVariants?.[subjKey];
  const baseGroups: SubjectExamVariantGroup[] =
    Array.isArray(configured) && configured.length > 0
      ? configured.map((g) => ({
          year: Number(g.year),
          variants: Array.isArray(g.variants) ? [...g.variants] : [],
        }))
      : [
          { year: 2026, variants: ['I ვარიანტი', 'II ვარიანტი'] },
          { year: 2025, variants: ['I ვარიანტი', 'II ვარიანტი'] },
          { year: 2024, variants: ['I ვარიანტი'] },
        ];

  const byYear = new Map<number, Set<string>>();
  baseGroups.forEach((g) => {
    if (!Number.isFinite(g.year)) return;
    const set = byYear.get(g.year) || new Set<string>();
    g.variants.forEach((v) => {
      if (v && v.trim()) set.add(v.trim());
    });
    byYear.set(g.year, set);
  });

  // Also include any year/variant explicitly tagged on questions of this subject
  const qs = getQuestionsForSubject(store, subjKey, 'abiturient');
  qs.forEach((q) => {
    if (typeof q.year === 'number' && Number.isFinite(q.year)) {
      const set = byYear.get(q.year) || new Set<string>();
      if (q.variant && q.variant.trim()) {
        set.add(q.variant.trim());
      } else if (set.size === 0) {
        set.add('I ვარიანტი');
      }
      byYear.set(q.year, set);
    }
  });

  return Array.from(byYear.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([year, set]) => ({
      year,
      variants: Array.from(set),
    }));
}

export function buildDeckFromQuestions(rawList: QuestionItem[]): DeckQuestion[] {
  return rawList.map((q) => ({
    ...q,
    options: q.options ? shuffleArr(q.options) : undefined,
    selected: null,
    revealed: false,
    rating: null,
    timeSec: null,
  }));
}

export function filterDeck(
  state: SubjectDeckState,
  subj: string,
  subjMeta: SubjectMeta | undefined,
  currentSemester: string,
  options?: {
    bookmarkedNums?: Set<number>;
    smartTargetNums?: Set<number>;
    smartOrderedNums?: number[];
  }
): DeckQuestion[] {
  let pool = state.allDeck;
  if (currentSemester !== '__ALL__') {
    pool = pool.filter((q) => (q.semester || subjMeta?.semester) === currentSemester);
  }
  if (subj === 'physics' && state.topic !== '__ALL__') {
    pool = pool.filter((q) => q.topic === state.topic);
  }
  if (state.examYear) {
    pool = pool.filter((q) => q.year === state.examYear);
  }
  if (state.examVariant) {
    pool = pool.filter((q) => (q.variant || '').trim() === state.examVariant!.trim());
  }
  if (state.taskKind === 'listening') {
    pool = pool.filter((q) => q.questionKind === 'listening' || Boolean(q.audioUrl));
  } else if (state.taskKind === 'text_edit') {
    pool = pool.filter(
      (q) => q.questionKind === 'text_edit' || Boolean(q.incorrectText && q.correctText)
    );
  } else if (state.taskKind === 'standard') {
    pool = pool.filter(
      (q) =>
        q.questionKind !== 'listening' &&
        !q.audioUrl &&
        q.questionKind !== 'text_edit' &&
        !(q.incorrectText && q.correctText)
    );
  }
  if (state.mode === 'wrong') {
    return pool.filter((q) => state.weakNums.has(q.num));
  }
  if (state.mode === 'bookmarked') {
    const bm = options?.bookmarkedNums;
    return bm ? pool.filter((q) => bm.has(q.num)) : [];
  }
  if (state.mode === 'smart') {
    const smart = options?.smartTargetNums;
    const filtered = smart && smart.size > 0
      ? pool.filter((q) => smart.has(q.num) || state.weakNums.has(q.num))
      : pool.filter((q) => state.weakNums.has(q.num));
    const orderedNums = options?.smartOrderedNums;
    const ordered =
      orderedNums && orderedNums.length > 0
        ? (() => {
            const rank = new Map<number, number>();
            orderedNums.forEach((n, idx) => {
              if (!rank.has(n)) rank.set(n, idx);
            });
            return [...filtered].sort((a, b) => {
              const ra = rank.has(a.num) ? (rank.get(a.num) as number) : Number.MAX_SAFE_INTEGER;
              const rb = rank.has(b.num) ? (rank.get(b.num) as number) : Number.MAX_SAFE_INTEGER;
              return ra - rb;
            });
          })()
        : filtered;
    return ordered.map((q) => ({
      ...q,
      options: q.options ? shuffleArr(q.options) : undefined,
      selected: null,
      revealed: false,
      rating: null,
      timeSec: null,
    }));
  }
  if (state.mode === 'exam') {
    const count = subj === 'it' ? 30 : 20;
    return shuffleArr(pool)
      .slice(0, count)
      .map((q) => ({
        ...q,
        options: q.options ? shuffleArr(q.options) : undefined,
        selected: null,
        revealed: false,
        rating: null,
        timeSec: null,
      }));
  }
  return pool;
}

export function getInitials(name: string): string {
  const clean = (name || 'სტუდენტი').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function getOrCreateClientUid(authUserId?: string | null): string {
  if (authUserId) return authUserId;
  const KEY = 'unified_client_uid_v1';
  try {
    const existing = localStorage.getItem(KEY);
    if (existing) return existing;
    const created = 'local_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    localStorage.setItem(KEY, created);
    return created;
  } catch {
    return 'local_student';
  }
}

export function makeStudentCode(seedStr: string): string {
  const seed = seedStr || 'student';
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return 'ST-' + hash.toString(36).toUpperCase().slice(0, 6).padEnd(4, '7');
}

const WEEKDAY_LABELS_KA = ['ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ', 'კვი'];

export function getGoalConfig(store: PlatformStore): StudyGoalConfig {
  return {
    period: store.goal?.period === 'weekly' ? 'weekly' : 'daily',
    dailyTarget: Math.max(1, Number(store.goal?.dailyTarget) || 20),
    weeklyTarget: Math.max(5, Number(store.goal?.weeklyTarget) || 100),
  };
}

export function getCurrentWeekDays(): { key: string; label: string; isToday: boolean }[] {
  const today = todayKey();
  const now = new Date(`${today}T00:00:00Z`);
  const utcDay = now.getUTCDay(); // 0=Sun..6=Sat
  const offsetFromMonday = (utcDay + 6) % 7;
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() - offsetFromMonday);

  return WEEKDAY_LABELS_KA.map((label, idx) => {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + idx);
    const key = d.toISOString().slice(0, 10);
    return { key, label, isToday: key === today };
  });
}

export function getGoalProgress(store: PlatformStore) {
  const config = getGoalConfig(store);
  const today = todayKey();
  const todayAnswered = store.daily[today]?.answered || 0;
  const weekDays = getCurrentWeekDays().map((d) => ({
    ...d,
    answered: store.daily[d.key]?.answered || 0,
    correct: store.daily[d.key]?.correct || 0,
  }));
  const weekAnswered = weekDays.reduce((sum, d) => sum + d.answered, 0);
  const target = config.period === 'weekly' ? config.weeklyTarget : config.dailyTarget;
  const current = config.period === 'weekly' ? weekAnswered : todayAnswered;
  const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const remaining = Math.max(0, target - current);

  return {
    config,
    period: config.period,
    target,
    current,
    todayAnswered,
    weekAnswered,
    pct,
    remaining,
    completed: current >= target,
    weekDays,
  };
}

// ---------------------------------------------------------------------------
// SM-2 Spaced Repetition Flashcard Engine
// Rating: 1 = თავიდან (Again), 2 = რთული (Hard), 3 = კარგი (Good), 4 = ადვილი (Easy)
// ---------------------------------------------------------------------------
export function computeSm2Outcome(
  card: Pick<FlashcardItem, 'easeFactor' | 'intervalDays' | 'repetitions'>,
  rating: 1 | 2 | 3 | 4
): { easeFactor: number; intervalDays: number; repetitions: number; dueAt: string } {
  const qualityMap: Record<1 | 2 | 3 | 4, number> = { 1: 1, 2: 3, 3: 4, 4: 5 };
  const q = qualityMap[rating];

  let ef = card.easeFactor || 2.5;
  let reps = card.repetitions || 0;
  let interval = card.intervalDays || 0;

  if (rating === 1) {
    reps = 0;
    interval = 0;
  } else {
    if (reps === 0) {
      interval = rating === 2 ? 1 : rating === 3 ? 2 : 4;
    } else if (reps === 1) {
      interval = rating === 2 ? 2 : rating === 3 ? 4 : 7;
    } else {
      const mult = rating === 2 ? 0.8 : rating === 4 ? 1.3 : 1;
      interval = Math.max(1, Math.round(interval * ef * mult));
    }
    reps += 1;
  }

  ef = Math.max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));

  const dueDate = new Date();
  if (interval === 0) {
    dueDate.setMinutes(dueDate.getMinutes() + 10);
  } else {
    dueDate.setDate(dueDate.getDate() + interval);
  }

  return {
    easeFactor: Number(ef.toFixed(2)),
    intervalDays: interval,
    repetitions: reps,
    dueAt: dueDate.toISOString(),
  };
}

export function reviewFlashcardSM2(card: FlashcardItem, rating: 1 | 2 | 3 | 4): FlashcardItem {
  const next = computeSm2Outcome(card, rating);
  return {
    ...card,
    ...next,
    lastReviewedAt: new Date().toISOString(),
  };
}

export function formatIntervalLabel(days: number): string {
  if (days <= 0) return '< 10 წთ';
  if (days === 1) return '1 დღე';
  if (days < 30) return `${days} დღე`;
  const months = Math.round(days / 30);
  return `${months} თვე`;
}

export function isFlashcardDue(card: FlashcardItem, nowMs = Date.now()): boolean {
  const dueMs = new Date(card.dueAt).getTime();
  return !Number.isFinite(dueMs) || dueMs <= nowMs;
}

// ---------------------------------------------------------------------------
// Georgian University GPA Calculator (A–F / 4.0 Scale)
// ---------------------------------------------------------------------------
export interface GeorgianGradeInfo {
  letter: 'A' | 'B' | 'C' | 'D' | 'E' | 'FX' | 'F';
  points: number;
  passed: boolean;
  label: string;
}

export function scoreToGeorgianGrade(rawScore: number): GeorgianGradeInfo {
  const s = Math.max(0, Math.min(100, Number(rawScore) || 0));
  if (s >= 91) return { letter: 'A', points: 4.0, passed: true, label: 'ფრიადი' };
  if (s >= 81) return { letter: 'B', points: 3.0, passed: true, label: 'ძალიან კარგი' };
  if (s >= 71) return { letter: 'C', points: 2.0, passed: true, label: 'კარგი' };
  if (s >= 61) return { letter: 'D', points: 1.0, passed: true, label: 'დამაკმაყოფილებელი' };
  if (s >= 51) return { letter: 'E', points: 0.5, passed: true, label: 'საკმარისი' };
  if (s >= 41) return { letter: 'FX', points: 0.0, passed: false, label: 'ვერ ჩააბარა (გადაბარება)' };
  return { letter: 'F', points: 0.0, passed: false, label: 'ჩაჭრილი' };
}

export function computeGpaSummary(courses: GpaCourseEntry[]) {
  let totalCredits = 0;
  let earnedCredits = 0;
  let weightedPoints = 0;
  let weightedScore = 0;

  courses.forEach((c) => {
    const cr = Math.max(0, Number(c.credits) || 0);
    const sc = Math.max(0, Math.min(100, Number(c.score) || 0));
    const g = scoreToGeorgianGrade(sc);
    totalCredits += cr;
    if (g.passed) earnedCredits += cr;
    weightedPoints += cr * g.points;
    weightedScore += cr * sc;
  });

  const gpa = totalCredits > 0 ? weightedPoints / totalCredits : 0;
  const avgScore = totalCredits > 0 ? weightedScore / totalCredits : 0;

  return {
    gpa: Number(gpa.toFixed(2)),
    avgScore: Number(avgScore.toFixed(1)),
    totalCredits,
    earnedCredits,
  };
}

// ---------------------------------------------------------------------------
// Seeded Deterministic Shuffle (for synced 1v1 Quiz Duels)
// ---------------------------------------------------------------------------
export function seededShuffle<T>(arr: T[], seedInput: number): T[] {
  const a = arr.slice();
  let s = Math.abs(Math.floor(seedInput)) || 123456;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------------------------------------------------------------------
// Auto Day / Night Theme Resolver
// ---------------------------------------------------------------------------
export const DEFAULT_AUTO_THEME_CONFIG: AutoThemeConfig = {
  enabled: false,
  dayTheme: 'daylight',
  nightTheme: 'midnight',
  dayStartHour: 7,
  nightStartHour: 20,
};

export function resolveAutoTheme(config?: AutoThemeConfig, now = new Date()): ThemeId {
  const cfg = config || DEFAULT_AUTO_THEME_CONFIG;
  const hour = now.getHours();
  const isDay = hour >= cfg.dayStartHour && hour < cfg.nightStartHour;
  return isDay ? cfg.dayTheme : cfg.nightTheme;
}

export function isDaytimeNow(config?: AutoThemeConfig, now = new Date()): boolean {
  const cfg = config || DEFAULT_AUTO_THEME_CONFIG;
  const hour = now.getHours();
  return hour >= cfg.dayStartHour && hour < cfg.nightStartHour;
}

// ---------------------------------------------------------------------------
// Question Bookmarks & Weak-Topic Smart Review Analytics
// ---------------------------------------------------------------------------
export function questionCompositeKey(track: TrackMode, subjKey: string, num: number): string {
  return `${track}:${subjKey}:${num}`;
}

export interface WeakTopicCluster {
  subjKey: string;
  subjName: string;
  color: string;
  topic: string;
  attempts: number;
  wrongCount: number;
  accuracyPct: number;
  avgTimeSec: number;
  weakQuestionNums: number[];
}

export interface WeakTopicInsightsSummary {
  clusters: WeakTopicCluster[];
  totalWeakQuestions: number;
  nearestExam: { title: string; date: string; daysLeft: number } | null;
  recommendedDailyQuestions: number;
  recommendedDailyLabel: string;
}

export function computeWeakTopicInsights(
  store: PlatformStore,
  track: TrackMode,
  allSubjects: SubjectMeta[],
  now = new Date()
): WeakTopicInsightsSummary {
  const subjMap = new Map(allSubjects.map((s) => [s.key, s]));
  const telemetry = store.questionTelemetry || {};
  const clusterMap = new Map<
    string,
    {
      subjKey: string;
      topic: string;
      attempts: number;
      wrongCount: number;
      totalTimeSec: number;
      weakNums: Set<number>;
    }
  >();

  Object.values(telemetry).forEach((entry: QuestionTelemetryEntry) => {
    if (!entry || entry.track !== track) return;
    if (!subjMap.has(entry.subjKey)) return;
    const topicLabel = (entry.topic || '').trim() || 'ზოგადი თემა';
    const mapKey = `${entry.subjKey}::${topicLabel}`;
    const existing = clusterMap.get(mapKey) || {
      subjKey: entry.subjKey,
      topic: topicLabel,
      attempts: 0,
      wrongCount: 0,
      totalTimeSec: 0,
      weakNums: new Set<number>(),
    };
    existing.attempts += entry.attempts || 0;
    existing.wrongCount += entry.wrongCount || 0;
    existing.totalTimeSec += entry.totalTimeSec || 0;
    if ((entry.wrongCount || 0) > 0) {
      existing.weakNums.add(entry.num);
    }
    clusterMap.set(mapKey, existing);
  });

  // Also fall back to bySubject aggregate if user has history before per-question telemetry
  allSubjects.forEach((s) => {
    const stat = store.bySubject[s.key];
    if (!stat || stat.answered <= 0 || stat.wrongOrHard <= 0) return;
    const hasTopicEntries = Array.from(clusterMap.values()).some((c) => c.subjKey === s.key);
    if (!hasTopicEntries) {
      clusterMap.set(`${s.key}::__AGG__`, {
        subjKey: s.key,
        topic: 'საერთო შეცდომები',
        attempts: stat.answered,
        wrongCount: stat.wrongOrHard,
        totalTimeSec: stat.totalTimeSec,
        weakNums: new Set<number>(),
      });
    }
  });

  const clusters: WeakTopicCluster[] = Array.from(clusterMap.values())
    .filter((c) => c.wrongCount > 0)
    .map((c) => {
      const meta = subjMap.get(c.subjKey);
      const acc =
        c.attempts > 0
          ? Math.max(0, Math.round(((c.attempts - c.wrongCount) / c.attempts) * 100))
          : 0;
      const avgSec = c.attempts > 0 ? Number((c.totalTimeSec / c.attempts).toFixed(1)) : 0;
      return {
        subjKey: c.subjKey,
        subjName: meta?.name || c.subjKey,
        color: meta?.color || '#38bdf8',
        topic: c.topic,
        attempts: c.attempts,
        wrongCount: c.wrongCount,
        accuracyPct: acc,
        avgTimeSec: avgSec,
        weakQuestionNums: Array.from(c.weakNums),
      };
    })
    .sort((a, b) => {
      if (a.accuracyPct !== b.accuracyPct) return a.accuracyPct - b.accuracyPct;
      return b.wrongCount - a.wrongCount;
    });

  const uniqueWeakNums = new Set<string>();
  Object.values(telemetry).forEach((entry) => {
    if (entry && entry.track === track && (entry.wrongCount || 0) > 0) {
      uniqueWeakNums.add(`${entry.subjKey}:${entry.num}`);
    }
  });
  const totalWeakQuestions =
    uniqueWeakNums.size ||
    clusters.reduce((sum, c) => sum + (c.weakQuestionNums.length || c.wrongCount), 0);

  // Find nearest upcoming exam from calendarEvents
  const todayIso = now.toISOString().slice(0, 10);
  const upcomingExams = (store.calendarEvents || [])
    .filter((ev) => ev.kind === 'exam' && ev.date >= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date));

  let nearestExam: { title: string; date: string; daysLeft: number } | null = null;
  if (upcomingExams.length > 0) {
    const ex = upcomingExams[0];
    const d1 = new Date(`${todayIso}T00:00:00Z`).getTime();
    const d2 = new Date(`${ex.date}T00:00:00Z`).getTime();
    const daysLeft = Math.max(1, Math.round((d2 - d1) / 86400000));
    nearestExam = { title: ex.title, date: ex.date, daysLeft };
  }

  const baseToReview = Math.max(totalWeakQuestions, 10);
  const recommendedDailyQuestions = nearestExam
    ? Math.max(8, Math.min(45, Math.ceil((baseToReview * 2) / nearestExam.daysLeft)))
    : Math.max(10, Math.min(30, totalWeakQuestions || 15));

  const recommendedDailyLabel = nearestExam
    ? `გამოცდამდე („${nearestExam.title}“) დარჩა ${nearestExam.daysLeft} დღე — გირჩევთ დღეში მინიმუმ ${recommendedDailyQuestions} სუსტი კითხვის გამეორებას.`
    : totalWeakQuestions > 0
    ? `აღმოჩენილია ${totalWeakQuestions} პრობლემური კითხვა — ოპტიმალური სესია: ${recommendedDailyQuestions} კითხვა დღეში.`
    : 'ჯერ საკმარისი შეცდომები არ დაფიქსირებულა — ამოხსენი ტესტები ან დაამატე გამოცდის თარიღი კალენდარში.';

  return {
    clusters,
    totalWeakQuestions,
    nearestExam,
    recommendedDailyQuestions,
    recommendedDailyLabel,
  };
}

// ---------------------------------------------------------------------------
// Persistent "Continue Where You Left Off" Quiz Deck Storage
// ---------------------------------------------------------------------------
export const SAVED_DECKS_STORAGE_KEY = 'ep_saved_decks_v1';
export const WORKSPACE_SESSION_STORAGE_KEY = 'ep_last_workspace_v2';

export function loadSavedDecksMap(): Record<string, SavedDeckProgress> {
  try {
    const raw = localStorage.getItem(SAVED_DECKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveSavedDecksMap(map: Record<string, SavedDeckProgress>): void {
  try {
    localStorage.setItem(SAVED_DECKS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLastWorkspaceSession(): {
  track: TrackMode;
  subjKey: string;
  semester: string;
} | null {
  try {
    const raw = localStorage.getItem(WORKSPACE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (
      p &&
      (p.track === 'bssa' || p.track === 'abiturient' || p.track === 'personal') &&
      typeof p.subjKey === 'string'
    ) {
      return {
        track: p.track,
        subjKey: p.subjKey,
        semester: typeof p.semester === 'string' ? p.semester : '__ALL__',
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveLastWorkspaceSession(session: {
  track: TrackMode;
  subjKey: string;
  semester: string;
}): void {
  try {
    localStorage.setItem(WORKSPACE_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export function serializeDeckProgress(
  track: TrackMode,
  subjKey: string,
  state: SubjectDeckState
): SavedDeckProgress {
  const answersByNum: Record<number, SavedQuestionAnswerState> = {};
  const recordQ = (q: DeckQuestion) => {
    if (
      q.selected !== null ||
      q.revealed ||
      q.rating !== null ||
      q.timeSec !== null ||
      q.textEditSubmitted ||
      q.editedTextDraft
    ) {
      answersByNum[q.num] = {
        selected: q.selected,
        revealed: q.revealed,
        rating: q.rating,
        timeSec: q.timeSec,
        editedTextDraft: q.editedTextDraft,
        textEditSubmitted: q.textEditSubmitted,
        textEditScorePct: q.textEditScorePct,
      };
    }
  };
  state.allDeck.forEach(recordQ);
  state.activeDeck.forEach(recordQ);

  return {
    deckKey: `${track}:${subjKey}`,
    track,
    subjKey,
    mode: state.mode,
    topic: state.topic || '__ALL__',
    examYear: state.examYear ?? null,
    examVariant: state.examVariant ?? null,
    taskKind: state.taskKind || 'all',
    currentIdx: state.currentIdx || 0,
    activeNums: state.activeDeck.map((q) => q.num),
    weakNums: Array.from(state.weakNums || []),
    answersByNum,
    updatedAt: new Date().toISOString(),
  };
}

export function hydrateDeckFromSaved(
  rawList: QuestionItem[],
  saved: SavedDeckProgress | undefined,
  subj: string,
  subjMeta: SubjectMeta | undefined,
  currentSemester: string,
  options?: {
    bookmarkedNums?: Set<number>;
    smartTargetNums?: Set<number>;
    smartOrderedNums?: number[];
  }
): SubjectDeckState {
  const baseAll = buildDeckFromQuestions(rawList);
  if (!saved) {
    const initial: SubjectDeckState = {
      mode: 'all',
      topic: '__ALL__',
      allDeck: baseAll,
      activeDeck: baseAll,
      currentIdx: 0,
      weakNums: new Set(),
    };
    initial.activeDeck = filterDeck(initial, subj, subjMeta, currentSemester, options);
    return initial;
  }

  const answersMap = saved.answersByNum || {};
  const hydratedAll: DeckQuestion[] = baseAll.map((q) => {
    const st = answersMap[q.num];
    if (!st) return q;
    return {
      ...q,
      selected: st.selected ?? null,
      revealed: Boolean(st.revealed),
      rating: st.rating ?? null,
      timeSec: typeof st.timeSec === 'number' ? st.timeSec : null,
      editedTextDraft: st.editedTextDraft,
      textEditSubmitted: Boolean(st.textEditSubmitted),
      textEditScorePct: st.textEditScorePct,
    };
  });

  const byNum = new Map(hydratedAll.map((q) => [q.num, q]));
  const weakSet = new Set<number>(Array.isArray(saved.weakNums) ? saved.weakNums : []);

  const restoredState: SubjectDeckState = {
    mode: saved.mode || 'all',
    topic: saved.topic || '__ALL__',
    examYear: saved.examYear ?? null,
    examVariant: saved.examVariant ?? null,
    taskKind: saved.taskKind || 'all',
    allDeck: hydratedAll,
    activeDeck: [],
    currentIdx: 0,
    weakNums: weakSet,
  };

  let activeDeck: DeckQuestion[] = [];
  if (Array.isArray(saved.activeNums) && saved.activeNums.length > 0) {
    activeDeck = saved.activeNums
      .map((n) => byNum.get(n))
      .filter((q): q is DeckQuestion => Boolean(q));
  }

  if (activeDeck.length === 0) {
    activeDeck = filterDeck(restoredState, subj, subjMeta, currentSemester, options);
  }

  const safeIdx =
    activeDeck.length > 0
      ? Math.max(0, Math.min(Number(saved.currentIdx) || 0, activeDeck.length - 1))
      : 0;

  return {
    ...restoredState,
    activeDeck,
    currentIdx: safeIdx,
  };
}





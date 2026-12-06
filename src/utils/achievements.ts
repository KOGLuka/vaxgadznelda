import type { PlatformStore } from '../types';
import { getGoalProgress, todayKey } from './platform';

export type AchievementCategory = 'study' | 'exam' | 'social' | 'schedule';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  icon: string;
  xp: number;
  target: number;
  getCurrent: (ctx: AchievementContext) => number;
}

export interface AchievementContext {
  store: PlatformStore;
  friendsCount: number;
  libraryCount: number;
}

export interface EvaluatedAchievement extends AchievementDefinition {
  current: number;
  pct: number;
  unlocked: boolean;
  unlockedAt?: string;
}

export const ACHIEVEMENT_CATEGORIES: { id: 'all' | AchievementCategory; label: string }[] = [
  { id: 'all', label: 'ყველა' },
  { id: 'study', label: 'სწავლა და სიზუსტე' },
  { id: 'exam', label: 'გამოცდები' },
  { id: 'social', label: 'მეგობრები და ჩატი' },
  { id: 'schedule', label: 'განრიგი და მასალა' },
];

function computeStreakDays(store: PlatformStore): number {
  const days = new Set(
    Object.entries(store.daily || {})
      .filter(([, d]) => (d?.answered || 0) > 0)
      .map(([k]) => k)
  );
  if (days.size === 0) return 0;

  let streak = 0;
  const cursor = new Date();
  // Allow streak starting today or yesterday if today isn't logged yet
  const tKey = todayKey();
  if (!days.has(tKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = cursor.toISOString().slice(0, 10);
    if (!days.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
    if (streak > 365) break;
  }
  return streak;
}

function getGoalHit(store: PlatformStore): number {
  const gp = getGoalProgress(store);
  return gp.pct >= 100 ? 1 : 0;
}

function getMaxSubjectAnswered(store: PlatformStore): number {
  const vals = Object.values(store.bySubject || {}).map((s) => s?.answered || 0);
  return vals.length ? Math.max(...vals) : 0;
}

function getStudiedSubjectCount(store: PlatformStore): number {
  return Object.values(store.bySubject || {}).filter((s) => (s?.answered || 0) >= 5).length;
}

function getActiveDaysCount(store: PlatformStore): number {
  return Object.values(store.daily || {}).filter((d) => (d?.answered || 0) > 0).length;
}

function getMaxDailyAnswered(store: PlatformStore): number {
  const vals = Object.values(store.daily || {}).map((d) => d?.answered || 0);
  return vals.length ? Math.max(...vals) : 0;
}

function getCustomQuestionsTotal(store: PlatformStore): number {
  const countMap = (m?: Record<string, unknown[]>) =>
    Object.values(m || {}).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
  return (
    countMap(store.customQuestions) +
    countMap(store.abiturientCustomQuestions) +
    countMap(store.personalCustomQuestions)
  );
}

function getCustomMaterialsTotal(store: PlatformStore): number {
  return (
    (store.customMaterials?.length || 0) +
    (store.abiturientCustomMaterials?.length || 0) +
    (store.personalCustomMaterials?.length || 0) +
    (store.personalDrivePdfs?.length || 0)
  );
}

function getMasteredTopicsCount(store: PlatformStore): number {
  const byTopic: Record<string, { attempts: number; wrong: number }> = {};
  Object.values(store.questionTelemetry || {}).forEach((entry) => {
    const t = (entry.topic || '').trim();
    if (!t) return;
    if (!byTopic[t]) byTopic[t] = { attempts: 0, wrong: 0 };
    byTopic[t].attempts += entry.attempts || 0;
    byTopic[t].wrong += entry.wrongCount || 0;
  });
  return Object.values(byTopic).filter(
    (x) => x.attempts >= 3 && (x.attempts - x.wrong) / x.attempts >= 0.8
  ).length;
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  // ==================== STUDY & ACCURACY (1–20) ====================
  {
    id: 'first_step',
    title: 'პირველი ნაბიჯი',
    description: 'უპასუხე პირველ 10 საგამოცდო კითხვას პლატფორმაზე.',
    category: 'study',
    icon: '🧭',
    xp: 50,
    target: 10,
    getCurrent: ({ store }) => store.allTime.answered || 0,
  },
  {
    id: 'quarter_century',
    title: 'მეოთხედი ასეული',
    description: 'გაეცი პასუხი 25 კითხვას ნებისმიერ საგანში.',
    category: 'study',
    icon: '📖',
    xp: 75,
    target: 25,
    getCurrent: ({ store }) => store.allTime.answered || 0,
  },
  {
    id: 'half_century',
    title: 'სწავლის რიტმი',
    description: 'უპასუხე 50 საგამოცდო კითხვას.',
    category: 'study',
    icon: '📘',
    xp: 100,
    target: 50,
    getCurrent: ({ store }) => store.allTime.answered || 0,
  },
  {
    id: 'century_scholar',
    title: 'ასეულის მკვლევარი',
    description: 'დააგროვე 100 გაცემული პასუხი ყველა საგანში ერთად.',
    category: 'study',
    icon: '📚',
    xp: 150,
    target: 100,
    getCurrent: ({ store }) => store.allTime.answered || 0,
  },
  {
    id: 'marathon_250',
    title: 'აკადემიური მარათონი',
    description: 'უპასუხე 250 საგამოცდო კითხვას.',
    category: 'study',
    icon: '🏃',
    xp: 220,
    target: 250,
    getCurrent: ({ store }) => store.allTime.answered || 0,
  },
  {
    id: 'scholar_500',
    title: 'ცოდნის ენციკლოპედისტი',
    description: 'გადალახე 500 გაცემული პასუხის ზღვარი.',
    category: 'study',
    icon: '🏛️',
    xp: 350,
    target: 500,
    getCurrent: ({ store }) => store.allTime.answered || 0,
  },
  {
    id: 'grandmaster_1000',
    title: 'ათასეულის გრანდმასტერი',
    description: 'დააგროვე 1000 საგამოცდო პასუხი პლატფორმაზე.',
    category: 'study',
    icon: '👑',
    xp: 600,
    target: 1000,
    getCurrent: ({ store }) => store.allTime.answered || 0,
  },
  {
    id: 'sharp_shooter',
    title: 'ზუსტი ნავიგატორი',
    description: 'გაეცი მინიმუმ 25 სწორი პასუხი.',
    category: 'study',
    icon: '🎯',
    xp: 120,
    target: 25,
    getCurrent: ({ store }) => store.allTime.correct || 0,
  },
  {
    id: 'precision_100',
    title: 'ასი ზუსტი დარტყმა',
    description: 'გაეცი 100 სწორი პასუხი.',
    category: 'study',
    icon: '💎',
    xp: 200,
    target: 100,
    getCurrent: ({ store }) => store.allTime.correct || 0,
  },
  {
    id: 'precision_300',
    title: 'შეცდომების მპყრობელი',
    description: 'გაეცი 300 სწორი პასუხი.',
    category: 'study',
    icon: '🦅',
    xp: 400,
    target: 300,
    getCurrent: ({ store }) => store.allTime.correct || 0,
  },
  {
    id: 'daily_goal_hero',
    title: 'დღიური მიზნის გმირი',
    description: 'შეასრულე დღიური ან კვირის დასახული გეგმა 100%-ით.',
    category: 'study',
    icon: '🔥',
    xp: 100,
    target: 1,
    getCurrent: ({ store }) => getGoalHit(store),
  },
  {
    id: 'streak_three',
    title: '3-დღიანი სტაბილურობა',
    description: 'იმეცადინე ზედიზედ 3 კალენდარული დღე.',
    category: 'study',
    icon: '⚡',
    xp: 140,
    target: 3,
    getCurrent: ({ store }) => computeStreakDays(store),
  },
  {
    id: 'streak_seven',
    title: 'უწყვეტი კვირა',
    description: 'შეინარჩუნე სასწავლო სერია ზედიზედ 7 დღე.',
    category: 'study',
    icon: '🗓️',
    xp: 250,
    target: 7,
    getCurrent: ({ store }) => computeStreakDays(store),
  },
  {
    id: 'streak_fourteen',
    title: 'ორკვირიანი დისციპლინა',
    description: 'იმეცადინე ზედიზედ 14 დღე შესვენების გარეშე.',
    category: 'study',
    icon: '🌋',
    xp: 450,
    target: 14,
    getCurrent: ({ store }) => computeStreakDays(store),
  },
  {
    id: 'streak_thirty',
    title: 'რკინის ნებისყოფა (30 დღე)',
    description: 'მიაღწიე 30-დღიან უწყვეტ სერიას.',
    category: 'study',
    icon: '🛡️',
    xp: 800,
    target: 30,
    getCurrent: ({ store }) => computeStreakDays(store),
  },
  {
    id: 'sprinter_day_30',
    title: 'დღის სპრინტერი',
    description: 'უპასუხე მინიმუმ 30 კითხვას ერთ კალენდარულ დღეში.',
    category: 'study',
    icon: '🚀',
    xp: 130,
    target: 30,
    getCurrent: ({ store }) => getMaxDailyAnswered(store),
  },
  {
    id: 'sprinter_day_75',
    title: 'საგამოცდო შტურმი',
    description: 'გადალახე 75 კითხვა ერთ დღეში.',
    category: 'study',
    icon: '💥',
    xp: 240,
    target: 75,
    getCurrent: ({ store }) => getMaxDailyAnswered(store),
  },
  {
    id: 'multi_subject_explorer',
    title: 'მრავალმხრივი მკვლევარი',
    description: 'გაიარე მინიმუმ 5-5 კითხვა 3 სხვადასხვა საგანში.',
    category: 'study',
    icon: '🧬',
    xp: 140,
    target: 3,
    getCurrent: ({ store }) => getStudiedSubjectCount(store),
  },
  {
    id: 'subject_specialist',
    title: 'საგნის სპეციალისტი',
    description: 'უპასუხე მინიმუმ 50 კითხვას ერთ კონკრეტულ საგანში.',
    category: 'study',
    icon: '🔬',
    xp: 170,
    target: 50,
    getCurrent: ({ store }) => getMaxSubjectAnswered(store),
  },
  {
    id: 'study_hours_one',
    title: 'ფოკუსირებული საათი',
    description: 'დააგროვე 1 საათი (3600 წამი) აქტიური ტესტირების დრო.',
    category: 'study',
    icon: '⏱️',
    xp: 140,
    target: 3600,
    getCurrent: ({ store }) => Math.round(store.allTime.totalTimeSec || 0),
  },

  // ==================== EXAM, XP & MASTERY (21–33) ====================
  {
    id: 'exam_pass_one',
    title: 'პირველი ჩაბარება',
    description: 'წარმატებით ჩააბარე რეალური დროის გამოცდის სიმულატორი.',
    category: 'exam',
    icon: '🎓',
    xp: 160,
    target: 1,
    getCurrent: ({ store }) => store.examsPassed || 0,
  },
  {
    id: 'exam_veteran',
    title: 'გამოცდილი კადეტი',
    description: 'წარმატებით ჩააბარე 3 სიმულაციური გამოცდა.',
    category: 'exam',
    icon: '⚓',
    xp: 300,
    target: 3,
    getCurrent: ({ store }) => store.examsPassed || 0,
  },
  {
    id: 'exam_legend_10',
    title: 'გამოცდების ვეტერანი',
    description: 'ჩააბარე 10 სრული სიმულაციური გამოცდა.',
    category: 'exam',
    icon: '🎖️',
    xp: 600,
    target: 10,
    getCurrent: ({ store }) => store.examsPassed || 0,
  },
  {
    id: 'exam_score_75',
    title: 'სტაბილური ბარიერი (75%+)',
    description: 'მიიღე 75% ან მეტი ქულა გამოცდის სიმულატორში.',
    category: 'exam',
    icon: '📈',
    xp: 150,
    target: 75,
    getCurrent: ({ store }) => store.bestExamPct || 0,
  },
  {
    id: 'exam_master_90',
    title: 'საგამოცდო ოსტატი (90%+)',
    description: 'მიიღე 90% ან მეტი შედეგი დროით სიმულატორში.',
    category: 'exam',
    icon: '🏆',
    xp: 260,
    target: 90,
    getCurrent: ({ store }) => store.bestExamPct || 0,
  },
  {
    id: 'exam_perfect_100',
    title: 'აბსოლუტური 100%',
    description: 'ჩააბარე სიმულაციური გამოცდა უშეცდომო 100%-იანი შედეგით.',
    category: 'exam',
    icon: '💯',
    xp: 500,
    target: 100,
    getCurrent: ({ store }) => store.bestExamPct || 0,
  },
  {
    id: 'xp_collector_500',
    title: '500 XP ენთუზიასტი',
    description: 'დააგროვე 500 სასწავლო XP ქულა ტესტებით.',
    category: 'exam',
    icon: '✨',
    xp: 120,
    target: 500,
    getCurrent: ({ store }) => store.xpPoints || 0,
  },
  {
    id: 'xp_collector_2000',
    title: '2000 XP პროფესიონალი',
    description: 'მიაღწიე 2000 დაგროვებულ სასწავლო XP ქულას.',
    category: 'exam',
    icon: '🌟',
    xp: 320,
    target: 2000,
    getCurrent: ({ store }) => store.xpPoints || 0,
  },
  {
    id: 'topic_master_3',
    title: 'თემების მფლობელი',
    description: 'დახურე 3 თემა ცოდნის ხეში 80%+ სიზუსტით.',
    category: 'exam',
    icon: '🌳',
    xp: 180,
    target: 3,
    getCurrent: ({ store }) => getMasteredTopicsCount(store),
  },
  {
    id: 'mistake_fixer_5',
    title: 'შეცდომებზე მუშაობა',
    description: 'შეცდომების ბანკში ათვისებულად მონიშნე 5 რთული კითხვა.',
    category: 'exam',
    icon: '🛠️',
    xp: 160,
    target: 5,
    getCurrent: ({ store }) => (store.mistakeBank || []).filter((m) => m.resolved).length,
  },
  {
    id: 'mistake_fixer_20',
    title: 'შეცდომების ლიკვიდატორი',
    description: 'გადაამუშავე და დახურე 20 შეცდომა შეცდომების ბანკში.',
    category: 'exam',
    icon: '🛡️',
    xp: 340,
    target: 20,
    getCurrent: ({ store }) => (store.mistakeBank || []).filter((m) => m.resolved).length,
  },
  {
    id: 'flashcard_builder',
    title: 'ფლეშბარათების ავტორი',
    description: 'იქონიე მინიმუმ 10 აქტიური ფლეშბარათი სასწავლო კოლექციაში.',
    category: 'exam',
    icon: '🃏',
    xp: 110,
    target: 10,
    getCurrent: ({ store }) => (store.flashcards || []).length,
  },
  {
    id: 'exam_planner_active',
    title: 'სტრატეგიული დამგეგმავი',
    description: 'შეადგინე და შეინახე გამოცდის მომზადების გეგმა პროგნოზერში.',
    category: 'exam',
    icon: '🧭',
    xp: 90,
    target: 1,
    getCurrent: ({ store }) => (store.examPlan?.targetDate ? 1 : 0),
  },

  // ==================== SOCIAL, DUELS & CHAT (34–41) ====================
  {
    id: 'social_circle',
    title: 'კურსელთა წრე',
    description: 'დაამატე მინიმუმ 1 მეგობარი პლატფორმაზე.',
    category: 'social',
    icon: '🤝',
    xp: 80,
    target: 1,
    getCurrent: ({ friendsCount }) => friendsCount,
  },
  {
    id: 'social_squad_5',
    title: 'სასწავლო გუნდი',
    description: 'შეკრიბე 5 მეგობარი საერთო მომზადებისთვის.',
    category: 'social',
    icon: '👥',
    xp: 180,
    target: 5,
    getCurrent: ({ friendsCount }) => friendsCount,
  },
  {
    id: 'first_dm',
    title: 'პირადი კომუნიკაცია',
    description: 'გაგზავნე პირადი შეტყობინება (DM) მეგობართან ან ლექტორთან.',
    category: 'social',
    icon: '✉️',
    xp: 70,
    target: 1,
    getCurrent: ({ store }) => store.dmSentCount || 0,
  },
  {
    id: 'active_communicator',
    title: 'აქტიური დიალოგი',
    description: 'გაგზავნე 10 პირადი შეტყობინება სწავლის განხილვისთვის.',
    category: 'social',
    icon: '💬',
    xp: 140,
    target: 10,
    getCurrent: ({ store }) => store.dmSentCount || 0,
  },
  {
    id: 'duel_challenger',
    title: '1v1 არენის დებიუტანტი',
    description: 'იღებ მონაწილეობა მინიმუმ 1 ინტელექტუალურ 1v1 დუელში.',
    category: 'social',
    icon: '⚔️',
    xp: 110,
    target: 1,
    getCurrent: ({ store }) => store.duelPlayed || 0,
  },
  {
    id: 'duel_first_win',
    title: 'პირველი გამარჯვება დუელში',
    description: 'დაამარცხე მოწინააღმდეგე 1v1 რეალურ დროის დუელში.',
    category: 'social',
    icon: '🥇',
    xp: 180,
    target: 1,
    getCurrent: ({ store }) => store.duelWins || 0,
  },
  {
    id: 'duel_champion_5',
    title: 'დუელების ჩემპიონი',
    description: 'მოიგე 5 ორთაბრძოლა 1v1 დუელის რეჟიმში.',
    category: 'social',
    icon: '🥊',
    xp: 350,
    target: 5,
    getCurrent: ({ store }) => store.duelWins || 0,
  },
  {
    id: 'active_days_10',
    title: 'აქტიური თვის სტუდენტი',
    description: 'დაფიქსირდი სასწავლო აქტივობით მინიმუმ 10 სხვადასხვა დღეს.',
    category: 'social',
    icon: '📅',
    xp: 200,
    target: 10,
    getCurrent: ({ store }) => getActiveDaysCount(store),
  },

  // ==================== SCHEDULE, MATERIALS & TOOLS (42–50) ====================
  {
    id: 'planner_pro',
    title: 'ორგანიზებული სემესტრი',
    description: 'შეადგინე კვირის განრიგი (მინიმუმ 4 ჩანიშნული სესია/ლექცია).',
    category: 'schedule',
    icon: '🗓️',
    xp: 90,
    target: 4,
    getCurrent: ({ store }) => (store.scheduleItems || []).length,
  },
  {
    id: 'calendar_events_3',
    title: 'თარიღების კონტროლი',
    description: 'დაამატე 3 საგამოცდო ან დედლაინის ივენთი კალენდარში.',
    category: 'schedule',
    icon: '⏰',
    xp: 100,
    target: 3,
    getCurrent: ({ store }) => (store.calendarEvents || []).length,
  },
  {
    id: 'library_curator',
    title: 'ციფრული ბიბლიოთეკარი',
    description: 'შეინახე მინიმუმ 2 წიგნი, კონსპექტი ან ვიდეო-ლექცია ბიბლიოთეკაში.',
    category: 'schedule',
    icon: '📼',
    xp: 90,
    target: 2,
    getCurrent: ({ libraryCount }) => libraryCount,
  },
  {
    id: 'library_archive_10',
    title: 'მდიდარი არქივი',
    description: 'დააგროვე 10 სასწავლო მასალა ან ვიდეო ბიბლიოთეკაში.',
    category: 'schedule',
    icon: '🗄️',
    xp: 210,
    target: 10,
    getCurrent: ({ libraryCount }) => libraryCount,
  },
  {
    id: 'favorite_subjects_2',
    title: 'პრიორიტეტული საგნები',
    description: 'ვარსკვლავით მონიშნე მინიმუმ 2 რჩეული საგანი.',
    category: 'schedule',
    icon: '⭐',
    xp: 60,
    target: 2,
    getCurrent: ({ store }) => (store.favoriteSubjects || []).length,
  },
  {
    id: 'subject_tags_3',
    title: 'თეგების ორგანიზატორი',
    description: 'მიანიჭე სასწავლო თეგები მინიმუმ 3 საგანს.',
    category: 'schedule',
    icon: '🏷️',
    xp: 80,
    target: 3,
    getCurrent: ({ store }) =>
      Object.values(store.subjectTags || {}).filter((arr) => arr && arr.length > 0).length,
  },
  {
    id: 'question_bookmarker',
    title: 'კითხვების კოლექციონერი',
    description: 'შეინახე 5 მნიშვნელოვანი კითხვა რჩეულებში (Bookmark).',
    category: 'schedule',
    icon: '🔖',
    xp: 90,
    target: 5,
    getCurrent: ({ store }) => (store.bookmarkedQuestions || []).length,
  },
  {
    id: 'note_taker_3',
    title: 'კონსპექტების ავტორი',
    description: 'დაწერე პირადი მინაწერი მინიმუმ 3 ტესტის კითხვაზე.',
    category: 'schedule',
    icon: '📝',
    xp: 100,
    target: 3,
    getCurrent: ({ store }) =>
      Object.values(store.questionNotes || {}).filter((v) => v && v.trim().length > 0).length,
  },
  {
    id: 'mindmap_architect',
    title: 'ცოდნის ხის არქიტექტორი',
    description: 'შექმენი ინტერაქტიული ცოდნის რუკა (Mind Map) მინიმუმ 3 კვანძით.',
    category: 'schedule',
    icon: '🕸️',
    xp: 130,
    target: 3,
    getCurrent: ({ store }) =>
      (store.mindMaps || []).reduce((maxN, g) => Math.max(maxN, g.nodes?.length || 0), 0),
  },
];
// Note: also keep custom uploads helpers accessible if needed for future 50+ achievements
void getCustomQuestionsTotal;
void getCustomMaterialsTotal;

export function evaluateAchievements(ctx: AchievementContext): {
  items: EvaluatedAchievement[];
  unlockedCount: number;
  totalXp: number;
  newlyUnlocked: EvaluatedAchievement[];
} {
  const existing = ctx.store.unlockedAchievements || {};
  const newlyUnlocked: EvaluatedAchievement[] = [];

  const items: EvaluatedAchievement[] = ACHIEVEMENT_DEFINITIONS.map((def) => {
    const rawCurrent = Math.max(0, def.getCurrent(ctx));
    const current = Math.min(def.target, rawCurrent);
    const pct = Math.min(100, Math.round((current / def.target) * 100));
    const alreadyUnlocked = Boolean(existing[def.id]);
    const reachedNow = rawCurrent >= def.target;
    const unlocked = alreadyUnlocked || reachedNow;

    const entry: EvaluatedAchievement = {
      ...def,
      current,
      pct: alreadyUnlocked ? 100 : pct,
      unlocked,
      unlockedAt: existing[def.id],
    };
    if (!alreadyUnlocked && reachedNow) {
      newlyUnlocked.push(entry);
    }
    return entry;
  });

  const unlockedCount = items.filter((x) => x.unlocked).length;
  const totalXp = items.filter((x) => x.unlocked).reduce((sum, x) => sum + x.xp, 0);

  return { items, unlockedCount, totalXp, newlyUnlocked };
}

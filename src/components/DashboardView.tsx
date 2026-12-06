import React, { useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  Brain,
  CalendarClock,
  CalendarDays,
  Check,
  ExternalLink,
  Flame,
  Link2,
  Play,
  Plus,
  Trophy,
} from 'lucide-react';
import type {
  BssaUser,
  LeaderboardEntry,
  MainView,
  PlatformStore,
  PublicShareIndexEntry,
  SiteConfig,
  SiteDashboardWidget,
  StudyGoalConfig,
  SubjectMeta,
  TrackMode,
  UserProfile,
} from '../types';
import { getInlineStyle, getInlineText } from '../utils/inlineEditor';
import {
  DEFAULT_SITE_CONFIG,
  computeGpaSummary,
  computeWeakTopicInsights,
  getGoalProgress,
  getQuestionsForSubject,
  isFlashcardDue,
} from '../utils/platform';
import { fetchSbLeaderboard } from '../utils/supabaseService';
import { HudIcon } from './HudIcon';
import { MaterialChartSvg } from './MaterialChartSvg';
import { PublicShareCatalog } from './PublicShareCatalog';

interface DashboardViewProps {
  store: PlatformStore;
  track: TrackMode;
  profile: UserProfile;
  bssaUser: BssaUser | null;
  clientUid: string;
  allSubjects: SubjectMeta[];
  sb: SupabaseClient | null;
  siteConfig?: SiteConfig;
  onNavigate: (view: MainView) => void;
  onSelectSubjectAndQuiz: (subjKey: string) => void;
  onUpdateGoal: (next: StudyGoalConfig) => void;
  onOpenGemini: () => void;
  onOpenExamSim: () => void;
  onStartSmartReview?: (subjKey?: string, topic?: string) => void;
  publicCatalog?: PublicShareIndexEntry[];
  publicCatalogLoading?: boolean;
  onRefreshPublicCatalog?: () => Promise<void> | void;
  onImportPublicShare?: (shareCode: string) => Promise<{ ok: boolean; message: string }>;
  onSelectCustomPage?: (pageId: string) => void;
  resumeCards?: {
    deckKey: string;
    track: TrackMode;
    subjKey: string;
    subjName: string;
    icon: string;
    color: string;
    currentIdx: number;
    totalCount: number;
    answeredCount: number;
    examYear?: number | null;
    examVariant?: string | null;
    updatedAt: string;
  }[];
  onResumeTest?: (track: TrackMode, subjKey: string) => void;
}

const WEEKDAYS_FULL = ['ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი', 'კვირა'];

function toSafeEmbedSrc(raw?: string): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  try {
    const u = new URL(val);
    if (u.protocol !== 'https:') return '';
    if (u.hostname.includes('youtube.com')) {
      const vid = u.searchParams.get('v');
      if (vid) return `https://www.youtube.com/embed/${vid}`;
      if (u.pathname.startsWith('/embed/')) return val;
    }
    if (u.hostname === 'youtu.be') {
      const vid = u.pathname.replace(/^\//, '');
      if (vid) return `https://www.youtube.com/embed/${vid}`;
    }
    return val;
  } catch {
    return '';
  }
}

const LiveCountdownBanner: React.FC<{ targetDate: string }> = ({ targetDate }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const targetMs = Date.parse(targetDate);
  if (!Number.isFinite(targetMs)) {
    return (
      <div className="text-xs" style={{ color: 'var(--muted)' }}>
        თარიღი არასწორია
      </div>
    );
  }
  const diff = Math.max(0, targetMs - nowMs);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);

  return (
    <div
      className="rounded-xl p-3 grid grid-cols-4 gap-2 text-center tabular-nums"
      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
    >
      {[
        { label: 'დღე', val: days },
        { label: 'საათი', val: hours },
        { label: 'წუთი', val: mins },
        { label: 'წამი', val: secs },
      ].map((u) => (
        <div key={u.label}>
          <div className="text-lg sm:text-xl font-extrabold" style={{ color: 'var(--subj-text)' }}>
            {String(u.val).padStart(2, '0')}
          </div>
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            {u.label}
          </div>
        </div>
      ))}
    </div>
  );
};

const InteractiveChecklistWidget: React.FC<{ widget: SiteDashboardWidget }> = ({ widget }) => {
  const storageKey = `ep_widget_chk_${widget.id}`;
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    (widget.checklistItems || []).forEach((it) => {
      initial[it.id] = Boolean(it.done);
    });
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        return { ...initial, ...JSON.parse(saved) };
      }
    } catch {
      // ignore
    }
    return initial;
  });

  const toggle = (id: string) => {
    setCheckedMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const items = widget.checklistItems || [];
  if (!items.length) return null;

  return (
    <div className="space-y-1.5">
      {items.map((it) => {
        const isDone = Boolean(checkedMap[it.id]);
        return (
          <button
            key={it.id}
            type="button"
            onClick={() => toggle(it.id)}
            className="w-full rounded-lg px-2.5 py-2 text-left text-xs flex items-center gap-2 cursor-pointer transition-colors"
            style={{
              background: isDone ? 'var(--subj-soft)' : 'var(--card-2)',
              border: `1px solid ${isDone ? 'var(--subj-accent)' : 'var(--border)'}`,
              color: 'var(--text)',
            }}
          >
            <span
              className="w-4 h-4 rounded flex items-center justify-center shrink-0"
              style={{
                background: isDone ? 'var(--subj-accent)' : 'transparent',
                border: `1.5px solid ${isDone ? 'var(--subj-accent)' : 'var(--muted)'}`,
                color: '#fff',
              }}
            >
              {isDone && <Check size={11} strokeWidth={3} />}
            </span>
            <span className={isDone ? 'line-through opacity-75' : 'font-medium'}>{it.text}</span>
          </button>
        );
      })}
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  store,
  track,
  profile,
  bssaUser,
  clientUid,
  allSubjects,
  sb,
  siteConfig = DEFAULT_SITE_CONFIG,
  onNavigate,
  onSelectSubjectAndQuiz,
  onUpdateGoal: _onUpdateGoal,
  onOpenGemini,
  onOpenExamSim,
  onStartSmartReview,
  publicCatalog = [],
  publicCatalogLoading = false,
  onRefreshPublicCatalog,
  onImportPublicShare,
  onSelectCustomPage,
  resumeCards = [],
  onResumeTest,
}) => {
  const [topLeaders, setTopLeaders] = useState<LeaderboardEntry[]>([]);
  const weakInsights = useMemo(
    () => computeWeakTopicInsights(store, track, allSubjects),
    [store, track, allSubjects]
  );

  const goal = useMemo(() => getGoalProgress(store), [store]);

  const flashcardsStats = useMemo(() => {
    const now = Date.now();
    const list = (store.flashcards || []).filter((c) => c.track === track);
    const due = list.filter((c) => isFlashcardDue(c, now)).length;
    return { total: list.length, due };
  }, [store.flashcards, track]);

  const gpaSummary = useMemo(
    () => computeGpaSummary(store.gpaCourses || []),
    [store.gpaCourses]
  );

  const accuracyPct = useMemo(() => {
    const ans = store.allTime.answered || 0;
    return ans > 0 ? Math.round((store.allTime.correct / ans) * 100) : 0;
  }, [store.allTime]);

  const todayWeekdayIdx = useMemo(() => {
    const d = new Date().getDay();
    return (d + 6) % 7;
  }, []);

  const todaySchedule = useMemo(
    () =>
      (store.scheduleItems || [])
        .filter((s) => s.day === todayWeekdayIdx)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [store.scheduleItems, todayWeekdayIdx]
  );

  const upcomingEvents = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    return (store.calendarEvents || [])
      .filter((ev) => !ev.done && ev.date >= todayStr)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);
  }, [store.calendarEvents]);

  useEffect(() => {
    let active = true;
    const loadTop = async () => {
      let rows: LeaderboardEntry[] = [];
      if (sb) {
        const res = await fetchSbLeaderboard(sb, track);
        if (res.ok) rows = res.data;
      }
      if (!active) return;
      const myXp = store.xpPoints || store.allTime.correct * 10;
      const idx = rows.findIndex((r) => r.uid === clientUid);
      const me: LeaderboardEntry = {
        uid: clientUid,
        studentCode: '',
        name: bssaUser?.name || profile.name || 'სტუდენტი',
        track,
        todayAnswered: goal.todayAnswered,
        xpPoints: Math.max(myXp, idx >= 0 ? rows[idx].xpPoints : 0),
        duelWins: store.duelWins || 0,
        streakDays: store.streakDays || 0,
        accuracyPct,
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) rows[idx] = { ...rows[idx], ...me };
      else rows.push(me);
      rows.sort((a, b) => b.xpPoints - a.xpPoints || b.duelWins - a.duelWins);
      setTopLeaders(rows.slice(0, 5));
    };
    loadTop();
    return () => {
      active = false;
    };
  }, [
    sb,
    track,
    clientUid,
    bssaUser?.name,
    profile.name,
    store.xpPoints,
    store.allTime.correct,
    store.duelWins,
    store.streakDays,
    goal.todayAnswered,
    accuracyPct,
  ]);

  const displayName = bssaUser?.name || profile.name || 'სტუდენტი';
  const xpTotal = store.xpPoints || store.allTime.correct * 10;
  const streak = store.streakDays || (goal.todayAnswered > 0 ? 1 : 0);

  const [selectedLeftItem, setSelectedLeftItem] = useState<string>(() =>
    resumeCards[0]
      ? `resume:${resumeCards[0].deckKey}`
      : allSubjects[0]
      ? `subj:${allSubjects[0].key}`
      : 'tool:exam'
  );

  useEffect(() => {
    const valid =
      (selectedLeftItem.startsWith('resume:') &&
        resumeCards.some((r) => `resume:${r.deckKey}` === selectedLeftItem)) ||
      (selectedLeftItem.startsWith('subj:') &&
        allSubjects.some((s) => `subj:${s.key}` === selectedLeftItem)) ||
      selectedLeftItem.startsWith('tool:');
    if (!valid) {
      setSelectedLeftItem(
        resumeCards[0]
          ? `resume:${resumeCards[0].deckKey}`
          : allSubjects[0]
          ? `subj:${allSubjects[0].key}`
          : 'tool:exam'
      );
    }
  }, [selectedLeftItem, resumeCards, allSubjects]);

  const activeSelection = useMemo(() => {
    if (selectedLeftItem.startsWith('resume:')) {
      const key = selectedLeftItem.slice(7);
      const rc = resumeCards.find((r) => r.deckKey === key);
      if (rc) {
        return {
          kind: 'resume' as const,
          title: rc.subjName,
          icon: rc.icon || '▶',
          subtitle: `დაუმთავრებელი სესია · კითხვა #${rc.currentIdx + 1} / ${rc.totalCount}${rc.examYear ? ` · ${rc.examYear}` : ''}`,
          metricLabel: 'პასუხგაცემული',
          metricValue: `${rc.answeredCount} / ${rc.totalCount}`,
          actionLabel: 'ტესტის გაგრძელება',
          onLaunch: () => onResumeTest?.(rc.track, rc.subjKey),
        };
      }
    }
    if (selectedLeftItem.startsWith('subj:')) {
      const key = selectedLeftItem.slice(5);
      const s = allSubjects.find((item) => item.key === key) || allSubjects[0];
      if (s) {
        const totalQ = getQuestionsForSubject(store, s.key, track).length;
        const st = store.bySubject[s.key] || { answered: 0, correct: 0 };
        const acc = st.answered > 0 ? Math.round((st.correct / st.answered) * 100) : 0;
        return {
          kind: 'subject' as const,
          title: s.name,
          icon: s.icon || 'book',
          subtitle: `${s.semester || getTrackLabelSimple(track)} · სულ ${totalQ} დავალება · სიზუსტე ${acc}%`,
          metricLabel: 'დაფარული კითხვები',
          metricValue: `${st.answered} / ${totalQ}`,
          actionLabel: 'ტესტის დაწყება',
          onLaunch: () => onSelectSubjectAndQuiz(s.key),
        };
      }
    }
    if (selectedLeftItem === 'tool:smart') {
      return {
        kind: 'tool' as const,
        title: 'Smart Review',
        icon: 'zap',
        subtitle: weakInsights.recommendedDailyLabel,
        metricLabel: 'სუსტი საკითხი',
        metricValue: String(weakInsights.totalWeakQuestions),
        actionLabel: 'გამეორების დაწყება',
        onLaunch: () =>
          weakInsights.clusters.length > 0 && onStartSmartReview
            ? onStartSmartReview(weakInsights.clusters[0].subjKey, weakInsights.clusters[0].topic)
            : onNavigate('quiz'),
      };
    }
    if (selectedLeftItem === 'tool:formulas') {
      const stagesDone = Object.values(store.formulaStageProgress || {}).filter(
        (s) => s.stars > 0
      ).length;
      const starsEarned = Object.values(store.formulaStageProgress || {}).reduce(
        (sum, s) => sum + (s.stars || 0),
        0
      );
      return {
        kind: 'tool' as const,
        title: 'ფორმულების ეტაპები',
        icon: 'formulas',
        subtitle: `ინტერაქტიული ეტაპობრივი სავარჯიშო · დახურულია ${stagesDone} / 14 ეტაპი · მინიშნებები და ვარსკვლავები`,
        metricLabel: 'ვარსკვლავები',
        metricValue: `${starsEarned} / 42`,
        actionLabel: 'ეტაპების დაწყება',
        onLaunch: () => onNavigate('formulas'),
      };
    }
    if (selectedLeftItem === 'tool:flashcards') {
      return {
        kind: 'tool' as const,
        title: 'ინტერვალური ბარათები',
        icon: 'flashcards',
        subtitle: `SM-2 ალგორითმი · დღეს გასამეორებელია ${flashcardsStats.due} ბარათი`,
        metricLabel: 'ბარათების დასტა',
        metricValue: `${flashcardsStats.due} / ${flashcardsStats.total}`,
        actionLabel: 'ბარათების გახსნა',
        onLaunch: () => onNavigate('flashcards'),
      };
    }
    if (selectedLeftItem === 'tool:duel') {
      return {
        kind: 'tool' as const,
        title: '1v1 დუელები & რეიტინგი',
        icon: 'duel',
        subtitle: 'რეალურ დროში შეჯიბრი მეგობრებთან და ქულების დაგროვება',
        metricLabel: 'მოგებული დუელი',
        metricValue: String(store.duelWins || 0),
        actionLabel: 'დუელის დაწყება',
        onLaunch: () => onNavigate('duel'),
      };
    }
    if (selectedLeftItem === 'tool:wellness') {
      return {
        kind: 'tool' as const,
        title: 'To-Do & დღის რეჟიმი',
        icon: 'target',
        subtitle: 'დღის დავალებები, ჩვევები და სამუშაო რეჟიმის კონტროლი',
        metricLabel: 'ფოკუს დრო',
        metricValue: `${store.pomodoroStats?.totalFocusMinutes || 0} წთ`,
        actionLabel: 'გახსნა',
        onLaunch: () => onNavigate('wellness'),
      };
    }
    if (selectedLeftItem === 'tool:ai') {
      return {
        kind: 'tool' as const,
        title: 'Gemini AI ტუტორი',
        icon: 'ai',
        subtitle: 'კითხვების ახსნა, ფორმულების გარჩევა და სწრაფი დახმარება',
        metricLabel: 'ჯამური XP',
        metricValue: String(xpTotal),
        actionLabel: 'AI ასისტენტის გახსნა',
        onLaunch: onOpenGemini,
      };
    }
    if (selectedLeftItem === 'tool:share') {
      return {
        kind: 'tool' as const,
        title: 'გაზიარება / იმპორტი',
        icon: 'share',
        subtitle: 'ტესტების და ბილეთების JSON იმპორტი, გაზიარების კოდი PS-XXXXXX',
        metricLabel: 'საგნები',
        metricValue: String(allSubjects.length),
        actionLabel: 'პირად სტუდიაში გადასვლა',
        onLaunch: () => onNavigate('personal_builder'),
      };
    }
    return {
      kind: 'tool' as const,
      title: 'დროიანი გამოცდა',
      icon: 'exam',
      subtitle: 'საგამოცდო სიმულაცია რეალური ტაიმერითა და ქულების შეფასებით',
      metricLabel: 'მიზანი',
      metricValue: `${goal.current} / ${goal.target}`,
      actionLabel: 'გამოცდის დაწყება',
      onLaunch: onOpenExamSim,
    };
  }, [
    selectedLeftItem,
    resumeCards,
    allSubjects,
    store,
    track,
    weakInsights,
    flashcardsStats,
    xpTotal,
    goal,
    onResumeTest,
    onSelectSubjectAndQuiz,
    onStartSmartReview,
    onNavigate,
    onOpenGemini,
    onOpenExamSim,
  ]);

  function getTrackLabelSimple(tr: TrackMode): string {
    return tr === 'bssa' ? 'ბსსა' : tr === 'personal' ? 'პირადი' : 'აბიტურიენტი';
  }

  const dashboardCustomBtns = (siteConfig.customButtons || []).filter(
    (b) => b.visible !== false && b.placement === 'dashboard'
  );
  const customWidgets = siteConfig.dashboardWidgets || [];

  return (
    <section className="space-y-4">
      {(siteConfig.welcomeBannerTitle || siteConfig.welcomeBannerBody) && (
        <div
          className="rounded-lg px-4 py-3 space-y-1"
          style={{ background: 'var(--subj-soft)', border: '1px solid var(--subj-accent)' }}
        >
          {siteConfig.welcomeBannerTitle && (
            <div className="text-sm font-extrabold font-dl-hud tracking-wide" style={{ color: 'var(--subj-text)' }}>
              {siteConfig.welcomeBannerTitle}
            </div>
          )}
          {siteConfig.welcomeBannerBody && (
            <div className="text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
              {siteConfig.welcomeBannerBody}
            </div>
          )}
        </div>
      )}

      {/* DYING LIGHT BLUEPRINTS SPLIT-PANE HERO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* LEFT PANE: Categorized Blueprint / Subject List */}
        <div className="lg:col-span-5 rounded-lg flex flex-col overflow-hidden dl-subpane">
          <div
            className="px-3.5 py-2.5 flex items-center justify-between gap-2"
            style={{ borderBottom: '1px solid var(--border)' }}
          >
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-dl-hud font-bold text-sm tracking-wide" style={{ color: 'var(--subj-text)' }}>
                საგნები და რეჟიმები
              </span>
              <span className="font-mono text-xs" style={{ color: 'var(--muted)' }}>
                ({allSubjects.length})
              </span>
            </div>
            <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--muted)' }}>
              {streak} დღე · {xpTotal} XP
            </span>
          </div>

          <div className="p-2 max-h-[430px] overflow-y-auto nice-scroll space-y-0.5 flex-1">
            {resumeCards.length > 0 && (
              <>
                <div className="dl-cat-divider">გაგრძელება</div>
                {resumeCards.slice(0, 4).map((rc) => {
                  const id = `resume:${rc.deckKey}`;
                  const isActive = selectedLeftItem === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedLeftItem(id)}
                      onDoubleClick={() => onResumeTest?.(rc.track, rc.subjKey)}
                      className={`dl-list-row ${isActive ? 'active' : ''}`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="dl-list-icon-sq"
                          style={{
                            background: isActive ? '#22e574' : 'rgba(34, 229, 116, 0.16)',
                            color: isActive ? '#0c1012' : 'var(--ok)',
                          }}
                        >
                          <HudIcon icon={rc.icon || 'play'} size={15} />
                        </span>
                        <span className="text-sm font-semibold truncate">{rc.subjName}</span>
                      </span>
                      <span className="text-xs font-mono tabular-nums shrink-0 opacity-85">
                        [{rc.currentIdx + 1}/{rc.totalCount}]
                      </span>
                    </button>
                  );
                })}
              </>
            )}

            <div className="dl-cat-divider">სასწავლო საგნები</div>
            {allSubjects.length === 0 ? (
              <div className="p-3 text-xs space-y-2" style={{ color: 'var(--muted)' }}>
                <div>ამ მიმართულებაში საგნები ჯერ არ არის.</div>
                {track === 'personal' && (
                  <button
                    type="button"
                    onClick={() => onNavigate('personal_builder')}
                    className="ep-btn primary !py-1.5 !px-3 text-xs inline-flex items-center gap-1"
                  >
                    <Plus size={12} />
                    <span>საგნის შექმნა</span>
                  </button>
                )}
              </div>
            ) : (
              allSubjects.map((s) => {
                const id = `subj:${s.key}`;
                const isActive = selectedLeftItem === id;
                const totalQ = getQuestionsForSubject(store, s.key, track).length;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setSelectedLeftItem(id)}
                    onDoubleClick={() => onSelectSubjectAndQuiz(s.key)}
                    className={`dl-list-row ${isActive ? 'active' : ''}`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="dl-list-icon-sq"
                        style={{
                          background: isActive ? '#22e574' : 'var(--card-2)',
                          color: isActive ? '#0c1012' : s.color || 'var(--text)',
                          border: isActive ? 'none' : '1px solid var(--border)',
                        }}
                      >
                        <HudIcon icon={s.icon || s.key} size={15} />
                      </span>
                      <span className="text-sm font-semibold truncate">{s.name}</span>
                    </span>
                    <span className="text-xs font-mono tabular-nums shrink-0 opacity-85">
                      [{totalQ}]
                    </span>
                  </button>
                );
              })
            )}

            <div className="dl-cat-divider">მოდულები და ინსტრუმენტები</div>
            {[
              { id: 'tool:exam', label: 'დროიანი გამოცდა', icon: 'exam', badge: 'SIM' },
              {
                id: 'tool:formulas',
                label: 'ფორმულების ეტაპები',
                icon: 'formulas',
                badge: `${Object.values(store.formulaStageProgress || {}).reduce((s, x) => s + (x.stars || 0), 0)}/42`,
              },
              { id: 'tool:smart', label: 'Smart Review', icon: 'smart', badge: String(weakInsights.totalWeakQuestions) },
              { id: 'tool:flashcards', label: 'ფლეშბარათები', icon: 'flashcards', badge: String(flashcardsStats.due) },
              { id: 'tool:duel', label: '1v1 დუელები', icon: 'duel', badge: String(store.duelWins || 0) },
              { id: 'tool:wellness', label: 'To-Do & რეჟიმი', icon: 'wellness', badge: `${store.pomodoroStats?.totalFocusMinutes || 0}წთ` },
              { id: 'tool:ai', label: 'Gemini AI ტუტორი', icon: 'ai', badge: 'AI' },
              ...(track === 'personal'
                ? [{ id: 'tool:share', label: 'გაზიარება / იმპორტი', icon: 'share', badge: 'JSON' }]
                : []),
            ].map((tool) => {
              const isActive = selectedLeftItem === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setSelectedLeftItem(tool.id)}
                  className={`dl-list-row ${isActive ? 'active' : ''}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="dl-list-icon-sq"
                      style={{
                        background: isActive ? '#22e574' : 'var(--card-2)',
                        color: isActive ? '#0c1012' : 'var(--text)',
                        border: isActive ? 'none' : '1px solid var(--border)',
                      }}
                    >
                      <HudIcon icon={tool.icon} size={15} />
                    </span>
                    <span className="text-sm font-semibold truncate">{tool.label}</span>
                  </span>
                  <span className="text-xs font-mono tabular-nums shrink-0 opacity-80">
                    [{tool.badge}]
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT PANE: Tactical Item Inspection & Live Telemetry */}
        <div className="lg:col-span-7 rounded-lg flex flex-col justify-between overflow-hidden dl-subcard">
          <div>
            {/* Detail Top Banner (Rounded Icon Square + Clean Title + Single Primary CTA) */}
            <div className="dl-detail-banner px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 font-bold"
                  style={{ background: '#22e574', color: '#0c1012' }}
                >
                  <HudIcon icon={activeSelection.icon} size={19} />
                </span>
                <div className="min-w-0">
                  <h2
                    data-inline-id="dashboard_hero_title"
                    data-inline-label="მთავარი დაფის სათაური"
                    style={{ color: 'var(--text)', ...getInlineStyle(siteConfig, 'dashboard_hero_title') }}
                    className="m-0 text-base sm:text-lg font-extrabold font-dl-hud tracking-tight truncate leading-snug"
                  >
                    {activeSelection.title}
                  </h2>
                  <div className="text-xs sm:text-[13px] truncate" style={{ color: 'var(--muted)' }}>
                    {getInlineText(siteConfig, 'dashboard_hero_title', `გამარჯობა, ${displayName}`)}
                    {profile.universityName ? ` · ${profile.universityName}` : ''}
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-inline-id="dashboard_cta_quiz"
                data-inline-label="დაფის ღილაკი: ტესტები"
                onClick={activeSelection.onLaunch}
                className="ep-btn primary ep-oct-btn !py-2 !px-5 text-xs sm:text-sm min-h-[38px] font-extrabold font-dl-hud inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Play size={14} />
                <span>{activeSelection.actionLabel}</span>
              </button>
            </div>

            {/* Description & Primary Metric Row */}
            <div className="px-4 py-3.5 space-y-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
              <p
                data-inline-id="dashboard_hero_sub"
                data-inline-label="მთავარი დაფის ქვესათაური"
                className="m-0 text-sm leading-relaxed"
                style={{ color: 'var(--muted)', ...getInlineStyle(siteConfig, 'dashboard_hero_sub') }}
              >
                {activeSelection.subtitle}
              </p>
              <div className="text-xs sm:text-[13px] font-dl-hud flex flex-wrap items-center gap-4">
                <span style={{ color: 'var(--muted)' }}>
                  {activeSelection.metricLabel}:{' '}
                  <strong className="font-mono tabular-nums" style={{ color: 'var(--text)' }}>{activeSelection.metricValue}</strong>
                </span>
                <span style={{ color: 'var(--muted)' }}>
                  სივრცე:{' '}
                  <strong style={{ color: 'var(--subj-text)' }}>
                    {track === 'bssa' ? 'ბსსა' : track === 'personal' ? 'პირადი' : 'აბიტურიენტი'}
                  </strong>
                </span>
              </div>
            </div>

            {/* Primary Stat Bar */}
            <div
              className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-[13px] font-dl-hud"
              style={{
                background: 'rgba(128, 128, 128, 0.05)',
                borderBottom: '1px solid var(--border)',
              }}
            >
              <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--text)' }}>
                <Flame size={14} style={{ color: 'var(--subj-accent)' }} />
                <span>საერთო სიზუსტე / XP</span>
              </span>
              <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--text)' }}>
                {accuracyPct}% · {xpTotal} XP
              </span>
            </div>

            {/* Components / Telemetry Matrix */}
            <div className="p-4 space-y-3">
              <div className="dl-section-crimson">კომპონენტები და პროგრესი</div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-[13px]">
                <button
                  type="button"
                  onClick={() => onNavigate('stats')}
                  className="px-3.5 py-2.5 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                  style={{ background: 'rgba(128, 128, 128, 0.06)', border: '1px solid var(--border)', color: 'var(--text)' }}
                >
                  <span style={{ color: 'var(--muted)' }}>
                    {goal.period === 'daily' ? 'დღის მიზანი' : 'კვირის მიზანი'}
                  </span>
                  <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--ok)' }}>
                    {goal.current}/{goal.target} ({goal.pct}%)
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('flashcards')}
                  className="px-3 py-2.5 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                  style={{ background: 'rgba(128, 128, 128, 0.06)', border: '1px solid var(--border)', color: 'var(--text)' }}
                >
                  <span style={{ color: 'var(--muted)' }}>ფლეშბარათები</span>
                  <span className="font-mono font-bold tabular-nums">
                    {flashcardsStats.due}/{flashcardsStats.total}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('calculator')}
                  className="px-3 py-2.5 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                  style={{ background: 'rgba(128, 128, 128, 0.06)', border: '1px solid var(--border)', color: 'var(--text)' }}
                >
                  <span style={{ color: 'var(--muted)' }}>
                    {track === 'bssa' ? 'მიმდინარე GPA' : 'საერთო სიზუსტე'}
                  </span>
                  <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--subj-text)' }}>
                    {track === 'bssa' ? gpaSummary.gpa.toFixed(2) : `${accuracyPct}%`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('duel')}
                  className="px-3 py-2.5 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                  style={{ background: 'rgba(128, 128, 128, 0.06)', border: '1px solid var(--border)', color: 'var(--text)' }}
                >
                  <span style={{ color: 'var(--muted)' }}>1v1 მოგებები</span>
                  <span className="font-mono font-bold tabular-nums">
                    {store.duelWins || 0} მოგება
                  </span>
                </button>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
                  <span>{goal.period === 'daily' ? 'დღის გეგმის პროგრესი' : 'კვირის გეგმის პროგრესი'}</span>
                  <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--subj-text)' }}>
                    {goal.pct}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(128, 128, 128, 0.18)' }}>
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${goal.pct}%`,
                      background: goal.pct >= 100 ? 'var(--ok)' : 'var(--subj-accent)',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Balanced 2-Column Secondary Row (Schedule + Leaderboard / Weak Topics) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Column: Today's Schedule + Catalog Preview */}
        <div className="xl:col-span-7 space-y-4">
          <div className="rounded-lg p-4 space-y-3 dl-subcard">
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 text-sm font-extrabold font-dl-hud flex items-center gap-1.5">
                <CalendarDays size={15} style={{ color: 'var(--subj-accent)' }} />
                <span>დღევანდელი განრიგი ({WEEKDAYS_FULL[todayWeekdayIdx]})</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="ep-btn !py-1 !px-2.5 text-xs"
              >
                კალენდარი
              </button>
            </div>

            {todaySchedule.length === 0 && upcomingEvents.length === 0 ? (
              <div
                className="rounded-lg p-3.5 text-xs sm:text-sm leading-relaxed"
                style={{ background: 'rgba(128,128,128,0.06)', color: 'var(--muted)' }}
              >
                დღეს დაგეგმილი ლექცია ან დედლაინი არ არის. შეგიძლია დაამატო „განრიგი და კალენდარი“ გვერდზე.
              </div>
            ) : (
              <div className="space-y-1.5">
                {todaySchedule.map((slot) => (
                  <div
                    key={slot.id}
                    className="rounded-lg px-3 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-[13px]"
                    style={{ background: 'rgba(128,128,128,0.05)', border: '1px solid var(--border)' }}
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate">{slot.title}</div>
                      <div style={{ color: 'var(--muted)' }}>{slot.location || 'აუდიტორია მითითებული არ არის'}</div>
                    </div>
                    <span className="font-mono font-bold tabular-nums shrink-0" style={{ color: 'var(--subj-text)' }}>
                      {slot.startTime}–{slot.endTime}
                    </span>
                  </div>
                ))}
                {upcomingEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg px-3 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-[13px]"
                    style={{ background: 'rgba(128,128,128,0.05)', border: '1px solid var(--border)' }}
                  >
                    <span className="font-bold truncate">{ev.title}</span>
                    <span className="font-mono tabular-nums shrink-0" style={{ color: 'var(--warn)' }}>
                      {ev.date}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {onImportPublicShare && (
            <div className="rounded-lg p-4 dl-subcard">
              <PublicShareCatalog
                entries={publicCatalog}
                loading={publicCatalogLoading}
                compact
                onRefresh={onRefreshPublicCatalog}
                onImportShare={onImportPublicShare}
                onOpenFullCatalog={() => onNavigate('personal_builder')}
              />
            </div>
          )}
        </div>

        {/* Right Column: Weak Topics Focus + Live Leaderboard */}
        <div className="xl:col-span-5 space-y-4">
          {weakInsights.clusters.length > 0 && onStartSmartReview && (
            <div className="rounded-lg p-4 space-y-2.5 dl-subcard">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-sm font-extrabold font-dl-hud flex items-center gap-1.5">
                  <Brain size={15} style={{ color: 'var(--subj-accent)' }} />
                  <span>სუსტი თემები</span>
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('stats')}
                  className="ep-btn !py-1 !px-2.5 text-xs"
                >
                  ანალიტიკა
                </button>
              </div>
              <div className="space-y-1.5">
                {weakInsights.clusters.slice(0, 3).map((cl) => (
                  <button
                    key={`${cl.subjKey}:${cl.topic}`}
                    type="button"
                    onClick={() => onStartSmartReview(cl.subjKey, cl.topic)}
                    className="w-full rounded-lg px-3 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-[13px] text-left cursor-pointer transition-colors hover:bg-[var(--card-hover)]"
                    style={{ background: 'rgba(128,128,128,0.05)', border: '1px solid var(--border)', color: 'var(--text)' }}
                  >
                    <span className="truncate font-semibold">{cl.topic}</span>
                    <span className="font-mono font-bold tabular-nums shrink-0" style={{ color: 'var(--bad)' }}>
                      {cl.wrongCount} შეცდ.
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-lg p-4 space-y-3 dl-subcard">
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 text-sm font-extrabold font-dl-hud flex items-center gap-1.5">
                <Trophy size={15} style={{ color: 'var(--subj-accent)' }} />
                <span>ლიდერბორდი (ტოპ 5)</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('duel')}
                className="ep-btn !py-1 !px-2.5 text-xs"
              >
                სრული რეიტინგი
              </button>
            </div>

            <div className="space-y-1.5">
              {topLeaders.map((row, idx) => {
                const isMe = row.uid === clientUid;
                return (
                  <div
                    key={row.uid}
                    className="rounded-lg px-3 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-[13px]"
                    style={{
                      background: isMe ? 'var(--subj-soft)' : 'rgba(128,128,128,0.05)',
                      border: `1px solid ${isMe ? 'var(--subj-accent)' : 'var(--border)'}`,
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-extrabold tabular-nums w-5">#{idx + 1}</span>
                      <span className="font-bold truncate">
                        {row.name} {isMe ? '(შენ)' : ''}
                      </span>
                    </div>
                    <span className="font-mono font-extrabold tabular-nums shrink-0" style={{ color: 'var(--subj-text)' }}>
                      {row.xpPoints} XP
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live CMS Custom Buttons & Graphs / Blocks */}
      {(dashboardCustomBtns.length > 0 || customWidgets.length > 0) && (
        <div className="space-y-4">
          {dashboardCustomBtns.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {dashboardCustomBtns.map((btn) =>
                btn.actionType === 'url' && btn.targetUrl ? (
                  <a
                    key={btn.id}
                    href={btn.targetUrl}
                    target={btn.targetUrl.startsWith('http') ? '_blank' : undefined}
                    rel={btn.targetUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="ep-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5 no-underline"
                    style={{ borderColor: btn.color || undefined }}
                  >
                    <HudIcon icon={btn.icon} size={13} />
                    <span>{btn.label}</span>
                    <ExternalLink size={12} />
                  </a>
                ) : btn.actionType === 'page' && btn.targetPageId ? (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => onSelectCustomPage?.(btn.targetPageId!)}
                    className="ep-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
                    style={{ borderColor: btn.color || undefined }}
                  >
                    <HudIcon icon={btn.icon} size={13} />
                    <span>{btn.label}</span>
                  </button>
                ) : (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => btn.targetView && onNavigate(btn.targetView as MainView)}
                    className="ep-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
                    style={{ borderColor: btn.color || undefined }}
                  >
                    <HudIcon icon={btn.icon} size={13} />
                    <span>{btn.label}</span>
                  </button>
                )
              )}
            </div>
          )}

          {customWidgets.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {customWidgets.map((w) => {
                const embedSrc = w.kind === 'embed' ? toSafeEmbedSrc(w.embedUrl) : '';
                return (
                  <div
                    key={w.id}
                    className="rounded-2xl p-4 space-y-2.5"
                    style={{
                      background: 'var(--card)',
                      border: `1px solid ${w.accentColor || 'var(--border)'}`,
                    }}
                  >
                    <div>
                      <h3 className="m-0 text-sm font-extrabold flex items-center gap-1.5">
                        {w.kind === 'countdown' && <CalendarClock size={14} style={{ color: 'var(--subj-accent)' }} />}
                        {w.kind === 'links' && <Link2 size={14} style={{ color: 'var(--subj-accent)' }} />}
                        <span>{w.title}</span>
                      </h3>
                      {w.subtitle && (
                        <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                          {w.subtitle}
                        </div>
                      )}
                    </div>

                    {w.kind === 'chart' && w.chart ? (
                      <MaterialChartSvg chart={w.chart} />
                    ) : w.kind === 'countdown' && w.targetDate ? (
                      <>
                        <LiveCountdownBanner targetDate={w.targetDate} />
                        {w.body && (
                          <div className="text-xs" style={{ color: 'var(--muted)' }}>
                            {w.body}
                          </div>
                        )}
                      </>
                    ) : w.kind === 'checklist' ? (
                      <InteractiveChecklistWidget widget={w} />
                    ) : w.kind === 'links' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(w.linkItems || []).map((lnk) => (
                          <a
                            key={lnk.id}
                            href={lnk.url}
                            target={lnk.url.startsWith('http') ? '_blank' : undefined}
                            rel={lnk.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                            className="rounded-lg px-3 py-2 text-xs font-bold flex items-center justify-between gap-2 no-underline transition-colors hover:border-[var(--subj-accent)]"
                            style={{
                              background: 'var(--card-2)',
                              border: '1px solid var(--border)',
                              color: 'var(--text)',
                            }}
                          >
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <HudIcon icon={lnk.icon || '🔗'} size={13} />
                              <span className="truncate">{lnk.label}</span>
                            </span>
                            <ExternalLink size={12} className="shrink-0" style={{ color: 'var(--muted)' }} />
                          </a>
                        ))}
                      </div>
                    ) : w.kind === 'embed' && embedSrc ? (
                      <div className="aspect-video w-full rounded-xl overflow-hidden border border-[var(--border)] bg-black">
                        <iframe
                          src={embedSrc}
                          title={w.title}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      w.body && (
                        <p className="m-0 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--muted)' }}>
                          {w.body}
                        </p>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

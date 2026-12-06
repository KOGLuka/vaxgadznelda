import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Brain,
  CalendarDays,
  Clock,
  GraduationCap,
  Star,
  Trash2,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import Chart from 'chart.js/auto';
import type { PlatformStore, StudyGoalConfig, SubjectMeta, SubjectStats, ThemeId, TrackMode } from '../types';
import {
  computeWeakTopicInsights,
  formatDuration,
  getAllSubjectsMeta,
  getQuestionsForSubject,
  getSubjectExamVariants,
  isLightTheme,
} from '../utils/platform';
import { GoalTrackerCard } from './GoalTrackerCard';

interface StatsViewProps {
  store: PlatformStore;
  theme: ThemeId;
  track: TrackMode;
  allSubjects: SubjectMeta[];
  onClearAllStats: () => void;
  onUpdateGoal: (next: StudyGoalConfig) => void;
  onOpenAchievements?: () => void;
  onStartSmartReview?: (subjKey?: string, topic?: string) => void;
}

interface YearSubjectStatRow {
  year: number;
  subjKey: string;
  subjName: string;
  color: string;
  totalInYear: number;
  answered: number;
  correct: number;
  wrongOrHard: number;
  totalTimeSec: number;
  pct: number;
}

export const StatsView: React.FC<StatsViewProps> = ({
  store,
  theme,
  track,
  allSubjects,
  onClearAllStats,
  onUpdateGoal,
  onOpenAchievements,
  onStartSmartReview,
}) => {
  const subjCanvasRef = useRef<HTMLCanvasElement>(null);
  const dailyCanvasRef = useRef<HTMLCanvasElement>(null);
  const yearCanvasRef = useRef<HTMLCanvasElement>(null);
  const subjChartRef = useRef<Chart | null>(null);
  const dailyChartRef = useRef<Chart | null>(null);
  const yearChartRef = useRef<Chart | null>(null);
  const [selectedAbitYear, setSelectedAbitYear] = useState<number | 'ALL'>('ALL');

  // Compute Abiturient year-by-year + subject-by-subject statistics
  const abiturientYearBreakdown = useMemo(() => {
    const abitSubjects = getAllSubjectsMeta(store, 'abiturient');
    const subjMap = new Map(abitSubjects.map((s) => [s.key, s]));

    // Question lookup & total question counts per (year, subjKey)
    const yearsSet = new Set<number>();
    const totalByYearSubj = new Map<string, number>();
    const qYearLookup = new Map<string, number>();

    abitSubjects.forEach((s) => {
      const variants = getSubjectExamVariants(store, s.key);
      variants.forEach((v) => {
        if (Number.isFinite(v.year)) yearsSet.add(v.year);
      });
      const qs = getQuestionsForSubject(store, s.key, 'abiturient');
      qs.forEach((q) => {
        if (typeof q.year === 'number' && Number.isFinite(q.year)) {
          yearsSet.add(q.year);
          const yKey = `${q.year}:${s.key}`;
          totalByYearSubj.set(yKey, (totalByYearSubj.get(yKey) || 0) + 1);
          qYearLookup.set(`${s.key}:${q.num}`, q.year);
        }
      });
    });

    // Live recorded year stats (store.abiturientYearStats)
    const liveYearStats = store.abiturientYearStats || {};
    Object.keys(liveYearStats).forEach((yStr) => {
      const yNum = Number(yStr);
      if (Number.isFinite(yNum) && yNum > 0) yearsSet.add(yNum);
    });

    // Fallback aggregate from questionTelemetry for entries not yet in liveYearStats
    const fallbackByYearSubj = new Map<string, SubjectStats>();
    Object.values(store.questionTelemetry || {}).forEach((e) => {
      if (!e || e.track !== 'abiturient') return;
      const resolvedYear =
        typeof e.year === 'number' && Number.isFinite(e.year)
          ? e.year
          : qYearLookup.get(`${e.subjKey}:${e.num}`);
      if (!resolvedYear) return;
      yearsSet.add(resolvedYear);
      const yKey = `${resolvedYear}:${e.subjKey}`;
      const prev = fallbackByYearSubj.get(yKey) || {
        answered: 0,
        correct: 0,
        wrongOrHard: 0,
        totalTimeSec: 0,
      };
      const ans = e.attempts || 0;
      const wrong = e.wrongCount || 0;
      fallbackByYearSubj.set(yKey, {
        answered: prev.answered + ans,
        correct: prev.correct + Math.max(0, ans - wrong),
        wrongOrHard: prev.wrongOrHard + wrong,
        totalTimeSec: prev.totalTimeSec + (e.totalTimeSec || 0),
      });
    });

    const years = Array.from(yearsSet).sort((a, b) => b - a);
    const rows: YearSubjectStatRow[] = [];

    years.forEach((yr) => {
      const yrLive = liveYearStats[String(yr)] || {};
      abitSubjects.forEach((s) => {
        const liveStat = yrLive[s.key];
        const fbStat = fallbackByYearSubj.get(`${yr}:${s.key}`);
        const stat: SubjectStats = liveStat && liveStat.answered > 0
          ? liveStat
          : fbStat || { answered: 0, correct: 0, wrongOrHard: 0, totalTimeSec: 0 };
        const totalInYear = totalByYearSubj.get(`${yr}:${s.key}`) || 0;

        // Include row if the subject has questions for this year OR has recorded practice attempts
        if (totalInYear > 0 || stat.answered > 0) {
          const pct = stat.answered > 0 ? Math.round((stat.correct / stat.answered) * 100) : 0;
          rows.push({
            year: yr,
            subjKey: s.key,
            subjName: subjMap.get(s.key)?.name || s.name,
            color: s.color || '#8b5cf6',
            totalInYear,
            answered: stat.answered,
            correct: stat.correct,
            wrongOrHard: stat.wrongOrHard,
            totalTimeSec: stat.totalTimeSec,
            pct,
          });
        }
      });
    });

    const perYearSummary = years.map((yr) => {
      const yrRows = rows.filter((r) => r.year === yr);
      const answered = yrRows.reduce((acc, r) => acc + r.answered, 0);
      const correct = yrRows.reduce((acc, r) => acc + r.correct, 0);
      const wrongOrHard = yrRows.reduce((acc, r) => acc + r.wrongOrHard, 0);
      const totalTimeSec = yrRows.reduce((acc, r) => acc + r.totalTimeSec, 0);
      const pct = answered > 0 ? Math.round((correct / answered) * 100) : 0;
      return { year: yr, answered, correct, wrongOrHard, totalTimeSec, pct };
    });

    return { years, rows, perYearSummary, abitSubjects };
  }, [store]);

  useEffect(() => {
    const light = isLightTheme(theme);
    const tickColor = light ? '#334155' : '#cbd5e1';
    const gridColor = light ? 'rgba(15, 23, 42, 0.10)' : 'rgba(148, 163, 184, 0.14)';

    if (subjCanvasRef.current) {
      subjChartRef.current?.destroy();
      const labels = allSubjects.map((m) => m.name);
      const colors = allSubjects.map((m) => m.color || '#38bdf8');
      const accuracies = allSubjects.map((m) => {
        const s = store.bySubject[m.key];
        return s && s.answered > 0 ? Math.round((s.correct / s.answered) * 100) : 0;
      });
      const answeredArr = allSubjects.map((m) => store.bySubject[m.key]?.answered || 0);

      subjChartRef.current = new Chart(subjCanvasRef.current, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'სიზუსტე (%)', data: accuracies, backgroundColor: colors, borderRadius: 6 },
            {
              label: 'გაცემული პასუხები',
              data: answeredArr,
              backgroundColor: 'rgba(148,163,184,0.35)',
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          plugins: { legend: { labels: { color: tickColor } } },
          scales: {
            x: { ticks: { color: tickColor }, grid: { color: gridColor } },
            y: { beginAtZero: true, ticks: { color: tickColor }, grid: { color: gridColor } },
          },
        },
      });
    }

    if (dailyCanvasRef.current) {
      dailyChartRef.current?.destroy();
      const days = Object.keys(store.daily).sort().slice(-10);
      const dailyAnswered = days.map((d) => store.daily[d].answered || 0);
      const dailyCorrect = days.map((d) => store.daily[d].correct || 0);

      dailyChartRef.current = new Chart(dailyCanvasRef.current, {
        type: 'line',
        data: {
          labels: days.length ? days : ['დღეს'],
          datasets: [
            {
              label: 'სულ პასუხი',
              data: days.length ? dailyAnswered : [0],
              borderColor: '#38bdf8',
              backgroundColor: 'rgba(56,189,248,0.2)',
              tension: 0.3,
              fill: true,
            },
            {
              label: 'სწორი პასუხი',
              data: days.length ? dailyCorrect : [0],
              borderColor: '#22c55e',
              backgroundColor: 'rgba(34,197,94,0.15)',
              tension: 0.3,
              fill: true,
            },
          ],
        },
        options: {
          responsive: true,
          plugins: { legend: { labels: { color: tickColor } } },
          scales: {
            x: { ticks: { color: tickColor }, grid: { color: gridColor } },
            y: { beginAtZero: true, ticks: { color: tickColor }, grid: { color: gridColor } },
          },
        },
      });
    }

    if (yearCanvasRef.current && abiturientYearBreakdown.years.length > 0) {
      yearChartRef.current?.destroy();
      const displayYears =
        selectedAbitYear === 'ALL'
          ? abiturientYearBreakdown.years.slice(0, 4).reverse()
          : [selectedAbitYear];
      const subjectsWithActivity = abiturientYearBreakdown.abitSubjects.filter((s) =>
        abiturientYearBreakdown.rows.some((r) => r.subjKey === s.key)
      );
      const palette = ['#8b5cf6', '#38bdf8', '#10b981', '#f59e0b'];
      const labels = subjectsWithActivity.map((s) => s.name);
      const datasets = displayYears.map((yr, idx) => ({
        label: `${yr} წელი (%)`,
        data: subjectsWithActivity.map((s) => {
          const match = abiturientYearBreakdown.rows.find(
            (r) => r.year === yr && r.subjKey === s.key
          );
          return match ? match.pct : 0;
        }),
        backgroundColor: palette[idx % palette.length],
        borderRadius: 6,
      }));

      yearChartRef.current = new Chart(yearCanvasRef.current, {
        type: 'bar',
        data: { labels, datasets },
        options: {
          responsive: true,
          plugins: { legend: { labels: { color: tickColor } } },
          scales: {
            x: { ticks: { color: tickColor }, grid: { color: gridColor } },
            y: {
              beginAtZero: true,
              max: 100,
              ticks: { color: tickColor },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    return () => {
      subjChartRef.current?.destroy();
      dailyChartRef.current?.destroy();
      yearChartRef.current?.destroy();
    };
  }, [store, theme, allSubjects, abiturientYearBreakdown, selectedAbitYear, track]);

  const all = store.allTime;
  const pct = all.answered > 0 ? Math.round((all.correct / all.answered) * 100) : 0;
  const avgTime = all.answered > 0 ? (all.totalTimeSec / all.answered).toFixed(2) : '0.00';
  const activeDays = Object.keys(store.daily).length;
  const sortedDays = Object.keys(store.daily).sort().reverse();
  const weakInsights = useMemo(
    () => computeWeakTopicInsights(store, track, allSubjects),
    [store, track, allSubjects]
  );
  const trackBookmarksCount = useMemo(
    () => (store.bookmarkedQuestions || []).filter((k) => k.startsWith(`${track}:`)).length,
    [store.bookmarkedQuestions, track]
  );

  const visibleAbitRows = useMemo(() => {
    const base =
      selectedAbitYear === 'ALL'
        ? abiturientYearBreakdown.rows
        : abiturientYearBreakdown.rows.filter((r) => r.year === selectedAbitYear);
    return base;
  }, [abiturientYearBreakdown.rows, selectedAbitYear]);

  const hasAnyAbitYearAnswers = abiturientYearBreakdown.rows.some((r) => r.answered > 0);
  const showAbitYearSection = track === 'abiturient' || hasAnyAbitYearAnswers;

  return (
    <div id="view-stats" className="card">
      <div className="flex justify-between items-center flex-wrap gap-2.5 mb-3.5">
        <div>
          <h2 className="m-0 text-lg font-extrabold flex items-center gap-2">
            <BarChart3 size={18} strokeWidth={2} style={{ color: 'var(--subj-accent)' }} />
            <span>ყველა დროის ვრცელი სტატისტიკა</span>
          </h2>
          <div className="sub">ინახება ავტომატურად ლოკალურად ბრაუზერში</div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onOpenAchievements && (
            <button
              type="button"
              onClick={onOpenAchievements}
              className="ep-btn !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
              style={{ borderColor: 'var(--subj-accent)', color: 'var(--subj-text)' }}
            >
              <Trophy size={14} strokeWidth={2} />
              <span>მიღწევები</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClearAllStats}
            className="ep-btn inline-flex items-center gap-1.5"
            style={{ borderColor: 'rgba(239,68,68,0.5)', color: 'var(--bad)' }}
          >
            <Trash2 size={14} strokeWidth={2} />
            <span>ყველა სტატისტიკის წაშლა</span>
          </button>
        </div>
      </div>

      <GoalTrackerCard store={store} variant="full" onUpdateGoal={onUpdateGoal} />

      {/* Abiturient Year-by-Year & Subject-by-Subject Statistics */}
      {showAbitYearSection && abiturientYearBreakdown.years.length > 0 && (
        <div
          className="rounded-2xl p-4 my-4 space-y-3.5"
          style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h3 className="m-0 text-sm sm:text-base font-extrabold flex items-center gap-2">
                <GraduationCap size={17} strokeWidth={2} style={{ color: 'var(--subj-accent)' }} />
                <span>აბიტურიენტების სტატისტიკა წლებისა და საგნების მიხედვით</span>
              </h3>
              <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                რომელ წელს რა საგანში რამდენი ქულა და სიზუსტე მიიღე სავარჯიშოებსა და გამოცდებზე
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedAbitYear('ALL')}
                className="ep-btn !py-1 !px-2.5 text-xs font-bold"
                style={
                  selectedAbitYear === 'ALL'
                    ? {
                        background: 'var(--subj-soft)',
                        color: 'var(--subj-text)',
                        borderColor: 'var(--subj-accent)',
                      }
                    : undefined
                }
              >
                ყველა წელი
              </button>
              {abiturientYearBreakdown.years.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedAbitYear(yr)}
                  className="ep-btn !py-1 !px-2.5 text-xs font-bold tabular-nums"
                  style={
                    selectedAbitYear === yr
                      ? {
                          background: 'var(--subj-soft)',
                          color: 'var(--subj-text)',
                          borderColor: 'var(--subj-accent)',
                        }
                      : undefined
                  }
                >
                  {yr}
                </button>
              ))}
            </div>
          </div>

          {/* Per-Year Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {abiturientYearBreakdown.perYearSummary.map((ys) => {
              const isActive = selectedAbitYear === ys.year;
              return (
                <button
                  key={ys.year}
                  type="button"
                  onClick={() => setSelectedAbitYear(isActive ? 'ALL' : ys.year)}
                  className="rounded-xl p-3 text-left cursor-pointer transition-all"
                  style={{
                    background: isActive ? 'var(--subj-soft)' : 'var(--card)',
                    border: `1.5px solid ${isActive ? 'var(--subj-accent)' : 'var(--border)'}`,
                  }}
                >
                  <div className="flex items-center justify-between text-xs font-extrabold tabular-nums">
                    <span>{ys.year} წელი</span>
                    <span
                      style={{
                        color:
                          ys.answered === 0
                            ? 'var(--muted)'
                            : ys.pct >= 75
                            ? 'var(--ok)'
                            : ys.pct >= 50
                            ? 'var(--warn)'
                            : 'var(--bad)',
                      }}
                    >
                      {ys.answered > 0 ? `${ys.pct}%` : '—'}
                    </span>
                  </div>
                  <div className="text-xs mt-1 tabular-nums" style={{ color: 'var(--muted)' }}>
                    სწორი: <strong style={{ color: 'var(--text)' }}>{ys.correct}</strong> / {ys.answered}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Year Comparison Bar Chart */}
          <div
            className="rounded-xl p-3"
            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
          >
            <h4 className="m-0 mb-2 text-xs sm:text-sm font-bold flex items-center gap-1.5">
              <BarChart3 size={15} strokeWidth={2} style={{ color: 'var(--subj-accent)' }} />
              <span>საგნების შედეგები წლების მიხედვით (%)</span>
            </h4>
            <canvas ref={yearCanvasRef} height={160} />
          </div>

          {/* Detailed Year × Subject Table */}
          <div className="table-scroll">
            <table className="ep-table">
              <thead>
                <tr>
                  <th>წელი</th>
                  <th>საგანი</th>
                  <th>ამოხსნილი</th>
                  <th>სწორი</th>
                  <th>შეცდომა / რთული</th>
                  <th>მიღებული შედეგი (%)</th>
                  <th>ჯამური დრო</th>
                </tr>
              </thead>
              <tbody>
                {visibleAbitRows.length > 0 ? (
                  visibleAbitRows.map((row) => (
                    <tr key={`${row.year}-${row.subjKey}`}>
                      <td className="tabular-nums font-extrabold">{row.year}</td>
                      <td>
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full mr-1.5"
                          style={{ background: row.color }}
                        />
                        <strong>{row.subjName}</strong>
                      </td>
                      <td className="tabular-nums">
                        {row.answered}
                        {row.totalInYear > 0 && (
                          <span className="text-xs ml-1" style={{ color: 'var(--muted)' }}>
                            / {row.totalInYear} კითხვა
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums font-bold" style={{ color: 'var(--ok)' }}>
                        {row.correct}
                      </td>
                      <td className="tabular-nums" style={{ color: 'var(--bad)' }}>
                        {row.wrongOrHard}
                      </td>
                      <td className="tabular-nums">
                        {row.answered > 0 ? (
                          <div className="flex items-center gap-2">
                            <span
                              className="font-extrabold"
                              style={{
                                color:
                                  row.pct >= 75
                                    ? 'var(--ok)'
                                    : row.pct >= 50
                                    ? 'var(--warn)'
                                    : 'var(--bad)',
                              }}
                            >
                              {row.pct}%
                            </span>
                            <div
                              className="w-16 h-1.5 rounded-full overflow-hidden hidden sm:block"
                              style={{ background: 'var(--border)' }}
                            >
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${row.pct}%`,
                                  background:
                                    row.pct >= 75
                                      ? 'var(--ok)'
                                      : row.pct >= 50
                                      ? 'var(--warn)'
                                      : 'var(--bad)',
                                }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--muted)' }}>დაუწყებელი</span>
                        )}
                      </td>
                      <td className="tabular-nums">{formatDuration(row.totalTimeSec)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} style={{ color: 'var(--muted)' }}>
                      არჩეულ წელს მონაცემები ჯერ არ არის
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Weak Topics Analytics & Smart Review Planner */}
      <div
        className="rounded-2xl p-4 my-4 space-y-3"
        style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="m-0 text-sm sm:text-base font-extrabold flex items-center gap-2">
              <Brain size={16} strokeWidth={2} style={{ color: 'var(--subj-accent)' }} />
              <span>სუსტი თემების ანალიტიკა და Smart Review</span>
            </h3>
            <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
              {weakInsights.recommendedDailyLabel}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold tabular-nums inline-flex items-center gap-2" style={{ color: 'var(--muted)' }}>
              <span className="inline-flex items-center gap-1">
                <Star size={12} strokeWidth={2} style={{ color: 'var(--warn)' }} />
                რჩეული: {trackBookmarksCount}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock size={12} strokeWidth={2} style={{ color: 'var(--subj-accent)' }} />
                ფოკუსი: {store.pomodoroStats?.totalFocusMinutes || 0} წთ
              </span>
            </span>
            {onStartSmartReview && weakInsights.clusters.length > 0 && (
              <button
                type="button"
                onClick={() => onStartSmartReview(weakInsights.clusters[0].subjKey, weakInsights.clusters[0].topic)}
                className="ep-btn primary ep-oct-btn !py-1.5 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Zap size={13} strokeWidth={2} />
                <span>Smart Review დაწყება</span>
              </button>
            )}
          </div>
        </div>

        {weakInsights.clusters.length === 0 ? (
          <div className="text-xs rounded-xl p-3" style={{ background: 'var(--card)', color: 'var(--muted)' }}>
            ამ მიმართულებაში შეცდომები ჯერ არ დაგროვებულა — ამოხსენი ტესტები და სისტემა ავტომატურად დააჯგუფებს რთულ თემებს გასამეორებლად.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {weakInsights.clusters.slice(0, 6).map((c) => (
              <div
                key={`${c.subjKey}:${c.topic}`}
                className="rounded-xl p-3 flex items-center justify-between gap-2"
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--border)',
                  borderTop: `3px solid ${c.color}`,
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-[13px] font-extrabold truncate">
                    {c.subjName} · {c.topic}
                  </div>
                  <div className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--muted)' }}>
                    სიზუსტე: <strong style={{ color: c.accuracyPct < 60 ? 'var(--bad)' : 'var(--warn)' }}>{c.accuracyPct}%</strong> · შეცდომა: {c.wrongCount} · საშ. {c.avgTimeSec} წმ
                  </div>
                </div>
                {onStartSmartReview && (
                  <button
                    type="button"
                    onClick={() => onStartSmartReview(c.subjKey, c.topic)}
                    className="ep-btn !py-1.5 !px-2.5 text-xs font-bold shrink-0"
                  >
                    გამეორება
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="stats-grid-big">
        <div className="big-stat">
          <div className="num">{all.answered}</div>
          <div className="lbl">სულ გაცემული პასუხი</div>
        </div>
        <div className="big-stat">
          <div className="num" style={{ color: 'var(--ok)' }}>
            {all.correct}
          </div>
          <div className="lbl">სულ სწორი პასუხი</div>
        </div>
        <div className="big-stat">
          <div className="num" style={{ color: 'var(--bad)' }}>
            {all.wrongOrHard}
          </div>
          <div className="lbl">არასწორი / რთული</div>
        </div>
        <div className="big-stat">
          <div className="num">{pct}%</div>
          <div className="lbl">საერთო სიზუსტე</div>
        </div>
        <div className="big-stat">
          <div className="num">{avgTime} წმ</div>
          <div className="lbl">საშუალო პასუხის დრო</div>
        </div>
        <div className="big-stat">
          <div className="num">{formatDuration(all.totalTimeSec)}</div>
          <div className="lbl">ჯამური ნამეცადინევი დრო</div>
        </div>
        <div className="big-stat">
          <div className="num">{activeDays}</div>
          <div className="lbl">აქტიური დღეების რაოდენობა</div>
        </div>
      </div>

      <div className="charts-grid">
        <div className="chart-card">
          <h3 className="m-0 mb-2.5 text-base font-bold flex items-center gap-2">
            <TrendingUp size={16} strokeWidth={2} style={{ color: 'var(--subj-accent)' }} />
            <span>სიზუსტე და პასუხები საგნების მიხედვით</span>
          </h3>
          <canvas ref={subjCanvasRef} height={220} />
        </div>
        <div className="chart-card">
          <h3 className="m-0 mb-2.5 text-base font-bold flex items-center gap-2">
            <CalendarDays size={16} strokeWidth={2} style={{ color: 'var(--subj-accent)' }} />
            <span>აქტივობა დღეების მიხედვით</span>
          </h3>
          <canvas ref={dailyCanvasRef} height={220} />
        </div>
      </div>

      <h3 className="mt-3.5 mb-1.5 text-base font-bold">საგნების მიხედვით დეტალურად</h3>
      <div className="table-scroll">
        <table className="ep-table">
          <thead>
            <tr>
              <th>საგანი</th>
              <th>პასუხები</th>
              <th>სწორი</th>
              <th>არასწორი / რთული</th>
              <th>სიზუსტე</th>
              <th>საშ. დრო (წმ)</th>
              <th>ჯამური დრო</th>
            </tr>
          </thead>
          <tbody>
            {allSubjects.map((m) => {
              const s = store.bySubject[m.key] || {
                answered: 0,
                correct: 0,
                wrongOrHard: 0,
                totalTimeSec: 0,
              };
              const spct = s.answered > 0 ? Math.round((s.correct / s.answered) * 100) : 0;
              const savg = s.answered > 0 ? (s.totalTimeSec / s.answered).toFixed(2) : '0.00';
              return (
                <tr key={m.key}>
                  <td>
                    <span
                      className="inline-block w-2.5 h-2.5 rounded-full mr-1.5"
                      style={{ background: m.color }}
                    />
                    <strong>{m.name}</strong>
                  </td>
                  <td>{s.answered}</td>
                  <td style={{ color: 'var(--ok)' }}>{s.correct}</td>
                  <td style={{ color: 'var(--bad)' }}>{s.wrongOrHard}</td>
                  <td>{spct}%</td>
                  <td>{savg} წმ</td>
                  <td>{formatDuration(s.totalTimeSec)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3 className="mt-4 mb-1.5 text-base font-bold">აქტიური დღეების ისტორია</h3>
      <div className="table-scroll">
        <table className="ep-table">
          <thead>
            <tr>
              <th>თარიღი</th>
              <th>გაცემული პასუხი</th>
              <th>სწორი</th>
              <th>ნამეცადინევი დრო</th>
            </tr>
          </thead>
          <tbody>
            {sortedDays.length > 0 ? (
              sortedDays.map((day) => {
                const d = store.daily[day];
                return (
                  <tr key={day}>
                    <td>
                      <strong>{day}</strong>
                    </td>
                    <td>{d.answered}</td>
                    <td style={{ color: 'var(--ok)' }}>{d.correct}</td>
                    <td>{formatDuration(d.timeSec)}</td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={4} style={{ color: 'var(--muted)' }}>
                  ჯერ ჩანაწერები არ არის
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};


import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import {
  Anchor,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  FolderOpen,
  GitBranch,
  GraduationCap,
  Layers,
  LogIn,
  Mail,
  Moon,
  Palette,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Swords,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import dlAmbientBackdrop from '../assets/images/dl_ambient_backdrop_1796319955760.jpg';
import type { MainView, SiteConfig, TrackMode, UniversityInfo } from '../types';

interface WelcomeLandingProps {
  siteVersion: string;
  siteConfig?: SiteConfig;
  isAdmin: boolean;
  isAuthenticated: boolean;
  userName?: string;
  isLightTheme: boolean;
  disable3d?: boolean;
  universities: UniversityInfo[];
  totalSubjectsCount: number;
  totalQuestionsCount: number;
  onToggleTheme: () => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onEnterPlatform: (opts?: { track?: TrackMode; view?: MainView }) => void;
  onUpdateSiteVersion?: (nextVersion: string) => Promise<void> | void;
}

interface PreviewSample {
  id: TrackMode;
  tabLabel: string;
  kicker: string;
  subjectLabel: string;
  question: string;
  options: string[];
  correctIdx: number;
  explanation: string;
  ctaLabel: string;
  targetView: MainView;
  tint: string;
  icon: React.ReactNode;
}

const TRACK_PREVIEWS: PreviewSample[] = [
  {
    id: 'abiturient',
    tabLabel: 'აბიტურიენტები (NAEC)',
    kicker: 'ეროვნული გამოცდების ტესტი · 2026 ვარიანტი I',
    subjectLabel: 'მათემატიკა',
    question:
      'რისი ტოლია f(x) = x² − 6x + 11 კვადრატული ფუნქციის უმცირესი მნიშვნელობა?',
    options: ['1', '2', '3', '11'],
    correctIdx: 1,
    explanation:
      'x² − 6x + 11 = (x − 3)² + 2. რადგან (x − 3)² ≥ 0, ფუნქცია უმცირეს მნიშვნელობას აღწევს x = 3 წერტილში და იგი 2-ის ტოლია.',
    ctaLabel: 'აბიტურიენტების პორტალი',
    targetView: 'quiz',
    tint: '#f59e0b',
    icon: <BookOpen size={15} />,
  },
  {
    id: 'bssa',
    tabLabel: 'ბსსა სტუდენტები',
    kicker: 'საზღვაო აკადემია · საბაზისო ტესტი',
    subjectLabel: 'საზღვაო ინგლისური და ნავიგაცია',
    question:
      'რა ეწოდება საზღვაო რადიოკომუნიკაციაში სიგნალს, რომელიც მიუთითებს გემის გადაუდებელ უსაფრთხოების საფრთხეზე (არა სიცოცხლის უშუალო საფრთხეზე)?',
    options: ['MAYDAY', 'PAN-PAN', 'SECURITE', 'ALL SHIPS'],
    correctIdx: 1,
    explanation:
      'PAN-PAN გამოიყენება სასწრაფო (Urgency) სიტუაციებში, როცა დახმარება საჭიროა, მაგრამ უშუალო დაღუპვის საფრთხე (MAYDAY) არ დგას.',
    ctaLabel: 'ბსსა კაბინეტში შესვლა',
    targetView: 'dashboard',
    tint: '#22e574',
    icon: <Anchor size={15} />,
  },
  {
    id: 'personal',
    tabLabel: 'პირადი სივრცე & AI',
    kicker: 'PDF კონსპექტიდან გენერირებული ქვიზი',
    subjectLabel: 'პერსონალური დასტა · SM-2 + AI',
    question:
      'ინტერვალური გამეორების (SM-2) ალგორითმში რა ხდება მაშინ, როცა რთულ ბარათს ზუსტად და სწრაფად პასუხობ?',
    options: [
      'ბარათი სამუდამოდ იშლება სისტემიდან',
      'შემდეგი გამეორების ინტერვალი ექსპონენციალურად იზრდება სირთულის კოეფიციენტის მიხედვით',
      'ბარათი მეორდება ყოველ 5 წუთში შეუზღუდავად',
      'ქულები ავტომატურად ნულდება დღის ბოლოს',
    ],
    correctIdx: 1,
    explanation:
      'SM-2 ზრდის ინტერვალს სირთულის ფაქტორით (EF), რათა დრო მხოლოდ სუსტ და დასამახსოვრებელ საკითხებზე დახარჯო.',
    ctaLabel: 'საკუთარი კრებულის შექმნა',
    targetView: 'personal_builder',
    tint: '#38bdf8',
    icon: <FolderOpen size={15} />,
  },
];

const YEARLY_ANALYTICS_SNAPSHOT = [
  {
    year: '2024',
    accuracy: 84,
    subjects: [
      { label: 'მათემატიკა · ვარ. II', score: 82 },
      { label: 'ინგლისური · ვარ. I', score: 91 },
      { label: 'ქართული · ვარ. III', score: 79 },
    ],
    weakTopic: 'პარამეტრული განტოლებები',
    weakPct: 54,
  },
  {
    year: '2025',
    accuracy: 89,
    subjects: [
      { label: 'მათემატიკა · ვარ. I', score: 88 },
      { label: 'ინგლისური · ვარ. II', score: 94 },
      { label: 'ფიზიკა · ოპტიკა', score: 85 },
    ],
    weakTopic: 'გემის სტაბილურობა და ტრიგონომეტრია',
    weakPct: 62,
  },
  {
    year: '2026',
    accuracy: 94,
    subjects: [
      { label: 'მათემატიკა · 2026 ვარ. I', score: 95 },
      { label: 'საზღვაო ინგლისური', score: 96 },
      { label: 'ინფორმაციული ტექნოლოგიები', score: 91 },
    ],
    weakTopic: 'სივრცითი გეომეტრია (3D)',
    weakPct: 71,
  },
];

const HERO_HUD_TABS = ['quiz', 'tree', 'notes', 'focus'] as const;

export const WelcomeLanding: React.FC<WelcomeLandingProps> = ({
  siteVersion,
  siteConfig,
  isAdmin,
  isAuthenticated,
  userName,
  isLightTheme,
  disable3d = false,
  universities,
  totalSubjectsCount,
  totalQuestionsCount,
  onToggleTheme,
  onOpenAuth,
  onEnterPlatform,
  onUpdateSiteVersion,
}) => {
  const prefersReduced = useReducedMotion();
  const flatMode = Boolean(prefersReduced || disable3d);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 26,
    restDelta: 0.001,
  });

  const [activeTrackIdx, setActiveTrackIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  // Interactive 3D Hero Pop-Out State + 2-second Auto-Slide
  const [heroHudTab, setHeroHudTab] = useState<'quiz' | 'tree' | 'notes' | 'focus'>('quiz');
  const [heroHudPaused, setHeroHudPaused] = useState<boolean>(false);
  const [heroAccentPreview, setHeroAccentPreview] = useState<string>('#f59e0b');
  const [heroCardFlipped, setHeroCardFlipped] = useState<boolean>(false);
  const [heroHoverTilt, setHeroHoverTilt] = useState<{ rx: number; ry: number }>({
    rx: 2.5,
    ry: -4.5,
  });
  const heroTiltRafRef = useRef<number>(0);
  const heroLastPointerRef = useRef<{ nx: number; ny: number } | null>(null);

  // Interactive Analytics 3D Pop-Out State
  const [selectedYearIdx, setSelectedYearIdx] = useState<number>(2);

  // Interactive University Pop-Out State
  const [selectedUniIdx, setSelectedUniIdx] = useState<number>(0);

  const [editingVersion, setEditingVersion] = useState(false);
  const [versionDraft, setVersionDraft] = useState(siteVersion || '2.0');
  const [savingVersion, setSavingVersion] = useState(false);

  // Auto-cycle Hero HUD showcase slides every 2 seconds (pauses smoothly on hover/focus)
  useEffect(() => {
    if (prefersReduced || heroHudPaused) return;
    const timer = window.setInterval(() => {
      setHeroHudTab((prev) => {
        const idx = HERO_HUD_TABS.indexOf(prev);
        return HERO_HUD_TABS[(idx + 1) % HERO_HUD_TABS.length];
      });
    }, 2000);
    return () => window.clearInterval(timer);
  }, [prefersReduced, heroHudPaused]);

  useEffect(() => {
    return () => {
      if (heroTiltRafRef.current) {
        window.cancelAnimationFrame(heroTiltRafRef.current);
      }
    };
  }, []);

  const activePreview = TRACK_PREVIEWS[activeTrackIdx] || TRACK_PREVIEWS[0];
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === activePreview.correctIdx;
  const activeAnalytics = YEARLY_ANALYTICS_SNAPSHOT[selectedYearIdx] || YEARLY_ANALYTICS_SNAPSHOT[2];
  const featuredUnis = universities.slice(0, 3);
  const activePopUni = featuredUnis[selectedUniIdx] || featuredUnis[0];

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const handleSaveVersion = async () => {
    const clean = versionDraft.trim();
    if (!clean || !onUpdateSiteVersion) return;
    setSavingVersion(true);
    try {
      await onUpdateSiteVersion(clean);
      setEditingVersion(false);
    } finally {
      setSavingVersion(false);
    }
  };

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (flatMode || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    heroLastPointerRef.current = {
      nx: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      ny: ((e.clientY - rect.top) / rect.height) * 2 - 1,
    };
    if (!heroTiltRafRef.current) {
      heroTiltRafRef.current = window.requestAnimationFrame(() => {
        heroTiltRafRef.current = 0;
        const pos = heroLastPointerRef.current;
        if (!pos) return;
        setHeroHoverTilt({
          rx: Number((2.5 - pos.ny * 3.8).toFixed(2)),
          ry: Number((-4.5 + pos.nx * 5).toFixed(2)),
        });
      });
    }
  };

  const handleHeroPointerLeave = () => {
    setHeroHudPaused(false);
    if (flatMode) return;
    setHeroHoverTilt({ rx: 2.5, ry: -4.5 });
  };

  const fadeProps = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 16 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.14 },
          transition: { duration: 0.42, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <div
      className="min-h-screen w-full relative overflow-x-clip"
      style={{ background: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Shared Atmospheric Backdrop Layer (Single GPU-cached plane) */}
      <div
        className="dl-backdrop-layer"
        aria-hidden="true"
        style={{ backgroundImage: `url(${dlAmbientBackdrop})` }}
      />
      <div className="dl-backdrop-vignette" aria-hidden="true" />

      {/* Top hairline scroll progress bar */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[3px] z-50 origin-left pointer-events-none"
        style={{
          scaleX: smoothProgress,
          background: 'var(--subj-accent)',
        }}
      />

      {/* 3-Zone Top Navigation Contract */}
      <header
        className="sticky top-0 z-40 w-full backdrop-blur-md"
        style={{
          background: isLightTheme ? 'rgba(246, 246, 243, 0.90)' : 'rgba(13, 15, 20, 0.88)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div className="max-w-[1220px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 md:gap-8">
          {/* Zone 1: Single-line Wordmark (truncates safely on narrow mobile) */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' })}
            className="flex items-center gap-2.5 min-w-0 flex-1 md:flex-none bg-transparent border-0 p-0 cursor-pointer text-left"
            style={{ color: 'var(--text)' }}
          >
            <GraduationCap size={20} className="shrink-0" style={{ color: 'var(--subj-accent)' }} />
            <span className="font-bold text-sm sm:text-base tracking-tight truncate">
              {siteConfig?.brandTitle || 'ერთიანი საგამოცდო პლატფორმა'}
            </span>
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="მთავარი სექციები"
            className="hidden md:flex items-center gap-7 text-sm font-semibold"
          >
            <button
              type="button"
              onClick={() => scrollToSection('welcome-preview')}
              className="bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:text-[var(--subj-text)] hover:underline underline-offset-8"
              style={{ color: 'var(--muted)' }}
            >
              ინტერაქტივი
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('welcome-tracks')}
              className="bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:text-[var(--subj-text)] hover:underline underline-offset-8"
              style={{ color: 'var(--muted)' }}
            >
              მიმართულებები
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('welcome-capabilities')}
              className="bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:text-[var(--subj-text)] hover:underline underline-offset-8"
              style={{ color: 'var(--muted)' }}
            >
              შესაძლებლობები
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('welcome-universities')}
              className="bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:text-[var(--subj-text)] hover:underline underline-offset-8"
              style={{ color: 'var(--muted)' }}
            >
              უნივერსიტეტები
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => (isAuthenticated ? onEnterPlatform() : onOpenAuth('signup'))}
              className="ep-btn primary ep-oct-btn !py-2 !px-4 sm:!px-5 !text-xs sm:!text-sm font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>{isAuthenticated ? 'კაბინეტი' : 'დაწყება'}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* Relative Foreground Content over Atmospheric Layer */}
      <div className="relative z-10">
        {/* Hero Band with 3D Pop-Out Live Site Frame */}
        <section
          className="w-full"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 pb-16 sm:pt-14 sm:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Copy & Entry */}
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5 flex flex-col justify-between space-y-7"
              >
                <div className="space-y-5">
                  <div
                    className="text-sm font-semibold inline-flex items-center gap-2"
                    style={{ color: 'var(--subj-text)' }}
                  >
                    <ShieldCheck size={17} />
                    <span>
                      {siteConfig?.textOverrides?.hero_kicker || 'აკადემიური და საგამოცდო პორტალი'}
                    </span>
                  </div>

                  <h1
                    className="m-0 font-extrabold tracking-tight leading-[1.18]"
                    style={{
                      fontSize: 'clamp(2.1rem, 4vw, 3.35rem)',
                      textWrap: 'balance',
                    }}
                  >
                    {siteConfig?.welcomeHeadline &&
                    siteConfig.welcomeHeadline !== 'აკადემიური მზადების ერთიანი სივრცე' ? (
                      siteConfig.welcomeHeadline
                    ) : (
                      <>
                        <span>მოემზადე </span>
                        <span
                          className="inline-block"
                          style={{
                            color: heroAccentPreview,
                            textShadow: isLightTheme
                              ? 'none'
                              : `0 0 28px color-mix(in srgb, ${heroAccentPreview} 35%, transparent)`,
                          }}
                        >
                          ეროვნული და საუნივერსიტეტო
                        </span>
                        <span> გამოცდებისთვის ერთ სივრცეში</span>
                      </>
                    )}
                  </h1>

                  <p
                    className="m-0 text-base sm:text-lg leading-relaxed max-w-xl"
                    style={{ color: 'var(--muted)' }}
                  >
                    {siteConfig?.welcomeSubheadline ||
                      'ტესტები წლებისა და ვარიანტების მიხედვით, ფორმულების ეტაპები, Google Drive კონსპექტები, ფოკუს რეჟიმი და 7 ფერადი თემის არჩევანი.'}
                  </p>

                  {/* Auth + Enlarged Octagonal Guest Entry Controls */}
                  <div className="pt-2 flex flex-wrap items-center gap-3.5">
                    {isAuthenticated ? (
                      <button
                        type="button"
                        onClick={() => onEnterPlatform()}
                        className="ep-btn primary ep-oct-btn !py-3.5 !px-7 !text-sm sm:!text-base font-extrabold inline-flex items-center gap-2"
                      >
                        <span>გაგრძელება ({userName || 'კაბინეტი'})</span>
                        <ArrowRight size={18} />
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenAuth('signup')}
                          className="ep-btn primary ep-oct-btn !py-3 !px-6 !text-sm sm:!text-base font-extrabold inline-flex items-center gap-2"
                        >
                          <UserPlus size={17} />
                          <span>რეგისტრაცია</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenAuth('login')}
                          className="ep-btn ep-oct-btn !py-3 !px-5 !text-sm sm:!text-base font-bold inline-flex items-center gap-2"
                        >
                          <LogIn size={17} />
                          <span>შესვლა (Google / GitHub)</span>
                        </button>

                        <span
                          className="ep-oct-shell"
                          style={
                            {
                              '--oct-border': heroAccentPreview,
                              '--oct-fill': isLightTheme
                                ? 'color-mix(in srgb, var(--card) 92%, transparent)'
                                : 'rgba(22, 26, 34, 0.92)',
                              '--oct-text': isLightTheme ? 'var(--text)' : '#f8fafc',
                            } as React.CSSProperties
                          }
                        >
                          <button
                            type="button"
                            onClick={() => onEnterPlatform()}
                            className="ep-oct-shell-inner px-7 py-3.5 text-base sm:text-lg font-extrabold cursor-pointer whitespace-nowrap"
                          >
                            <span>სტუმრად შესვლა</span>
                            <ArrowRight size={19} style={{ color: heroAccentPreview }} />
                          </button>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Quantified Platform KPI Strip + Clean Charter Metadata */}
                <div
                  className="pt-6 space-y-4 max-w-xl"
                  style={{ borderTop: '1px solid var(--border)' }}
                >
                  <div className="grid grid-cols-3 gap-4 sm:gap-6">
                    <div>
                      <div className="font-mono text-2xl sm:text-4xl font-extrabold tabular-nums">
                        {totalSubjectsCount}+
                      </div>
                      <div className="text-xs sm:text-sm font-semibold mt-1" style={{ color: 'var(--muted)' }}>
                        აქტიური საგანი
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-2xl sm:text-4xl font-extrabold tabular-nums">
                        {totalQuestionsCount}+
                      </div>
                      <div className="text-xs sm:text-sm font-semibold mt-1" style={{ color: 'var(--muted)' }}>
                        სავარჯიშო კითხვა
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-2xl sm:text-4xl font-extrabold tabular-nums">
                        {universities.length}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold mt-1" style={{ color: 'var(--muted)' }}>
                        უნივერსიტეტი
                      </div>
                    </div>
                  </div>

                  <div
                    className="text-xs sm:text-sm font-semibold flex flex-wrap items-center gap-x-2.5 gap-y-1.5 leading-relaxed"
                    style={{ color: 'var(--muted)' }}
                  >
                    <span>NAEC სტანდარტი</span>
                    <span aria-hidden="true">·</span>
                    <span>ფოკუს რეჟიმი</span>
                    <span aria-hidden="true">·</span>
                    <span>7 თემა და ფერების არჩევა</span>
                    <span aria-hidden="true">·</span>
                    <span>240 ECTS კატალოგი</span>
                  </div>
                </div>
              </motion.div>

              {/* Right: Stretched Interactive 3D Pop-Out HUD Showcase (Auto-slides every 2s) */}
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 20, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-7 relative pt-2 sm:pt-14 pb-2 sm:pb-32 px-0 sm:px-3"
                onPointerEnter={() => setHeroHudPaused(true)}
                onPointerMove={handleHeroPointerMove}
                onPointerLeave={handleHeroPointerLeave}
                onFocusCapture={() => setHeroHudPaused(true)}
                onBlurCapture={() => setHeroHudPaused(false)}
                style={{ perspective: flatMode ? 'none' : '1250px' }}
              >
                {/* 3D Rotated Stage */}
                <div
                  className="relative w-full transition-transform duration-300 ease-out"
                  style={{
                    transformStyle: flatMode ? 'flat' : 'preserve-3d',
                    transform: flatMode
                      ? 'none'
                      : `rotateX(${heroHoverTilt.rx}deg) rotateY(${heroHoverTilt.ry}deg)`,
                  }}
                >
                  {/* Base Frosted HUD Frame (Exact match to app workspace) */}
                  <div
                    className="relative rounded-xl overflow-hidden shadow-2xl"
                    style={{
                      background: isLightTheme ? 'rgba(255, 255, 255, 0.97)' : 'rgba(18, 21, 27, 0.94)',
                      border: '1px solid var(--dl-border-strong)',
                    }}
                  >
                    {/* Stepped Top Track Rim */}
                    <div
                      className="px-4 pt-3 flex items-end justify-between gap-2 overflow-x-auto nice-scroll"
                      style={{
                        background: isLightTheme ? 'var(--card-2)' : 'rgba(10, 12, 16, 0.75)',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      <div className="flex items-end gap-1.5">
                        <span className="dl-track-tab active" style={{ ['--track-tint' as string]: heroAccentPreview }}>
                          აბიტურ.
                        </span>
                        <span className="dl-track-tab" style={{ ['--track-tint' as string]: '#22e574' }}>
                          ბსსა
                        </span>
                        <span className="dl-track-tab" style={{ ['--track-tint' as string]: '#38bdf8' }}>
                          პირადი
                        </span>
                      </div>
                    </div>

                    {/* Primary Nav Strip with crisp top/bottom active lines */}
                    <div
                      className="px-4 flex items-center gap-2 sm:gap-4 overflow-x-auto nice-scroll"
                      style={{
                        background: isLightTheme ? 'var(--card)' : 'var(--dl-header-bg)',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      {[
                        { id: 'quiz' as const, label: 'ტესტები' },
                        { id: 'tree' as const, label: 'ცოდნის ხე' },
                        { id: 'notes' as const, label: 'კონსპექტები' },
                        { id: 'focus' as const, label: 'ფოკუსი და ფერები' },
                      ].map((t) => {
                        const isAct = heroHudTab === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setHeroHudTab(t.id)}
                            className={`dl-nav-btn !py-3 !px-3 !text-xs sm:!text-sm ${isAct ? 'active' : ''}`}
                            style={{
                              borderTopColor: isAct ? heroAccentPreview : 'transparent',
                              borderBottomColor: isAct ? heroAccentPreview : 'transparent',
                              color: isAct ? heroAccentPreview : undefined,
                            }}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Enlarged Inner Screen Content with generous bottom buffer (sm:pb-24) so 3D pop-outs never cover text */}
                    <div className="p-5 sm:p-7 sm:pb-24 min-h-[370px] sm:min-h-[430px] flex flex-col justify-between gap-4">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={heroHudTab}
                          initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                          className="flex-1 flex flex-col justify-between gap-4"
                        >
                      {heroHudTab === 'quiz' && (
                        <>
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                              <span style={{ color: heroAccentPreview }}>მათემატიკა · 2026 ვარიანტი I</span>
                              <span className="font-mono tabular-nums">14 / 30</span>
                            </div>
                            <div className="h-2 w-full rounded-full overflow-hidden" style={{ background: 'var(--card-2)' }}>
                              <div className="h-full rounded-full transition-colors" style={{ width: '48%', background: heroAccentPreview }} />
                            </div>
                            <div className="text-sm sm:text-base font-bold leading-relaxed pt-1">
                              იპოვეთ წრფეებს y = 2x + 1 და y = −x + 7 შორის გადაკვეთის წერტილის კოორდინატები:
                            </div>
                          </div>

                          <div className="space-y-2">
                            {[
                              { letter: 'ა', text: '(1 ; 3)', ok: false },
                              { letter: 'ბ', text: '(2 ; 5)', ok: true },
                              { letter: 'გ', text: '(3 ; 4)', ok: false },
                            ].map((opt) => (
                              <div
                                key={opt.letter}
                                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm"
                                style={{
                                  background: opt.ok ? 'var(--ok-bg)' : 'var(--card-2)',
                                  border: `1px solid ${opt.ok ? 'var(--ok)' : 'var(--border)'}`,
                                }}
                              >
                                <span
                                  className="w-6 h-6 rounded flex items-center justify-center font-mono text-xs font-bold shrink-0"
                                  style={{
                                    background: opt.ok ? 'var(--ok)' : 'var(--card)',
                                    color: opt.ok ? '#0e1012' : 'var(--text)',
                                  }}
                                >
                                  {opt.letter}
                                </span>
                                <span className="font-semibold">{opt.text}</span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}

                      {heroHudTab === 'tree' && (
                        <div className="space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold">
                            <span style={{ color: heroAccentPreview }}>ცოდნის ხე · თემების დაუფლება</span>
                            <span className="font-mono tabular-nums" style={{ color: 'var(--ok)' }}>4/5 გახსნილი</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {[
                              { name: 'ალგებრული გამოსახულებები', pct: 96, color: 'var(--ok)' },
                              { name: 'კვადრატული ფუნქციები', pct: 88, color: heroAccentPreview },
                              { name: 'ტრიგონომეტრია', pct: 74, color: heroAccentPreview },
                              { name: 'სტერეომეტრია 3D', pct: 58, color: '#38bdf8' },
                            ].map((node) => (
                              <div
                                key={node.name}
                                className="p-3 rounded-lg space-y-2"
                                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                              >
                                <div className="text-xs sm:text-sm font-bold leading-snug">{node.name}</div>
                                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--card)' }}>
                                  <div className="h-full rounded-full" style={{ width: `${node.pct}%`, background: node.color }} />
                                </div>
                                <div className="font-mono text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                                  {node.pct}% სიზუსტე
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {heroHudTab === 'notes' && (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold">
                            <span style={{ color: '#38bdf8' }}>Google Drive · PDF კონსპექტები</span>
                            <span className="font-mono tabular-nums" style={{ color: 'var(--muted)' }}>სინქრონიზებულია</span>
                          </div>
                          {[
                            { title: 'საზღვაო ნავიგაცია — COLREG წესები.pdf', size: '3.4 MB' },
                            { title: 'მათემატიკა — ლოგარითმული ფორმულები.pdf', size: '1.8 MB' },
                            { title: 'ქართული — არგუმენტირებული ესეს სქემა.pdf', size: '1.1 MB' },
                          ].map((doc) => (
                            <div
                              key={doc.title}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm"
                              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                            >
                              <span className="font-semibold truncate">{doc.title}</span>
                              <span className="font-mono text-xs shrink-0" style={{ color: 'var(--muted)' }}>
                                {doc.size}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {heroHudTab === 'focus' && (
                        <div className="space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold">
                            <span className="inline-flex items-center gap-1.5" style={{ color: heroAccentPreview }}>
                              <Eye size={15} />
                              <span>ფოკუს რეჟიმი და 7 ფერადი თემა</span>
                            </span>
                            <button
                              type="button"
                              onClick={onToggleTheme}
                              className="ep-btn !py-1 !px-2.5 !text-xs inline-flex items-center gap-1.5 min-h-[30px]"
                            >
                              {isLightTheme ? <Moon size={13} /> : <Sun size={13} />}
                              <span>{isLightTheme ? 'ღამის თემა' : 'დღის თემა'}</span>
                            </button>
                          </div>

                          <div
                            className="p-3.5 rounded-lg space-y-1.5"
                            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                          >
                            <div className="text-sm font-bold flex items-center justify-between gap-2">
                              <span>ფოკუს რეჟიმი (F ღილაკით)</span>
                              <span className="font-mono text-xs font-bold" style={{ color: 'var(--ok)' }}>ჩართულია</span>
                            </div>
                            <p className="m-0 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                              მალავს გვერდით მენიუს და ტოვებს მხოლოდ აქტიურ ტესტს, კონსპექტსა და Pomodoro ტაიმერს.
                            </p>
                          </div>

                          <div
                            className="p-3.5 rounded-lg space-y-2.5"
                            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                          >
                            <div className="text-xs sm:text-sm font-bold flex items-center gap-1.5">
                              <Palette size={14} style={{ color: heroAccentPreview }} />
                              <span>აირჩიე აქცენტის ფერი და თემა (7 ვარიანტი):</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5">
                              {[
                                { hex: '#f59e0b', label: 'ქარვისფერი' },
                                { hex: '#22e574', label: 'ზურმუხტი' },
                                { hex: '#38bdf8', label: 'ცისფერი' },
                                { hex: '#a855f7', label: 'იისფერი' },
                                { hex: '#ef4444', label: 'ალისფერი' },
                              ].map((sw) => {
                                const selected = heroAccentPreview === sw.hex;
                                return (
                                  <button
                                    key={sw.hex}
                                    type="button"
                                    onClick={() => setHeroAccentPreview(sw.hex)}
                                    title={sw.label}
                                    aria-label={sw.label}
                                    className="w-7 h-7 rounded-full cursor-pointer transition-transform"
                                    style={{
                                      background: sw.hex,
                                      border: selected ? '2px solid var(--text)' : '2px solid transparent',
                                      transform: selected ? 'scale(1.12)' : 'scale(1)',
                                    }}
                                  />
                                );
                              })}
                              <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                                Midnight · Nord · OLED · Warm Paper
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                        </motion.div>
                      </AnimatePresence>

                      <div
                        className="pt-3 flex flex-wrap items-center justify-end gap-2 text-xs sm:text-sm"
                        style={{ borderTop: '1px solid var(--border)', color: 'var(--muted)' }}
                      >
                        <button
                          type="button"
                          onClick={() => onEnterPlatform({ view: 'dashboard' })}
                          className="font-bold bg-transparent border-0 p-0 cursor-pointer hover:underline inline-flex items-center gap-1"
                          style={{ color: heroAccentPreview }}
                        >
                          <span>კაბინეტში შესვლა</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* POP-OUT #1 (Desktop): Floats cleanly ABOVE the top-right rim so zero text overlaps */}
                  <div
                    className="hidden sm:flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl shadow-2xl absolute -top-8 right-3 z-20"
                    style={{
                      background: isLightTheme ? 'rgba(255, 255, 255, 0.98)' : 'rgba(24, 28, 36, 0.96)',
                      border: `1px solid ${heroAccentPreview}`,
                      transform: flatMode ? 'none' : 'translateZ(46px)',
                      boxShadow: isLightTheme
                        ? '0 14px 32px rgba(15, 23, 42, 0.14)'
                        : '0 20px 42px rgba(0, 0, 0, 0.55)',
                    }}
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: `color-mix(in srgb, ${heroAccentPreview} 18%, transparent)`, color: heroAccentPreview }}
                    >
                      <Clock size={16} />
                    </div>
                    <div className="leading-snug">
                      <div className="font-mono text-xs font-extrabold tabular-nums">25:00 ფოკუს რეჟიმი</div>
                      <div className="font-mono text-xs font-bold flex items-center gap-1 tabular-nums" style={{ color: heroAccentPreview }}>
                        <Flame size={12} />
                        <span>1,240 XP</span>
                      </div>
                    </div>
                  </div>

                  {/* POP-OUT #2 (Desktop): Floats BELOW the bottom-left frame edge into clear gutter */}
                  <div
                    className="hidden sm:flex items-center gap-2 px-3.5 py-2.5 rounded-xl shadow-2xl absolute -bottom-8 left-3 z-20"
                    style={{
                      background: isLightTheme ? 'rgba(255, 255, 255, 0.98)' : 'rgba(20, 26, 24, 0.96)',
                      border: '1px solid var(--ok)',
                      transform: flatMode ? 'none' : 'translateZ(42px)',
                      boxShadow: isLightTheme
                        ? '0 14px 32px rgba(15, 23, 42, 0.14)'
                        : '0 18px 38px rgba(0, 0, 0, 0.5)',
                    }}
                  >
                    <CheckCircle2 size={16} style={{ color: 'var(--ok)' }} />
                    <span className="font-mono text-xs font-extrabold tabular-nums">
                      +10 XP · 94% სიზუსტე
                    </span>
                  </div>

                  {/* POP-OUT #3 (Desktop): Interactive Flippable 3D SM-2 Flashcard protruding cleanly below bottom-right */}
                  <div
                    className="hidden sm:block sm:absolute sm:-bottom-20 sm:right-2 sm:w-[254px] z-30"
                    style={{
                      perspective: flatMode ? 'none' : '900px',
                      transform: flatMode ? 'none' : 'translateZ(64px)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setHeroCardFlipped((v) => !v)}
                      aria-label="SM-2 ფლეშბარათის გადაბრუნება"
                      className="relative w-full text-left bg-transparent border-0 p-0 cursor-pointer block"
                      style={{ height: '136px', transformStyle: 'preserve-3d' }}
                    >
                      <div
                        className="relative w-full h-full transition-transform duration-500"
                        style={{
                          transformStyle: 'preserve-3d',
                          transform: heroCardFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                        }}
                      >
                        <div
                          className="absolute inset-0 rounded-xl p-4 flex flex-col justify-between shadow-2xl"
                          style={{
                            backfaceVisibility: 'hidden',
                            background: isLightTheme
                              ? 'linear-gradient(145deg, #ffffff, #f4f4f0)'
                              : 'linear-gradient(145deg, #1d222c, #12151b)',
                            border: `1px solid ${heroAccentPreview}`,
                            boxShadow: isLightTheme
                              ? '0 16px 34px rgba(15, 23, 42, 0.14)'
                              : '0 24px 48px rgba(0, 0, 0, 0.62)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold" style={{ color: heroAccentPreview }}>
                            <span className="inline-flex items-center gap-1.5">
                              <Layers size={13} />
                              <span>SM-2 ფლეშბარათი</span>
                            </span>
                            <RotateCcw size={13} />
                          </div>
                          <div className="font-mono text-base font-extrabold tracking-tight">
                            lim(x→0) sin(x) / x = ?
                          </div>
                          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                            დააჭირე პასუხის სანახავად
                          </div>
                        </div>

                        <div
                          className="absolute inset-0 rounded-xl p-4 flex flex-col justify-between shadow-2xl"
                          style={{
                            backfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg)',
                            background: isLightTheme
                              ? 'linear-gradient(145deg, #f3fcf7, #e6f7ee)'
                              : 'linear-gradient(145deg, #12241b, #0e1713)',
                            border: '1px solid var(--ok)',
                            boxShadow: isLightTheme
                              ? '0 16px 34px rgba(15, 23, 42, 0.14)'
                              : '0 24px 48px rgba(0, 0, 0, 0.62)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold" style={{ color: 'var(--ok)' }}>
                            <span>სწორი პასუხი</span>
                            <span className="font-mono tabular-nums">+4 დღე (SM-2)</span>
                          </div>
                          <div className="font-mono text-xl font-extrabold" style={{ color: 'var(--ok)' }}>
                            = 1
                          </div>
                          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                            პირველი მნიშვნელოვანი ზღვარი · დაბრუნება
                          </div>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Mobile-only clean non-overlapping pop-out cards stacked below HUD */}
                <div className="sm:hidden mt-4 space-y-3">
                  <div className="grid grid-cols-1 gap-3">
                    <div
                      className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl"
                      style={{
                        background: isLightTheme ? 'rgba(255, 255, 255, 0.96)' : 'rgba(24, 28, 36, 0.94)',
                        border: `1px solid ${heroAccentPreview}`,
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <Clock size={17} style={{ color: heroAccentPreview }} />
                        <span className="font-mono text-sm font-extrabold tabular-nums">25:00 ფოკუს რეჟიმი</span>
                      </div>
                      <span className="font-mono text-xs font-bold flex items-center gap-1 tabular-nums" style={{ color: heroAccentPreview }}>
                        <Flame size={13} />
                        <span>1,240 XP</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setHeroCardFlipped((v) => !v)}
                      className="w-full text-left rounded-xl p-4 space-y-2 cursor-pointer"
                      style={{
                        background: heroCardFlipped
                          ? (isLightTheme ? '#eefaf3' : '#12241b')
                          : (isLightTheme ? '#ffffff' : '#181c24'),
                        border: `1px solid ${heroCardFlipped ? 'var(--ok)' : heroAccentPreview}`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold" style={{ color: heroCardFlipped ? 'var(--ok)' : heroAccentPreview }}>
                        <span className="inline-flex items-center gap-1.5">
                          <Layers size={14} />
                          <span>{heroCardFlipped ? 'სწორი პასუხი (+4 დღე SM-2)' : 'SM-2 ფლეშბარათი'}</span>
                        </span>
                        <RotateCcw size={14} />
                      </div>
                      <div className="font-mono text-base font-extrabold">
                        {heroCardFlipped ? '= 1 (პირველი მნიშვნელოვანი ზღვარი)' : 'lim(x→0) sin(x) / x = ?'}
                      </div>
                      <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                        {heroCardFlipped ? 'დააჭირე კითხვაზე დასაბრუნებლად' : 'დააჭირე პასუხის სანახავად'}
                      </div>
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        <main className="max-w-[1220px] mx-auto px-4 sm:px-6 pt-16 sm:pt-20 pb-16 space-y-20 sm:space-y-28">
          {/* Section 01: Interactive HUD Platform Preview */}
          <motion.section id="welcome-preview" {...fadeProps(0)} className="space-y-6 scroll-mt-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--subj-text)' }}>
                  01. ინტერაქტიული საგამოცდო ნიმუში
                </div>
                <h2 className="m-0 mt-1.5 text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.26]">
                  გამოსცადე პლატფორმა რეგისტრაციამდე
                </h2>
              </div>
              <p className="m-0 text-sm sm:text-base leading-relaxed max-w-md" style={{ color: 'var(--muted)' }}>
                აირჩიე მიმართულება და შეამოწმე, როგორ მუშაობს ტესტირების ინტერფეისი და განმარტება.
              </p>
            </div>

            <div
              className="rounded-xl overflow-hidden shadow-2xl"
              style={{
                background: 'var(--dl-panel-bg)',
                border: '1px solid var(--dl-border-strong)',
              }}
            >
              {/* Stepped Top HUD Track Selector Strip with crisp top/bottom active lines */}
              <div
                className="px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3"
                style={{
                  background: 'var(--dl-header-bg)',
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <div className="flex items-center gap-2 sm:gap-5 overflow-x-auto nice-scroll">
                  {TRACK_PREVIEWS.map((item, idx) => {
                    const active = idx === activeTrackIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTrackIdx(idx);
                          setSelectedOption(null);
                        }}
                        className={`dl-nav-btn !text-xs sm:!text-sm !py-3 !px-3 gap-2 ${active ? 'active' : ''}`}
                        style={{
                          borderTopColor: active ? item.tint : 'transparent',
                          borderBottomColor: active ? item.tint : 'transparent',
                          color: active ? 'var(--text)' : undefined,
                        }}
                      >
                        <span style={{ color: item.tint }}>{item.icon}</span>
                        <span>{item.tabLabel}</span>
                      </button>
                    );
                  })}
                </div>
                <span className="hidden sm:inline font-mono text-xs sm:text-sm tabular-nums" style={{ color: 'var(--muted)' }}>
                  {totalQuestionsCount}+ კითხვა ბაზაში
                </span>
              </div>

              <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left Track Summary Card */}
                <div className="lg:col-span-5 flex flex-col justify-between gap-5 rounded-xl p-5 sm:p-6 dl-subpane">
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          background: `color-mix(in srgb, ${activePreview.tint} 18%, transparent)`,
                          color: activePreview.tint,
                        }}
                      >
                        {activePreview.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold" style={{ color: activePreview.tint }}>
                          {activePreview.tabLabel}
                        </div>
                        <div className="text-xs sm:text-sm truncate" style={{ color: 'var(--muted)' }}>
                          {activePreview.subjectLabel}
                        </div>
                      </div>
                    </div>

                    <h3 className="m-0 text-lg sm:text-xl font-extrabold leading-snug">
                      {activePreview.kicker}
                    </h3>

                    <p className="m-0 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
                      პლატფორმა აერთიანებს ტესტებს, Smart Review ანალიტიკას, ფოკუს რეჟიმს,
                      კონსპექტებსა და გამოცდის რეალური დროის სიმულატორს ერთ ფანჯარაში.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onEnterPlatform({
                        track: activePreview.id,
                        view: activePreview.targetView,
                      })
                    }
                    className="ep-btn primary ep-oct-btn !py-3 !px-5 !text-sm font-extrabold w-full justify-center inline-flex items-center gap-2"
                  >
                    <span>{activePreview.ctaLabel}</span>
                    <ArrowRight size={15} />
                  </button>
                </div>

                {/* Right Live Question Card */}
                <div className="lg:col-span-7 rounded-xl p-5 sm:p-6 space-y-4 dl-subcard">
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 pb-3"
                    style={{ borderBottom: '1px solid var(--border)' }}
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-bold" style={{ color: activePreview.tint }}>
                        {activePreview.subjectLabel}
                      </div>
                      <div className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--muted)' }}>
                        აირჩიე სწორი პასუხი შესამოწმებლად
                      </div>
                    </div>
                    {isAnswered && (
                      <button
                        type="button"
                        onClick={() => setSelectedOption(null)}
                        className="ep-btn !py-1.5 !px-3 !text-xs sm:!text-sm font-bold inline-flex items-center gap-1.5"
                      >
                        <RotateCcw size={13} />
                        <span>ხელახლა</span>
                      </button>
                    )}
                  </div>

                  <div className="text-base sm:text-lg font-bold leading-relaxed">
                    {activePreview.question}
                  </div>

                  <div className="space-y-2.5">
                    {activePreview.options.map((opt, oIdx) => {
                      const letters = ['ა', 'ბ', 'გ', 'დ'];
                      const isThisSelected = selectedOption === oIdx;
                      const isThisCorrect = oIdx === activePreview.correctIdx;

                      let cls = 'option-btn';
                      if (isAnswered) {
                        if (isThisCorrect) cls += ' correct';
                        else if (isThisSelected) cls += ' wrong';
                      }

                      return (
                        <button
                          key={`${activePreview.id}-${oIdx}`}
                          type="button"
                          disabled={isAnswered}
                          onClick={() => setSelectedOption(oIdx)}
                          className={cls}
                        >
                          <span className="opt-letter">{letters[oIdx]}</span>
                          <span className="text-sm sm:text-base font-medium flex-1 leading-relaxed">{opt}</span>
                          {isAnswered && isThisCorrect && (
                            <CheckCircle2 size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--ok)' }} />
                          )}
                          {isAnswered && isThisSelected && !isThisCorrect && (
                            <XCircle size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--bad)' }} />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <AnimatePresence mode="wait">
                    {isAnswered && (
                      <motion.div
                        key={`exp-${activePreview.id}-${selectedOption}`}
                        initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className={`rounded-lg p-4 text-sm leading-relaxed ${
                          isCorrect ? 'feedback ok !mt-0' : 'feedback bad !mt-0'
                        }`}
                      >
                        <div className="font-extrabold flex items-center gap-1.5 mb-1">
                          <Sparkles size={15} />
                          <span>
                            {isCorrect ? 'სწორია (+10 XP)' : 'არასწორია — განმარტება:'}
                          </span>
                        </div>
                        <div>{activePreview.explanation}</div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Section 02: Tracks Asymmetric Bento + 3D Pop-Out Analytics Slice */}
          <motion.section id="welcome-tracks" {...fadeProps(0)} className="space-y-6 scroll-mt-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--subj-text)' }}>
                  02. სამი სასწავლო მიმართულება
                </div>
                <h2 className="m-0 mt-1.5 text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.26]">
                  აირჩიე შენი გზა და დაიწყე ვარჯიში
                </h2>
              </div>
              <p className="m-0 text-sm sm:text-base leading-relaxed max-w-md" style={{ color: 'var(--muted)' }}>
                ყველა მიმართულებას აქვს საკუთარი ტესტების ბაზა, კონსპექტები, PDF მასალები და
                პროგრესის სტატისტიკა.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <motion.div
                {...fadeProps(0.04)}
                className="lg:col-span-7 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors hover:border-[var(--subj-accent)] dl-subcard"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold tabular-nums" style={{ color: '#f59e0b' }}>
                      01. აბიტურიენტების პორტალი
                    </span>
                    <BookOpen size={19} style={{ color: '#f59e0b' }} />
                  </div>
                  <h3 className="m-0 text-xl sm:text-2xl font-extrabold leading-snug">
                    ეროვნული გამოცდების ტესტები წლებისა და ვარიანტების მიხედვით
                  </h3>
                  <p className="m-0 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
                    ქართული, მათემატიკა, ინგლისური, ისტორია, ბიოლოგია, ფიზიკა და არჩევითი საგნები —
                    დალაგებული წლებით (2024–2026) და ვარიანტებით, საკონკურსო ქულების კალკულატორითა და
                    გამოცდის სიმულატორით.
                  </p>
                </div>
                <div
                  className="flex flex-wrap items-center justify-between gap-3 pt-4"
                  style={{ borderTop: '1px solid var(--border)' }}
                >
                  <span className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
                    დროში შეზღუდული გამოცდის რეჟიმი
                  </span>
                  <button
                    type="button"
                    onClick={() => onEnterPlatform({ track: 'abiturient', view: 'quiz' })}
                    className="ep-btn !py-2.5 !px-4 !text-sm font-bold inline-flex items-center gap-1.5"
                  >
                    <span>აბიტურიენტების ნახვა</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </motion.div>

              {/* 3D Pop-Out Yearly Analytics & Smart Review Card */}
              <motion.div
                {...fadeProps(0.08)}
                className="lg:col-span-5 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5 dl-subcard relative"
                style={{ perspective: flatMode ? 'none' : '1000px' }}
              >
                <div
                  className="rounded-xl p-4 sm:p-5 space-y-4 transition-transform duration-300"
                  style={{
                    background: isLightTheme ? 'var(--card)' : 'rgba(13, 15, 20, 0.90)',
                    border: '1px solid var(--dl-border-strong)',
                    transformStyle: flatMode ? 'flat' : 'preserve-3d',
                    transform: flatMode ? 'none' : 'rotateY(4deg) rotateX(2deg)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--subj-text)' }}>
                      <BarChart3 size={16} />
                      <span>წლების სტატისტიკა</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {YEARLY_ANALYTICS_SNAPSHOT.map((y, idx) => (
                        <button
                          key={y.year}
                          type="button"
                          onClick={() => setSelectedYearIdx(idx)}
                          className="px-2.5 py-1 rounded-md font-mono text-xs font-bold cursor-pointer transition-colors"
                          style={{
                            background: selectedYearIdx === idx ? 'var(--subj-accent)' : 'var(--card-2)',
                            color: selectedYearIdx === idx ? 'var(--subj-on-accent)' : 'var(--muted)',
                            border: `1px solid ${selectedYearIdx === idx ? 'var(--subj-accent)' : 'var(--border)'}`,
                          }}
                        >
                          {y.year}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {activeAnalytics.subjects.map((sub) => (
                      <div key={sub.label} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                          <span className="font-semibold truncate">{sub.label}</span>
                          <span className="font-mono font-bold tabular-nums shrink-0">{sub.score}%</span>
                        </div>
                        <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--card-2)' }}>
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${sub.score}%`, background: 'var(--subj-accent)' }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Pop-Out Smart Review Card centered cleanly */}
                  <div
                    className="rounded-lg p-3.5 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{
                      background: isLightTheme ? '#fff7ed' : '#1e1913',
                      border: '1px solid var(--subj-accent)',
                      transform: flatMode ? 'none' : 'translateZ(24px)',
                      boxShadow: isLightTheme
                        ? '0 12px 26px rgba(15, 23, 42, 0.12)'
                        : '0 14px 28px rgba(0, 0, 0, 0.42)',
                    }}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-bold" style={{ color: 'var(--subj-text)' }}>
                        Smart Review · სუსტი თემა
                      </div>
                      <div className="text-sm font-extrabold break-words">{activeAnalytics.weakTopic}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEnterPlatform({ track: 'abiturient', view: 'stats' })}
                      className="ep-btn primary !py-2 !px-3 !text-xs font-bold shrink-0"
                    >
                      {activeAnalytics.weakPct}% · გახსნა
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-sm font-bold" style={{ color: 'var(--subj-text)' }}>
                    სუსტი თემების ანალიზი წლების მიხედვით
                  </div>
                  <div className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                    აირჩიე წელი ჩარჩოში და ნახე, როგორ გამოაქვს Smart Review-ს გამოსასწორებელი თემები.
                  </div>
                </div>
              </motion.div>

              <motion.div
                {...fadeProps(0.1)}
                className="lg:col-span-5 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors hover:border-[#22e574] dl-subcard"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold tabular-nums" style={{ color: '#22e574' }}>
                      02. ბსსა სტუდენტები
                    </span>
                    <Anchor size={19} style={{ color: '#22e574' }} />
                  </div>
                  <h3 className="m-0 text-xl sm:text-2xl font-extrabold leading-snug">
                    საზღვაო აკადემიის საგნები და სემესტრები
                  </h3>
                  <p className="m-0 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
                    ფიზიკა, საზღვაო ინგლისური, ინფორმაციული ტექნოლოგიები, ბილეთების რეჟიმი, ლექტორების
                    ცნობარი და სასწავლო განრიგი.
                  </p>
                </div>
                <div className="flex justify-end pt-4" style={{ borderTop: '1px solid var(--border)' }}>
                  <button
                    type="button"
                    onClick={() => onEnterPlatform({ track: 'bssa', view: 'dashboard' })}
                    className="ep-btn !py-2.5 !px-4 !text-sm font-bold inline-flex items-center gap-1.5"
                  >
                    <span>ბსსა კაბინეტი</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </motion.div>

              <motion.div
                {...fadeProps(0.14)}
                className="lg:col-span-7 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors hover:border-[#38bdf8] dl-subcard"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold tabular-nums" style={{ color: '#38bdf8' }}>
                      03. პირადი სასწავლო სივრცე და საჯარო კატალოგი
                    </span>
                    <FolderOpen size={19} style={{ color: '#38bdf8' }} />
                  </div>
                  <h3 className="m-0 text-xl sm:text-2xl font-extrabold leading-snug">
                    ატვირთე PDF და კონსპექტი Google Drive-ზე და გაუზიარე მეგობრებს
                  </h3>
                  <p className="m-0 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
                    შექმენი საკუთარი საგნები და ბილეთები, შეინახე ფაილები პირდაპირ შენს Google Drive-ზე,
                    ან გადმოიწერე სხვების გაზიარებული კრებულები 1 კლიკით.
                  </p>
                </div>
                <div className="flex justify-end pt-4" style={{ borderTop: '1px solid var(--border)' }}>
                  <button
                    type="button"
                    onClick={() => onEnterPlatform({ track: 'personal', view: 'personal_builder' })}
                    className="ep-btn primary !py-2.5 !px-5 !text-sm font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <span>შექმენი კრებული</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.section>

          {/* Section 03: Capabilities Grid (Includes Focus Mode & Themes/Colors Selection) */}
          <motion.section
            id="welcome-capabilities"
            {...fadeProps(0)}
            className="rounded-xl p-6 sm:p-8 space-y-6 scroll-mt-20 dl-subpane"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--subj-text)' }}>
                  03. პლატფორმის შესაძლებლობები
                </div>
                <h2 className="m-0 mt-1.5 text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.26]">
                  ინსტრუმენტები, ფოკუს რეჟიმი და ინტერფეისის მორგება
                </h2>
              </div>
              <p className="m-0 text-sm sm:text-base leading-relaxed max-w-md" style={{ color: 'var(--muted)' }}>
                მოირგე სწავლის პროცესი შენს რიტმზე — სრული კონცენტრაციიდან სასურველ ფერად თემამდე.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[
                {
                  num: '01.',
                  icon: <Sparkles size={19} style={{ color: 'var(--subj-accent)' }} />,
                  title: 'სასწავლო ასისტენტი და Smart Review',
                  desc: 'არასწორი პასუხისას მყისიერი ქართულენოვანი განმარტება, სუსტი თემების ანალიზი და გამოცდამდე დარჩენილი დღეების მიხედვით შედგენილი გამეორების სესია.',
                },
                {
                  num: '02.',
                  icon: <Layers size={19} style={{ color: 'var(--subj-accent)' }} />,
                  title: 'SM-2 ფლეშბარათები და ინტერვალური გამეორება',
                  desc: 'ჭკვიანი გამეორების ალგორითმი, კითხვებზე პირადი მინაწერები და რჩეულების სანიშნები რთული საკითხების მარტივად დასამახსოვრებლად.',
                },
                {
                  num: '03.',
                  icon: <Eye size={19} style={{ color: 'var(--subj-accent)' }} />,
                  title: 'ფოკუს რეჟიმი (Focus Mode) და Pomodoro ტაიმერი',
                  desc: 'ერთი კლიკით ან F ღილაკით ჩართე ფოკუს რეჟიმი: ეკრანიდან ქრება გვერდითი პანელები და რჩება მხოლოდ აქტიური ტესტი, კონსპექტი და ჩაშენებული 25/5 ტაიმერი.',
                },
                {
                  num: '04.',
                  icon: <Palette size={19} style={{ color: 'var(--subj-accent)' }} />,
                  title: '7 ფერადი თემის და აქცენტის ფერების არჩევა',
                  desc: 'შეგიძლია აირჩიო დღის ან ღამის 7 თემიდან სასურველი (Midnight, Nord, OLED, Warm Paper, აკადემიური) და შეცვალო თითოეული საგნისა და ღილაკების ფერი პარამეტრებიდან.',
                },
                {
                  num: '05.',
                  icon: <Swords size={19} style={{ color: 'var(--subj-accent)' }} />,
                  title: '1v1 ქვიზ-დუელები, ჩატი და თანაკურსელები',
                  desc: 'აირჩიე შენი უნივერსიტეტი და ფაკულტეტი, იპოვე ერთსა და იმავე პროგრამაზე მყოფი მეგობრები, ისაუბრე კომენტარებში და მოიგე ქულები 1v1 დუელებში.',
                },
                {
                  num: '06.',
                  icon: <GitBranch size={19} style={{ color: 'var(--subj-accent)' }} />,
                  title: 'ცოდნის ხე, 3D გრაფიკა და Google Drive',
                  desc: 'თემების ცოდნის ხე და Mind Map რუკა, წიგნებისა და PDF კონსპექტების ბიბლიოთეკა Google Drive ინტეგრაციით, ელექტრონული დაფა და 3D მათემატიკური მოდელები.',
                },
              ].map((item, idx) => (
                <motion.div
                  key={item.num}
                  {...fadeProps(idx * 0.04)}
                  className="rounded-xl p-5 sm:p-6 space-y-3 transition-colors hover:border-[var(--subj-accent)] dl-subcard"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold tabular-nums" style={{ color: 'var(--subj-text)' }}>
                      {item.num}
                    </span>
                    {item.icon}
                  </div>
                  <h3 className="m-0 text-lg sm:text-xl font-bold leading-snug">{item.title}</h3>
                  <p className="m-0 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {item.desc}
                  </p>
                </motion.div>
              ))}
            </div>
          </motion.section>

          {/* Section 04: Universities & 3D Pop-Out 4-Year Curriculum Frame */}
          <motion.section id="welcome-universities" {...fadeProps(0)} className="space-y-6 scroll-mt-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--subj-text)' }}>
                  04. უნივერსიტეტების 4-წლიანი კატალოგი
                </div>
                <h2 className="m-0 mt-1.5 text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.26]">
                  ფაკულტეტები, მისაღები ადგილები და სასწავლო საგნები
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onEnterPlatform({ view: 'universities' })}
                className="ep-btn !py-2.5 !px-4 !text-sm font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <Building2 size={15} />
                <span>სრული კატალოგი</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* 3D Pop-Out 4-Year Curriculum & Classmate Card */}
              <motion.div
                {...fadeProps(0.04)}
                className="lg:col-span-5 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5 dl-subcard"
                style={{ perspective: flatMode ? 'none' : '1000px' }}
              >
                <div
                  className="rounded-xl p-4 sm:p-5 space-y-4 transition-transform duration-300"
                  style={{
                    background: isLightTheme ? 'var(--card)' : 'rgba(13, 15, 20, 0.90)',
                    border: '1px solid var(--dl-border-strong)',
                    transformStyle: flatMode ? 'flat' : 'preserve-3d',
                    transform: flatMode ? 'none' : 'rotateY(-4deg) rotateX(2deg)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
                    <span className="inline-flex items-center gap-2" style={{ color: 'var(--subj-text)' }}>
                      <Building2 size={15} />
                      <span>4-წლიანი კურიკულუმი</span>
                    </span>
                    <span className="font-mono text-xs sm:text-sm tabular-nums" style={{ color: 'var(--muted)' }}>
                      240 ECTS
                    </span>
                  </div>

                  {/* Mini 8-semester timeline blocks with clean spacing on phones */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {['I სემ.', 'II სემ.', 'III სემ.', 'IV სემ.', 'V სემ.', 'VI სემ.', 'VII სემ.', 'VIII სემ.'].map(
                      (sem, idx) => (
                        <div
                          key={sem}
                          className="rounded-md px-2.5 py-2 text-center font-mono text-xs font-bold"
                          style={{
                            background: idx < 2 ? 'var(--subj-soft)' : 'var(--card-2)',
                            color: idx < 2 ? 'var(--subj-text)' : 'var(--muted)',
                            border: `1px solid ${idx < 2 ? 'var(--subj-accent)' : 'var(--border)'}`,
                          }}
                        >
                          {sem}
                        </div>
                      )
                    )}
                  </div>

                  {/* Popped-out Classmate & University Card */}
                  {activePopUni && (
                    <div
                      className="rounded-lg p-3.5 shadow-xl space-y-1.5"
                      style={{
                        background: isLightTheme ? '#f8fafc' : '#181d26',
                        border: '1px solid var(--subj-accent)',
                        transform: flatMode ? 'none' : 'translateZ(24px)',
                        boxShadow: isLightTheme
                          ? '0 12px 26px rgba(15, 23, 42, 0.12)'
                          : '0 16px 30px rgba(0, 0, 0, 0.45)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold" style={{ color: 'var(--subj-text)' }}>
                        <span className="inline-flex items-center gap-1.5">
                          <Users size={13} />
                          <span>თანაკურსელების ქსელი</span>
                        </span>
                        <span className="font-mono tabular-nums">NAEC #{activePopUni.naecCode}</span>
                      </div>
                      <div className="text-sm sm:text-base font-extrabold leading-snug">{activePopUni.name}</div>
                      <div className="text-xs sm:text-sm leading-snug" style={{ color: 'var(--muted)' }}>
                        {activePopUni.faculties[0]?.name || 'საბაზისო ფაკულტეტი'} · {activePopUni.faculties.length} ფაკულტეტი
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="text-sm font-bold" style={{ color: 'var(--subj-text)' }}>
                    ერთსა და იმავე ფაკულტეტზე მყოფთა ქსელი
                  </div>
                  <p className="m-0 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                    დააჭირე მარჯვნივ ნებისმიერ უნივერსიტეტს ჩარჩოში სანახავად ან გახსენი სრული კატალოგი.
                  </p>
                </div>
              </motion.div>

              <div className="lg:col-span-7 grid grid-cols-1 gap-3.5">
                {featuredUnis.map((uni, idx) => {
                  const totalPlaces = uni.faculties.reduce((sum, f) => sum + (f.places || 0), 0);
                  const isFocused = selectedUniIdx === idx;
                  return (
                    <motion.button
                      key={uni.id}
                      type="button"
                      {...fadeProps(idx * 0.05)}
                      onClick={() => setSelectedUniIdx(idx)}
                      className="rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left cursor-pointer transition-colors dl-subcard"
                      style={{
                        borderColor: isFocused ? 'var(--subj-accent)' : undefined,
                        background: isFocused ? 'var(--subj-soft)' : undefined,
                      }}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold" style={{ color: 'var(--muted)' }}>
                          <span>{uni.city}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums font-mono">NAEC #{uni.naecCode}</span>
                        </div>
                        <div className="font-bold text-base sm:text-lg leading-snug" style={{ color: 'var(--text)' }}>
                          {uni.name}
                        </div>
                        <p className="m-0 text-sm leading-relaxed line-clamp-2" style={{ color: 'var(--muted)' }}>
                          {uni.description}
                        </p>
                      </div>
                      <div className="shrink-0 text-left sm:text-right space-y-0.5">
                        <div className="font-mono text-sm sm:text-base font-bold tabular-nums" style={{ color: 'var(--subj-text)' }}>
                          {uni.faculties.length} ფაკულტეტი
                        </div>
                        <div className="font-mono text-xs sm:text-sm tabular-nums" style={{ color: 'var(--muted)' }}>
                          {totalPlaces} მისაღები ადგილი
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.section>

          {/* Section 05: Closing Conversion Banner */}
          <motion.section
            {...fadeProps(0.04)}
            className="rounded-xl p-7 sm:p-12 text-center space-y-5 dl-subpane"
          >
            <div className="text-sm font-semibold" style={{ color: 'var(--subj-text)' }}>
              სასწავლო პორტალი
            </div>
            <h2 className="m-0 text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.26]">
              დაიწყე დღევანდელი სასწავლო სესია ახლავე
            </h2>
            <p className="m-0 text-sm sm:text-base leading-relaxed max-w-xl mx-auto" style={{ color: 'var(--muted)' }}>
              შედი Google, GitHub, Discord, Facebook ან ელფოსტის ანგარიშით პროგრესის სინქრონიზაციისთვის,
              ან გააგრძელე პირდაპირ სტუმრის რეჟიმში.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => onEnterPlatform()}
                  className="ep-btn primary !py-3 !px-6 !text-sm sm:!text-base font-extrabold inline-flex items-center gap-2"
                >
                  <span>პლატფორმაზე შესვლა</span>
                  <ArrowRight size={17} />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="ep-btn primary !py-3 !px-5 !text-sm sm:!text-base font-extrabold inline-flex items-center gap-2"
                  >
                    <UserPlus size={17} />
                    <span>უფასო რეგისტრაცია</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="ep-btn !py-3 !px-5 !text-sm sm:!text-base font-bold inline-flex items-center gap-2"
                  >
                    <LogIn size={17} />
                    <span>შესვლა</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterPlatform()}
                    className="ep-btn !py-3 !px-5 !text-sm sm:!text-base font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>პლატფორმაზე გადასვლა</span>
                    <ArrowRight size={16} />
                  </button>
                </>
              )}
            </div>
          </motion.section>
        </main>

        {/* Quiet Official Footer with Theme Toggle & Developer Editable Version */}
        <footer
          id="welcome-footer"
          className="max-w-[1220px] mx-auto px-4 sm:px-6 py-8 text-sm"
          style={{ borderTop: '1px solid var(--border)', color: 'var(--muted)' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 font-bold" style={{ color: 'var(--text)' }}>
              <BookOpen size={16} style={{ color: 'var(--subj-accent)' }} />
              <span>{siteConfig?.brandTitle || 'ერთიანი საგამოცდო პლატფორმა'}</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
              <button
                type="button"
                onClick={onToggleTheme}
                className="ep-btn !py-1.5 !px-3 !text-xs sm:!text-sm inline-flex items-center gap-1.5 min-h-[34px]"
                title={isLightTheme ? 'ღამის თემაზე გადართვა' : 'დღის თემაზე გადართვა'}
              >
                {isLightTheme ? <Moon size={14} /> : <Sun size={14} />}
                <span>{isLightTheme ? 'ღამის თემა' : 'დღის თემა'}</span>
              </button>

              <a
                href="mailto:rokva.luka555@gmail.com"
                className="inline-flex items-center gap-1.5 font-semibold hover:underline"
                style={{ color: 'var(--subj-text)' }}
              >
                <Mail size={14} />
                <span>rokva.luka555@gmail.com</span>
              </a>
              <span aria-hidden="true">·</span>
              <span>ავტორი: Luka Rokva</span>
              <span aria-hidden="true">·</span>
              {isAdmin && editingVersion ? (
                <span className="inline-flex items-center gap-1.5">
                  <input
                    type="text"
                    value={versionDraft}
                    onChange={(e) => setVersionDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSaveVersion();
                      if (e.key === 'Escape') setEditingVersion(false);
                    }}
                    aria-label="საიტის ვერსია"
                    className="ep-input !py-1 !px-2 text-xs sm:text-sm w-24 min-h-[30px]"
                  />
                  <button
                    type="button"
                    disabled={savingVersion}
                    onClick={() => void handleSaveVersion()}
                    className="ep-btn primary !p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center"
                    title="შენახვა"
                  >
                    <Check size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingVersion(false)}
                    className="ep-btn !p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center"
                    title="გაუქმება"
                  >
                    <X size={13} />
                  </button>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 tabular-nums font-mono">
                  <span>v{siteVersion || '2.0'}</span>
                  {isAdmin && onUpdateSiteVersion && (
                    <button
                      type="button"
                      onClick={() => {
                        setVersionDraft(siteVersion || '2.0');
                        setEditingVersion(true);
                      }}
                      className="ep-btn !p-1.5 min-w-[28px] min-h-[28px] inline-flex items-center justify-center"
                      title="საიტის ვერსიის შეცვლა"
                      aria-label="საიტის ვერსიის შეცვლა"
                    >
                      <Pencil size={12} />
                    </button>
                  )}
                </span>
              )}
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Calculator,
  Delete,
  FlaskConical,
  GraduationCap,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type { ExamScoreScenario, GpaCourseEntry, TrackMode } from '../types';
import { apiFetch } from '../utils/api';
import { evaluateMathExpr, type MathAngleMode } from '../utils/mathEval';
import { computeGpaSummary, scoreToGeorgianGrade } from '../utils/platform';

type ConverterCategoryKey =
  | 'currency'
  | 'length'
  | 'mass'
  | 'temperature'
  | 'area'
  | 'volume'
  | 'speed'
  | 'time'
  | 'data'
  | 'pressure';

interface UnitDef {
  id: string;
  label: string;
  factor: number;
}

const CURRENCY_LABELS: Record<string, string> = {
  GEL: 'GEL · ქართული ლარი (₾)',
  USD: 'USD · აშშ დოლარი ($)',
  EUR: 'EUR · ევრო (€)',
  GBP: 'GBP · ბრიტანული ფუნტი (£)',
  TRY: 'TRY · თურქული ლირა (₺)',
  CHF: 'CHF · შვეიცარიული ფრანკი',
  JPY: 'JPY · იაპონური იენი (¥)',
  PLN: 'PLN · პოლონური ზლოტი',
  AED: 'AED · ემირატების დირჰამი',
  CNY: 'CNY · ჩინური იუანი',
  CAD: 'CAD · კანადური დოლარი',
  AMD: 'AMD · სომხური დრამი',
  AZN: 'AZN · აზერბაიჯანული მანათი',
};

const STATIC_UNIT_CATEGORIES: Record<
  Exclude<ConverterCategoryKey, 'currency' | 'temperature'>,
  { label: string; units: UnitDef[] }
> = {
  length: {
    label: 'სიგრძე და დისტანცია',
    units: [
      { id: 'm', label: 'მეტრი (m)', factor: 1 },
      { id: 'km', label: 'კილომეტრი (km)', factor: 1000 },
      { id: 'cm', label: 'სანტიმეტრი (cm)', factor: 0.01 },
      { id: 'mm', label: 'მილიმეტრი (mm)', factor: 0.001 },
      { id: 'mi', label: 'მილი (mi)', factor: 1609.344 },
      { id: 'nmi', label: 'საზღვაო მილი (nmi)', factor: 1852 },
      { id: 'yd', label: 'იარდი (yd)', factor: 0.9144 },
      { id: 'ft', label: 'ფუტი (ft)', factor: 0.3048 },
      { id: 'in', label: 'დიუმი (in)', factor: 0.0254 },
    ],
  },
  mass: {
    label: 'მასა / წონა',
    units: [
      { id: 'kg', label: 'კილოგრამი (kg)', factor: 1 },
      { id: 'g', label: 'გრამი (g)', factor: 0.001 },
      { id: 'mg', label: 'მილიგრამი (mg)', factor: 0.000001 },
      { id: 't', label: 'ტონა (t)', factor: 1000 },
      { id: 'lb', label: 'ფუნტი (lb)', factor: 0.45359237 },
      { id: 'oz', label: 'უნცია (oz)', factor: 0.028349523125 },
    ],
  },
  area: {
    label: 'ფართობი',
    units: [
      { id: 'm2', label: 'კვ. მეტრი (m²)', factor: 1 },
      { id: 'km2', label: 'კვ. კილომეტრი (km²)', factor: 1_000_000 },
      { id: 'ha', label: 'ჰექტარი (ha)', factor: 10_000 },
      { id: 'acre', label: 'აკრი (acre)', factor: 4046.8564224 },
      { id: 'ft2', label: 'კვ. ფუტი (ft²)', factor: 0.09290304 },
    ],
  },
  volume: {
    label: 'მოცულობა',
    units: [
      { id: 'L', label: 'ლიტრი (L)', factor: 1 },
      { id: 'mL', label: 'მილილიტრი (mL)', factor: 0.001 },
      { id: 'm3', label: 'კუბ. მეტრი (m³)', factor: 1000 },
      { id: 'gal', label: 'აშშ გალონი (gal)', factor: 3.785411784 },
      { id: 'floz', label: 'უნცია (fl oz)', factor: 0.0295735295625 },
    ],
  },
  speed: {
    label: 'სიჩქარე',
    units: [
      { id: 'ms', label: 'მ/წმ (m/s)', factor: 1 },
      { id: 'kmh', label: 'კმ/სთ (km/h)', factor: 1 / 3.6 },
      { id: 'mph', label: 'მილი/სთ (mph)', factor: 0.44704 },
      { id: 'kt', label: 'კვანძი (knots)', factor: 1852 / 3600 },
    ],
  },
  time: {
    label: 'დრო',
    units: [
      { id: 's', label: 'წამი (s)', factor: 1 },
      { id: 'min', label: 'წუთი (min)', factor: 60 },
      { id: 'h', label: 'საათი (h)', factor: 3600 },
      { id: 'd', label: 'დღე (d)', factor: 86400 },
      { id: 'wk', label: 'კვირა (wk)', factor: 604800 },
    ],
  },
  data: {
    label: 'მონაცემთა ზომა',
    units: [
      { id: 'B', label: 'ბაიტი (B)', factor: 1 },
      { id: 'KB', label: 'კილობაიტი (KB)', factor: 1024 },
      { id: 'MB', label: 'მეგაბაიტი (MB)', factor: 1024 ** 2 },
      { id: 'GB', label: 'გიგაბაიტი (GB)', factor: 1024 ** 3 },
      { id: 'TB', label: 'ტერაბაიტი (TB)', factor: 1024 ** 4 },
      { id: 'Mbps', label: 'მეგაბიტი (Mb)', factor: (1024 ** 2) / 8 },
    ],
  },
  pressure: {
    label: 'წნევა',
    units: [
      { id: 'Pa', label: 'პასკალი (Pa)', factor: 1 },
      { id: 'kPa', label: 'კილოპასკალი (kPa)', factor: 1000 },
      { id: 'bar', label: 'ბარი (bar)', factor: 100_000 },
      { id: 'atm', label: 'ატმოსფერო (atm)', factor: 101_325 },
      { id: 'psi', label: 'PSI', factor: 6894.757293 },
      { id: 'mmHg', label: 'მმ ვწყ. სვ. (mmHg)', factor: 133.322387415 },
    ],
  },
};

const TEMP_UNITS = [
  { id: 'C', label: 'ცელსიუსი (°C)' },
  { id: 'F', label: 'ფარენჰეიტი (°F)' },
  { id: 'K', label: 'კელვინი (K)' },
];

const FALLBACK_CURRENCY_RATES: Record<string, number> = {
  GEL: 1,
  USD: 0.365,
  EUR: 0.338,
  GBP: 0.289,
  TRY: 12.6,
  CHF: 0.322,
  JPY: 55.4,
  PLN: 1.46,
  AED: 1.34,
  CNY: 2.65,
  CAD: 0.51,
  AMD: 142.0,
  AZN: 0.62,
};

interface CalculatorsViewProps {
  track: TrackMode;
  gpaCourses: GpaCourseEntry[];
  examScenarios: ExamScoreScenario[];
  onSaveGpaCourses: (next: GpaCourseEntry[]) => void;
  onSaveExamScenarios: (next: ExamScoreScenario[]) => void;
}

const GRADE_SCALE_LEGEND = [
  { range: '91–100', letter: 'A', pts: '4.0', desc: 'ფრიადი' },
  { range: '81–90', letter: 'B', pts: '3.0', desc: 'ძალიან კარგი' },
  { range: '71–80', letter: 'C', pts: '2.0', desc: 'კარგი' },
  { range: '61–70', letter: 'D', pts: '1.0', desc: 'დამაკმაყოფილებელი' },
  { range: '51–60', letter: 'E', pts: '0.5', desc: 'საკმარისი' },
  { range: '0–50', letter: 'FX/F', pts: '0.0', desc: 'ჩაჭრილი' },
];

export const CalculatorsView: React.FC<CalculatorsViewProps> = ({
  track,
  gpaCourses,
  examScenarios,
  onSaveGpaCourses,
  onSaveExamScenarios,
}) => {
  const [activeTab, setActiveTab] = useState<'gpa' | 'national' | 'scientific' | 'converter'>(
    track === 'abiturient' ? 'national' : 'gpa'
  );

  // Scientific Calculator state
  const [sciExpr, setSciExpr] = useState('sin(30) + sqrt(144)');
  const [angleMode, setAngleMode] = useState<MathAngleMode>('DEG');
  const [sciAns, setSciAns] = useState<number>(12.5);
  const [sciMem, setSciMem] = useState<number>(0);
  const [sciHistory, setSciHistory] = useState<{ expr: string; result: string }[]>([]);
  const [quadA, setQuadA] = useState('1');
  const [quadB, setQuadB] = useState('-5');
  const [quadC, setQuadC] = useState('6');
  const sciInputRef = useRef<HTMLInputElement | null>(null);

  // All-in-one Unit & Currency Converter state
  const [convCat, setConvCat] = useState<ConverterCategoryKey>('currency');
  const [convFrom, setConvFrom] = useState('USD');
  const [convTo, setConvTo] = useState('GEL');
  const [convAmount, setConvAmount] = useState('100');
  const [currencyRates, setCurrencyRates] = useState<Record<string, number>>(FALLBACK_CURRENCY_RATES);
  const [currencyUpdatedAt, setCurrencyUpdatedAt] = useState<string>('');
  const [currencySource, setCurrencySource] = useState<string>('cached');
  const [currencyBusy, setCurrencyBusy] = useState(false);

  const loadCurrencyRates = async () => {
    setCurrencyBusy(true);
    try {
      const res = await apiFetch('/api/currency/rates');
      if (res.ok) {
        const data = (await res.json()) as {
          rates?: Record<string, number>;
          updatedAt?: string;
          source?: string;
        };
        if (data?.rates && Object.keys(data.rates).length > 0) {
          setCurrencyRates(data.rates);
          setCurrencyUpdatedAt(data.updatedAt || new Date().toISOString());
          setCurrencySource(data.source || 'live');
        }
      }
    } catch {
      // keep fallback
    } finally {
      setCurrencyBusy(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'converter' && convCat === 'currency' && !currencyUpdatedAt) {
      void loadCurrencyRates();
    }
  }, [activeTab, convCat, currencyUpdatedAt]);

  const sciLiveEval = useMemo(() => {
    try {
      const val = evaluateMathExpr(sciExpr, angleMode, sciAns);
      const formatted = Math.abs(val) < 1e-12 ? 0 : Number(val.toPrecision(12));
      return { ok: true as const, value: formatted, display: String(formatted) };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'შეცდომა',
      };
    }
  }, [sciExpr, angleMode, sciAns]);

  useEffect(() => {
    if (activeTab !== 'scientific') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      const isSciInput = active && sciInputRef.current === active;
      const isOtherField =
        active &&
        !isSciInput &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.isContentEditable);
      if (isOtherField) return;

      if (e.key === 'Enter' || e.key === '=') {
        if (sciLiveEval.ok) {
          e.preventDefault();
          setSciAns(sciLiveEval.value);
          setSciHistory((h) => [{ expr: sciExpr, result: sciLiveEval.display }, ...h.slice(0, 14)]);
          setSciExpr(sciLiveEval.display);
        }
        return;
      }
      if (isSciInput) return;

      const ch = e.key === ',' ? '.' : e.key;
      if (/^[0-9.+\-*/()^%!]$/.test(ch)) {
        e.preventDefault();
        setSciExpr((p) => p + ch);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setSciExpr((p) => p.slice(0, -1));
      } else if (e.key === 'Delete') {
        e.preventDefault();
        setSciExpr('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, sciExpr, sciLiveEval]);

  const quadraticResult = useMemo(() => {
    const a = Number(quadA);
    const b = Number(quadB);
    const c = Number(quadC);
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) return 'შეიყვანე რიცხვები';
    if (a === 0) {
      if (b === 0) return c === 0 ? 'უსასრულო ამონახსნი' : 'ამონახსნი არ არსებობს';
      return `წრფივი: x = ${Number((-c / b).toFixed(6))}`;
    }
    const d = b * b - 4 * a * c;
    if (d > 0) {
      const x1 = Number(((-b + Math.sqrt(d)) / (2 * a)).toFixed(6));
      const x2 = Number(((-b - Math.sqrt(d)) / (2 * a)).toFixed(6));
      return `D = ${Number(d.toFixed(4))} | x₁ = ${x1}, x₂ = ${x2}`;
    }
    if (d === 0) {
      const x = Number((-b / (2 * a)).toFixed(6));
      return `D = 0 | x = ${x}`;
    }
    const real = Number((-b / (2 * a)).toFixed(4));
    const imag = Number((Math.sqrt(-d) / (2 * a)).toFixed(4));
    return `D = ${Number(d.toFixed(4))} | x₁,₂ = ${real} ± ${imag}i`;
  }, [quadA, quadB, quadC]);

  const converterUnits = useMemo(() => {
    if (convCat === 'currency') {
      return Object.keys(currencyRates).map((code) => ({
        id: code,
        label: CURRENCY_LABELS[code] || code,
      }));
    }
    if (convCat === 'temperature') return TEMP_UNITS;
    return STATIC_UNIT_CATEGORIES[convCat].units;
  }, [convCat, currencyRates]);

  const convertedValue = useMemo(() => {
    const num = Number(convAmount);
    if (!Number.isFinite(num)) return null;
    if (convCat === 'currency') {
      const rFrom = currencyRates[convFrom] || 1;
      const rTo = currencyRates[convTo] || 1;
      return (num / rFrom) * rTo;
    }
    if (convCat === 'temperature') {
      let cVal = num;
      if (convFrom === 'F') cVal = ((num - 32) * 5) / 9;
      else if (convFrom === 'K') cVal = num - 273.15;
      if (convTo === 'C') return cVal;
      if (convTo === 'F') return (cVal * 9) / 5 + 32;
      return cVal + 273.15;
    }
    const units = STATIC_UNIT_CATEGORIES[convCat].units;
    const uFrom = units.find((u) => u.id === convFrom);
    const uTo = units.find((u) => u.id === convTo);
    if (!uFrom || !uTo) return null;
    return (num * uFrom.factor) / uTo.factor;
  }, [convAmount, convCat, convFrom, convTo, currencyRates]);

  const handleChangeConvCategory = (nextCat: ConverterCategoryKey) => {
    setConvCat(nextCat);
    if (nextCat === 'currency') {
      setConvFrom('USD');
      setConvTo('GEL');
    } else if (nextCat === 'temperature') {
      setConvFrom('C');
      setConvTo('F');
    } else {
      const list = STATIC_UNIT_CATEGORIES[nextCat].units;
      setConvFrom(list[0]?.id || '');
      setConvTo(list[1]?.id || list[0]?.id || '');
    }
  };

  // --- GPA State ---
  const [semesterFilter, setSemesterFilter] = useState<string>('__ALL__');
  const [newSem, setNewSem] = useState('I სემესტრი');
  const [newTitle, setNewTitle] = useState('');
  const [newCredits, setNewCredits] = useState(5);
  const [newScore, setNewScore] = useState(91);

  const semesterOptions = useMemo(() => {
    const s = new Set<string>(['I სემესტრი', 'II სემესტრი', 'III სემესტრი', 'IV სემესტრი']);
    gpaCourses.forEach((c) => c.semesterName && s.add(c.semesterName));
    return Array.from(s);
  }, [gpaCourses]);

  const visibleCourses = useMemo(
    () =>
      semesterFilter === '__ALL__'
        ? gpaCourses
        : gpaCourses.filter((c) => c.semesterName === semesterFilter),
    [gpaCourses, semesterFilter]
  );

  const gpaSummary = useMemo(() => computeGpaSummary(visibleCourses), [visibleCourses]);
  const overallSummary = useMemo(() => computeGpaSummary(gpaCourses), [gpaCourses]);

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: GpaCourseEntry = {
      id: `gpa_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      semesterName: newSem,
      title: newTitle.trim(),
      credits: Math.max(1, Math.min(30, Number(newCredits) || 5)),
      score: Math.max(0, Math.min(100, Number(newScore) || 0)),
    };
    onSaveGpaCourses([...gpaCourses, item]);
    setNewTitle('');
  };

  const updateCourseField = (
    id: string,
    field: 'title' | 'credits' | 'score' | 'semesterName',
    val: string | number
  ) => {
    onSaveGpaCourses(
      gpaCourses.map((c) => {
        if (c.id !== id) return c;
        if (field === 'credits') return { ...c, credits: Math.max(0, Math.min(30, Number(val) || 0)) };
        if (field === 'score') return { ...c, score: Math.max(0, Math.min(100, Number(val) || 0)) };
        return { ...c, [field]: String(val) };
      })
    );
  };

  const deleteCourse = (id: string) => {
    onSaveGpaCourses(gpaCourses.filter((c) => c.id !== id));
  };

  // --- National Exam Calculator State ---
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    examScenarios[0]?.id || ''
  );
  const activeScenario = useMemo(
    () => examScenarios.find((s) => s.id === selectedScenarioId) || examScenarios[0],
    [examScenarios, selectedScenarioId]
  );
  const [scenarioTitle, setScenarioTitle] = useState(
    activeScenario?.title || 'ჩემი ფაკულტეტი'
  );

  const updateScenarioSubject = (
    key: string,
    patch: Partial<{ rawScore: number; coefficient: number; enabled: boolean }>
  ) => {
    if (!activeScenario) return;
    const nextList = examScenarios.map((sc) => {
      if (sc.id !== activeScenario.id) return sc;
      return {
        ...sc,
        title: scenarioTitle.trim() || sc.title,
        updatedAt: new Date().toISOString(),
        subjects: sc.subjects.map((sub) => (sub.key === key ? { ...sub, ...patch } : sub)),
      };
    });
    onSaveExamScenarios(nextList);
  };

  const nationalCalc = useMemo(() => {
    if (!activeScenario) {
      return { coeffSum: 0, competitiveScore: 0, maxCompetitive: 0, pct: 0, grantEstimate: '—' };
    }
    const enabled = activeScenario.subjects.filter((s) => s.enabled);
    const coeffSum = enabled.reduce((acc, s) => acc + (Number(s.coefficient) || 0), 0);

    // Normalized scaled score simulation (100..200 standard scale approximation from raw %)
    let competitiveScore = 0;
    let maxCompetitive = 0;
    enabled.forEach((s) => {
      const ratio = s.maxScore > 0 ? Math.max(0, Math.min(1, s.rawScore / s.maxScore)) : 0;
      const approxScaled = 100 + ratio * 100; // 100..200 scaled equivalent
      competitiveScore += approxScaled * s.coefficient;
      maxCompetitive += 200 * s.coefficient;
    });

    const pct = maxCompetitive > 0 ? Math.round((competitiveScore / maxCompetitive) * 100) : 0;
    const grantEstimate =
      pct >= 88
        ? '100% სახელმწიფო გრანტის ზონა (მაღალი შანსი)'
        : pct >= 80
        ? '70% სახელმწიფო გრანტის ზონა'
        : pct >= 72
        ? '50% სახელმწიფო გრანტის ზონა'
        : pct >= 50
        ? 'საკონკურსო ბარიერი გადალახულია'
        : 'საჭიროებს ქულების გაუმჯობესებას';

    return {
      coeffSum,
      competitiveScore: Number(competitiveScore.toFixed(1)),
      maxCompetitive: Number(maxCompetitive.toFixed(1)),
      pct,
      grantEstimate,
    };
  }, [activeScenario]);

  const handleSaveNewScenario = () => {
    if (!activeScenario) return;
    const copy: ExamScoreScenario = {
      id: `exam_sc_${Date.now()}`,
      title: scenarioTitle.trim() || `კომბინაცია #${examScenarios.length + 1}`,
      updatedAt: new Date().toISOString(),
      subjects: activeScenario.subjects.map((s) => ({ ...s })),
    };
    onSaveExamScenarios([...examScenarios, copy]);
    setSelectedScenarioId(copy.id);
  };

  return (
    <section className="space-y-4">
      {/* Header + Mode Switcher */}
      <div
        className="rounded-2xl p-4 sm:p-5 space-y-3"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="m-0 text-lg sm:text-xl font-extrabold font-serif-official flex items-center gap-2">
              <Calculator size={20} style={{ color: 'var(--subj-accent)' }} />
              <span>კალკულატორი და კონვერტერი</span>
            </h1>
            <p className="m-0 mt-1 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
              GPA და ეროვნული ქულების გამოთვლა, სამეცნიერო კალკულატორი და ვალუტა/ერთეულების უნივერსალური კონვერტერი.
            </p>
          </div>

          <div
            className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl shrink-0"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setActiveTab('gpa')}
              className="ep-btn !py-1.5 !px-3 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              style={{
                background: activeTab === 'gpa' ? 'var(--subj-soft)' : 'transparent',
                color: activeTab === 'gpa' ? 'var(--subj-text)' : 'var(--muted)',
                borderColor: activeTab === 'gpa' ? 'var(--subj-accent)' : 'transparent',
              }}
            >
              <GraduationCap size={14} />
              <span>GPA (4.0)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('national')}
              className="ep-btn !py-1.5 !px-3 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              style={{
                background: activeTab === 'national' ? 'var(--subj-soft)' : 'transparent',
                color: activeTab === 'national' ? 'var(--subj-text)' : 'var(--muted)',
                borderColor: activeTab === 'national' ? 'var(--subj-accent)' : 'transparent',
              }}
            >
              <Award size={14} />
              <span>ეროვნული</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('scientific')}
              className="ep-btn !py-1.5 !px-3 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              style={{
                background: activeTab === 'scientific' ? 'var(--subj-soft)' : 'transparent',
                color: activeTab === 'scientific' ? 'var(--subj-text)' : 'var(--muted)',
                borderColor: activeTab === 'scientific' ? 'var(--subj-accent)' : 'transparent',
              }}
            >
              <FlaskConical size={14} />
              <span>სამეცნიერო</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('converter')}
              className="ep-btn !py-1.5 !px-3 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              style={{
                background: activeTab === 'converter' ? 'var(--subj-soft)' : 'transparent',
                color: activeTab === 'converter' ? 'var(--subj-text)' : 'var(--muted)',
                borderColor: activeTab === 'converter' ? 'var(--subj-accent)' : 'transparent',
              }}
            >
              <ArrowLeftRight size={14} />
              <span>კონვერტერი</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: BSSA UNIVERSITY GPA CALCULATOR */}
      {activeTab === 'gpa' && (
        <div className="space-y-4">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div
              className="rounded-2xl p-4"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                არჩეული GPA (4.0-დან)
              </div>
              <div
                className="text-2xl font-extrabold tabular-nums mt-1"
                style={{ color: gpaSummary.gpa >= 3.0 ? 'var(--ok)' : 'var(--subj-text)' }}
              >
                {gpaSummary.gpa.toFixed(2)}
              </div>
            </div>

            <div
              className="rounded-2xl p-4"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                საერთო GPA (ყველა სემესტრი)
              </div>
              <div className="text-2xl font-extrabold tabular-nums mt-1">
                {overallSummary.gpa.toFixed(2)}
              </div>
            </div>

            <div
              className="rounded-2xl p-4"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                საშუალო ქულა (100-დან)
              </div>
              <div className="text-2xl font-extrabold tabular-nums mt-1" style={{ color: 'var(--accent)' }}>
                {gpaSummary.avgScore.toFixed(1)}
              </div>
            </div>

            <div
              className="rounded-2xl p-4"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                დაგროვილი კრედიტები
              </div>
              <div className="text-2xl font-extrabold tabular-nums mt-1">
                {gpaSummary.earnedCredits} / {gpaSummary.totalCredits} ECTS
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Course Table */}
            <div
              className="xl:col-span-8 rounded-2xl p-4 space-y-3"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSemesterFilter('__ALL__')}
                    className="ep-btn !py-1 !px-2.5 text-xs whitespace-nowrap"
                    style={{
                      background: semesterFilter === '__ALL__' ? 'var(--subj-soft)' : 'var(--card-2)',
                      color: semesterFilter === '__ALL__' ? 'var(--subj-text)' : 'var(--muted)',
                      borderColor: semesterFilter === '__ALL__' ? 'var(--subj-accent)' : 'var(--border)',
                    }}
                  >
                    ყველა ({gpaCourses.length})
                  </button>
                  {semesterOptions.map((sem) => {
                    const cnt = gpaCourses.filter((c) => c.semesterName === sem).length;
                    if (!cnt) return null;
                    const active = semesterFilter === sem;
                    return (
                      <button
                        key={sem}
                        type="button"
                        onClick={() => setSemesterFilter(sem)}
                        className="ep-btn !py-1 !px-2.5 text-xs whitespace-nowrap"
                        style={{
                          background: active ? 'var(--subj-soft)' : 'var(--card-2)',
                          color: active ? 'var(--subj-text)' : 'var(--muted)',
                          borderColor: active ? 'var(--subj-accent)' : 'var(--border)',
                        }}
                      >
                        {sem} ({cnt})
                      </button>
                    );
                  })}
                </div>
              </div>

              {visibleCourses.length === 0 ? (
                <div
                  className="rounded-xl p-6 text-center text-xs"
                  style={{ background: 'var(--card-2)', color: 'var(--muted)' }}
                >
                  დაამატე საგნები მარჯვნივ არსებული ფორმით GPA-ს გამოსათვლელად.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--muted)' }}>
                        <th className="py-2 pr-2 font-bold">საგანი</th>
                        <th className="py-2 px-2 font-bold">სემესტრი</th>
                        <th className="py-2 px-2 font-bold text-right">ECTS</th>
                        <th className="py-2 px-2 font-bold text-right">ქულა</th>
                        <th className="py-2 px-2 font-bold text-right">შეფასება</th>
                        <th className="py-2 pl-2 text-right" aria-label="წაშლა" />
                      </tr>
                    </thead>
                    <tbody>
                      {visibleCourses.map((c) => {
                        const g = scoreToGeorgianGrade(c.score);
                        return (
                          <tr
                            key={c.id}
                            style={{ borderBottom: '1px solid var(--border)' }}
                          >
                            <td className="py-2 pr-2 min-w-[140px]">
                              <input
                                type="text"
                                value={c.title}
                                onChange={(e) => updateCourseField(c.id, 'title', e.target.value)}
                                className="ep-input !py-1 !px-2 w-full text-xs font-semibold"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <select
                                value={c.semesterName}
                                onChange={(e) =>
                                  updateCourseField(c.id, 'semesterName', e.target.value)
                                }
                                className="ep-select !py-1 !px-2 text-xs"
                              >
                                {semesterOptions.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-2 text-right w-20">
                              <input
                                type="number"
                                min={1}
                                max={30}
                                value={c.credits}
                                onChange={(e) => updateCourseField(c.id, 'credits', e.target.value)}
                                className="ep-input !py-1 !px-2 w-16 text-right text-xs tabular-nums"
                              />
                            </td>
                            <td className="py-2 px-2 text-right w-24">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={c.score}
                                onChange={(e) => updateCourseField(c.id, 'score', e.target.value)}
                                className="ep-input !py-1 !px-2 w-18 text-right text-xs tabular-nums"
                              />
                            </td>
                            <td
                              className="py-2 px-2 text-right font-extrabold tabular-nums whitespace-nowrap"
                              style={{ color: g.passed ? 'var(--ok)' : 'var(--bad)' }}
                            >
                              {g.letter} ({g.points.toFixed(1)})
                            </td>
                            <td className="py-2 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() => deleteCourse(c.id)}
                                className="ep-btn !p-1.5 text-xs"
                                title="საგნის წაშლა"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Add Course + Grading Legend */}
            <div className="xl:col-span-4 space-y-4">
              <form
                onSubmit={handleAddCourse}
                className="rounded-2xl p-4 space-y-3"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
              >
                <h2 className="m-0 text-sm font-extrabold">საგნის დამატება</h2>
                <div>
                  <label className="block text-xs font-bold mb-1">საგნის დასახელება</label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="მაგ: უმაღლესი მათემატიკა"
                    className="ep-input w-full text-xs"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-1">
                    <label className="block text-xs font-bold mb-1">კრედიტი</label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={newCredits}
                      onChange={(e) => setNewCredits(Number(e.target.value))}
                      className="ep-input w-full text-xs tabular-nums"
                    />
                  </div>
                  <div className="col-span-1">
                    <label className="block text-xs font-bold mb-1">ქულა (0-100)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newScore}
                      onChange={(e) => setNewScore(Number(e.target.value))}
                      className="ep-input w-full text-xs tabular-nums"
                    />
                  </div>
                  <div className="col-span-1">
                    <label className="block text-xs font-bold mb-1">სემესტრი</label>
                    <select
                      value={newSem}
                      onChange={(e) => setNewSem(e.target.value)}
                      className="ep-select w-full text-xs"
                    >
                      {semesterOptions.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="ep-btn primary w-full !py-2 text-xs flex items-center justify-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>დამატება</span>
                </button>
              </form>

              <div
                className="rounded-2xl p-4 space-y-2"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
              >
                <div className="text-xs font-extrabold">ქართული უმაღლესების შეფასების შკალა</div>
                <div className="space-y-1">
                  {GRADE_SCALE_LEGEND.map((row) => (
                    <div
                      key={row.letter}
                      className="flex items-center justify-between text-xs py-1"
                      style={{ borderBottom: '1px solid var(--border)' }}
                    >
                      <span className="font-bold tabular-nums">{row.range}</span>
                      <span style={{ color: 'var(--muted)' }}>{row.desc}</span>
                      <span className="font-extrabold tabular-nums">
                        {row.letter} · {row.pts}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: NATIONAL EXAMS COMPETITIVE SCORE CALCULATOR */}
      {activeTab === 'national' && activeScenario && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div
              className="rounded-2xl p-4"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                სავარაუდო საკონკურსო ქულა
              </div>
              <div className="text-2xl font-extrabold tabular-nums mt-1" style={{ color: 'var(--subj-text)' }}>
                {nationalCalc.competitiveScore} <span className="text-sm font-semibold opacity-70">/ {nationalCalc.maxCompetitive}</span>
              </div>
            </div>

            <div
              className="rounded-2xl p-4"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                კოეფიციენტების ჯამი (სტანდარტულად 12)
              </div>
              <div
                className="text-2xl font-extrabold tabular-nums mt-1"
                style={{ color: nationalCalc.coeffSum === 12 ? 'var(--ok)' : 'var(--warn)' }}
              >
                {nationalCalc.coeffSum} / 12
              </div>
            </div>

            <div
              className="rounded-2xl p-4"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                ორიენტირი შედეგი ({nationalCalc.pct}%)
              </div>
              <div className="text-sm font-extrabold mt-1.5" style={{ color: 'var(--ok)' }}>
                {nationalCalc.grantEstimate}
              </div>
            </div>
          </div>

          <div
            className="rounded-2xl p-4 space-y-4"
            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {examScenarios.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setSelectedScenarioId(sc.id);
                      setScenarioTitle(sc.title);
                    }}
                    className="ep-btn !py-1.5 !px-3 text-xs whitespace-nowrap"
                    style={{
                      background: sc.id === activeScenario.id ? 'var(--subj-soft)' : 'var(--card-2)',
                      color: sc.id === activeScenario.id ? 'var(--subj-text)' : 'var(--muted)',
                      borderColor: sc.id === activeScenario.id ? 'var(--subj-accent)' : 'var(--border)',
                    }}
                  >
                    {sc.title}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={scenarioTitle}
                  onChange={(e) => setScenarioTitle(e.target.value)}
                  placeholder="ფაკულტეტის სახელი..."
                  className="ep-input !py-1.5 text-xs w-44"
                />
                <button
                  type="button"
                  onClick={handleSaveNewScenario}
                  className="ep-btn !py-1.5 !px-3 text-xs flex items-center gap-1 whitespace-nowrap"
                >
                  <Save size={13} />
                  <span>ახალ ვარიანტად შენახვა</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {activeScenario.subjects.map((sub) => {
                const ratioPct =
                  sub.maxScore > 0 ? Math.round((sub.rawScore / sub.maxScore) * 100) : 0;
                return (
                  <div
                    key={sub.key}
                    className="rounded-xl p-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                    style={{
                      background: 'var(--card-2)',
                      border: `1px solid ${sub.enabled ? 'var(--border)' : 'transparent'}`,
                      opacity: sub.enabled ? 1 : 0.65,
                    }}
                  >
                    <label className="md:col-span-4 flex items-center gap-2 text-xs sm:text-sm font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sub.enabled}
                        onChange={(e) =>
                          updateScenarioSubject(sub.key, {
                            enabled: e.target.checked,
                            coefficient: e.target.checked && sub.coefficient === 0 ? 3 : sub.coefficient,
                          })
                        }
                        className="accent-[var(--subj-accent)] w-4 h-4"
                      />
                      <span>{sub.label}</span>
                    </label>

                    <div className="md:col-span-5 flex items-center gap-3">
                      <input
                        type="range"
                        disabled={!sub.enabled}
                        min={0}
                        max={sub.maxScore}
                        value={sub.rawScore}
                        onChange={(e) =>
                          updateScenarioSubject(sub.key, { rawScore: Number(e.target.value) })
                        }
                        className="flex-1 accent-[var(--subj-accent)]"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          disabled={!sub.enabled}
                          min={0}
                          max={sub.maxScore}
                          value={sub.rawScore}
                          onChange={(e) =>
                            updateScenarioSubject(sub.key, {
                              rawScore: Math.max(0, Math.min(sub.maxScore, Number(e.target.value) || 0)),
                            })
                          }
                          className="ep-input !py-1 !px-2 w-16 text-right text-xs tabular-nums"
                        />
                        <span className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                          / {sub.maxScore} ({ratioPct}%)
                        </span>
                      </div>
                    </div>

                    <div className="md:col-span-3 flex items-center justify-end gap-2">
                      <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                        კოეფიციენტი:
                      </span>
                      <input
                        type="number"
                        disabled={!sub.enabled}
                        min={0}
                        max={12}
                        value={sub.coefficient}
                        onChange={(e) =>
                          updateScenarioSubject(sub.key, {
                            coefficient: Math.max(0, Math.min(12, Number(e.target.value) || 0)),
                          })
                        }
                        className="ep-input !py-1 !px-2 w-16 text-right text-xs font-bold tabular-nums"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--muted)' }}>
              <span>
                შენიშვნა: საკონკურსო ქულა და გრანტის ზონა დათვლილია ნედლი ქულის სკალირებულ ქულაზე მიახლოებით (საბოლოო სკალირება დამოკიდებულია ნაკადის საშუალო შედეგზე).
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!activeScenario) return;
                  activeScenario.subjects.forEach((s) =>
                    updateScenarioSubject(s.key, { rawScore: Math.round(s.maxScore * 0.75) })
                  );
                }}
                className="ep-btn !py-1 !px-2 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <RotateCcw size={12} />
                <span>75% ნიმუში</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* TAB 3: SCIENTIFIC CALCULATOR */}
      {activeTab === 'scientific' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div
            className="xl:col-span-8 rounded-2xl p-4 space-y-3"
            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
                  className="ep-btn primary !py-1 !px-2.5 text-xs font-extrabold tabular-nums"
                >
                  {angleMode}
                </button>
                <span className="text-xs font-bold tabular-nums px-2 py-1 rounded" style={{ background: 'var(--card-2)', color: 'var(--muted)' }}>
                  M = {sciMem}
                </span>
                <span className="text-xs font-bold tabular-nums px-2 py-1 rounded" style={{ background: 'var(--card-2)', color: 'var(--muted)' }}>
                  ANS = {sciAns}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {(['MC', 'MR', 'M+', 'M-'] as const).map((mBtn) => (
                  <button
                    key={mBtn}
                    type="button"
                    onClick={() => {
                      if (mBtn === 'MC') setSciMem(0);
                      else if (mBtn === 'MR') setSciExpr((p) => `${p}${sciMem}`);
                      else if (mBtn === 'M+' && sciLiveEval.ok) setSciMem((v) => v + sciLiveEval.value);
                      else if (mBtn === 'M-' && sciLiveEval.ok) setSciMem((v) => v - sciLiveEval.value);
                    }}
                    className="ep-btn !py-1 !px-2 text-[11px] font-bold"
                  >
                    {mBtn}
                  </button>
                ))}
              </div>
            </div>

            {/* Display */}
            <div
              className="rounded-xl p-3 space-y-1.5"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <input
                ref={sciInputRef}
                type="text"
                value={sciExpr}
                onChange={(e) => setSciExpr(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === '=') && sciLiveEval.ok) {
                    e.preventDefault();
                    setSciAns(sciLiveEval.value);
                    setSciHistory((h) => [{ expr: sciExpr, result: sciLiveEval.display }, ...h.slice(0, 14)]);
                    setSciExpr(sciLiveEval.display);
                  }
                }}
                placeholder="მაგ: sin(45)^2 + cos(45)^2"
                className="w-full bg-transparent border-0 outline-none text-base sm:text-lg font-mono font-bold"
                style={{ color: 'var(--text)' }}
              />
              <div
                className="text-right text-2xl sm:text-3xl font-extrabold tabular-nums truncate"
                style={{ color: sciLiveEval.ok ? 'var(--subj-text)' : 'var(--bad)' }}
              >
                {sciLiveEval.ok ? `= ${sciLiveEval.display}` : sciLiveEval.error}
              </div>
            </div>

            {/* Keypad Grid */}
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
              {[
                { label: 'sin', ins: 'sin(' },
                { label: 'cos', ins: 'cos(' },
                { label: 'tan', ins: 'tan(' },
                { label: 'asin', ins: 'asin(' },
                { label: 'acos', ins: 'acos(' },
                { label: 'atan', ins: 'atan(' },
                { label: 'ln', ins: 'ln(' },
                { label: 'log', ins: 'log(' },
                { label: 'log₂', ins: 'log2(' },
                { label: '√', ins: 'sqrt(' },
                { label: '∛', ins: 'cbrt(' },
                { label: 'abs', ins: 'abs(' },
                { label: 'π', ins: 'pi' },
                { label: 'e', ins: 'e' },
                { label: 'xʸ', ins: '^' },
                { label: 'n!', ins: '!' },
                { label: '(', ins: '(' },
                { label: ')', ins: ')' },
                { label: '7', ins: '7' },
                { label: '8', ins: '8' },
                { label: '9', ins: '9' },
                { label: '÷', ins: '/' },
                { label: '%', ins: '%' },
                { label: 'ANS', ins: 'ans' },
                { label: '4', ins: '4' },
                { label: '5', ins: '5' },
                { label: '6', ins: '6' },
                { label: '×', ins: '*' },
                { label: 'x²', ins: '^2' },
                { label: '10ˣ', ins: '10^' },
                { label: '1', ins: '1' },
                { label: '2', ins: '2' },
                { label: '3', ins: '3' },
                { label: '−', ins: '-' },
                { label: 'exp', ins: 'exp(' },
                { label: '0', ins: '0' },
                { label: '.', ins: '.' },
                { label: '+', ins: '+' },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => setSciExpr((p) => p + btn.ins)}
                  className="ep-btn !py-2 !px-1 text-xs sm:text-sm font-bold tabular-nums min-h-[38px]"
                >
                  {btn.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSciExpr((p) => p.slice(0, -1))}
                className="ep-btn !py-2 !px-1 text-xs font-bold flex items-center justify-center min-h-[38px]"
                title="წაშლა"
              >
                <Delete size={14} />
              </button>
              <button
                type="button"
                onClick={() => setSciExpr('')}
                className="ep-btn danger-btn !py-2 !px-1 text-xs font-extrabold min-h-[38px]"
              >
                AC
              </button>
              <button
                type="button"
                disabled={!sciLiveEval.ok}
                onClick={() => {
                  if (!sciLiveEval.ok) return;
                  setSciAns(sciLiveEval.value);
                  setSciHistory((h) => [{ expr: sciExpr, result: sciLiveEval.display }, ...h.slice(0, 14)]);
                  setSciExpr(sciLiveEval.display);
                }}
                className="ep-btn primary col-span-2 !py-2 text-sm font-extrabold min-h-[38px]"
              >
                = გამოთვლა
              </button>
            </div>
          </div>

          {/* Right Panel: Quadratic Solver & History */}
          <div className="xl:col-span-4 space-y-4">
            <div
              className="rounded-2xl p-4 space-y-2.5"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="text-sm font-extrabold font-serif-official">
                კვადრატული განტოლება (ax² + bx + c = 0)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] font-bold block mb-1" style={{ color: 'var(--muted)' }}>a</label>
                  <input type="number" value={quadA} onChange={(e) => setQuadA(e.target.value)} className="ep-input w-full !py-1.5 text-xs tabular-nums" />
                </div>
                <div>
                  <label className="text-[10px] font-bold block mb-1" style={{ color: 'var(--muted)' }}>b</label>
                  <input type="number" value={quadB} onChange={(e) => setQuadB(e.target.value)} className="ep-input w-full !py-1.5 text-xs tabular-nums" />
                </div>
                <div>
                  <label className="text-[10px] font-bold block mb-1" style={{ color: 'var(--muted)' }}>c</label>
                  <input type="number" value={quadC} onChange={(e) => setQuadC(e.target.value)} className="ep-input w-full !py-1.5 text-xs tabular-nums" />
                </div>
              </div>
              <div
                className="rounded-lg p-2.5 text-xs font-extrabold tabular-nums"
                style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)', border: '1px solid var(--subj-accent)' }}
              >
                {quadraticResult}
              </div>
            </div>

            <div
              className="rounded-2xl p-4 space-y-2"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold">ისტორია</div>
                {sciHistory.length > 0 && (
                  <button type="button" onClick={() => setSciHistory([])} className="ep-btn !py-0.5 !px-2 text-[10px]">
                    გასუფთავება
                  </button>
                )}
              </div>
              {sciHistory.length === 0 ? (
                <div className="text-xs py-3" style={{ color: 'var(--muted)' }}>
                  დააჭირე „= გამოთვლა“-ს შედეგების ისტორიაში შესანახად.
                </div>
              ) : (
                <div className="space-y-1 max-h-60 overflow-y-auto nice-scroll">
                  {sciHistory.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSciExpr(item.expr)}
                      className="w-full text-left rounded-lg px-2.5 py-1.5 cursor-pointer border-0 hover:bg-[var(--card-hover)]"
                      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                    >
                      <div className="text-[11px] font-mono truncate" style={{ color: 'var(--muted)' }}>{item.expr}</div>
                      <div className="text-xs font-extrabold tabular-nums" style={{ color: 'var(--subj-text)' }}>= {item.result}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ALL-IN-ONE CONVERTER */}
      {activeTab === 'converter' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl p-4 space-y-3"
            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
          >
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'currency', label: 'ვალუტა' },
                  { id: 'length', label: 'სიგრძე' },
                  { id: 'mass', label: 'მასა' },
                  { id: 'temperature', label: 'ტემპერატურა' },
                  { id: 'area', label: 'ფართობი' },
                  { id: 'volume', label: 'მოცულობა' },
                  { id: 'speed', label: 'სიჩქარე' },
                  { id: 'time', label: 'დრო' },
                  { id: 'data', label: 'მონაცემები' },
                  { id: 'pressure', label: 'წნევა' },
                ] as { id: ConverterCategoryKey; label: string }[]
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleChangeConvCategory(cat.id)}
                  className="ep-btn !py-1.5 !px-3 text-xs font-bold whitespace-nowrap"
                  style={{
                    background: convCat === cat.id ? 'var(--subj-soft)' : 'var(--card-2)',
                    color: convCat === cat.id ? 'var(--subj-text)' : 'var(--muted)',
                    borderColor: convCat === cat.id ? 'var(--subj-accent)' : 'var(--border)',
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-end pt-1">
              <div className="md:col-span-5 space-y-2">
                <label className="text-xs font-bold block" style={{ color: 'var(--muted)' }}>
                  საწყისი მნიშვნელობა და ერთეული
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={convAmount}
                    onChange={(e) => setConvAmount(e.target.value)}
                    className="ep-input w-36 text-sm font-extrabold tabular-nums"
                  />
                  <select
                    value={convFrom}
                    onChange={(e) => setConvFrom(e.target.value)}
                    className="ep-select flex-1 text-xs font-bold"
                  >
                    {converterUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="md:col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    const prevFrom = convFrom;
                    setConvFrom(convTo);
                    setConvTo(prevFrom);
                  }}
                  title="შეცვლა (Swap)"
                  className="ep-btn primary !p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center"
                >
                  <ArrowLeftRight size={15} />
                </button>
              </div>

              <div className="md:col-span-5 space-y-2">
                <label className="text-xs font-bold block" style={{ color: 'var(--muted)' }}>
                  შედეგი
                </label>
                <div className="flex gap-2">
                  <div
                    className="ep-input flex-1 text-base font-extrabold tabular-nums flex items-center"
                    style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)', borderColor: 'var(--subj-accent)' }}
                  >
                    {convertedValue === null
                      ? '—'
                      : Math.abs(convertedValue) >= 1000
                      ? convertedValue.toLocaleString('en-US', { maximumFractionDigits: 4 })
                      : Number(convertedValue.toPrecision(8))}
                  </div>
                  <select
                    value={convTo}
                    onChange={(e) => setConvTo(e.target.value)}
                    className="ep-select w-48 text-xs font-bold"
                  >
                    {converterUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {convCat === 'currency' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                  1 {convFrom} ={' '}
                  <strong style={{ color: 'var(--text)' }}>
                    {Number((((currencyRates[convTo] || 1) / (currencyRates[convFrom] || 1))).toPrecision(6))}
                  </strong>{' '}
                  {convTo} · წყარო: {currencySource === 'live' ? 'Live კურსები' : 'ქეშირებული'}
                  {currencyUpdatedAt
                    ? ` (${new Date(currencyUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
                    : ''}
                </div>
                <button
                  type="button"
                  disabled={currencyBusy}
                  onClick={loadCurrencyRates}
                  className="ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
                >
                  <RefreshCw size={12} className={currencyBusy ? 'animate-spin' : ''} />
                  <span>კურსის განახლება</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

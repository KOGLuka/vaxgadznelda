import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Delete,
  GripHorizontal,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import { evaluateMathExpr, type MathAngleMode } from '../utils/mathEval';

interface CompactCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenFullCalculator?: () => void;
}

const QUICK_UNITS: Record<
  'length' | 'mass' | 'temp' | 'speed',
  { label: string; units: { id: string; label: string; factor?: number }[] }
> = {
  length: {
    label: 'სიგრძე',
    units: [
      { id: 'm', label: 'მეტრი (m)', factor: 1 },
      { id: 'km', label: 'კილომეტრი (km)', factor: 1000 },
      { id: 'cm', label: 'სანტიმეტრი (cm)', factor: 0.01 },
      { id: 'mm', label: 'მილიმეტრი (mm)', factor: 0.001 },
      { id: 'mi', label: 'მილი (mi)', factor: 1609.344 },
      { id: 'nmi', label: 'საზღვაო მილი (nmi)', factor: 1852 },
    ],
  },
  mass: {
    label: 'მასა',
    units: [
      { id: 'kg', label: 'კილოგრამი (kg)', factor: 1 },
      { id: 'g', label: 'გრამი (g)', factor: 0.001 },
      { id: 'mg', label: 'მილიგრამი (mg)', factor: 0.000001 },
      { id: 'lb', label: 'ფუნტი (lb)', factor: 0.45359237 },
      { id: 't', label: 'ტონა (t)', factor: 1000 },
    ],
  },
  temp: {
    label: 'ტემპერატურა',
    units: [
      { id: 'C', label: 'ცელსიუსი (°C)' },
      { id: 'F', label: 'ფარენჰეიტი (°F)' },
      { id: 'K', label: 'კელვინი (K)' },
    ],
  },
  speed: {
    label: 'სიჩქარე',
    units: [
      { id: 'mps', label: 'მ/წმ', factor: 1 },
      { id: 'kmh', label: 'კმ/სთ', factor: 1 / 3.6 },
      { id: 'kn', label: 'კვანძი (kn)', factor: 1852 / 3600 },
    ],
  },
};

export const CompactCalculatorModal: React.FC<CompactCalculatorModalProps> = ({
  isOpen,
  onClose,
  onOpenFullCalculator,
}) => {
  const [tab, setTab] = useState<'calc' | 'conv'>('calc');
  const [minimized, setMinimized] = useState(false);
  const [expr, setExpr] = useState('');
  const [resultText, setResultText] = useState('0');
  const [errorText, setErrorText] = useState('');
  const [ans, setAns] = useState(0);
  const [angleMode, setAngleMode] = useState<MathAngleMode>('DEG');
  const [history, setHistory] = useState<{ e: string; r: string }[]>([]);

  // Quick converter state
  const [convCat, setConvCat] = useState<'length' | 'mass' | 'temp' | 'speed'>('length');
  const [convVal, setConvVal] = useState('1');
  const [convFrom, setConvFrom] = useState('km');
  const [convTo, setConvTo] = useState('m');

  // Floating position
  const [pos, setPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.max(12, window.innerWidth - 368) : 24,
    y: 78,
  }));
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );
  const calcInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const nx = Math.min(Math.max(8, d.origX + (e.clientX - d.startX)), window.innerWidth - 260);
      const ny = Math.min(Math.max(8, d.origY + (e.clientY - d.startY)), window.innerHeight - 64);
      setPos({ x: nx, y: ny });
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [isOpen]);

  useEffect(() => {
    const units = QUICK_UNITS[convCat].units;
    setConvFrom(units[0].id);
    setConvTo(units[1]?.id || units[0].id);
  }, [convCat]);

  const evaluateNow = (inputExpr = expr) => {
    const clean = inputExpr.trim();
    if (!clean) return;
    try {
      const val = evaluateMathExpr(clean, angleMode, ans);
      const formatted = Number.isInteger(val)
        ? String(val)
        : Number(val.toPrecision(10)).toString();
      setAns(val);
      setResultText(formatted);
      setErrorText('');
      setHistory((prev) => [{ e: clean, r: formatted }, ...prev.slice(0, 5)]);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'შეცდომა');
    }
  };

  useEffect(() => {
    if (!isOpen || minimized || tab !== 'calc') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      const isCalcInput = active && calcInputRef.current === active;
      const isOtherField =
        active &&
        !isCalcInput &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.isContentEditable);
      if (isOtherField) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        e.stopPropagation();
        evaluateNow();
        return;
      }

      if (isCalcInput) return;

      const keyMap: Record<string, string> = {
        ',': '.',
        '×': '*',
        '÷': '/',
        '−': '-',
      };
      const ch = keyMap[e.key] || e.key;
      if (/^[0-9.+\-*/()^%]$/.test(ch)) {
        e.preventDefault();
        e.stopPropagation();
        setErrorText('');
        setExpr((prev) => prev + ch);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        setErrorText('');
        setExpr((prev) => prev.slice(0, -1));
      } else if (e.key === 'Delete' || ch.toLowerCase() === 'c') {
        e.preventDefault();
        e.stopPropagation();
        setExpr('');
        setResultText('0');
        setErrorText('');
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, minimized, tab, expr, angleMode, ans, onClose]);

  if (!isOpen) return null;

  const appendToken = (t: string) => {
    setErrorText('');
    setExpr((prev) => prev + t);
  };

  const computeQuickConv = (): string => {
    const num = Number(convVal);
    if (!Number.isFinite(num)) return '—';
    if (convCat === 'temp') {
      let c = num;
      if (convFrom === 'F') c = (num - 32) * (5 / 9);
      if (convFrom === 'K') c = num - 273.15;
      let out = c;
      if (convTo === 'F') out = c * (9 / 5) + 32;
      if (convTo === 'K') out = c + 273.15;
      return Number(out.toPrecision(8)).toString();
    }
    const list = QUICK_UNITS[convCat].units;
    const fU = list.find((u) => u.id === convFrom);
    const tU = list.find((u) => u.id === convTo);
    if (!fU?.factor || !tU?.factor) return '—';
    const out = (num * fU.factor) / tU.factor;
    return Number(out.toPrecision(8)).toString();
  };

  return (
    <div
      role="dialog"
      aria-label="კომპაქტური სასწავლო კალკულატორი"
      className="dl-modal-panel fixed z-[920] w-[min(344px,calc(100vw-16px))] overflow-hidden"
      style={{
        left: `${Math.min(pos.x, Math.max(8, window.innerWidth - 352))}px`,
        top: `${Math.min(pos.y, Math.max(8, window.innerHeight - 120))}px`,
      }}
    >
      {/* Draggable Header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y };
        }}
        className="dl-modal-header px-3 py-2 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal size={14} style={{ color: 'var(--muted)' }} />
          <Calculator size={14} style={{ color: 'var(--subj-accent)' }} />
          <span className="text-xs font-extrabold truncate">კომპაქტური კალკულატორი</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onOpenFullCalculator && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullCalculator();
              }}
              title="სრული კალკულატორის გახსნა"
              className="px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer"
              style={{
                background: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--muted)',
              }}
            >
              სრული
            </button>
          )}
          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            title={minimized ? 'გაშლა' : 'ჩაკეცვა'}
            className="p-1 rounded hover:bg-[var(--card-hover)] cursor-pointer bg-transparent border-0"
            style={{ color: 'var(--muted)' }}
          >
            {minimized ? <Maximize2 size={13} /> : <Minimize2 size={13} />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="დახურვა"
            className="p-1 rounded hover:bg-[var(--card-hover)] cursor-pointer bg-transparent border-0"
            style={{ color: 'var(--muted)' }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="p-3 space-y-2.5">
          {/* Compact Mode Switch */}
          <div className="flex items-center justify-between gap-2">
            <div
              className="inline-flex p-0.5 rounded-lg"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <button
                type="button"
                onClick={() => setTab('calc')}
                className="px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer border-0"
                style={{
                  background: tab === 'calc' ? 'var(--card)' : 'transparent',
                  color: tab === 'calc' ? 'var(--subj-text)' : 'var(--muted)',
                }}
              >
                კალკულატორი
              </button>
              <button
                type="button"
                onClick={() => setTab('conv')}
                className="px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer border-0"
                style={{
                  background: tab === 'conv' ? 'var(--card)' : 'transparent',
                  color: tab === 'conv' ? 'var(--subj-text)' : 'var(--muted)',
                }}
              >
                კონვერტერი
              </button>
            </div>
            {tab === 'calc' && (
              <button
                type="button"
                onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
                className="px-2 py-1 rounded text-[10px] font-extrabold border cursor-pointer"
                style={{
                  background: 'var(--card-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--subj-text)',
                }}
              >
                {angleMode}
              </button>
            )}
          </div>

          {tab === 'calc' ? (
            <>
              {/* Display Screen */}
              <div
                className="rounded-lg p-2.5 space-y-1"
                style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}
              >
                <input
                  ref={calcInputRef}
                  type="text"
                  value={expr}
                  onChange={(e) => {
                    setErrorText('');
                    setExpr(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === '=') {
                      e.preventDefault();
                      evaluateNow();
                    }
                  }}
                  placeholder="მაგ: sqrt(144) + sin(30) * 5"
                  className="w-full bg-transparent border-0 outline-none text-xs font-mono"
                  style={{ color: 'var(--text)' }}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] truncate" style={{ color: 'var(--bad)' }}>
                    {errorText}
                  </span>
                  <span
                    className="text-lg font-extrabold font-mono tabular-nums truncate"
                    style={{ color: 'var(--subj-text)' }}
                  >
                    = {resultText}
                  </span>
                </div>
              </div>

              {/* Scientific Quick Row */}
              <div className="grid grid-cols-5 gap-1">
                {['sin(', 'cos(', 'tan(', 'sqrt(', 'log('].map((fn) => (
                  <button
                    key={fn}
                    type="button"
                    onClick={() => appendToken(fn)}
                    className="py-1 rounded text-[11px] font-bold border cursor-pointer"
                    style={{
                      background: 'var(--card-2)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    {fn.replace('(', '')}
                  </button>
                ))}
                {['π', 'e', '^', '(', ')'].map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => appendToken(sym)}
                    className="py-1 rounded text-[11px] font-bold border cursor-pointer"
                    style={{
                      background: 'var(--card-2)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    {sym}
                  </button>
                ))}
              </div>

              {/* Main Keypad */}
              <div className="grid grid-cols-4 gap-1.5 font-mono tabular-nums">
                {[
                  { label: 'C', action: () => { setExpr(''); setResultText('0'); setErrorText(''); }, muted: true },
                  { label: 'DEL', icon: true, action: () => setExpr((p) => p.slice(0, -1)), muted: true },
                  { label: 'Ans', action: () => appendToken('ans'), muted: true },
                  { label: '÷', action: () => appendToken('/'), accent: true },
                  { label: '7', action: () => appendToken('7') },
                  { label: '8', action: () => appendToken('8') },
                  { label: '9', action: () => appendToken('9') },
                  { label: '×', action: () => appendToken('*'), accent: true },
                  { label: '4', action: () => appendToken('4') },
                  { label: '5', action: () => appendToken('5') },
                  { label: '6', action: () => appendToken('6') },
                  { label: '−', action: () => appendToken('-'), accent: true },
                  { label: '1', action: () => appendToken('1') },
                  { label: '2', action: () => appendToken('2') },
                  { label: '3', action: () => appendToken('3') },
                  { label: '+', action: () => appendToken('+'), accent: true },
                  { label: '0', action: () => appendToken('0') },
                  { label: '.', action: () => appendToken('.') },
                  { label: '%', action: () => appendToken('%') },
                  { label: '=', action: () => evaluateNow(), primary: true },
                ].map((b) => (
                  <button
                    key={b.label}
                    type="button"
                    onClick={b.action}
                    className={`h-9 rounded-lg text-xs font-extrabold border flex items-center justify-center cursor-pointer ${
                      b.primary ? 'ep-oct-btn' : ''
                    }`}
                    style={{
                      background: b.primary
                        ? 'var(--subj-accent)'
                        : b.accent
                        ? 'var(--subj-soft)'
                        : 'var(--card-2)',
                      color: b.primary
                        ? '#fff'
                        : b.accent
                        ? 'var(--subj-text)'
                        : b.muted
                        ? 'var(--muted)'
                        : 'var(--text)',
                      borderColor: b.primary ? 'var(--subj-accent)' : 'var(--border)',
                    }}
                  >
                    {b.icon ? <Delete size={14} /> : b.label}
                  </button>
                ))}
              </div>

              {history.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {history.slice(0, 3).map((h, i) => (
                    <button
                      key={`${h.e}_${i}`}
                      type="button"
                      onClick={() => {
                        setExpr(h.e);
                        setResultText(h.r);
                      }}
                      className="px-2 py-0.5 rounded text-[10px] font-mono border truncate max-w-full cursor-pointer"
                      style={{
                        background: 'var(--card-2)',
                        borderColor: 'var(--border)',
                        color: 'var(--muted)',
                      }}
                    >
                      {h.e} = {h.r}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-4 gap-1">
                {(['length', 'mass', 'temp', 'speed'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setConvCat(k)}
                    className="py-1.5 rounded text-[11px] font-bold border cursor-pointer"
                    style={{
                      background: convCat === k ? 'var(--subj-soft)' : 'var(--card-2)',
                      borderColor: convCat === k ? 'var(--subj-accent)' : 'var(--border)',
                      color: convCat === k ? 'var(--subj-text)' : 'var(--muted)',
                    }}
                  >
                    {QUICK_UNITS[k].label}
                  </button>
                ))}
              </div>

              <input
                type="number"
                value={convVal}
                onChange={(e) => setConvVal(e.target.value)}
                className="ep-input w-full !py-2 text-sm font-mono tabular-nums"
                placeholder="მნიშვნელობა"
              />

              <div className="flex items-center gap-1.5">
                <select
                  value={convFrom}
                  onChange={(e) => setConvFrom(e.target.value)}
                  className="ep-select flex-1 !py-1.5 text-xs"
                >
                  {QUICK_UNITS[convCat].units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const prev = convFrom;
                    setConvFrom(convTo);
                    setConvTo(prev);
                  }}
                  className="ep-btn !p-1.5 min-w-[32px] min-h-[32px]"
                  title="შებრუნება"
                >
                  <ArrowLeftRight size={13} />
                </button>
                <select
                  value={convTo}
                  onChange={(e) => setConvTo(e.target.value)}
                  className="ep-select flex-1 !py-1.5 text-xs"
                >
                  {QUICK_UNITS[convCat].units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>

              <div
                className="rounded-lg p-3 text-right font-mono tabular-nums text-lg font-extrabold"
                style={{
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  color: 'var(--subj-text)',
                }}
              >
                {computeQuickConv()} {convTo}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import type { MaterialChartSpec } from '../types';

interface MaterialChartSvgProps {
  chart: MaterialChartSpec;
  compact?: boolean;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcSlice(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const span = Math.min(359.99, Math.max(0.1, endAngle - startAngle));
  const effEnd = startAngle + span;
  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, effEnd);
  const largeArc = span > 180 ? 1 : 0;

  if (innerR <= 0) {
    return [
      `M ${cx} ${cy}`,
      `L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
      `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
      'Z',
    ].join(' ');
  }

  const p3 = polarToCartesian(cx, cy, innerR, effEnd);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const MaterialChartSvg: React.FC<MaterialChartSvgProps> = ({ chart, compact = false }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const points = (chart.data || []).filter((d) => d && d.label.trim());
  const total = points.reduce((s, d) => s + Math.max(0, Number(d.value) || 0), 0);
  const unit = chart.unit ? ` ${chart.unit}` : '';

  if (points.length === 0) {
    return (
      <div
        className="rounded-xl p-3 text-xs"
        style={{ background: 'var(--card-2)', border: '1px solid var(--border)', color: 'var(--muted)' }}
      >
        გრაფის მონაცემები ცარიელია.
      </div>
    );
  }

  const isRadial = chart.type === 'pie' || chart.type === 'donut';
  const maxVal = Math.max(1, ...points.map((d) => Math.max(0, Number(d.value) || 0)));

  return (
    <div
      className="rounded-xl p-3.5 space-y-2.5"
      style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="text-xs sm:text-sm font-extrabold">{chart.title || 'ვიზუალური გრაფი'}</div>
        {hoverIdx !== null && points[hoverIdx] && (
          <div className="text-xs font-bold tabular-nums" style={{ color: 'var(--subj-text)' }}>
            {points[hoverIdx].label}: {points[hoverIdx].value}
            {unit}
            {total > 0
              ? ` (${Math.round(((Math.max(0, points[hoverIdx].value) || 0) / total) * 100)}%)`
              : ''}
          </div>
        )}
      </div>

      {isRadial ? (
        <div className={`flex ${compact ? 'flex-col' : 'flex-col sm:flex-row'} items-center gap-4`}>
          <svg
            viewBox="0 0 180 180"
            className="w-40 h-40 shrink-0 select-none"
            role="img"
            aria-label={chart.title}
          >
            {(() => {
              const denom = total > 0 ? total : points.length;
              let accAngle = 0;
              return points.map((pt, idx) => {
                const val = total > 0 ? Math.max(0, Number(pt.value) || 0) : 1;
                const sliceAngle = (val / denom) * 360;
                const d = describeArcSlice(
                  90,
                  90,
                  hoverIdx === idx ? 78 : 74,
                  chart.type === 'donut' ? 42 : 0,
                  accAngle,
                  accAngle + sliceAngle
                );
                accAngle += sliceAngle;
                return (
                  <path
                    key={`${pt.label}-${idx}`}
                    d={d}
                    fill={pt.color || '#38bdf8'}
                    stroke="var(--card-2)"
                    strokeWidth="2"
                    onMouseEnter={() => setHoverIdx(idx)}
                    onMouseLeave={() => setHoverIdx(null)}
                    className="cursor-pointer transition-all duration-150"
                  />
                );
              });
            })()}
            {chart.type === 'donut' && (
              <g>
                <text
                  x="90"
                  y="86"
                  textAnchor="middle"
                  fill="var(--text)"
                  fontSize="16"
                  fontWeight="800"
                  className="tabular-nums"
                >
                  {total}
                </text>
                <text x="90" y="103" textAnchor="middle" fill="var(--muted)" fontSize="10">
                  {chart.unit || 'სულ'}
                </text>
              </g>
            )}
          </svg>

          <div className="flex-1 w-full space-y-1.5 min-w-0">
            {points.map((pt, idx) => {
              const pct = total > 0 ? Math.round((Math.max(0, pt.value) / total) * 100) : 0;
              return (
                <div
                  key={`${pt.label}-${idx}`}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="flex items-center justify-between gap-2 text-xs px-2 py-1 rounded-lg transition-colors"
                  style={{
                    background: hoverIdx === idx ? 'var(--card)' : 'transparent',
                  }}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ background: pt.color || '#38bdf8' }}
                    />
                    <span className="truncate font-semibold">{pt.label}</span>
                  </span>
                  <span className="font-bold tabular-nums shrink-0">
                    {pt.value}
                    {unit} <span style={{ color: 'var(--muted)' }}>({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : chart.type === 'bar' ? (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 420 185"
            className="w-full max-w-[520px] h-auto select-none"
            role="img"
            aria-label={chart.title}
          >
            {/* Gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = 145 - t * 115;
              const tickVal = Math.round(maxVal * t);
              return (
                <g key={t}>
                  <line x1="38" y1={y} x2="408" y2={y} stroke="var(--border)" strokeDasharray="3 3" />
                  <text
                    x="32"
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--muted)"
                    fontSize="9"
                    className="tabular-nums"
                  >
                    {tickVal}
                  </text>
                </g>
              );
            })}
            {points.map((pt, idx) => {
              const plotW = 360;
              const slotW = plotW / points.length;
              const barW = Math.min(44, Math.max(14, slotW * 0.62));
              const cx = 42 + slotW * idx + slotW / 2;
              const val = Math.max(0, Number(pt.value) || 0);
              const h = (val / maxVal) * 115;
              const y = 145 - h;
              const shortLabel = pt.label.length > 10 ? `${pt.label.slice(0, 9)}…` : pt.label;
              return (
                <g
                  key={`${pt.label}-${idx}`}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={cx - barW / 2}
                    y={y}
                    width={barW}
                    height={Math.max(2, h)}
                    rx="4"
                    fill={pt.color || '#38bdf8'}
                    opacity={hoverIdx === null || hoverIdx === idx ? 1 : 0.65}
                  />
                  <text
                    x={cx}
                    y={y - 4}
                    textAnchor="middle"
                    fill="var(--text)"
                    fontSize="9.5"
                    fontWeight="700"
                    className="tabular-nums"
                  >
                    {val}
                  </text>
                  <text x={cx} y="162" textAnchor="middle" fill="var(--muted)" fontSize="9.5">
                    {shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        /* Line or Area Chart */
        <div className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 420 185"
            className="w-full max-w-[520px] h-auto select-none"
            role="img"
            aria-label={chart.title}
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = 145 - t * 115;
              const tickVal = Math.round(maxVal * t);
              return (
                <g key={t}>
                  <line x1="38" y1={y} x2="408" y2={y} stroke="var(--border)" strokeDasharray="3 3" />
                  <text
                    x="32"
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--muted)"
                    fontSize="9"
                    className="tabular-nums"
                  >
                    {tickVal}
                  </text>
                </g>
              );
            })}
            {(() => {
              const coords = points.map((pt, idx) => {
                const x =
                  points.length === 1 ? 220 : 54 + (idx / (points.length - 1)) * 340;
                const val = Math.max(0, Number(pt.value) || 0);
                const y = 145 - (val / maxVal) * 115;
                return { x, y, pt, val };
              });
              const linePath = coords
                .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
                .join(' ');
              const areaPath =
                coords.length > 0
                  ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} 145 L ${coords[0].x.toFixed(1)} 145 Z`
                  : '';
              const strokeColor = points[0]?.color || 'var(--subj-accent)';
              return (
                <>
                  {chart.type === 'area' && areaPath && (
                    <path d={areaPath} fill={strokeColor} fillOpacity="0.18" />
                  )}
                  {coords.length > 1 && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  )}
                  {coords.map((c, idx) => {
                    const shortLabel =
                      c.pt.label.length > 10 ? `${c.pt.label.slice(0, 9)}…` : c.pt.label;
                    return (
                      <g
                        key={`${c.pt.label}-${idx}`}
                        onMouseEnter={() => setHoverIdx(idx)}
                        onMouseLeave={() => setHoverIdx(null)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r={hoverIdx === idx ? 5.5 : 4}
                          fill={c.pt.color || strokeColor}
                          stroke="var(--card)"
                          strokeWidth="1.5"
                        />
                        <text
                          x={c.x}
                          y={c.y - 8}
                          textAnchor="middle"
                          fill="var(--text)"
                          fontSize="9.5"
                          fontWeight="700"
                          className="tabular-nums"
                        >
                          {c.val}
                        </text>
                        <text x={c.x} y="162" textAnchor="middle" fill="var(--muted)" fontSize="9.5">
                          {shortLabel}
                        </text>
                      </g>
                    );
                  })}
                </>
              );
            })()}
          </svg>
        </div>
      )}
    </div>
  );
};

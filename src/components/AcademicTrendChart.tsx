import React, { useState } from 'react';
import { SUBJECT_META, SubjectKey, TermTrendPoint } from '../utils/academicAnalytics';

interface AcademicTrendChartProps {
  data: TermTrendPoint[];
  selectedGradeLabel: string;
}

type SeriesKey = 'composite' | SubjectKey;

const SERIES_OPTIONS: Array<{
  key: SeriesKey;
  label: string;
  color: string;
  activeClass: string;
}> = [
  {
    key: 'composite',
    label: 'Composite',
    color: '#4f46e5',
    activeClass: 'bg-indigo-50 text-indigo-900 border-indigo-500 font-semibold',
  },
  {
    key: 'khmer',
    label: SUBJECT_META.khmer.shortLabel,
    color: SUBJECT_META.khmer.color,
    activeClass: 'bg-blue-50 text-blue-900 border-blue-500 font-semibold',
  },
  {
    key: 'math',
    label: SUBJECT_META.math.shortLabel,
    color: SUBJECT_META.math.color,
    activeClass: 'bg-emerald-50 text-emerald-900 border-emerald-500 font-semibold',
  },
  {
    key: 'science',
    label: SUBJECT_META.science.shortLabel,
    color: SUBJECT_META.science.color,
    activeClass: 'bg-amber-50 text-amber-900 border-amber-500 font-semibold',
  },
  {
    key: 'socialStudies',
    label: SUBJECT_META.socialStudies.shortLabel,
    color: SUBJECT_META.socialStudies.color,
    activeClass: 'bg-violet-50 text-violet-900 border-violet-500 font-semibold',
  },
];

export const AcademicTrendChart: React.FC<AcademicTrendChartProps> = ({
  data,
  selectedGradeLabel,
}) => {
  const [activeSeries, setActiveSeries] = useState<Record<SeriesKey, boolean>>({
    composite: true,
    khmer: true,
    math: true,
    science: true,
    socialStudies: true,
  });
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const toggleSeries = (key: SeriesKey) => {
    setActiveSeries((prev) => {
      const enabledCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && enabledCount === 1) return prev;
      return { ...prev, [key]: !prev[key] };
    });
  };

  if (data.length === 0) {
    return (
      <section className="bg-white border border-indigo-100 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Academic Term Trajectory
        </h2>
        <p className="mt-8 text-sm text-slate-500 text-center py-12">
          No term data matches the current filter selection.
        </p>
      </section>
    );
  }

  const width = 680;
  const height = 270;
  const padLeft = 56;
  const padRight = 42;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yMin = 45;
  const yMax = 100;
  const yTicks = [50, 62, 75, 88, 100];

  const getX = (idx: number) => {
    if (data.length === 1) return padLeft + plotW / 2;
    return padLeft + (idx / (data.length - 1)) * plotW;
  };

  const getY = (val: number) => {
    const clamped = Math.min(yMax, Math.max(yMin, val));
    return padTop + ((yMax - clamped) / (yMax - yMin)) * plotH;
  };

  const buildPath = (key: SeriesKey): string => {
    const pts: Array<{ x: number; y: number }> = [];
    data.forEach((pt, idx) => {
      const raw = pt[key];
      if (raw !== null && raw !== undefined) {
        pts.push({ x: getX(idx), y: getY(raw) });
      }
    });
    if (pts.length === 0) return '';
    return pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
  };

  const buildAreaPath = (key: SeriesKey): string => {
    const pts: Array<{ x: number; y: number }> = [];
    data.forEach((pt, idx) => {
      const raw = pt[key];
      if (raw !== null && raw !== undefined) {
        pts.push({ x: getX(idx), y: getY(raw) });
      }
    });
    if (pts.length < 2) return '';
    const linePart = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const baselineY = (padTop + plotH).toFixed(1);
    return `${linePart} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY} L ${pts[0].x.toFixed(1)} ${baselineY} Z`;
  };

  const focusIdx = hoveredIdx !== null ? hoveredIdx : data.length - 1;
  const focusedPoint = data[focusIdx];
  const compositeArea = activeSeries.composite ? buildAreaPath('composite') : '';

  return (
    <section
      className="bg-white border border-indigo-100 rounded-xl p-5 flex flex-col justify-between"
      aria-label="Academic Term Trajectory Chart"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Academic Term Trajectory
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            MoEYS Khmer curriculum progression · {selectedGradeLabel}
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Toggle subject trend lines"
        >
          {SERIES_OPTIONS.map((opt) => {
            const isActive = activeSeries[opt.key];
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => toggleSeries(opt.key)}
                aria-pressed={isActive}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? opt.activeClass
                    : 'bg-white text-slate-500 border-slate-200 font-medium hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{
                    backgroundColor: opt.color,
                    opacity: isActive ? 1 : 0.35,
                  }}
                  aria-hidden="true"
                />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label={`Line chart of academic scores across ${data.length} terms`}
        >
          <defs>
            <linearGradient id="compositeAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal gridlines */}
          {yTicks.map((tick) => {
            const y = getY(tick);
            const isTarget = tick === 75;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={isTarget ? '#818cf8' : '#e2e8f0'}
                  strokeDasharray={isTarget ? '4 4' : undefined}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[11px] font-mono tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          <text
            x={width - padRight}
            y={getY(75) + 12}
            textAnchor="end"
            className="fill-indigo-600 text-[10px] font-medium"
          >
            Proficient Target (75%)
          </text>

          {/* Subtle area shading for Composite */}
          {compositeArea && (
            <path d={compositeArea} fill="url(#compositeAreaGrad)" />
          )}

          {/* Hover vertical guide */}
          {focusedPoint && (
            <line
              x1={getX(focusIdx)}
              y1={padTop}
              x2={getX(focusIdx)}
              y2={padTop + plotH}
              stroke="#c7d2fe"
              strokeWidth={1.5}
            />
          )}

          {/* Series paths */}
          {SERIES_OPTIONS.map((opt) => {
            if (!activeSeries[opt.key]) return null;
            const pathD = buildPath(opt.key);
            if (!pathD) return null;
            return (
              <path
                key={opt.key}
                d={pathD}
                fill="none"
                stroke={opt.color}
                strokeWidth={opt.key === 'composite' ? 2.75 : 2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}

          {/* Data points & X-axis labels */}
          {data.map((pt, idx) => {
            const x = getX(idx);
            const isFocused = idx === focusIdx;
            return (
              <g key={pt.term}>
                <text
                  x={x}
                  y={height - 12}
                  textAnchor="middle"
                  className={`text-[11px] ${
                    isFocused ? 'fill-indigo-950 font-semibold' : 'fill-slate-500'
                  }`}
                >
                  {pt.term}
                </text>

                {SERIES_OPTIONS.map((opt) => {
                  if (!activeSeries[opt.key]) return null;
                  const val = pt[opt.key];
                  if (val === null || val === undefined) return null;
                  return (
                    <circle
                      key={opt.key}
                      cx={x}
                      cy={getY(val)}
                      r={isFocused ? 4.5 : 3.2}
                      fill="#ffffff"
                      stroke={opt.color}
                      strokeWidth={2.2}
                    />
                  );
                })}

                {/* Transparent hover column for reliable interaction */}
                <rect
                  x={x - Math.max(24, plotW / Math.max(data.length, 2) / 2)}
                  y={padTop}
                  width={Math.max(48, plotW / Math.max(data.length, 2))}
                  height={plotH + 28}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Focused term readout bar */}
      {focusedPoint && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-slate-600">
            <span className="font-semibold text-indigo-950">{focusedPoint.term}</span>
            <span className="mx-1.5 text-slate-300">·</span>
            <span className="font-mono tabular-nums">{focusedPoint.studentCount}</span> records
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
            {SERIES_OPTIONS.filter((o) => activeSeries[o.key]).map((opt) => {
              const val = focusedPoint[opt.key];
              return (
                <div key={opt.key} className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-xs"
                    style={{ backgroundColor: opt.color }}
                    aria-hidden="true"
                  />
                  <span className="font-sans text-slate-500">{opt.label}:</span>
                  <span className="font-semibold text-slate-900">
                    {val !== null && val !== undefined ? `${val.toFixed(1)}%` : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

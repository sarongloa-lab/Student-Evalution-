import React, { useState } from 'react';
import {
  GRADE_COLORS,
  GradeLevel,
  GradeMatrixRow,
  SUBJECT_META,
  SubjectKey,
} from '../utils/academicAnalytics';

interface GradeProgressionChartProps {
  matrix: GradeMatrixRow[];
  selectedGrade: GradeLevel | 'ALL';
  onSelectGrade: (grade: GradeLevel | 'ALL') => void;
}

type MetricKey = 'composite' | SubjectKey;

const METRIC_TABS: Array<{ key: MetricKey; label: string; color: string }> = [
  { key: 'composite', label: 'Composite', color: '#4f46e5' },
  { key: 'khmer', label: SUBJECT_META.khmer.shortLabel, color: SUBJECT_META.khmer.color },
  { key: 'math', label: SUBJECT_META.math.shortLabel, color: SUBJECT_META.math.color },
  { key: 'science', label: SUBJECT_META.science.shortLabel, color: SUBJECT_META.science.color },
  {
    key: 'socialStudies',
    label: SUBJECT_META.socialStudies.shortLabel,
    color: SUBJECT_META.socialStudies.color,
  },
];

export const GradeProgressionChart: React.FC<GradeProgressionChartProps> = ({
  matrix,
  selectedGrade,
  onSelectGrade,
}) => {
  const [metric, setMetric] = useState<MetricKey>('composite');
  const [hoveredGrade, setHoveredGrade] = useState<GradeLevel | null>(null);

  const activeColor = METRIC_TABS.find((t) => t.key === metric)?.color ?? '#4f46e5';

  const width = 640;
  const height = 270;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yMin = 40;
  const yMax = 100;
  const yTicks = [50, 62, 75, 88, 100];

  const getY = (val: number) => {
    const clamped = Math.min(yMax, Math.max(yMin, val));
    return padTop + ((yMax - clamped) / (yMax - yMin)) * plotH;
  };

  const colWidth = plotW / matrix.length;
  const barWidth = Math.min(40, colWidth * 0.56);

  const activeHoverRow = hoveredGrade
    ? matrix.find((m) => m.grade === hoveredGrade)
    : null;

  return (
    <section
      className="bg-white border border-indigo-100 rounded-xl p-5 flex flex-col justify-between"
      aria-label="K4 to Grade 5 Progression Chart"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            K4 to Grade 5 Progression
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click a grade bar to isolate that cohort across the dashboard
          </p>
        </div>

        <div
          className="inline-flex flex-wrap items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg"
          role="tablist"
          aria-label="Subject metric for K4 to Grade 5 comparison"
        >
          {METRIC_TABS.map((tab) => {
            const active = metric === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMetric(tab.key)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: tab.color, opacity: active ? 1 : 0.45 }}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Bar chart comparing average scores from K4 through Grade 5"
        >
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

          {matrix.map((row, idx) => {
            const val = row[metric];
            const centerX = padLeft + colWidth * idx + colWidth / 2;
            const barX = centerX - barWidth / 2;
            const isSelected = selectedGrade === row.grade;
            const isDimmed =
              selectedGrade !== 'ALL' && selectedGrade !== row.grade;
            const barTop = val !== null ? getY(val) : padTop + plotH;
            const barHeight = Math.max(0, padTop + plotH - barTop);
            const barColor =
              metric === 'composite' ? GRADE_COLORS[row.grade] : activeColor;

            return (
              <g
                key={row.grade}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredGrade(row.grade)}
                onMouseLeave={() => setHoveredGrade(null)}
                onClick={() =>
                  onSelectGrade(isSelected ? 'ALL' : row.grade)
                }
              >
                <rect
                  x={barX}
                  y={padTop}
                  width={barWidth}
                  height={plotH}
                  rx={5}
                  fill="#f8fafc"
                />
                {val !== null ? (
                  <>
                    <rect
                      x={barX}
                      y={barTop}
                      width={barWidth}
                      height={barHeight}
                      rx={5}
                      fill={barColor}
                      opacity={isDimmed ? 0.3 : 1}
                    />
                    <text
                      x={centerX}
                      y={barTop - 6}
                      textAnchor="middle"
                      className={`text-[11px] font-mono tabular-nums ${
                        isSelected || hoveredGrade === row.grade
                          ? 'fill-slate-900 font-semibold'
                          : 'fill-slate-600'
                      }`}
                    >
                      {val.toFixed(1)}
                    </text>
                  </>
                ) : (
                  <text
                    x={centerX}
                    y={padTop + plotH - 8}
                    textAnchor="middle"
                    className="fill-slate-300 text-[10px] font-mono"
                  >
                    —
                  </text>
                )}

                <text
                  x={centerX}
                  y={height - 12}
                  textAnchor="middle"
                  className={`text-[11px] ${
                    isSelected
                      ? 'fill-indigo-700 font-semibold'
                      : 'fill-slate-600 font-medium'
                  }`}
                >
                  {row.grade.replace('Grade ', 'G')}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        {activeHoverRow ? (
          <>
            <span className="whitespace-nowrap">
              <strong className="text-slate-900">{activeHoverRow.grade}</strong>
              <span className="mx-1.5 text-slate-300">·</span>
              <span className="font-mono tabular-nums">{activeHoverRow.studentCount}</span> students
            </span>
            <span className="font-mono tabular-nums whitespace-nowrap">
              Proficient+: <strong className="text-slate-900">{activeHoverRow.proficientPct}%</strong>
            </span>
          </>
        ) : (
          <>
            <span>Benchmark: 75.0% Proficient</span>
            <span className="font-mono tabular-nums whitespace-nowrap">
              {selectedGrade === 'ALL' ? 'Scope: K4–Grade 5' : `Isolated: ${selectedGrade}`}
            </span>
          </>
        )}
      </div>
    </section>
  );
};

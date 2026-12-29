import React from 'react';
import {
  BandDistributionItem,
  GRADE_COLORS,
  GradeLevel,
  GradeMatrixRow,
  PerformanceBand,
  SUBJECT_META,
} from '../utils/academicAnalytics';

interface BandDistributionPanelProps {
  distribution: BandDistributionItem[];
  selectedBand: PerformanceBand | 'ALL';
  onSelectBand: (band: PerformanceBand | 'ALL') => void;
  gradeMatrix: GradeMatrixRow[];
  selectedGrade: GradeLevel | 'ALL';
  onSelectGrade: (grade: GradeLevel | 'ALL') => void;
}

const BAND_COLORS: Record<
  PerformanceBand,
  { bar: string; text: string; surface: string; activeSurface: string; range: string }
> = {
  Exceeding: {
    bar: '#059669',
    text: 'text-emerald-800',
    surface: 'bg-emerald-50/65 border-emerald-200/80 hover:border-emerald-400',
    activeSurface: 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/20',
    range: '88–100%',
  },
  Proficient: {
    bar: '#0284c7',
    text: 'text-sky-800',
    surface: 'bg-sky-50/65 border-sky-200/80 hover:border-sky-400',
    activeSurface: 'bg-sky-50 border-sky-600 ring-2 ring-sky-500/20',
    range: '75–87.9%',
  },
  Developing: {
    bar: '#d97706',
    text: 'text-amber-800',
    surface: 'bg-amber-50/65 border-amber-200/80 hover:border-amber-400',
    activeSurface: 'bg-amber-50 border-amber-600 ring-2 ring-amber-500/20',
    range: '62–74.9%',
  },
  'Needs Support': {
    bar: '#e11d48',
    text: 'text-rose-800',
    surface: 'bg-rose-50/65 border-rose-200/80 hover:border-rose-400',
    activeSurface: 'bg-rose-50 border-rose-600 ring-2 ring-rose-500/20',
    range: '< 62%',
  },
};

export const BandDistributionPanel: React.FC<BandDistributionPanelProps> = ({
  distribution,
  selectedBand,
  onSelectBand,
  gradeMatrix,
  selectedGrade,
  onSelectGrade,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Proficiency Band Distribution */}
      <section className="lg:col-span-4 bg-white border border-indigo-100 rounded-xl p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Mastery Distribution
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click a band to filter student roster
            </p>
          </div>
          {selectedBand !== 'ALL' && (
            <button
              type="button"
              onClick={() => onSelectBand('ALL')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              Clear band
            </button>
          )}
        </div>

        <div className="space-y-3">
          {distribution.map((item) => {
            const style = BAND_COLORS[item.band];
            const isSelected = selectedBand === item.band;
            return (
              <button
                key={item.band}
                type="button"
                onClick={() => onSelectBand(isSelected ? 'ALL' : item.band)}
                aria-pressed={isSelected}
                className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                  isSelected ? style.activeSurface : style.surface
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className={`font-semibold ${style.text}`}>
                    {item.band}
                  </span>
                  <span className="font-mono tabular-nums font-medium text-slate-700">
                    {item.count} ({item.percentage.toFixed(0)}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-white/90 rounded-sm overflow-hidden">
                  <div
                    className="h-full rounded-sm transition-all duration-200"
                    style={{
                      width: `${Math.max(item.percentage, item.count > 0 ? 3 : 0)}%`,
                      backgroundColor: style.bar,
                    }}
                  />
                </div>
                <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                  Threshold: {style.range}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Grade Cohort Matrix K4 to Grade 5 */}
      <section className="lg:col-span-8 bg-white border border-indigo-100 rounded-xl p-5 overflow-hidden">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Grade Cohort Subject Matrix
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              MoEYS Khmer general curriculum mean scores across K4 through Grade 5
            </p>
          </div>
          {selectedGrade !== 'ALL' && (
            <button
              type="button"
              onClick={() => onSelectGrade('ALL')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              Show all grades
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-2.5 pr-3">Grade</th>
                <th className="py-2.5 px-3 text-right">Students</th>
                <th className="py-2.5 px-3 text-right">
                  <span className="inline-flex items-center justify-end gap-1.5">
                    <span
                      className="w-2 h-2 rounded-xs"
                      style={{ backgroundColor: SUBJECT_META.khmer.color }}
                      aria-hidden="true"
                    />
                    <span>Khmer</span>
                  </span>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <span className="inline-flex items-center justify-end gap-1.5">
                    <span
                      className="w-2 h-2 rounded-xs"
                      style={{ backgroundColor: SUBJECT_META.math.color }}
                      aria-hidden="true"
                    />
                    <span>Math</span>
                  </span>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <span className="inline-flex items-center justify-end gap-1.5">
                    <span
                      className="w-2 h-2 rounded-xs"
                      style={{ backgroundColor: SUBJECT_META.science.color }}
                      aria-hidden="true"
                    />
                    <span>Science</span>
                  </span>
                </th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center justify-end gap-1.5">
                    <span
                      className="w-2 h-2 rounded-xs"
                      style={{ backgroundColor: SUBJECT_META.socialStudies.color }}
                      aria-hidden="true"
                    />
                    <span>Social Studies</span>
                  </span>
                </th>
                <th className="py-2.5 px-3 text-right">Composite</th>
                <th className="py-2.5 pl-3 text-right">Growth</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {gradeMatrix.map((row) => {
                const isSelected = selectedGrade === row.grade;
                const formatScore = (val: number | null) =>
                  val !== null ? `${val.toFixed(1)}%` : '—';
                return (
                  <tr
                    key={row.grade}
                    className={`transition-colors ${
                      isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectGrade(isSelected ? 'ALL' : row.grade)
                        }
                        className={`inline-flex items-center gap-2 font-medium cursor-pointer hover:underline ${
                          isSelected ? 'text-indigo-700' : 'text-slate-900'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: GRADE_COLORS[row.grade] }}
                          aria-hidden="true"
                        />
                        <span>{row.grade}</span>
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.studentCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatScore(row.khmer)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatScore(row.math)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatScore(row.science)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatScore(row.socialStudies)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-indigo-950">
                      {formatScore(row.composite)}
                    </td>
                    <td
                      className={`py-2.5 pl-3 text-right font-mono tabular-nums font-medium ${
                        row.growthDelta === null
                          ? 'text-slate-400'
                          : row.growthDelta >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {row.growthDelta === null
                        ? '—'
                        : `${row.growthDelta >= 0 ? '+' : ''}${row.growthDelta.toFixed(1)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

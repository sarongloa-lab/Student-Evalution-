import React from 'react';
import { AlertTriangle, Award, TrendingUp, Users } from 'lucide-react';
import { DashboardMetrics, PerformanceBand } from '../utils/academicAnalytics';
import {
  formatCounterPercent,
  formatSignedGrowthPoints,
} from '../utils/counterAnimation';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

interface KpiSummaryStripProps {
  metrics: DashboardMetrics;
  selectedGradeLabel: string;
  selectedBand: PerformanceBand | 'ALL';
  onToggleSupportFilter: () => void;
}

export const KpiSummaryStrip: React.FC<KpiSummaryStripProps> = ({
  metrics,
  selectedGradeLabel,
  selectedBand,
  onToggleSupportFilter,
}) => {
  const hasStudents = metrics.totalStudents > 0;

  const animatedTotalStudents = useAnimatedNumber(metrics.totalStudents, {
    decimals: 0,
    durationMs: 460,
  });
  const animatedMeanComposite = useAnimatedNumber(
    hasStudents ? metrics.meanComposite : 0,
    {
      decimals: 1,
      durationMs: 520,
      enabled: hasStudents,
    }
  );
  const animatedProficiencyRate = useAnimatedNumber(
    hasStudents ? metrics.proficiencyRate : 0,
    {
      decimals: 1,
      durationMs: 520,
      enabled: hasStudents,
    }
  );
  const animatedGrowthDelta = useAnimatedNumber(
    hasStudents ? metrics.meanGrowthDelta : 0,
    {
      decimals: 1,
      durationMs: 520,
      enabled: hasStudents,
    }
  );
  const animatedAttendance = useAnimatedNumber(
    metrics.meanAttendance !== null ? metrics.meanAttendance : 0,
    {
      decimals: 1,
      durationMs: 520,
      enabled: metrics.meanAttendance !== null,
    }
  );
  const animatedSupportCount = useAnimatedNumber(metrics.supportNeededCount, {
    decimals: 0,
    durationMs: 460,
  });

  return (
    <section
      aria-label="Key Academic Metrics"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      <div className="bg-blue-50/85 border border-blue-200 rounded-xl p-4 flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-blue-800">
            Students Analyzed
          </div>
          <div
            data-testid="kpi-total-students"
            className="text-2xl font-bold font-mono tabular-nums text-blue-950 mt-1.5"
          >
            {Math.round(animatedTotalStudents)}
          </div>
          <div className="text-xs text-blue-800/80 mt-1 whitespace-nowrap">
            Scope: {selectedGradeLabel}
          </div>
        </div>
        <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
          <Users className="w-4 h-4" aria-hidden="true" />
        </div>
      </div>

      <div className="bg-emerald-50/85 border border-emerald-200 rounded-xl p-4 flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-emerald-800">
            Mean Composite Score
          </div>
          <div
            data-testid="kpi-mean-composite"
            className="text-2xl font-bold font-mono tabular-nums text-emerald-950 mt-1.5"
          >
            {hasStudents ? formatCounterPercent(animatedMeanComposite, 1) : '—'}
          </div>
          <div className="text-xs text-emerald-800/80 mt-1 font-mono tabular-nums">
            {hasStudents
              ? `${formatCounterPercent(animatedProficiencyRate, 1)} Proficient or Exceeding`
              : '0.0% Proficient or Exceeding'}
          </div>
        </div>
        <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
          <Award className="w-4 h-4" aria-hidden="true" />
        </div>
      </div>

      <div className="bg-amber-50/85 border border-amber-200 rounded-xl p-4 flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-amber-800">
            Term-over-Term Growth
          </div>
          <div
            data-testid="kpi-growth-delta"
            className={`text-2xl font-bold font-mono tabular-nums mt-1.5 transition-colors duration-200 ${
              metrics.meanGrowthDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {hasStudents ? formatSignedGrowthPoints(animatedGrowthDelta, 1) : '—'}
          </div>
          <div className="text-xs text-amber-900/75 mt-1 font-mono tabular-nums">
            {metrics.meanAttendance !== null
              ? `${formatCounterPercent(animatedAttendance, 1)} mean attendance`
              : 'Multi-term delta'}
          </div>
        </div>
        <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
          <TrendingUp className="w-4 h-4" aria-hidden="true" />
        </div>
      </div>

      <div className="bg-rose-50/85 border border-rose-200 rounded-xl p-4 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-rose-800">
              Intervention Priority
            </div>
            <div
              data-testid="kpi-support-count"
              className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1.5"
            >
              {Math.round(animatedSupportCount)}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-xs">
          <span className="text-rose-900/75">Needs Support (&lt;62%)</span>
          {metrics.supportNeededCount > 0 && (
            <button
              type="button"
              onClick={onToggleSupportFilter}
              className="font-semibold text-rose-700 hover:underline cursor-pointer whitespace-nowrap"
            >
              {selectedBand === 'Needs Support' ? 'Show all' : 'Filter'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
};

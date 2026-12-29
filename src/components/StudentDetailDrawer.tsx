import React, { useEffect } from 'react';
import { FileDown, X } from 'lucide-react';
import {
  computeCompositeScore,
  EnrichedStudent,
  GRADE_COLORS,
  SUBJECT_KEYS,
  SUBJECT_META,
} from '../utils/academicAnalytics';
import { downloadStudentPdf } from '../utils/pdfReports';

interface StudentDetailDrawerProps {
  student: EnrichedStudent | null;
  onClose: () => void;
}

export const StudentDetailDrawer: React.FC<StudentDetailDrawerProps> = ({
  student,
  onClose,
}) => {
  useEffect(() => {
    if (!student) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [student, onClose]);

  if (!student) return null;

  const width = 440;
  const height = 190;
  const padLeft = 52;
  const padRight = 40;
  const padTop = 16;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yMin = 40;
  const yMax = 100;

  const getX = (idx: number) => {
    if (student.records.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (student.records.length - 1)) * plotW;
  };

  const getY = (val: number) => {
    const clamped = Math.min(yMax, Math.max(yMin, val));
    return padTop + ((yMax - clamped) / (yMax - yMin)) * plotH;
  };

  const compositePath = student.records
    .map((r, i) => {
      const c = computeCompositeScore(r);
      if (c === null) return null;
      return `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(c).toFixed(1)}`;
    })
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white h-full border-l border-indigo-100 overflow-y-auto p-6 flex flex-col gap-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="inline-flex items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: GRADE_COLORS[student.grade] }}
                aria-hidden="true"
              />
              <span>
                {student.id} · {student.grade} · {student.classroom}
              </span>
            </div>
            <h2
              id="student-drawer-title"
              className="text-xl font-bold text-slate-900 mt-1"
            >
              {student.name}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadStudentPdf(student)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close profile for ${student.name}`}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 bg-indigo-50/80 border border-indigo-200 rounded-lg">
            <div className="text-xs font-medium text-indigo-800">Latest Composite</div>
            <div className="text-xl font-bold font-mono tabular-nums text-indigo-950 mt-1">
              {student.latestComposite.toFixed(1)}%
            </div>
            <div className="text-xs text-indigo-700 mt-0.5">{student.band}</div>
          </div>
          <div
            className={`p-3.5 border rounded-lg ${
              student.growthDelta >= 0
                ? 'bg-emerald-50/80 border-emerald-200'
                : 'bg-rose-50/80 border-rose-200'
            }`}
          >
            <div
              className={`text-xs font-medium ${
                student.growthDelta >= 0 ? 'text-emerald-800' : 'text-rose-800'
              }`}
            >
              Term Growth
            </div>
            <div
              className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                student.growthDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {student.growthDelta >= 0 ? '+' : ''}
              {student.growthDelta.toFixed(1)}
            </div>
            <div className="text-xs text-slate-600 mt-0.5">
              Since {student.records[0]?.term}
            </div>
          </div>
          <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-lg">
            <div className="text-xs font-medium text-amber-800">Attendance</div>
            <div className="text-xl font-bold font-mono tabular-nums text-amber-950 mt-1">
              {student.latestAttendance !== null
                ? `${student.latestAttendance.toFixed(0)}%`
                : '—'}
            </div>
            <div className="text-xs text-amber-800/80 mt-0.5">
              {student.latestTerm}
            </div>
          </div>
        </div>

        {/* Longitudinal Trajectory SVG */}
        <div className="border border-indigo-100 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Longitudinal Score Trajectory
          </h3>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto overflow-visible"
            role="img"
            aria-label={`Score progression across terms for ${student.name}`}
          >
            {[50, 62, 75, 88, 100].map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke={tick === 75 ? '#818cf8' : '#e2e8f0'}
                    strokeDasharray={tick === 75 ? '4 4' : undefined}
                  />
                  <text
                    x={padLeft - 6}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono tabular-nums"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {SUBJECT_KEYS.map((subj) => {
              const d = student.records
                .map((r, i) => {
                  const val = r[subj];
                  if (val === null) return null;
                  return `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(val).toFixed(1)}`;
                })
                .filter(Boolean)
                .join(' ');
              if (!d) return null;
              return (
                <path
                  key={subj}
                  d={d}
                  fill="none"
                  stroke={SUBJECT_META[subj].color}
                  strokeWidth={1.8}
                  opacity={0.85}
                />
              );
            })}

            {compositePath && (
              <path
                d={compositePath}
                fill="none"
                stroke="#4f46e5"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            )}

            {student.records.map((rec, idx) => {
              const c = computeCompositeScore(rec);
              const x = getX(idx);
              return (
                <g key={rec.term}>
                  <text
                    x={x}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-slate-600 text-[11px]"
                  >
                    {rec.term}
                  </text>
                  {c !== null && (
                    <circle
                      cx={x}
                      cy={getY(c)}
                      r={4}
                      fill="#ffffff"
                      stroke="#4f46e5"
                      strokeWidth={2.2}
                    />
                  )}
                </g>
              );
            })}
          </svg>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-medium text-indigo-900">
              <span className="w-2.5 h-0.5 bg-indigo-600 inline-block" /> Composite
            </span>
            {SUBJECT_KEYS.map((subj) => (
              <span key={subj} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-0.5 inline-block"
                  style={{ backgroundColor: SUBJECT_META[subj].color }}
                />
                {SUBJECT_META[subj].shortLabel}
              </span>
            ))}
          </div>
        </div>

        {/* Term-by-Term Table */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Term-by-Term Breakdown
          </h3>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-indigo-50/50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-2 px-3">Term</th>
                  <th className="py-2 px-3 text-right">Khmer</th>
                  <th className="py-2 px-3 text-right">Math</th>
                  <th className="py-2 px-3 text-right">Science</th>
                  <th className="py-2 px-3 text-right whitespace-nowrap">Social Studies</th>
                  <th className="py-2 px-3 text-right">Composite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {student.records.map((rec) => {
                  const comp = computeCompositeScore(rec);
                  return (
                    <tr key={rec.term}>
                      <td className="py-2 px-3 font-sans font-medium text-slate-900 whitespace-nowrap">
                        {rec.term}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700">
                        {rec.khmer !== null ? rec.khmer.toFixed(1) : '—'}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700">
                        {rec.math !== null ? rec.math.toFixed(1) : '—'}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700">
                        {rec.science !== null ? rec.science.toFixed(1) : '—'}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700">
                        {rec.socialStudies !== null ? rec.socialStudies.toFixed(1) : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-indigo-950">
                        {comp !== null ? `${comp.toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

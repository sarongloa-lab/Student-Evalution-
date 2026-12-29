import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileCheck2,
  FileDown,
  School,
  X,
} from 'lucide-react';
import { DashboardMetrics } from '../utils/academicAnalytics';
import { buildPrincipalReportSummary } from '../utils/principalReportData';
import {
  downloadPrincipalSummaryPdf,
  PrincipalReportSections,
} from '../utils/pdfReports';

interface PrincipalReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  metrics: DashboardMetrics;
  datasetTitle: string;
  scopeLabel: string;
  termLabel: string;
  filterSummary: string;
  defaultPrincipalName?: string;
}

export const PrincipalReportModal: React.FC<PrincipalReportModalProps> = ({
  isOpen,
  onClose,
  metrics,
  datasetTitle,
  scopeLabel,
  termLabel,
  filterSummary,
  defaultPrincipalName = '',
}) => {
  const [schoolName, setSchoolName] = useState('Canopy K–5 Primary School');
  const [principalName, setPrincipalName] = useState(defaultPrincipalName);
  const [academicYear, setAcademicYear] = useState('SY 2025–2026');
  const [principalNotes, setPrincipalNotes] = useState('');
  const [sections, setSections] = useState<PrincipalReportSections>({
    executiveHighlights: true,
    subjectAnalysis: true,
    classroomBreakdown: true,
    recognitionAndIntervention: true,
    fullRoster: true,
  });

  useEffect(() => {
    if (!isOpen) return;
    if (defaultPrincipalName && !principalName) {
      setPrincipalName(defaultPrincipalName);
    }
  }, [isOpen, defaultPrincipalName, principalName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const summary = useMemo(
    () => buildPrincipalReportSummary(metrics),
    [metrics]
  );

  if (!isOpen) return null;

  const toggleSection = (key: keyof PrincipalReportSections) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDownload = () => {
    downloadPrincipalSummaryPdf({
      schoolName,
      principalName,
      academicYear,
      datasetTitle,
      scopeLabel,
      termLabel,
      filterSummary,
      principalNotes,
      metrics,
      summary,
      sections,
    });
  };

  const sectionItems: Array<{
    key: keyof PrincipalReportSections;
    label: string;
    detail: string;
  }> = [
    {
      key: 'executiveHighlights',
      label: 'Executive Narrative & Band Summary',
      detail: 'KPI scorecard, mastery band counts, and key leadership insights',
    },
    {
      key: 'subjectAnalysis',
      label: 'MoEYS Subject Mastery Analysis',
      detail: 'Khmer, Math, Science, and Social Studies means & proficiency rates',
    },
    {
      key: 'classroomBreakdown',
      label: 'Classroom & Grade Cohort Breakdown',
      detail: `${summary.classroomBreakdown.length} active homeroom cohorts compared side-by-side`,
    },
    {
      key: 'recognitionAndIntervention',
      label: 'Top Performers & Intervention Watchlist',
      detail: `${summary.topPerformers.length} commended · ${summary.interventionList.length} targeted support`,
    },
    {
      key: 'fullRoster',
      label: 'Active Class Student Roster',
      detail: `All ${summary.totalStudents} active students with composite, growth & sign-off block`,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="principal-report-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-indigo-100 flex items-center justify-between gap-4 bg-indigo-50/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-900 text-amber-300 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="principal-report-title"
                className="text-base font-semibold text-slate-900"
              >
                Principal Executive Summary Report (PDF)
              </h2>
              <p className="text-xs text-slate-500">
                Active Class Roster · {scopeLabel} · {termLabel} ·{' '}
                {summary.totalStudents} student
                {summary.totalStudents === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close principal report dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Active Roster Executive Snapshot */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-lg">
              <div className="text-[11px] font-medium text-blue-800">
                Active Roster
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-blue-950 mt-0.5">
                {summary.totalStudents}
              </div>
              <div className="text-[11px] text-blue-700 truncate">
                {summary.classroomBreakdown.length} classroom
                {summary.classroomBreakdown.length === 1 ? '' : 's'}
              </div>
            </div>
            <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-lg">
              <div className="text-[11px] font-medium text-emerald-800">
                Proficient / Exceeding
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-950 mt-0.5">
                {summary.proficiencyRate.toFixed(1)}%
              </div>
              <div className="text-[11px] text-emerald-700 font-mono tabular-nums">
                Mean {summary.meanComposite.toFixed(1)}%
              </div>
            </div>
            <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-lg">
              <div className="text-[11px] font-medium text-amber-800">
                Strongest Subject
              </div>
              <div className="text-sm font-bold text-amber-950 mt-1 truncate">
                {summary.strongestSubject?.label ?? '—'}
              </div>
              <div className="text-[11px] text-amber-800 font-mono tabular-nums">
                {summary.strongestSubject?.mean !== null &&
                summary.strongestSubject?.mean !== undefined
                  ? `${summary.strongestSubject.mean.toFixed(1)}% mean`
                  : 'No data'}
              </div>
            </div>
            <div className="p-3 bg-rose-50/80 border border-rose-200 rounded-lg">
              <div className="text-[11px] font-medium text-rose-800">
                Intervention Watch
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-rose-700 mt-0.5">
                {summary.interventionList.length}
              </div>
              <div className="text-[11px] text-rose-700">
                {summary.supportNeededCount} critical (&lt;62%)
              </div>
            </div>
          </div>

          {/* School & Principal Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="principal-school-name"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                School Name
              </label>
              <div className="relative">
                <School
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="principal-school-name"
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full h-9 pl-8 pr-2.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="principal-name-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Prepared For / Principal
              </label>
              <input
                id="principal-name-input"
                type="text"
                value={principalName}
                onChange={(e) => setPrincipalName(e.target.value)}
                placeholder="e.g., Principal Sokha Dara"
                className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label
                htmlFor="principal-ay-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Academic Year
              </label>
              <input
                id="principal-ay-input"
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          {/* Executive Highlights Preview */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Award className="w-4 h-4 text-indigo-600" aria-hidden="true" />
              <span>Auto-Generated Executive Findings</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {summary.executiveHighlights.map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          </div>

          {/* Optional Principal Remarks */}
          <div>
            <label
              htmlFor="principal-remarks-textarea"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Principal Remarks / Action Plan Notes (optional)
            </label>
            <textarea
              id="principal-remarks-textarea"
              rows={2}
              value={principalNotes}
              onChange={(e) => setPrincipalNotes(e.target.value)}
              placeholder="Add instructional follow-ups, parent conference notes, or intervention targets for the PDF..."
              className="w-full p-2.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-600"
            />
          </div>

          {/* Included PDF Sections */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-900">
              Report Sections Included
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {sectionItems.map((item) => {
                const checked = sections[item.key];
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-indigo-50/60 border-indigo-200'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSection(item.key)}
                      className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-slate-900">
                        {item.label}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {item.detail}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {summary.totalStudents === 0 && (
            <div
              role="alert"
              className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-800"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>
                The active class roster currently has 0 students. Adjust your filters before generating the PDF report.
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>Portrait A4 executive layout with sign-off block</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={summary.totalStudents === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download Principal PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

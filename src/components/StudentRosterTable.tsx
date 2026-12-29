import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, FileCheck2, FileText, Search } from 'lucide-react';
import {
  EnrichedStudent,
  GRADE_COLORS,
  GRADE_LEVELS,
  PERFORMANCE_BANDS,
  PerformanceBand,
  SUBJECT_META,
} from '../utils/academicAnalytics';

interface StudentRosterTableProps {
  students: EnrichedStudent[];
  search: string;
  onSearchChange: (value: string) => void;
  selectedBand: PerformanceBand | 'ALL';
  onSelectBand: (band: PerformanceBand | 'ALL') => void;
  onInspectStudent: (student: EnrichedStudent) => void;
  onExportPdf: () => void;
  onOpenPrincipalReport: () => void;
}

type SortField =
  | 'name'
  | 'grade'
  | 'composite'
  | 'khmer'
  | 'math'
  | 'science'
  | 'socialStudies'
  | 'growth';

const BAND_STYLE: Record<PerformanceBand, { text: string; dot: string }> = {
  Exceeding: { text: 'text-emerald-700', dot: '#059669' },
  Proficient: { text: 'text-sky-700', dot: '#0284c7' },
  Developing: { text: 'text-amber-700', dot: '#d97706' },
  'Needs Support': { text: 'text-rose-700', dot: '#e11d48' },
};

export const StudentRosterTable: React.FC<StudentRosterTableProps> = ({
  students,
  search,
  onSearchChange,
  selectedBand,
  onSelectBand,
  onInspectStudent,
  onExportPdf,
  onOpenPrincipalReport,
}) => {
  const [sortField, setSortField] = useState<SortField>('composite');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'name' || field === 'grade' ? 'asc' : 'desc');
    }
  };

  const sortedStudents = useMemo(() => {
    const copy = [...students];
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'grade':
          cmp =
            GRADE_LEVELS.indexOf(a.grade) - GRADE_LEVELS.indexOf(b.grade);
          break;
        case 'composite':
          cmp = a.latestComposite - b.latestComposite;
          break;
        case 'khmer':
          cmp = (a.latestKhmer ?? -1) - (b.latestKhmer ?? -1);
          break;
        case 'math':
          cmp = (a.latestMath ?? -1) - (b.latestMath ?? -1);
          break;
        case 'science':
          cmp = (a.latestScience ?? -1) - (b.latestScience ?? -1);
          break;
        case 'socialStudies':
          cmp = (a.latestSocialStudies ?? -1) - (b.latestSocialStudies ?? -1);
          break;
        case 'growth':
          cmp = a.growthDelta - b.growthDelta;
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [students, sortField, sortDir]);

  const handleExportCsv = () => {
    const header = [
      'Student ID',
      'Student Name',
      'Grade',
      'Classroom',
      'Term',
      'Khmer Language',
      'Mathematics',
      'Science',
      'Social Studies',
      'Composite',
      'Growth',
      'Performance Band',
      'Attendance',
    ];
    const lines = [
      header.join(','),
      ...sortedStudents.map((s) =>
        [
          s.id,
          `"${s.name.replace(/"/g, '""')}"`,
          s.grade,
          `"${s.classroom.replace(/"/g, '""')}"`,
          s.latestTerm,
          s.latestKhmer ?? '',
          s.latestMath ?? '',
          s.latestScience ?? '',
          s.latestSocialStudies ?? '',
          s.latestComposite,
          s.growthDelta,
          s.band,
          s.latestAttendance ?? '',
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'k4-g5-moeys-student-performance.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
    );
  };

  return (
    <section
      className="bg-white border border-indigo-100 rounded-xl p-5"
      aria-label="Student Performance Roster"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Student Performance Roster
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {sortedStudents.length} student{sortedStudents.length === 1 ? '' : 's'} shown · Click any student name to inspect term history
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenPrincipalReport}
            disabled={sortedStudents.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-indigo-900 rounded-lg hover:bg-indigo-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Principal Report</span>
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            disabled={sortedStudents.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={sortedStudents.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50/70 border border-indigo-200 rounded-lg hover:bg-indigo-100/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <label htmlFor="roster-search" className="sr-only">
            Search students by name, ID, or classroom
          </label>
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="roster-search"
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search student, ID, or teacher..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
          />
        </div>

        <div
          className="flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg"
          role="group"
          aria-label="Filter by performance band"
        >
          <button
            type="button"
            onClick={() => onSelectBand('ALL')}
            aria-pressed={selectedBand === 'ALL'}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedBand === 'ALL'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Bands
          </button>
          {PERFORMANCE_BANDS.map((band) => {
            const active = selectedBand === band;
            return (
              <button
                key={band}
                type="button"
                onClick={() => onSelectBand(active ? 'ALL' : band)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: BAND_STYLE[band].dot }}
                  aria-hidden="true"
                />
                <span>{band}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-600">
              <th className="py-2.5 pr-3">
                <button
                  type="button"
                  onClick={() => handleSort('name')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                >
                  <span>Student</span>
                  {renderSortIcon('name')}
                </button>
              </th>
              <th className="py-2.5 px-3">
                <button
                  type="button"
                  onClick={() => handleSort('grade')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                >
                  <span>Grade</span>
                  {renderSortIcon('grade')}
                </button>
              </th>
              <th className="py-2.5 px-3">Classroom</th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('khmer')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer ml-auto"
                >
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: SUBJECT_META.khmer.color }}
                    aria-hidden="true"
                  />
                  <span>Khmer</span>
                  {renderSortIcon('khmer')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('math')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer ml-auto"
                >
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: SUBJECT_META.math.color }}
                    aria-hidden="true"
                  />
                  <span>Math</span>
                  {renderSortIcon('math')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('science')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer ml-auto"
                >
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: SUBJECT_META.science.color }}
                    aria-hidden="true"
                  />
                  <span>Science</span>
                  {renderSortIcon('science')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('socialStudies')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 cursor-pointer ml-auto"
                >
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: SUBJECT_META.socialStudies.color }}
                    aria-hidden="true"
                  />
                  <span>Social Studies</span>
                  {renderSortIcon('socialStudies')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('composite')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                >
                  <span>Composite</span>
                  {renderSortIcon('composite')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('growth')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                >
                  <span>Growth</span>
                  {renderSortIcon('growth')}
                </button>
              </th>
              <th className="py-2.5 pl-3">Mastery Band</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {sortedStudents.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-sm text-slate-500">
                  No students match the active search or filter criteria.
                </td>
              </tr>
            ) : (
              sortedStudents.map((student) => {
                const fmt = (val: number | null) =>
                  val !== null ? `${val.toFixed(1)}` : '—';
                const bandStyle = BAND_STYLE[student.band];
                return (
                  <tr
                    key={student.id}
                    className="hover:bg-indigo-50/40 transition-colors h-10"
                  >
                    <td className="py-2 pr-3">
                      <button
                        type="button"
                        onClick={() => onInspectStudent(student)}
                        className="text-left font-medium text-indigo-700 hover:text-indigo-900 hover:underline cursor-pointer"
                      >
                        {student.name}
                      </button>
                      <div className="text-[11px] font-mono text-slate-400">
                        {student.id}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: GRADE_COLORS[student.grade] }}
                          aria-hidden="true"
                        />
                        <span>{student.grade}</span>
                      </span>
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-500 max-w-[180px] truncate">
                      {student.classroom}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                      {fmt(student.latestKhmer)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                      {fmt(student.latestMath)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                      {fmt(student.latestScience)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                      {fmt(student.latestSocialStudies)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-indigo-950">
                      {student.latestComposite.toFixed(1)}%
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono tabular-nums font-medium ${
                        student.growthDelta >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {student.growthDelta >= 0 ? '+' : ''}
                      {student.growthDelta.toFixed(1)}
                    </td>
                    <td
                      className={`py-2 pl-3 text-xs font-semibold whitespace-nowrap ${bandStyle.text}`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: bandStyle.dot }}
                          aria-hidden="true"
                        />
                        <span>{student.band}</span>
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

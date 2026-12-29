import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Upload,
  X,
} from 'lucide-react';
import {
  ColumnMapping,
  extractSpreadsheetId,
  inferColumnMapping,
  parseCsvText,
  SAMPLE_SHEET_CSV,
  StudentRecord,
  transformSheetRows,
} from '../utils/academicAnalytics';
import {
  downloadSampleGradebookPdf,
  extractTableFromPdfFile,
} from '../utils/pdfReports';
import {
  fetchSheetValues,
  fetchSpreadsheetMetadata,
  SpreadsheetMetadata,
} from '../services/googleSheetsApi';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  accessToken: string | null;
  isLoggingIn: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onApplyDataset: (
    students: StudentRecord[],
    sourceLabel: string,
    sheetContext?: { spreadsheetId: string; sheetTitle: string; mapping: ColumnMapping }
  ) => void;
}

type InputMode = 'google' | 'paste' | 'pdf';

const EMPTY_MAPPING: ColumnMapping = {
  name: '',
  id: '',
  grade: '',
  classroom: '',
  term: '',
  khmer: '',
  math: '',
  science: '',
  socialStudies: '',
  attendance: '',
};

const MAPPING_FIELDS: Array<{
  key: keyof ColumnMapping;
  label: string;
  required?: boolean;
}> = [
  { key: 'name', label: 'Student Name', required: true },
  { key: 'grade', label: 'Grade Level (K4–G5)', required: true },
  { key: 'term', label: 'Reporting Term' },
  { key: 'khmer', label: 'Khmer Language (ភាសាខ្មែរ)' },
  { key: 'math', label: 'Mathematics (គណិតវិទ្យា)' },
  { key: 'science', label: 'Science (វិទ្យាសាស្ត្រ)' },
  { key: 'socialStudies', label: 'Social Studies (សិក្សាសង្គម)' },
  { key: 'classroom', label: 'Classroom / Teacher' },
  { key: 'id', label: 'Student ID' },
  { key: 'attendance', label: 'Attendance %' },
];

export const GoogleSheetModal: React.FC<GoogleSheetModalProps> = ({
  isOpen,
  onClose,
  user,
  accessToken,
  isLoggingIn,
  onSignIn,
  onSignOut,
  onApplyDataset,
}) => {
  const [mode, setMode] = useState<InputMode>('google');
  const [sheetUrlInput, setSheetUrlInput] = useState('');
  const [metadata, setMetadata] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTab, setSelectedTab] = useState('');
  const [pasteInput, setPasteInput] = useState('');

  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>(EMPTY_MAPPING);
  const [sourceLabel, setSourceLabel] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const headers = rawRows[0] ?? [];
  const previewResult =
    rawRows.length > 1 ? transformSheetRows(rawRows, mapping) : null;

  const handleLoadMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!accessToken) {
      setErrorMsg('Please sign in with Google first to access your Google Sheets.');
      return;
    }

    const spreadsheetId = extractSpreadsheetId(sheetUrlInput);
    if (!spreadsheetId) {
      setErrorMsg(
        'Enter a valid Google Sheets URL (docs.google.com/spreadsheets/d/...) or Spreadsheet ID.'
      );
      return;
    }

    setIsLoading(true);
    try {
      const meta = await fetchSpreadsheetMetadata(spreadsheetId, accessToken);
      if (meta.sheets.length === 0) {
        throw new Error('This spreadsheet contains no readable tabs.');
      }
      setMetadata(meta);
      const firstTab = meta.sheets[0].title;
      setSelectedTab(firstTab);

      const values = await fetchSheetValues(spreadsheetId, firstTab, accessToken);
      if (values.length < 2) {
        setErrorMsg(
          `Tab "${firstTab}" has fewer than 2 rows. Select another tab or verify the sheet contains headers and data.`
        );
        setRawRows([]);
      } else {
        setRawRows(values);
        setMapping(inferColumnMapping(values[0]));
        setSourceLabel(`${meta.title} · ${firstTab}`);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load Google Sheet metadata.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectTab = async (tabTitle: string) => {
    setSelectedTab(tabTitle);
    setErrorMsg(null);
    if (!metadata || !accessToken) return;

    setIsLoading(true);
    try {
      const values = await fetchSheetValues(
        metadata.spreadsheetId,
        tabTitle,
        accessToken
      );
      if (values.length < 2) {
        setErrorMsg(`Tab "${tabTitle}" has fewer than 2 rows.`);
        setRawRows([]);
      } else {
        setRawRows(values);
        setMapping(inferColumnMapping(values[0]));
        setSourceLabel(`${metadata.title} · ${tabTitle}`);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || `Failed to read tab "${tabTitle}".`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleParsePaste = (text: string, customLabel = 'Pasted Sheet Data') => {
    setErrorMsg(null);
    if (!text.trim()) {
      setErrorMsg('Paste CSV or tab-separated spreadsheet rows before parsing.');
      setRawRows([]);
      return;
    }
    const parsed = parseCsvText(text);
    if (parsed.length < 2) {
      setErrorMsg('Input must include a header row and at least one student row.');
      setRawRows([]);
      return;
    }
    setRawRows(parsed);
    setMapping(inferColumnMapping(parsed[0]));
    setSourceLabel(customLabel);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      setPasteInput(content);
      handleParsePaste(content, `CSV · ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setPdfStatus(null);
    setIsLoading(true);
    try {
      const { rows, pageCount } = await extractTableFromPdfFile(file);
      if (rows.length < 2) {
        setRawRows([]);
        setErrorMsg(
          `Could not find a tabular student gradebook in "${file.name}". Ensure the PDF contains selectable text rows (not scanned images) with Student Name, Grade, and subject columns.`
        );
        return;
      }
      setMetadata(null);
      setSelectedTab('');
      setRawRows(rows);
      setMapping(inferColumnMapping(rows[0]));
      setSourceLabel(`PDF · ${file.name.replace(/\.pdf$/i, '')}`);
      setPdfStatus(
        `Extracted ${rows.length - 1} rows across ${pageCount} page${pageCount === 1 ? '' : 's'} from ${file.name}.`
      );
    } catch (err: unknown) {
      setRawRows([]);
      setErrorMsg(
        err instanceof Error
          ? `Unable to read PDF "${file.name}": ${err.message}`
          : `Unable to read PDF "${file.name}".`
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleApply = () => {
    if (!previewResult || previewResult.students.length === 0) {
      setErrorMsg(
        previewResult?.warnings[0] ||
          'No valid K4–Grade 5 student records were parsed. Check your column mapping.'
      );
      return;
    }
    onApplyDataset(
      previewResult.students,
      sourceLabel || 'Imported Google Sheet',
      metadata && selectedTab
        ? {
            spreadsheetId: metadata.spreadsheetId,
            sheetTitle: selectedTab,
            mapping,
          }
        : undefined
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-import-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-indigo-100 flex items-center justify-between gap-4 bg-indigo-50/40">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="sheet-import-title" className="text-base font-semibold text-slate-900">
                Import K4–Grade 5 Student Data
              </h2>
              <p className="text-xs text-slate-500">
                MoEYS Khmer General Curriculum · Google Sheets, CSV, or PDF gradebook
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close data import dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-4 border-b border-slate-200 flex items-center gap-6 bg-slate-50 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setMode('google');
              setErrorMsg(null);
            }}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'google'
                ? 'border-indigo-700 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Google Sheets Account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('paste');
              setErrorMsg(null);
            }}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'paste'
                ? 'border-indigo-700 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Paste Table / CSV File
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('pdf');
              setErrorMsg(null);
            }}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'pdf'
                ? 'border-indigo-700 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Upload PDF File
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {mode === 'google' ? (
            <div className="space-y-4">
              {/* Google Auth Status */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
                {user && accessToken ? (
                  <>
                    <div className="text-sm">
                      <div className="font-medium text-slate-900">
                        Connected to Google Sheets
                      </div>
                      <div className="text-xs text-slate-500">
                        Signed in as {user.email || user.displayName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <div className="text-sm">
                      <div className="font-medium text-slate-900">
                        Sign in to read private Google Sheets
                      </div>
                      <div className="text-xs text-slate-500">
                        Read-only access to spreadsheets you open here
                      </div>
                    </div>
                    <GoogleSignInButton
                      onClick={onSignIn}
                      disabled={isLoggingIn}
                      label={isLoggingIn ? 'Connecting...' : 'Sign in with Google'}
                    />
                  </>
                )}
              </div>

              {/* Spreadsheet URL Form */}
              <form onSubmit={handleLoadMetadata} className="space-y-3">
                <div>
                  <label
                    htmlFor="gsheet-url-input"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Google Sheet URL or Spreadsheet ID
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      id="gsheet-url-input"
                      type="text"
                      value={sheetUrlInput}
                      onChange={(e) => setSheetUrlInput(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit"
                      className="flex-1 min-w-[240px] h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                    />
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="px-4 h-10 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {isLoading ? 'Loading...' : 'Load Sheet Tabs'}
                    </button>
                  </div>
                </div>
              </form>

              {/* Dynamic Tab Selector */}
              {metadata && metadata.sheets.length > 0 && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-600">
                    Spreadsheet:{' '}
                    <strong className="text-slate-900">{metadata.title}</strong>
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="sheet-tab-select"
                      className="text-xs font-medium text-slate-700"
                    >
                      Sheet Tab
                    </label>
                    <select
                      id="sheet-tab-select"
                      value={selectedTab}
                      onChange={(e) => handleSelectTab(e.target.value)}
                      className="h-9 px-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
                    >
                      {metadata.sheets.map((tab) => (
                        <option key={tab.sheetId} value={tab.title}>
                          {tab.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          ) : mode === 'paste' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="paste-sheet-textarea"
                  className="text-xs font-medium text-slate-700"
                >
                  Paste rows from Google Sheets (TSV or CSV)
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPasteInput(SAMPLE_SHEET_CSV);
                      handleParsePaste(
                        SAMPLE_SHEET_CSV,
                        'Sample Multi-Term Sheet (CSV)'
                      );
                    }}
                    className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                  >
                    Insert sample sheet template
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload CSV</span>
                    <input
                      type="file"
                      accept=".csv,.tsv,text/csv,text/tab-separated-values"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
              <textarea
                id="paste-sheet-textarea"
                rows={5}
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder="Student Name,Grade,Term,Khmer Language,Mathematics,Science,Social Studies&#10;Sokha Mean,K4,Mid-Semester I,83,85,80,81"
                className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleParsePaste(pasteInput)}
                  className="px-4 py-2 text-xs font-medium text-white bg-indigo-950 rounded-lg hover:bg-indigo-900 cursor-pointer"
                >
                  Parse Pasted Rows
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  Upload a PDF gradebook or exported Canopy K–5 PDF report to parse student scores.
                </div>
                <button
                  type="button"
                  onClick={downloadSampleGradebookPdf}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download sample PDF</span>
                </button>
              </div>

              <label
                htmlFor="pdf-file-upload"
                className="flex flex-col items-center justify-center gap-2.5 p-6 border-2 border-dashed border-indigo-200 rounded-xl bg-indigo-50/40 hover:bg-indigo-50/80 transition-colors cursor-pointer text-center"
              >
                <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                  <FileText className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {isLoading ? 'Extracting table from PDF...' : 'Choose a PDF file to upload'}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Supports tabular PDF exports (.pdf) with Student Name, Grade (K4–G5), and MoEYS subject scores
                  </div>
                </div>
                <input
                  id="pdf-file-upload"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handlePdfUpload}
                  disabled={isLoading}
                  className="sr-only"
                />
              </label>

              {pdfStatus && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>{pdfStatus}</span>
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-xs text-rose-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Column Mapper & Preview */}
          {headers.length > 0 && (
            <div className="space-y-4 pt-4 border-t border-slate-200">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Column Mapping
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Verify how columns from your sheet map to K4–Grade 5 performance fields
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {MAPPING_FIELDS.map((field) => (
                  <div key={field.key}>
                    <label
                      htmlFor={`map-${field.key}`}
                      className="block text-[11px] font-medium text-slate-600 mb-1"
                    >
                      {field.label}
                      {field.required ? ' *' : ''}
                    </label>
                    <select
                      id={`map-${field.key}`}
                      value={mapping[field.key]}
                      onChange={(e) =>
                        setMapping((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                      className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
                    >
                      <option value="">— Not mapped —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {previewResult && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="inline-flex items-center gap-1.5 font-medium text-slate-900">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600"
                        aria-hidden="true"
                      />
                      <span className="font-mono tabular-nums">
                        {previewResult.students.length}
                      </span>{' '}
                      valid student{previewResult.students.length === 1 ? '' : 's'} ready
                    </div>
                    {previewResult.warnings.length > 0 && (
                      <span className="text-amber-700">
                        {previewResult.warnings[0]}
                      </span>
                    )}
                  </div>

                  {previewResult.students.length > 0 && (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                            <th className="py-1.5 px-2.5">Student</th>
                            <th className="py-1.5 px-2.5">Grade</th>
                            <th className="py-1.5 px-2.5">Terms</th>
                            <th className="py-1.5 px-2.5 text-right">Khmer</th>
                            <th className="py-1.5 px-2.5 text-right">Math</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {previewResult.students.slice(0, 4).map((s) => {
                            const last = s.records[s.records.length - 1];
                            return (
                              <tr key={s.id}>
                                <td className="py-1.5 px-2.5 font-medium text-slate-900">
                                  {s.name}
                                </td>
                                <td className="py-1.5 px-2.5 text-slate-600">
                                  {s.grade}
                                </td>
                                <td className="py-1.5 px-2.5 text-slate-600">
                                  {s.records.map((r) => r.term).join(', ')}
                                </td>
                                <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">
                                  {last?.khmer ?? '—'}
                                </td>
                                <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">
                                  {last?.math ?? '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={!previewResult || previewResult.students.length === 0}
            className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Apply to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart3,
  Database,
  FileCheck2,
  FileDown,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  RotateCcw,
  Save,
  Table2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ColumnMapping,
  computeDashboardMetrics,
  createSampleDataset,
  GRADE_COLORS,
  GRADE_LEVELS,
  GradeLevel,
  PerformanceBand,
  StudentRecord,
  EnrichedStudent,
  transformSheetRows,
} from './utils/academicAnalytics';
import { downloadDashboardPdf } from './utils/pdfReports';
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleSheetsAuth';
import { fetchSheetValues } from './services/googleSheetsApi';
import {
  deleteDatasetFromFirestore,
  loadDatasetStudents,
  loadUserDatasets,
  SavedDatasetSummary,
  saveDatasetToFirestore,
  upsertUserProfile,
} from './services/firestoreService';
import { AcademicTrendChart } from './components/AcademicTrendChart';
import { KpiSummaryStrip } from './components/KpiSummaryStrip';
import { GradeProgressionChart } from './components/GradeProgressionChart';
import { BandDistributionPanel } from './components/BandDistributionPanel';
import { StudentRosterTable } from './components/StudentRosterTable';
import { StudentDetailDrawer } from './components/StudentDetailDrawer';
import { GoogleSheetModal } from './components/GoogleSheetModal';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { PrincipalReportModal } from './components/PrincipalReportModal';

type NavSection = 'overview' | 'trends' | 'matrix' | 'roster';

interface ConnectedSheetContext {
  spreadsheetId: string;
  sheetTitle: string;
  mapping: ColumnMapping;
}

export default function App() {
  const [students, setStudents] = useState<StudentRecord[]>(() =>
    createSampleDataset()
  );
  const [dataSourceLabel, setDataSourceLabel] = useState(
    'MoEYS Khmer General Curriculum · SY 2025–26'
  );
  const [isSampleData, setIsSampleData] = useState(true);
  const [sheetContext, setSheetContext] = useState<ConnectedSheetContext | null>(
    null
  );

  // Navigation & Filters
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedGrade, setSelectedGrade] = useState<GradeLevel | 'ALL'>('ALL');
  const [selectedBand, setSelectedBand] = useState<PerformanceBand | 'ALL'>(
    'ALL'
  );
  const [selectedTerm, setSelectedTerm] = useState<string>('LATEST');
  const [searchQuery, setSearchQuery] = useState('');

  // Drill-down & Modals
  const [inspectedStudent, setInspectedStudent] =
    useState<EnrichedStudent | null>(null);
  const [sheetModalOpen, setSheetModalOpen] = useState(false);
  const [principalModalOpen, setPrincipalModalOpen] = useState(false);

  // Auth & Sync state
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Database state
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);
  const [savedDatasets, setSavedDatasets] = useState<SavedDatasetSummary[]>([]);
  const [isLoadingDatasets, setIsLoadingDatasets] = useState(false);
  const [isSavingDataset, setIsSavingDataset] = useState(false);
  const [loadingDatasetId, setLoadingDatasetId] = useState<string | null>(null);
  const [deletingDatasetId, setDeletingDatasetId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authUser, token) => {
        setUser(authUser);
        setAccessToken(token);
      },
      (authUser) => {
        setUser(authUser);
        setAccessToken(getAccessToken());
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setSavedDatasets([]);
      setActiveDatasetId(null);
      setIsLoadingDatasets(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setIsLoadingDatasets(true);
      try {
        await upsertUserProfile(user);
        const list = await loadUserDatasets(user.uid);
        if (!cancelled) {
          setSavedDatasets(list);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setSyncNotice(
            err instanceof Error
              ? 'Could not load saved datasets from database.'
              : 'Database error.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingDatasets(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setSyncNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setAccessToken(result.accessToken);
    } catch (err: any) {
      setSyncNotice(err?.message || 'Google sign-in could not be completed.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setSavedDatasets([]);
    setActiveDatasetId(null);
  };

  const handleApplyDataset = (
    nextStudents: StudentRecord[],
    sourceLabel: string,
    context?: ConnectedSheetContext
  ) => {
    setStudents(nextStudents);
    setDataSourceLabel(sourceLabel);
    setIsSampleData(false);
    setActiveDatasetId(null);
    setSheetContext(context ?? null);
    setSelectedGrade('ALL');
    setSelectedBand('ALL');
    setSelectedTerm('LATEST');
    setSearchQuery('');
    setInspectedStudent(null);
    setSyncNotice(null);
  };

  const handleResetToSample = () => {
    setStudents(createSampleDataset());
    setDataSourceLabel('MoEYS Khmer General Curriculum · SY 2025–26');
    setIsSampleData(true);
    setActiveDatasetId(null);
    setSheetContext(null);
    setSelectedGrade('ALL');
    setSelectedBand('ALL');
    setSelectedTerm('LATEST');
    setSearchQuery('');
    setInspectedStudent(null);
    setSyncNotice(null);
  };

  const handleSaveToDatabase = async () => {
    if (!user) {
      await handleGoogleSignIn();
      return;
    }
    if (students.length === 0) return;

    setIsSavingDataset(true);
    setSyncNotice(null);
    try {
      const sourceType = sheetContext
        ? 'google_sheet'
        : isSampleData
          ? 'sample'
          : 'csv_paste';

      const saved = await saveDatasetToFirestore({
        user,
        datasetId: activeDatasetId ?? undefined,
        title: dataSourceLabel,
        sourceType,
        spreadsheetId: sheetContext?.spreadsheetId,
        sheetTitle: sheetContext?.sheetTitle,
        students,
      });

      setActiveDatasetId(saved.datasetId);
      setSavedDatasets((prev) => {
        const filtered = prev.filter((d) => d.datasetId !== saved.datasetId);
        return [saved, ...filtered];
      });
      setSyncNotice(
        `Saved "${saved.title}" (${saved.studentCount} students) to database.`
      );
    } catch (err: unknown) {
      setSyncNotice(
        err instanceof Error
          ? err.message
          : 'Failed to save dataset to database.'
      );
    } finally {
      setIsSavingDataset(false);
    }
  };

  const handleLoadSavedDataset = async (ds: SavedDatasetSummary) => {
    if (!user) return;
    setLoadingDatasetId(ds.datasetId);
    setSyncNotice(null);
    try {
      const loadedStudents = await loadDatasetStudents(user.uid, ds.datasetId);
      if (loadedStudents.length === 0) {
        setSyncNotice(`Dataset "${ds.title}" contains no student records.`);
        return;
      }
      setStudents(loadedStudents);
      setDataSourceLabel(ds.title);
      setIsSampleData(ds.sourceType === 'sample');
      setActiveDatasetId(ds.datasetId);
      setSheetContext(null);
      setSelectedGrade('ALL');
      setSelectedBand('ALL');
      setSelectedTerm('LATEST');
      setSearchQuery('');
      setInspectedStudent(null);
      setMobileNavOpen(false);
    } catch (err: unknown) {
      setSyncNotice(
        err instanceof Error ? err.message : 'Failed to load saved dataset.'
      );
    } finally {
      setLoadingDatasetId(null);
    }
  };

  const handleDeleteSavedDataset = async (ds: SavedDatasetSummary) => {
    if (!user) return;
    setDeletingDatasetId(ds.datasetId);
    setSyncNotice(null);
    try {
      await deleteDatasetFromFirestore(user.uid, ds.datasetId);
      setSavedDatasets((prev) =>
        prev.filter((item) => item.datasetId !== ds.datasetId)
      );
      if (activeDatasetId === ds.datasetId) {
        setActiveDatasetId(null);
      }
      setSyncNotice(`Deleted "${ds.title}" from database.`);
    } catch (err: unknown) {
      setSyncNotice(
        err instanceof Error ? err.message : 'Failed to delete dataset.'
      );
    } finally {
      setDeletingDatasetId(null);
    }
  };

  const handleSyncSheet = async () => {
    if (!sheetContext) return;
    const token = accessToken || getAccessToken();
    if (!token) {
      setSheetModalOpen(true);
      return;
    }
    setIsSyncing(true);
    setSyncNotice(null);
    try {
      const values = await fetchSheetValues(
        sheetContext.spreadsheetId,
        sheetContext.sheetTitle,
        token
      );
      const result = transformSheetRows(values, sheetContext.mapping);
      if (result.students.length === 0) {
        setSyncNotice(
          result.warnings[0] || 'No valid student rows found during sync.'
        );
      } else {
        setStudents(result.students);
        setSyncNotice(
          `Synced ${result.students.length} students from ${sheetContext.sheetTitle}.`
        );
      }
    } catch (err: any) {
      setSyncNotice(err?.message || 'Failed to sync Google Sheet.');
    } finally {
      setIsSyncing(false);
    }
  };

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(students, {
        grade: selectedGrade,
        search: searchQuery,
        band: selectedBand,
        term: selectedTerm,
      }),
    [students, selectedGrade, searchQuery, selectedBand, selectedTerm]
  );

  const hasActiveFilters =
    selectedGrade !== 'ALL' ||
    selectedBand !== 'ALL' ||
    selectedTerm !== 'LATEST' ||
    searchQuery.trim() !== '';

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'trends', label: 'Academic Trends', icon: BarChart3 },
    { id: 'matrix', label: 'Cohort Matrix', icon: Table2 },
    { id: 'roster', label: 'Student Roster', icon: Users },
  ];

  const sectionTitleMap: Record<NavSection, string> = {
    overview: 'Overview',
    trends: 'Academic Trends',
    matrix: 'Cohort Matrix',
    roster: 'Student Roster',
  };

  const selectedGradeLabel =
    selectedGrade === 'ALL' ? 'K4 – Grade 5' : selectedGrade;

  const activeTermLabel =
    selectedTerm === 'LATEST' ? 'Latest Term' : selectedTerm;

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [
      selectedGrade === 'ALL' ? 'All Grades (K4-G5)' : selectedGrade,
      activeTermLabel,
    ];
    if (selectedBand !== 'ALL') parts.push(`Band: ${selectedBand}`);
    if (searchQuery.trim()) parts.push(`Search: "${searchQuery.trim()}"`);
    return parts.join(' | ');
  }, [selectedGrade, activeTermLabel, selectedBand, searchQuery]);

  const handleDownloadPdf = () => {
    downloadDashboardPdf({
      title: dataSourceLabel,
      scopeLabel: selectedGradeLabel,
      termLabel: activeTermLabel,
      metrics,
    });
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col justify-between bg-indigo-950 text-indigo-100 border-r border-indigo-900 p-4 sticky top-0 h-screen overflow-y-auto">
        <div className="space-y-6">
          <div className="px-2 pt-1 flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg grid grid-cols-2 gap-0.5 p-1 bg-indigo-900 border border-indigo-700/60 shrink-0"
              aria-hidden="true"
            >
              <span className="rounded-[2px] bg-blue-400" />
              <span className="rounded-[2px] bg-emerald-400" />
              <span className="rounded-[2px] bg-amber-400" />
              <span className="rounded-[2px] bg-violet-400" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-white font-display leading-tight">
                Canopy K–5
              </div>
              <div className="text-[11px] text-indigo-300">
                MoEYS Khmer Analytics
              </div>
            </div>
          </div>

          <nav aria-label="Dashboard sections" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                      : 'text-indigo-200 hover:bg-indigo-900/70 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Saved Datasets in Database */}
          {user && (
            <div className="pt-4 border-t border-indigo-900 space-y-2">
              <div className="px-2 flex items-center justify-between text-[11px] font-medium text-indigo-300">
                <span className="inline-flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Saved Datasets</span>
                </span>
                <span className="font-mono tabular-nums">
                  {savedDatasets.length}
                </span>
              </div>

              {isLoadingDatasets ? (
                <div className="px-2 py-2 text-xs text-indigo-300">
                  Loading saved datasets...
                </div>
              ) : savedDatasets.length === 0 ? (
                <div className="px-2 py-2 text-[11px] text-indigo-300/80">
                  No saved datasets yet. Save the active dataset below.
                </div>
              ) : (
                <ul className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
                  {savedDatasets.map((ds) => {
                    const isActive = activeDatasetId === ds.datasetId;
                    const isLoadingThis = loadingDatasetId === ds.datasetId;
                    const isDeletingThis = deletingDatasetId === ds.datasetId;
                    return (
                      <li
                        key={ds.datasetId}
                        className={`group flex items-center gap-1 rounded-lg border transition-colors ${
                          isActive
                            ? 'bg-indigo-800/80 border-indigo-600 text-white'
                            : 'bg-indigo-900/40 border-transparent text-indigo-200 hover:bg-indigo-900/80 hover:text-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadSavedDataset(ds)}
                          disabled={isLoadingThis || isDeletingThis}
                          className="flex-1 min-w-0 text-left px-2.5 py-1.5 cursor-pointer"
                        >
                          <div className="text-xs font-medium truncate">
                            {isLoadingThis ? 'Loading...' : ds.title}
                          </div>
                          <div className="text-[10px] text-indigo-300 font-mono tabular-nums">
                            {ds.studentCount} students
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedDataset(ds)}
                          disabled={isDeletingThis || isLoadingThis}
                          aria-label={`Delete dataset ${ds.title}`}
                          className="p-1.5 mr-1 rounded text-indigo-300 hover:text-rose-300 hover:bg-indigo-950/60 cursor-pointer disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Data Source & Account Summary */}
        <div className="pt-4 mt-4 border-t border-indigo-900 space-y-3">
          <div className="px-2">
            <div className="text-[11px] font-medium text-indigo-300">
              Active Dataset
            </div>
            <div className="text-xs font-medium text-white mt-0.5 break-words">
              {dataSourceLabel}
            </div>
            <div className="text-[11px] text-indigo-300 font-mono tabular-nums mt-0.5">
              {students.length} students loaded
            </div>
          </div>

          <div className="space-y-1.5">
            {user && (
              <button
                type="button"
                onClick={handleSaveToDatabase}
                disabled={isSavingDataset || students.length === 0}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isSavingDataset
                    ? 'Saving...'
                    : activeDatasetId
                      ? 'Update Saved Dataset'
                      : 'Save to Database'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSheetModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-indigo-800/90 border border-indigo-700/60 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Change Data Source</span>
            </button>

            {!isSampleData && (
              <button
                type="button"
                onClick={handleResetToSample}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs text-indigo-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Restore Sample K4–G5 Data</span>
              </button>
            )}
          </div>

          {/* Account Controls */}
          <div className="pt-3 border-t border-indigo-900">
            {user ? (
              <div className="px-1 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white truncate">
                    {user.displayName || 'Educator'}
                  </div>
                  <div className="text-[11px] text-indigo-300 truncate">
                    {user.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  title="Sign out"
                  className="p-1.5 rounded-lg text-indigo-300 hover:text-white hover:bg-indigo-900 cursor-pointer shrink-0"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <GoogleSignInButton
                  onClick={handleGoogleSignIn}
                  disabled={isLoggingIn}
                  label={isLoggingIn ? 'Connecting...' : 'Sign in with Google'}
                  className="w-full"
                />
                <p className="text-[11px] text-indigo-300 text-center">
                  Sign in to save datasets to database
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-slate-950/40 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="w-64 bg-indigo-950 text-indigo-100 h-full border-r border-indigo-900 p-4 flex flex-col justify-between overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-white">
                  Canopy K–5
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-lg text-indigo-200 hover:bg-indigo-900"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveNav(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg ${
                        active
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white'
                          : 'text-indigo-200 hover:bg-indigo-900/70'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {user && (
                <div className="pt-4 border-t border-indigo-900 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-medium text-indigo-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Saved Datasets</span>
                    </span>
                    <span className="font-mono tabular-nums">
                      {savedDatasets.length}
                    </span>
                  </div>
                  {savedDatasets.length > 0 && (
                    <ul className="space-y-1 max-h-40 overflow-y-auto">
                      {savedDatasets.map((ds) => (
                        <li
                          key={ds.datasetId}
                          className="flex items-center gap-1 rounded-lg bg-indigo-900/50"
                        >
                          <button
                            type="button"
                            onClick={() => handleLoadSavedDataset(ds)}
                            className="flex-1 min-w-0 text-left px-2.5 py-1.5 text-xs text-white truncate"
                          >
                            {ds.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSavedDataset(ds)}
                            aria-label={`Delete dataset ${ds.title}`}
                            className="p-1.5 text-indigo-300 hover:text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            <div className="pt-4 mt-4 border-t border-indigo-900 space-y-3 text-xs text-indigo-200">
              <div>
                <div className="text-[11px] font-medium text-indigo-300">
                  Active Dataset
                </div>
                <div className="font-medium text-white mt-0.5 break-words">
                  {dataSourceLabel}
                </div>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    void handleSaveToDatabase();
                    setMobileNavOpen(false);
                  }}
                  disabled={isSavingDataset}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {activeDatasetId
                      ? 'Update Saved Dataset'
                      : 'Save to Database'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setPrincipalModalOpen(true);
                }}
                disabled={metrics.totalStudents === 0}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-indigo-950 border border-indigo-700/60 rounded-lg hover:bg-indigo-900 disabled:opacity-50"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Principal Report (PDF)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setSheetModalOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-indigo-800 border border-indigo-700/60 rounded-lg hover:bg-indigo-700"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Change Data Source</span>
              </button>
              {!isSampleData && (
                <button
                  type="button"
                  onClick={() => {
                    handleResetToSample();
                    setMobileNavOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs text-indigo-300 hover:text-white"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Restore Sample K4–G5 Data</span>
                </button>
              )}
              <div className="pt-2 border-t border-indigo-900">
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      void handleSignOut();
                      setMobileNavOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2 py-1.5 text-xs text-indigo-200 hover:text-white"
                  >
                    <span className="truncate">{user.email}</span>
                    <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                ) : (
                  <GoogleSignInButton
                    onClick={handleGoogleSignIn}
                    disabled={isLoggingIn}
                    label={isLoggingIn ? 'Connecting...' : 'Sign in with Google'}
                    className="w-full"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="h-14 bg-white border-b border-indigo-100 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-indigo-900 hover:bg-indigo-50"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-indigo-700 font-medium hidden sm:inline whitespace-nowrap">
                MoEYS Khmer Curriculum
              </span>
              <span className="text-indigo-200 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">
                {sectionTitleMap[activeNav]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {sheetContext && (
              <button
                type="button"
                onClick={handleSyncSheet}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isSyncing ? 'Syncing...' : 'Sync Sheet'}</span>
              </button>
            )}
            {user && (
              <button
                type="button"
                onClick={handleSaveToDatabase}
                disabled={isSavingDataset || students.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {isSavingDataset
                    ? 'Saving...'
                    : activeDatasetId
                      ? 'Update Saved'
                      : 'Save Dataset'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPrincipalModalOpen(true)}
              disabled={metrics.totalStudents === 0}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-indigo-900 rounded-lg hover:bg-indigo-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span>Principal Report</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={metrics.totalStudents === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Download PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setSheetModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Import Sheet / PDF</span>
              <span className="sm:hidden">Import</span>
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {/* Sync / Error Notice if any */}
          {syncNotice && (
            <div
              role="status"
              className="px-4 py-2.5 bg-white border border-slate-200 rounded-lg flex items-center justify-between gap-3 text-xs text-slate-700"
            >
              <span>{syncNotice}</span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                aria-label="Dismiss message"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Grade Level & Term Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1 p-1 bg-white border border-indigo-100 rounded-lg"
              role="group"
              aria-label="Filter by grade level"
            >
              <button
                type="button"
                onClick={() => setSelectedGrade('ALL')}
                aria-pressed={selectedGrade === 'ALL'}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedGrade === 'ALL'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                All Grades
              </button>
              {GRADE_LEVELS.map((grade) => {
                const active = selectedGrade === grade;
                const gradeColor = GRADE_COLORS[grade];
                return (
                  <button
                    key={grade}
                    type="button"
                    onClick={() => setSelectedGrade(active ? 'ALL' : grade)}
                    aria-pressed={active}
                    style={active ? { backgroundColor: gradeColor } : undefined}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{
                        backgroundColor: active ? '#ffffff' : gradeColor,
                      }}
                      aria-hidden="true"
                    />
                    <span>{grade}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="term-select"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Reporting Term
                </label>
                <select
                  id="term-select"
                  value={selectedTerm}
                  onChange={(e) => setSelectedTerm(e.target.value)}
                  className="h-9 px-2.5 text-xs font-medium bg-white border border-indigo-100 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-600"
                >
                  <option value="LATEST">Latest Term</option>
                  {metrics.availableTerms.map((term) => (
                    <option key={term} value={term}>
                      {term}
                    </option>
                  ))}
                </select>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGrade('ALL');
                    setSelectedBand('ALL');
                    setSelectedTerm('LATEST');
                    setSearchQuery('');
                  }}
                  className="text-xs font-medium text-indigo-700 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          </div>

          {/* 4-Column Colorful KPI Summary Strip */}
          <KpiSummaryStrip
            metrics={metrics}
            selectedGradeLabel={selectedGradeLabel}
            selectedBand={selectedBand}
            onToggleSupportFilter={() =>
              setSelectedBand(
                selectedBand === 'Needs Support' ? 'ALL' : 'Needs Support'
              )
            }
          />

          {/* Primary Charts (Overview & Trends) */}
          {(activeNav === 'overview' || activeNav === 'trends') && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <AcademicTrendChart
                data={metrics.termTrends}
                selectedGradeLabel={selectedGradeLabel}
              />
              <GradeProgressionChart
                matrix={metrics.gradeMatrix}
                selectedGrade={selectedGrade}
                onSelectGrade={setSelectedGrade}
              />
            </div>
          )}

          {/* Distribution & Grade Matrix (Overview & Matrix) */}
          {(activeNav === 'overview' || activeNav === 'matrix') && (
            <BandDistributionPanel
              distribution={metrics.bandDistribution}
              selectedBand={selectedBand}
              onSelectBand={setSelectedBand}
              gradeMatrix={metrics.gradeMatrix}
              selectedGrade={selectedGrade}
              onSelectGrade={setSelectedGrade}
            />
          )}

          {/* Student Roster (Overview & Roster) */}
          {(activeNav === 'overview' || activeNav === 'roster') && (
            <StudentRosterTable
              students={metrics.students}
              search={searchQuery}
              onSearchChange={setSearchQuery}
              selectedBand={selectedBand}
              onSelectBand={setSelectedBand}
              onInspectStudent={setInspectedStudent}
              onExportPdf={handleDownloadPdf}
              onOpenPrincipalReport={() => setPrincipalModalOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <StudentDetailDrawer
        student={inspectedStudent}
        onClose={() => setInspectedStudent(null)}
      />

      <PrincipalReportModal
        isOpen={principalModalOpen}
        onClose={() => setPrincipalModalOpen(false)}
        metrics={metrics}
        datasetTitle={dataSourceLabel}
        scopeLabel={selectedGradeLabel}
        termLabel={activeTermLabel}
        filterSummary={activeFilterSummary}
        defaultPrincipalName={user?.displayName || ''}
      />

      <GoogleSheetModal
        isOpen={sheetModalOpen}
        onClose={() => setSheetModalOpen(false)}
        user={user}
        accessToken={accessToken}
        isLoggingIn={isLoggingIn}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onApplyDataset={handleApplyDataset}
      />
    </div>
  );
}

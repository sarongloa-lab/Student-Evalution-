export const GRADE_LEVELS = [
  'K4',
  'K5',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
] as const;

export type GradeLevel = (typeof GRADE_LEVELS)[number];

export const GRADE_COLORS: Record<GradeLevel, string> = {
  K4: '#e11d48',
  K5: '#d97706',
  'Grade 1': '#059669',
  'Grade 2': '#0891b2',
  'Grade 3': '#2563eb',
  'Grade 4': '#4f46e5',
  'Grade 5': '#7c3aed',
};

// Subjects strictly aligned with Cambodia Ministry of Education, Youth and Sport (MoEYS)
// Khmer General Curriculum for Early Childhood (K4–K5) & Primary (Grades 1–5).
export type SubjectKey = 'khmer' | 'math' | 'science' | 'socialStudies';

export const SUBJECT_KEYS: SubjectKey[] = [
  'khmer',
  'math',
  'science',
  'socialStudies',
];

export const SUBJECT_META: Record<
  SubjectKey,
  { label: string; khmerTitle: string; shortLabel: string; color: string }
> = {
  khmer: {
    label: 'Khmer Language',
    khmerTitle: 'ភាសាខ្មែរ',
    shortLabel: 'Khmer',
    color: '#2563eb',
  },
  math: {
    label: 'Mathematics',
    khmerTitle: 'គណិតវិទ្យា',
    shortLabel: 'Math',
    color: '#059669',
  },
  science: {
    label: 'Science',
    khmerTitle: 'វិទ្យាសាស្ត្រ',
    shortLabel: 'Science',
    color: '#d97706',
  },
  socialStudies: {
    label: 'Social Studies',
    khmerTitle: 'សិក្សាសង្គម',
    shortLabel: 'Social Studies',
    color: '#7c3aed',
  },
};

export const PERFORMANCE_BANDS = [
  'Exceeding',
  'Proficient',
  'Developing',
  'Needs Support',
] as const;

export type PerformanceBand = (typeof PERFORMANCE_BANDS)[number];

export interface TermRecord {
  term: string;
  termOrder: number;
  khmer: number | null;
  math: number | null;
  science: number | null;
  socialStudies: number | null;
  attendance: number | null;
}

export interface StudentRecord {
  id: string;
  name: string;
  grade: GradeLevel;
  classroom: string;
  records: TermRecord[];
}

export interface ColumnMapping {
  name: string;
  id: string;
  grade: string;
  classroom: string;
  term: string;
  khmer: string;
  math: string;
  science: string;
  socialStudies: string;
  attendance: string;
}

export interface TransformResult {
  students: StudentRecord[];
  warnings: string[];
  skippedRows: number;
}

export interface EnrichedStudent {
  id: string;
  name: string;
  grade: GradeLevel;
  classroom: string;
  records: TermRecord[];
  latestTerm: string;
  latestComposite: number;
  earliestComposite: number;
  growthDelta: number;
  latestKhmer: number | null;
  latestMath: number | null;
  latestScience: number | null;
  latestSocialStudies: number | null;
  latestAttendance: number | null;
  band: PerformanceBand;
}

export interface TermTrendPoint {
  term: string;
  termOrder: number;
  composite: number;
  khmer: number | null;
  math: number | null;
  science: number | null;
  socialStudies: number | null;
  studentCount: number;
}

export interface GradeMatrixRow {
  grade: GradeLevel;
  studentCount: number;
  composite: number | null;
  khmer: number | null;
  math: number | null;
  science: number | null;
  socialStudies: number | null;
  growthDelta: number | null;
  proficientPct: number;
}

export interface BandDistributionItem {
  band: PerformanceBand;
  count: number;
  percentage: number;
}

export interface DashboardMetrics {
  students: EnrichedStudent[];
  totalStudents: number;
  meanComposite: number;
  meanGrowthDelta: number;
  proficiencyRate: number;
  supportNeededCount: number;
  meanAttendance: number | null;
  termTrends: TermTrendPoint[];
  gradeMatrix: GradeMatrixRow[];
  bandDistribution: BandDistributionItem[];
  availableTerms: string[];
}

export interface DashboardFilter {
  grade: GradeLevel | 'ALL';
  search: string;
  band: PerformanceBand | 'ALL';
  term: string | 'LATEST';
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,})/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed) && !trimmed.includes('http')) {
    return trimmed;
  }

  return null;
}

export function normalizeGradeLevel(raw: string): GradeLevel | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');

  if (!cleaned) return null;

  if (
    cleaned === 'k4' ||
    cleaned === 'k 4' ||
    cleaned === 'pk4' ||
    cleaned === 'pk 4' ||
    cleaned === 'pre k4' ||
    cleaned === 'pre k 4' ||
    cleaned === 'prek4' ||
    cleaned === 'prek' ||
    cleaned === 'pre k' ||
    cleaned === '4k'
  ) {
    return 'K4';
  }

  if (
    cleaned === 'k5' ||
    cleaned === 'k 5' ||
    cleaned === 'k' ||
    cleaned === 'kg' ||
    cleaned === 'kindergarten' ||
    cleaned === 'kinder' ||
    cleaned === '5k'
  ) {
    return 'K5';
  }

  const gradeNumMatch = cleaned.match(/^(?:grade|gr|g)?\s*([1-5])(?:st|nd|rd|th)?(?:\s*grade)?$/);
  if (gradeNumMatch?.[1]) {
    return `Grade ${gradeNumMatch[1]}` as GradeLevel;
  }

  return null;
}

export const REPORTING_TERMS = [
  'Mid-Semester I',
  'Semester I',
  'Mid-Semester II',
  'Semester II',
] as const;

export function normalizeReportingTerm(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Mid-Semester I';

  const compact = trimmed
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');

  if (/^mid\s*(?:semester|sesemster|sem)\s*(?:ii|2)$/.test(compact)) {
    return 'Mid-Semester II';
  }
  if (/^mid\s*(?:semester|sesemster|sem)\s*(?:i|1)$/.test(compact)) {
    return 'Mid-Semester I';
  }
  if (/^(?:semester|sesemster|sem)\s*(?:ii|2)$/.test(compact)) {
    return 'Semester II';
  }
  if (/^(?:semester|sesemster|sem)\s*(?:i|1)$/.test(compact)) {
    return 'Semester I';
  }

  return trimmed;
}

export function getTermOrder(term: string): number {
  const lower = term
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
  if (!lower) return 100;

  const yearMatch = lower.match(/\b(20\d{2})\b/);
  const yearBase = yearMatch ? Number(yearMatch[1]) * 100 : 0;

  if (/\bmid\s*(?:semester|sesemster|sem)\s*(?:ii|2)\b/.test(lower)) {
    return yearBase + 3;
  }
  if (/\bmid\s*(?:semester|sesemster|sem)\s*(?:i|1)\b/.test(lower)) {
    return yearBase + 1;
  }
  if (/\b(?:semester|sesemster|sem)\s*(?:ii|2)\b/.test(lower)) {
    return yearBase + 4;
  }
  if (/\b(?:semester|sesemster|sem)\s*(?:i|1)\b/.test(lower)) {
    return yearBase + 2;
  }

  if (lower.includes('fall') || lower.includes('q1') || lower.includes('term 1') || lower.includes('t1') || lower.includes('beg') || lower.includes('boy') || lower.includes('sep') || lower.includes('aug')) {
    return yearBase + 1;
  }
  if (lower.includes('winter') || lower.includes('q2') || lower.includes('term 2') || lower.includes('t2') || lower.includes('moy') || lower.includes('dec') || lower.includes('jan')) {
    return yearBase + 2;
  }
  if (lower.includes('spring') || lower.includes('q3') || lower.includes('term 3') || lower.includes('t3') || lower.includes('end') || lower.includes('eoy') || lower.includes('apr') || lower.includes('may')) {
    return yearBase + 3;
  }
  if (lower.includes('q4') || lower.includes('term 4') || lower.includes('t4') || lower.includes('summer') || lower.includes('jun')) {
    return yearBase + 4;
  }

  const numMatch = lower.match(/(\d+)/);
  if (numMatch) {
    return Number(numMatch[1]);
  }
  return 100;
}

export function parseScore(raw: string | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'n/a' || trimmed.toLowerCase() === 'na') {
    return null;
  }

  const normalized = trimmed.replace('%', '').trim();
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;

  // Support 0-10 MoEYS scale if strictly <= 10 and not a percentage? Keep 0-4 rubric conversion or 0-100.
  if (num >= 0 && num <= 4 && !trimmed.includes('%')) {
    return Math.round((num / 4) * 100 * 10) / 10;
  }

  if (num < 0) return 0;
  if (num > 100) return 100;
  return Math.round(num * 10) / 10;
}

export function parseCsvText(text: string): string[][] {
  const cleanText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!cleanText) return [];

  const firstLine = cleanText.split('\n')[0] ?? '';
  const tabCount = (firstLine.match(/\t/g) ?? []).length;
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const delimiter = tabCount > commaCount ? '\t' : ',';

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (ch === '\n') {
        currentRow.push(currentCell.trim());
        if (currentRow.some((cell) => cell !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += ch;
      }
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((cell) => cell !== '')) {
    rows.push(currentRow);
  }

  return rows;
}

export function inferColumnMapping(headers: string[]): ColumnMapping {
  const matchHeader = (patterns: RegExp[]): string => {
    for (const pattern of patterns) {
      const found = headers.find((h) => pattern.test(h.trim().toLowerCase()));
      if (found) return found;
    }
    return '';
  };

  return {
    name: matchHeader([/student\s*name/, /^name$/, /full\s*name/, /learner/, /pupil/, /ឈ្មោះ/]),
    id: matchHeader([/student\s*id/, /^id$/, /sis\s*id/, /code/, /អត្តលេខ/]),
    grade: matchHeader([/grade/, /level/, /class\s*level/, /^gr$/, /ថ្នាក់/]),
    classroom: matchHeader([/classroom/, /homeroom/, /teacher/, /section/, /room/, /គ្រូ/]),
    term: matchHeader([/term/, /semester/, /sesemster/, /quarter/, /period/, /ឆមាស/]),
    khmer: matchHeader([/khmer/, /ភាសាខ្មែរ/, /khmer\s*language/, /khmer\s*literacy/]),
    math: matchHeader([/math/, /numeracy/, /arithmetic/, /គណិតវិទ្យា/]),
    science: matchHeader([/science/, /វិទ្យាសាស្ត្រ/]),
    socialStudies: matchHeader([/social\s*studies/, /social/, /សិក្សាសង្គម/, /moral/, /civic/, /history/, /geography/]),
    attendance: matchHeader([/attendance/, /present/, /absen/, /វត្តមាន/]),
  };
}

export function transformSheetRows(
  rows: string[][],
  mapping: ColumnMapping
): TransformResult {
  if (rows.length < 2) {
    return {
      students: [],
      warnings: ['Spreadsheet requires a header row and at least one student data row.'],
      skippedRows: 0,
    };
  }

  const headers = rows[0];
  const colIndex = (headerName: string): number =>
    headerName ? headers.findIndex((h) => h === headerName) : -1;

  const idxName = colIndex(mapping.name);
  const idxId = colIndex(mapping.id);
  const idxGrade = colIndex(mapping.grade);
  const idxClassroom = colIndex(mapping.classroom);
  const idxTerm = colIndex(mapping.term);
  const idxKhmer = colIndex(mapping.khmer);
  const idxMath = colIndex(mapping.math);
  const idxScience = colIndex(mapping.science);
  const idxSocialStudies = colIndex(mapping.socialStudies);
  const idxAttendance = colIndex(mapping.attendance);

  const warnings: string[] = [];
  if (idxName === -1 || idxGrade === -1) {
    warnings.push('Both Student Name and Grade Level (K4–Grade 5) columns must be mapped.');
    return { students: [], warnings, skippedRows: rows.length - 1 };
  }

  if (idxKhmer === -1 && idxMath === -1 && idxScience === -1 && idxSocialStudies === -1) {
    warnings.push('Map at least one MoEYS Khmer General Curriculum subject (Khmer Language, Mathematics, Science, or Social Studies).');
    return { students: [], warnings, skippedRows: rows.length - 1 };
  }

  const studentMap = new Map<string, StudentRecord>();
  let skippedRows = 0;

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const name = (row[idxName] ?? '').trim();
    const rawGrade = (row[idxGrade] ?? '').trim();
    const grade = normalizeGradeLevel(rawGrade);

    if (!name || !grade) {
      skippedRows++;
      continue;
    }

    const rawId = idxId !== -1 ? (row[idxId] ?? '').trim() : '';
    const classroom =
      idxClassroom !== -1 && row[idxClassroom]?.trim()
        ? row[idxClassroom].trim()
        : `${grade} Classroom`;
    const rawTerm =
      idxTerm !== -1 && row[idxTerm]?.trim()
        ? row[idxTerm].trim()
        : 'Mid-Semester I';
    const term = normalizeReportingTerm(rawTerm);

    const khmer = idxKhmer !== -1 ? parseScore(row[idxKhmer]) : null;
    const math = idxMath !== -1 ? parseScore(row[idxMath]) : null;
    const science = idxScience !== -1 ? parseScore(row[idxScience]) : null;
    const socialStudies = idxSocialStudies !== -1 ? parseScore(row[idxSocialStudies]) : null;
    const attendance = idxAttendance !== -1 ? parseScore(row[idxAttendance]) : null;

    if (khmer === null && math === null && science === null && socialStudies === null) {
      skippedRows++;
      continue;
    }

    const studentKey = rawId ? `id:${rawId}` : `name:${name.toLowerCase()}|${grade}`;
    const generatedId = rawId || `STU-${String(studentMap.size + 101).padStart(3, '0')}`;

    const termRecord: TermRecord = {
      term,
      termOrder: getTermOrder(term),
      khmer,
      math,
      science,
      socialStudies,
      attendance,
    };

    const existing = studentMap.get(studentKey);
    if (existing) {
      const existingTermIdx = existing.records.findIndex(
        (rec) => rec.term.toLowerCase() === term.toLowerCase()
      );
      if (existingTermIdx >= 0) {
        existing.records[existingTermIdx] = termRecord;
      } else {
        existing.records.push(termRecord);
      }
    } else {
      studentMap.set(studentKey, {
        id: generatedId,
        name,
        grade,
        classroom,
        records: [termRecord],
      });
    }
  }

  const students = Array.from(studentMap.values()).map((student) => ({
    ...student,
    records: [...student.records].sort((a, b) => a.termOrder - b.termOrder),
  }));

  if (skippedRows > 0) {
    warnings.push(
      `${skippedRows} row${skippedRows === 1 ? '' : 's'} skipped due to missing name, unsupported grade outside K4–Grade 5, or empty scores.`
    );
  }

  return { students, warnings, skippedRows };
}

export function computeCompositeScore(record: TermRecord): number | null {
  const scores = [record.khmer, record.math, record.science, record.socialStudies].filter(
    (v): v is number => v !== null && Number.isFinite(v)
  );
  if (scores.length === 0) return null;
  const sum = scores.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / scores.length) * 10) / 10;
}

export function classifyBand(score: number): PerformanceBand {
  if (score >= 88) return 'Exceeding';
  if (score >= 75) return 'Proficient';
  if (score >= 62) return 'Developing';
  return 'Needs Support';
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function averageOrNull(values: Array<number | null>): number | null {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (valid.length === 0) return null;
  return round1(valid.reduce((a, b) => a + b, 0) / valid.length);
}

export function computeDashboardMetrics(
  allStudents: StudentRecord[],
  filter: DashboardFilter
): DashboardMetrics {
  const sortedStudents = allStudents.map((s) => ({
    ...s,
    records: [...s.records].sort((a, b) => a.termOrder - b.termOrder),
  }));

  const gradeScoped =
    filter.grade === 'ALL'
      ? sortedStudents
      : sortedStudents.filter((s) => s.grade === filter.grade);

  const termOrderMap = new Map<string, number>();
  for (const s of gradeScoped) {
    for (const rec of s.records) {
      if (!termOrderMap.has(rec.term)) {
        termOrderMap.set(rec.term, rec.termOrder);
      }
    }
  }
  const availableTerms = Array.from(termOrderMap.entries())
    .sort((a, b) => a[1] - b[1])
    .map(([term]) => term);

  const enrichStudent = (student: StudentRecord): EnrichedStudent | null => {
    if (student.records.length === 0) return null;
    const earliest = student.records[0];
    const targetRecord =
      filter.term === 'LATEST'
        ? student.records[student.records.length - 1]
        : student.records.find((r) => r.term === filter.term) ??
          student.records[student.records.length - 1];

    const latestComposite = computeCompositeScore(targetRecord);
    const earliestComposite = computeCompositeScore(earliest);
    if (latestComposite === null || earliestComposite === null) return null;

    return {
      id: student.id,
      name: student.name,
      grade: student.grade,
      classroom: student.classroom,
      records: student.records,
      latestTerm: targetRecord.term,
      latestComposite,
      earliestComposite,
      growthDelta: round1(latestComposite - earliestComposite),
      latestKhmer: targetRecord.khmer,
      latestMath: targetRecord.math,
      latestScience: targetRecord.science,
      latestSocialStudies: targetRecord.socialStudies,
      latestAttendance: targetRecord.attendance,
      band: classifyBand(latestComposite),
    };
  };

  const enrichedAll = sortedStudents
    .map(enrichStudent)
    .filter((s): s is EnrichedStudent => s !== null);

  const gradeFilteredEnriched =
    filter.grade === 'ALL'
      ? enrichedAll
      : enrichedAll.filter((s) => s.grade === filter.grade);

  const searchLower = filter.search.trim().toLowerCase();
  const fullyFiltered = gradeFilteredEnriched.filter((s) => {
    if (filter.band !== 'ALL' && s.band !== filter.band) return false;
    if (searchLower) {
      const matchesName = s.name.toLowerCase().includes(searchLower);
      const matchesId = s.id.toLowerCase().includes(searchLower);
      const matchesRoom = s.classroom.toLowerCase().includes(searchLower);
      if (!matchesName && !matchesId && !matchesRoom) return false;
    }
    return true;
  });

  const totalStudents = fullyFiltered.length;
  const meanComposite =
    totalStudents > 0
      ? round1(
          fullyFiltered.reduce((acc, s) => acc + s.latestComposite, 0) / totalStudents
        )
      : 0;

  const meanGrowthDelta =
    totalStudents > 0
      ? round1(
          fullyFiltered.reduce((acc, s) => acc + s.growthDelta, 0) / totalStudents
        )
      : 0;

  const proficientCount = fullyFiltered.filter(
    (s) => s.band === 'Exceeding' || s.band === 'Proficient'
  ).length;
  const proficiencyRate =
    totalStudents > 0 ? round1((proficientCount / totalStudents) * 100) : 0;

  const supportNeededCount = fullyFiltered.filter(
    (s) => s.band === 'Needs Support'
  ).length;

  const meanAttendance = averageOrNull(
    fullyFiltered.map((s) => s.latestAttendance)
  );

  const trendPool = fullyFiltered;
  const termBuckets = new Map<
    string,
    { order: number; records: TermRecord[] }
  >();
  for (const s of trendPool) {
    for (const rec of s.records) {
      const bucket = termBuckets.get(rec.term);
      if (bucket) {
        bucket.records.push(rec);
      } else {
        termBuckets.set(rec.term, { order: rec.termOrder, records: [rec] });
      }
    }
  }

  const termTrends: TermTrendPoint[] = Array.from(termBuckets.entries())
    .sort((a, b) => a[1].order - b[1].order)
    .map(([term, bucket]) => {
      const composites = bucket.records
        .map(computeCompositeScore)
        .filter((v): v is number => v !== null);
      return {
        term,
        termOrder: bucket.order,
        composite:
          composites.length > 0
            ? round1(composites.reduce((a, b) => a + b, 0) / composites.length)
            : 0,
        khmer: averageOrNull(bucket.records.map((r) => r.khmer)),
        math: averageOrNull(bucket.records.map((r) => r.math)),
        science: averageOrNull(bucket.records.map((r) => r.science)),
        socialStudies: averageOrNull(bucket.records.map((r) => r.socialStudies)),
        studentCount: bucket.records.length,
      };
    });

  const matrixPool = enrichedAll.filter((s) => {
    if (filter.band !== 'ALL' && s.band !== filter.band) return false;
    if (searchLower) {
      return (
        s.name.toLowerCase().includes(searchLower) ||
        s.id.toLowerCase().includes(searchLower) ||
        s.classroom.toLowerCase().includes(searchLower)
      );
    }
    return true;
  });

  const gradeMatrix: GradeMatrixRow[] = GRADE_LEVELS.map((grade) => {
    const inGrade = matrixPool.filter((s) => s.grade === grade);
    const profCount = inGrade.filter(
      (s) => s.band === 'Exceeding' || s.band === 'Proficient'
    ).length;

    return {
      grade,
      studentCount: inGrade.length,
      composite:
        inGrade.length > 0
          ? round1(
              inGrade.reduce((acc, s) => acc + s.latestComposite, 0) /
                inGrade.length
            )
          : null,
      khmer: averageOrNull(inGrade.map((s) => s.latestKhmer)),
      math: averageOrNull(inGrade.map((s) => s.latestMath)),
      science: averageOrNull(inGrade.map((s) => s.latestScience)),
      socialStudies: averageOrNull(inGrade.map((s) => s.latestSocialStudies)),
      growthDelta:
        inGrade.length > 0
          ? round1(
              inGrade.reduce((acc, s) => acc + s.growthDelta, 0) / inGrade.length
            )
          : null,
      proficientPct:
        inGrade.length > 0 ? round1((profCount / inGrade.length) * 100) : 0,
    };
  });

  const bandDistribution: BandDistributionItem[] = PERFORMANCE_BANDS.map(
    (band) => {
      const count = fullyFiltered.filter((s) => s.band === band).length;
      return {
        band,
        count,
        percentage: totalStudents > 0 ? round1((count / totalStudents) * 100) : 0,
      };
    }
  );

  return {
    students: fullyFiltered,
    totalStudents,
    meanComposite,
    meanGrowthDelta,
    proficiencyRate,
    supportNeededCount,
    meanAttendance,
    termTrends,
    gradeMatrix,
    bandDistribution,
    availableTerms,
  };
}

// Deterministic K4–Grade 5 MoEYS Khmer General Curriculum sample dataset
export function createSampleDataset(): StudentRecord[] {
  const roster: Array<{
    id: string;
    name: string;
    grade: GradeLevel;
    classroom: string;
    base: [number, number, number, number]; // Khmer, Math, Science, Social Studies
    slope: number;
    attendance: number;
  }> = [
    // K4
    { id: 'KH-401', name: 'Sokha Mean', grade: 'K4', classroom: 'K4-A · Kru Sophea', base: [83, 85, 80, 81], slope: 4.4, attendance: 97 },
    { id: 'KH-402', name: 'Dara Chan', grade: 'K4', classroom: 'K4-A · Kru Sophea', base: [72, 75, 73, 70], slope: 3.7, attendance: 94 },
    { id: 'KH-403', name: 'Bopha Lim', grade: 'K4', classroom: 'K4-B · Kru Vibol', base: [89, 86, 85, 84], slope: 3.1, attendance: 98 },
    { id: 'KH-404', name: 'Vannak Keo', grade: 'K4', classroom: 'K4-B · Kru Vibol', base: [58, 60, 59, 57], slope: 2.3, attendance: 88 },
    { id: 'KH-405', name: 'Sreypich Nhem', grade: 'K4', classroom: 'K4-A · Kru Sophea', base: [77, 80, 78, 76], slope: 4.1, attendance: 96 },
    // K5
    { id: 'KH-501', name: 'Rithy Seng', grade: 'K5', classroom: 'K5-A · Kru Dany', base: [80, 83, 79, 78], slope: 3.9, attendance: 96 },
    { id: 'KH-502', name: 'Channary Touch', grade: 'K5', classroom: 'K5-A · Kru Dany', base: [91, 89, 88, 90], slope: 2.4, attendance: 99 },
    { id: 'KH-503', name: 'Pisal Chea', grade: 'K5', classroom: 'K5-B · Kru Rathana', base: [65, 68, 66, 64], slope: 5.0, attendance: 92 },
    { id: 'KH-504', name: 'Kunthea Meas', grade: 'K5', classroom: 'K5-B · Kru Rathana', base: [85, 89, 86, 83], slope: 3.4, attendance: 97 },
    { id: 'KH-505', name: 'Visal Kong', grade: 'K5', classroom: 'K5-A · Kru Dany', base: [55, 58, 57, 54], slope: 1.8, attendance: 86 },
    // Grade 1
    { id: 'KH-101', name: 'Malis Sok', grade: 'Grade 1', classroom: 'G1-A · Kru Pisey', base: [82, 78, 80, 83], slope: 4.3, attendance: 96 },
    { id: 'KH-102', name: 'Kosal Phan', grade: 'Grade 1', classroom: 'G1-A · Kru Pisey', base: [74, 82, 79, 73], slope: 3.8, attendance: 95 },
    { id: 'KH-103', name: 'Leakhena Heng', grade: 'Grade 1', classroom: 'G1-B · Kru Narith', base: [90, 86, 87, 89], slope: 2.7, attendance: 98 },
    { id: 'KH-104', name: 'Vicheka Ouk', grade: 'Grade 1', classroom: 'G1-B · Kru Narith', base: [61, 59, 63, 58], slope: 4.5, attendance: 91 },
    { id: 'KH-105', name: 'Nary Chhim', grade: 'Grade 1', classroom: 'G1-A · Kru Pisey', base: [78, 76, 77, 79], slope: 3.4, attendance: 95 },
    // Grade 2
    { id: 'KH-201', name: 'Samnang Ros', grade: 'Grade 2', classroom: 'G2-A · Kru Kanya', base: [75, 81, 78, 74], slope: 4.7, attendance: 96 },
    { id: 'KH-202', name: 'Rachana Tep', grade: 'Grade 2', classroom: 'G2-A · Kru Kanya', base: [92, 90, 89, 91], slope: 2.2, attendance: 99 },
    { id: 'KH-203', name: 'Borey Ung', grade: 'Grade 2', classroom: 'G2-B · Kru Sovan', base: [68, 72, 69, 66], slope: 4.0, attendance: 93 },
    { id: 'KH-204', name: 'Sovannary Prak', grade: 'Grade 2', classroom: 'G2-B · Kru Sovan', base: [84, 80, 83, 85], slope: 3.5, attendance: 97 },
    { id: 'KH-205', name: 'Makara Yin', grade: 'Grade 2', classroom: 'G2-A · Kru Kanya', base: [56, 55, 59, 54], slope: 2.1, attendance: 85 },
    // Grade 3
    { id: 'KH-301', name: 'Kalyan Suon', grade: 'Grade 3', classroom: 'G3-A · Kru Bopha', base: [87, 92, 88, 86], slope: 2.9, attendance: 98 },
    { id: 'KH-302', name: 'Pheakdey Nou', grade: 'Grade 3', classroom: 'G3-A · Kru Bopha', base: [73, 77, 76, 72], slope: 4.9, attendance: 95 },
    { id: 'KH-303', name: 'Sreymom Chhorn', grade: 'Grade 3', classroom: 'G3-B · Kru Dara', base: [80, 74, 77, 81], slope: 3.6, attendance: 96 },
    { id: 'KH-304', name: 'Panha Ly', grade: 'Grade 3', classroom: 'G3-B · Kru Dara', base: [59, 62, 60, 58], slope: 1.5, attendance: 87 },
    { id: 'KH-305', name: 'Thida Khieu', grade: 'Grade 3', classroom: 'G3-A · Kru Bopha', base: [85, 84, 86, 83], slope: 3.2, attendance: 97 },
    // Grade 4
    { id: 'KH-411', name: 'Raksa Mao', grade: 'Grade 4', classroom: 'G4-A · Kru Virak', base: [78, 85, 83, 77], slope: 4.2, attendance: 96 },
    { id: 'KH-412', name: 'Sreyneath Yim', grade: 'Grade 4', classroom: 'G4-A · Kru Virak', base: [92, 91, 90, 93], slope: 2.1, attendance: 99 },
    { id: 'KH-413', name: 'Vuthy Pen', grade: 'Grade 4', classroom: 'G4-B · Kru Chenda', base: [69, 71, 73, 68], slope: 4.8, attendance: 94 },
    { id: 'KH-414', name: 'Phalla Chum', grade: 'Grade 4', classroom: 'G4-B · Kru Chenda', base: [82, 79, 81, 84], slope: 3.7, attendance: 97 },
    { id: 'KH-415', name: 'Kimsan Long', grade: 'Grade 4', classroom: 'G4-A · Kru Virak', base: [54, 58, 56, 53], slope: 2.3, attendance: 86 },
    // Grade 5
    { id: 'KH-511', name: 'Botum Hem', grade: 'Grade 5', classroom: 'G5-A · Kru Sokhom', base: [88, 86, 87, 89], slope: 3.0, attendance: 98 },
    { id: 'KH-512', name: 'Narith Khuon', grade: 'Grade 5', classroom: 'G5-A · Kru Sokhom', base: [81, 90, 88, 80], slope: 4.1, attendance: 97 },
    { id: 'KH-513', name: 'Socheata Pich', grade: 'Grade 5', classroom: 'G5-B · Kru Moni', base: [74, 76, 78, 73], slope: 4.5, attendance: 95 },
    { id: 'KH-514', name: 'Rathana Sin', grade: 'Grade 5', classroom: 'G5-B · Kru Moni', base: [64, 67, 66, 62], slope: 5.1, attendance: 92 },
    { id: 'KH-515', name: 'Mealea Chhay', grade: 'Grade 5', classroom: 'G5-A · Kru Sokhom', base: [91, 89, 92, 90], slope: 2.4, attendance: 99 },
  ];

  const terms = [
    { label: 'Mid-Semester I', order: 1, factor: 0 },
    { label: 'Semester I', order: 2, factor: 0.7 },
    { label: 'Mid-Semester II', order: 3, factor: 1.4 },
    { label: 'Semester II', order: 4, factor: 2.1 },
  ];

  const clampScore = (n: number) => Math.min(99, Math.max(40, Math.round(n * 10) / 10));

  return roster.map((entry, idx) => ({
    id: entry.id,
    name: entry.name,
    grade: entry.grade,
    classroom: entry.classroom,
    records: terms.map((t, tIdx) => {
      const jitter = ((idx + tIdx) % 3 === 0 ? 0.8 : (idx + tIdx) % 3 === 1 ? -0.5 : 0.3);
      return {
        term: t.label,
        termOrder: t.order,
        khmer: clampScore(entry.base[0] + entry.slope * t.factor + jitter),
        math: clampScore(entry.base[1] + entry.slope * t.factor * 1.05 - jitter * 0.5),
        science: clampScore(entry.base[2] + entry.slope * t.factor * 0.95 + jitter * 0.4),
        socialStudies: clampScore(entry.base[3] + entry.slope * t.factor * 0.9 + jitter * 0.6),
        attendance: Math.min(100, Math.max(78, entry.attendance + (tIdx === 1 ? -1 : tIdx >= 2 ? 1 : 0))),
      };
    }),
  }));
}

export const SAMPLE_SHEET_CSV = `Student ID,Student Name,Grade,Classroom,Term,Khmer Language,Mathematics,Science,Social Studies,Attendance
KH-401,Sokha Mean,K4,K4-A · Kru Sophea,Mid-Semester I,83,85,80,81,97
KH-401,Sokha Mean,K4,K4-A · Kru Sophea,Semester I,86,88,83,84,96
KH-401,Sokha Mean,K4,K4-A · Kru Sophea,Mid-Semester II,89,91,86,87,97
KH-401,Sokha Mean,K4,K4-A · Kru Sophea,Semester II,92,94,89,90,98
KH-502,Channary Touch,K5,K5-A · Kru Dany,Mid-Semester I,91,89,88,90,99
KH-502,Channary Touch,K5,K5-A · Kru Dany,Semester I,92.5,90.5,89.5,91.5,98
KH-502,Channary Touch,K5,K5-A · Kru Dany,Mid-Semester II,94,92,91,93,99
KH-502,Channary Touch,K5,K5-A · Kru Dany,Semester II,96,94,93,95,100
KH-102,Kosal Phan,Grade 1,G1-A · Kru Pisey,Mid-Semester I,74,82,79,73,95
KH-102,Kosal Phan,Grade 1,G1-A · Kru Pisey,Semester I,77,85,82,76,94
KH-102,Kosal Phan,Grade 1,G1-A · Kru Pisey,Mid-Semester II,79.5,87.5,84.5,78.5,95
KH-102,Kosal Phan,Grade 1,G1-A · Kru Pisey,Semester II,82,90,87,81,96
KH-205,Makara Yin,Grade 2,G2-A · Kru Kanya,Mid-Semester I,56,55,59,54,85
KH-205,Makara Yin,Grade 2,G2-A · Kru Kanya,Semester I,57.5,56.5,60.5,55.5,84
KH-205,Makara Yin,Grade 2,G2-A · Kru Kanya,Mid-Semester II,59,58,62,57,85
KH-205,Makara Yin,Grade 2,G2-A · Kru Kanya,Semester II,60.5,59.5,63.5,58.5,86
KH-301,Kalyan Suon,Grade 3,G3-A · Kru Bopha,Mid-Semester I,87,92,88,86,98
KH-301,Kalyan Suon,Grade 3,G3-A · Kru Bopha,Semester I,89,94,90,88,97
KH-301,Kalyan Suon,Grade 3,G3-A · Kru Bopha,Mid-Semester II,91,96,92,90,98
KH-301,Kalyan Suon,Grade 3,G3-A · Kru Bopha,Semester II,93,98,94,92,99
KH-411,Raksa Mao,Grade 4,G4-A · Kru Virak,Mid-Semester I,78,85,83,77,96
KH-411,Raksa Mao,Grade 4,G4-A · Kru Virak,Semester I,81,88,86,80,95
KH-411,Raksa Mao,Grade 4,G4-A · Kru Virak,Mid-Semester II,84,91,88.5,82.5,96
KH-411,Raksa Mao,Grade 4,G4-A · Kru Virak,Semester II,87,94,91,85,97
KH-512,Narith Khuon,Grade 5,G5-A · Kru Sokhom,Mid-Semester I,81,90,88,80,97
KH-512,Narith Khuon,Grade 5,G5-A · Kru Sokhom,Semester I,84,93,90.5,83,96
KH-512,Narith Khuon,Grade 5,G5-A · Kru Sokhom,Mid-Semester II,86.5,95.5,93.5,85.5,97
KH-512,Narith Khuon,Grade 5,G5-A · Kru Sokhom,Semester II,89,98,96,88,98`;

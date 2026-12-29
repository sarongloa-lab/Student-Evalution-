import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyBand,
  computeCompositeScore,
  computeDashboardMetrics,
  createSampleDataset,
  extractSpreadsheetId,
  getTermOrder,
  inferColumnMapping,
  normalizeGradeLevel,
  normalizeReportingTerm,
  parseCsvText,
  parseScore,
  REPORTING_TERMS,
  SAMPLE_SHEET_CSV,
  SUBJECT_KEYS,
  transformSheetRows,
} from './academicAnalytics';

test('normalizeGradeLevel handles K4 through Grade 5 variants', () => {
  assert.equal(normalizeGradeLevel('K4'), 'K4');
  assert.equal(normalizeGradeLevel('Pre-K4'), 'K4');
  assert.equal(normalizeGradeLevel('pk4'), 'K4');
  assert.equal(normalizeGradeLevel('Kindergarten'), 'K5');
  assert.equal(normalizeGradeLevel('K5'), 'K5');
  assert.equal(normalizeGradeLevel('1'), 'Grade 1');
  assert.equal(normalizeGradeLevel('Gr 2'), 'Grade 2');
  assert.equal(normalizeGradeLevel('3rd Grade'), 'Grade 3');
  assert.equal(normalizeGradeLevel('Grade 4'), 'Grade 4');
  assert.equal(normalizeGradeLevel('G5'), 'Grade 5');
  assert.equal(normalizeGradeLevel('Grade 6'), null);
  assert.equal(normalizeGradeLevel(''), null);
});

test('extractSpreadsheetId parses full Google Sheets URLs and raw IDs', () => {
  const url = 'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0';
  assert.equal(
    extractSpreadsheetId(url),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(
    extractSpreadsheetId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(extractSpreadsheetId('not-a-valid-sheet'), null);
  assert.equal(extractSpreadsheetId(''), null);
});

test('parseCsvText handles quoted commas and tab-delimited Google Sheets pastes', () => {
  const csv = 'Name,Grade,Khmer Language,Mathematics\n"Mean, Sokha",K4,88,91\nDara,Grade 3,75%,80';
  const parsed = parseCsvText(csv);
  assert.equal(parsed.length, 3);
  assert.deepEqual(parsed[1], ['Mean, Sokha', 'K4', '88', '91']);

  const tsv = 'Student Name\tGrade\tKhmer\tMath\nBopha Lim\tK5\t92\t89';
  const parsedTsv = parseCsvText(tsv);
  assert.equal(parsedTsv.length, 2);
  assert.deepEqual(parsedTsv[1], ['Bopha Lim', 'K5', '92', '89']);
});

test('parseScore handles percentages and 4-point standards rubric scales', () => {
  assert.equal(parseScore('87.5%'), 87.5);
  assert.equal(parseScore('3'), 75);
  assert.equal(parseScore('4'), 100);
  assert.equal(parseScore('N/A'), null);
});

test('inferColumnMapping recognizes MoEYS Khmer General Curriculum English and Khmer headers', () => {
  assert.deepEqual(SUBJECT_KEYS, ['khmer', 'math', 'science', 'socialStudies']);
  const mapping = inferColumnMapping([
    'Student Name',
    'Grade',
    'Term',
    'ភាសាខ្មែរ',
    'គណិតវិទ្យា',
    'វិទ្យាសាស្ត្រ',
    'សិក្សាសង្គម',
  ]);
  assert.equal(mapping.khmer, 'ភាសាខ្មែរ');
  assert.equal(mapping.math, 'គណិតវិទ្យា');
  assert.equal(mapping.science, 'វិទ្យាសាស្ត្រ');
  assert.equal(mapping.socialStudies, 'សិក្សាសង្គម');
});

test('transformSheetRows groups multi-term rows longitudinally per student', () => {
  const rows = parseCsvText(SAMPLE_SHEET_CSV);
  const mapping = inferColumnMapping(rows[0]);
  const result = transformSheetRows(rows, mapping);

  assert.equal(result.skippedRows, 0);
  assert.equal(result.students.length, 7);

  const sokha = result.students.find((s) => s.id === 'KH-401');
  assert.ok(sokha);
  assert.equal(sokha.grade, 'K4');
  assert.equal(sokha.records.length, 4);
  assert.deepEqual(
    sokha.records.map((r) => r.term),
    [...REPORTING_TERMS]
  );
});

test('normalizeReportingTerm and getTermOrder enforce 4-term academic order', () => {
  assert.equal(normalizeReportingTerm('Mid-sesemster I'), 'Mid-Semester I');
  assert.equal(normalizeReportingTerm('sesemster I'), 'Semester I');
  assert.equal(normalizeReportingTerm('Mid-sesemster II'), 'Mid-Semester II');
  assert.equal(normalizeReportingTerm('sesemster II'), 'Semester II');
  assert.equal(normalizeReportingTerm('Mid Semester 2'), 'Mid-Semester II');
  assert.equal(normalizeReportingTerm('Semester 1'), 'Semester I');

  const shuffled = ['Semester II', 'Semester I', 'Mid-Semester II', 'Mid-Semester I'];
  const ordered = [...shuffled].sort((a, b) => getTermOrder(a) - getTermOrder(b));
  assert.deepEqual(ordered, [
    'Mid-Semester I',
    'Semester I',
    'Mid-Semester II',
    'Semester II',
  ]);
});

test('computeDashboardMetrics calculates averages, growth deltas, and bands', () => {
  const sample = createSampleDataset();
  const metrics = computeDashboardMetrics(sample, {
    grade: 'ALL',
    search: '',
    band: 'ALL',
    term: 'LATEST',
  });

  assert.equal(metrics.totalStudents, 35);
  assert.equal(metrics.termTrends.length, 4);
  assert.deepEqual(metrics.availableTerms, [...REPORTING_TERMS]);
  assert.equal(metrics.gradeMatrix.length, 7);
  assert.ok(metrics.meanComposite > 75 && metrics.meanComposite < 90);
  assert.ok(metrics.meanGrowthDelta > 0);

  const k4Metrics = computeDashboardMetrics(sample, {
    grade: 'K4',
    search: '',
    band: 'ALL',
    term: 'LATEST',
  });
  assert.equal(k4Metrics.totalStudents, 5);
  assert.ok(k4Metrics.students.every((s) => s.grade === 'K4'));
});

test('computeCompositeScore and classifyBand work accurately', () => {
  const score = computeCompositeScore({
    term: 'Semester II',
    termOrder: 4,
    khmer: 90,
    math: 86,
    science: null,
    socialStudies: 88,
    attendance: 98,
  });
  assert.equal(score, 88);
  assert.equal(classifyBand(88), 'Exceeding');
  assert.equal(classifyBand(75), 'Proficient');
  assert.equal(classifyBand(62), 'Developing');
  assert.equal(classifyBand(61.9), 'Needs Support');
});

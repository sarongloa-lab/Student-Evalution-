import test from 'node:test';
import assert from 'node:assert/strict';
import {
  inferColumnMapping,
  transformSheetRows,
} from './academicAnalytics';
import {
  PdfTextItem,
  reconstructRowsFromPdfItems,
  selectBestTableFromPdfRows,
} from './pdfTableParser';

test('reconstructRowsFromPdfItems groups PDF text items by Y line and X column gap', () => {
  const items: PdfTextItem[] = [
    // Banner title at top (y=780)
    { str: 'MoEYS School Gradebook', x: 40, y: 780, width: 140, height: 14, page: 1 },
    // Header row (y=740)
    { str: 'Student Name', x: 40, y: 740, width: 70, height: 10, page: 1 },
    { str: 'Grade', x: 180, y: 740, width: 35, height: 10, page: 1 },
    { str: 'Term', x: 260, y: 740, width: 30, height: 10, page: 1 },
    { str: 'Khmer', x: 360, y: 740, width: 35, height: 10, page: 1 },
    { str: 'Math', x: 430, y: 740, width: 30, height: 10, page: 1 },
    // Student 1 (y=715) - note two words in Student Name with small gap (3pt)
    { str: 'Sokha', x: 40, y: 715, width: 30, height: 10, page: 1 },
    { str: 'Mean', x: 73, y: 715, width: 28, height: 10, page: 1 },
    { str: 'K4', x: 180, y: 715, width: 15, height: 10, page: 1 },
    { str: 'Mid-Semester I', x: 260, y: 715, width: 70, height: 10, page: 1 },
    { str: '88', x: 360, y: 715, width: 14, height: 10, page: 1 },
    { str: '91', x: 430, y: 715, width: 14, height: 10, page: 1 },
    // Page 2 repeated header + Student 2
    { str: 'Student Name', x: 40, y: 740, width: 70, height: 10, page: 2 },
    { str: 'Grade', x: 180, y: 740, width: 35, height: 10, page: 2 },
    { str: 'Term', x: 260, y: 740, width: 30, height: 10, page: 2 },
    { str: 'Khmer', x: 360, y: 740, width: 35, height: 10, page: 2 },
    { str: 'Math', x: 430, y: 740, width: 30, height: 10, page: 2 },
    { str: 'Bopha Lim', x: 40, y: 715, width: 55, height: 10, page: 2 },
    { str: 'Grade 3', x: 180, y: 715, width: 40, height: 10, page: 2 },
    { str: 'Semester I', x: 260, y: 715, width: 55, height: 10, page: 2 },
    { str: '92', x: 360, y: 715, width: 14, height: 10, page: 2 },
    { str: '95', x: 430, y: 715, width: 14, height: 10, page: 2 },
    { str: 'Page 2', x: 500, y: 20, width: 30, height: 8, page: 2 },
  ];

  const rows = reconstructRowsFromPdfItems(items);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], ['Student Name', 'Grade', 'Term', 'Khmer', 'Math']);
  assert.deepEqual(rows[1], ['Sokha Mean', 'K4', 'Mid-Semester I', '88', '91']);
  assert.deepEqual(rows[2], ['Bopha Lim', 'Grade 3', 'Semester I', '92', '95']);

  const mapping = inferColumnMapping(rows[0]);
  const transformed = transformSheetRows(rows, mapping);
  assert.equal(transformed.students.length, 2);
  assert.equal(transformed.students[0].name, 'Sokha Mean');
  assert.equal(transformed.students[0].grade, 'K4');
  assert.equal(transformed.students[1].grade, 'Grade 3');
});

test('selectBestTableFromPdfRows skips report KPI summary and finds student roster table', () => {
  const rows = [
    ['Canopy K-5 Academic Report'],
    ['Students Analyzed', 'Mean Composite', 'Growth'],
    ['35', '83.8%', '+7.1 pts'],
    ['Student ID', 'Student Name', 'Grade', 'Khmer', 'Math', 'Science', 'Social Studies'],
    ['KH-401', 'Sokha Mean', 'K4', '93.0', '94.3', '89.1', '89.8'],
    ['KH-502', 'Channary Touch', 'K5', '96.8', '93.9', '93.1', '95.0'],
  ];

  const best = selectBestTableFromPdfRows(rows);
  assert.equal(best.length, 3);
  assert.equal(best[0][1], 'Student Name');
  assert.equal(best[1][1], 'Sokha Mean');
  assert.equal(best[2][1], 'Channary Touch');
});

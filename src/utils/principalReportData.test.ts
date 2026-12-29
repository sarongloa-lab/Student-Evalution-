import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDashboardMetrics, createSampleDataset } from './academicAnalytics';
import { buildPrincipalReportSummary } from './principalReportData';

test('buildPrincipalReportSummary aggregates subjects, classrooms, and watchlists accurately', () => {
  const sample = createSampleDataset();
  const metrics = computeDashboardMetrics(sample, {
    grade: 'ALL',
    search: '',
    band: 'ALL',
    term: 'LATEST',
  });

  const summary = buildPrincipalReportSummary(metrics);

  assert.equal(summary.totalStudents, 35);
  assert.equal(summary.subjectBreakdown.length, 4);
  assert.ok(summary.strongestSubject !== null);
  assert.ok(summary.focusSubject !== null);
  assert.ok(summary.classroomBreakdown.length >= 7);
  assert.equal(summary.topPerformers.length, 5);
  assert.equal(summary.topPerformers[0].name, 'Sreyneath Yim');
  assert.equal(summary.interventionList.length, 6);
  assert.equal(summary.interventionList[0].band, 'Needs Support');
  assert.ok(summary.executiveHighlights.length >= 4);
});

test('buildPrincipalReportSummary respects grade-filtered active roster and empty state', () => {
  const sample = createSampleDataset();
  const g5Metrics = computeDashboardMetrics(sample, {
    grade: 'Grade 5',
    search: '',
    band: 'ALL',
    term: 'LATEST',
  });

  const g5Summary = buildPrincipalReportSummary(g5Metrics);
  assert.equal(g5Summary.totalStudents, 5);
  assert.equal(g5Summary.supportNeededCount, 0);
  assert.equal(g5Summary.interventionList.length, 0);
  assert.equal(g5Summary.classroomBreakdown.length, 2);

  const emptyMetrics = computeDashboardMetrics(sample, {
    grade: 'ALL',
    search: 'nonexistent-student-query',
    band: 'ALL',
    term: 'LATEST',
  });
  const emptySummary = buildPrincipalReportSummary(emptyMetrics);
  assert.equal(emptySummary.totalStudents, 0);
  assert.equal(emptySummary.strongestSubject, null);
  assert.equal(emptySummary.classroomBreakdown.length, 0);
  assert.equal(emptySummary.executiveHighlights.length, 1);
});

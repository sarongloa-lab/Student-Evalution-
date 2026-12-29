import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  computeCompositeScore,
  DashboardMetrics,
  EnrichedStudent,
  parseCsvText,
  SAMPLE_SHEET_CSV,
} from './academicAnalytics';
import { PdfTextItem, reconstructRowsFromPdfItems } from './pdfTableParser';
import {
  buildPrincipalReportSummary,
  PrincipalReportSummary,
} from './principalReportData';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

function pdfSafeText(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return String(value)
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\xFF\n]/g, '')
    .trim() || '—';
}

export async function extractTableFromPdfFile(file: File): Promise<{
  rows: string[][];
  pageCount: number;
}> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const items: PdfTextItem[] = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    for (const rawItem of content.items) {
      if (!('str' in rawItem) || !Array.isArray(rawItem.transform)) continue;
      const str = rawItem.str;
      if (!str || !str.trim()) continue;
      const x = Number(rawItem.transform[4] ?? 0);
      const y = Number(rawItem.transform[5] ?? 0);
      const width = Number(rawItem.width ?? 0);
      const height = Number(rawItem.height ?? Math.abs(rawItem.transform[3] ?? 10));
      items.push({ str, x, y, width, height, page: pageNum });
    }
  }

  const rows = reconstructRowsFromPdfItems(items);
  return { rows, pageCount: pdf.numPages };
}

export function downloadDashboardPdf(params: {
  title: string;
  scopeLabel: string;
  termLabel: string;
  metrics: DashboardMetrics;
}): void {
  const { title, scopeLabel, termLabel, metrics } = params;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const generatedAt = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  // Top Indigo Banner
  doc.setFillColor(49, 46, 129); // indigo-900
  doc.rect(0, 0, pageWidth, 68, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Canopy K-5 | MoEYS Khmer General Curriculum Report', 36, 28);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(199, 210, 254);
  doc.text(
    `${pdfSafeText(title)}  |  Scope: ${pdfSafeText(scopeLabel)}  |  Term: ${pdfSafeText(termLabel)}  |  Generated ${generatedAt}`,
    36,
    48
  );

  // Executive KPI Summary Table
  autoTable(doc, {
    startY: 84,
    margin: { left: 36, right: 36 },
    head: [
      [
        'Students Analyzed',
        'Mean Composite Score',
        'Proficient / Exceeding',
        'Term-over-Term Growth',
        'Mean Attendance',
        'Needs Support (<62%)',
      ],
    ],
    body: [
      [
        String(metrics.totalStudents),
        metrics.totalStudents > 0 ? `${metrics.meanComposite.toFixed(1)}%` : '-',
        `${metrics.proficiencyRate.toFixed(1)}%`,
        metrics.totalStudents > 0
          ? `${metrics.meanGrowthDelta >= 0 ? '+' : ''}${metrics.meanGrowthDelta.toFixed(1)} pts`
          : '-',
        metrics.meanAttendance !== null
          ? `${metrics.meanAttendance.toFixed(1)}%`
          : '-',
        String(metrics.supportNeededCount),
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
    },
    bodyStyles: {
      fontStyle: 'bold',
      fontSize: 10,
      textColor: [15, 23, 42],
      halign: 'center',
      cellPadding: 8,
    },
  });

  // Grade Cohort Subject Matrix
  const matrixStartY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 140) + 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 27, 75);
  doc.text('Grade Cohort Subject Matrix (K4 - Grade 5)', 36, matrixStartY);

  autoTable(doc, {
    startY: matrixStartY + 8,
    margin: { left: 36, right: 36 },
    head: [
      [
        'Grade',
        'Students',
        'Khmer Language',
        'Mathematics',
        'Science',
        'Social Studies',
        'Composite',
        'Growth',
        'Proficient %',
      ],
    ],
    body: metrics.gradeMatrix
      .filter((row) => row.studentCount > 0)
      .map((row) => [
        row.grade,
        String(row.studentCount),
        row.khmer !== null ? `${row.khmer.toFixed(1)}%` : '-',
        row.math !== null ? `${row.math.toFixed(1)}%` : '-',
        row.science !== null ? `${row.science.toFixed(1)}%` : '-',
        row.socialStudies !== null ? `${row.socialStudies.toFixed(1)}%` : '-',
        row.composite !== null ? `${row.composite.toFixed(1)}%` : '-',
        row.growthDelta !== null
          ? `${row.growthDelta >= 0 ? '+' : ''}${row.growthDelta.toFixed(1)}`
          : '-',
        `${row.proficientPct.toFixed(1)}%`,
      ]),
    theme: 'striped',
    headStyles: {
      fillColor: [49, 46, 129],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 41, 59],
    },
  });

  // Student Performance Roster
  const rosterStartY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 300) + 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 27, 75);
  doc.text('Student Performance Roster', 36, rosterStartY);

  autoTable(doc, {
    startY: rosterStartY + 8,
    margin: { left: 36, right: 36, bottom: 36 },
    head: [
      [
        'Student ID',
        'Student Name',
        'Grade',
        'Classroom',
        'Term',
        'Khmer',
        'Math',
        'Science',
        'Social Studies',
        'Composite',
        'Growth',
        'Band',
      ],
    ],
    body: metrics.students.map((s) => [
      pdfSafeText(s.id),
      pdfSafeText(s.name),
      s.grade,
      pdfSafeText(s.classroom),
      pdfSafeText(s.latestTerm),
      s.latestKhmer !== null ? s.latestKhmer.toFixed(1) : '-',
      s.latestMath !== null ? s.latestMath.toFixed(1) : '-',
      s.latestScience !== null ? s.latestScience.toFixed(1) : '-',
      s.latestSocialStudies !== null ? s.latestSocialStudies.toFixed(1) : '-',
      `${s.latestComposite.toFixed(1)}%`,
      `${s.growthDelta >= 0 ? '+' : ''}${s.growthDelta.toFixed(1)}`,
      s.band,
    ]),
    theme: 'striped',
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [15, 23, 42],
    },
    didDrawPage: (data) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Page ${data.pageNumber}`,
        pageWidth - 36,
        pageHeight - 18,
        { align: 'right' }
      );
    },
  });

  doc.save('canopy-k5-academic-report.pdf');
}

export function downloadStudentPdf(student: EnrichedStudent): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(49, 46, 129);
  doc.rect(0, 0, pageWidth, 72, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`Student Progress Report: ${pdfSafeText(student.name)}`, 36, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(199, 210, 254);
  doc.text(
    `ID: ${pdfSafeText(student.id)}  |  ${student.grade}  |  ${pdfSafeText(student.classroom)}  |  MoEYS Khmer Curriculum`,
    36,
    50
  );

  autoTable(doc, {
    startY: 90,
    margin: { left: 36, right: 36 },
    head: [
      ['Latest Term', 'Composite Score', 'Mastery Band', 'Term Growth', 'Attendance'],
    ],
    body: [
      [
        pdfSafeText(student.latestTerm),
        `${student.latestComposite.toFixed(1)}%`,
        student.band,
        `${student.growthDelta >= 0 ? '+' : ''}${student.growthDelta.toFixed(1)} pts`,
        student.latestAttendance !== null
          ? `${student.latestAttendance.toFixed(0)}%`
          : '-',
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'center',
    },
    bodyStyles: {
      fontStyle: 'bold',
      fontSize: 10,
      halign: 'center',
      cellPadding: 8,
    },
  });

  const termStartY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 150) + 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 27, 75);
  doc.text('Term-by-Term Subject Breakdown', 36, termStartY);

  autoTable(doc, {
    startY: termStartY + 8,
    margin: { left: 36, right: 36 },
    head: [
      [
        'Reporting Term',
        'Khmer',
        'Math',
        'Science',
        'Social Studies',
        'Attendance',
        'Composite',
      ],
    ],
    body: student.records.map((rec) => {
      const comp = computeCompositeScore(rec);
      return [
        pdfSafeText(rec.term),
        rec.khmer !== null ? rec.khmer.toFixed(1) : '-',
        rec.math !== null ? rec.math.toFixed(1) : '-',
        rec.science !== null ? rec.science.toFixed(1) : '-',
        rec.socialStudies !== null ? rec.socialStudies.toFixed(1) : '-',
        rec.attendance !== null ? `${rec.attendance.toFixed(0)}%` : '-',
        comp !== null ? `${comp.toFixed(1)}%` : '-',
      ];
    }),
    theme: 'striped',
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [15, 23, 42],
    },
  });

  const safeSlug = pdfSafeText(`${student.id}-${student.name}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`${safeSlug || 'student'}-report.pdf`);
}

export function downloadSampleGradebookPdf(): void {
  const rows = parseCsvText(SAMPLE_SHEET_CSV);
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(30, 27, 75);
  doc.text('Canopy K-5 Sample Student Gradebook (MoEYS Khmer Curriculum)', 32, 30);

  autoTable(doc, {
    startY: 44,
    margin: { left: 32, right: 32 },
    head: [rows[0]],
    body: rows.slice(1),
    theme: 'grid',
    headStyles: {
      fillColor: [49, 46, 129],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [15, 23, 42],
    },
  });

  doc.save('canopy-k5-sample-gradebook.pdf');
}

export interface PrincipalReportSections {
  executiveHighlights: boolean;
  subjectAnalysis: boolean;
  classroomBreakdown: boolean;
  recognitionAndIntervention: boolean;
  fullRoster: boolean;
}

export function downloadPrincipalSummaryPdf(params: {
  schoolName: string;
  principalName: string;
  academicYear: string;
  datasetTitle: string;
  scopeLabel: string;
  termLabel: string;
  filterSummary: string;
  principalNotes?: string;
  metrics: DashboardMetrics;
  summary?: PrincipalReportSummary;
  sections?: PrincipalReportSections;
}): void {
  const {
    schoolName,
    principalName,
    academicYear,
    datasetTitle,
    scopeLabel,
    termLabel,
    filterSummary,
    principalNotes = '',
    metrics,
    summary = buildPrincipalReportSummary(metrics),
    sections = {
      executiveHighlights: true,
      subjectAnalysis: true,
      classroomBreakdown: true,
      recognitionAndIntervention: true,
      fullRoster: true,
    },
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;
  const generatedAt = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const getLastFinalY = (fallback: number) =>
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? fallback);

  const ensureSpace = (currentY: number, neededHeight: number): number => {
    if (currentY + neededHeight > pageHeight - 54) {
      doc.addPage();
      return 44;
    }
    return currentY;
  };

  const drawSectionHeading = (title: string, y: number): number => {
    const safeY = ensureSpace(y, 44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 27, 75);
    doc.text(pdfSafeText(title), marginX, safeY);
    doc.setDrawColor(199, 210, 254);
    doc.setLineWidth(0.75);
    doc.line(marginX, safeY + 4, pageWidth - marginX, safeY + 4);
    return safeY + 14;
  };

  // Executive Indigo Banner
  doc.setFillColor(30, 27, 75); // indigo-950
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFillColor(245, 158, 11); // amber-500 accent bar
  doc.rect(0, 88, pageWidth, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Principal Executive Academic Summary', marginX, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(199, 210, 254);
  doc.text(
    `${pdfSafeText(schoolName)}  |  MoEYS Khmer General Curriculum  |  ${pdfSafeText(academicYear)}`,
    marginX,
    49
  );
  doc.setFontSize(8.5);
  doc.text(
    `Scope: ${pdfSafeText(scopeLabel)}  |  Term: ${pdfSafeText(termLabel)}  |  Active Roster: ${summary.totalStudents} students  |  Generated: ${generatedAt}`,
    marginX,
    66
  );

  // Metadata Ribbon
  let cursorY = 104;
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    body: [
      [
        `Dataset: ${pdfSafeText(datasetTitle)}`,
        `Prepared For: ${pdfSafeText(principalName || 'School Principal')}`,
        `Filters: ${pdfSafeText(filterSummary)}`,
      ],
    ],
    theme: 'plain',
    styles: {
      fontSize: 8.5,
      textColor: [51, 65, 85],
      fillColor: [248, 250, 252],
      cellPadding: 6,
    },
  });
  cursorY = getLastFinalY(cursorY + 26) + 12;

  // Executive KPI Scorecard
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [
      [
        'Active Roster',
        'Mean Composite',
        'Proficient / Exceeding',
        'Term Growth',
        'Mean Attendance',
        'Needs Support',
      ],
    ],
    body: [
      [
        String(summary.totalStudents),
        summary.totalStudents > 0 ? `${summary.meanComposite.toFixed(1)}%` : '-',
        `${summary.proficiencyRate.toFixed(1)}%`,
        summary.totalStudents > 0
          ? `${summary.meanGrowthDelta >= 0 ? '+' : ''}${summary.meanGrowthDelta.toFixed(1)} pts`
          : '-',
        summary.meanAttendance !== null
          ? `${summary.meanAttendance.toFixed(1)}%`
          : '-',
        String(summary.supportNeededCount),
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [67, 56, 202],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
    },
    bodyStyles: {
      fontStyle: 'bold',
      fontSize: 10,
      textColor: [15, 23, 42],
      halign: 'center',
      cellPadding: 7,
    },
  });
  cursorY = getLastFinalY(cursorY + 50) + 18;

  // Section 1: Executive Highlights & Band Distribution
  if (sections.executiveHighlights) {
    cursorY = drawSectionHeading('1. Executive Insights & Mastery Band Overview', cursorY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);

    for (const bullet of summary.executiveHighlights) {
      const wrapped = doc.splitTextToSize(`• ${pdfSafeText(bullet)}`, contentWidth);
      const blockHeight = wrapped.length * 12 + 4;
      cursorY = ensureSpace(cursorY, blockHeight);
      doc.text(wrapped, marginX, cursorY);
      cursorY += blockHeight;
    }

    if (principalNotes.trim()) {
      const noteLines = doc.splitTextToSize(
        `Principal Notes: ${pdfSafeText(principalNotes)}`,
        contentWidth - 16
      );
      const boxHeight = noteLines.length * 12 + 14;
      cursorY = ensureSpace(cursorY + 4, boxHeight);
      doc.setFillColor(238, 242, 255);
      doc.setDrawColor(165, 180, 252);
      doc.roundedRect(marginX, cursorY, contentWidth, boxHeight, 4, 4, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(49, 46, 129);
      doc.text(noteLines, marginX + 8, cursorY + 13);
      cursorY += boxHeight + 10;
    } else {
      cursorY += 6;
    }

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Mastery Band', 'Threshold', 'Students', 'Share of Roster']],
      body: summary.bandDistribution.map((b) => {
        const threshold =
          b.band === 'Exceeding'
            ? '88 - 100%'
            : b.band === 'Proficient'
              ? '75 - 87.9%'
              : b.band === 'Developing'
                ? '62 - 74.9%'
                : '< 62%';
        return [b.band, threshold, String(b.count), `${b.percentage.toFixed(1)}%`];
      }),
      theme: 'striped',
      headStyles: {
        fillColor: [49, 46, 129],
        textColor: [255, 255, 255],
        fontSize: 8.5,
      },
      bodyStyles: { fontSize: 8.5, textColor: [15, 23, 42] },
    });
    cursorY = getLastFinalY(cursorY + 70) + 18;
  }

  // Section 2: MoEYS Subject Mastery Analysis
  if (sections.subjectAnalysis) {
    cursorY = drawSectionHeading('2. MoEYS Subject Mastery Analysis', cursorY);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Subject Area',
          'Evaluated',
          'Mean Score',
          'Min Score',
          'Max Score',
          'Proficient (>=75%)',
          'Status',
        ],
      ],
      body: summary.subjectBreakdown.map((subj) => [
        subj.label,
        String(subj.evaluatedCount),
        subj.mean !== null ? `${subj.mean.toFixed(1)}%` : '-',
        subj.min !== null ? `${subj.min.toFixed(1)}%` : '-',
        subj.max !== null ? `${subj.max.toFixed(1)}%` : '-',
        subj.evaluatedCount > 0
          ? `${subj.proficientCount}/${subj.evaluatedCount} (${subj.proficientPct.toFixed(0)}%)`
          : '-',
        subj.status,
      ]),
      theme: 'striped',
      headStyles: {
        fillColor: [37, 99, 235],
        textColor: [255, 255, 255],
        fontSize: 8.5,
      },
      bodyStyles: { fontSize: 8.5, textColor: [15, 23, 42] },
    });
    cursorY = getLastFinalY(cursorY + 80) + 18;
  }

  // Section 3: Classroom & Grade Cohort Breakdown
  if (sections.classroomBreakdown && summary.classroomBreakdown.length > 0) {
    cursorY = drawSectionHeading('3. Classroom & Grade Cohort Breakdown', cursorY);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Classroom / Teacher',
          'Grade(s)',
          'Students',
          'Mean Composite',
          'Proficient %',
          'Mean Growth',
          'Attendance',
          'Needs Support',
        ],
      ],
      body: summary.classroomBreakdown.map((room) => [
        pdfSafeText(room.classroom),
        pdfSafeText(room.grades),
        String(room.studentCount),
        `${room.meanComposite.toFixed(1)}%`,
        `${room.proficientPct.toFixed(0)}%`,
        `${room.meanGrowth >= 0 ? '+' : ''}${room.meanGrowth.toFixed(1)}`,
        room.meanAttendance !== null ? `${room.meanAttendance.toFixed(1)}%` : '-',
        String(room.supportCount),
      ]),
      theme: 'striped',
      headStyles: {
        fillColor: [5, 150, 105],
        textColor: [255, 255, 255],
        fontSize: 8,
      },
      bodyStyles: { fontSize: 8, textColor: [15, 23, 42] },
    });
    cursorY = getLastFinalY(cursorY + 80) + 18;
  }

  // Section 4: Top Achievers & Intervention Priority Watchlist
  if (sections.recognitionAndIntervention) {
    cursorY = drawSectionHeading(
      '4. Academic Recognition & Intervention Watchlist',
      cursorY
    );

    if (summary.topPerformers.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(6, 95, 70);
      doc.text('Top Performing Students (Active Roster)', marginX, cursorY);
      cursorY += 6;

      autoTable(doc, {
        startY: cursorY,
        margin: { left: marginX, right: marginX },
        head: [['Student ID', 'Student Name', 'Grade', 'Classroom', 'Composite', 'Growth']],
        body: summary.topPerformers.map((s) => [
          pdfSafeText(s.id),
          pdfSafeText(s.name),
          s.grade,
          pdfSafeText(s.classroom),
          `${s.composite.toFixed(1)}%`,
          `${s.growthDelta >= 0 ? '+' : ''}${s.growthDelta.toFixed(1)}`,
        ]),
        theme: 'striped',
        headStyles: {
          fillColor: [5, 150, 105],
          textColor: [255, 255, 255],
          fontSize: 8,
        },
        bodyStyles: { fontSize: 8, textColor: [15, 23, 42] },
      });
      cursorY = getLastFinalY(cursorY + 60) + 14;
    }

    if (summary.interventionList.length > 0) {
      cursorY = ensureSpace(cursorY, 64);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(190, 18, 60);
      doc.text(
        'Students Recommended for Targeted Academic Support (<75%)',
        marginX,
        cursorY
      );
      cursorY += 6;

      autoTable(doc, {
        startY: cursorY,
        margin: { left: marginX, right: marginX },
        head: [
          [
            'Student ID',
            'Student Name',
            'Grade',
            'Classroom',
            'Band',
            'Composite',
            'Attendance',
            'Priority Focus Area',
          ],
        ],
        body: summary.interventionList.map((s) => [
          pdfSafeText(s.id),
          pdfSafeText(s.name),
          s.grade,
          pdfSafeText(s.classroom),
          s.band,
          `${s.composite.toFixed(1)}%`,
          s.attendance !== null ? `${s.attendance.toFixed(0)}%` : '-',
          pdfSafeText(s.focusSubject),
        ]),
        theme: 'striped',
        headStyles: {
          fillColor: [225, 29, 72],
          textColor: [255, 255, 255],
          fontSize: 8,
        },
        bodyStyles: { fontSize: 8, textColor: [15, 23, 42] },
      });
      cursorY = getLastFinalY(cursorY + 60) + 18;
    }
  }

  // Section 5: Active Class Student Performance Roster
  if (sections.fullRoster && summary.sortedRoster.length > 0) {
    cursorY = drawSectionHeading('5. Active Class Student Performance Roster', cursorY);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, bottom: 48 },
      head: [
        [
          'ID',
          'Student Name',
          'Grade',
          'Classroom',
          'Khmer',
          'Math',
          'Science',
          'Social',
          'Composite',
          'Growth',
          'Band',
        ],
      ],
      body: summary.sortedRoster.map((s) => [
        pdfSafeText(s.id),
        pdfSafeText(s.name),
        s.grade,
        pdfSafeText(s.classroom),
        s.latestKhmer !== null ? s.latestKhmer.toFixed(1) : '-',
        s.latestMath !== null ? s.latestMath.toFixed(1) : '-',
        s.latestScience !== null ? s.latestScience.toFixed(1) : '-',
        s.latestSocialStudies !== null ? s.latestSocialStudies.toFixed(1) : '-',
        `${s.latestComposite.toFixed(1)}%`,
        `${s.growthDelta >= 0 ? '+' : ''}${s.growthDelta.toFixed(1)}`,
        s.band,
      ]),
      theme: 'striped',
      headStyles: {
        fillColor: [49, 46, 129],
        textColor: [255, 255, 255],
        fontSize: 7.5,
      },
      bodyStyles: { fontSize: 7.5, textColor: [15, 23, 42] },
    });
    cursorY = getLastFinalY(cursorY + 80) + 22;
  }

  // Principal Sign-Off Block
  cursorY = ensureSpace(cursorY, 64);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.75);
  doc.line(marginX, cursorY + 26, marginX + 200, cursorY + 26);
  doc.line(pageWidth - marginX - 200, cursorY + 26, pageWidth - marginX, cursorY + 26);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Prepared by Academic Coordinator / Teacher', marginX, cursorY + 38);
  doc.text(
    `Reviewed & Approved: ${pdfSafeText(principalName || 'School Principal')}`,
    pageWidth - marginX - 200,
    cursorY + 38
  );

  // Page X of Y Footers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `${pdfSafeText(schoolName)}  |  Principal Executive Summary (${pdfSafeText(scopeLabel)})`,
      marginX,
      pageHeight - 20
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 20, {
      align: 'right',
    });
  }

  const slug = pdfSafeText(scopeLabel)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`canopy-k5-principal-summary-${slug || 'roster'}.pdf`);
}


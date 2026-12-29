import { inferColumnMapping, parseCsvText } from './academicAnalytics';

export interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  page: number;
}

interface PdfLine {
  page: number;
  y: number;
  items: PdfTextItem[];
}

function normalizeCell(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function lineToCells(items: PdfTextItem[]): string[] {
  if (items.length === 0) return [];
  const sorted = [...items].sort((a, b) => a.x - b.x);

  const avgHeight =
    sorted.reduce((sum, item) => sum + (item.height > 0 ? item.height : 10), 0) /
    sorted.length;
  const colGapThreshold = Math.max(7, avgHeight * 0.72);

  const cells: string[] = [];
  let currentText = sorted[0].str;
  let currentRight =
    sorted[0].x + Math.max(sorted[0].width, sorted[0].str.length * 4);

  for (let i = 1; i < sorted.length; i++) {
    const item = sorted[i];
    const gap = item.x - currentRight;

    if (gap > colGapThreshold) {
      const cleaned = normalizeCell(currentText);
      if (cleaned) cells.push(cleaned);
      currentText = item.str;
    } else {
      const needsSpace =
        gap > 1.2 &&
        currentText.length > 0 &&
        !currentText.endsWith(' ') &&
        !item.str.startsWith(' ');
      currentText += (needsSpace ? ' ' : '') + item.str;
    }

    const estimatedRight = item.x + Math.max(item.width, item.str.length * 4);
    if (estimatedRight > currentRight) {
      currentRight = estimatedRight;
    }
  }

  const last = normalizeCell(currentText);
  if (last) cells.push(last);

  // If a single line actually contains tab or pipe-delimited cells, expand them
  if (cells.length === 1) {
    if (cells[0].includes('\t')) {
      return cells[0].split('\t').map(normalizeCell).filter(Boolean);
    }
    if (cells[0].includes('|')) {
      return cells[0].split('|').map(normalizeCell).filter(Boolean);
    }
  }

  return cells;
}

export function reconstructRowsFromPdfItems(items: PdfTextItem[]): string[][] {
  const nonEmpty = items.filter((item) => item.str && item.str.trim() !== '');
  if (nonEmpty.length === 0) return [];

  const sorted = [...nonEmpty].sort((a, b) => {
    if (a.page !== b.page) return a.page - b.page;
    if (Math.abs(b.y - a.y) > 4) return b.y - a.y;
    return a.x - b.x;
  });

  const lines: PdfLine[] = [];
  const yTolerance = 4.5;

  for (const item of sorted) {
    const lastLine = lines[lines.length - 1];
    if (
      lastLine &&
      lastLine.page === item.page &&
      Math.abs(lastLine.y - item.y) <= yTolerance
    ) {
      lastLine.items.push(item);
    } else {
      lines.push({ page: item.page, y: item.y, items: [item] });
    }
  }

  const rawRows = lines
    .map((line) => lineToCells(line.items))
    .filter((cells) => cells.length > 0);

  // Handle PDFs that are plain CSV text printed to PDF
  const singleColCommaLines = rawRows.filter(
    (row) => row.length === 1 && row[0].includes(',')
  );
  if (
    rawRows.length >= 2 &&
    singleColCommaLines.length >= Math.floor(rawRows.length * 0.6)
  ) {
    const csvRows = parseCsvText(rawRows.map((r) => r.join(',')).join('\n'));
    if (csvRows.length >= 2) {
      return selectBestTableFromPdfRows(csvRows);
    }
  }

  return selectBestTableFromPdfRows(rawRows);
}

export function selectBestTableFromPdfRows(rows: string[][]): string[][] {
  if (rows.length < 2) return rows;

  let bestHeaderIdx = -1;
  let bestScore = -1;

  for (let i = 0; i < rows.length - 1; i++) {
    const candidate = rows[i];
    if (candidate.length < 3) continue;

    const mapping = inferColumnMapping(candidate);
    let score = 0;
    if (mapping.name) score += 3;
    if (mapping.grade) score += 3;
    if (mapping.khmer) score += 2;
    if (mapping.math) score += 2;
    if (mapping.science) score += 2;
    if (mapping.socialStudies) score += 2;
    if (mapping.term) score += 1;
    if (mapping.id) score += 1;

    if (score > bestScore && mapping.name && (mapping.grade || score >= 6)) {
      bestScore = score;
      bestHeaderIdx = i;
    }
  }

  if (bestHeaderIdx === -1) {
    return rows.filter((r) => r.length >= 2);
  }

  const headerRow = rows[bestHeaderIdx];
  const headerSignature = headerRow.map((c) => c.toLowerCase()).join('|');

  const dataRows: string[][] = [];
  for (let i = bestHeaderIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length < 3) continue;
    const rowText = row.join(' ').toLowerCase();
    if (/^page\s+\d+(\s+of\s+\d+)?$/.test(rowText)) continue;
    const sig = row.map((c) => c.toLowerCase()).join('|');
    if (sig === headerSignature) continue;
    dataRows.push(row);
  }

  return [headerRow, ...dataRows];
}

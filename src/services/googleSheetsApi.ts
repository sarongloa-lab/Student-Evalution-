export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheets: SheetTabInfo[];
}

export async function fetchSpreadsheetMetadata(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetMetadata> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title,gridProperties)`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const message =
      errBody?.error?.message ||
      (res.status === 401
        ? 'Your Google session expired. Please sign in with Google again.'
        : res.status === 403 || res.status === 404
        ? 'Unable to access this spreadsheet. Verify the URL or sharing permissions.'
        : `Google Sheets API error (${res.status}).`);
    throw new Error(message);
  }

  const data = await res.json();
  const sheets: SheetTabInfo[] = Array.isArray(data.sheets)
    ? data.sheets.map((s: any) => ({
        sheetId: Number(s?.properties?.sheetId ?? 0),
        title: String(s?.properties?.title ?? 'Untitled'),
        rowCount: Number(s?.properties?.gridProperties?.rowCount ?? 0),
        columnCount: Number(s?.properties?.gridProperties?.columnCount ?? 0),
      }))
    : [];

  return {
    spreadsheetId: String(data.spreadsheetId || spreadsheetId),
    title: String(data?.properties?.title ?? 'Untitled Spreadsheet'),
    sheets,
  };
}

export async function fetchSheetValues(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string
): Promise<string[][]> {
  const escapedTitle = `'${sheetTitle.replace(/'/g, "''")}'`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(escapedTitle)}?majorDimension=ROWS`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message || `Failed to read tab "${sheetTitle}" (${res.status}).`
    );
  }

  const data = await res.json();
  const values: unknown[][] = Array.isArray(data.values) ? data.values : [];
  return values.map((row) =>
    Array.isArray(row) ? row.map((cell) => String(cell ?? '').trim()) : []
  );
}

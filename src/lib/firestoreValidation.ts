import { GRADE_LEVELS, GradeLevel, StudentRecord, TermRecord } from '../utils/academicAnalytics';

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export const MAX_ID_LENGTH = 128;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_DISPLAY_NAME_LENGTH = 120;
export const MAX_PHOTO_URL_LENGTH = 512;
export const MAX_DATASET_TITLE_LENGTH = 160;
export const MAX_SPREADSHEET_ID_LENGTH = 128;
export const MAX_SHEET_TITLE_LENGTH = 120;
export const MAX_DATASET_STUDENTS = 2000;
export const MAX_STUDENT_ID_LENGTH = 64;
export const MAX_STUDENT_NAME_LENGTH = 120;
export const MAX_CLASSROOM_LENGTH = 120;
export const MAX_TERM_LABEL_LENGTH = 64;
export const MAX_TERM_RECORDS = 12;

export type DatasetSourceType = 'google_sheet' | 'csv_paste' | 'sample';
export type DatasetStatus = 'active' | 'archived';

export interface TermRecordFirestore {
  term: string;
  termOrder: number;
  khmer: number | null;
  math: number | null;
  science: number | null;
  socialStudies: number | null;
  attendance: number | null;
}

export interface UserProfileDoc<TTime = unknown> {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  role: 'teacher';
  createdAt: TTime;
  updatedAt: TTime;
}

export interface AcademicDatasetDoc<TTime = unknown> {
  datasetId: string;
  ownerUid: string;
  title: string;
  sourceType: DatasetSourceType;
  spreadsheetId: string;
  sheetTitle: string;
  studentCount: number;
  status: DatasetStatus;
  createdAt: TTime;
  updatedAt: TTime;
}

export interface StudentRecordFirestoreDoc<TTime = unknown> {
  studentDocId: string;
  datasetId: string;
  ownerUid: string;
  studentId: string;
  name: string;
  grade: GradeLevel;
  classroom: string;
  records: TermRecordFirestore[];
  createdAt: TTime;
  updatedAt: TTime;
}

export function truncateString(value: string, maxLength: number, fallback = ''): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLength);
}

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, MAX_ID_LENGTH);
  if (cleaned && VALID_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}_${Date.now().toString(36)}`.slice(0, MAX_ID_LENGTH);
}

export function clampNumericScore(val: number | null | undefined): number | null {
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return null;
  }
  const clamped = Math.min(100, Math.max(0, val));
  return Math.round(clamped * 10) / 10;
}

export function sanitizeTermRecords(records: TermRecord[]): TermRecordFirestore[] {
  const sliced = records.slice(0, MAX_TERM_RECORDS);
  const sanitized = sliced.map((rec, idx) => ({
    term: truncateString(rec.term || `Term ${idx + 1}`, MAX_TERM_LABEL_LENGTH, `Term ${idx + 1}`),
    termOrder: Number.isFinite(rec.termOrder)
      ? Math.min(999999, Math.max(0, Math.round(rec.termOrder)))
      : idx + 1,
    khmer: clampNumericScore(rec.khmer),
    math: clampNumericScore(rec.math),
    science: clampNumericScore(rec.science),
    socialStudies: clampNumericScore(rec.socialStudies),
    attendance: clampNumericScore(rec.attendance),
  }));

  if (sanitized.length === 0) {
    return [
      {
        term: 'Mid-Semester I',
        termOrder: 1,
        khmer: 0,
        math: null,
        science: null,
        socialStudies: null,
        attendance: null,
      },
    ];
  }

  return sanitized;
}

export function buildStudentDocId(studentId: string, index: number): string {
  const prefix = sanitizeFirestoreId(studentId || `stu_${index + 1}`, `stu_${index + 1}`);
  const suffix = `_${index + 1}`;
  if (prefix.length + suffix.length <= MAX_ID_LENGTH) {
    return `${prefix}${suffix}`;
  }
  return `${prefix.slice(0, MAX_ID_LENGTH - suffix.length)}${suffix}`;
}

export function buildAcademicDatasetPayload<TTime>(params: {
  datasetId: string;
  ownerUid: string;
  title: string;
  sourceType: DatasetSourceType;
  spreadsheetId?: string;
  sheetTitle?: string;
  studentCount: number;
  status?: DatasetStatus;
  createdAt: TTime;
  updatedAt: TTime;
}): AcademicDatasetDoc<TTime> {
  return {
    datasetId: sanitizeFirestoreId(params.datasetId, 'ds'),
    ownerUid: sanitizeFirestoreId(params.ownerUid, 'user'),
    title: truncateString(params.title, MAX_DATASET_TITLE_LENGTH, 'Untitled Dataset'),
    sourceType: params.sourceType,
    spreadsheetId: truncateString(params.spreadsheetId ?? '', MAX_SPREADSHEET_ID_LENGTH, ''),
    sheetTitle: truncateString(params.sheetTitle ?? '', MAX_SHEET_TITLE_LENGTH, ''),
    studentCount: Math.min(MAX_DATASET_STUDENTS, Math.max(1, Math.round(params.studentCount))),
    status: params.status ?? 'active',
    createdAt: params.createdAt,
    updatedAt: params.updatedAt,
  };
}

export function buildStudentRecordPayload<TTime>(params: {
  studentDocId: string;
  datasetId: string;
  ownerUid: string;
  student: StudentRecord;
  createdAt: TTime;
  updatedAt: TTime;
}): StudentRecordFirestoreDoc<TTime> {
  const validGrade: GradeLevel = (GRADE_LEVELS as readonly string[]).includes(params.student.grade)
    ? params.student.grade
    : 'Grade 1';

  return {
    studentDocId: sanitizeFirestoreId(params.studentDocId, 'stu'),
    datasetId: sanitizeFirestoreId(params.datasetId, 'ds'),
    ownerUid: sanitizeFirestoreId(params.ownerUid, 'user'),
    studentId: truncateString(params.student.id, MAX_STUDENT_ID_LENGTH, 'STU-001'),
    name: truncateString(params.student.name, MAX_STUDENT_NAME_LENGTH, 'Student'),
    grade: validGrade,
    classroom: truncateString(params.student.classroom, MAX_CLASSROOM_LENGTH, `${validGrade} Classroom`),
    records: sanitizeTermRecords(params.student.records),
    createdAt: params.createdAt,
    updatedAt: params.updatedAt,
  };
}

export interface ValidationContext {
  authUid: string | null;
  emailVerified: boolean;
  pathUserId: string;
  pathDatasetId?: string;
  pathStudentDocId?: string;
  parentDatasetExists?: boolean;
  parentDatasetOwnerUid?: string;
  parentDatasetStatus?: DatasetStatus;
  existingDoc?: Record<string, unknown> | null;
  serverTimeToken?: unknown;
  operation: 'create' | 'update';
}

function hasExactKeys(obj: Record<string, unknown>, expectedKeys: string[]): boolean {
  const keys = Object.keys(obj);
  if (keys.length !== expectedKeys.length) return false;
  return expectedKeys.every((k) => keys.includes(k));
}

function isNonEmptyString(val: unknown, maxLen: number, minLen = 1): val is string {
  return typeof val === 'string' && val.length >= minLen && val.length <= maxLen;
}

export function validateFirestorePayload(
  entityType: 'UserProfile' | 'AcademicDataset' | 'StudentRecordDoc',
  payload: Record<string, unknown>,
  ctx: ValidationContext
): { ok: true } | { ok: false; reason: string } {
  if (!ctx.authUid) {
    return { ok: false, reason: 'PERMISSION_DENIED: unauthenticated' };
  }
  if (!ctx.emailVerified) {
    return { ok: false, reason: 'PERMISSION_DENIED: email_verified must be true' };
  }
  if (ctx.authUid !== ctx.pathUserId || !VALID_ID_REGEX.test(ctx.pathUserId)) {
    return { ok: false, reason: 'PERMISSION_DENIED: invalid or non-owner userId path' };
  }

  if (entityType === 'UserProfile') {
    const expected = ['uid', 'email', 'displayName', 'photoUrl', 'role', 'createdAt', 'updatedAt'];
    if (!hasExactKeys(payload, expected)) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid or shadow keys on UserProfile' };
    }
    if (!isNonEmptyString(payload.uid, MAX_ID_LENGTH) || !VALID_ID_REGEX.test(payload.uid)) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid uid' };
    }
    if (payload.uid !== ctx.pathUserId || payload.uid !== ctx.authUid) {
      return { ok: false, reason: 'PERMISSION_DENIED: uid spoofing' };
    }
    if (!isNonEmptyString(payload.email, MAX_EMAIL_LENGTH, 3)) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid email' };
    }
    if (!isNonEmptyString(payload.displayName, MAX_DISPLAY_NAME_LENGTH, 1)) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid displayName' };
    }
    if (typeof payload.photoUrl !== 'string' || payload.photoUrl.length > MAX_PHOTO_URL_LENGTH) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid photoUrl' };
    }
    if (payload.role !== 'teacher') {
      return { ok: false, reason: 'PERMISSION_DENIED: privilege escalation on role' };
    }
    if (ctx.operation === 'create') {
      if (payload.createdAt !== ctx.serverTimeToken || payload.updatedAt !== ctx.serverTimeToken) {
        return { ok: false, reason: 'PERMISSION_DENIED: timestamp forgery on create' };
      }
    } else if (ctx.existingDoc) {
      if (
        payload.uid !== ctx.existingDoc.uid ||
        payload.role !== ctx.existingDoc.role ||
        payload.createdAt !== ctx.existingDoc.createdAt ||
        payload.updatedAt !== ctx.serverTimeToken
      ) {
        return { ok: false, reason: 'PERMISSION_DENIED: immutable field mutation or timestamp forgery' };
      }
    }
    return { ok: true };
  }

  if (entityType === 'AcademicDataset') {
    const pathDatasetId = ctx.pathDatasetId ?? '';
    if (!VALID_ID_REGEX.test(pathDatasetId)) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid datasetId path' };
    }
    const expected = [
      'datasetId',
      'ownerUid',
      'title',
      'sourceType',
      'spreadsheetId',
      'sheetTitle',
      'studentCount',
      'status',
      'createdAt',
      'updatedAt',
    ];
    if (!hasExactKeys(payload, expected)) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid or shadow keys on AcademicDataset' };
    }
    if (payload.datasetId !== pathDatasetId || payload.ownerUid !== ctx.authUid) {
      return { ok: false, reason: 'PERMISSION_DENIED: datasetId or ownerUid mismatch' };
    }
    if (!isNonEmptyString(payload.title, MAX_DATASET_TITLE_LENGTH, 1)) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid dataset title length' };
    }
    if (!['google_sheet', 'csv_paste', 'sample'].includes(String(payload.sourceType))) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid sourceType' };
    }
    if (typeof payload.spreadsheetId !== 'string' || payload.spreadsheetId.length > MAX_SPREADSHEET_ID_LENGTH) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid spreadsheetId' };
    }
    if (typeof payload.sheetTitle !== 'string' || payload.sheetTitle.length > MAX_SHEET_TITLE_LENGTH) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid sheetTitle' };
    }
    if (
      typeof payload.studentCount !== 'number' ||
      !Number.isInteger(payload.studentCount) ||
      payload.studentCount < 1 ||
      payload.studentCount > MAX_DATASET_STUDENTS
    ) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid studentCount' };
    }
    if (!['active', 'archived'].includes(String(payload.status))) {
      return { ok: false, reason: 'PERMISSION_DENIED: invalid status' };
    }
    if (ctx.operation === 'create') {
      if (payload.status !== 'active') {
        return { ok: false, reason: 'PERMISSION_DENIED: new dataset must be active' };
      }
      if (payload.createdAt !== ctx.serverTimeToken || payload.updatedAt !== ctx.serverTimeToken) {
        return { ok: false, reason: 'PERMISSION_DENIED: client timestamp forgery' };
      }
    } else if (ctx.existingDoc) {
      if (ctx.existingDoc.status === 'archived') {
        return { ok: false, reason: 'PERMISSION_DENIED: archived dataset is terminal and locked' };
      }
      if (
        payload.datasetId !== ctx.existingDoc.datasetId ||
        payload.ownerUid !== ctx.existingDoc.ownerUid ||
        payload.createdAt !== ctx.existingDoc.createdAt ||
        payload.updatedAt !== ctx.serverTimeToken
      ) {
        return { ok: false, reason: 'PERMISSION_DENIED: immutable field mutation or timestamp forgery' };
      }
    }
    return { ok: true };
  }

  // StudentRecordDoc
  const pathDatasetId = ctx.pathDatasetId ?? '';
  const pathStudentDocId = ctx.pathStudentDocId ?? '';
  if (!VALID_ID_REGEX.test(pathDatasetId) || !VALID_ID_REGEX.test(pathStudentDocId)) {
    return { ok: false, reason: 'PERMISSION_DENIED: invalid path ID' };
  }
  if (!ctx.parentDatasetExists || ctx.parentDatasetOwnerUid !== ctx.authUid || ctx.parentDatasetStatus !== 'active') {
    return { ok: false, reason: 'PERMISSION_DENIED: Master Gate parent dataset missing or inactive' };
  }
  const expected = [
    'studentDocId',
    'datasetId',
    'ownerUid',
    'studentId',
    'name',
    'grade',
    'classroom',
    'records',
    'createdAt',
    'updatedAt',
  ];
  if (!hasExactKeys(payload, expected)) {
    return { ok: false, reason: 'PERMISSION_DENIED: invalid or shadow keys on StudentRecordDoc' };
  }
  if (
    payload.studentDocId !== pathStudentDocId ||
    payload.datasetId !== pathDatasetId ||
    payload.ownerUid !== ctx.authUid
  ) {
    return { ok: false, reason: 'PERMISSION_DENIED: identity/tenant mismatch on StudentRecordDoc' };
  }
  if (!isNonEmptyString(payload.studentId, MAX_STUDENT_ID_LENGTH, 1)) {
    return { ok: false, reason: 'PERMISSION_DENIED: invalid studentId' };
  }
  if (!isNonEmptyString(payload.name, MAX_STUDENT_NAME_LENGTH, 1)) {
    return { ok: false, reason: 'PERMISSION_DENIED: invalid student name' };
  }
  if (!(GRADE_LEVELS as readonly string[]).includes(String(payload.grade))) {
    return { ok: false, reason: 'PERMISSION_DENIED: invalid grade' };
  }
  if (!isNonEmptyString(payload.classroom, MAX_CLASSROOM_LENGTH, 1)) {
    return { ok: false, reason: 'PERMISSION_DENIED: invalid classroom' };
  }
  if (!Array.isArray(payload.records) || payload.records.length < 1 || payload.records.length > MAX_TERM_RECORDS) {
    return { ok: false, reason: 'PERMISSION_DENIED: records array must have 1..12 entries' };
  }
  const first = payload.records[0];
  if (!first || typeof first !== 'object' || Array.isArray(first)) {
    return { ok: false, reason: 'PERMISSION_DENIED: records[0] must be a map' };
  }
  const recKeys = ['term', 'termOrder', 'khmer', 'math', 'science', 'socialStudies', 'attendance'];
  if (!hasExactKeys(first as Record<string, unknown>, recKeys)) {
    return { ok: false, reason: 'PERMISSION_DENIED: records[0] has invalid or shadow keys' };
  }
  if (ctx.operation === 'create') {
    if (payload.createdAt !== ctx.serverTimeToken || payload.updatedAt !== ctx.serverTimeToken) {
      return { ok: false, reason: 'PERMISSION_DENIED: timestamp forgery' };
    }
  } else if (ctx.existingDoc) {
    if (
      payload.studentDocId !== ctx.existingDoc.studentDocId ||
      payload.datasetId !== ctx.existingDoc.datasetId ||
      payload.ownerUid !== ctx.existingDoc.ownerUid ||
      payload.createdAt !== ctx.existingDoc.createdAt ||
      payload.updatedAt !== ctx.serverTimeToken
    ) {
      return { ok: false, reason: 'PERMISSION_DENIED: immutable field mutation' };
    }
  }
  return { ok: true };
}

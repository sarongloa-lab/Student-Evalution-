import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildAcademicDatasetPayload,
  buildStudentDocId,
  buildStudentRecordPayload,
  DatasetSourceType,
  DatasetStatus,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_PHOTO_URL_LENGTH,
  sanitizeFirestoreId,
  truncateString,
  UserProfileDoc,
} from '../lib/firestoreValidation';
import { StudentRecord } from '../utils/academicAnalytics';

export interface SavedDatasetSummary {
  datasetId: string;
  title: string;
  sourceType: DatasetSourceType;
  spreadsheetId: string;
  sheetTitle: string;
  studentCount: number;
  status: DatasetStatus;
  updatedAtMillis: number;
}

function timestampToMillis(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function upsertUserProfile(user: User): Promise<void> {
  const uid = sanitizeFirestoreId(user.uid, 'user');
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  const email = truncateString(
    user.email || 'educator@school.local',
    MAX_EMAIL_LENGTH,
    'educator@school.local'
  );
  const displayName = truncateString(
    user.displayName || email.split('@')[0] || 'Educator',
    MAX_DISPLAY_NAME_LENGTH,
    'Educator'
  );
  const photoUrl = truncateString(user.photoURL || '', MAX_PHOTO_URL_LENGTH, '');

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!existingSnap.exists()) {
    const profilePayload: UserProfileDoc<ReturnType<typeof serverTimestamp>> = {
      uid,
      email,
      displayName,
      photoUrl,
      role: 'teacher',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(userRef, profilePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
    return;
  }

  const prev = existingSnap.data();
  if (
    prev.email === email &&
    prev.displayName === displayName &&
    prev.photoUrl === photoUrl
  ) {
    return;
  }

  try {
    await updateDoc(userRef, {
      email,
      displayName,
      photoUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function loadUserDatasets(
  uid: string
): Promise<SavedDatasetSummary[]> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const path = `users/${safeUid}/datasets`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'datasets'),
      where('ownerUid', '==', safeUid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: SavedDatasetSummary[] = snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        datasetId: String(data.datasetId || docSnap.id),
        title: String(data.title || 'Untitled Dataset'),
        sourceType: (data.sourceType as DatasetSourceType) || 'csv_paste',
        spreadsheetId: String(data.spreadsheetId || ''),
        sheetTitle: String(data.sheetTitle || ''),
        studentCount: Number(data.studentCount || 0),
        status: (data.status as DatasetStatus) || 'active',
        updatedAtMillis: timestampToMillis(data.updatedAt),
      };
    });
    return items.sort((a, b) => b.updatedAtMillis - a.updatedAtMillis);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadDatasetStudents(
  uid: string,
  datasetId: string
): Promise<StudentRecord[]> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeDatasetId = sanitizeFirestoreId(datasetId, 'ds');
  const path = `users/${safeUid}/datasets/${safeDatasetId}/students`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'datasets', safeDatasetId, 'students'),
      where('ownerUid', '==', safeUid),
      limit(2000)
    );
    const snap = await getDocs(q);
    const students: StudentRecord[] = snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: String(data.studentId || docSnap.id),
        name: String(data.name || 'Student'),
        grade: data.grade,
        classroom: String(data.classroom || ''),
        records: Array.isArray(data.records) ? data.records : [],
      };
    });
    return students.sort((a, b) => a.id.localeCompare(b.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDatasetToFirestore(params: {
  user: User;
  datasetId?: string;
  title: string;
  sourceType: DatasetSourceType;
  spreadsheetId?: string;
  sheetTitle?: string;
  students: StudentRecord[];
}): Promise<SavedDatasetSummary> {
  if (params.students.length === 0) {
    throw new Error('Cannot save an empty dataset.');
  }

  await upsertUserProfile(params.user);

  const safeUid = sanitizeFirestoreId(params.user.uid, 'user');
  const safeDatasetId = params.datasetId
    ? sanitizeFirestoreId(params.datasetId, 'ds')
    : `ds_${Date.now().toString(36)}`;
  const datasetPath = `users/${safeUid}/datasets/${safeDatasetId}`;
  const datasetRef = doc(db, 'users', safeUid, 'datasets', safeDatasetId);
  const studentsColRef = collection(
    db,
    'users',
    safeUid,
    'datasets',
    safeDatasetId,
    'students'
  );

  let isUpdate = false;
  if (params.datasetId) {
    try {
      const existingDatasetSnap = await getDoc(datasetRef);
      isUpdate = existingDatasetSnap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, datasetPath);
    }
  }
  const cappedStudents = params.students.slice(0, 2000);

  const headerPayload = buildAcademicDatasetPayload({
    datasetId: safeDatasetId,
    ownerUid: safeUid,
    title: params.title,
    sourceType: params.sourceType,
    spreadsheetId: params.spreadsheetId ?? '',
    sheetTitle: params.sheetTitle ?? '',
    studentCount: cappedStudents.length,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const existingStudentIds = new Set<string>();
  if (isUpdate) {
    const studentsPath = `${datasetPath}/students`;
    try {
      const existingStudentsSnap = await getDocs(
        query(studentsColRef, where('ownerUid', '==', safeUid), limit(2000))
      );
      for (const sDoc of existingStudentsSnap.docs) {
        existingStudentIds.add(sDoc.id);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, studentsPath);
    }
  }

  const targetStudentIds = new Set<string>();
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  if (isUpdate) {
    ops.push((batch) =>
      batch.update(datasetRef, {
        title: headerPayload.title,
        sourceType: headerPayload.sourceType,
        spreadsheetId: headerPayload.spreadsheetId,
        sheetTitle: headerPayload.sheetTitle,
        studentCount: headerPayload.studentCount,
        updatedAt: serverTimestamp(),
      })
    );
  } else {
    ops.push((batch) => batch.set(datasetRef, headerPayload));
  }

  cappedStudents.forEach((student, idx) => {
    const studentDocId = buildStudentDocId(student.id, idx);
    targetStudentIds.add(studentDocId);
    const studentRef = doc(studentsColRef, studentDocId);
    const payload = buildStudentRecordPayload({
      studentDocId,
      datasetId: safeDatasetId,
      ownerUid: safeUid,
      student,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (existingStudentIds.has(studentDocId)) {
      ops.push((batch) =>
        batch.update(studentRef, {
          studentId: payload.studentId,
          name: payload.name,
          grade: payload.grade,
          classroom: payload.classroom,
          records: payload.records,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      ops.push((batch) => batch.set(studentRef, payload));
    }
  });

  if (isUpdate) {
    for (const staleId of existingStudentIds) {
      if (!targetStudentIds.has(staleId)) {
        const staleRef = doc(studentsColRef, staleId);
        ops.push((batch) => batch.delete(staleRef));
      }
    }
  }

  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const applyOp of chunk) {
      applyOp(batch);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, datasetPath);
    }
  }

  return {
    datasetId: safeDatasetId,
    title: headerPayload.title,
    sourceType: headerPayload.sourceType,
    spreadsheetId: headerPayload.spreadsheetId,
    sheetTitle: headerPayload.sheetTitle,
    studentCount: headerPayload.studentCount,
    status: 'active',
    updatedAtMillis: Date.now(),
  };
}

export async function deleteDatasetFromFirestore(
  uid: string,
  datasetId: string
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeDatasetId = sanitizeFirestoreId(datasetId, 'ds');
  const datasetPath = `users/${safeUid}/datasets/${safeDatasetId}`;
  const studentsPath = `${datasetPath}/students`;
  const datasetRef = doc(db, 'users', safeUid, 'datasets', safeDatasetId);
  const studentsColRef = collection(
    db,
    'users',
    safeUid,
    'datasets',
    safeDatasetId,
    'students'
  );

  let studentDocs;
  try {
    studentDocs = await getDocs(
      query(studentsColRef, where('ownerUid', '==', safeUid), limit(2000))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, studentsPath);
  }

  const deleteRefs = studentDocs.docs.map((d) => d.ref);
  deleteRefs.push(datasetRef);

  const CHUNK_SIZE = 400;
  for (let i = 0; i < deleteRefs.length; i += CHUNK_SIZE) {
    const chunk = deleteRefs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, datasetPath);
    }
  }
}

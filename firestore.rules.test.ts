import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildAcademicDatasetPayload,
  buildStudentRecordPayload,
  validateFirestorePayload,
} from './src/lib/firestoreValidation';

const SERVER_TIME = Symbol('serverTimestamp');

test('firestore.rules enforces default-deny first, verified emails, Master Gate, and no open reads/writes', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  assert.ok(rules.includes("rules_version = '2';"));
  const defaultDenyIdx = rules.indexOf('match /{document=**}');
  const usersIdx = rules.indexOf('match /users/{userId}');
  assert.ok(defaultDenyIdx !== -1 && usersIdx !== -1 && defaultDenyIdx < usersIdx);
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  assert.ok(rules.includes('isValidUserProfile(incoming(), userId)'));
  assert.ok(rules.includes('isValidAcademicDataset(incoming(), userId, datasetId)'));
  assert.ok(rules.includes('isValidStudentRecord(incoming(), userId, datasetId, studentDocId)'));
  assert.ok(rules.includes('existsAfter(/databases/$(database)/documents/users/$(userId)/datasets/$(datasetId))'));
  assert.ok(rules.includes("existing().status != 'archived'"));
  assert.ok(!rules.includes('allow read: if true'));
  assert.ok(!rules.includes('allow write: if true'));
  assert.ok(!rules.includes('allow list: if isSignedIn();'));
});

test('Dirty Dozen Payloads: all 12 adversarial payloads are rejected with PERMISSION_DENIED', () => {
  const validDataset = buildAcademicDatasetPayload({
    datasetId: 'ds_2026_1',
    ownerUid: 'teacher_123',
    title: 'SY 2025-26 Term 1',
    sourceType: 'google_sheet',
    spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
    sheetTitle: 'Sheet1',
    studentCount: 35,
    createdAt: SERVER_TIME,
    updatedAt: SERVER_TIME,
  }) as unknown as Record<string, unknown>;

  const validStudent = buildStudentRecordPayload({
    studentDocId: 'KH_401_1',
    datasetId: 'ds_2026_1',
    ownerUid: 'teacher_123',
    student: {
      id: 'KH-401',
      name: 'Sokha Mean',
      grade: 'K4',
      classroom: 'K4-A',
      records: [
        {
          term: 'Mid-Semester I',
          termOrder: 1,
          khmer: 85,
          math: 88,
          science: 82,
          socialStudies: 84,
          attendance: 97,
        },
      ],
    },
    createdAt: SERVER_TIME,
    updatedAt: SERVER_TIME,
  }) as unknown as Record<string, unknown>;

  // Control: valid payloads pass
  assert.equal(
    validateFirestorePayload('AcademicDataset', validDataset, {
      authUid: 'teacher_123',
      emailVerified: true,
      pathUserId: 'teacher_123',
      pathDatasetId: 'ds_2026_1',
      serverTimeToken: SERVER_TIME,
      operation: 'create',
    }).ok,
    true
  );

  // 1. Identity Spoofing (Profile Hijack)
  assert.equal(
    validateFirestorePayload(
      'UserProfile',
      {
        uid: 'victim_uid',
        email: 'attacker@school.edu.kh',
        displayName: 'Attacker',
        photoUrl: '',
        role: 'teacher',
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
      {
        authUid: 'attacker_uid',
        emailVerified: true,
        pathUserId: 'victim_uid',
        serverTimeToken: SERVER_TIME,
        operation: 'create',
      }
    ).ok,
    false
  );

  // 2. Self-Assigned Privilege Escalation
  assert.equal(
    validateFirestorePayload(
      'UserProfile',
      {
        uid: 'attacker_uid',
        email: 'attacker@school.edu.kh',
        displayName: 'Attacker',
        photoUrl: '',
        role: 'admin',
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
      {
        authUid: 'attacker_uid',
        emailVerified: true,
        pathUserId: 'attacker_uid',
        serverTimeToken: SERVER_TIME,
        operation: 'create',
      }
    ).ok,
    false
  );

  // 3. Unverified Email Bypass
  assert.equal(
    validateFirestorePayload('AcademicDataset', validDataset, {
      authUid: 'teacher_123',
      emailVerified: false,
      pathUserId: 'teacher_123',
      pathDatasetId: 'ds_2026_1',
      serverTimeToken: SERVER_TIME,
      operation: 'create',
    }).ok,
    false
  );

  // 4. Shadow / Ghost Field Injection
  assert.equal(
    validateFirestorePayload(
      'AcademicDataset',
      { ...validDataset, isVerified: true },
      {
        authUid: 'teacher_123',
        emailVerified: true,
        pathUserId: 'teacher_123',
        pathDatasetId: 'ds_2026_1',
        serverTimeToken: SERVER_TIME,
        operation: 'create',
      }
    ).ok,
    false
  );

  // 5. Orphaned Subcollection Write
  assert.equal(
    validateFirestorePayload('StudentRecordDoc', validStudent, {
      authUid: 'teacher_123',
      emailVerified: true,
      pathUserId: 'teacher_123',
      pathDatasetId: 'ds_2026_1',
      pathStudentDocId: 'KH_401_1',
      parentDatasetExists: false,
      serverTimeToken: SERVER_TIME,
      operation: 'create',
    }).ok,
    false
  );

  // 6. Cross-Tenant Dataset Spoofing
  assert.equal(
    validateFirestorePayload(
      'StudentRecordDoc',
      { ...validStudent, ownerUid: 'victim_uid' },
      {
        authUid: 'teacher_123',
        emailVerified: true,
        pathUserId: 'teacher_123',
        pathDatasetId: 'ds_2026_1',
        pathStudentDocId: 'KH_401_1',
        parentDatasetExists: true,
        parentDatasetOwnerUid: 'teacher_123',
        parentDatasetStatus: 'active',
        serverTimeToken: SERVER_TIME,
        operation: 'create',
      }
    ).ok,
    false
  );

  // 7. ID Poisoning (Invalid characters / oversized ID)
  assert.equal(
    validateFirestorePayload('AcademicDataset', validDataset, {
      authUid: 'teacher_123',
      emailVerified: true,
      pathUserId: 'teacher_123',
      pathDatasetId: 'ds..$bad!',
      serverTimeToken: SERVER_TIME,
      operation: 'create',
    }).ok,
    false
  );

  // 8. Denial-of-Wallet String Exhaustion
  assert.equal(
    validateFirestorePayload(
      'AcademicDataset',
      { ...validDataset, title: 'A'.repeat(5000) },
      {
        authUid: 'teacher_123',
        emailVerified: true,
        pathUserId: 'teacher_123',
        pathDatasetId: 'ds_2026_1',
        serverTimeToken: SERVER_TIME,
        operation: 'create',
      }
    ).ok,
    false
  );

  // 9. Client Timestamp Forgery
  assert.equal(
    validateFirestorePayload(
      'AcademicDataset',
      { ...validDataset, createdAt: '2020-01-01T00:00:00Z' },
      {
        authUid: 'teacher_123',
        emailVerified: true,
        pathUserId: 'teacher_123',
        pathDatasetId: 'ds_2026_1',
        serverTimeToken: SERVER_TIME,
        operation: 'create',
      }
    ).ok,
    false
  );

  // 10. Immutable Field Mutation
  assert.equal(
    validateFirestorePayload(
      'AcademicDataset',
      { ...validDataset, ownerUid: 'someone_else' },
      {
        authUid: 'teacher_123',
        emailVerified: true,
        pathUserId: 'teacher_123',
        pathDatasetId: 'ds_2026_1',
        existingDoc: { ...validDataset },
        serverTimeToken: SERVER_TIME,
        operation: 'update',
      }
    ).ok,
    false
  );

  // 11. Terminal State Bypass (Archived dataset locked)
  assert.equal(
    validateFirestorePayload(
      'AcademicDataset',
      { ...validDataset, status: 'active', title: 'Reopened' },
      {
        authUid: 'teacher_123',
        emailVerified: true,
        pathUserId: 'teacher_123',
        pathDatasetId: 'ds_2026_1',
        existingDoc: { ...validDataset, status: 'archived' },
        serverTimeToken: SERVER_TIME,
        operation: 'update',
      }
    ).ok,
    false
  );

  // 12. Unbounded / Malformed Array Injection
  assert.equal(
    validateFirestorePayload(
      'StudentRecordDoc',
      { ...validStudent, records: [] },
      {
        authUid: 'teacher_123',
        emailVerified: true,
        pathUserId: 'teacher_123',
        pathDatasetId: 'ds_2026_1',
        pathStudentDocId: 'KH_401_1',
        parentDatasetExists: true,
        parentDatasetOwnerUid: 'teacher_123',
        parentDatasetStatus: 'active',
        serverTimeToken: SERVER_TIME,
        operation: 'create',
      }
    ).ok,
    false
  );
});

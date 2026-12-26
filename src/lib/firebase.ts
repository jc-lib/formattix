import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /permission[-_\s]?denied|missing or insufficient permissions/i.test(msg);
}

export function formatFirestoreErrorMessage(err: unknown, fallback: string): string {
  if (isPermissionDeniedError(err)) {
    return 'Missing or insufficient permissions in Firestore. Publish the updated firestore.rules in Firebase Console (database: ' +
      firebaseConfig.firestoreDatabaseId +
      ') and ensure your admin email is registered under /admins.';
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (!msg) return fallback;
  // Unwrap JSON-formatted errors emitted by handleFirestoreError
  if (msg.startsWith('{') && msg.includes('"error"')) {
    try {
      const parsed = JSON.parse(msg) as { error?: string };
      if (parsed.error && /permission[-_\s]?denied|missing or insufficient permissions/i.test(parsed.error)) {
        return formatFirestoreErrorMessage(new Error(parsed.error), fallback);
      }
      return parsed.error || fallback;
    } catch {
      return fallback;
    }
  }
  return msg;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(formatFirestoreErrorMessage(error, errInfo.error));
}

export type UserApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface UserApprovalEntry {
  uid: string;
  userId: string;
  userEmail: string;
  userDisplayName?: string;
  status: UserApprovalStatus;
  requestedAt: Timestamp | null;
  updatedAt: Timestamp | null;
  updatedBy?: string;
  note?: string;
}

export interface AllowedEmailEntry {
  email: string;
  status: 'approved';
  addedAt: Timestamp | null;
  addedBy: string;
  note?: string;
}

export interface AdminRecordEntry {
  email: string;
  role: 'owner' | 'admin';
  addedAt: Timestamp | null;
  addedBy: string;
}

export type ActivityJobType =
  | 'user_sign_in'
  | 'upload_docx'
  | 'load_sample_draft'
  | 'download_template_docx'
  | 'export_composed_docx'
  | 'download_formatted_docx'
  | 'download_change_report'
  | 'import_citations'
  | 'save_draft_json'
  | 'resume_draft_json'
  | 'upload_image'
  | 'download_csv_template'
  | 'download_manual_pdf'
  | 'save_style_json'
  | 'load_style_json'
  | 'admin_approval_change';

export type ActivityCategory = 'all' | 'access' | 'uploads' | 'downloads';

export const ACTIVITY_JOB_META: Record<
  ActivityJobType,
  { label: string; category: Exclude<ActivityCategory, 'all'> }
> = {
  user_sign_in: { label: 'Google Sign-In', category: 'access' },
  admin_approval_change: { label: 'Admin Approval Change', category: 'access' },
  upload_docx: { label: 'Upload .docx', category: 'uploads' },
  load_sample_draft: { label: 'Load Sample Draft', category: 'uploads' },
  import_citations: { label: 'Import BibTeX / RIS / CSV', category: 'uploads' },
  resume_draft_json: { label: 'Resume Draft (.formattix.json)', category: 'uploads' },
  upload_image: { label: 'Upload Figure / Image', category: 'uploads' },
  load_style_json: { label: 'Load Style (.style.json)', category: 'uploads' },
  download_template_docx: { label: 'Download Template (.docx)', category: 'downloads' },
  export_composed_docx: { label: 'Export Composed (.docx)', category: 'downloads' },
  download_formatted_docx: { label: 'Download Formatted (.docx)', category: 'downloads' },
  download_change_report: { label: 'Download Report (.txt)', category: 'downloads' },
  save_draft_json: { label: 'Save Draft (.formattix.json)', category: 'downloads' },
  download_csv_template: { label: 'Download CSV Template', category: 'downloads' },
  download_manual_pdf: { label: 'Download User Manual (PDF)', category: 'downloads' },
  save_style_json: { label: 'Save Style (.style.json)', category: 'downloads' },
};

export interface ActivityLogEntry {
  id: string;
  userId: string;
  userEmail: string;
  userDisplayName?: string;
  jobType: ActivityJobType;
  targetStyle: 'apa7' | 'mla9' | 'none';
  paperMode: 'student' | 'professional' | 'none';
  detail?: string;
  createdAt: Timestamp | null;
}

export function normalizeEmailKey(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  const e = normalizeEmailKey(email);
  return e.length >= 3 && e.length <= 200 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
}

/**
 * Extracts unique, valid lowercase emails from plain text, newline lists,
 * semicolon/comma-separated text, or CSV content.
 */
export function parseBulkEmails(rawText: string): { valid: string[]; invalid: string[] } {
  const tokens = rawText
    .replace(/^\uFEFF/, '')
    .split(/[\r\n,;\t]+/)
    .map((t) => t.replace(/^["'\s]+|["'\s]+$/g, '').trim())
    .filter(Boolean);

  const validSet = new Set<string>();
  const invalid: string[] = [];

  for (const tok of tokens) {
    // Skip typical CSV header names
    if (/^(email|e-?mail|user\s*email|address|name|note|notes|role|status)$/i.test(tok)) {
      continue;
    }
    const lower = normalizeEmailKey(tok);
    if (isValidEmailAddress(lower)) {
      validSet.add(lower);
    } else if (tok.includes('@')) {
      invalid.push(tok);
    }
  }

  return { valid: Array.from(validSet), invalid };
}

/**
 * Checks whether the verified user has an entry in /admins/{email}.
 * Owner email lives solely in firestore.rules (no hardcoded admin email in client src/).
 */
export function subscribeToMyAdminStatus(
  user: User,
  onResult: (isAdmin: boolean, error?: string) => void
): () => void {
  if (!user.email || !user.emailVerified) {
    onResult(false);
    return () => {};
  }
  const emailKey = normalizeEmailKey(user.email);
  return onSnapshot(
    doc(db, 'admins', emailKey),
    (snap) => {
      onResult(snap.exists());
    },
    (err) => {
      onResult(false, formatFirestoreErrorMessage(err, 'Could not verify admin permissions.'));
    }
  );
}

export async function checkMyAdminStatus(user: User): Promise<boolean> {
  if (!user.email || !user.emailVerified) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', normalizeEmailKey(user.email)));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * One-time bootstrap allowing the owner (verified solely by firestore.rules)
 * to create their /admins/{email} document without hardcoding the email in client code.
 */
export async function claimOwnerAdminRole(user: User): Promise<void> {
  if (!user.email || !user.emailVerified) {
    throw new Error('A verified Google account is required.');
  }
  const emailKey = normalizeEmailKey(user.email);
  const path = `admins/${emailKey}`;
  try {
    await setDoc(doc(db, 'admins', emailKey), {
      email: emailKey,
      role: 'owner',
      addedAt: serverTimestamp(),
      addedBy: emailKey,
    });
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      throw new Error(
        'Not authorized as owner admin (or firestore.rules have not been published yet).'
      );
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToAdmins(
  onList: (entries: AdminRecordEntry[]) => void,
  onError?: (msg: string) => void
): () => void {
  const q = query(collection(db, 'admins'), orderBy('addedAt', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onList(
        snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            email: String(data.email || d.id),
            role: data.role === 'owner' ? 'owner' : 'admin',
            addedAt: (data.addedAt as Timestamp) || null,
            addedBy: String(data.addedBy || ''),
          };
        })
      );
    },
    (err) => {
      if (onError) onError(formatFirestoreErrorMessage(err, 'Could not load admins list.'));
    }
  );
}

export async function addCoAdmin(email: string): Promise<void> {
  const admin = auth.currentUser;
  if (!admin?.email || !admin.emailVerified) throw new Error('Admin sign-in required.');
  const emailKey = normalizeEmailKey(email);
  if (!isValidEmailAddress(emailKey)) throw new Error('Enter a valid email address.');
  const path = `admins/${emailKey}`;
  try {
    await setDoc(doc(db, 'admins', emailKey), {
      email: emailKey,
      role: 'admin',
      addedAt: serverTimestamp(),
      addedBy: normalizeEmailKey(admin.email),
    });
    void logUserActivity({
      jobType: 'admin_approval_change',
      detail: `Added co-admin: ${emailKey}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeCoAdmin(email: string): Promise<void> {
  const admin = auth.currentUser;
  if (!admin?.email || !admin.emailVerified) throw new Error('Admin sign-in required.');
  const emailKey = normalizeEmailKey(email);
  const path = `admins/${emailKey}`;
  try {
    await deleteDoc(doc(db, 'admins', emailKey));
    void logUserActivity({
      jobType: 'admin_approval_change',
      detail: `Removed co-admin: ${emailKey}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  try {
    await ensureUserApprovalRecord(result.user);
  } catch {
    // Non-blocking on sign-in; App approval listener fails closed
  }
  try {
    await logUserActivity({
      jobType: 'user_sign_in',
      targetStyle: 'none',
      paperMode: 'none',
      detail: 'Signed in via Google',
    });
  } catch {
    // Non-blocking on sign-in
  }
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

function mapApprovalDoc(id: string, data: Record<string, unknown>): UserApprovalEntry {
  const rawStatus = data.status;
  const status: UserApprovalStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' ? rawStatus : 'pending';
  return {
    uid: id,
    userId: String(data.userId || id),
    userEmail: String(data.userEmail || ''),
    userDisplayName: data.userDisplayName ? String(data.userDisplayName) : undefined,
    status,
    requestedAt: (data.requestedAt as Timestamp) || null,
    updatedAt: (data.updatedAt as Timestamp) || null,
    updatedBy: data.updatedBy ? String(data.updatedBy) : undefined,
    note: data.note ? String(data.note) : undefined,
  };
}

/**
 * Checks whether the current user's email is in /allowed_emails/{email}.
 */
export async function checkMyEmailPreApproved(user: User): Promise<boolean> {
  if (!user.email || !user.emailVerified) return false;
  try {
    const snap = await getDoc(doc(db, 'allowed_emails', normalizeEmailKey(user.email)));
    return snap.exists() && snap.data()?.status === 'approved';
  } catch {
    return false;
  }
}

/**
 * Creates an initial approval record for a verified user if none exists yet:
 * - If pre-approved in /allowed_emails/{email}, auto-creates with status 'approved'
 * - Otherwise creates with status 'pending'
 */
export async function ensureUserApprovalRecord(
  user: User,
  isAdminUser = false
): Promise<UserApprovalEntry | null> {
  if (!user.email || !user.emailVerified) return null;
  if (isAdminUser) {
    return {
      uid: user.uid,
      userId: user.uid,
      userEmail: user.email,
      userDisplayName: user.displayName || undefined,
      status: 'approved',
      requestedAt: null,
      updatedAt: null,
      updatedBy: user.email,
    };
  }

  const path = `user_approvals/${user.uid}`;
  const ref = doc(db, 'user_approvals', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapApprovalDoc(snap.id, snap.data() as Record<string, unknown>);
    }
    const preApproved = await checkMyEmailPreApproved(user);
    const initialStatus: UserApprovalStatus = preApproved ? 'approved' : 'pending';
    await setDoc(ref, {
      userId: user.uid,
      userEmail: user.email,
      userDisplayName: (user.displayName || '').slice(0, 120),
      status: initialStatus,
      requestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid: user.uid,
      userId: user.uid,
      userEmail: user.email,
      userDisplayName: (user.displayName || '').slice(0, 120) || undefined,
      status: initialStatus,
      requestedAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToMyApproval(
  user: User,
  isAdminUser: boolean,
  onStatus: (status: UserApprovalStatus, entry: UserApprovalEntry | null) => void,
  onError?: (msg: string) => void
): () => void {
  if (isAdminUser) {
    onStatus('approved', {
      uid: user.uid,
      userId: user.uid,
      userEmail: user.email || '',
      userDisplayName: user.displayName || undefined,
      status: 'approved',
      requestedAt: null,
      updatedAt: null,
    });
    return () => {};
  }

  const emailKey = user.email ? normalizeEmailKey(user.email) : '';
  let userStatus: UserApprovalStatus | null = null;
  let userEntry: UserApprovalEntry | null = null;
  let preApproved = false;

  const emit = () => {
    // Explicit 'rejected' always overrides pre-approval
    if (userStatus === 'rejected') {
      onStatus('rejected', userEntry);
      return;
    }
    if (userStatus === 'approved' || preApproved) {
      onStatus('approved', userEntry);
      return;
    }
    onStatus('pending', userEntry);
  };

  const unsubUser = onSnapshot(
    doc(db, 'user_approvals', user.uid),
    (snap) => {
      if (!snap.exists()) {
        userStatus = null;
        userEntry = null;
      } else {
        const entry = mapApprovalDoc(snap.id, snap.data() as Record<string, unknown>);
        userStatus = entry.status;
        userEntry = entry;
      }
      emit();
    },
    (error) => {
      userStatus = null;
      emit();
      if (onError) onError(formatFirestoreErrorMessage(error, 'Could not verify approval status.'));
    }
  );

  const unsubAllow = emailKey
    ? onSnapshot(
        doc(db, 'allowed_emails', emailKey),
        (snap) => {
          preApproved = snap.exists() && snap.data()?.status === 'approved';
          emit();
        },
        () => {
          preApproved = false;
          emit();
        }
      )
    : () => {};

  return () => {
    unsubUser();
    unsubAllow();
  };
}

export function subscribeToAllApprovals(
  onList: (entries: UserApprovalEntry[]) => void,
  onError?: (msg: string) => void
): () => void {
  const q = query(
    collection(db, 'user_approvals'),
    orderBy('updatedAt', 'desc'),
    limit(300)
  );
  return onSnapshot(
    q,
    (snap) => {
      onList(
        snap.docs.map((d) => mapApprovalDoc(d.id, d.data() as Record<string, unknown>))
      );
    },
    (error) => {
      if (onError) onError(formatFirestoreErrorMessage(error, 'Could not load user approvals.'));
    }
  );
}

export async function fetchAllUserApprovals(maxRows = 300): Promise<UserApprovalEntry[]> {
  const path = 'user_approvals';
  try {
    const q = query(
      collection(db, path),
      orderBy('updatedAt', 'desc'),
      limit(Math.min(maxRows, 500))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapApprovalDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserApprovalStatus(params: {
  uid: string;
  userEmail: string;
  status: UserApprovalStatus;
  note?: string;
}): Promise<void> {
  const admin = auth.currentUser;
  if (!admin?.email || !admin.emailVerified) {
    throw new Error('Unauthorized: Admin access required.');
  }
  const path = `user_approvals/${params.uid}`;
  try {
    const payload: Record<string, unknown> = {
      status: params.status,
      updatedAt: serverTimestamp(),
      updatedBy: normalizeEmailKey(admin.email),
    };
    if (params.note !== undefined) {
      payload.note = params.note.trim().slice(0, 200);
    }
    await updateDoc(doc(db, 'user_approvals', params.uid), payload);

    // If revoking/rejecting, also remove from pre-approved allowlist so rules stay consistent
    if (params.status === 'rejected' && isValidEmailAddress(params.userEmail)) {
      try {
        await deleteDoc(doc(db, 'allowed_emails', normalizeEmailKey(params.userEmail)));
      } catch {
        // Ignore if not present in allowed_emails
      }
    }

    void logUserActivity({
      jobType: 'admin_approval_change',
      detail: `Set ${params.userEmail} → ${params.status}${params.note ? ` (${params.note.slice(0, 60)})` : ''}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserApproval(uid: string, userEmail?: string): Promise<void> {
  const path = `user_approvals/${uid}`;
  try {
    await deleteDoc(doc(db, 'user_approvals', uid));
    void logUserActivity({
      jobType: 'admin_approval_change',
      detail: `Deleted approval record: ${userEmail || uid}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Pre-Approved Emails Allowlist ----

export function subscribeToAllowedEmails(
  onList: (entries: AllowedEmailEntry[]) => void,
  onError?: (msg: string) => void
): () => void {
  const q = query(collection(db, 'allowed_emails'), orderBy('addedAt', 'desc'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      onList(
        snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            email: String(data.email || d.id),
            status: 'approved' as const,
            addedAt: (data.addedAt as Timestamp) || null,
            addedBy: String(data.addedBy || ''),
            note: data.note ? String(data.note) : undefined,
          };
        })
      );
    },
    (error) => {
      if (onError) onError(formatFirestoreErrorMessage(error, 'Could not load pre-approved emails.'));
    }
  );
}

export async function addAllowedEmail(email: string, note?: string): Promise<void> {
  const admin = auth.currentUser;
  if (!admin?.email || !admin.emailVerified) throw new Error('Admin sign-in required.');
  const emailKey = normalizeEmailKey(email);
  if (!isValidEmailAddress(emailKey)) throw new Error('Please enter a valid email address.');
  const path = `allowed_emails/${emailKey}`;
  try {
    const payload: Record<string, unknown> = {
      email: emailKey,
      status: 'approved',
      addedAt: serverTimestamp(),
      addedBy: normalizeEmailKey(admin.email),
    };
    if (note?.trim()) payload.note = note.trim().slice(0, 200);
    await setDoc(doc(db, 'allowed_emails', emailKey), payload);
    void logUserActivity({
      jobType: 'admin_approval_change',
      detail: `Pre-approved email: ${emailKey}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function bulkAddAllowedEmails(
  emails: string[],
  note?: string
): Promise<{ added: number }> {
  const admin = auth.currentUser;
  if (!admin?.email || !admin.emailVerified) throw new Error('Admin sign-in required.');
  const unique = Array.from(new Set(emails.map(normalizeEmailKey).filter(isValidEmailAddress)));
  if (unique.length === 0) return { added: 0 };

  const adminEmail = normalizeEmailKey(admin.email);
  const cleanNote = note?.trim().slice(0, 200);
  // Firestore writeBatch limit is 500 ops
  for (let i = 0; i < unique.length; i += 400) {
    const chunk = unique.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const emailKey of chunk) {
      const payload: Record<string, unknown> = {
        email: emailKey,
        status: 'approved',
        addedAt: serverTimestamp(),
        addedBy: adminEmail,
      };
      if (cleanNote) payload.note = cleanNote;
      batch.set(doc(db, 'allowed_emails', emailKey), payload);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'allowed_emails');
    }
  }

  void logUserActivity({
    jobType: 'admin_approval_change',
    detail: `Bulk pre-approved ${unique.length} email(s)`,
  });

  return { added: unique.length };
}

export async function removeAllowedEmail(email: string): Promise<void> {
  const emailKey = normalizeEmailKey(email);
  const path = `allowed_emails/${emailKey}`;
  try {
    await deleteDoc(doc(db, 'allowed_emails', emailKey));
    void logUserActivity({
      jobType: 'admin_approval_change',
      detail: `Removed pre-approval: ${emailKey}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Activity Log ----

export async function logUserActivity(params: {
  jobType: ActivityJobType;
  targetStyle?: 'apa7' | 'mla9' | 'none';
  paperMode?: 'student' | 'professional' | 'none';
  detail?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) return;

  const path = 'activity_logs';
  try {
    await addDoc(collection(db, path), {
      userId: user.uid,
      userEmail: user.email,
      userDisplayName: (user.displayName || '').slice(0, 120),
      jobType: params.jobType,
      targetStyle: params.targetStyle ?? 'none',
      paperMode: params.paperMode ?? 'none',
      detail: (params.detail || '').slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-blocking audit logging should not crash user downloads/UI
    console.error('Activity log write skipped:', formatFirestoreErrorMessage(error, 'Log write failed'));
  }
}

export async function fetchActivityLogs(maxRows = 200): Promise<ActivityLogEntry[]> {
  const path = 'activity_logs';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(Math.min(maxRows, 400))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || ''),
        userEmail: String(data.userEmail || ''),
        userDisplayName: data.userDisplayName ? String(data.userDisplayName) : undefined,
        jobType: (data.jobType || 'user_sign_in') as ActivityJobType,
        targetStyle: (data.targetStyle || 'none') as 'apa7' | 'mla9' | 'none',
        paperMode: (data.paperMode || 'none') as 'student' | 'professional' | 'none',
        detail: data.detail ? String(data.detail) : undefined,
        createdAt: data.createdAt || null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteActivityLog(logId: string): Promise<void> {
  const path = `activity_logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'activity_logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

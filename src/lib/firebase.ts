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
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const ADMIN_EMAIL = 'cjoy.socialm@gmail.com';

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
  throw new Error(JSON.stringify(errInfo));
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

export type ActivityJobType =
  | 'user_sign_in'
  | 'upload_docx'
  | 'load_sample_draft'
  | 'download_template_docx'
  | 'download_formatted_docx'
  | 'download_change_report'
  | 'import_citations';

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

export function isUserAdmin(user: User | null | undefined): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  // Ensure user has an approval request record (defaults to 'pending' for non-admins)
  try {
    await ensureUserApprovalRecord(result.user);
  } catch {
    // Non-blocking on sign-in; App approval listener will also retry/display status
  }
  // Record sign-in event safely (best-effort)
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
 * Creates a 'pending' approval record for a newly signed-in verified user if none exists yet.
 * Admins are always implicitly approved and do not require a pending record.
 */
export async function ensureUserApprovalRecord(user: User): Promise<UserApprovalEntry | null> {
  if (!user.email || !user.emailVerified) return null;
  if (isUserAdmin(user)) {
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
    await setDoc(ref, {
      userId: user.uid,
      userEmail: user.email,
      userDisplayName: (user.displayName || '').slice(0, 120),
      status: 'pending',
      requestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid: user.uid,
      userId: user.uid,
      userEmail: user.email,
      userDisplayName: (user.displayName || '').slice(0, 120) || undefined,
      status: 'pending',
      requestedAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchMyApprovalStatus(user: User): Promise<UserApprovalStatus> {
  if (!user.email || !user.emailVerified) return 'pending';
  if (isUserAdmin(user)) return 'approved';
  const snap = await getDoc(doc(db, 'user_approvals', user.uid));
  if (!snap.exists()) return 'pending';
  const entry = mapApprovalDoc(snap.id, snap.data() as Record<string, unknown>);
  return entry.status;
}

export function subscribeToMyApproval(
  user: User,
  onStatus: (status: UserApprovalStatus, entry: UserApprovalEntry | null) => void,
  onError?: (err: Error) => void
): () => void {
  if (isUserAdmin(user)) {
    onStatus('approved', {
      uid: user.uid,
      userId: user.uid,
      userEmail: user.email || ADMIN_EMAIL,
      userDisplayName: user.displayName || undefined,
      status: 'approved',
      requestedAt: null,
      updatedAt: null,
    });
    return () => {};
  }
  const ref = doc(db, 'user_approvals', user.uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onStatus('pending', null);
        return;
      }
      const entry = mapApprovalDoc(snap.id, snap.data() as Record<string, unknown>);
      onStatus(entry.status, entry);
    },
    (error) => {
      // Fail closed on read errors
      onStatus('pending', null);
      if (onError) onError(error);
    }
  );
}

export function subscribeToAllApprovals(
  onList: (entries: UserApprovalEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const user = auth.currentUser;
  if (!isUserAdmin(user)) {
    if (onError) onError(new Error('Unauthorized: Admin access required.'));
    return () => {};
  }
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
      if (onError) onError(error);
    }
  );
}

export async function fetchAllUserApprovals(maxRows = 300): Promise<UserApprovalEntry[]> {
  const user = auth.currentUser;
  if (!isUserAdmin(user)) {
    throw new Error('Unauthorized: Admin access required.');
  }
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
  status: UserApprovalStatus;
  note?: string;
}): Promise<void> {
  const admin = auth.currentUser;
  if (!isUserAdmin(admin) || !admin?.email) {
    throw new Error('Unauthorized: Admin access required.');
  }
  const path = `user_approvals/${params.uid}`;
  try {
    const payload: Record<string, unknown> = {
      status: params.status,
      updatedAt: serverTimestamp(),
      updatedBy: admin.email,
    };
    if (params.note !== undefined) {
      payload.note = params.note.trim().slice(0, 200);
    }
    await updateDoc(doc(db, 'user_approvals', params.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserApproval(uid: string): Promise<void> {
  const admin = auth.currentUser;
  if (!isUserAdmin(admin)) {
    throw new Error('Unauthorized: Admin access required.');
  }
  const path = `user_approvals/${uid}`;
  try {
    await deleteDoc(doc(db, 'user_approvals', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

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
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchActivityLogs(maxRows = 150): Promise<ActivityLogEntry[]> {
  const user = auth.currentUser;
  if (!isUserAdmin(user)) {
    throw new Error('Unauthorized: Admin access required.');
  }
  const path = 'activity_logs';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(Math.min(maxRows, 300))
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
  const user = auth.currentUser;
  if (!isUserAdmin(user)) {
    throw new Error('Unauthorized: Admin access required.');
  }
  const path = `activity_logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'activity_logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

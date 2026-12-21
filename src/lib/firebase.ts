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
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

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

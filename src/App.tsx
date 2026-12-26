import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { TopBar, type ActiveTab } from './components/TopBar';
import { HeroSection } from './components/HeroSection';
import { AuthGateModal } from './components/AuthGateModal';
import {
  checkMyAdminStatus,
  ensureUserApprovalRecord,
  signInWithGoogle,
  signOutUser,
  subscribeToAllApprovals,
  subscribeToAuth,
  subscribeToMyAdminStatus,
  subscribeToMyApproval,
  type UserApprovalEntry,
  type UserApprovalStatus,
} from './lib/firebase';
import { loadCustomStyleLocal, saveCustomStyleLocal } from './lib/customStyle';
import type { CustomStyleProfile } from './types/document';

// Code-split every secondary workspace/page so the landing page loads fast
const TemplatesWorkspace = lazy(() =>
  import('./components/TemplatesWorkspace').then((m) => ({ default: m.TemplatesWorkspace }))
);
const ComposeWorkspace = lazy(() =>
  import('./components/ComposeWorkspace').then((m) => ({ default: m.ComposeWorkspace }))
);
const FormatterWorkspace = lazy(() =>
  import('./components/FormatterWorkspace').then((m) => ({ default: m.FormatterWorkspace }))
);
const StyleGuideView = lazy(() =>
  import('./components/StyleGuideView').then((m) => ({ default: m.StyleGuideView }))
);
const UserManualView = lazy(() =>
  import('./components/UserManualView').then((m) => ({ default: m.UserManualView }))
);
const PrivacyView = lazy(() =>
  import('./components/PrivacyView').then((m) => ({ default: m.PrivacyView }))
);
const AdminLogView = lazy(() =>
  import('./components/AdminLogView').then((m) => ({ default: m.AdminLogView }))
);

function RouteLoadingFallback() {
  return (
    <div className="mx-auto flex max-w-[1440px] items-center justify-center px-6 py-24">
      <div className="flex items-center gap-3 rounded-xl border border-[var(--color-line)] bg-white px-5 py-3 text-sm font-medium text-[var(--color-ink-muted)] shadow-sm">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#00A6A6] border-t-transparent" aria-hidden="true" />
        <span>Loading workspace…</span>
      </div>
    </div>
  );
}

const TAB_TO_HASH: Record<ActiveTab, string> = {
  home: '#/',
  templates: '#/templates',
  compose: '#/compose',
  formatter: '#/format',
  guide: '#/style-guides',
  manual: '#/manual',
  privacy: '#/privacy',
  admin: '#/admin',
};

function parseHashToTab(hash: string): ActiveTab {
  const clean = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (clean === 'templates') return 'templates';
  if (clean === 'compose' || clean === 'builder') return 'compose';
  if (clean === 'format' || clean === 'formatter') return 'formatter';
  if (clean === 'style-guides' || clean === 'guide') return 'guide';
  if (clean === 'manual' || clean === 'user-manual' || clean === 'help') return 'manual';
  if (clean === 'privacy') return 'privacy';
  if (clean === 'admin') return 'admin';
  return 'home';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    typeof window !== 'undefined' ? parseHashToTab(window.location.hash) : 'home'
  );
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState<'loading' | UserApprovalStatus>('loading');
  const [approvalEntry, setApprovalEntry] = useState<UserApprovalEntry | null>(null);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [gateActionLabel, setGateActionLabel] = useState<string | null>(null);
  const [customStyle, setCustomStyle] = useState<CustomStyleProfile>(() => loadCustomStyleLocal());

  const handleUpdateCustomStyle = useCallback((next: CustomStyleProfile) => {
    setCustomStyle(next);
    saveCustomStyleLocal(next);
  }, []);

  const navigate = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    const targetHash = TAB_TO_HASH[tab];
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(parseHashToTab(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const unsub = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Subscribe to dynamic /admins/{email} status (no hardcoded admin email in src/)
  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    const unsub = subscribeToMyAdminStatus(user, (adminFlag) => {
      setIsAdmin(adminFlag);
    });
    return unsub;
  }, [user]);

  // Subscribe to the signed-in user's real-time approval status (fails closed to 'pending')
  useEffect(() => {
    if (!user) {
      setApprovalStatus('pending');
      setApprovalEntry(null);
      setPendingApprovalsCount(0);
      return;
    }

    if (isAdmin) {
      setApprovalStatus('approved');
      setApprovalEntry(null);
      const unsubAdmin = subscribeToAllApprovals(
        (entries) => {
          setPendingApprovalsCount(entries.filter((e) => e.status === 'pending').length);
        },
        () => {
          setPendingApprovalsCount(0);
        }
      );
      return unsubAdmin;
    }

    setPendingApprovalsCount(0);
    setApprovalStatus('loading');
    let active = true;

    void ensureUserApprovalRecord(user, false).catch(() => {
      // Listener still runs and fails closed to 'pending'
    });

    const unsub = subscribeToMyApproval(
      user,
      false,
      (status, entry) => {
        if (!active) return;
        setApprovalStatus(status);
        setApprovalEntry(entry);
      },
      () => {
        if (!active) return;
        setApprovalStatus('pending');
      }
    );

    return () => {
      active = false;
      unsub();
    };
  }, [user, isAdmin]);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const signedInUser = await signInWithGoogle();
      const adminFlag = await checkMyAdminStatus(signedInUser);
      setIsAdmin(adminFlag);
      if (adminFlag) {
        setApprovalStatus('approved');
        setGateActionLabel(null);
      } else {
        const entry = await ensureUserApprovalRecord(signedInUser, false).catch(() => null);
        const nextStatus: UserApprovalStatus = entry?.status ?? 'pending';
        setApprovalStatus(nextStatus);
        setApprovalEntry(entry);
        if (nextStatus === 'approved') {
          setGateActionLabel(null);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleRefreshStatus = useCallback(async () => {
    if (!user) return;
    setAuthError(null);
    setCheckingStatus(true);
    try {
      const adminFlag = await checkMyAdminStatus(user);
      setIsAdmin(adminFlag);
      if (adminFlag) {
        setApprovalStatus('approved');
        setGateActionLabel(null);
        return;
      }
      const entry = await ensureUserApprovalRecord(user, false);
      const nextStatus: UserApprovalStatus = entry?.status ?? 'pending';
      setApprovalStatus(nextStatus);
      setApprovalEntry(entry);
      if (nextStatus === 'approved') {
        setGateActionLabel(null);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Could not verify approval status right now. Please try again in a moment.'
      );
    } finally {
      setCheckingStatus(false);
    }
  }, [user]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setIsAdmin(false);
    setGateActionLabel(null);
    setAuthError(null);
    setApprovalStatus('pending');
    setApprovalEntry(null);
    if (activeTab === 'admin') {
      navigate('home');
    }
  }, [activeTab, navigate]);

  const requireAuth = useCallback(
    (actionLabel: string, action: () => void | Promise<void>) => {
      if (user && (isAdmin || approvalStatus === 'approved')) {
        void action();
        return;
      }
      setAuthError(null);
      setGateActionLabel(actionLabel);
    },
    [user, isAdmin, approvalStatus]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={navigate}
        user={user}
        authReady={authReady}
        isAdmin={isAdmin}
        approvalStatus={approvalStatus}
        pendingApprovalsCount={pendingApprovalsCount}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        signingIn={signingIn}
      />

      <main className="flex-1">
        <Suspense fallback={<RouteLoadingFallback />}>
          {activeTab === 'home' && (
            <HeroSection
              onOpenTemplates={() => navigate('templates')}
              onOpenCompose={() => navigate('compose')}
              onOpenFormatter={() => navigate('formatter')}
              onOpenGuide={() => navigate('guide')}
            />
          )}
          {activeTab === 'templates' && (
            <TemplatesWorkspace
              requireAuth={requireAuth}
              onOpenCompose={() => navigate('compose')}
              customStyle={customStyle}
              onUpdateCustomStyle={handleUpdateCustomStyle}
            />
          )}
          {activeTab === 'compose' && (
            <ComposeWorkspace
              requireAuth={requireAuth}
              customStyle={customStyle}
              onUpdateCustomStyle={handleUpdateCustomStyle}
            />
          )}
          {activeTab === 'formatter' && (
            <FormatterWorkspace
              requireAuth={requireAuth}
              customStyle={customStyle}
              onUpdateCustomStyle={handleUpdateCustomStyle}
            />
          )}
          {activeTab === 'guide' && <StyleGuideView />}
          {activeTab === 'manual' && (
            <UserManualView onNavigate={navigate} requireAuth={requireAuth} />
          )}
          {activeTab === 'privacy' && <PrivacyView />}
          {activeTab === 'admin' && (
            <AdminLogView
              user={user}
              isAdmin={isAdmin}
              onAdminClaimed={() => {
                setIsAdmin(true);
                setApprovalStatus('approved');
              }}
            />
          )}
        </Suspense>
      </main>

      <footer className="no-print border-t border-[#0E346C] bg-[#041633]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-6 py-5 text-xs text-[#A6BCD6] sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2 font-semibold tracking-[0.08em] text-white">
            <span>
              FORMATTI<span className="text-[#2DD4CF]">X</span>
            </span>
            <span className="text-[#2DD4CF]" aria-hidden="true">·</span>
            <span className="font-normal tracking-normal text-[#C5D8EE]">Clean. Consistent. Compliant.</span>
          </span>
          <span className="text-left text-white sm:text-right">
            &copy; 2026 | Designed &amp; Developed by{' '}
            <span className="font-semibold text-[#2DD4CF]">Dr Joydip Chandra</span>
          </span>
        </div>
      </footer>

      {gateActionLabel && (
        <AuthGateModal
          actionDescription={gateActionLabel}
          user={user}
          approvalStatus={approvalStatus}
          approvalNote={approvalEntry?.note}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onRefreshStatus={handleRefreshStatus}
          onClose={() => {
            setGateActionLabel(null);
            setAuthError(null);
          }}
          signingIn={signingIn}
          checkingStatus={checkingStatus}
          error={authError}
        />
      )}
    </div>
  );
}

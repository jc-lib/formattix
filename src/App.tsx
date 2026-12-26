import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { TopBar, type ActiveTab } from './components/TopBar';
import { HeroSection } from './components/HeroSection';
import { TemplatesWorkspace } from './components/TemplatesWorkspace';
import { ComposeWorkspace } from './components/ComposeWorkspace';
import { FormatterWorkspace } from './components/FormatterWorkspace';
import { StyleGuideView } from './components/StyleGuideView';
import { UserManualView } from './components/UserManualView';
import { PrivacyView } from './components/PrivacyView';
import { AdminLogView } from './components/AdminLogView';
import { AuthGateModal } from './components/AuthGateModal';
import {
  ensureUserApprovalRecord,
  isUserAdmin,
  signInWithGoogle,
  signOutUser,
  subscribeToAllApprovals,
  subscribeToAuth,
  subscribeToMyApproval,
  type UserApprovalEntry,
  type UserApprovalStatus,
} from './lib/firebase';
import { loadCustomStyleLocal, saveCustomStyleLocal } from './lib/customStyle';
import type { CustomStyleProfile } from './types/document';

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

  // Subscribe to the signed-in user's real-time approval status (fails closed to 'pending')
  useEffect(() => {
    if (!user) {
      setApprovalStatus('pending');
      setApprovalEntry(null);
      setPendingApprovalsCount(0);
      return;
    }

    if (isUserAdmin(user)) {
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

    // Ensure the non-admin user has a 'pending' request record in Firestore
    void ensureUserApprovalRecord(user).catch(() => {
      // Listener still runs and fails closed to 'pending'
    });

    const unsub = subscribeToMyApproval(
      user,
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
  }, [user]);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const signedInUser = await signInWithGoogle();
      if (isUserAdmin(signedInUser)) {
        setApprovalStatus('approved');
        setGateActionLabel(null);
      } else {
        const entry = await ensureUserApprovalRecord(signedInUser).catch(() => null);
        const nextStatus: UserApprovalStatus = entry?.status ?? 'pending';
        setApprovalStatus(nextStatus);
        setApprovalEntry(entry);
        // If approved, close the gate modal; otherwise keep it open showing Pending / Rejected status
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
      const entry = await ensureUserApprovalRecord(user);
      const nextStatus: UserApprovalStatus = entry?.status ?? 'pending';
      setApprovalStatus(nextStatus);
      setApprovalEntry(entry);
      if (nextStatus === 'approved') {
        setGateActionLabel(null);
      }
    } catch {
      setAuthError('Could not verify approval status right now. Please try again in a moment.');
    } finally {
      setCheckingStatus(false);
    }
  }, [user]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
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
      if (user && (isUserAdmin(user) || approvalStatus === 'approved')) {
        void action();
        return;
      }
      setAuthError(null);
      setGateActionLabel(actionLabel);
    },
    [user, approvalStatus]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={navigate}
        user={user}
        authReady={authReady}
        approvalStatus={approvalStatus}
        pendingApprovalsCount={pendingApprovalsCount}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        signingIn={signingIn}
      />

      <main className="flex-1">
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
        {activeTab === 'admin' && <AdminLogView user={user} />}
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

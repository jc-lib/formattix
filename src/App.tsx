import { useCallback, useEffect, useRef, useState } from 'react';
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
import { signInWithGoogle, signOutUser, subscribeToAuth } from './lib/firebase';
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
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [gateActionLabel, setGateActionLabel] = useState<string | null>(null);
  const [customStyle, setCustomStyle] = useState<CustomStyleProfile>(() => loadCustomStyleLocal());
  const pendingActionRef = useRef<(() => void | Promise<void>) | null>(null);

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

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      setGateActionLabel(null);
      if (pending) {
        await pending();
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

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    if (activeTab === 'admin') {
      navigate('home');
    }
  }, [activeTab, navigate]);

  const requireAuth = useCallback(
    (actionLabel: string, action: () => void | Promise<void>) => {
      if (user) {
        void action();
        return;
      }
      pendingActionRef.current = action;
      setAuthError(null);
      setGateActionLabel(actionLabel);
    },
    [user]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={navigate}
        user={user}
        authReady={authReady}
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
        {activeTab === 'manual' && <UserManualView onNavigate={navigate} />}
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
          onSignIn={handleSignIn}
          onClose={() => {
            pendingActionRef.current = null;
            setGateActionLabel(null);
            setAuthError(null);
          }}
          signingIn={signingIn}
          error={authError}
        />
      )}
    </div>
  );
}

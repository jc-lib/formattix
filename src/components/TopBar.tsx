import { useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  FileCheck2,
  FilePenLine,
  HelpCircle,
  Home,
  LayoutTemplate,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { User } from 'firebase/auth';
import { isUserAdmin, type UserApprovalStatus } from '../lib/firebase';
import { GoogleLogo } from './GoogleLogo';

export type ActiveTab =
  | 'home'
  | 'templates'
  | 'compose'
  | 'formatter'
  | 'guide'
  | 'manual'
  | 'privacy'
  | 'admin';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Formattix__Clean__Consistent__Compliant__1__fa41b4c4.png`;

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  user: User | null;
  authReady: boolean;
  approvalStatus: 'loading' | UserApprovalStatus;
  pendingApprovalsCount?: number;
  onSignIn: () => void;
  onSignOut: () => void;
  signingIn?: boolean;
}

export function TopBar({
  activeTab,
  onSelectTab,
  user,
  authReady,
  approvalStatus,
  pendingApprovalsCount = 0,
  onSignIn,
  onSignOut,
  signingIn,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isAdmin = isUserAdmin(user);

  const navItems: { id: ActiveTab; label: string; icon: LucideIcon; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'compose', label: 'Compose', icon: FilePenLine },
    { id: 'formatter', label: 'Format', icon: FileCheck2 },
    { id: 'guide', label: 'Style Guides', icon: BookOpen },
    { id: 'manual', label: 'User Manual', icon: HelpCircle },
    { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
    ...(isAdmin
      ? [
          {
            id: 'admin' as ActiveTab,
            label: 'Admin',
            icon: ClipboardList,
            badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
          },
        ]
      : []),
  ];

  const brandLetters = ['F', 'O', 'R', 'M', 'A', 'T', 'T', 'I', 'X'];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#0E346C] bg-gradient-to-r from-[#041633] via-[#072352] to-[#041633] shadow-[0_6px_22px_rgba(4,22,51,0.28)]">
      {/* Thin teal-to-cobalt accent line */}
      <div
        className="h-[3px] w-full bg-gradient-to-r from-[#00A6A6] via-[#0070C9] to-[#2DD4CF]"
        aria-hidden="true"
      />

      <div className="mx-auto flex min-h-[68px] max-w-[1440px] items-center justify-between gap-2 px-3 py-2 sm:min-h-[84px] sm:gap-3 sm:px-5 lg:min-h-[88px] xl:gap-4 xl:px-6">
        {/* Zone 1: Tall F-Document Logo + Full-Width Wordmark aligned to Tagline */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="group flex min-w-0 items-center gap-2 text-left whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4CF] rounded-lg pr-1 sm:gap-3 sm:shrink-0 xl:gap-3.5"
          aria-label="Formattix home"
        >
          <span className="relative block h-[46px] w-[48px] overflow-hidden rounded-lg bg-white shadow-[0_3px_12px_rgba(0,0,0,0.28)] ring-1 ring-white/25 shrink-0 sm:h-[58px] sm:w-[60px] sm:rounded-xl xl:h-[68px] xl:w-[72px]">
            <img
              src={LOGO_SRC}
              alt="Formattix logo"
              className="pointer-events-none absolute left-1/2 -top-[15px] w-[191px] max-w-none -translate-x-1/2 scale-y-[1.12] origin-top mix-blend-multiply select-none sm:-top-[19px] sm:w-[238px] xl:-top-[23px] xl:w-[286px]"
            />
          </span>

          <span className="inline-flex w-fit flex-col justify-center">
            <span
              aria-label="FORMATTIX"
              className="flex w-full items-center justify-between text-[17px] font-bold leading-none text-white sm:text-[21px] xl:text-[26px]"
            >
              {brandLetters.map((char, idx) => (
                <span
                  key={idx}
                  className={
                    idx === brandLetters.length - 1
                      ? 'bg-gradient-to-tr from-[#2DD4CF] to-[#38BDF8] bg-clip-text text-transparent'
                      : undefined
                  }
                >
                  {char}
                </span>
              ))}
            </span>
            <span className="mt-1 flex items-center gap-1.5 text-[8.5px] font-medium tracking-[0.03em] text-[#C5D8EE] sm:mt-1.5 sm:gap-1.5 sm:text-[9.5px] sm:tracking-[0.04em] xl:gap-2 xl:text-[11.5px] xl:tracking-[0.06em]">
              <span className="hidden h-[1.5px] w-2.5 rounded-full bg-[#2DD4CF] sm:inline-block xl:w-3.5" aria-hidden="true" />
              <span>Clean. Consistent. Compliant.</span>
              <span className="hidden h-[1.5px] w-2.5 rounded-full bg-[#2DD4CF] sm:inline-block xl:w-3.5" aria-hidden="true" />
            </span>
          </span>
        </button>

        {/* Zone 2: Clean light-on-dark single-line desktop navigation with symbols */}
        <nav className="hidden lg:flex items-center gap-2.5 xl:gap-4" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative inline-flex items-center gap-1 py-2.5 text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4CF] rounded xl:gap-1.5 xl:text-[13px] ${
                  isActive
                    ? 'text-white'
                    : 'text-[#B8CCE4] hover:text-white'
                }`}
              >
                <Icon
                  className={`hidden xl:inline-block h-4 w-4 shrink-0 transition-colors ${
                    isActive ? 'text-[#2DD4CF]' : 'text-[#89A8CA]'
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-[#041633] tabular-nums">
                    {item.badge}
                  </span>
                )}
                {isActive && (
                  <span className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#2DD4CF] to-[#38BDF8]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Google Sign-In / Signed-In Account Control + Collapsible Mobile Menu */}
        <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
          {!authReady ? (
            <div className="h-8 w-16 rounded-lg bg-white/10 sm:h-9 sm:w-24" aria-hidden="true" />
          ) : user ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="hidden sm:flex items-center gap-2 rounded-lg bg-white/10 px-2.5 py-1.5 text-white">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || user.email || 'Account'}
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 rounded-full object-cover ring-1 ring-white/30"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2DD4CF] text-xs font-bold text-[#041633]">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="flex flex-col leading-tight max-w-[125px]">
                  <span className="truncate text-xs font-semibold text-white">
                    {user.displayName || 'Signed in'}
                  </span>
                  <span className="truncate text-[10px] text-[#B8CCE4]">
                    {isAdmin ? (
                      'Admin'
                    ) : approvalStatus === 'approved' ? (
                      <span className="text-[#2DD4CF] font-medium">Approved</span>
                    ) : approvalStatus === 'rejected' ? (
                      <span className="text-red-300 font-medium">Not Approved</span>
                    ) : approvalStatus === 'loading' ? (
                      'Checking…'
                    ) : (
                      <span className="text-amber-300 font-medium">Pending Approval</span>
                    )}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 p-2 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer sm:px-3 sm:py-2"
              >
                <LogOut className="h-4 w-4 text-[#2DD4CF] sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span className="hidden 2xl:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-[#061E45] shadow-[0_2px_10px_rgba(0,0,0,0.2)] transition-all hover:bg-[#E6F7F7] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4CF] sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
            >
              <GoogleLogo className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span>{signingIn ? 'Signing in…' : 'Sign in'}</span>
            </button>
          )}

          {/* Collapsible Mobile/Tablet Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex lg:hidden items-center justify-center rounded-lg border border-white/25 bg-white/10 p-2 text-white transition-colors hover:bg-white/20 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4CF]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5 text-[#2DD4CF]" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible tablet/mobile navigation menu */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-menu"
          className="lg:hidden border-t border-[#103872] bg-[#041530] px-4 py-3 shadow-[0_8px_20px_rgba(4,22,51,0.32)]"
          aria-label="Mobile navigation"
        >
          <div className="mx-auto flex max-w-[1440px] flex-col gap-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0C2D63] text-white'
                      : 'text-[#B8CCE4] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#2DD4CF]' : 'text-[#89A8CA]'}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-[#041633] tabular-nums">
                      {item.badge}
                    </span>
                  )}
                  {isActive && item.badge === undefined && (
                    <span className="ml-auto h-2 w-2 rounded-full bg-[#2DD4CF]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}

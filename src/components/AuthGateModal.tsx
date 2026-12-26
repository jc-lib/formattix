import { Clock, RefreshCw, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { UserApprovalStatus } from '../lib/firebase';
import { GoogleLogo } from './GoogleLogo';

interface AuthGateModalProps {
  actionDescription: string;
  user: User | null;
  approvalStatus: 'loading' | UserApprovalStatus;
  approvalNote?: string;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRefreshStatus: () => Promise<void>;
  onClose: () => void;
  signingIn?: boolean;
  checkingStatus?: boolean;
  error?: string | null;
}

export function AuthGateModal({
  actionDescription,
  user,
  approvalStatus,
  approvalNote,
  onSignIn,
  onSignOut,
  onRefreshStatus,
  onClose,
  signingIn,
  checkingStatus,
  error,
}: AuthGateModalProps) {
  const isSignedIn = Boolean(user);
  const isPending = isSignedIn && (approvalStatus === 'pending' || approvalStatus === 'loading');
  const isRejected = isSignedIn && approvalStatus === 'rejected';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#041633]/55 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-line)] bg-white shadow-2xl overflow-hidden">
        <div
          className={`h-1 w-full ${
            isRejected
              ? 'bg-gradient-to-r from-red-700 via-red-500 to-amber-500'
              : isPending
              ? 'bg-gradient-to-r from-amber-600 via-amber-400 to-[#00A6A6]'
              : 'bg-gradient-to-r from-[#061E45] via-[#0052A5] to-[#00A6A6]'
          }`}
        />
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                isRejected
                  ? 'bg-[var(--color-err-soft)] text-[var(--color-err)]'
                  : isPending
                  ? 'bg-[var(--color-warn-soft)] text-[var(--color-warn)]'
                  : 'bg-[var(--color-brand-teal-soft)] text-[var(--color-brand-teal-dark)]'
              }`}
            >
              {isRejected ? (
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              ) : isPending ? (
                <Clock className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close access dialog"
              className="rounded-md p-1.5 text-[var(--color-ink-faint)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!isSignedIn ? (
            <>
              <h2 className="mt-4 font-display text-xl font-semibold text-[var(--color-brand-navy)]">
                Sign in &amp; approval required
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                Browsing templates, guides, and previews is free and open. To{' '}
                <strong className="font-semibold text-[var(--color-brand-navy)]">
                  {actionDescription}
                </strong>
                , please sign in with your Google account. New accounts require administrator approval before uploading or downloading.
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--color-ink-faint)]">
                Your documents are processed strictly in your browser and are never stored. Only your email, display name, approval status, timestamp, and operation type are recorded.
              </p>
            </>
          ) : isRejected ? (
            <>
              <h2 className="mt-4 font-display text-xl font-semibold text-[var(--color-brand-navy)]">
                Upload &amp; download access disabled
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                Your account (
                <strong className="font-semibold text-[var(--color-brand-navy)]">
                  {user?.email}
                </strong>
                ) does not currently have administrator approval to{' '}
                <strong className="font-semibold text-[var(--color-brand-navy)]">
                  {actionDescription}
                </strong>
                .
              </p>
              {approvalNote && (
                <div className="mt-3 rounded-lg border border-red-200 bg-[var(--color-err-soft)] px-3.5 py-2.5 text-xs text-[var(--color-err)]">
                  <strong>Admin note:</strong> {approvalNote}
                </div>
              )}
              <p className="mt-2 text-xs leading-relaxed text-[var(--color-ink-faint)]">
                Contact the Formattix administrator if you believe this is a mistake. You can still browse previews, Style Guides, and the User Manual freely.
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-4 font-display text-xl font-semibold text-[var(--color-brand-navy)]">
                {approvalStatus === 'loading'
                  ? 'Checking approval status…'
                  : 'Waiting for admin approval'}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                Your account (
                <strong className="font-semibold text-[var(--color-brand-navy)]">
                  {user?.email}
                </strong>
                ) is signed in and registered as{' '}
                <strong className="font-semibold text-[var(--color-warn)]">Pending</strong>. Without
                administrator approval, no user can upload or download files—including trying to{' '}
                <strong className="font-semibold text-[var(--color-brand-navy)]">
                  {actionDescription}
                </strong>
                .
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--color-ink-faint)]">
                Once the administrator approves your email in the Admin Panel, this page updates automatically and all upload/download actions unlock.
              </p>
            </>
          )}

          {error && (
            <div className="mt-4 rounded-lg bg-[var(--color-err-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-err)]">
              {error}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            {!isSignedIn ? (
              <button
                type="button"
                onClick={() => void onSignIn()}
                disabled={signingIn}
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--color-brand-navy)] shadow-sm transition-colors hover:border-[var(--color-brand-blue)] hover:bg-[var(--color-surface-subtle)] disabled:opacity-55 cursor-pointer"
              >
                <GoogleLogo className="h-4 w-4" />
                <span>{signingIn ? 'Opening Google Sign-In…' : 'Continue with Google'}</span>
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void onRefreshStatus()}
                  disabled={checkingStatus}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-brand-navy)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-blue)] disabled:opacity-55 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-4 w-4 text-[#2DD4CF] ${checkingStatus ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{checkingStatus ? 'Checking status…' : 'Check Approval Status'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-4 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
                >
                  Sign out &amp; switch account
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg px-4 py-2 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
            >
              Keep browsing without uploading/downloading
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

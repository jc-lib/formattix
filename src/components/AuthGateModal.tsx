import { ShieldCheck, X } from 'lucide-react';
import { GoogleLogo } from './GoogleLogo';

interface AuthGateModalProps {
  actionDescription: string;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  signingIn?: boolean;
  error?: string | null;
}

export function AuthGateModal({
  actionDescription,
  onSignIn,
  onClose,
  signingIn,
  error,
}: AuthGateModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#041633]/55 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-line)] bg-white shadow-2xl overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-[#061E45] via-[#0052A5] to-[#00A6A6]" />
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-brand-teal-soft)] text-[var(--color-brand-teal-dark)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign-in dialog"
              className="rounded-md p-1.5 text-[var(--color-ink-faint)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2 className="mt-4 font-display text-xl font-semibold text-[var(--color-brand-navy)]">
            Sign in to continue
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Browsing templates and style guides is always free and open. To <strong className="font-semibold text-[var(--color-brand-navy)]">{actionDescription}</strong>, please sign in with your Google account.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[var(--color-ink-faint)]">
            Your documents are processed strictly in your browser and are never stored. Only your email, timestamp, and operation type are recorded for the audit log.
          </p>

          {error && (
            <div className="mt-4 rounded-lg bg-[var(--color-err-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-err)]">
              {error}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={signingIn}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--color-brand-navy)] shadow-sm transition-colors hover:border-[var(--color-brand-blue)] hover:bg-[var(--color-surface-subtle)] disabled:opacity-55 cursor-pointer"
            >
              <GoogleLogo className="h-4 w-4" />
              <span>{signingIn ? 'Opening Google Sign-In…' : 'Continue with Google'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg px-4 py-2 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
            >
              Keep browsing without signing in
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

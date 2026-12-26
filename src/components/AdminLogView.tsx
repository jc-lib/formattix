import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  MailPlus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ACTIVITY_JOB_META,
  addAllowedEmail,
  addCoAdmin,
  bulkAddAllowedEmails,
  claimOwnerAdminRole,
  deleteActivityLog,
  deleteUserApproval,
  fetchActivityLogs,
  fetchAllUserApprovals,
  formatFirestoreErrorMessage,
  parseBulkEmails,
  removeAllowedEmail,
  removeCoAdmin,
  subscribeToAdmins,
  subscribeToAllApprovals,
  subscribeToAllowedEmails,
  updateUserApprovalStatus,
  type ActivityCategory,
  type ActivityJobType,
  type ActivityLogEntry,
  type AdminRecordEntry,
  type AllowedEmailEntry,
  type UserApprovalEntry,
  type UserApprovalStatus,
} from '../lib/firebase';

type AdminTab = 'approvals' | 'logs' | 'admins';

const CATEGORY_TABS: { id: ActivityCategory; label: string }[] = [
  { id: 'all', label: 'All Events' },
  { id: 'access', label: 'Access & Admin' },
  { id: 'uploads', label: 'Uploads & Imports' },
  { id: 'downloads', label: 'Downloads & Exports' },
];

interface AdminLogViewProps {
  user: User | null;
  isAdmin: boolean;
  onAdminClaimed?: () => void;
}

export function AdminLogView({ user, isAdmin, onAdminClaimed }: AdminLogViewProps) {
  const [adminTab, setAdminTab] = useState<AdminTab>('approvals');
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  // ---- User Approvals state ----
  const [approvals, setApprovals] = useState<UserApprovalEntry[]>([]);
  const [approvalsLoading, setApprovalsLoading] = useState(false);
  const [approvalSearch, setApprovalSearch] = useState('');
  const [approvalStatusFilter, setApprovalStatusFilter] = useState<'all' | UserApprovalStatus>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [editingNoteUid, setEditingNoteUid] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // ---- Pre-Approve by Email state ----
  const [allowedEmails, setAllowedEmails] = useState<AllowedEmailEntry[]>([]);
  const [singleEmail, setSingleEmail] = useState('');
  const [singleEmailNote, setSingleEmailNote] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkInput, setBulkInput] = useState('');
  const [bulkNote, setBulkNote] = useState('');
  const [preApproveNotice, setPreApproveNotice] = useState<string | null>(null);
  const [preApproveBusy, setPreApproveBusy] = useState(false);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  // ---- Dynamic Admins state ----
  const [admins, setAdmins] = useState<AdminRecordEntry[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminNotice, setAdminNotice] = useState<string | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);

  // ---- Activity Log state ----
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logCategory, setLogCategory] = useState<ActivityCategory>('all');
  const [filterJob, setFilterJob] = useState<string>('all');
  const [search, setSearch] = useState('');

  const loadApprovals = async () => {
    if (!isAdmin) return;
    setApprovalsLoading(true);
    setError(null);
    try {
      const rows = await fetchAllUserApprovals(300);
      setApprovals(rows);
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, 'Could not load user approvals.'));
    } finally {
      setApprovalsLoading(false);
    }
  };

  const loadLogs = async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchActivityLogs(250);
      setLogs(rows);
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, 'Could not load activity log.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    setApprovalsLoading(true);
    const unsubApprovals = subscribeToAllApprovals(
      (rows) => {
        setApprovals(rows);
        setApprovalsLoading(false);
      },
      (msg) => {
        setError(msg);
        setApprovalsLoading(false);
      }
    );
    const unsubAllowed = subscribeToAllowedEmails(
      (rows) => setAllowedEmails(rows),
      (msg) => setError(msg)
    );
    const unsubAdmins = subscribeToAdmins(
      (rows) => setAdmins(rows),
      (msg) => setError(msg)
    );
    void loadLogs();
    return () => {
      unsubApprovals();
      unsubAllowed();
      unsubAdmins();
    };
  }, [isAdmin]);

  const approvalCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const a of approvals) {
      if (a.status === 'pending') pending += 1;
      else if (a.status === 'approved') approved += 1;
      else rejected += 1;
    }
    return { total: approvals.length, pending, approved, rejected };
  }, [approvals]);

  const signedInEmailSet = useMemo(
    () => new Set(approvals.map((a) => a.userEmail.trim().toLowerCase())),
    [approvals]
  );

  const filteredApprovals = useMemo(() => {
    return approvals.filter((entry) => {
      if (approvalStatusFilter !== 'all' && entry.status !== approvalStatusFilter) return false;
      if (approvalSearch.trim()) {
        const q = approvalSearch.trim().toLowerCase();
        const hay = `${entry.userEmail} ${entry.userDisplayName || ''} ${entry.note || ''} ${entry.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [approvals, approvalStatusFilter, approvalSearch]);

  const categoryCounts = useMemo(() => {
    const counts: Record<ActivityCategory, number> = {
      all: logs.length,
      access: 0,
      uploads: 0,
      downloads: 0,
    };
    for (const l of logs) {
      const cat = ACTIVITY_JOB_META[l.jobType]?.category;
      if (cat) counts[cat] += 1;
    }
    return counts;
  }, [logs]);

  const availableJobsForCategory = useMemo(() => {
    return (Object.entries(ACTIVITY_JOB_META) as [ActivityJobType, { label: string; category: Exclude<ActivityCategory, 'all'> }][]).filter(
      ([, meta]) => logCategory === 'all' || meta.category === logCategory
    );
  }, [logCategory]);

  const filteredLogs = useMemo(() => {
    return logs.filter((entry) => {
      const cat = ACTIVITY_JOB_META[entry.jobType]?.category ?? 'access';
      if (logCategory !== 'all' && cat !== logCategory) return false;
      if (filterJob !== 'all' && entry.jobType !== filterJob) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const label = ACTIVITY_JOB_META[entry.jobType]?.label || entry.jobType;
        const hay = `${entry.userEmail} ${entry.userDisplayName || ''} ${entry.detail || ''} ${label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, logCategory, filterJob, search]);

  const handleSetApproval = async (
    entry: UserApprovalEntry,
    nextStatus: UserApprovalStatus,
    note?: string
  ) => {
    setError(null);
    setBusyUid(entry.uid);
    try {
      await updateUserApprovalStatus({
        uid: entry.uid,
        userEmail: entry.userEmail,
        status: nextStatus,
        note,
      });
      setApprovals((prev) =>
        prev.map((item) =>
          item.uid === entry.uid
            ? { ...item, status: nextStatus, note: note !== undefined ? note.trim() : item.note }
            : item
        )
      );
      if (editingNoteUid === entry.uid) {
        setEditingNoteUid(null);
        setNoteDraft('');
      }
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, 'Failed to update user approval status.'));
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeleteApproval = async (entry: UserApprovalEntry) => {
    setError(null);
    setBusyUid(entry.uid);
    try {
      await deleteUserApproval(entry.uid, entry.userEmail);
      setApprovals((prev) => prev.filter((item) => item.uid !== entry.uid));
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, 'Failed to remove user record.'));
    } finally {
      setBusyUid(null);
    }
  };

  const handleAddSingleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPreApproveNotice(null);
    setPreApproveBusy(true);
    try {
      await addAllowedEmail(singleEmail, singleEmailNote);
      setPreApproveNotice(`Pre-approved ${singleEmail.trim().toLowerCase()}.`);
      setSingleEmail('');
      setSingleEmailNote('');
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, 'Could not pre-approve email.'));
    } finally {
      setPreApproveBusy(false);
    }
  };

  const handleBulkPreApprove = async (rawText: string) => {
    setError(null);
    setPreApproveNotice(null);
    const { valid, invalid } = parseBulkEmails(rawText);
    if (valid.length === 0) {
      setError('No valid email addresses found in the pasted text or CSV file.');
      return;
    }
    setPreApproveBusy(true);
    try {
      const { added } = await bulkAddAllowedEmails(valid, bulkNote);
      setPreApproveNotice(
        `Pre-approved ${added} email${added === 1 ? '' : 's'}${
          invalid.length > 0 ? ` (${invalid.length} invalid skipped)` : ''
        }.`
      );
      setBulkInput('');
      setBulkNote('');
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, 'Bulk pre-approval failed.'));
    } finally {
      setPreApproveBusy(false);
    }
  };

  const handleCsvUpload = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      await handleBulkPreApprove(text);
    } catch {
      setError(`Could not read "${file.name}".`);
    }
  };

  const handleRemoveAllowed = async (email: string) => {
    setError(null);
    try {
      await removeAllowedEmail(email);
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, 'Could not remove pre-approved email.'));
    }
  };

  const handleAddCoAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAdminNotice(null);
    setAdminBusy(true);
    try {
      await addCoAdmin(newAdminEmail);
      setAdminNotice(`Added co-admin: ${newAdminEmail.trim().toLowerCase()}.`);
      setNewAdminEmail('');
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, 'Could not add co-admin.'));
    } finally {
      setAdminBusy(false);
    }
  };

  const handleRemoveCoAdmin = async (email: string) => {
    setError(null);
    setAdminNotice(null);
    try {
      await removeCoAdmin(email);
      setAdminNotice(`Removed co-admin: ${email}.`);
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, 'Could not remove co-admin.'));
    }
  };

  const handleDeleteLog = async (id: string) => {
    try {
      await deleteActivityLog(id);
      setLogs((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, 'Failed to delete log entry.'));
    }
  };

  const handleExportCsv = () => {
    const headers = ['Timestamp', 'User Email', 'Display Name', 'Category', 'Job Type', 'Style', 'Mode', 'Detail'];
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = filteredLogs.map((e) => {
      const ts = e.createdAt ? e.createdAt.toDate().toISOString() : '';
      const meta = ACTIVITY_JOB_META[e.jobType];
      return [
        ts,
        e.userEmail,
        e.userDisplayName || '',
        meta?.category || 'access',
        meta?.label || e.jobType,
        e.targetStyle,
        e.paperMode,
        e.detail || '',
      ]
        .map((c) => escape(String(c)))
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Formattix_Activity_Log.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleClaimOwner = async () => {
    if (!user) return;
    setClaimError(null);
    setClaiming(true);
    try {
      await claimOwnerAdminRole(user);
      if (onAdminClaimed) onAdminClaimed();
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not initialize owner admin access.');
    } finally {
      setClaiming(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-[680px] px-6 py-16 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-err-soft)] text-[var(--color-err)]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--color-brand-navy)]">
          Administrator Access Required
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          User approvals, pre-approved email lists, and the activity log are strictly restricted to registered Formattix administrators in Firestore (<span className="font-mono text-xs">/admins</span>).
        </p>

        {user && (
          <div className="mt-6 rounded-xl border border-[var(--color-line)] bg-white p-5 text-left space-y-3">
            <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
              <strong className="text-[var(--color-brand-navy)]">First-time owner setup:</strong> If you are the owner configured in <span className="font-mono">firestore.rules</span> and have already published the rules in Firebase Console, click below once to register <span className="font-mono">{user.email}</span> in <span className="font-mono">/admins</span>.
            </p>
            {claimError && (
              <p className="rounded-lg bg-[var(--color-err-soft)] px-3 py-2 text-xs text-[var(--color-err)]">
                {claimError}
              </p>
            )}
            <button
              type="button"
              disabled={claiming}
              onClick={() => void handleClaimOwner()}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-brand-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4 text-[#2DD4CF]" aria-hidden="true" />
              <span>{claiming ? 'Initializing…' : 'Initialize Owner Admin Access'}</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-10">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--color-brand-navy)]">
            Admin Panel
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-ink-muted)]">
            Pre-approve emails, manage signed-in users, add co-admins, and audit approval &amp; file operations via category menus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void (adminTab === 'approvals' ? loadApprovals() : loadLogs())}
            disabled={adminTab === 'approvals' ? approvalsLoading : loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--color-brand-navy)] hover:border-[var(--color-brand-blue)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${(adminTab === 'approvals' ? approvalsLoading : loading) ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          {adminTab === 'logs' && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-navy)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] cursor-pointer disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5 text-[#2DD4CF]" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Admin Tab Switcher */}
      <div className="mb-6 flex w-fit flex-wrap items-center gap-1 rounded-xl border border-[var(--color-line)] bg-white p-1">
        <button
          type="button"
          onClick={() => setAdminTab('approvals')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            adminTab === 'approvals'
              ? 'bg-[var(--color-brand-navy)] text-white'
              : 'text-[var(--color-ink-muted)] hover:text-[var(--color-brand-navy)]'
          }`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span>User Approvals</span>
          {approvalCounts.pending > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-[#041633] tabular-nums">
              {approvalCounts.pending}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('logs')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            adminTab === 'logs'
              ? 'bg-[var(--color-brand-navy)] text-white'
              : 'text-[var(--color-ink-muted)] hover:text-[var(--color-brand-navy)]'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Activity Log ({logs.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('admins')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            adminTab === 'admins'
              ? 'bg-[var(--color-brand-navy)] text-white'
              : 'text-[var(--color-ink-muted)] hover:text-[var(--color-brand-navy)]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Admins ({admins.length})</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-[var(--color-err-soft)] px-4 py-3 text-sm text-[var(--color-err)]">
          {error}
        </div>
      )}

      {/* ---------------- TAB 1: USER APPROVALS + PRE-APPROVAL ---------------- */}
      {adminTab === 'approvals' && (
        <div className="space-y-6">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--color-line)] bg-white p-4">
              <div className="text-[11px] font-medium text-[var(--color-ink-faint)]">Signed-In Users</div>
              <div className="mt-1 text-2xl font-bold text-[var(--color-brand-navy)] tabular-nums">
                {approvalCounts.total}
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="text-[11px] font-medium text-[var(--color-warn)]">Pending Approval</div>
              <div className="mt-1 text-2xl font-bold text-[var(--color-warn)] tabular-nums">
                {approvalCounts.pending}
              </div>
            </div>
            <div className="rounded-xl border border-teal-200 bg-[var(--color-brand-teal-soft)]/50 p-4">
              <div className="text-[11px] font-medium text-[var(--color-brand-teal-dark)]">Approved</div>
              <div className="mt-1 text-2xl font-bold text-[var(--color-brand-teal-dark)] tabular-nums">
                {approvalCounts.approved}
              </div>
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4">
              <div className="text-[11px] font-medium text-[var(--color-brand-blue)]">Pre-Approved Emails</div>
              <div className="mt-1 text-2xl font-bold text-[var(--color-brand-blue)] tabular-nums">
                {allowedEmails.length}
              </div>
            </div>
          </div>

          {/* Pre-Approve Users by Email (Single + Bulk Paste / CSV) */}
          <div className="rounded-xl border border-teal-200 bg-gradient-to-br from-white via-[#F6FCFC] to-[#EEF7FF] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#007A82] text-white">
                  <MailPlus className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--color-brand-navy)]">
                    Pre-Approve Users by Email
                  </h2>
                  <p className="text-xs text-[var(--color-ink-muted)]">
                    Authorize individuals or an entire cohort/CSV before their first Google Sign-In.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-[var(--color-line)] bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setBulkMode(false)}
                  className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                    !bulkMode ? 'bg-[var(--color-brand-navy)] text-white' : 'text-[var(--color-ink-muted)]'
                  }`}
                >
                  Single Email
                </button>
                <button
                  type="button"
                  onClick={() => setBulkMode(true)}
                  className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                    bulkMode ? 'bg-[var(--color-brand-navy)] text-white' : 'text-[var(--color-ink-muted)]'
                  }`}
                >
                  Bulk Paste / CSV
                </button>
              </div>
            </div>

            {!bulkMode ? (
              <form
                onSubmit={(e) => void handleAddSingleEmail(e)}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
              >
                <input
                  type="email"
                  required
                  value={singleEmail}
                  onChange={(e) => setSingleEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="flex-1 rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={200}
                  value={singleEmailNote}
                  onChange={(e) => setSingleEmailNote(e.target.value)}
                  placeholder="Note (optional, e.g., ENGL 212)"
                  className="sm:w-56 rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={preApproveBusy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#007A82] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006168] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{preApproveBusy ? 'Adding…' : 'Pre-Approve'}</span>
                </button>
              </form>
            ) : (
              <div className="space-y-3">
                <textarea
                  rows={4}
                  value={bulkInput}
                  onChange={(e) => setBulkInput(e.target.value)}
                  placeholder={'Paste emails separated by commas, semicolons, tabs, or new lines:\nstudent1@university.edu\nstudent2@university.edu, reviewer@journal.org'}
                  className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 font-mono text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    maxLength={200}
                    value={bulkNote}
                    onChange={(e) => setBulkNote(e.target.value)}
                    placeholder="Cohort / note for batch (optional)"
                    className="flex-1 min-w-[180px] rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={preApproveBusy}
                    onClick={() => csvInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-xs font-semibold text-[var(--color-brand-navy)] hover:border-[var(--color-brand-blue)] cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5 text-[var(--color-brand-blue)]" aria-hidden="true" />
                    <span>Upload CSV</span>
                  </button>
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,.txt,text/csv,text/plain"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      void handleCsvUpload(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={preApproveBusy || !bulkInput.trim()}
                    onClick={() => void handleBulkPreApprove(bulkInput)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#007A82] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006168] disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{preApproveBusy ? 'Importing…' : 'Pre-Approve Batch'}</span>
                  </button>
                </div>
              </div>
            )}

            {preApproveNotice && (
              <p className="text-xs font-medium text-[#007A82]">{preApproveNotice}</p>
            )}

            {allowedEmails.length > 0 && (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-[var(--color-line)] bg-white subtle-scroll">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-[var(--color-surface-subtle)] text-[var(--color-brand-navy)]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Email</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Note</th>
                      <th className="px-3 py-2 text-right font-semibold">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-line)]">
                    {allowedEmails.map((item) => {
                      const signedIn = signedInEmailSet.has(item.email.toLowerCase());
                      return (
                        <tr key={item.email} className="hover:bg-[var(--color-surface-subtle)]/40">
                          <td className="px-3 py-2 font-mono text-[11px] text-[var(--color-brand-navy)]">
                            {item.email}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {signedIn ? (
                              <span className="text-[11px] font-medium text-[#007A82]">Signed in</span>
                            ) : (
                              <span className="text-[11px] text-[var(--color-ink-faint)]">Awaiting sign-in</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-[11px] text-[var(--color-ink-muted)] truncate max-w-[200px]">
                            {item.note || '—'}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => void handleRemoveAllowed(item.email)}
                              aria-label={`Remove ${item.email}`}
                              className="rounded p-1 text-[var(--color-ink-faint)] hover:bg-[var(--color-err-soft)] hover:text-[var(--color-err)] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Registered Users Filters */}
          <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-line)] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={approvalSearch}
                onChange={(e) => setApprovalSearch(e.target.value)}
                placeholder="Search signed-in user…"
                className="w-64 rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
              />
              <select
                aria-label="Filter by approval status"
                value={approvalStatusFilter}
                onChange={(e) => setApprovalStatusFilter(e.target.value as 'all' | UserApprovalStatus)}
                className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending only</option>
                <option value="approved">Approved only</option>
                <option value="rejected">Rejected / Revoked only</option>
              </select>
            </div>
            <span className="text-xs text-[var(--color-ink-faint)] tabular-nums">
              {filteredApprovals.length} user{filteredApprovals.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Registered Users Table */}
          <div className="overflow-x-auto rounded-xl border border-[var(--color-line)] bg-white">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-subtle)] text-[var(--color-brand-navy)]">
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Requested / Updated</th>
                  <th className="px-4 py-3 font-semibold">Admin Note</th>
                  <th className="px-4 py-3 text-right font-semibold">Access Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {approvalsLoading && approvals.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--color-ink-muted)]">
                      Loading user approval records…
                    </td>
                  </tr>
                ) : filteredApprovals.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--color-ink-muted)]">
                      No matching users found. New users appear automatically after signing in with Google.
                    </td>
                  </tr>
                ) : (
                  filteredApprovals.map((entry) => {
                    const isBusy = busyUid === entry.uid;
                    const reqTs = entry.requestedAt ? entry.requestedAt.toDate().toLocaleString() : 'Pending…';
                    const updTs = entry.updatedAt ? entry.updatedAt.toDate().toLocaleString() : '';
                    const isEditingNote = editingNoteUid === entry.uid;

                    return (
                      <tr key={entry.uid} className="hover:bg-[var(--color-surface-subtle)]/50">
                        <td className="px-4 py-3">
                          <div className="font-medium text-[var(--color-brand-navy)]">
                            {entry.userDisplayName || 'Google User'}
                          </div>
                          <div className="text-[11px] text-[var(--color-ink-faint)]" title={`UID: ${entry.uid}`}>
                            {entry.userEmail}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {entry.status === 'approved' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-brand-teal-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-brand-teal-dark)]">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Approved
                            </span>
                          ) : entry.status === 'rejected' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-err-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-err)]">
                              <XCircle className="h-3 w-3" aria-hidden="true" />
                              Revoked / Rejected
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-warn-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-warn)]">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[var(--color-ink-muted)] tabular-nums whitespace-nowrap">
                          <div>Req: {reqTs}</div>
                          {updTs && updTs !== reqTs && (
                            <div className="text-[10px] text-[var(--color-ink-faint)]">Upd: {updTs}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 max-w-[230px]">
                          {isEditingNote ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={noteDraft}
                                maxLength={200}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                placeholder="Short note (optional)"
                                className="w-full rounded border border-[var(--color-line-strong)] px-2 py-1 text-[11px] focus:border-[var(--color-brand-blue)] focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSetApproval(entry, entry.status, noteDraft)}
                                className="rounded bg-[var(--color-brand-navy)] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[var(--color-brand-blue)] cursor-pointer disabled:opacity-50"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteUid(null);
                                  setNoteDraft('');
                                }}
                                className="rounded border border-[var(--color-line)] px-2 py-1 text-[10px] text-[var(--color-ink-muted)] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteUid(entry.uid);
                                setNoteDraft(entry.note || '');
                              }}
                              className="text-left text-[11px] text-[var(--color-ink-muted)] hover:text-[var(--color-brand-blue)] cursor-pointer truncate max-w-[210px]"
                              title="Click to add or edit note"
                            >
                              {entry.note || <span className="italic text-[var(--color-ink-faint)]">Add note…</span>}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {entry.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSetApproval(entry, 'approved')}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#007A82] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#006168] disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                <span>Approve</span>
                              </button>
                            )}
                            {entry.status !== 'rejected' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSetApproval(entry, 'rejected')}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[var(--color-err)] hover:bg-[var(--color-err-soft)] disabled:opacity-50 cursor-pointer"
                              >
                                <XCircle className="h-3 w-3" aria-hidden="true" />
                                <span>{entry.status === 'approved' ? 'Revoke' : 'Reject'}</span>
                              </button>
                            )}
                            {entry.status === 'rejected' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSetApproval(entry, 'pending')}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] disabled:opacity-50 cursor-pointer"
                              >
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                <span>Pending</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteApproval(entry)}
                              aria-label="Remove user record"
                              title="Delete approval record"
                              className="rounded p-1.5 text-[var(--color-ink-faint)] hover:bg-[var(--color-err-soft)] hover:text-[var(--color-err)] disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ---------------- TAB 2: MENU-DRIVEN ACTIVITY LOG ---------------- */}
      {adminTab === 'logs' && (
        <div className="space-y-4">
          {/* Category Menu Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORY_TABS.map((cat) => {
              const active = logCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setLogCategory(cat.id);
                    setFilterJob('all');
                  }}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--color-brand-navy)] bg-[var(--color-brand-navy)] text-white'
                      : 'border-[var(--color-line-strong)] bg-white text-[var(--color-ink-muted)] hover:border-[var(--color-brand-blue)] hover:text-[var(--color-brand-blue)]'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-[var(--color-surface-subtle)] text-[var(--color-ink-muted)]'
                    }`}
                  >
                    {categoryCounts[cat.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Sub-Operation Menu */}
          <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-line)] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email, action, or detail…"
                className="w-64 rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
              />
              <select
                aria-label="Filter by operation"
                value={filterJob}
                onChange={(e) => setFilterJob(e.target.value)}
                className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
              >
                <option value="all">
                  All in {CATEGORY_TABS.find((c) => c.id === logCategory)?.label}
                </option>
                {availableJobsForCategory.map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
            <span className="text-xs text-[var(--color-ink-faint)] tabular-nums">
              {filteredLogs.length} record{filteredLogs.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Log Table */}
          <div className="overflow-x-auto rounded-xl border border-[var(--color-line)] bg-white">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-subtle)] text-[var(--color-brand-navy)]">
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Category / Action</th>
                  <th className="px-4 py-3 font-semibold">Style / Mode</th>
                  <th className="px-4 py-3 font-semibold">Detail</th>
                  <th className="px-4 py-3 text-right font-semibold">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {loading && logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-ink-muted)]">
                      Loading activity log…
                    </td>
                  </tr>
                ) : filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-ink-muted)]">
                      No matching audit log entries found.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((entry) => {
                    const ts = entry.createdAt ? entry.createdAt.toDate().toLocaleString() : 'Pending…';
                    const meta = ACTIVITY_JOB_META[entry.jobType];
                    return (
                      <tr key={entry.id} className="hover:bg-[var(--color-surface-subtle)]/50">
                        <td className="px-4 py-3 font-mono text-[11px] text-[var(--color-ink-muted)] tabular-nums whitespace-nowrap">
                          {ts}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[var(--color-brand-navy)]">
                            {entry.userDisplayName || 'Google User'}
                          </div>
                          <div className="text-[11px] text-[var(--color-ink-faint)]">
                            {entry.userEmail}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-medium text-[var(--color-brand-teal-dark)]">
                            {meta?.label || entry.jobType}
                          </div>
                          <div className="text-[10px] capitalize text-[var(--color-ink-faint)]">
                            {meta?.category || 'access'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-ink-muted)] whitespace-nowrap">
                          {entry.targetStyle === 'none'
                            ? '—'
                            : `${entry.targetStyle.toUpperCase()}${
                                entry.paperMode !== 'none' ? ` · ${entry.paperMode}` : ''
                              }`}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-ink-muted)] max-w-[260px] truncate" title={entry.detail}>
                          {entry.detail || '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteLog(entry.id)}
                            aria-label="Delete log entry"
                            className="rounded p-1.5 text-[var(--color-ink-faint)] hover:bg-[var(--color-err-soft)] hover:text-[var(--color-err)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ---------------- TAB 3: DYNAMIC ADMINS ---------------- */}
      {adminTab === 'admins' && (
        <div className="space-y-5 max-w-3xl">
          <div className="rounded-xl border border-[var(--color-line)] bg-white p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-brand-navy)]">
                Add Co-Administrator
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                Co-admins can approve/revoke users, manage pre-approved emails, and inspect audit logs without modifying code or Firestore rules.
              </p>
            </div>
            <form onSubmit={(e) => void handleAddCoAdmin(e)} className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="coadmin@institution.edu"
                className="flex-1 rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={adminBusy}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-brand-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] disabled:opacity-50 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5 text-[#2DD4CF]" aria-hidden="true" />
                <span>{adminBusy ? 'Adding…' : 'Add Co-Admin'}</span>
              </button>
            </form>
            {adminNotice && (
              <p className="text-xs font-medium text-[#007A82]">{adminNotice}</p>
            )}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--color-line)] bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-subtle)] text-[var(--color-brand-navy)]">
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Added By</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {admins.map((a) => (
                  <tr key={a.email}>
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--color-brand-navy)]">
                      {a.email}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          a.role === 'owner'
                            ? 'bg-[var(--color-brand-navy)] text-white'
                            : 'bg-[var(--color-brand-teal-soft)] text-[var(--color-brand-teal-dark)]'
                        }`}
                      >
                        {a.role === 'owner' ? 'Owner' : 'Co-Admin'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--color-ink-muted)]">{a.addedBy || '—'}</td>
                    <td className="px-4 py-3 text-right">
                      {a.role === 'owner' ? (
                        <span className="text-[11px] text-[var(--color-ink-faint)]">Protected</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleRemoveCoAdmin(a.email)}
                          className="rounded p-1.5 text-[var(--color-ink-faint)] hover:bg-[var(--color-err-soft)] hover:text-[var(--color-err)] cursor-pointer"
                          aria-label={`Remove co-admin ${a.email}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

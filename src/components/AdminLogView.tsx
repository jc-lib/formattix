import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  deleteActivityLog,
  deleteUserApproval,
  fetchActivityLogs,
  fetchAllUserApprovals,
  isUserAdmin,
  subscribeToAllApprovals,
  updateUserApprovalStatus,
  type ActivityJobType,
  type ActivityLogEntry,
  type UserApprovalEntry,
  type UserApprovalStatus,
} from '../lib/firebase';

const JOB_LABELS: Record<ActivityJobType, string> = {
  user_sign_in: 'Google Sign-In',
  upload_docx: 'Upload .docx',
  load_sample_draft: 'Load Sample Draft',
  download_template_docx: 'Download Template (.docx)',
  download_formatted_docx: 'Download Formatted (.docx)',
  download_change_report: 'Download Report (.txt)',
  import_citations: 'Import BibTeX / RIS / CSV',
};

type AdminTab = 'approvals' | 'logs';

interface AdminLogViewProps {
  user: User | null;
}

export function AdminLogView({ user }: AdminLogViewProps) {
  const isAdmin = isUserAdmin(user);
  const [adminTab, setAdminTab] = useState<AdminTab>('approvals');

  // ---- User Approvals state ----
  const [approvals, setApprovals] = useState<UserApprovalEntry[]>([]);
  const [approvalsLoading, setApprovalsLoading] = useState(false);
  const [approvalSearch, setApprovalSearch] = useState('');
  const [approvalStatusFilter, setApprovalStatusFilter] = useState<'all' | UserApprovalStatus>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [editingNoteUid, setEditingNoteUid] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // ---- Activity Log state ----
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
      setError(err instanceof Error ? err.message : 'Could not load user approvals.');
    } finally {
      setApprovalsLoading(false);
    }
  };

  const loadLogs = async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchActivityLogs(200);
      setLogs(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load activity log.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    setApprovalsLoading(true);
    const unsub = subscribeToAllApprovals(
      (rows) => {
        setApprovals(rows);
        setApprovalsLoading(false);
      },
      (err) => {
        setError(err.message || 'Could not subscribe to user approvals.');
        setApprovalsLoading(false);
      }
    );
    void loadLogs();
    return unsub;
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

  const filtered = useMemo(() => {
    return logs.filter((entry) => {
      if (filterJob !== 'all' && entry.jobType !== filterJob) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${entry.userEmail} ${entry.userDisplayName || ''} ${entry.detail || ''} ${JOB_LABELS[entry.jobType] || entry.jobType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, filterJob, search]);

  const handleSetApproval = async (
    entry: UserApprovalEntry,
    nextStatus: UserApprovalStatus,
    note?: string
  ) => {
    setError(null);
    setBusyUid(entry.uid);
    try {
      await updateUserApprovalStatus({ uid: entry.uid, status: nextStatus, note });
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
      setError(err instanceof Error ? err.message : 'Failed to update user approval status.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeleteApproval = async (uid: string) => {
    setError(null);
    setBusyUid(uid);
    try {
      await deleteUserApproval(uid);
      setApprovals((prev) => prev.filter((item) => item.uid !== uid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove user record.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteActivityLog(id);
      setLogs((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete log entry.');
    }
  };

  const handleExportCsv = () => {
    const headers = ['Timestamp', 'User Email', 'Display Name', 'Job Type', 'Style', 'Mode', 'Detail'];
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = filtered.map((e) => {
      const ts = e.createdAt ? e.createdAt.toDate().toISOString() : '';
      return [
        ts,
        e.userEmail,
        e.userDisplayName || '',
        JOB_LABELS[e.jobType] || e.jobType,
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

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-[700px] px-6 py-16 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-err-soft)] text-[var(--color-err)]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--color-brand-navy)]">
          Administrator Access Required
        </h1>
        <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
          User approvals and the operational activity log are strictly restricted to the verified administrator account ({ADMIN_EMAIL}).
        </p>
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
            Approve or revoke user upload/download access and inspect lightweight operational timestamps. No documents are ever stored.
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
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-navy)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] cursor-pointer disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5 text-[#2DD4CF]" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Switcher */}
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
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-[var(--color-err-soft)] px-4 py-3 text-sm text-[var(--color-err)]">
          {error}
        </div>
      )}

      {/* ---------------- TAB 1: USER APPROVALS ---------------- */}
      {adminTab === 'approvals' && (
        <div className="space-y-5">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--color-line)] bg-white p-4">
              <div className="text-[11px] font-medium text-[var(--color-ink-faint)]">Total Registered</div>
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
            <div className="rounded-xl border border-red-200 bg-[var(--color-err-soft)]/50 p-4">
              <div className="text-[11px] font-medium text-[var(--color-err)]">Rejected / Revoked</div>
              <div className="mt-1 text-2xl font-bold text-[var(--color-err)] tabular-nums">
                {approvalCounts.rejected}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-subtle)]/70 px-4 py-3 text-xs text-[var(--color-ink-muted)]">
            Users appear automatically here as <strong className="text-[var(--color-brand-navy)]">Pending</strong> the first time they sign in with Google. Without your approval, <strong className="text-[var(--color-brand-navy)]">no non-admin user can upload or download any file</strong> (enforced both in the UI and by Firestore security rules). Your administrator account ({ADMIN_EMAIL}) is always allowed.
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-line)] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={approvalSearch}
                onChange={(e) => setApprovalSearch(e.target.value)}
                placeholder="Search email, name, or note…"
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

          {/* Approvals Table */}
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
                    const reqTs = entry.requestedAt
                      ? entry.requestedAt.toDate().toLocaleString()
                      : 'Pending…';
                    const updTs = entry.updatedAt
                      ? entry.updatedAt.toDate().toLocaleString()
                      : '';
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
                              onClick={() => void handleDeleteApproval(entry.uid)}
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

      {/* ---------------- TAB 2: ACTIVITY LOG ---------------- */}
      {adminTab === 'logs' && (
        <div>
          {/* Filters */}
          <div className="mb-5 flex flex-col gap-3 rounded-xl border border-[var(--color-line)] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email or detail…"
                className="w-60 rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
              />
              <select
                aria-label="Filter by job type"
                value={filterJob}
                onChange={(e) => setFilterJob(e.target.value)}
                className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs focus:border-[var(--color-brand-blue)] focus:outline-none"
              >
                <option value="all">All operations</option>
                {Object.entries(JOB_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <span className="text-xs text-[var(--color-ink-faint)] tabular-nums">
              {filtered.length} record{filtered.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-[var(--color-line)] bg-white">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-subtle)] text-[var(--color-brand-navy)]">
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Job Performed</th>
                  <th className="px-4 py-3 font-semibold">Style / Mode</th>
                  <th className="px-4 py-3 font-semibold">Detail</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {loading && logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-ink-muted)]">
                      Loading activity log…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-ink-muted)]">
                      No matching activity log entries found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((entry) => {
                    const ts = entry.createdAt
                      ? entry.createdAt.toDate().toLocaleString()
                      : 'Pending…';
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
                        <td className="px-4 py-3 font-medium text-[var(--color-brand-teal-dark)] whitespace-nowrap">
                          {JOB_LABELS[entry.jobType] || entry.jobType}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-ink-muted)] whitespace-nowrap">
                          {entry.targetStyle === 'none'
                            ? '—'
                            : `${entry.targetStyle.toUpperCase()}${
                                entry.paperMode !== 'none' ? ` · ${entry.paperMode}` : ''
                              }`}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-ink-muted)] max-w-[260px] truncate">
                          {entry.detail || '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDelete(entry.id)}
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
    </div>
  );
}

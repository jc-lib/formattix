import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  deleteActivityLog,
  fetchActivityLogs,
  isUserAdmin,
  type ActivityJobType,
  type ActivityLogEntry,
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

interface AdminLogViewProps {
  user: User | null;
}

export function AdminLogView({ user }: AdminLogViewProps) {
  const isAdmin = isUserAdmin(user);
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterJob, setFilterJob] = useState<string>('all');
  const [search, setSearch] = useState('');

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
    void loadLogs();
  }, [isAdmin]);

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
          The operational activity log is strictly restricted to the verified administrator account ({ADMIN_EMAIL}).
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-10">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--color-brand-navy)]">
            Admin Activity Log
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-ink-muted)]">
            Records verified timestamps and job types only. No user documents or text are ever stored.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadLogs()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--color-brand-navy)] hover:border-[var(--color-brand-blue)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-navy)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] cursor-pointer disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 text-[#2DD4CF]" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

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

      {error && (
        <div className="mb-4 rounded-lg bg-[var(--color-err-soft)] px-4 py-3 text-sm text-[var(--color-err)]">
          {error}
        </div>
      )}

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
  );
}

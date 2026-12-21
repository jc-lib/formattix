import { useState } from 'react';
import { X } from 'lucide-react';
import type { CitationRecord, CitationType, ParsedAuthor } from '../types/document';
import { createId } from '../lib/caseUtils';

interface CitationEditorModalProps {
  citation: CitationRecord | null;
  onSave: (updated: CitationRecord) => void;
  onClose: () => void;
}

function authorsToText(authors: ParsedAuthor[]): string {
  return authors
    .map((a) => {
      const given = [a.firstName, a.middleInitial].filter(Boolean).join(' ');
      return given ? `${a.lastName}, ${given}` : a.lastName;
    })
    .join('; ');
}

function textToAuthors(input: string): ParsedAuthor[] {
  return input
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      if (part.includes(',')) {
        const [lastName, given] = part.split(',').map((p) => p.trim());
        const tokens = (given || '').split(/\s+/).filter(Boolean);
        const firstName = tokens[0] || '';
        return {
          lastName: lastName || part,
          firstName,
          middleInitial: tokens.slice(1).join(' ') || undefined,
          raw: part,
          isInitialOnly: /^[A-Z]\.?$/.test(firstName),
        };
      }
      const words = part.split(/\s+/).filter(Boolean);
      const lastName = words.pop() || part;
      const firstName = words[0] || '';
      return {
        lastName,
        firstName,
        middleInitial: words.slice(1).join(' ') || undefined,
        raw: part,
        isInitialOnly: /^[A-Z]\.?$/.test(firstName),
      };
    });
}

export function CitationEditorModal({ citation, onSave, onClose }: CitationEditorModalProps) {
  const [type, setType] = useState<CitationType>(citation?.type ?? 'journal');
  const [authorsText, setAuthorsText] = useState(
    citation ? authorsToText(citation.authors) : ''
  );
  const [year, setYear] = useState(citation?.year ?? '');
  const [monthDay, setMonthDay] = useState(citation?.monthDay ?? '');
  const [title, setTitle] = useState(citation?.title ?? '');
  const [containerTitle, setContainerTitle] = useState(citation?.containerTitle ?? '');
  const [volume, setVolume] = useState(citation?.volume ?? '');
  const [issue, setIssue] = useState(citation?.issue ?? '');
  const [pages, setPages] = useState(citation?.pages ?? '');
  const [publisher, setPublisher] = useState(citation?.publisher ?? '');
  const [editors, setEditors] = useState(citation?.editors ?? '');
  const [doi, setDoi] = useState(citation?.doi ?? '');
  const [url, setUrl] = useState(citation?.url ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const record: CitationRecord = {
      id: citation?.id ?? createId('ref'),
      sourceBlockId: citation?.sourceBlockId,
      type,
      sourceStyle: citation?.sourceStyle ?? 'unknown',
      rawText: citation?.rawText || `${authorsText} (${year}). ${title}`,
      authors: textToAuthors(authorsText),
      year: year.trim() || 'n.d.',
      monthDay: monthDay.trim() || undefined,
      title: title.trim(),
      containerTitle: containerTitle.trim(),
      volume: volume.trim() || undefined,
      issue: issue.trim() || undefined,
      pages: pages.trim() || undefined,
      publisher: publisher.trim() || undefined,
      editors: editors.trim() || undefined,
      doi: doi.trim() || undefined,
      url: url.trim() || undefined,
      confidence: 'high',
      notes: ['Verified via structured editor.'],
      manuallyEdited: true,
    };
    onSave(record);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-xl rounded-xl border border-[var(--color-line)] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--color-line)] px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-[var(--color-ink)]">
            {citation ? 'Edit Reference Entry' : 'Add Reference Entry'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="rounded-md p-1.5 text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5 subtle-scroll">
          {citation?.rawText && (
            <div className="rounded-lg bg-[var(--color-surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--color-ink-muted)]">
              <span className="font-medium text-[var(--color-ink)]">Original text: </span>
              {citation.rawText}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Source Type
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CitationType)}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value="journal">Journal Article</option>
                <option value="book">Book</option>
                <option value="chapter">Book Chapter / Edited Volume</option>
                <option value="website">Website / Online Article</option>
                <option value="report">Report / Thesis</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-[var(--color-ink)]">
                Year
                <input
                  type="text"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="2024"
                  className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
                />
              </label>
              <label className="block text-xs font-medium text-[var(--color-ink)]">
                Month / Day
                <input
                  type="text"
                  value={monthDay}
                  onChange={(e) => setMonthDay(e.target.value)}
                  placeholder="Mar. 15"
                  className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
                />
              </label>
            </div>
          </div>

          <label className="block text-xs font-medium text-[var(--color-ink)]">
            Authors (separate multiple authors with semicolons; use &ldquo;Last, First M.&rdquo;)
            <input
              type="text"
              value={authorsText}
              onChange={(e) => setAuthorsText(e.target.value)}
              placeholder="Smith, John A.; Doe, Jane B."
              className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
            />
          </label>

          <label className="block text-xs font-medium text-[var(--color-ink)]">
            Title of Work
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Effects of structured outlining on writing clarity"
              className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
            />
          </label>

          {(type === 'journal' || type === 'chapter' || type === 'website') && (
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              {type === 'journal' ? 'Journal Name' : type === 'chapter' ? 'Book Title' : 'Website / Publication Name'}
              <input
                type="text"
                value={containerTitle}
                onChange={(e) => setContainerTitle(e.target.value)}
                placeholder={type === 'journal' ? 'Journal of Academic Writing' : 'Handbook of Rhetoric'}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
          )}

          {type === 'chapter' && (
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Editors
              <input
                type="text"
                value={editors}
                onChange={(e) => setEditors(e.target.value)}
                placeholder="R. K. Johnson & M. Lee"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
          )}

          <div className="grid grid-cols-3 gap-3">
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Volume
              <input
                type="text"
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
                placeholder="12"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Issue
              <input
                type="text"
                value={issue}
                onChange={(e) => setIssue(e.target.value)}
                placeholder="3"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Pages
              <input
                type="text"
                value={pages}
                onChange={(e) => setPages(e.target.value)}
                placeholder="45–67"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-[var(--color-ink)]">
            Publisher (for books, chapters, reports)
            <input
              type="text"
              value={publisher}
              onChange={(e) => setPublisher(e.target.value)}
              placeholder="Oxford University Press"
              className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              DOI
              <input
                type="text"
                value={doi}
                onChange={(e) => setDoi(e.target.value)}
                placeholder="https://doi.org/10.xxxx/xxxx"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              URL (if no DOI)
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.org/article"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[var(--color-line)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--color-line-strong)] px-4 py-2 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--color-accent-hover)] cursor-pointer"
            >
              Save Reference
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, ExternalLink } from 'lucide-react';
import {
  OFFICIAL_STYLE_LINKS,
  STYLE_GUIDE_SECTIONS,
  STYLE_PROFILES,
} from '../lib/styleProfiles';

function renderInlineEmphasis(text: string) {
  const parts = text.split(/(\*[^*]+\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('*') && part.endsWith('*') ? (
      <em key={idx} className="italic">
        {part.slice(1, -1)}
      </em>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export function StyleGuideView() {
  // Keep only the first section expanded by default to minimize scroll effort
  const [openIds, setOpenIds] = useState<string[]>([STYLE_GUIDE_SECTIONS[0].id]);

  const toggleSection = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allOpen = openIds.length === STYLE_GUIDE_SECTIONS.length;

  const handleToggleAll = () => {
    if (allOpen) {
      setOpenIds([]);
    } else {
      setOpenIds(STYLE_GUIDE_SECTIONS.map((s) => s.id));
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--color-brand-navy)] text-balance">
            Style Guides &amp; Formatting Reference
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Expand any section below to inspect the rules currently implemented in Formattix, or visit the official style manuals linked at the bottom for specialized edge cases.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleAll}
          className="inline-flex w-fit items-center gap-2 rounded-lg border border-[var(--color-line-strong)] bg-white px-4 py-2 text-xs font-semibold text-[var(--color-brand-navy)] transition-colors hover:border-[var(--color-brand-blue)] hover:text-[var(--color-brand-blue)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {allOpen ? (
            <>
              <ChevronsDownUp className="h-4 w-4 text-[var(--color-brand-teal-dark)]" aria-hidden="true" />
              <span>Collapse All</span>
            </>
          ) : (
            <>
              <ChevronsUpDown className="h-4 w-4 text-[var(--color-brand-teal-dark)]" aria-hidden="true" />
              <span>Expand All ({STYLE_GUIDE_SECTIONS.length})</span>
            </>
          )}
        </button>
      </div>

      {/* Concise Edition Overview */}
      <div className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-[var(--color-line)] bg-white p-5">
          <div className="text-xs font-medium text-[var(--color-brand-teal-dark)]">
            Social Sciences · Education · Research
          </div>
          <h2 className="mt-1 font-display text-lg font-semibold text-[var(--color-brand-navy)]">
            {STYLE_PROFILES.apa7.name}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            {STYLE_PROFILES.apa7.edition}. Covers both Student papers and Professional journal manuscripts with optional Abstract and Author Note.
          </p>
        </div>

        <div className="rounded-xl border border-[var(--color-line)] bg-white p-5">
          <div className="text-xs font-medium text-[var(--color-brand-blue)]">
            Humanities · Literature · Composition
          </div>
          <h2 className="mt-1 font-display text-lg font-semibold text-[var(--color-brand-navy)]">
            {STYLE_PROFILES.mla9.name}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            {STYLE_PROFILES.mla9.edition}. Uses the compact first-page four-line header, running author last name header, and Works Cited container system.
          </p>
        </div>
      </div>

      {/* Collapsible Rule Sections */}
      <div className="space-y-3">
        {STYLE_GUIDE_SECTIONS.map((section) => {
          const isOpen = openIds.includes(section.id);
          return (
            <div
              key={section.id}
              className="overflow-hidden rounded-xl border border-[var(--color-line)] bg-white"
            >
              <button
                type="button"
                onClick={() => toggleSection(section.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[var(--color-surface-subtle)]/70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-brand-teal)]"
              >
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[var(--color-brand-navy)] sm:text-[15px]">
                    {section.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--color-ink-faint)]">
                    {section.summary} · {section.rows.length} rules
                  </p>
                </div>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-[var(--color-brand-teal-dark)] transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <div className="overflow-x-auto border-t border-[var(--color-line)]">
                  <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-subtle)]">
                        <th className="w-1/5 px-5 py-3 text-xs font-semibold text-[var(--color-brand-navy)]">
                          Rule / Element
                        </th>
                        <th className="w-2/5 px-5 py-3 text-xs font-semibold text-[var(--color-brand-navy)]">
                          APA 7th Edition
                        </th>
                        <th className="w-2/5 px-5 py-3 text-xs font-semibold text-[var(--color-brand-navy)]">
                          MLA 9th Edition
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-line)]">
                      {section.rows.map((row) => (
                        <tr key={row.element} className="hover:bg-[var(--color-surface-subtle)]/40">
                          <td className="px-5 py-3 align-top font-medium text-[var(--color-brand-navy)]">
                            {row.element}
                          </td>
                          <td className="px-5 py-3 align-top leading-relaxed text-[var(--color-ink-muted)]">
                            {renderInlineEmphasis(row.apa7)}
                          </td>
                          <td className="px-5 py-3 align-top leading-relaxed text-[var(--color-ink-muted)]">
                            {renderInlineEmphasis(row.mla9)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Official External Resources for Complete & Specialized Rules */}
      <section className="mt-12 border-t border-[var(--color-line)] pt-8">
        <div className="mb-5 max-w-2xl">
          <h2 className="font-display text-xl font-semibold text-[var(--color-brand-navy)]">
            Official style manuals &amp; further reading
          </h2>
          <p className="mt-1.5 text-sm text-[var(--color-ink-muted)]">
            Because full manuals span hundreds of specialized source types (legal citations, archival media, multi-volume works, interviews), consult these authoritative references whenever you encounter an uncommon requirement.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {OFFICIAL_STYLE_LINKS.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between rounded-xl border border-[var(--color-line)] bg-white p-5 transition-colors hover:border-[var(--color-brand-blue)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-ink-faint)]">
                  <span>
                    <strong className="font-semibold text-[var(--color-brand-teal-dark)]">{link.style}</strong>
                    <span aria-hidden="true"> · </span>
                    <span>{link.organization}</span>
                  </span>
                  <ExternalLink
                    className="h-3.5 w-3.5 shrink-0 text-[var(--color-ink-faint)] transition-colors group-hover:text-[var(--color-brand-blue)]"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-2 text-sm font-semibold text-[var(--color-brand-navy)] group-hover:text-[var(--color-brand-blue)] transition-colors">
                  {link.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  {link.description}
                </p>
              </div>
              <span className="mt-3 text-xs font-medium text-[var(--color-brand-blue)]">
                Visit official resource &rarr;
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

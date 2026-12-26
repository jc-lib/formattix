import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Download, SlidersHorizontal } from 'lucide-react';
import type {
  CustomStyleProfile,
  FormattingOptions,
  PaperMode,
  PublicationType,
  StyleId,
  TemplateMetadata,
} from '../types/document';
import { formatShortTitle } from '../lib/caseUtils';
import {
  buildRequiredDeclarationBlocks,
  getEffectiveTargetStyle,
} from '../lib/customStyle';
import { exportDocumentToDocx } from '../lib/docxExporter';
import { logUserActivity } from '../lib/firebase';
import { STYLE_PROFILES } from '../lib/styleProfiles';
import {
  buildPlaceholderMetadata,
  buildPlaceholderTemplate,
  getDefaultSectionFlags,
  type TemplateSectionFlags,
} from '../lib/templateBuilder';
import { CustomStyleQuestionnaire } from './CustomStyleQuestionnaire';
import { PaperPreview } from './PaperPreview';

type StyleMode = StyleId | 'custom';

interface TemplatesWorkspaceProps {
  requireAuth: (actionLabel: string, action: () => void | Promise<void>) => void;
  onOpenCompose?: () => void;
  customStyle: CustomStyleProfile;
  onUpdateCustomStyle: (next: CustomStyleProfile) => void;
}

interface PublicationOption {
  id: PublicationType;
  label: string;
  apaMode: PaperMode;
  description: string;
}

const PUBLICATION_OPTIONS: PublicationOption[] = [
  {
    id: 'student',
    label: 'Student Paper / Assignment',
    apaMode: 'student',
    description: 'Academic coursework layout with exact margins, double spacing, title/header block, and bibliography.',
  },
  {
    id: 'research_article',
    label: 'Research Article / Journal Manuscript',
    apaMode: 'professional',
    description: 'Submission-ready manuscript structure with running head, author note, abstract, and reference list.',
  },
  {
    id: 'thesis',
    label: 'Thesis',
    apaMode: 'student',
    description: 'Graduate thesis starter with degree/program line, advisor field, abstract, sections, and appendix.',
  },
  {
    id: 'dissertation',
    label: 'Dissertation',
    apaMode: 'student',
    description: 'Doctoral dissertation structure with degree designation, supervisor field, abstract, media, and appendix.',
  },
  {
    id: 'project_report',
    label: 'Project Report',
    apaMode: 'student',
    description: 'Capstone or academic project report with evaluator details, method, outcomes, table, and references.',
  },
  {
    id: 'book_chapter',
    label: 'Book Chapter / Monograph',
    apaMode: 'professional',
    description: 'Editorial chapter starter with running header, contributor note, abstract, and bibliography.',
  },
  {
    id: 'conference_paper',
    label: 'Conference Paper',
    apaMode: 'professional',
    description: 'Conference proceedings starter with concise running head, correspondence note, abstract, and sources.',
  },
];

export function TemplatesWorkspace({
  requireAuth,
  onOpenCompose,
  customStyle,
  onUpdateCustomStyle,
}: TemplatesWorkspaceProps) {
  const [styleMode, setStyleMode] = useState<StyleMode>('apa7');
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [publicationType, setPublicationType] = useState<PublicationType>('student');
  const [sections, setSections] = useState<TemplateSectionFlags>(() =>
    getDefaultSectionFlags('apa7', 'student')
  );
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const [overrides, setOverrides] = useState<Partial<TemplateMetadata>>({});
  const [downloading, setDownloading] = useState(false);

  const isCustom = styleMode === 'custom';
  const targetStyle: StyleId = isCustom ? getEffectiveTargetStyle(customStyle) : styleMode;

  const selectedPub =
    PUBLICATION_OPTIONS.find((p) => p.id === publicationType) ?? PUBLICATION_OPTIONS[0];
  const paperMode: PaperMode = isCustom
    ? customStyle.separateTitlePage
      ? 'professional'
      : 'student'
    : targetStyle === 'apa7'
    ? selectedPub.apaMode
    : 'student';
  const isApa = targetStyle === 'apa7';
  const isApaPro = isApa && paperMode === 'professional';
  const isThesis = publicationType === 'thesis' || publicationType === 'dissertation';

  const handleStyleChange = (nextMode: StyleMode) => {
    setStyleMode(nextMode);
    if (nextMode === 'custom') {
      const effective = getEffectiveTargetStyle(customStyle);
      setSections(getDefaultSectionFlags(effective, publicationType));
      setCustomModalOpen(true);
    } else {
      setSections(getDefaultSectionFlags(nextMode, publicationType));
    }
  };

  const handlePubTypeChange = (nextType: PublicationType) => {
    setPublicationType(nextType);
    setSections(getDefaultSectionFlags(targetStyle, nextType));
  };

  const toggleSection = (key: keyof TemplateSectionFlags) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setField = <K extends keyof TemplateMetadata>(key: K, value: TemplateMetadata[K]) => {
    setOverrides((prev) => ({ ...prev, [key]: value }));
  };

  const metadata = useMemo(
    () => buildPlaceholderMetadata(targetStyle, publicationType, paperMode, sections, overrides),
    [targetStyle, publicationType, paperMode, sections, overrides]
  );

  const built = useMemo(() => {
    const base = buildPlaceholderTemplate(
      targetStyle,
      publicationType,
      sections,
      isCustom ? customStyle : undefined
    );
    if (!isCustom || customStyle.requiredSections.length === 0) return base;
    const additions = buildRequiredDeclarationBlocks(customStyle.requiredSections, base.blocks);
    if (additions.length === 0) return base;
    const appendixIdx = base.blocks.findIndex(
      (b) =>
        b.type === 'heading1' &&
        b.runs.map((r) => r.text).join('').trim().toLowerCase().startsWith('appendix')
    );
    const nextBlocks =
      appendixIdx >= 0
        ? [...base.blocks.slice(0, appendixIdx), ...additions, ...base.blocks.slice(appendixIdx)]
        : [...base.blocks, ...additions];
    return { ...base, blocks: nextBlocks };
  }, [targetStyle, publicationType, sections, isCustom, customStyle.requiredSections]);

  const options: FormattingOptions = useMemo(
    () => ({
      targetStyle,
      paperMode,
      fontId: isCustom ? customStyle.fontId : 'times',
      pageSize: isCustom ? customStyle.pageSize : 'letter',
      mlaRepeatedAuthorDash: true,
      includeMlaCoverPage: isCustom ? customStyle.separateTitlePage : metadata.includeMlaCoverPage,
      includeAbstractPage: isCustom ? customStyle.includeAbstract : metadata.includeAbstract,
      applySmartQuotes: true,
      applyInTextConversion: false,
      applyCaptionFixes: false,
      highlightChangesInPreview: false,
      metadata,
      customStyle: isCustom ? customStyle : undefined,
    }),
    [targetStyle, paperMode, metadata, isCustom, customStyle]
  );

  const sectionCheckboxes: { key: keyof TemplateSectionFlags; label: string; show: boolean }[] = [
    { key: 'includeAbstract', label: 'Abstract & Keywords Page', show: isApa },
    { key: 'includeAuthorNote', label: 'Author Note (ORCID & Correspondence)', show: isApaPro },
    { key: 'includeMlaCoverPage', label: 'Optional Separate Cover Page', show: !isApa },
    { key: 'includeLiteratureReview', label: isApa ? 'Literature Review' : 'Background & Critical Context', show: true },
    { key: 'includeBlockQuote', label: 'Block Quotation Example', show: true },
    { key: 'includeMethod', label: publicationType === 'project_report' ? 'Project Approach' : 'Method & Procedure', show: true },
    { key: 'includeResults', label: publicationType === 'project_report' ? 'Key Outcomes' : 'Results', show: true },
    { key: 'includeTablePlaceholder', label: 'Table Placeholder + Note/Source', show: true },
    { key: 'includeFigurePlaceholder', label: 'Figure Placeholder + Caption', show: true },
    { key: 'includeDiscussion', label: isApa ? 'Discussion' : 'Analysis & Interpretation', show: true },
    { key: 'includeConclusion', label: 'Conclusion', show: true },
    { key: 'includeHeadingShowcase', label: 'Headings Levels 1–5 Showcase', show: true },
    { key: 'includeAppendix', label: 'Appendix (New Page)', show: true },
    {
      key: 'includeReferences',
      label: isApa ? 'References Page (Hanging Indent)' : 'Works Cited Page (Hanging Indent)',
      show: true,
    },
  ];

  const handleDownloadCurrent = () => {
    const activeLabel = isCustom
      ? customStyle.name || 'Custom Format'
      : STYLE_PROFILES[targetStyle].shortName;
    requireAuth(
      `download the ${selectedPub.label} placeholder template (${activeLabel}, .docx)`,
      async () => {
        setDownloading(true);
        try {
          const styleSlug = isCustom
            ? (customStyle.name || 'Custom')
                .replace(/[^a-zA-Z0-9]+/g, '_')
                .replace(/^_|_$/g, '')
                .slice(0, 28) || 'Custom'
            : isApa
            ? 'APA7'
            : 'MLA9';
          const typeSlug = selectedPub.id
            .split('_')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join('');
          await exportDocumentToDocx({
            blocks: built.blocks,
            citations: built.citations,
            options,
            fileName: `Formattix_${styleSlug}_${typeSlug}_Template.docx`,
          });

          void logUserActivity({
            jobType: 'download_template_docx',
            targetStyle,
            paperMode: isApa ? paperMode : 'none',
            detail: isCustom
              ? `Custom template (${customStyle.name}): ${selectedPub.label}`
              : `Placeholder template: ${selectedPub.label}`,
          });
        } finally {
          setDownloading(false);
        }
      }
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8">
      {/* Page Heading */}
      <div className="mb-8 flex flex-col gap-5 border-b border-[var(--color-line)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--color-brand-navy)] text-balance">
            Publication-Ready Templates
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Choose your style guideline and publication type, optionally add your own fields or choose sections, and download a properly formatted Word placeholder document.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {onOpenCompose && (
            <button
              type="button"
              onClick={onOpenCompose}
              className="rounded-lg border border-[var(--color-line-strong)] bg-white px-4 py-2.5 text-xs font-semibold text-[var(--color-brand-navy)] transition-colors hover:border-[var(--color-brand-blue)] hover:text-[var(--color-brand-blue)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Compose →
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Pane: Requirement Selector + Optional Fields & Sections */}
        <section className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-[var(--color-line)] bg-white p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[var(--color-brand-navy)]">
                01. Select Your Requirement
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                Generates a blank structured <span className="font-mono">.docx</span> with exact 1 in margins, 12 pt Times New Roman default style, double spacing, 0.5 in indentation, and official manual placeholders.
              </p>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-semibold text-[var(--color-ink)]">
                Style Guideline
                <select
                  value={styleMode}
                  onChange={(e) => handleStyleChange(e.target.value as StyleMode)}
                  className="mt-1.5 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)] focus:border-[var(--color-brand-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-teal)]/25"
                >
                  <option value="apa7">APA 7th Edition</option>
                  <option value="mla9">MLA 9th Edition</option>
                  <option value="custom">Custom Format (Journal / Conference)</option>
                </select>
              </label>

              {isCustom && (
                <div className="rounded-lg border border-[var(--color-brand-teal-dark)]/40 bg-[var(--color-brand-teal-soft)]/50 p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--color-brand-navy)] truncate">
                        {customStyle.name || 'Custom Journal Format'}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[var(--color-ink-muted)]">
                        {customStyle.pageSize.toUpperCase()} · {customStyle.fontSizePt} pt · {customStyle.lineSpacing}× · {customStyle.columns}-col ·{' '}
                        {customStyle.alignment === 'justify' ? 'Justified' : 'Left'}
                        {customStyle.blindReview ? ' · Double-blind' : ''}
                        {customStyle.lineNumbers ? ' · Line #' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCustomModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-navy)] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--color-brand-blue)] shrink-0 cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3 w-3 text-[#2DD4CF]" aria-hidden="true" />
                      <span>Edit Questionnaire</span>
                    </button>
                  </div>
                </div>
              )}

              <label className="block text-xs font-semibold text-[var(--color-ink)]">
                Publication Type
                <select
                  value={publicationType}
                  onChange={(e) => handlePubTypeChange(e.target.value as PublicationType)}
                  className="mt-1.5 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)] focus:border-[var(--color-brand-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-teal)]/25"
                >
                  {PUBLICATION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Optional Sections to Include */}
            <div className="border-t border-[var(--color-line)] pt-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-navy)]">
                02. Sections to Include (Optional)
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {sectionCheckboxes
                  .filter((s) => s.show)
                  .map((s) => (
                    <label
                      key={s.key}
                      className="flex items-start gap-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-subtle)]/40 px-2.5 py-2 text-xs text-[var(--color-ink)] cursor-pointer hover:border-[var(--color-line-strong)]"
                    >
                      <input
                        type="checkbox"
                        checked={sections[s.key]}
                        onChange={() => toggleSection(s.key)}
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--color-brand-teal-dark)]"
                      />
                      <span className="leading-snug">{s.label}</span>
                    </label>
                  ))}
              </div>
            </div>

            {/* Optional Publication Fields (leave blank for bracketed placeholders) */}
            <div className="border-t border-[var(--color-line)] pt-4">
              <button
                type="button"
                onClick={() => setFieldsOpen((v) => !v)}
                className="flex w-full items-center justify-between text-left text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-navy)] cursor-pointer"
              >
                <span>03. Pre-Fill Publication Fields (Optional)</span>
                {fieldsOpen ? (
                  <ChevronDown className="h-4 w-4 text-[var(--color-brand-blue)]" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-[var(--color-brand-blue)]" aria-hidden="true" />
                )}
              </button>
              <p className="mt-1 text-[11px] text-[var(--color-ink-faint)]">
                Leave any field blank to keep clean bracketed placeholders inside the generated Word document.
              </p>

              {fieldsOpen && (
                <div className="mt-3 space-y-3">
                  <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                    Title
                    <input
                      type="text"
                      value={overrides.title ?? ''}
                      onChange={(e) => setField('title', e.target.value)}
                      placeholder="[Title of Your Manuscript in Title Case]"
                      className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </label>

                  {isApaPro && (
                    <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                      Running Head (max 50 chars)
                      <input
                        type="text"
                        value={overrides.runningHead ?? ''}
                        onChange={(e) => setField('runningHead', formatShortTitle(e.target.value, 50))}
                        placeholder="[SHORTENED TITLE ≤ 50 CHARS]"
                        className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 font-mono text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                      />
                    </label>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                      Author Name
                      <input
                        type="text"
                        value={overrides.author ?? ''}
                        onChange={(e) => setField('author', e.target.value)}
                        placeholder="[Author Full Name]"
                        className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                      Date
                      <input
                        type="text"
                        value={overrides.date ?? ''}
                        onChange={(e) => setField('date', e.target.value)}
                        placeholder={isApa ? '[Month Day, Year]' : '[21 Dec. 2026]'}
                        className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                      />
                    </label>
                  </div>

                  {(isApa || sections.includeMlaCoverPage) && (
                    <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                      Department &amp; Institution
                      <input
                        type="text"
                        value={overrides.affiliation ?? ''}
                        onChange={(e) => setField('affiliation', e.target.value)}
                        placeholder="[Department Name, Institution Name]"
                        className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                      />
                    </label>
                  )}

                  {isThesis ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                        Degree / Program
                        <input
                          type="text"
                          value={overrides.degreeProgram ?? ''}
                          onChange={(e) => setField('degreeProgram', e.target.value)}
                          placeholder={publicationType === 'dissertation' ? '[Doctor of Philosophy]' : '[Master of Science / Arts]'}
                          className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                        Supervisor / Advisor
                        <input
                          type="text"
                          value={overrides.instructor ?? ''}
                          onChange={(e) => setField('instructor', e.target.value)}
                          placeholder="[Supervisor / Advisor Name]"
                          className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                      </label>
                    </div>
                  ) : (
                    !isApaPro && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                          Course / Project Code
                          <input
                            type="text"
                            value={overrides.course ?? ''}
                            onChange={(e) => setField('course', e.target.value)}
                            placeholder="[Course Number: Course Name]"
                            className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                          />
                        </label>
                        <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                          Instructor Name
                          <input
                            type="text"
                            value={overrides.instructor ?? ''}
                            onChange={(e) => setField('instructor', e.target.value)}
                            placeholder="[Instructor Full Name]"
                            className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                          />
                        </label>
                      </div>
                    )
                  )}

                  {isApaPro && sections.includeAuthorNote && (
                    <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                      Author Note (optional; separate paragraphs with Enter)
                      <textarea
                        rows={2}
                        value={overrides.authorNote ?? ''}
                        onChange={(e) => setField('authorNote', e.target.value)}
                        placeholder="[Leave blank for official 4-paragraph APA 7 Author Note placeholders]"
                        className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                      />
                    </label>
                  )}

                  {isApa && sections.includeAbstract && (
                    <>
                      <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                        Abstract (optional)
                        <textarea
                          rows={2}
                          value={overrides.abstract ?? ''}
                          onChange={(e) => setField('abstract', e.target.value)}
                          placeholder="[Leave blank for unindented 150–250 word abstract placeholder]"
                          className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                        Keywords (optional; lowercase, comma-separated, no period)
                        <input
                          type="text"
                          value={overrides.keywords ?? ''}
                          onChange={(e) => setField('keywords', e.target.value)}
                          placeholder="[keyword one, keyword two, keyword three]"
                          className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-1.5 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                      </label>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Formatting Guarantees Summary */}
            <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-subtle)]/70 p-3.5 text-[11px] text-[var(--color-ink-muted)] space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--color-brand-navy)]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-brand-teal-dark)]" aria-hidden="true" />
                <span>
                  {isCustom
                    ? `${customStyle.name || 'Custom Format'} Rules Applied`
                    : `${STYLE_PROFILES[targetStyle].shortName} Manual-Aligned Defaults Applied`}
                </span>
              </div>
              <p className="leading-relaxed">
                {isCustom
                  ? `${customStyle.pageSize.toUpperCase()} · Margins ${customStyle.marginTopIn}/${customStyle.marginBottomIn}/${customStyle.marginLeftIn}/${customStyle.marginRightIn} in · ${customStyle.fontSizePt} pt · ${customStyle.lineSpacing}× spacing · ${customStyle.columns}-column · ${customStyle.citationSystem === 'numbered' ? '[1] numbered citations' : customStyle.citationSystem.toUpperCase()} · ${customStyle.requiredSections.length} declaration section${customStyle.requiredSections.length === 1 ? '' : 's'}.`
                  : isApa
                  ? 'Times New Roman 12 pt · 1 in margins · Double-spaced (0 pt before/after) · 0.5 in paragraph indent · Flush left · No “Introduction” heading · L1–5 headings · Flush-left Note. · No period after Keywords · Appendix after References.'
                  : 'Times New Roman 12 pt · 1 in margins · Double-spaced (0 pt before/after) · 0.5 in paragraph indent · Last Name # header (0.5 in top) · Plain centered title · Fig. 1. below figure · Hanging-indent Works Cited.'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadCurrent}
              disabled={downloading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-brand-navy)] px-5 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(6,30,69,0.18)] transition-colors hover:bg-[var(--color-brand-blue)] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4 text-[#2DD4CF]" aria-hidden="true" />
              <span>{downloading ? 'Preparing .docx…' : 'Download Placeholder Template (.docx)'}</span>
            </button>
          </div>
        </section>

        {/* Right Pane: Live Paged Preview */}
        <section className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between text-xs text-[var(--color-ink-muted)]">
            <span>
              Live Preview · {isCustom ? `${customStyle.name || 'Custom'} (Custom)` : STYLE_PROFILES[targetStyle].name} · {selectedPub.label}
            </span>
            <span className="tabular-nums">
              {built.citations.length} placeholder source{built.citations.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="max-h-[calc(100vh-140px)] overflow-y-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-desk)] p-5 sm:p-7 subtle-scroll">
            <PaperPreview
              blocks={built.blocks}
              citations={built.citations}
              options={options}
            />
          </div>
        </section>
      </div>

      {customModalOpen && (
        <CustomStyleQuestionnaire
          mode="modal"
          profile={customStyle}
          onChange={onUpdateCustomStyle}
          requireAuth={requireAuth}
          onClose={() => setCustomModalOpen(false)}
        />
      )}
    </div>
  );
}

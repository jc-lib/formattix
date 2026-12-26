import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import type {
  CustomCitationSystem,
  CustomHeaderStyle,
  CustomStyleProfile,
  FontId,
  PageSizeId,
  RequiredSectionId,
} from '../types/document';
import {
  CUSTOM_STYLE_PRESETS,
  DEFAULT_CUSTOM_STYLE,
  downloadCustomStyleJson,
  parseCustomStyleJson,
  parseGuidelinesText,
  REQUIRED_SECTION_OPTIONS,
  type ParsedRuleMatch,
} from '../lib/customStyle';
import { FONT_OPTIONS, PAGE_SIZES } from '../lib/styleProfiles';
import { logUserActivity } from '../lib/firebase';

interface CustomStyleQuestionnaireProps {
  profile: CustomStyleProfile;
  onChange: (next: CustomStyleProfile) => void;
  requireAuth?: (actionLabel: string, action: () => void | Promise<void>) => void;
  onClose?: () => void;
  onCancel?: () => void;
  mode?: 'panel' | 'modal';
}

export function CustomStyleQuestionnaire({
  profile,
  onChange,
  requireAuth,
  onClose,
  onCancel,
  mode = 'panel',
}: CustomStyleQuestionnaireProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialProfileRef = useRef<CustomStyleProfile>({
    ...profile,
    requiredSections: [...profile.requiredSections],
  });
  const [pasteText, setPasteText] = useState(profile.sourceNotes || '');
  const [matches, setMatches] = useState<ParsedRuleMatch[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const handleCancel = () => {
    onChange(initialProfileRef.current);
    if (onCancel) {
      onCancel();
    } else if (onClose) {
      onClose();
    }
  };

  const update = <K extends keyof CustomStyleProfile>(
    key: K,
    value: CustomStyleProfile[K]
  ) => {
    onChange({ ...profile, [key]: value });
  };

  const toggleRequiredSection = (id: RequiredSectionId) => {
    const exists = profile.requiredSections.includes(id);
    const next = exists
      ? profile.requiredSections.filter((s) => s !== id)
      : [...profile.requiredSections, id];
    update('requiredSections', next);
  };

  const handleExtract = () => {
    const result = parseGuidelinesText(pasteText, profile);
    onChange(result.profile);
    setMatches(result.matches);
    setWarnings(result.warnings);
    setNotice(
      result.matches.length > 0
        ? `Extracted ${result.matches.length} rule${result.matches.length === 1 ? '' : 's'} locally. Please verify below.`
        : null
    );
  };

  const handleImportJson = async (file: File | null) => {
    if (!file) return;
    try {
      const raw = await file.text();
      const loaded = parseCustomStyleJson(raw);
      onChange(loaded);
      setPasteText(loaded.sourceNotes || '');
      setMatches([]);
      setWarnings([]);
      setNotice(`Loaded "${loaded.name}" from ${file.name}.`);
      void logUserActivity({
        jobType: 'load_style_json',
        targetStyle: loaded.citationSystem === 'mla9' ? 'mla9' : 'apa7',
        paperMode: 'none',
        detail: `Loaded style: ${loaded.name.slice(0, 60)}`,
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not read .style.json file.');
    }
  };

  const setUniformMargin = (inches: number) => {
    onChange({
      ...profile,
      marginTopIn: inches,
      marginBottomIn: inches,
      marginLeftIn: inches,
      marginRightIn: inches,
    });
  };

  const body = (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-line)] pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0052A5] to-[#00A6A6] text-white">
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-brand-navy)] sm:text-base">
              Custom Journal / Conference Format Questionnaire
            </h3>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
              Zero-API · 100% in browser. Paste submission rules to auto-fill, or enter fields manually below.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const run = () => {
                downloadCustomStyleJson(profile);
                void logUserActivity({
                  jobType: 'save_style_json',
                  targetStyle: profile.citationSystem === 'mla9' ? 'mla9' : 'apa7',
                  paperMode: 'none',
                  detail: `Saved style: ${profile.name.slice(0, 60)}`,
                });
              };
              if (requireAuth) {
                requireAuth('download the custom style profile (.style.json)', run);
              } else {
                run();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--color-brand-navy)] hover:border-[var(--color-brand-blue)] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[var(--color-brand-teal-dark)]" aria-hidden="true" />
            <span>Save .style.json</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (requireAuth) {
                requireAuth('upload a custom style profile (.style.json)', () =>
                  fileInputRef.current?.click()
                );
              } else {
                fileInputRef.current?.click();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--color-brand-navy)] hover:border-[var(--color-brand-blue)] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-[var(--color-brand-blue)]" aria-hidden="true" />
            <span>Load</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.style.json,application/json"
            className="hidden"
            onChange={(e) => {
              void handleImportJson(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => {
              onChange({ ...DEFAULT_CUSTOM_STYLE });
              setPasteText('');
              setMatches([]);
              setWarnings([]);
              setNotice('Reset to default custom settings.');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-line)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
            title="Reset custom profile"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          {(onClose || onCancel) && (
            <button
              type="button"
              onClick={handleCancel}
              aria-label="Cancel and close questionnaire"
              className="rounded-lg p-1.5 text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Step A: Paste Guidelines Box (Zero-API Auto-Fill) */}
      <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-900">
            <ClipboardPaste className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <span>Quick Paste Requirements (Optional Auto-Fill)</span>
          </div>
          <select
            aria-label="Load quick journal preset"
            defaultValue=""
            onChange={(e) => {
              const preset = CUSTOM_STYLE_PRESETS.find((p) => p.id === e.target.value);
              if (preset) {
                onChange({ ...preset.profile });
                setNotice(`Loaded preset: ${preset.label}`);
              }
              e.target.value = '';
            }}
            className="rounded-lg border border-teal-300 bg-white px-2.5 py-1 text-xs font-medium text-teal-900 focus:border-[var(--color-brand-blue)] focus:outline-none"
          >
            <option value="">Load a quick preset…</option>
            {CUSTOM_STYLE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <textarea
          rows={3}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder='Example: "Submit on A4 paper with 2.54 cm margins, Times New Roman 12 pt, 1.5 line spacing, justified text, two-column format, numbered headings, double-blind review with line numbers, abstract up to 250 words, 5 keywords, Funding and Conflict of Interest statements, IEEE numbered references."'
          className="w-full rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:border-teal-600 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-teal-800">
            Extracted locally using pattern matching — nothing is sent to any server or AI.
          </span>
          <button
            type="button"
            onClick={handleExtract}
            className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
          >
            Extract Rules &amp; Auto-Fill
          </button>
        </div>

        {notice && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-teal-900">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
            <span>{notice}</span>
          </p>
        )}

        {matches.length > 0 && (
          <div className="rounded-lg border border-teal-200 bg-white p-3">
            <div className="text-[11px] font-semibold text-teal-900">
              Matched phrases ({matches.length}):
            </div>
            <div className="mt-1.5 grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-2">
              {matches.map((m, idx) => (
                <div key={`${m.field}-${idx}`} className="text-[var(--color-ink-muted)]">
                  <strong className="text-[var(--color-brand-navy)]">{m.field}:</strong> {m.value}{' '}
                  <span className="text-[var(--color-ink-faint)]">(&ldquo;{m.snippet}&rdquo;)</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="space-y-1">
            {warnings.map((w, i) => (
              <p key={i} className="flex items-start gap-1.5 text-[11px] text-amber-800">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                <span>{w}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Step B: Structured Questionnaire */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Card 1: Profile & Page Layout */}
        <div className="rounded-xl border border-sky-200 bg-sky-50/35 p-4 space-y-3">
          <div className="text-xs font-semibold text-sky-900">
            1. Profile &amp; Page Setup
          </div>

          <label className="block text-xs font-medium text-[var(--color-ink)]">
            Journal / Conference Name
            <input
              type="text"
              value={profile.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="e.g., IEEE Access 2026"
              className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Page Size
              <select
                value={profile.pageSize}
                onChange={(e) => update('pageSize', e.target.value as PageSizeId)}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
              >
                {Object.entries(PAGE_SIZES).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Columns
              <select
                value={profile.columns}
                onChange={(e) => update('columns', Number(e.target.value) as 1 | 2)}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value={1}>Single Column (1)</option>
                <option value={2}>Two Columns (2)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="col-span-2 block text-xs font-medium text-[var(--color-ink)]">
              Font Family
              <select
                value={profile.fontId}
                onChange={(e) => update('fontId', e.target.value as FontId)}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.docxName}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Size (pt)
              <input
                type="number"
                min={9}
                max={14}
                step={0.5}
                value={profile.fontSizePt}
                onChange={(e) => {
                  const n = Number.parseFloat(e.target.value);
                  if (Number.isFinite(n)) update('fontSizePt', Math.min(14, Math.max(9, n)));
                }}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs tabular-nums focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Spacing
              <select
                value={profile.lineSpacing}
                onChange={(e) =>
                  update('lineSpacing', Number(e.target.value) as 1 | 1.15 | 1.5 | 2)
                }
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value={1}>Single (1.0)</option>
                <option value={1.15}>1.15</option>
                <option value={1.5}>1.5</option>
                <option value={2}>Double (2.0)</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Alignment
              <select
                value={profile.alignment}
                onChange={(e) => update('alignment', e.target.value as 'left' | 'justify')}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value="left">Left</option>
                <option value="justify">Justified</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Indent (in)
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={profile.firstLineIndentIn}
                onChange={(e) => {
                  const n = Number.parseFloat(e.target.value);
                  if (Number.isFinite(n)) update('firstLineIndentIn', Math.min(1, Math.max(0, n)));
                }}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2 py-1.5 text-xs tabular-nums focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--color-ink)]">Margins (inches)</span>
              <span className="flex items-center gap-2 text-[11px] text-[var(--color-brand-blue)]">
                <button type="button" onClick={() => setUniformMargin(0.75)} className="hover:underline cursor-pointer">
                  0.75 in
                </button>
                <button type="button" onClick={() => setUniformMargin(1)} className="hover:underline cursor-pointer">
                  1 in (2.54 cm)
                </button>
                <button type="button" onClick={() => setUniformMargin(1.25)} className="hover:underline cursor-pointer">
                  1.25 in
                </button>
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ['marginTopIn', 'Top'],
                  ['marginBottomIn', 'Bottom'],
                  ['marginLeftIn', 'Left'],
                  ['marginRightIn', 'Right'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block text-[11px] text-[var(--color-ink-muted)]">
                  {label}
                  <input
                    type="number"
                    min={0.4}
                    max={2.5}
                    step={0.05}
                    value={profile[key]}
                    onChange={(e) => {
                      const n = Number.parseFloat(e.target.value);
                      if (Number.isFinite(n)) update(key, Math.min(2.5, Math.max(0.4, n)));
                    }}
                    className="mt-0.5 w-full rounded border border-[var(--color-line-strong)] bg-white px-2 py-1 text-xs tabular-nums focus:border-[var(--color-accent)] focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Cover, Headers & Peer Review */}
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/35 p-4 space-y-3">
          <div className="text-xs font-semibold text-indigo-900">
            2. Title Page, Headers &amp; Review Mode
          </div>

          <label className="block text-xs font-medium text-[var(--color-ink)]">
            Running Header Style
            <select
              value={profile.headerStyle}
              onChange={(e) => update('headerStyle', e.target.value as CustomHeaderStyle)}
              className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
            >
              <option value="none">No Running Header</option>
              <option value="page_only">Page Number Only (Top Right)</option>
              <option value="short_title_and_page">Short Title + Page Number</option>
              <option value="author_and_page">Author Last Name + Page Number</option>
              <option value="custom_text">Custom Header Text + Page Number</option>
            </select>
          </label>

          {profile.headerStyle === 'custom_text' && (
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Custom Header Text
              <input
                type="text"
                value={profile.customHeaderText}
                onChange={(e) => update('customHeaderText', e.target.value)}
                placeholder="e.g., Submitted to Journal of ..."
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
          )}

          <div className="space-y-2 pt-1 text-xs text-[var(--color-ink)]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={profile.separateTitlePage}
                onChange={(e) => update('separateTitlePage', e.target.checked)}
                className="h-3.5 w-3.5 accent-indigo-600"
              />
              <span>Separate title / cover page</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={profile.blindReview}
                onChange={(e) => update('blindReview', e.target.checked)}
                className="h-3.5 w-3.5 accent-indigo-600"
              />
              <span>Double-blind review (hide author names, affiliations &amp; ORCID)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={profile.lineNumbers}
                onChange={(e) => update('lineNumbers', e.target.checked)}
                className="h-3.5 w-3.5 accent-indigo-600"
              />
              <span>Continuous line numbers in exported Word (.docx)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={profile.numberedHeadings}
                onChange={(e) => update('numberedHeadings', e.target.checked)}
                className="h-3.5 w-3.5 accent-indigo-600"
              />
              <span>Numbered section headings (1., 1.1, 1.1.1)</span>
            </label>
          </div>
        </div>

        {/* Card 3: Citation System & References */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/35 p-4 space-y-3">
          <div className="text-xs font-semibold text-amber-900">
            3. Citation System &amp; Reference List
          </div>

          <label className="block text-xs font-medium text-[var(--color-ink)]">
            Base Citation Format
            <select
              value={profile.citationSystem}
              onChange={(e) => update('citationSystem', e.target.value as CustomCitationSystem)}
              className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
            >
              <option value="apa7">Author–Year (APA 7 / Harvard / Chicago base)</option>
              <option value="mla9">Author–Page (MLA 9 base)</option>
              <option value="numbered">Numbered [1] (IEEE / Vancouver style)</option>
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3 items-end">
            <label className="block text-xs font-medium text-[var(--color-ink)]">
              Reference Heading
              <input
                type="text"
                value={profile.referenceHeading}
                onChange={(e) => update('referenceHeading', e.target.value)}
                placeholder="References"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-2 pb-1.5 text-xs text-[var(--color-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={profile.referenceHeadingBold}
                onChange={(e) => update('referenceHeadingBold', e.target.checked)}
                className="h-3.5 w-3.5 accent-amber-600"
              />
              <span>Bold heading</span>
            </label>
          </div>
          <p className="text-[11px] leading-relaxed text-amber-900/80">
            Note: In <strong>Numbered [1]</strong> mode, entries are numbered sequentially with hanging indent. Verify journal-specific punctuation abbreviations manually.
          </p>
        </div>

        {/* Card 4: Word Limits & Required Declarations */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/35 p-4 space-y-3">
          <div className="text-xs font-semibold text-emerald-900">
            4. Word Limits &amp; Required Sections
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="block text-[11px] font-medium text-[var(--color-ink)]">
              Max Body Words
              <input
                type="number"
                min={0}
                value={profile.maxBodyWords ?? ''}
                onChange={(e) =>
                  update('maxBodyWords', e.target.value ? Number.parseInt(e.target.value, 10) : undefined)
                }
                placeholder="Optional"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2 py-1.5 text-xs tabular-nums focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
            <label className="block text-[11px] font-medium text-[var(--color-ink)]">
              Max Abstract
              <input
                type="number"
                min={0}
                value={profile.maxAbstractWords ?? ''}
                onChange={(e) =>
                  update(
                    'maxAbstractWords',
                    e.target.value ? Number.parseInt(e.target.value, 10) : undefined
                  )
                }
                placeholder="250"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2 py-1.5 text-xs tabular-nums focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
            <label className="block text-[11px] font-medium text-[var(--color-ink)]">
              Max Keywords
              <input
                type="number"
                min={0}
                value={profile.maxKeywords ?? ''}
                onChange={(e) =>
                  update('maxKeywords', e.target.value ? Number.parseInt(e.target.value, 10) : undefined)
                }
                placeholder="5"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-2 py-1.5 text-xs tabular-nums focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--color-ink)]">
              Required Declarations / Sections
            </div>
            <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
              {REQUIRED_SECTION_OPTIONS.map((opt) => (
                <label key={opt.id} className="flex items-center gap-2 cursor-pointer text-[var(--color-ink-muted)]">
                  <input
                    type="checkbox"
                    checked={profile.requiredSections.includes(opt.id)}
                    onChange={() => toggleRequiredSection(opt.id)}
                    className="h-3.5 w-3.5 accent-emerald-600"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
        <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[var(--color-line)] bg-white p-6 shadow-2xl subtle-scroll">
          {body}
          {onClose && (
            <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-[var(--color-line)] pt-4">
              <button
                type="button"
                onClick={handleCancel}
                className="rounded-lg border border-[var(--color-line-strong)] bg-white px-4 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-[var(--color-brand-navy)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] cursor-pointer"
              >
                Apply Custom Format
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--color-brand-teal)]/50 bg-white p-5 shadow-sm">
      {body}
    </div>
  );
}

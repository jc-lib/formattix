import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Info,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BlockType,
  CitationRecord,
  CustomStyleProfile,
  FontId,
  FormattingOptions,
  InTextMatch,
  MediaAuditItem,
  PageSizeId,
  PaperMode,
  ParsedDocxResult,
  StyleId,
  TemplateMetadata,
} from '../types/document';
import {
  detectAndConvertInTextCitations,
  downloadReferenceCsvTemplate,
  formatCitationToRuns,
  parseReferencesImport,
  runsToPlainText,
} from '../lib/citationEngine';
import { getEffectiveTargetStyle } from '../lib/customStyle';
import { exportChangeReport, exportDocumentToDocx } from '../lib/docxExporter';
import { logUserActivity } from '../lib/firebase';
import { auditFiguresAndTables, buildChangeSummary, parseDocxFile } from '../lib/docxParser';
import { createSampleUploadResult, getDefaultMetadata } from '../lib/sampleDocuments';
import { FONT_OPTIONS, PAGE_SIZES, STYLE_PROFILES } from '../lib/styleProfiles';
import { CitationEditorModal } from './CitationEditorModal';
import { CustomStyleQuestionnaire } from './CustomStyleQuestionnaire';
import { PaperPreview } from './PaperPreview';

type StyleMode = StyleId | 'custom';

interface FormatterWorkspaceProps {
  requireAuth: (actionLabel: string, action: () => void | Promise<void>) => void;
  customStyle: CustomStyleProfile;
  onUpdateCustomStyle: (next: CustomStyleProfile) => void;
}

type ReviewTab = 'structure' | 'citations' | 'media' | 'report';

const BLOCK_TYPE_OPTIONS: { value: BlockType; label: string }[] = [
  { value: 'title', label: 'Paper Title' },
  { value: 'abstractHeading', label: 'Abstract Heading' },
  { value: 'abstractBody', label: 'Abstract Body' },
  { value: 'heading1', label: 'Heading 1' },
  { value: 'heading2', label: 'Heading 2' },
  { value: 'heading3', label: 'Heading 3' },
  { value: 'heading4', label: 'Heading 4' },
  { value: 'heading5', label: 'Heading 5' },
  { value: 'paragraph', label: 'Body Paragraph' },
  { value: 'blockquote', label: 'Block Quote' },
  { value: 'listItem', label: 'List Item' },
  { value: 'tableCaption', label: 'Table Caption' },
  { value: 'figureCaption', label: 'Figure Caption' },
  { value: 'referenceHeading', label: 'References Heading' },
  { value: 'referenceEntry', label: 'Reference Entry' },
];

export function FormatterWorkspace({
  requireAuth,
  customStyle,
  onUpdateCustomStyle,
}: FormatterWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [styleMode, setStyleMode] = useState<StyleMode>('mla9');
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [paperMode, setPaperMode] = useState<PaperMode>('student');
  const [fontId, setFontId] = useState<FontId>('times');
  const [pageSize, setPageSize] = useState<PageSizeId>('letter');

  const isCustom = styleMode === 'custom';
  const targetStyle: StyleId = isCustom ? getEffectiveTargetStyle(customStyle) : styleMode;
  const [applySmartQuotes, setApplySmartQuotes] = useState(true);
  const [applyInTextConversion, setApplyInTextConversion] = useState(true);
  const [applyCaptionFixes, setApplyCaptionFixes] = useState(true);
  const [mlaRepeatedAuthorDash, setMlaRepeatedAuthorDash] = useState(true);
  const [includeMlaCoverPage, setIncludeMlaCoverPage] = useState(false);
  const [includeAbstractPage, setIncludeAbstractPage] = useState(true);
  const [highlightChangesInPreview, setHighlightChangesInPreview] = useState(true);
  const [metadata, setMetadata] = useState<TemplateMetadata>(() =>
    getDefaultMetadata('mla9', 'student')
  );

  const [parsedDoc, setParsedDoc] = useState<ParsedDocxResult | null>(null);
  const [reviewTab, setReviewTab] = useState<ReviewTab>('report');
  const [isDragging, setIsDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [editingCitation, setEditingCitation] = useState<CitationRecord | null>(null);
  const [isAddingCitation, setIsAddingCitation] = useState(false);
  const [bibDrawerOpen, setBibDrawerOpen] = useState(false);
  const [bibInput, setBibInput] = useState('');
  const [bibMessage, setBibMessage] = useState<string | null>(null);

  const recomputeAnalysis = (
    current: ParsedDocxResult,
    nextStyle: StyleId,
    nextBlocks = current.blocks,
    nextCitations = current.citations,
    nextCustomStyle?: CustomStyleProfile
  ): ParsedDocxResult => {
    const inTextMatches = detectAndConvertInTextCitations(nextBlocks, nextCitations, nextStyle);
    const mediaAudit = auditFiguresAndTables(nextBlocks, nextStyle);
    const changes = buildChangeSummary(
      nextBlocks,
      nextCitations,
      inTextMatches,
      mediaAudit,
      nextStyle,
      current.footnotesCount,
      nextCustomStyle
    );
    return {
      ...current,
      blocks: nextBlocks,
      citations: nextCitations,
      inTextMatches,
      mediaAudit,
      changes,
    };
  };

  const handleFile = (file: File) => {
    requireAuth('upload and format a .docx document', async () => {
      setUploadError(null);
      setParsing(true);
      try {
        const result = await parseDocxFile(file, targetStyle);
        setParsedDoc(result);
        const titleBlock = result.blocks.find((b) => b.type === 'title');
        if (titleBlock) {
          setMetadata((prev) => ({
            ...prev,
            title: runsToPlainText(titleBlock.runs) || prev.title,
          }));
        }
        setReviewTab('report');
        void logUserActivity({
          jobType: 'upload_docx',
          targetStyle,
          paperMode: targetStyle === 'apa7' ? paperMode : 'none',
          detail: `Parsed locally (${result.wordCount} words, ${result.citations.length} refs)`,
        });
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Unable to parse this file.');
      } finally {
        setParsing(false);
      }
    });
  };

  const handleLoadSample = () => {
    requireAuth('load and test the sample draft', () => {
      setUploadError(null);
      const sample = createSampleUploadResult(targetStyle);
      setParsedDoc(sample);
      setMetadata((prev) => ({
        ...prev,
        title: 'Digital Note-Taking Strategies and Retention in University Seminars',
        author: 'Elena R. Carter',
        course: 'EDUC 410: Seminar in Learning Sciences',
        instructor: 'Dr. David N. Park',
        date: targetStyle === 'mla9' ? '21 Dec. 2026' : 'December 21, 2026',
      }));
      setReviewTab('citations');
      void logUserActivity({
        jobType: 'load_sample_draft',
        targetStyle,
        paperMode: targetStyle === 'apa7' ? paperMode : 'none',
        detail: 'Sample draft opened for testing',
      });
    });
  };

  const handleTargetStyleChange = (nextMode: StyleMode) => {
    setStyleMode(nextMode);
    const effectiveStyle: StyleId =
      nextMode === 'custom' ? getEffectiveTargetStyle(customStyle) : nextMode;
    if (nextMode === 'custom') {
      setCustomModalOpen(true);
    }
    if (parsedDoc) {
      setParsedDoc(
        recomputeAnalysis(
          parsedDoc,
          effectiveStyle,
          parsedDoc.blocks,
          parsedDoc.citations,
          nextMode === 'custom' ? customStyle : undefined
        )
      );
    }
  };

  const handleBlockTypeChange = (blockId: string, nextType: BlockType) => {
    if (!parsedDoc) return;
    const nextBlocks = parsedDoc.blocks.map((b) =>
      b.id === blockId ? { ...b, type: nextType } : b
    );
    setParsedDoc(
      recomputeAnalysis(
        parsedDoc,
        targetStyle,
        nextBlocks,
        parsedDoc.citations,
        isCustom ? customStyle : undefined
      )
    );
  };

  const handleSaveCitation = (record: CitationRecord) => {
    if (!parsedDoc) return;
    const exists = parsedDoc.citations.some((c) => c.id === record.id);
    const nextCitations = exists
      ? parsedDoc.citations.map((c) => (c.id === record.id ? record : c))
      : [...parsedDoc.citations, record];
    setParsedDoc(
      recomputeAnalysis(
        parsedDoc,
        targetStyle,
        parsedDoc.blocks,
        nextCitations,
        isCustom ? customStyle : undefined
      )
    );
    setEditingCitation(null);
    setIsAddingCitation(false);
  };

  const handleDeleteCitation = (id: string) => {
    if (!parsedDoc) return;
    const nextCitations = parsedDoc.citations.filter((c) => c.id !== id);
    setParsedDoc(
      recomputeAnalysis(
        parsedDoc,
        targetStyle,
        parsedDoc.blocks,
        nextCitations,
        isCustom ? customStyle : undefined
      )
    );
  };

  const handleResolveAmbiguousInText = (match: InTextMatch, refId: string) => {
    if (!parsedDoc) return;
    const chosen = parsedDoc.citations.find((c) => c.id === refId);
    if (!chosen || !chosen.year) return;
    const updatedMatches = parsedDoc.inTextMatches.map((m) =>
      m.id === match.id
        ? {
            ...m,
            matchedRefId: refId,
            converted: m.converted.replace('YEAR', chosen.year),
            status: 'converted' as const,
            note: `Resolved to ${chosen.authors[0]?.lastName || 'Author'} (${chosen.year}).`,
          }
        : m
    );
    const updatedChanges = buildChangeSummary(
      parsedDoc.blocks,
      parsedDoc.citations,
      updatedMatches,
      parsedDoc.mediaAudit,
      targetStyle,
      parsedDoc.footnotesCount,
      isCustom ? customStyle : undefined
    );
    setParsedDoc({ ...parsedDoc, inTextMatches: updatedMatches, changes: updatedChanges });
  };

  const handleToggleMediaFix = (item: MediaAuditItem) => {
    if (!parsedDoc) return;
    const nextMedia = parsedDoc.mediaAudit.map((m) =>
      m.id === item.id ? { ...m, applyFix: !m.applyFix } : m
    );
    setParsedDoc({ ...parsedDoc, mediaAudit: nextMedia });
  };

  const refFileInputRef = useRef<HTMLInputElement | null>(null);

  const applyImportedCitations = (rawText: string, sourceFileName?: string) => {
    if (!parsedDoc) return;
    requireAuth('import BibTeX, RIS, or CSV references', () => {
      const imported = parseReferencesImport(rawText, sourceFileName);
      if (imported.length === 0) {
        setBibMessage('No valid BibTeX (@article{...}), RIS (TY  - ...), or CSV reference rows found.');
        return;
      }
      const nextCitations = [...parsedDoc.citations, ...imported];
      setParsedDoc(recomputeAnalysis(parsedDoc, targetStyle, parsedDoc.blocks, nextCitations));
      setBibMessage(
        `Added ${imported.length} source${imported.length === 1 ? '' : 's'}${sourceFileName ? ` from "${sourceFileName}"` : ''} to your reference list.`
      );
      setBibInput('');
      void logUserActivity({
        jobType: 'import_citations',
        targetStyle,
        paperMode: targetStyle === 'apa7' ? paperMode : 'none',
        detail: `Imported ${imported.length} reference(s)`,
      });
    });
  };

  const handleImportBib = () => {
    applyImportedCitations(bibInput);
  };

  const handleImportRefFile = async (file: File | null) => {
    if (!file || !parsedDoc) return;
    try {
      const text = await file.text();
      applyImportedCitations(text, file.name);
    } catch {
      setBibMessage(`Could not read "${file.name}".`);
    }
  };

  const options: FormattingOptions = useMemo(
    () => ({
      targetStyle,
      paperMode: isCustom ? (customStyle.separateTitlePage ? 'professional' : 'student') : paperMode,
      fontId: isCustom ? customStyle.fontId : fontId,
      pageSize: isCustom ? customStyle.pageSize : pageSize,
      mlaRepeatedAuthorDash,
      includeMlaCoverPage: isCustom ? customStyle.separateTitlePage : includeMlaCoverPage,
      includeAbstractPage: isCustom ? customStyle.includeAbstract : includeAbstractPage,
      applySmartQuotes,
      applyInTextConversion,
      applyCaptionFixes,
      highlightChangesInPreview,
      metadata,
      customStyle: isCustom ? customStyle : undefined,
    }),
    [
      targetStyle,
      paperMode,
      fontId,
      pageSize,
      mlaRepeatedAuthorDash,
      includeMlaCoverPage,
      includeAbstractPage,
      applySmartQuotes,
      applyInTextConversion,
      applyCaptionFixes,
      highlightChangesInPreview,
      metadata,
      isCustom,
      customStyle,
    ]
  );

  const handleDownloadFormatted = () => {
    if (!parsedDoc) return;
    const styleLabel = isCustom
      ? `${customStyle.name || 'Custom'} (Custom)`
      : targetStyle.toUpperCase();
    requireAuth(`download the formatted ${styleLabel} .docx file`, async () => {
      const base = parsedDoc.fileName.replace(/\.docx$/i, '');
      const suffix = isCustom
        ? (customStyle.name || 'Custom')
            .replace(/[^a-zA-Z0-9]+/g, '_')
            .replace(/^_|_$/g, '')
            .slice(0, 28) || 'Custom'
        : targetStyle === 'apa7'
        ? 'APA7'
        : 'MLA9';
      await exportDocumentToDocx({
        blocks: parsedDoc.blocks,
        citations: parsedDoc.citations,
        inTextMatches: parsedDoc.inTextMatches,
        mediaAudit: parsedDoc.mediaAudit,
        options,
        fileName: `${base}_${suffix}_Formatted.docx`,
      });
      void logUserActivity({
        jobType: 'download_formatted_docx',
        targetStyle,
        paperMode: targetStyle === 'apa7' ? paperMode : 'none',
        detail: isCustom
          ? `Exported Custom formatted .docx (${customStyle.name})`
          : `Exported formatted ${suffix} .docx`,
      });
    });
  };

  const handleDownloadReport = () => {
    if (!parsedDoc) return;
    requireAuth('download the formatting & compliance report', () => {
      exportChangeReport({
        sourceFileName: parsedDoc.fileName,
        targetStyleLabel: isCustom
          ? `${customStyle.name || 'Custom Format'} (Custom — ${customStyle.pageSize.toUpperCase()}, ${customStyle.fontSizePt} pt, ${customStyle.lineSpacing}x, ${customStyle.columns}-col)`
          : STYLE_PROFILES[targetStyle].name,
        changes: parsedDoc.changes,
        citations: parsedDoc.citations,
        inTextMatches: parsedDoc.inTextMatches,
        mediaAudit: parsedDoc.mediaAudit,
      });
      void logUserActivity({
        jobType: 'download_change_report',
        targetStyle,
        paperMode: targetStyle === 'apa7' ? paperMode : 'none',
        detail: isCustom
          ? `Exported Custom change report (${customStyle.name})`
          : 'Exported plain-text change report',
      });
    });
  };

  // ---- EMPTY / UPLOAD STATE ----
  if (!parsedDoc) {
    return (
      <div className="mx-auto max-w-[1040px] px-6 py-12">
        <div className="mb-8 max-w-2xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--color-ink)] text-balance">
            Upload a Word document to format locally
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Accepts <span className="font-medium text-[var(--color-ink)]">.docx files only</span>. Your file is parsed and reformatted directly in your browser with zero uploads, zero API fees, and a full transparent change report before download.
          </p>
        </div>

        {/* Target Style Bar */}
        <div className="mb-6 space-y-3 rounded-xl border border-[var(--color-line)] bg-white p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
              Target Style Manual
              <select
                value={styleMode}
                onChange={(e) => handleTargetStyleChange(e.target.value as StyleMode)}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value="apa7">APA 7th Edition</option>
                <option value="mla9">MLA 9th Edition</option>
                <option value="custom">Custom Format (Journal / Conference)</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
              Paper Profile
              <select
                value={paperMode}
                onChange={(e) => setPaperMode(e.target.value as PaperMode)}
                disabled={isCustom || targetStyle !== 'apa7'}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] disabled:opacity-50 focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value="student">Student Paper</option>
                <option value="professional">Professional Manuscript</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
              Font Family
              <select
                value={isCustom ? customStyle.fontId : fontId}
                onChange={(e) => setFontId(e.target.value as FontId)}
                disabled={isCustom}
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] disabled:opacity-60 focus:border-[var(--color-accent)] focus:outline-none"
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {isCustom && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-brand-teal-dark)]/40 bg-[var(--color-brand-teal-soft)]/50 px-3.5 py-2.5 text-xs">
              <span className="text-[var(--color-brand-navy)]">
                <strong>{customStyle.name || 'Custom Journal Format'}</strong> · {customStyle.pageSize.toUpperCase()} · {customStyle.fontSizePt} pt · {customStyle.lineSpacing}× · {customStyle.columns}-col
                {customStyle.blindReview ? ' · Double-blind' : ''}
              </span>
              <button
                type="button"
                onClick={() => setCustomModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-navy)] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--color-brand-blue)] cursor-pointer shrink-0"
              >
                <SlidersHorizontal className="h-3 w-3 text-[#2DD4CF]" aria-hidden="true" />
                <span>Edit Custom Rules</span>
              </button>
            </div>
          )}
        </div>

        {/* Strict .docx Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer.files[0];
            if (dropped) void handleFile(dropped);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-8 py-16 text-center transition-colors ${
            isDragging
              ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
              : 'border-[var(--color-line-strong)] bg-white'
          }`}
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-brand-teal-soft)] text-[var(--color-brand-navy)]">
            <Upload className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[var(--color-ink)]">
            {parsing ? 'Reading Word document XML…' : 'Drop your .docx file here'}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[var(--color-ink-muted)]">
            Preserves italics, bold text, hyperlinks, embedded images, and table cell data while checking figure and table naming and numbering.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => requireAuth('upload and format a .docx document', () => fileInputRef.current?.click())}
              disabled={parsing}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-accent)] px-5 py-2.5 text-sm font-medium text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Choose .docx File</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-line-strong)] bg-white px-5 py-2.5 text-sm font-medium text-[var(--color-ink)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] cursor-pointer"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Try With Sample Draft</span>
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
          {uploadError && (
            <p className="mt-5 rounded-lg bg-[var(--color-err-soft)] px-4 py-2.5 text-sm font-medium text-[var(--color-err)]">
              {uploadError}
            </p>
          )}
        </div>

        {/* Clean 3-column summary row */}
        <div className="mt-8 grid grid-cols-1 gap-6 border-t border-[var(--color-line)] pt-6 sm:grid-cols-3 text-sm">
          <div>
            <h3 className="font-semibold text-[var(--color-ink)]">Lossless media & tables</h3>
            <p className="mt-1 leading-relaxed text-[var(--color-ink-muted)]">
              Embedded figures and tables stay intact. Only caption naming, sequence numbers, and label style are audited.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[var(--color-ink)]">Honest citation conversion</h3>
            <p className="mt-1 leading-relaxed text-[var(--color-ink-muted)]">
              Converts APA 7 ↔ MLA 9 entries and in-text citations using italics from XML, flagging uncertain items instead of guessing.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[var(--color-ink)]">Transparent change report</h3>
            <p className="mt-1 leading-relaxed text-[var(--color-ink-muted)]">
              Review every formatting change, caption audit, and citation note on-screen or download a plain-text diff report.
            </p>
          </div>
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

  const flaggedCitations = parsedDoc.citations.filter((c) => c.confidence !== 'high').length;
  const mediaIssues = parsedDoc.mediaAudit.filter((m) => m.status === 'issue').length;
  const flaggedInText = parsedDoc.inTextMatches.filter(
    (m) => m.status === 'ambiguous' || m.status === 'unmatched'
  ).length;

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-6">
      {/* Compact Document Summary Toolbar */}
      <div className="mb-6 flex flex-col gap-4 rounded-xl border border-[var(--color-line)] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-ink-faint)] tabular-nums">
            <span className="font-medium text-[var(--color-ink)]">{parsedDoc.fileName}</span>
            <span aria-hidden="true">·</span>
            <span>{parsedDoc.wordCount.toLocaleString()} words</span>
            <span aria-hidden="true">·</span>
            <span>{parsedDoc.citations.length} references</span>
            <span aria-hidden="true">·</span>
            <span>{parsedDoc.tablesCount} table{parsedDoc.tablesCount === 1 ? '' : 's'}</span>
            <span aria-hidden="true">·</span>
            <span>{parsedDoc.imagesCount} image{parsedDoc.imagesCount === 1 ? '' : 's'}</span>
            <span aria-hidden="true">·</span>
            <span>
              Detected: {parsedDoc.detectedStyle === 'unknown' ? 'Unclassified' : parsedDoc.detectedStyle.toUpperCase()}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Target style manual"
            value={styleMode}
            onChange={(e) => handleTargetStyleChange(e.target.value as StyleMode)}
            className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
          >
            <option value="apa7">Convert to APA 7</option>
            <option value="mla9">Convert to MLA 9</option>
            <option value="custom">Custom Format (Journal / Conference)</option>
          </select>

          {isCustom ? (
            <button
              type="button"
              onClick={() => setCustomModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-brand-teal-dark)]/40 bg-[var(--color-brand-teal-soft)]/70 px-3 py-1.5 text-xs font-semibold text-[var(--color-brand-navy)] hover:border-[var(--color-brand-teal-dark)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--color-brand-teal-dark)]" aria-hidden="true" />
              <span>Edit Custom Rules</span>
            </button>
          ) : (
            targetStyle === 'apa7' && (
              <select
                aria-label="APA paper mode"
                value={paperMode}
                onChange={(e) => setPaperMode(e.target.value as PaperMode)}
                className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value="student">Student Paper</option>
                <option value="professional">Professional</option>
              </select>
            )
          )}

          <select
            aria-label="Font family"
            value={isCustom ? customStyle.fontId : fontId}
            onChange={(e) => setFontId(e.target.value as FontId)}
            disabled={isCustom}
            className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] disabled:opacity-60 focus:border-[var(--color-accent)] focus:outline-none"
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleDownloadFormatted}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-navy)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#2DD4CF]" aria-hidden="true" />
            <span>Download .docx</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Report (.txt)</span>
          </button>

          <button
            type="button"
            onClick={() => setParsedDoc(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Replace File</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Review & Cross-Check Pane */}
        <section className="lg:col-span-6 space-y-4">
          {/* Segmented Review Tabs */}
          <div className="flex overflow-x-auto rounded-lg border border-[var(--color-line)] bg-white p-1">
            {(
              [
                { id: 'report', label: 'Change Report' },
                {
                  id: 'citations',
                  label:
                    flaggedCitations + flaggedInText > 0
                      ? `Citations (${flaggedCitations + flaggedInText} to check)`
                      : `Citations (${parsedDoc.citations.length})`,
                },
                {
                  id: 'media',
                  label:
                    mediaIssues > 0
                      ? `Figures & Tables (${mediaIssues} issue${mediaIssues === 1 ? '' : 's'})`
                      : `Figures & Tables (${parsedDoc.mediaAudit.length})`,
                },
                { id: 'structure', label: 'Structure' },
              ] as { id: ReviewTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReviewTab(tab.id)}
                className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  reviewTab === tab.id
                    ? 'bg-[var(--color-brand-navy)] text-white'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-brand-navy)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Formatting Options Strip */}
          <div className="rounded-xl border border-[var(--color-line)] bg-white px-4 py-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--color-ink)]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={applyInTextConversion}
                onChange={(e) => setApplyInTextConversion(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--color-accent)]"
              />
              <span>Convert in-text citations</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={applyCaptionFixes}
                onChange={(e) => setApplyCaptionFixes(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--color-accent)]"
              />
              <span>Apply caption fixes</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={applySmartQuotes}
                onChange={(e) => setApplySmartQuotes(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--color-accent)]"
              />
              <span>Curly quotes</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={highlightChangesInPreview}
                onChange={(e) => setHighlightChangesInPreview(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--color-accent)]"
              />
              <span>Highlight changes in preview</span>
            </label>
            {targetStyle === 'mla9' ? (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mlaRepeatedAuthorDash}
                  onChange={(e) => setMlaRepeatedAuthorDash(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--color-accent)]"
                />
                <span>Use ---. for repeated author</span>
              </label>
            ) : (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAbstractPage}
                  onChange={(e) => setIncludeAbstractPage(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--color-accent)]"
                />
                <span>Abstract page</span>
              </label>
            )}
          </div>

          {/* Active Tab Content */}
          <div className="max-h-[calc(100vh-290px)] overflow-y-auto rounded-xl border border-[var(--color-line)] bg-white subtle-scroll">
            {/* TAB 1: Transparent Change Report */}
            {reviewTab === 'report' && (
              <div className="divide-y divide-[var(--color-line)]">
                {/* Metadata Quick Editor */}
                <div className="p-5 bg-[var(--color-surface-subtle)]/60 space-y-3">
                  <div className="text-xs font-semibold text-[var(--color-ink)]">
                    Header & Title Page Details (for Export)
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={metadata.author}
                      onChange={(e) => setMetadata((p) => ({ ...p, author: e.target.value }))}
                      placeholder="Author full name"
                      className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={metadata.date}
                      onChange={(e) => setMetadata((p) => ({ ...p, date: e.target.value }))}
                      placeholder="Date"
                      className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={metadata.course}
                      onChange={(e) => setMetadata((p) => ({ ...p, course: e.target.value }))}
                      placeholder="Course (optional)"
                      className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={metadata.instructor}
                      onChange={(e) => setMetadata((p) => ({ ...p, instructor: e.target.value }))}
                      placeholder="Instructor (optional)"
                      className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={metadata.affiliation}
                      onChange={(e) => setMetadata((p) => ({ ...p, affiliation: e.target.value }))}
                      placeholder="Institution / Department"
                      className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
                    />
                    <select
                      aria-label="Page size"
                      value={isCustom ? customStyle.pageSize : pageSize}
                      disabled={isCustom}
                      onChange={(e) => setPageSize(e.target.value as PageSizeId)}
                      className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs disabled:opacity-60 focus:border-[var(--color-accent)] focus:outline-none"
                    >
                      {Object.entries(PAGE_SIZES).map(([key, val]) => (
                        <option key={key} value={key}>
                          {val.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {targetStyle === 'mla9' && (
                    <label className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeMlaCoverPage}
                        onChange={(e) => setIncludeMlaCoverPage(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[var(--color-accent)]"
                      />
                      <span>Include optional MLA cover page</span>
                    </label>
                  )}
                </div>

                {parsedDoc.changes.map((item) => (
                  <div key={item.id} className="flex items-start gap-3 p-5">
                    {item.severity === 'applied' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-[var(--color-ok)] shrink-0" aria-hidden="true" />
                    ) : item.severity === 'review' ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 text-[var(--color-warn)] shrink-0" aria-hidden="true" />
                    ) : (
                      <Info className="mt-0.5 h-4 w-4 text-[var(--color-accent)] shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-[var(--color-ink)]">
                        <span>{item.title}</span>
                        <span className="text-xs font-normal text-[var(--color-ink-faint)]">
                          · {item.severity === 'applied' ? 'Applied' : item.severity === 'review' ? 'Needs review' : 'Note'}
                        </span>
                      </div>
                      {item.before && (
                        <p className="text-xs text-[var(--color-ink-faint)]">
                          Before: {item.before}
                        </p>
                      )}
                      {item.after && (
                        <p className="text-xs font-medium text-[var(--color-ink)]">
                          After: {item.after}
                        </p>
                      )}
                      <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TAB 2: Citations & In-Text Cross-Check */}
            {reviewTab === 'citations' && (
              <div className="divide-y divide-[var(--color-line)]">
                <div className="flex items-center justify-between px-5 py-4">
                  <div className="text-xs font-semibold text-[var(--color-ink)]">
                    Reference List ({parsedDoc.citations.length})
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBibDrawerOpen((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-line)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                    >
                      <span>Import .bib / .csv / RIS</span>
                      {bibDrawerOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingCitation(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-line-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                {bibDrawerOpen && (
                  <div className="bg-[var(--color-surface-subtle)] px-5 py-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        Upload a <strong>.bib</strong>, <strong>.ris</strong>, or <strong>.csv</strong> file or paste entries below.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            requireAuth('download the CSV references template', () => {
                              downloadReferenceCsvTemplate();
                              void logUserActivity({
                                jobType: 'download_csv_template',
                                targetStyle,
                                paperMode: 'none',
                                detail: 'Downloaded CSV template (Format)',
                              });
                            })
                          }
                          className="text-xs font-medium text-[var(--color-brand-blue)] hover:underline cursor-pointer"
                        >
                          CSV Template
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            requireAuth('upload a BibTeX, RIS, or CSV reference file', () =>
                              refFileInputRef.current?.click()
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--color-brand-navy)] hover:border-[var(--color-brand-blue)] cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5 text-[var(--color-brand-teal-dark)]" aria-hidden="true" />
                          <span>Upload File</span>
                        </button>
                        <input
                          ref={refFileInputRef}
                          type="file"
                          accept=".bib,.bibtex,.ris,.csv,text/csv,application/x-bibtex"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0] ?? null;
                            void handleImportRefFile(f);
                            e.target.value = '';
                          }}
                        />
                      </div>
                    </div>
                    <textarea
                      rows={4}
                      value={bibInput}
                      onChange={(e) => setBibInput(e.target.value)}
                      placeholder="@article{smith2023, author={Smith, John}, title={...}, journal={...}, year={2023}}"
                      className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 font-mono text-xs focus:border-[var(--color-accent)] focus:outline-none"
                    />
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-[var(--color-ink-muted)]">{bibMessage || ''}</span>
                      <button
                        type="button"
                        onClick={handleImportBib}
                        className="rounded-lg bg-[var(--color-ink)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 cursor-pointer"
                      >
                        Parse &amp; Add Entries
                      </button>
                    </div>
                  </div>
                )}

                {parsedDoc.citations.length === 0 ? (
                  <div className="px-5 py-8 text-center text-sm text-[var(--color-ink-muted)]">
                    No reference entries detected yet. You can tag paragraphs as &ldquo;Reference Entry&rdquo; in the Structure tab or add entries manually.
                  </div>
                ) : (
                  parsedDoc.citations.map((cite) => {
                    const formatted = formatCitationToRuns(cite, targetStyle);
                    const allNotes = [...cite.notes, ...formatted.conversionNotes];
                    return (
                      <div key={cite.id} className="space-y-2.5 px-5 py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="text-xs text-[var(--color-ink-faint)]">
                            <span
                              className={
                                cite.confidence === 'high'
                                  ? 'font-medium text-[var(--color-ok)]'
                                  : cite.confidence === 'review'
                                  ? 'font-medium text-[var(--color-warn)]'
                                  : 'font-medium text-[var(--color-err)]'
                              }
                            >
                              {cite.confidence === 'high'
                                ? 'Parsed cleanly'
                                : cite.confidence === 'review'
                                ? 'Verify details'
                                : 'Manual edit recommended'}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>{cite.type}</span>
                            <span aria-hidden="true"> · </span>
                            <span>Source: {cite.sourceStyle === 'unknown' ? 'unclassified' : cite.sourceStyle.toUpperCase()}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingCitation(cite)}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCitation(cite.id)}
                              aria-label="Delete citation"
                              className="rounded p-1 text-[var(--color-ink-faint)] hover:bg-[var(--color-err-soft)] hover:text-[var(--color-err)] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {cite.rawText && (
                          <p className="text-xs leading-relaxed text-[var(--color-ink-faint)]">
                            <span className="font-medium text-[var(--color-ink-muted)]">Original: </span>
                            {cite.rawText}
                          </p>
                        )}

                        <p className="text-sm leading-relaxed text-[var(--color-ink)]">
                          <span className="text-xs font-medium text-[var(--color-ink-muted)]">
                            {STYLE_PROFILES[targetStyle].shortName}:{' '}
                          </span>
                          {formatted.runs.map((r, i) => (
                            <span key={i} className={r.italic ? 'italic' : ''}>
                              {r.text}
                            </span>
                          ))}
                        </p>

                        {allNotes.length > 0 && (
                          <div className="space-y-0.5 text-xs text-[var(--color-warn)]">
                            {allNotes.map((n, i) => (
                              <p key={i}>Note: {n}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {/* In-Text Citations Cross-Check Table */}
                <div className="px-5 py-4 bg-[var(--color-surface-subtle)]/50">
                  <h3 className="text-xs font-semibold text-[var(--color-ink)]">
                    In-Text Citations Cross-Check ({parsedDoc.inTextMatches.length})
                  </h3>
                  {parsedDoc.inTextMatches.length === 0 ? (
                    <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                      No parenthetical in-text citations detected in the body text.
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-[var(--color-line)] rounded-lg border border-[var(--color-line)] bg-white">
                      {parsedDoc.inTextMatches.map((m) => (
                        <div key={m.id} className="space-y-1.5 px-3.5 py-2.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[var(--color-ink-muted)]">
                              {m.original} → <strong className="text-[var(--color-ink)]">{m.converted}</strong>
                            </span>
                            <span
                              className={
                                m.status === 'converted'
                                  ? 'text-[var(--color-ok)] font-medium'
                                  : m.status === 'unchanged'
                                  ? 'text-[var(--color-ink-faint)]'
                                  : 'text-[var(--color-warn)] font-medium'
                              }
                            >
                              {m.status === 'converted'
                                ? 'Matched'
                                : m.status === 'unchanged'
                                ? 'Already target style'
                                : m.status === 'ambiguous'
                                ? 'Select work'
                                : 'Unmatched'}
                            </span>
                          </div>
                          {m.note && <p className="text-[var(--color-ink-muted)]">{m.note}</p>}
                          {m.status === 'ambiguous' && m.candidateRefIds && (
                            <select
                              aria-label="Select matching source year"
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) handleResolveAmbiguousInText(m, e.target.value);
                              }}
                              className="rounded border border-[var(--color-line-strong)] px-2 py-1 text-xs"
                            >
                              <option value="">Choose matching reference…</option>
                              {m.candidateRefIds.map((rid) => {
                                const r = parsedDoc.citations.find((c) => c.id === rid);
                                if (!r) return null;
                                return (
                                  <option key={rid} value={rid}>
                                    {r.authors[0]?.lastName} ({r.year}) — {r.title.slice(0, 42)}
                                  </option>
                                );
                              })}
                            </select>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Figures & Tables Naming Audit */}
            {reviewTab === 'media' && (
              <div className="divide-y divide-[var(--color-line)]">
                <div className="px-5 py-4 bg-[var(--color-surface-subtle)]/60">
                  <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                    Embedded image files ({parsedDoc.imagesCount}) and table cell contents ({parsedDoc.tablesCount}) are <strong className="text-[var(--color-ink)]">preserved unchanged</strong>. Only caption labels, punctuation, and sequential numbering are checked below.
                  </p>
                </div>

                {parsedDoc.mediaAudit.length === 0 ? (
                  <div className="px-5 py-8 text-center text-sm text-[var(--color-ink-muted)]">
                    No figure or table captions were detected in this document.
                  </div>
                ) : (
                  parsedDoc.mediaAudit.map((item) => (
                    <div key={item.id} className="space-y-2 px-5 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-xs">
                          <span
                            className={`font-medium ${
                              item.status === 'compliant' ? 'text-[var(--color-ok)]' : 'text-[var(--color-warn)]'
                            }`}
                          >
                            {item.status === 'compliant' ? 'Compliant' : 'Naming / numbering check'}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="capitalize text-[var(--color-ink-faint)]">{item.kind}</span>
                        </div>
                        {item.status === 'issue' && (
                          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--color-ink)] cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              checked={item.applyFix}
                              onChange={() => handleToggleMediaFix(item)}
                              className="h-3.5 w-3.5 accent-[var(--color-accent)]"
                            />
                            <span>Apply fix</span>
                          </label>
                        )}
                      </div>
                      <p className="text-xs text-[var(--color-ink-faint)]">
                        Original: {item.originalLabel}
                      </p>
                      {item.status === 'issue' && (
                        <p className="text-sm font-medium text-[var(--color-ink)]">
                          Suggested ({STYLE_PROFILES[targetStyle].shortName}): {item.suggestedLabel}
                        </p>
                      )}
                      <p className="text-xs text-[var(--color-ink-muted)]">{item.note}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB 4: Structure Re-Tagging */}
            {reviewTab === 'structure' && (
              <div className="divide-y divide-[var(--color-line)]">
                <div className="px-5 py-3.5 bg-[var(--color-surface-subtle)]/60 text-xs text-[var(--color-ink-muted)]">
                  Correct any auto-detected heading, title, block quote, or reference entry below. The preview and exported .docx update immediately.
                </div>
                {parsedDoc.blocks
                  .filter((b) => b.type !== 'table' && b.type !== 'image')
                  .map((block) => {
                    const snippet = runsToPlainText(block.runs);
                    return (
                      <div key={block.id} className="flex items-start justify-between gap-4 px-5 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-[var(--color-ink)]">
                            {snippet || '(empty)'}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--color-ink-faint)]">
                            {block.originalStyleName ? `Word style: ${block.originalStyleName}` : 'Auto-detected'}
                          </p>
                        </div>
                        <select
                          aria-label="Block type"
                          value={block.type}
                          onChange={(e) => handleBlockTypeChange(block.id, e.target.value as BlockType)}
                          className="rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none shrink-0"
                        >
                          {BLOCK_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </section>

        {/* Right Live Preview Pane */}
        <section className="lg:col-span-6">
          <div className="mb-3 flex items-center justify-between text-xs text-[var(--color-ink-muted)]">
            <span>
              Live Output Preview · {isCustom ? `${customStyle.name || 'Custom'} (Custom)` : STYLE_PROFILES[targetStyle].name}
            </span>
            <span>
              {highlightChangesInPreview ? 'Amber highlights mark edited spans' : 'Clean preview'}
            </span>
          </div>
          <div className="max-h-[calc(100vh-180px)] overflow-y-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-desk)] p-5 subtle-scroll">
            <PaperPreview
              blocks={parsedDoc.blocks}
              citations={parsedDoc.citations}
              inTextMatches={parsedDoc.inTextMatches}
              mediaAudit={parsedDoc.mediaAudit}
              options={options}
            />
          </div>
        </section>
      </div>

      {(editingCitation || isAddingCitation) && (
        <CitationEditorModal
          citation={editingCitation}
          onSave={handleSaveCitation}
          onClose={() => {
            setEditingCitation(null);
            setIsAddingCitation(false);
          }}
        />
      )}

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

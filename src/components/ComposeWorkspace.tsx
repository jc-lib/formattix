import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  ImagePlus,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AuthorEntry,
  CitationRecord,
  CustomStyleProfile,
  DocumentBlock,
  FontId,
  FormattingOptions,
  ImageData,
  PageSizeId,
  PaperMode,
  PublicationType,
  StyleId,
  TableData,
  TemplateMetadata,
} from '../types/document';
import { createId, formatShortTitle } from '../lib/caseUtils';
import {
  downloadReferenceCsvTemplate,
  formatCitationToRuns,
  parseReferencesImport,
} from '../lib/citationEngine';
import {
  buildRequiredDeclarationBlocks,
  getEffectiveTargetStyle,
  hasRequiredSectionHeading,
  REQUIRED_SECTION_OPTIONS,
} from '../lib/customStyle';
import { exportDocumentToDocx } from '../lib/docxExporter';
import { logUserActivity } from '../lib/firebase';
import { buildTemplateBlocks, getDefaultMetadata } from '../lib/sampleDocuments';
import {
  decryptDraftPayload,
  encryptDraftPayload,
  isEncryptedDraftEnvelope,
  type EncryptedDraftEnvelope,
} from '../lib/draftCrypto';
import { FONT_OPTIONS, PAGE_SIZES, STYLE_PROFILES } from '../lib/styleProfiles';
import { CustomStyleQuestionnaire } from './CustomStyleQuestionnaire';
import { PaperPreview } from './PaperPreview';
import { CitationEditorModal } from './CitationEditorModal';

const DRAFT_STORAGE_KEY = 'formattix_compose_draft_v1';

type StyleMode = StyleId | 'custom';

interface ComposeWorkspaceProps {
  requireAuth: (actionLabel: string, action: () => void | Promise<void>) => void;
  customStyle: CustomStyleProfile;
  onUpdateCustomStyle: (next: CustomStyleProfile) => void;
}

type ComposeItemKind =
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'heading4'
  | 'heading5'
  | 'paragraph'
  | 'blockquote'
  | 'table'
  | 'image';

interface ComposeItem {
  id: string;
  kind: ComposeItemKind;
  text: string;
  caption?: string;
  note?: string;
  table?: string[][];
  image?: ImageData;
}

interface SerializedImage {
  dataUrl: string;
  mimeType: string;
  extension: ImageData['extension'];
  widthPx: number;
  heightPx: number;
  altText?: string;
}

interface SerializedComposeItem {
  id: string;
  kind: ComposeItemKind;
  text: string;
  caption?: string;
  note?: string;
  table?: string[][];
  image?: SerializedImage;
}

interface SerializedDraft {
  version: 1;
  savedAt: string;
  targetStyle: StyleId;
  useCustomStyle?: boolean;
  publicationType: PublicationType;
  fontId: FontId;
  pageSize: PageSizeId;
  metadata: TemplateMetadata;
  items: SerializedComposeItem[];
  citations: CitationRecord[];
}

const PUBLICATION_TYPES: {
  id: PublicationType;
  label: string;
  apaMode: PaperMode;
  role: 'academic_course' | 'thesis_dissertation' | 'publication';
}[] = [
  { id: 'student', label: 'Student Paper / Assignment', apaMode: 'student', role: 'academic_course' },
  { id: 'research_article', label: 'Research Article / Journal Manuscript', apaMode: 'professional', role: 'publication' },
  { id: 'thesis', label: 'Thesis', apaMode: 'student', role: 'thesis_dissertation' },
  { id: 'dissertation', label: 'Dissertation', apaMode: 'student', role: 'thesis_dissertation' },
  { id: 'project_report', label: 'Project Report', apaMode: 'student', role: 'academic_course' },
  { id: 'book_chapter', label: 'Book Chapter / Monograph', apaMode: 'professional', role: 'publication' },
  { id: 'conference_paper', label: 'Conference Paper', apaMode: 'professional', role: 'publication' },
];

const KIND_LABELS: Record<ComposeItemKind, string> = {
  heading1: 'Heading 1',
  heading2: 'Subheading (L2)',
  heading3: 'Subheading (L3)',
  heading4: 'Heading L4 (Run-in)',
  heading5: 'Heading L5 (Run-in)',
  paragraph: 'Paragraph',
  blockquote: 'Block Quote',
  table: 'Table',
  image: 'Image / Figure',
};

function makeEmptyAuthors(seedMeta: TemplateMetadata): AuthorEntry[] {
  const list: AuthorEntry[] = [];
  if (seedMeta.author.trim() || seedMeta.affiliation.trim()) {
    list.push({
      id: createId('auth'),
      name: seedMeta.author.trim(),
      affiliation: seedMeta.affiliation.trim(),
      orcid: '',
    });
  } else {
    list.push({ id: createId('auth'), name: '', affiliation: '', orcid: '' });
  }
  return list;
}

function createInitialMetadata(style: StyleId, pubType: PublicationType): TemplateMetadata {
  const metaCfg = PUBLICATION_TYPES.find((p) => p.id === pubType) ?? PUBLICATION_TYPES[0];
  const base = getDefaultMetadata(style, metaCfg.apaMode);
  return {
    ...base,
    publicationType: pubType,
    authorsList: makeEmptyAuthors(base),
    degreeProgram: pubType === 'thesis' ? 'Master of Arts' : pubType === 'dissertation' ? 'Doctor of Philosophy' : '',
  };
}

function syncPrimaryAuthorFields(meta: TemplateMetadata, authors: AuthorEntry[]): TemplateMetadata {
  const first = authors[0];
  const restNames = authors
    .slice(1)
    .map((a) => a.name.trim())
    .filter(Boolean)
    .join(', ');
  return {
    ...meta,
    authorsList: authors,
    author: first?.name ?? '',
    affiliation: first?.affiliation ?? '',
    coAuthors: restNames,
  };
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function serializeItems(items: ComposeItem[], stripImages = false): SerializedComposeItem[] {
  return items.map((item) => ({
    id: item.id,
    kind: item.kind,
    text: item.text,
    caption: item.caption,
    note: item.note,
    table: item.table,
    image:
      !stripImages && item.image
        ? {
            dataUrl: item.image.dataUrl,
            mimeType: item.image.mimeType,
            extension: item.image.extension,
            widthPx: item.image.widthPx,
            heightPx: item.image.heightPx,
            altText: item.image.altText,
          }
        : undefined,
  }));
}

function deserializeItems(items: SerializedComposeItem[]): ComposeItem[] {
  return items.map((item) => ({
    id: item.id || createId('ci'),
    kind: item.kind,
    text: item.text ?? '',
    caption: item.caption,
    note: item.note,
    table: item.table,
    image: item.image?.dataUrl
      ? {
          data: dataUrlToUint8Array(item.image.dataUrl),
          dataUrl: item.image.dataUrl,
          mimeType: item.image.mimeType || 'image/png',
          extension: item.image.extension || 'png',
          widthPx: item.image.widthPx || 420,
          heightPx: item.image.heightPx || 280,
          altText: item.image.altText,
        }
      : undefined,
  }));
}

const SAMPLE_INTRO_APA =
  'Introduce your topic, explain its significance, and outline the purpose of your manuscript directly beneath the repeated bold title (APA 7 omits an “Introduction” heading). Consistent structure helps readers follow your argument clearly (Walker, 2022, p. 118).';
const SAMPLE_INTRO_MLA =
  'Introduce your topic, explain its significance, and outline the purpose of your manuscript directly beneath your centered title. Consistent structure helps readers follow your argument clearly (Walker 118).';

function buildSampleComposeItems(style: StyleId): ComposeItem[] {
  // Per APA 7 Section 2.27, do NOT begin with an "Introduction" Level 1 heading — start directly beneath the repeated bold title.
  return [
    {
      id: createId('ci'),
      kind: 'paragraph',
      text: style === 'apa7' ? SAMPLE_INTRO_APA : SAMPLE_INTRO_MLA,
    },
    {
      id: createId('ci'),
      kind: 'heading1',
      text: style === 'apa7' ? 'Literature Review' : 'Background and Critical Context',
    },
    {
      id: createId('ci'),
      kind: 'heading2',
      text: 'Key Themes',
    },
    {
      id: createId('ci'),
      kind: 'paragraph',
      text: 'Use headings (Levels 1–5), paragraphs, block quotes, tables, and figures below to assemble your complete manuscript directly in your browser.',
    },
  ];
}

function parsePlainTextToItems(raw: string): ComposeItem[] {
  const chunks = raw
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return chunks.map((text): ComposeItem => {
    if (text.startsWith('##### ')) {
      return { id: createId('ci'), kind: 'heading5', text: text.slice(6).trim() };
    }
    if (text.startsWith('#### ')) {
      return { id: createId('ci'), kind: 'heading4', text: text.slice(5).trim() };
    }
    if (text.startsWith('### ')) {
      return { id: createId('ci'), kind: 'heading3', text: text.slice(4).trim() };
    }
    if (text.startsWith('## ')) {
      return { id: createId('ci'), kind: 'heading2', text: text.slice(3).trim() };
    }
    if (text.startsWith('# ')) {
      return { id: createId('ci'), kind: 'heading1', text: text.slice(2).trim() };
    }
    if (text.startsWith('> ')) {
      return { id: createId('ci'), kind: 'blockquote', text: text.slice(2).trim() };
    }
    return { id: createId('ci'), kind: 'paragraph', text: text.replace(/\n/g, ' ') };
  });
}

function loadDraftFromStorage(): SerializedDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SerializedDraft>;
    if (parsed.version !== 1 || !parsed.metadata || !Array.isArray(parsed.items)) return null;
    return parsed as SerializedDraft;
  } catch {
    return null;
  }
}

function formatSavedTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'just now';
  }
}

function readImageFile(file: File): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Invalid image data.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const mime = file.type || 'image/png';
        const ext: ImageData['extension'] = mime.includes('jpeg') || mime.includes('jpg')
          ? 'jpg'
          : mime.includes('gif')
          ? 'gif'
          : mime.includes('bmp')
          ? 'bmp'
          : 'png';
        const maxW = 480;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        resolve({
          data: dataUrlToUint8Array(dataUrl),
          dataUrl,
          mimeType: mime,
          extension: ext,
          widthPx: Math.max(80, Math.round(img.naturalWidth * scale)),
          heightPx: Math.max(60, Math.round(img.naturalHeight * scale)),
          altText: file.name.replace(/\.[^.]+$/, ''),
        });
      };
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function ComposeWorkspace({
  requireAuth,
  customStyle,
  onUpdateCustomStyle,
}: ComposeWorkspaceProps) {
  const initialDraft = useMemo(() => loadDraftFromStorage(), []);

  const [styleMode, setStyleMode] = useState<StyleMode>(
    initialDraft?.useCustomStyle ? 'custom' : (initialDraft?.targetStyle ?? 'apa7')
  );
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [publicationType, setPublicationType] = useState<PublicationType>(
    initialDraft?.publicationType ?? 'student'
  );
  const [fontId, setFontId] = useState<FontId>(initialDraft?.fontId ?? 'times');
  const [pageSize, setPageSize] = useState<PageSizeId>(initialDraft?.pageSize ?? 'letter');

  const isCustom = styleMode === 'custom';
  const targetStyle: StyleId = isCustom ? getEffectiveTargetStyle(customStyle) : styleMode;
  const [metadata, setMetadata] = useState<TemplateMetadata>(() => {
    if (initialDraft?.metadata) {
      const m = initialDraft.metadata;
      const authors = m.authorsList && m.authorsList.length > 0 ? m.authorsList : makeEmptyAuthors(m);
      return syncPrimaryAuthorFields(m, authors);
    }
    return createInitialMetadata('apa7', 'student');
  });
  const [items, setItems] = useState<ComposeItem[]>(() => {
    if (initialDraft?.items && initialDraft.items.length > 0) {
      try {
        return deserializeItems(initialDraft.items);
      } catch {
        return buildSampleComposeItems('apa7');
      }
    }
    return buildSampleComposeItems('apa7');
  });
  const [citations, setCitations] = useState<CitationRecord[]>(() => {
    if (initialDraft?.citations) return initialDraft.citations;
    return buildTemplateBlocks('apa7', 'student', createInitialMetadata('apa7', 'student')).citations;
  });

  const [editingCitation, setEditingCitation] = useState<CitationRecord | null>(null);
  const [isAddingCitation, setIsAddingCitation] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [quickPasteOpen, setQuickPasteOpen] = useState(false);
  const [quickPasteText, setQuickPasteText] = useState('');
  const [savedAt, setSavedAt] = useState<string | null>(initialDraft?.savedAt ?? null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<string | null>(null);

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [encryptOnSave, setEncryptOnSave] = useState(true);
  const [savePassphrase, setSavePassphrase] = useState('');
  const [savePassphraseConfirm, setSavePassphraseConfirm] = useState('');
  const [saveModalError, setSaveModalError] = useState<string | null>(null);
  const [savingDraftFile, setSavingDraftFile] = useState(false);

  const [pendingEncrypted, setPendingEncrypted] = useState<{
    fileName: string;
    envelope: EncryptedDraftEnvelope;
  } | null>(null);
  const [unlockPassphrase, setUnlockPassphrase] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const resumeFileInputRef = useRef<HTMLInputElement | null>(null);
  const refImportInputRef = useRef<HTMLInputElement | null>(null);
  const lastAddedIdRef = useRef<string | null>(null);
  const hydratedRef = useRef(false);
  const [refImportStatus, setRefImportStatus] = useState<string | null>(null);

  const pubCfg = PUBLICATION_TYPES.find((p) => p.id === publicationType) ?? PUBLICATION_TYPES[0];
  const paperMode: PaperMode = isCustom
    ? customStyle.separateTitlePage
      ? 'professional'
      : 'student'
    : targetStyle === 'apa7'
    ? pubCfg.apaMode
    : 'student';
  const authors = metadata.authorsList && metadata.authorsList.length > 0
    ? metadata.authorsList
    : makeEmptyAuthors(metadata);

  // Auto-save draft locally in browser localStorage (zero server storage)
  useEffect(() => {
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      return;
    }

    const timer = window.setTimeout(() => {
      const now = new Date().toISOString();
      const payload: SerializedDraft = {
        version: 1,
        savedAt: now,
        targetStyle,
        useCustomStyle: isCustom,
        publicationType,
        fontId,
        pageSize,
        metadata,
        items: serializeItems(items, false),
        citations,
      };
      try {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
        setSavedAt(now);
        setStorageNotice(null);
      } catch {
        // Quota exceeded (typically due to large embedded images) — preserve text, tables & details
        try {
          const lighter: SerializedDraft = {
            ...payload,
            items: serializeItems(items, true),
          };
          localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(lighter));
          setSavedAt(now);
          setStorageNotice(
            'Large images exceeded browser storage; text, tables, and details are auto-saved. Use Save Draft (.json) to keep images across sessions.'
          );
        } catch {
          setStorageNotice('Browser storage is full. Use Save Draft (.json) to preserve your work.');
        }
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [targetStyle, isCustom, publicationType, fontId, pageSize, metadata, items, citations]);

  const activeBlocks = useMemo<DocumentBlock[]>(() => {
    const out: DocumentBlock[] = [];
    let tableCounter = 0;
    let figureCounter = 0;

    for (const item of items) {
      if (
        item.kind === 'heading1' ||
        item.kind === 'heading2' ||
        item.kind === 'heading3' ||
        item.kind === 'heading4' ||
        item.kind === 'heading5'
      ) {
        if (!item.text.trim()) continue;
        out.push({
          id: item.id,
          type: item.kind,
          runs: [{ text: item.text.trim() }],
        });
        continue;
      }
      if (item.kind === 'blockquote') {
        if (!item.text.trim()) continue;
        out.push({
          id: item.id,
          type: 'blockquote',
          runs: [{ text: item.text.trim() }],
        });
        continue;
      }
      if (item.kind === 'paragraph') {
        if (!item.text.trim()) continue;
        out.push({
          id: item.id,
          type: 'paragraph',
          runs: [{ text: item.text.trim() }],
        });
        continue;
      }
      if (item.kind === 'table' && item.table && item.table.length > 0) {
        tableCounter += 1;
        const captionText = item.caption?.trim()
          ? item.caption.trim().match(/^Table\s+\d+/i)
            ? item.caption.trim()
            : `Table ${tableCounter} ${item.caption.trim()}`
          : `Table ${tableCounter}`;
        out.push({
          id: `${item.id}_cap`,
          type: 'tableCaption',
          runs: [{ text: targetStyle === 'apa7' ? captionText : captionText.replace(/^(Table\s+\d+)\s+/, '$1. ') }],
        });
        const tableData: TableData = {
          rows: item.table.map((row, rIdx) =>
            row.map((cell) => ({
              runs: [{ text: cell, bold: rIdx === 0 }],
              align: 'left',
            }))
          ),
        };
        out.push({
          id: item.id,
          type: 'table',
          runs: [],
          table: tableData,
        });
        if (item.note?.trim()) {
          const cleanNote = item.note.trim().replace(/^(?:Note\.|Source:)\s*/i, '');
          out.push({
            id: `${item.id}_note`,
            type: 'paragraph',
            runs:
              targetStyle === 'apa7'
                ? [{ text: 'Note.', italic: true }, { text: ` ${cleanNote}` }]
                : [{ text: `Source: ${cleanNote}` }],
          });
        }
        continue;
      }
      if (item.kind === 'image' && item.image) {
        figureCounter += 1;
        const captionText = item.caption?.trim()
          ? item.caption.trim().match(/^(?:Figure|Fig\.?)\s+\d+/i)
            ? item.caption.trim()
            : targetStyle === 'apa7'
            ? `Figure ${figureCounter} ${item.caption.trim()}`
            : `Fig. ${figureCounter}. ${item.caption.trim()}`
          : targetStyle === 'apa7'
          ? `Figure ${figureCounter}`
          : `Fig. ${figureCounter}.`;
        out.push({
          id: `${item.id}_cap`,
          type: 'figureCaption',
          runs: [{ text: captionText }],
        });
        out.push({
          id: item.id,
          type: 'image',
          runs: [],
          image: item.image,
        });
        if (item.note?.trim() && targetStyle === 'apa7') {
          const cleanNote = item.note.trim().replace(/^Note\.\s*/i, '');
          out.push({
            id: `${item.id}_note`,
            type: 'paragraph',
            runs: [{ text: 'Note.', italic: true }, { text: ` ${cleanNote}` }],
          });
        }
      }
    }

    return out;
  }, [items, targetStyle]);

  const options: FormattingOptions = useMemo(
    () => ({
      targetStyle,
      paperMode,
      fontId: isCustom ? customStyle.fontId : fontId,
      pageSize: isCustom ? customStyle.pageSize : pageSize,
      mlaRepeatedAuthorDash: metadata.mlaRepeatedAuthorDash,
      includeMlaCoverPage: isCustom ? customStyle.separateTitlePage : metadata.includeMlaCoverPage,
      includeAbstractPage: isCustom ? customStyle.includeAbstract : metadata.includeAbstract,
      applySmartQuotes: true,
      applyInTextConversion: false,
      applyCaptionFixes: false,
      highlightChangesInPreview: false,
      metadata: {
        ...metadata,
        publicationType,
      },
      customStyle: isCustom ? customStyle : undefined,
    }),
    [targetStyle, paperMode, fontId, pageSize, metadata, publicationType, isCustom, customStyle]
  );

  const complianceMetrics = useMemo(() => {
    const countWords = (txt: string) =>
      txt
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
    const bodyWords = items
      .filter((it) => it.kind === 'paragraph' || it.kind === 'blockquote' || it.kind.startsWith('heading'))
      .reduce((sum, it) => sum + countWords(it.text), 0);
    const abstractWords = countWords(metadata.abstract || '');
    const keywordCount = (metadata.keywords || '')
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean).length;
    const missingSections = isCustom
      ? customStyle.requiredSections.filter((id) => {
          return !items.some(
            (it) =>
              (it.kind === 'heading1' || it.kind === 'heading2' || it.kind === 'heading3') &&
              hasRequiredSectionHeading(it.text, id)
          );
        })
      : [];
    return { bodyWords, abstractWords, keywordCount, missingSections };
  }, [items, metadata.abstract, metadata.keywords, isCustom, customStyle.requiredSections]);

  const handleInsertMissingSections = () => {
    if (!isCustom || complianceMetrics.missingSections.length === 0) return;
    const additions = buildRequiredDeclarationBlocks(complianceMetrics.missingSections, activeBlocks);
    if (additions.length === 0) return;
    const newItems: ComposeItem[] = additions.map((b) => ({
      id: b.id,
      kind: b.type === 'heading1' ? 'heading1' : 'paragraph',
      text: b.runs.map((r) => r.text).join(''),
    }));
    setItems((prev) => [...prev, ...newItems]);
    setDraftStatus(`Inserted ${complianceMetrics.missingSections.length} required declaration section${complianceMetrics.missingSections.length === 1 ? '' : 's'}.`);
  };

  const handleStyleModeChange = (nextMode: StyleMode) => {
    setStyleMode(nextMode);
    const nextEffective: StyleId =
      nextMode === 'custom' ? getEffectiveTargetStyle(customStyle) : nextMode;
    // Keep untouched default sample prose synchronized with the selected style
    setItems((prev) =>
      prev.map((it) => {
        if (it.kind === 'paragraph' && (it.text === SAMPLE_INTRO_APA || it.text === SAMPLE_INTRO_MLA)) {
          return { ...it, text: nextEffective === 'apa7' ? SAMPLE_INTRO_APA : SAMPLE_INTRO_MLA };
        }
        if (
          it.kind === 'heading1' &&
          (it.text === 'Literature Review' || it.text === 'Background and Critical Context')
        ) {
          return {
            ...it,
            text: nextEffective === 'apa7' ? 'Literature Review' : 'Background and Critical Context',
          };
        }
        return it;
      })
    );
    if (nextMode === 'custom') {
      setCustomModalOpen(true);
    }
  };

  const updateMeta = <K extends keyof TemplateMetadata>(key: K, value: TemplateMetadata[K]) => {
    setMetadata((prev) => ({ ...prev, [key]: value }));
  };

  const handlePublicationTypeChange = (nextType: PublicationType) => {
    setPublicationType(nextType);
    const cfg = PUBLICATION_TYPES.find((p) => p.id === nextType) ?? PUBLICATION_TYPES[0];
    setMetadata((prev) => ({
      ...prev,
      publicationType: nextType,
      degreeProgram:
        prev.degreeProgram ||
        (nextType === 'thesis'
          ? 'Master of Arts'
          : nextType === 'dissertation'
          ? 'Doctor of Philosophy'
          : ''),
      runningHead:
        cfg.apaMode === 'professional' && !prev.runningHead && prev.title
          ? formatShortTitle(prev.title, 50)
          : prev.runningHead,
    }));
  };

  const handleAuthorChange = (id: string, field: keyof Omit<AuthorEntry, 'id'>, value: string) => {
    const next = authors.map((a) => (a.id === id ? { ...a, [field]: value } : a));
    setMetadata((prev) => syncPrimaryAuthorFields(prev, next));
  };

  const handleAddAuthor = () => {
    const next = [...authors, { id: createId('auth'), name: '', affiliation: '', orcid: '' }];
    setMetadata((prev) => syncPrimaryAuthorFields(prev, next));
  };

  const handleRemoveAuthor = (id: string) => {
    if (authors.length <= 1) return;
    const next = authors.filter((a) => a.id !== id);
    setMetadata((prev) => syncPrimaryAuthorFields(prev, next));
  };

  const addItem = (kind: ComposeItemKind) => {
    const base: ComposeItem = { id: createId('ci'), kind, text: '' };
    if (kind === 'table') {
      base.caption = 'Summary of Findings';
      base.table = [
        ['Column 1', 'Column 2', 'Column 3'],
        ['Row 1', '', ''],
        ['Row 2', '', ''],
      ];
    } else if (kind === 'image') {
      base.caption = 'Illustration Description';
    }
    lastAddedIdRef.current = base.id;
    setItems((prev) => [...prev, base]);
  };

  useEffect(() => {
    const id = lastAddedIdRef.current;
    if (!id) return;
    lastAddedIdRef.current = null;
    requestAnimationFrame(() => {
      const el = document.getElementById(`compose-block-${id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [items]);

  const updateItem = (id: string, patch: Partial<ComposeItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const updateTableCell = (id: string, rIdx: number, cIdx: number, value: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id || !it.table) return it;
        const rows = it.table.map((row, ri) =>
          ri === rIdx ? row.map((cell, ci) => (ci === cIdx ? value : cell)) : row
        );
        return { ...it, table: rows };
      })
    );
  };

  const addTableRow = (id: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id || !it.table) return it;
        const colCount = it.table[0]?.length ?? 3;
        return { ...it, table: [...it.table, Array(colCount).fill('')] };
      })
    );
  };

  const removeTableRow = (id: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id || !it.table || it.table.length <= 2) return it;
        return { ...it, table: it.table.slice(0, -1) };
      })
    );
  };

  const addTableCol = (id: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id || !it.table) return it;
        return {
          ...it,
          table: it.table.map((row, ri) => [...row, ri === 0 ? `Col ${row.length + 1}` : '']),
        };
      })
    );
  };

  const removeTableCol = (id: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id || !it.table || (it.table[0]?.length ?? 0) <= 2) return it;
        return { ...it, table: it.table.map((row) => row.slice(0, -1)) };
      })
    );
  };

  const handleImagePick = async (id: string, file: File | null) => {
    if (!file) return;
    try {
      const imgData = await readImageFile(file);
      updateItem(id, { image: imgData });
      setDraftStatus(`Image "${file.name}" added locally in memory.`);
      void logUserActivity({
        jobType: 'upload_image',
        targetStyle,
        paperMode: targetStyle === 'apa7' ? paperMode : 'none',
        detail: `Added figure (${imgData.extension.toUpperCase()})`,
      });
    } catch (err) {
      setDraftStatus(err instanceof Error ? err.message : 'Unable to load image.');
    }
  };

  const handleApplyQuickPaste = (mode: 'append' | 'replace') => {
    const parsed = parsePlainTextToItems(quickPasteText);
    if (parsed.length === 0) return;
    setItems((prev) => (mode === 'replace' ? parsed : [...prev, ...parsed]));
    setQuickPasteText('');
    setQuickPasteOpen(false);
    setDraftStatus(`${parsed.length} section${parsed.length === 1 ? '' : 's'} added from text.`);
  };

  const applyLoadedDraft = (parsed: Partial<SerializedDraft>, sourceLabel: string) => {
    if (parsed.version !== 1 || !parsed.metadata || !Array.isArray(parsed.items)) {
      setDraftStatus('This file is not a valid Formattix draft.');
      return false;
    }
    setStyleMode(parsed.useCustomStyle ? 'custom' : (parsed.targetStyle ?? 'apa7'));
    setPublicationType(parsed.publicationType ?? 'student');
    setFontId(parsed.fontId ?? 'times');
    setPageSize(parsed.pageSize ?? 'letter');
    const nextAuthors =
      parsed.metadata.authorsList && parsed.metadata.authorsList.length > 0
        ? parsed.metadata.authorsList
        : makeEmptyAuthors(parsed.metadata);
    setMetadata(syncPrimaryAuthorFields(parsed.metadata, nextAuthors));
    setItems(deserializeItems(parsed.items));
    setCitations(Array.isArray(parsed.citations) ? parsed.citations : []);
    setSavedAt(parsed.savedAt ?? new Date().toISOString());
    setDraftStatus(`Resumed draft from "${sourceLabel}".`);
    return true;
  };

  const handleSaveDraftFile = () => {
    requireAuth('download a portable draft file (.formattix.json)', () => {
      setSaveModalError(null);
      setSavePassphrase('');
      setSavePassphraseConfirm('');
      setSaveModalOpen(true);
    });
  };

  const handleConfirmSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveModalError(null);

    if (encryptOnSave) {
      if (savePassphrase.length < 6) {
        setSaveModalError('Passphrase must be at least 6 characters.');
        return;
      }
      if (savePassphrase !== savePassphraseConfirm) {
        setSaveModalError('Passphrases do not match.');
        return;
      }
    }

    setSavingDraftFile(true);
    try {
      const now = new Date().toISOString();
      const payload: SerializedDraft = {
        version: 1,
        savedAt: now,
        targetStyle,
        useCustomStyle: isCustom,
        publicationType,
        fontId,
        pageSize,
        metadata,
        items: serializeItems(items, false),
        citations,
      };

      const fileObject = encryptOnSave
        ? await encryptDraftPayload(payload, savePassphrase)
        : payload;

      const blob = new Blob([JSON.stringify(fileObject, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const base = (metadata.title || 'Manuscript').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 36);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${base}.formattix.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      setSaveModalOpen(false);
      setSavePassphrase('');
      setSavePassphraseConfirm('');
      setDraftStatus(
        encryptOnSave
          ? 'Encrypted draft saved locally (.formattix.json, AES-256-GCM).'
          : 'Plain JSON draft saved locally (.formattix.json, unencrypted).'
      );
      void logUserActivity({
        jobType: 'save_draft_json',
        targetStyle,
        paperMode: targetStyle === 'apa7' ? paperMode : 'none',
        detail: encryptOnSave ? 'Saved encrypted .formattix.json' : 'Saved plain .formattix.json',
      });
    } catch (err) {
      setSaveModalError(err instanceof Error ? err.message : 'Unable to save draft file.');
    } finally {
      setSavingDraftFile(false);
    }
  };

  const handleResumeDraftFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (isEncryptedDraftEnvelope(parsed)) {
        setUnlockPassphrase('');
        setUnlockError(null);
        setPendingEncrypted({ fileName: file.name, envelope: parsed });
        return;
      }
      if (applyLoadedDraft(parsed as Partial<SerializedDraft>, file.name)) {
        void logUserActivity({
          jobType: 'resume_draft_json',
          targetStyle,
          paperMode: targetStyle === 'apa7' ? paperMode : 'none',
          detail: 'Resumed plain .formattix.json',
        });
      }
    } catch {
      setDraftStatus('Could not read draft file. Choose a valid .formattix.json file.');
    }
  };

  const handleConfirmUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEncrypted) return;
    if (!unlockPassphrase) {
      setUnlockError('Enter the passphrase for this draft.');
      return;
    }
    setUnlocking(true);
    setUnlockError(null);
    try {
      const decrypted = await decryptDraftPayload<SerializedDraft>(
        pendingEncrypted.envelope,
        unlockPassphrase
      );
      if (applyLoadedDraft(decrypted, pendingEncrypted.fileName)) {
        setPendingEncrypted(null);
        setUnlockPassphrase('');
        void logUserActivity({
          jobType: 'resume_draft_json',
          targetStyle,
          paperMode: targetStyle === 'apa7' ? paperMode : 'none',
          detail: 'Resumed encrypted .formattix.json',
        });
      } else {
        setUnlockError('Decrypted file does not contain a valid Formattix draft.');
      }
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Incorrect passphrase or corrupted file.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleConfirmClearDraft = () => {
    const freshMeta = createInitialMetadata(targetStyle, 'student');
    setPublicationType('student');
    setMetadata(freshMeta);
    setItems(buildSampleComposeItems(targetStyle));
    setCitations(buildTemplateBlocks(targetStyle, 'student', freshMeta).citations);
    setSavedAt(null);
    setStorageNotice(null);
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setClearConfirmOpen(false);
    setDraftStatus('Draft cleared and reset locally.');
  };

  useEffect(() => {
    if (!clearConfirmOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setClearConfirmOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clearConfirmOpen]);

  const handleExportDocx = () => {
    requireAuth(`export your formatted document (.docx)`, async () => {
      setDownloading(true);
      try {
        const suffix = isCustom
          ? (customStyle.name || 'Custom')
              .replace(/[^a-zA-Z0-9]+/g, '_')
              .replace(/^_|_$/g, '')
              .slice(0, 28) || 'Custom'
          : targetStyle === 'apa7'
          ? paperMode === 'professional'
            ? 'APA7_Professional'
            : 'APA7_Student'
          : 'MLA9';
        const base = (metadata.title || 'Manuscript').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 36);
        await exportDocumentToDocx({
          blocks: activeBlocks,
          citations,
          options,
          fileName: `${base}_${suffix}.docx`,
        });
        void logUserActivity({
          jobType: 'export_composed_docx',
          targetStyle,
          paperMode: targetStyle === 'apa7' ? paperMode : 'none',
          detail: isCustom
            ? `Custom Compose export (${customStyle.name} · ${pubCfg.label})`
            : `Compose export (${pubCfg.label})`,
        });
      } finally {
        setDownloading(false);
      }
    });
  };

  const handleSaveCitation = (record: CitationRecord) => {
    setCitations((prev) => {
      const exists = prev.some((c) => c.id === record.id);
      return exists ? prev.map((c) => (c.id === record.id ? record : c)) : [...prev, record];
    });
    setEditingCitation(null);
    setIsAddingCitation(false);
  };

  const handleDeleteCitation = (id: string) => {
    setCitations((prev) => prev.filter((c) => c.id !== id));
  };

  const handleImportRefFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseReferencesImport(text, file.name);
      if (imported.length === 0) {
        setRefImportStatus(
          `No valid BibTeX, RIS, or CSV references found in "${file.name}".`
        );
        return;
      }
      setCitations((prev) => [...prev, ...imported]);
      setRefImportStatus(
        `Imported ${imported.length} reference${imported.length === 1 ? '' : 's'} from "${file.name}".`
      );
      void logUserActivity({
        jobType: 'import_citations',
        targetStyle,
        paperMode: targetStyle === 'apa7' ? paperMode : 'none',
        detail: `Compose import: ${imported.length} reference(s)`,
      });
    } catch {
      setRefImportStatus(`Could not read "${file.name}". Check that it is a valid .bib, .ris, or .csv file.`);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8">
      {/* Page Heading & Local Draft Toolbar */}
      <div className="mb-7 flex flex-col gap-5 border-b border-[var(--color-line)] pb-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0 max-w-lg">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--color-brand-navy)] text-balance">
            Compose Manuscript
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            Enter your publication details, add multiple authors, build structured headings, paragraphs, tables, and figures, and export a formatted Word document directly in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap shrink-0">
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            aria-pressed={showPreview}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4CF] ${
              showPreview
                ? 'bg-[#061E45] text-white ring-2 ring-[#00A6A6]/60 hover:bg-[#0B2D63]'
                : 'bg-[#007A82] text-white hover:bg-[#006168]'
            }`}
          >
            {showPreview ? (
              <EyeOff className="h-3.5 w-3.5 text-[#2DD4CF]" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            )}
            <span>{showPreview ? 'Hide Preview' : 'Show Preview'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveDraftFile}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:border-[var(--color-brand-blue)] hover:text-[var(--color-brand-blue)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save Draft (.json)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              requireAuth('upload and resume a draft file (.formattix.json)', () =>
                resumeFileInputRef.current?.click()
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:border-[var(--color-brand-blue)] hover:text-[var(--color-brand-blue)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Resume Draft</span>
          </button>
          <input
            ref={resumeFileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              void handleResumeDraftFile(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => setClearConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line)] bg-white px-2.5 py-2 text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:border-[var(--color-err)] hover:text-[var(--color-err)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={handleExportDocx}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-navy)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-brand-blue)] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#2DD4CF]" aria-hidden="true" />
            <span>{downloading ? 'Exporting…' : 'Export .docx'}</span>
          </button>
        </div>
      </div>

      {(savedAt || storageNotice || draftStatus) && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-line)] bg-white px-4 py-2.5 text-xs">
          <div className="text-[var(--color-ink-muted)]">
            {storageNotice ? (
              <span className="font-medium text-amber-800">{storageNotice}</span>
            ) : draftStatus ? (
              <span className="font-medium text-[var(--color-brand-teal-dark)]">{draftStatus}</span>
            ) : (
              <span>Your draft stays strictly on this device (zero server storage).</span>
            )}
          </div>
          {savedAt && (
            <span className="tabular-nums text-[var(--color-ink-faint)]">
              Auto-saved locally · {formatSavedTime(savedAt)}
            </span>
          )}
        </div>
      )}

      <div
        className={
          showPreview
            ? 'grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start'
            : 'mx-auto max-w-4xl'
        }
      >
        {/* Left Pane: Structured Composer */}
        <section className={showPreview ? 'lg:col-span-6 space-y-6' : 'space-y-6'}>
          {/* 01. Publication Details */}
          <div className="rounded-xl border border-[var(--color-line)] bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--color-brand-navy)]">
              01. Publication Details
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                Style Guideline
                <select
                  value={styleMode}
                  onChange={(e) => handleStyleModeChange(e.target.value as StyleMode)}
                  className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                >
                  <option value="apa7">APA 7th Edition</option>
                  <option value="mla9">MLA 9th Edition</option>
                  <option value="custom">Custom Format (Journal / Conference)</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                Publication Type
                <select
                  value={publicationType}
                  onChange={(e) => handlePublicationTypeChange(e.target.value as PublicationType)}
                  className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                >
                  {PUBLICATION_TYPES.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {isCustom && (
              <div className="rounded-lg border border-[var(--color-brand-teal-dark)]/40 bg-[var(--color-brand-teal-soft)]/45 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--color-brand-navy)]">
                      {customStyle.name || 'Custom Journal Format'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--color-ink-muted)]">
                      {customStyle.pageSize.toUpperCase()} · {customStyle.fontSizePt} pt · {customStyle.lineSpacing}× · {customStyle.columns}-col ·{' '}
                      {customStyle.alignment === 'justify' ? 'Justified' : 'Left'}
                      {customStyle.blindReview ? ' · Double-blind' : ''}
                      {customStyle.lineNumbers ? ' · Line #' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCustomModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-navy)] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--color-brand-blue)] cursor-pointer shrink-0"
                  >
                    <SlidersHorizontal className="h-3 w-3 text-[#2DD4CF]" aria-hidden="true" />
                    <span>Customize Rules</span>
                  </button>
                </div>

                {/* Live Compliance Strip */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--color-brand-teal-dark)]/20 pt-2.5 text-[11px] tabular-nums">
                  <span
                    className={
                      customStyle.maxBodyWords && complianceMetrics.bodyWords > customStyle.maxBodyWords
                        ? 'font-semibold text-[var(--color-err)]'
                        : 'text-[var(--color-ink-muted)]'
                    }
                  >
                    Body: <strong>{complianceMetrics.bodyWords.toLocaleString()}</strong>
                    {customStyle.maxBodyWords ? ` / ${customStyle.maxBodyWords.toLocaleString()} words` : ' words'}
                  </span>
                  {customStyle.includeAbstract && (
                    <span
                      className={
                        customStyle.maxAbstractWords && complianceMetrics.abstractWords > customStyle.maxAbstractWords
                          ? 'font-semibold text-[var(--color-err)]'
                          : 'text-[var(--color-ink-muted)]'
                      }
                    >
                      Abstract: <strong>{complianceMetrics.abstractWords}</strong>
                      {customStyle.maxAbstractWords ? ` / ${customStyle.maxAbstractWords} words` : ' words'}
                    </span>
                  )}
                  {customStyle.includeKeywords && (
                    <span
                      className={
                        customStyle.maxKeywords && complianceMetrics.keywordCount > customStyle.maxKeywords
                          ? 'font-semibold text-[var(--color-err)]'
                          : 'text-[var(--color-ink-muted)]'
                      }
                    >
                      Keywords: <strong>{complianceMetrics.keywordCount}</strong>
                      {customStyle.maxKeywords ? ` / ${customStyle.maxKeywords}` : ''}
                    </span>
                  )}
                </div>

                {complianceMetrics.missingSections.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                    <span>
                      Missing {complianceMetrics.missingSections.length} required declaration
                      {complianceMetrics.missingSections.length === 1 ? '' : 's'}:{' '}
                      <strong>
                        {complianceMetrics.missingSections
                          .map((id) => REQUIRED_SECTION_OPTIONS.find((o) => o.id === id)?.label ?? id)
                          .join(', ')}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleInsertMissingSections}
                      className="rounded bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800 cursor-pointer shrink-0"
                    >
                      Insert Missing Sections
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                Font Family
                <select
                  value={isCustom ? customStyle.fontId : fontId}
                  onChange={(e) => setFontId(e.target.value as FontId)}
                  disabled={isCustom}
                  className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] disabled:bg-[var(--color-surface-subtle)] disabled:opacity-70 focus:border-[var(--color-accent)] focus:outline-none"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                Page Size
                <select
                  value={isCustom ? customStyle.pageSize : pageSize}
                  onChange={(e) => setPageSize(e.target.value as PageSizeId)}
                  disabled={isCustom}
                  className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] disabled:bg-[var(--color-surface-subtle)] disabled:opacity-70 focus:border-[var(--color-accent)] focus:outline-none"
                >
                  {Object.entries(PAGE_SIZES).map(([key, val]) => (
                    <option key={key} value={key}>
                      {val.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
              Title
              <input
                type="text"
                value={metadata.title}
                onChange={(e) => updateMeta('title', e.target.value)}
                placeholder="Enter the full manuscript title"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>

            {targetStyle === 'apa7' && paperMode === 'professional' && (
              <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                Running Head (max 50 chars, auto-capitalized)
                <input
                  type="text"
                  value={metadata.runningHead}
                  onChange={(e) => updateMeta('runningHead', formatShortTitle(e.target.value, 50))}
                  placeholder="SHORTENED TITLE"
                  className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 font-mono text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />
              </label>
            )}

            {/* Repeatable Authors & Affiliations */}
            <div className="space-y-3 border-t border-[var(--color-line)] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-brand-navy)]">
                  Authors &amp; Affiliations ({authors.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddAuthor}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--color-brand-navy)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Author</span>
                </button>
              </div>

              <div className="space-y-3">
                {authors.map((auth, idx) => (
                  <div
                    key={auth.id}
                    className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-subtle)]/60 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[var(--color-ink-muted)]">
                        Author {idx + 1}
                      </span>
                      {authors.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAuthor(auth.id)}
                          aria-label={`Remove Author ${idx + 1}`}
                          className="rounded p-1 text-[var(--color-ink-faint)] hover:bg-[var(--color-err-soft)] hover:text-[var(--color-err)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={auth.name}
                        onChange={(e) => handleAuthorChange(auth.id, 'name', e.target.value)}
                        placeholder={
                          targetStyle === 'apa7'
                            ? 'Full Name (e.g., Elena M. Vance — omit Dr./PhD)'
                            : 'Full Name (e.g., Elena M. Vance)'
                        }
                        className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={auth.affiliation}
                        onChange={(e) => handleAuthorChange(auth.id, 'affiliation', e.target.value)}
                        placeholder="Department & Institution"
                        className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      value={auth.orcid ?? ''}
                      onChange={(e) => handleAuthorChange(auth.id, 'orcid', e.target.value)}
                      placeholder="ORCID (optional, e.g., https://orcid.org/0000-0000-0000-0000)"
                      className="w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Contextual Academic / Publication Metadata */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-[var(--color-line)] pt-4">
              {pubCfg.role === 'thesis_dissertation' && (
                <>
                  <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                    Degree / Program
                    <input
                      type="text"
                      value={metadata.degreeProgram ?? ''}
                      onChange={(e) => updateMeta('degreeProgram', e.target.value)}
                      placeholder={publicationType === 'dissertation' ? 'Doctor of Philosophy' : 'Master of Science'}
                      className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                    Supervisor / Advisor
                    <input
                      type="text"
                      value={metadata.instructor}
                      onChange={(e) => updateMeta('instructor', e.target.value)}
                      placeholder="Dr. Robert A. King"
                      className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </label>
                </>
              )}

              {pubCfg.role === 'academic_course' && (
                <>
                  <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                    Course / Project Code
                    <input
                      type="text"
                      value={metadata.course}
                      onChange={(e) => updateMeta('course', e.target.value)}
                      placeholder="PSYC 304 / Project ID"
                      className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                    Instructor / Evaluator
                    <input
                      type="text"
                      value={metadata.instructor}
                      onChange={(e) => updateMeta('instructor', e.target.value)}
                      placeholder="Prof. Hannah Brooks"
                      className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </label>
                </>
              )}

              <label className="block text-xs font-medium text-[var(--color-ink-muted)] sm:col-span-2">
                Submission / Publication Date
                <input
                  type="text"
                  value={metadata.date}
                  onChange={(e) => updateMeta('date', e.target.value)}
                  placeholder={targetStyle === 'mla9' ? '21 December 2026' : 'December 21, 2026'}
                  className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />
              </label>
            </div>

            {targetStyle === 'apa7' && paperMode === 'professional' && (
              <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                Author Note (separate paragraphs with Enter: ORCID, affiliation changes, disclosures, correspondence)
                <textarea
                  rows={3}
                  value={metadata.authorNote}
                  onChange={(e) => updateMeta('authorNote', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />
              </label>
            )}

            {targetStyle === 'apa7' ? (
              <div className="space-y-3 border-t border-[var(--color-line)] pt-3">
                <label className="flex items-center gap-2.5 text-sm text-[var(--color-ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={metadata.includeAbstract}
                    onChange={(e) => updateMeta('includeAbstract', e.target.checked)}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  <span>Include Abstract page</span>
                </label>
                {metadata.includeAbstract && (
                  <>
                    <textarea
                      rows={3}
                      value={metadata.abstract}
                      onChange={(e) => updateMeta('abstract', e.target.value)}
                      placeholder="Write or paste your abstract (single unindented paragraph, 150–250 words)..."
                      className="w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={metadata.keywords}
                      onChange={(e) => updateMeta('keywords', e.target.value)}
                      placeholder="Keywords (lowercase, comma-separated, no trailing period)"
                      className="w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
                    />
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-2 border-t border-[var(--color-line)] pt-3">
                <label className="flex items-center gap-2.5 text-sm text-[var(--color-ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={metadata.includeMlaCoverPage}
                    onChange={(e) => updateMeta('includeMlaCoverPage', e.target.checked)}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  <span>Add optional separate cover page</span>
                </label>
                <label className="flex items-center gap-2.5 text-sm text-[var(--color-ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={metadata.mlaRepeatedAuthorDash}
                    onChange={(e) => updateMeta('mlaRepeatedAuthorDash', e.target.checked)}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  <span>Use three hyphens (---.) for repeated author entries</span>
                </label>
              </div>
            )}
          </div>

          {/* 02. Structured Manuscript Body & Media */}
          <div className="rounded-xl border border-[var(--color-line)] bg-white">
            {/* Sticky heading + add-block toolbar locked beneath the site header while scrolling this section */}
            <div className="sticky top-[71px] sm:top-[87px] lg:top-[91px] z-20 rounded-t-xl border-b border-[var(--color-line)] bg-white p-4 sm:px-5 shadow-[0_6px_14px_rgba(6,30,69,0.08)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--color-brand-navy)]">
                  02. Manuscript Body &amp; Media ({items.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setQuickPasteOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-brand-blue)] hover:underline cursor-pointer"
                >
                  {quickPasteOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Quick Paste Plain Text</span>
                </button>
              </div>

              {/* Add block toolbar */}
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {(
                  [
                    'heading1',
                    'heading2',
                    'heading3',
                    'heading4',
                    'heading5',
                    'paragraph',
                    'blockquote',
                  ] as ComposeItemKind[]
                ).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => addItem(kind)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-line-strong)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink)] transition-colors hover:border-[var(--color-brand-blue)] hover:text-[var(--color-brand-blue)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {targetStyle === 'mla9' && kind === 'heading4'
                        ? 'Heading L4 (Italic)'
                        : targetStyle === 'mla9' && kind === 'heading5'
                        ? 'Heading L5 (Underline)'
                        : KIND_LABELS[kind]}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => addItem('table')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-brand-teal-dark)]/40 bg-[var(--color-brand-teal-soft)]/70 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-brand-teal-dark)] transition-colors hover:border-[var(--color-brand-teal-dark)] cursor-pointer"
                >
                  <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => addItem('image')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-brand-teal-dark)]/40 bg-[var(--color-brand-teal-soft)]/70 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-brand-teal-dark)] transition-colors hover:border-[var(--color-brand-teal-dark)] cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Image / Figure</span>
                </button>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {quickPasteOpen && (
                <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-subtle)] p-3.5 space-y-2.5">
                  <p className="text-xs text-[var(--color-ink-muted)]">
                    Separate paragraphs with a blank line. Prefix headings with <span className="font-mono">#</span>–<span className="font-mono">#####</span> (Levels 1–5) and block quotes with <span className="font-mono">&gt;</span>.
                  </p>
                  <textarea
                    rows={4}
                    value={quickPasteText}
                    onChange={(e) => setQuickPasteText(e.target.value)}
                    placeholder={'# Literature Review\n\nPaste a paragraph here.\n\n## Key Themes\n\n> A block quote...'}
                    className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplyQuickPaste('append')}
                      className="rounded-lg bg-[var(--color-brand-navy)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] cursor-pointer"
                    >
                      Append Sections
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyQuickPaste('replace')}
                      className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-blue)] cursor-pointer"
                    >
                      Replace Body
                    </button>
                  </div>
                </div>
              )}

              {/* Structured Blocks List */}
              {items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--color-line-strong)] py-8 text-center text-xs text-[var(--color-ink-muted)]">
                  Add headings, paragraphs, tables, or images using the buttons above.
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      id={`compose-block-${item.id}`}
                      className="scroll-mt-[260px] rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-subtle)]/40 p-3.5 space-y-2.5"
                    >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-brand-navy)]">
                        {KIND_LABELS[item.kind]}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move section up"
                          className="rounded p-1 text-[var(--color-ink-faint)] hover:bg-white hover:text-[var(--color-ink)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === items.length - 1}
                          aria-label="Move section down"
                          className="rounded p-1 text-[var(--color-ink-faint)] hover:bg-white hover:text-[var(--color-ink)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label="Delete section"
                          className="rounded p-1 text-[var(--color-ink-faint)] hover:bg-[var(--color-err-soft)] hover:text-[var(--color-err)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {(item.kind === 'heading1' ||
                      item.kind === 'heading2' ||
                      item.kind === 'heading3' ||
                      item.kind === 'heading4' ||
                      item.kind === 'heading5') && (
                      <div className="space-y-1">
                        <input
                          type="text"
                          value={item.text}
                          onChange={(e) => updateItem(item.id, { text: e.target.value })}
                          placeholder={
                            targetStyle === 'apa7' &&
                            (item.kind === 'heading4' || item.kind === 'heading5')
                              ? 'Run-in heading (period added automatically; follows into next paragraph)'
                              : targetStyle === 'mla9' && item.kind === 'heading4'
                              ? 'Level 4 heading (centered, italic, Title Case)'
                              : targetStyle === 'mla9' && item.kind === 'heading5'
                              ? 'Level 5 heading (flush left, underlined, Title Case)'
                              : `Enter ${KIND_LABELS[item.kind].toLowerCase()} text`
                          }
                          className={`w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none ${
                            item.kind === 'heading1'
                              ? 'font-semibold'
                              : item.kind === 'heading4'
                              ? targetStyle === 'apa7'
                                ? 'font-semibold'
                                : 'italic'
                              : item.kind === 'heading5'
                              ? targetStyle === 'apa7'
                                ? 'font-semibold italic'
                                : 'underline'
                              : item.kind === 'heading3'
                              ? targetStyle === 'apa7'
                                ? 'font-semibold italic'
                                : 'font-semibold'
                              : ''
                          }`}
                        />
                        {targetStyle === 'apa7' &&
                          item.kind === 'heading1' &&
                          item.text.trim().toLowerCase() === 'introduction' && (
                            <p className="text-[11px] text-amber-800">
                              APA 7 (Section 2.27): Omit an “Introduction” heading—begin directly beneath the repeated bold paper title.
                            </p>
                          )}
                      </div>
                    )}

                    {(item.kind === 'paragraph' || item.kind === 'blockquote') && (
                      <textarea
                        rows={item.kind === 'blockquote' ? 3 : 4}
                        value={item.text}
                        onChange={(e) => updateItem(item.id, { text: e.target.value })}
                        placeholder={
                          item.kind === 'blockquote'
                            ? 'Enter block quote text (no quotation marks needed)...'
                            : 'Write or paste paragraph text...'
                        }
                        className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                      />
                    )}

                    {item.kind === 'table' && item.table && (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={item.caption ?? ''}
                          onChange={(e) => updateItem(item.id, { caption: e.target.value })}
                          placeholder="Table title (number is added automatically)"
                          className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                        <div className="overflow-x-auto rounded-lg border border-[var(--color-line)] bg-white">
                          <table className="w-full border-collapse text-xs">
                            <tbody>
                              {item.table.map((row, rIdx) => (
                                <tr key={rIdx} className={rIdx === 0 ? 'bg-[var(--color-surface-subtle)]' : ''}>
                                  {row.map((cell, cIdx) => (
                                    <td key={cIdx} className="border border-[var(--color-line)] p-0">
                                      <input
                                        type="text"
                                        value={cell}
                                        onChange={(e) => updateTableCell(item.id, rIdx, cIdx, e.target.value)}
                                        placeholder={rIdx === 0 ? `Header ${cIdx + 1}` : ''}
                                        className={`w-full min-w-[90px] bg-transparent px-2 py-1.5 text-xs focus:bg-[var(--color-accent-soft)]/30 focus:outline-none ${
                                          rIdx === 0 ? 'font-semibold' : ''
                                        }`}
                                      />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="flex flex-wrap gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => addTableRow(item.id)}
                            className="rounded border border-[var(--color-line-strong)] bg-white px-2 py-1 font-medium text-[var(--color-ink)] hover:border-[var(--color-accent)] cursor-pointer"
                          >
                            + Row
                          </button>
                          <button
                            type="button"
                            onClick={() => removeTableRow(item.id)}
                            disabled={item.table.length <= 2}
                            className="rounded border border-[var(--color-line)] bg-white px-2 py-1 font-medium text-[var(--color-ink-muted)] hover:border-[var(--color-err)] disabled:opacity-40 cursor-pointer"
                          >
                            − Row
                          </button>
                          <button
                            type="button"
                            onClick={() => addTableCol(item.id)}
                            className="rounded border border-[var(--color-line-strong)] bg-white px-2 py-1 font-medium text-[var(--color-ink)] hover:border-[var(--color-accent)] cursor-pointer"
                          >
                            + Column
                          </button>
                          <button
                            type="button"
                            onClick={() => removeTableCol(item.id)}
                            disabled={(item.table[0]?.length ?? 0) <= 2}
                            className="rounded border border-[var(--color-line)] bg-white px-2 py-1 font-medium text-[var(--color-ink-muted)] hover:border-[var(--color-err)] disabled:opacity-40 cursor-pointer"
                          >
                            − Column
                          </button>
                        </div>
                        <input
                          type="text"
                          value={item.note ?? ''}
                          onChange={(e) => updateItem(item.id, { note: e.target.value })}
                          placeholder={
                            targetStyle === 'apa7'
                              ? 'Optional Note. (abbreviations, probability notes, or copyright attribution)'
                              : 'Optional Source: (citation or “Author’s compilation.”)'
                          }
                          className="w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                      </div>
                    )}

                    {item.kind === 'image' && (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={item.caption ?? ''}
                          onChange={(e) => updateItem(item.id, { caption: e.target.value })}
                          placeholder="Figure title / caption (number is added automatically)"
                          className="w-full rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                        {targetStyle === 'apa7' && (
                          <input
                            type="text"
                            value={item.note ?? ''}
                            onChange={(e) => updateItem(item.id, { note: e.target.value })}
                            placeholder="Optional Note. (explain symbols, scale bars, or source credit)"
                            className="w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                          />
                        )}
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              requireAuth('upload an image / figure', () => {
                                document.getElementById(`compose-img-${item.id}`)?.click();
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-brand-navy)] hover:border-[var(--color-brand-blue)] cursor-pointer"
                          >
                            <ImagePlus className="h-3.5 w-3.5 text-[var(--color-brand-teal-dark)]" aria-hidden="true" />
                            <span>{item.image ? 'Replace Image' : 'Choose Image (PNG/JPG)'}</span>
                          </button>
                          <input
                            id={`compose-img-${item.id}`}
                            type="file"
                            accept="image/png,image/jpeg,image/gif,image/bmp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0] ?? null;
                              void handleImagePick(item.id, file);
                              e.target.value = '';
                            }}
                          />
                          <span className="text-[11px] text-[var(--color-ink-faint)]">
                            Kept strictly in browser memory (never uploaded).
                          </span>
                        </div>
                        {item.image && (
                          <div className="overflow-hidden rounded-lg border border-[var(--color-line)] bg-white p-2">
                            <img
                              src={item.image.dataUrl}
                              alt={item.caption || 'Selected figure'}
                              className="mx-auto max-h-40 object-contain"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>

          {/* 03. Structured References */}
          <div className="rounded-xl border border-[var(--color-line)] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--color-brand-navy)]">
                03. {STYLE_PROFILES[targetStyle].referenceTitlePlural} ({citations.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    requireAuth('upload and import BibTeX, RIS, or CSV references', () =>
                      refImportInputRef.current?.click()
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-brand-teal-dark)]/40 bg-[var(--color-brand-teal-soft)]/70 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-brand-teal-dark)] hover:border-[var(--color-brand-teal-dark)] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import .bib / .csv</span>
                </button>
                <input
                  ref={refImportInputRef}
                  type="file"
                  accept=".bib,.bibtex,.ris,.csv,text/csv,application/x-bibtex"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    void handleImportRefFile(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => setIsAddingCitation(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-line-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Source</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-ink-faint)]">
              <span>Supports BibTeX (.bib), RIS (.ris), and CSV (.csv) — processed locally in your browser.</span>
              <button
                type="button"
                onClick={() =>
                  requireAuth('download the CSV references template', () => {
                    downloadReferenceCsvTemplate();
                    void logUserActivity({
                      jobType: 'download_csv_template',
                      targetStyle,
                      paperMode: 'none',
                      detail: 'Downloaded CSV template (Compose)',
                    });
                  })
                }
                className="font-medium text-[var(--color-brand-blue)] hover:underline cursor-pointer"
              >
                Download CSV Template
              </button>
            </div>

            {refImportStatus && (
              <p className="rounded-lg bg-[var(--color-surface-subtle)] px-3 py-2 text-xs text-[var(--color-brand-navy)]">
                {refImportStatus}
              </p>
            )}

            {citations.length === 0 ? (
              <p className="py-3 text-xs text-[var(--color-ink-muted)]">
                No references added yet. Click &ldquo;Add Source&rdquo; or import a .bib / .csv file to build an alphabetized bibliography.
              </p>
            ) : (
              <div className="divide-y divide-[var(--color-line)]">
                {citations.map((cite) => {
                  const { runs } = formatCitationToRuns(cite, targetStyle);
                  return (
                    <div key={cite.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                      <p className="leading-relaxed text-[var(--color-ink-muted)]">
                        {runs.map((r, i) => (
                          <span key={i} className={r.italic ? 'italic' : ''}>
                            {r.text}
                          </span>
                        ))}
                      </p>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingCitation(cite)}
                          aria-label="Edit source"
                          className="rounded p-1 text-[var(--color-ink-faint)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCitation(cite.id)}
                          aria-label="Delete source"
                          className="rounded p-1 text-[var(--color-ink-faint)] hover:bg-[var(--color-err-soft)] hover:text-[var(--color-err)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right Pane: Optional Live Paged Preview (sticky so it stays visible while editing long drafts) */}
        {showPreview && (
          <section className="lg:col-span-6 lg:sticky lg:top-[104px] lg:self-start">
            <div className="mb-3 flex items-center justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
              <span>
                Live Preview · {isCustom ? `${customStyle.name || 'Custom'} (Custom)` : STYLE_PROFILES[targetStyle].name} · {pubCfg.label}
              </span>
              <div className="flex items-center gap-3">
                <span className="tabular-nums">
                  {citations.length} source{citations.length === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="inline-flex items-center gap-1 font-medium text-[var(--color-brand-blue)] hover:underline cursor-pointer"
                >
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hide</span>
                </button>
              </div>
            </div>
            <div className="max-h-[calc(100vh-140px)] overflow-y-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-desk)] p-5 sm:p-7 subtle-scroll">
              <PaperPreview
                blocks={activeBlocks}
                citations={citations}
                options={options}
              />
            </div>
          </section>
        )}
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

      {saveModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-draft-title"
        >
          <form
            onSubmit={(e) => void handleConfirmSaveDraft(e)}
            className="w-full max-w-md rounded-xl border border-[var(--color-line)] bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-teal-soft)] text-[var(--color-brand-teal-dark)]">
                <Lock className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div>
                <h2 id="save-draft-title" className="text-base font-semibold text-[var(--color-brand-navy)]">
                  Save Portable Draft (.formattix.json)
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  Saved strictly on your device—including metadata, text, tables, embedded images, and references.
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm font-medium text-[var(--color-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={encryptOnSave}
                onChange={(e) => {
                  setEncryptOnSave(e.target.checked);
                  setSaveModalError(null);
                }}
                className="h-4 w-4 accent-[var(--color-brand-teal-dark)]"
              />
              <span>Encrypt with passphrase (AES-256-GCM, recommended)</span>
            </label>

            {encryptOnSave ? (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                  Passphrase (min 6 characters)
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={savePassphrase}
                    onChange={(e) => setSavePassphrase(e.target.value)}
                    placeholder="Enter a strong passphrase"
                    className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
                  Confirm Passphrase
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={savePassphraseConfirm}
                    onChange={(e) => setSavePassphraseConfirm(e.target.value)}
                    placeholder="Re-enter passphrase"
                    className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                </label>
                <p className="rounded-lg bg-[var(--color-surface-subtle)] p-2.5 text-[11px] leading-relaxed text-[var(--color-ink-muted)]">
                  Encrypted locally via Web Crypto API (<span className="font-mono">PBKDF2-SHA256</span> + <span className="font-mono">AES-256-GCM</span>). Formattix never sees or stores your passphrase, so forgotten passphrases cannot be recovered.
                </p>
              </div>
            ) : (
              <p className="rounded-lg bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-900">
                Without encryption, this <span className="font-mono">.formattix.json</span> file is saved as readable plain JSON on your device.
              </p>
            )}

            {saveModalError && (
              <p className="text-xs font-medium text-[var(--color-err)]">{saveModalError}</p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingDraftFile}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5 text-[#2DD4CF]" aria-hidden="true" />
                <span>
                  {savingDraftFile
                    ? 'Encrypting…'
                    : encryptOnSave
                    ? 'Download Encrypted Draft'
                    : 'Download Plain Draft'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {pendingEncrypted && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unlock-draft-title"
        >
          <form
            onSubmit={(e) => void handleConfirmUnlock(e)}
            className="w-full max-w-md rounded-xl border border-[var(--color-line)] bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-teal-soft)] text-[var(--color-brand-teal-dark)]">
                <Lock className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div>
                <h2 id="unlock-draft-title" className="text-base font-semibold text-[var(--color-brand-navy)]">
                  Unlock Encrypted Draft
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)] break-all">
                  Enter the passphrase for <span className="font-mono font-medium">{pendingEncrypted.fileName}</span>. Decryption runs locally in your browser.
                </p>
              </div>
            </div>

            <label className="block text-xs font-medium text-[var(--color-ink-muted)]">
              Passphrase
              <input
                type="password"
                autoFocus
                autoComplete="current-password"
                value={unlockPassphrase}
                onChange={(e) => setUnlockPassphrase(e.target.value)}
                placeholder="Enter draft passphrase"
                className="mt-1 w-full rounded-lg border border-[var(--color-line-strong)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>

            {unlockError && (
              <p className="text-xs font-medium text-[var(--color-err)]">{unlockError}</p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPendingEncrypted(null);
                  setUnlockPassphrase('');
                  setUnlockError(null);
                }}
                className="rounded-lg border border-[var(--color-line-strong)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={unlocking}
                className="rounded-lg bg-[var(--color-brand-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] disabled:opacity-60 cursor-pointer"
              >
                {unlocking ? 'Decrypting…' : 'Decrypt & Resume'}
              </button>
            </div>
          </form>
        </div>
      )}

      {clearConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#041633]/50 px-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-draft-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setClearConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--color-line)] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-err-soft)] text-[var(--color-err)]">
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 id="clear-draft-title" className="text-base font-semibold text-[var(--color-brand-navy)]">
                  Clear current draft?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  This will erase your current manuscript text, tables, embedded images, citations, and local browser auto-save copy. Consider saving a portable <span className="font-mono">.formattix.json</span> backup first.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                autoFocus
                onClick={() => setClearConfirmOpen(false)}
                className="rounded-lg border border-[var(--color-line-strong)] bg-white px-4 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClearDraft}
                className="rounded-lg bg-[var(--color-err)] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
              >
                Yes, Clear Draft
              </button>
            </div>
          </div>
        </div>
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

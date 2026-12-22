export type StyleId = 'apa7' | 'mla9';
export type PaperMode = 'student' | 'professional';
export type PageSizeId = 'letter' | 'a4';
export type FontId = 'times' | 'arial' | 'calibri' | 'georgia' | 'lucida';

export interface FontOption {
  id: FontId;
  label: string;
  cssFamily: string;
  docxName: string;
  defaultSizePt: number;
  apaApproved: boolean;
  mlaRecommended: boolean;
}

export interface TextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  superscript?: boolean;
  subscript?: boolean;
  href?: string;
}

export type BlockType =
  | 'title'
  | 'abstractHeading'
  | 'abstractBody'
  | 'keywords'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'heading4'
  | 'heading5'
  | 'paragraph'
  | 'blockquote'
  | 'listItem'
  | 'figureCaption'
  | 'tableCaption'
  | 'table'
  | 'image'
  | 'referenceHeading'
  | 'referenceEntry';

export interface TableCellData {
  runs: TextRun[];
  colSpan?: number;
  rowSpan?: number;
  align?: 'left' | 'center' | 'right';
}

export interface TableData {
  rows: TableCellData[][];
}

export interface ImageData {
  data: Uint8Array;
  dataUrl: string;
  mimeType: string;
  extension: 'png' | 'jpg' | 'gif' | 'bmp';
  widthPx: number;
  heightPx: number;
  altText?: string;
}

export interface DocumentBlock {
  id: string;
  type: BlockType;
  originalType?: BlockType;
  runs: TextRun[];
  table?: TableData;
  image?: ImageData;
  listLevel?: number;
  originalStyleName?: string;
  autoDetected?: boolean;
  flaggedNote?: string;
}

export type CitationType = 'journal' | 'book' | 'chapter' | 'website' | 'report';
export type CitationConfidence = 'high' | 'review' | 'manual';

export interface ParsedAuthor {
  lastName: string;
  firstName: string;
  middleInitial?: string;
  raw: string;
  isInitialOnly: boolean;
}

export interface CitationRecord {
  id: string;
  sourceBlockId?: string;
  type: CitationType;
  sourceStyle: StyleId | 'unknown';
  rawText: string;
  authors: ParsedAuthor[];
  year: string;
  monthDay?: string;
  title: string;
  containerTitle: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  edition?: string;
  editors?: string;
  doi?: string;
  url?: string;
  accessDate?: string;
  confidence: CitationConfidence;
  notes: string[];
  /** Optional manual override text if user edits raw output directly */
  manuallyEdited?: boolean;
}

export interface InTextMatch {
  id: string;
  blockId: string;
  original: string;
  converted: string;
  sourceStyle: StyleId;
  matchedRefId?: string;
  status: 'converted' | 'ambiguous' | 'unmatched' | 'unchanged';
  note?: string;
  candidateRefIds?: string[];
}

export interface MediaAuditItem {
  id: string;
  blockId: string;
  kind: 'figure' | 'table';
  detectedNumber?: number;
  originalLabel: string;
  suggestedLabel: string;
  status: 'compliant' | 'issue';
  note: string;
  applyFix: boolean;
}

export type ChangeCategory =
  | 'layout'
  | 'typography'
  | 'header'
  | 'heading'
  | 'citation'
  | 'intext'
  | 'media'
  | 'warning'
  | 'cleanup';

export interface ChangeItem {
  id: string;
  category: ChangeCategory;
  severity: 'applied' | 'review' | 'info';
  title: string;
  before?: string;
  after?: string;
  detail: string;
}

export type PublicationType =
  | 'student'
  | 'research_article'
  | 'thesis'
  | 'dissertation'
  | 'project_report'
  | 'book_chapter'
  | 'conference_paper';

export interface AuthorEntry {
  id: string;
  name: string;
  affiliation: string;
  orcid?: string;
}

export interface TemplateMetadata {
  publicationType?: PublicationType;
  title: string;
  runningHead: string;
  author: string;
  coAuthors: string;
  authorsList?: AuthorEntry[];
  affiliation: string;
  department: string;
  degreeProgram?: string;
  course: string;
  instructor: string;
  date: string;
  authorNote: string;
  abstract: string;
  keywords: string;
  includeAbstract: boolean;
  includeMlaCoverPage: boolean;
  mlaRepeatedAuthorDash: boolean;
  includeSampleContent: boolean;
}

export type CustomCitationSystem = 'apa7' | 'mla9' | 'numbered';
export type CustomHeaderStyle =
  | 'none'
  | 'page_only'
  | 'short_title_and_page'
  | 'author_and_page'
  | 'custom_text';
export type RequiredSectionId =
  | 'funding'
  | 'conflict_of_interest'
  | 'ethics'
  | 'data_availability'
  | 'acknowledgments';

export interface CustomStyleProfile {
  name: string;
  pageSize: PageSizeId;
  marginTopIn: number;
  marginBottomIn: number;
  marginLeftIn: number;
  marginRightIn: number;
  fontId: FontId;
  fontSizePt: number;
  lineSpacing: 1 | 1.15 | 1.5 | 2;
  columns: 1 | 2;
  alignment: 'left' | 'justify';
  firstLineIndentIn: number;
  separateTitlePage: boolean;
  blindReview: boolean;
  headerStyle: CustomHeaderStyle;
  customHeaderText: string;
  lineNumbers: boolean;
  numberedHeadings: boolean;
  citationSystem: CustomCitationSystem;
  referenceHeading: string;
  referenceHeadingBold: boolean;
  includeAbstract: boolean;
  includeKeywords: boolean;
  maxBodyWords?: number;
  maxAbstractWords?: number;
  maxKeywords?: number;
  requiredSections: RequiredSectionId[];
  sourceNotes?: string;
}

export interface FormattingOptions {
  targetStyle: StyleId;
  paperMode: PaperMode;
  fontId: FontId;
  pageSize: PageSizeId;
  mlaRepeatedAuthorDash: boolean;
  includeMlaCoverPage: boolean;
  includeAbstractPage: boolean;
  applySmartQuotes: boolean;
  applyInTextConversion: boolean;
  applyCaptionFixes: boolean;
  highlightChangesInPreview: boolean;
  metadata: TemplateMetadata;
  /** Optional custom journal/conference override profile (zero-API) */
  customStyle?: CustomStyleProfile;
}

export interface ParsedDocxResult {
  fileName: string;
  fileSizeBytes: number;
  wordCount: number;
  footnotesCount: number;
  imagesCount: number;
  tablesCount: number;
  detectedStyle: StyleId | 'mixed' | 'unknown';
  blocks: DocumentBlock[];
  citations: CitationRecord[];
  inTextMatches: InTextMatch[];
  mediaAudit: MediaAuditItem[];
  changes: ChangeItem[];
  warnings: string[];
}

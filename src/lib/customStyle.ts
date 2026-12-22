import type {
  CustomStyleProfile,
  DocumentBlock,
  FontId,
  RequiredSectionId,
} from '../types/document';
import { createId } from './caseUtils';

export const CUSTOM_STYLE_STORAGE_KEY = 'formattix_custom_style_v1';

export interface RequiredSectionMeta {
  id: RequiredSectionId;
  label: string;
  heading: string;
  placeholder: string;
}

export const REQUIRED_SECTION_OPTIONS: RequiredSectionMeta[] = [
  {
    id: 'acknowledgments',
    label: 'Acknowledgments',
    heading: 'Acknowledgments',
    placeholder: '[Acknowledge colleagues, technical staff, or institutions that supported this work without meeting authorship criteria.]',
  },
  {
    id: 'funding',
    label: 'Funding Statement',
    heading: 'Funding',
    placeholder: '[State all funding agencies and grant numbers, or write: "This research received no external funding."]',
  },
  {
    id: 'conflict_of_interest',
    label: 'Conflict of Interest',
    heading: 'Conflict of Interest Statement',
    placeholder: '[Declare any financial or personal conflicts of interest, or write: "The authors declare no competing interests."]',
  },
  {
    id: 'ethics',
    label: 'Ethics Statement',
    heading: 'Ethics Statement',
    placeholder: '[Include institutional review board (IRB) / ethics committee approval number and informed consent statement, if applicable.]',
  },
  {
    id: 'data_availability',
    label: 'Data Availability',
    heading: 'Data Availability Statement',
    placeholder: '[Provide repository link/DOI or explain how readers can access supporting data and code.]',
  },
];

export const DEFAULT_CUSTOM_STYLE: CustomStyleProfile = {
  name: 'Custom Journal Format',
  pageSize: 'a4',
  marginTopIn: 1,
  marginBottomIn: 1,
  marginLeftIn: 1,
  marginRightIn: 1,
  fontId: 'times',
  fontSizePt: 12,
  lineSpacing: 1.5,
  columns: 1,
  alignment: 'justify',
  firstLineIndentIn: 0.5,
  separateTitlePage: true,
  blindReview: false,
  headerStyle: 'page_only',
  customHeaderText: '',
  lineNumbers: false,
  numberedHeadings: true,
  citationSystem: 'apa7',
  referenceHeading: 'References',
  referenceHeadingBold: true,
  includeAbstract: true,
  includeKeywords: true,
  maxBodyWords: undefined,
  maxAbstractWords: 250,
  maxKeywords: 5,
  requiredSections: ['funding', 'conflict_of_interest'],
  sourceNotes: '',
};

export interface CustomStylePreset {
  id: string;
  label: string;
  description: string;
  profile: CustomStyleProfile;
}

export const CUSTOM_STYLE_PRESETS: CustomStylePreset[] = [
  {
    id: 'journal-blind',
    label: 'Double-Blind Journal (A4, 1.5×)',
    description: 'Anonymized review copy with line numbers, 1.5 spacing, and Ethics/Funding/COI declarations.',
    profile: {
      ...DEFAULT_CUSTOM_STYLE,
      name: 'Double-Blind Journal Submission',
      pageSize: 'a4',
      marginTopIn: 1,
      marginBottomIn: 1,
      marginLeftIn: 1,
      marginRightIn: 1,
      fontId: 'times',
      fontSizePt: 12,
      lineSpacing: 1.5,
      columns: 1,
      alignment: 'justify',
      firstLineIndentIn: 0.5,
      separateTitlePage: true,
      blindReview: true,
      headerStyle: 'page_only',
      lineNumbers: true,
      numberedHeadings: true,
      citationSystem: 'apa7',
      referenceHeading: 'References',
      referenceHeadingBold: true,
      includeAbstract: true,
      includeKeywords: true,
      maxAbstractWords: 250,
      maxKeywords: 6,
      requiredSections: ['funding', 'conflict_of_interest', 'ethics', 'data_availability'],
    },
  },
  {
    id: 'ieee-conf',
    label: 'Conference Paper (2-Col, [1] Numbered)',
    description: 'US Letter, 0.75 in margins, 10 pt Times New Roman, 2-column body, single-spaced, [1] references.',
    profile: {
      ...DEFAULT_CUSTOM_STYLE,
      name: 'Conference Paper (Two-Column)',
      pageSize: 'letter',
      marginTopIn: 0.75,
      marginBottomIn: 1,
      marginLeftIn: 0.65,
      marginRightIn: 0.65,
      fontId: 'times',
      fontSizePt: 10,
      lineSpacing: 1,
      columns: 2,
      alignment: 'justify',
      firstLineIndentIn: 0.25,
      separateTitlePage: false,
      blindReview: false,
      headerStyle: 'none',
      lineNumbers: false,
      numberedHeadings: true,
      citationSystem: 'numbered',
      referenceHeading: 'References',
      referenceHeadingBold: true,
      includeAbstract: true,
      includeKeywords: true,
      maxAbstractWords: 200,
      maxKeywords: 5,
      requiredSections: ['acknowledgments'],
    },
  },
  {
    id: 'lncs-a4',
    label: 'Monograph / Springer-Style (A4, 10 pt)',
    description: 'Compact single-column A4 layout with numbered headings, justified text, and [1] citations.',
    profile: {
      ...DEFAULT_CUSTOM_STYLE,
      name: 'Proceedings / Monograph Style',
      pageSize: 'a4',
      marginTopIn: 1.5,
      marginBottomIn: 1.5,
      marginLeftIn: 1.25,
      marginRightIn: 1.25,
      fontId: 'times',
      fontSizePt: 10,
      lineSpacing: 1.15,
      columns: 1,
      alignment: 'justify',
      firstLineIndentIn: 0.25,
      separateTitlePage: false,
      blindReview: false,
      headerStyle: 'short_title_and_page',
      lineNumbers: false,
      numberedHeadings: true,
      citationSystem: 'numbered',
      referenceHeading: 'References',
      referenceHeadingBold: true,
      includeAbstract: true,
      includeKeywords: true,
      maxAbstractWords: 250,
      maxKeywords: 5,
      requiredSections: ['funding', 'conflict_of_interest'],
    },
  },
  {
    id: 'manuscript-review',
    label: 'General Journal Review (Letter, 2×)',
    description: 'Classic double-spaced left-aligned review manuscript with separate title page & declarations.',
    profile: {
      ...DEFAULT_CUSTOM_STYLE,
      name: 'Journal Review Manuscript',
      pageSize: 'letter',
      marginTopIn: 1,
      marginBottomIn: 1,
      marginLeftIn: 1,
      marginRightIn: 1,
      fontId: 'times',
      fontSizePt: 12,
      lineSpacing: 2,
      columns: 1,
      alignment: 'left',
      firstLineIndentIn: 0.5,
      separateTitlePage: true,
      blindReview: false,
      headerStyle: 'short_title_and_page',
      lineNumbers: true,
      numberedHeadings: false,
      citationSystem: 'apa7',
      referenceHeading: 'References',
      referenceHeadingBold: true,
      includeAbstract: true,
      includeKeywords: true,
      maxBodyWords: 8000,
      maxAbstractWords: 250,
      maxKeywords: 5,
      requiredSections: ['acknowledgments', 'funding', 'conflict_of_interest', 'data_availability'],
    },
  },
];

export interface ParsedRuleMatch {
  field: string;
  value: string;
  snippet: string;
}

export interface ParsedGuidelinesResult {
  profile: CustomStyleProfile;
  matches: ParsedRuleMatch[];
  warnings: string[];
}

function roundToTwo(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Pure browser-side, zero-API deterministic parser for pasted journal/conference submission rules.
 * Extracts explicit values and reports the exact matched phrase so users can verify before applying.
 */
export function parseGuidelinesText(
  rawText: string,
  current: CustomStyleProfile
): ParsedGuidelinesResult {
  const text = rawText.replace(/\s+/g, ' ').trim();
  const next: CustomStyleProfile = {
    ...current,
    requiredSections: [...current.requiredSections],
    sourceNotes: rawText.trim(),
  };
  const matches: ParsedRuleMatch[] = [];
  const warnings: string[] = [];

  if (!text) {
    return {
      profile: next,
      matches,
      warnings: ['Paste the journal or conference submission requirements above first.'],
    };
  }

  // Page size
  if (/\ba4\b|210\s*[x×]\s*297\s*mm/i.test(text)) {
    const m = text.match(/\ba4\b|210\s*[x×]\s*297\s*mm/i)!;
    next.pageSize = 'a4';
    matches.push({ field: 'Page Size', value: 'A4 (210 × 297 mm)', snippet: m[0] });
  } else if (/\bus\s+letter\b|\bletter\s+(?:size|paper)\b|8\.5\s*[x×]\s*11/i.test(text)) {
    const m = text.match(/\bus\s+letter\b|\bletter\s+(?:size|paper)\b|8\.5\s*[x×]\s*11/i)!;
    next.pageSize = 'letter';
    matches.push({ field: 'Page Size', value: 'US Letter (8.5 × 11 in)', snippet: m[0] });
  }

  // Margins (inches, cm, mm) — supports "1 in", "1-inch", "2.54 cm", etc.
  const marginMatch = text.match(
    /(\d+(?:\.\d+)?)[\s-]*(in(?:ch(?:es)?)?|\"|cm|mm)[\s-]*margins?|\bmargins?[\s-]*(?:of|:)?\s*(?:at\s+least\s+)?(\d+(?:\.\d+)?)[\s-]*(in(?:ch(?:es)?)?|\"|cm|mm)/i
  );
  if (marginMatch) {
    const num = Number.parseFloat(marginMatch[1] || marginMatch[3]);
    const unit = (marginMatch[2] || marginMatch[4] || 'in').toLowerCase();
    if (Number.isFinite(num) && num > 0) {
      let inches = num;
      if (unit.startsWith('cm')) inches = num / 2.54;
      else if (unit.startsWith('mm')) inches = num / 25.4;
      if (inches >= 0.4 && inches <= 2.5) {
        const rounded = roundToTwo(inches);
        next.marginTopIn = rounded;
        next.marginBottomIn = rounded;
        next.marginLeftIn = rounded;
        next.marginRightIn = rounded;
        matches.push({
          field: 'Margins',
          value: `${rounded} in (all sides)`,
          snippet: marginMatch[0],
        });
      }
    }
  }

  // Font family
  const fontMap: { pattern: RegExp; id: FontId; label: string }[] = [
    { pattern: /times\s+new\s+roman/i, id: 'times', label: 'Times New Roman' },
    { pattern: /\bcalibri\b/i, id: 'calibri', label: 'Calibri' },
    { pattern: /\barial\b|\bhelvetica\b/i, id: 'arial', label: 'Arial' },
    { pattern: /\bgeorgia\b/i, id: 'georgia', label: 'Georgia' },
    { pattern: /\blucida\s+sans\b/i, id: 'lucida', label: 'Lucida Sans Unicode' },
  ];
  for (const fm of fontMap) {
    const m = text.match(fm.pattern);
    if (m) {
      next.fontId = fm.id;
      matches.push({ field: 'Font Family', value: fm.label, snippet: m[0] });
      break;
    }
  }

  // Font size (pt)
  const sizeMatch = text.match(/(\d{1,2}(?:\.\d)?)\s*-?\s*(?:pt|point)s?\b/i);
  if (sizeMatch) {
    const pt = Number.parseFloat(sizeMatch[1]);
    if (pt >= 9 && pt <= 14) {
      next.fontSizePt = pt;
      matches.push({ field: 'Font Size', value: `${pt} pt`, snippet: sizeMatch[0] });
    }
  }

  // Line spacing
  if (/\bdouble[\s-]*spac(?:ed|ing)\b|\b2\.0\s*(?:line\s*)?spacing\b/i.test(text)) {
    const m = text.match(/\bdouble[\s-]*spac(?:ed|ing)\b|\b2\.0\s*(?:line\s*)?spacing\b/i)!;
    next.lineSpacing = 2;
    matches.push({ field: 'Line Spacing', value: 'Double (2.0)', snippet: m[0] });
  } else if (/\b1\.5[\s-]*(?:line\s*)?spac(?:ed|ing)\b|\bone[\s-]+and[\s-]+a[\s-]+half\s+spac/i.test(text)) {
    const m = text.match(/\b1\.5[\s-]*(?:line\s*)?spac(?:ed|ing)\b|\bone[\s-]+and[\s-]+a[\s-]+half\s+spac/i)!;
    next.lineSpacing = 1.5;
    matches.push({ field: 'Line Spacing', value: '1.5 spacing', snippet: m[0] });
  } else if (/\b1\.15\s*(?:line\s*)?spac(?:ed|ing)\b/i.test(text)) {
    const m = text.match(/\b1\.15\s*(?:line\s*)?spac(?:ed|ing)\b/i)!;
    next.lineSpacing = 1.15;
    matches.push({ field: 'Line Spacing', value: '1.15 spacing', snippet: m[0] });
  } else if (/\bsingle[\s-]*spac(?:ed|ing)\b/i.test(text)) {
    const m = text.match(/\bsingle[\s-]*spac(?:ed|ing)\b/i)!;
    next.lineSpacing = 1;
    matches.push({ field: 'Line Spacing', value: 'Single (1.0)', snippet: m[0] });
  }

  // Columns
  if (/\b(?:two|2|double)[\s-]*column\b/i.test(text)) {
    const m = text.match(/\b(?:two|2|double)[\s-]*column\b/i)!;
    next.columns = 2;
    matches.push({ field: 'Columns', value: '2 columns', snippet: m[0] });
  } else if (/\b(?:single|one|1)[\s-]*column\b/i.test(text)) {
    const m = text.match(/\b(?:single|one|1)[\s-]*column\b/i)!;
    next.columns = 1;
    matches.push({ field: 'Columns', value: '1 column', snippet: m[0] });
  }

  // Alignment (avoid false positives on "do not justify" / "not justified")
  if (/\bleft[\s-]*align(?:ed|ment)?\b|\bragged[\s-]*right\b|\bflush[\s-]*left\b|\b(?:do\s+not|don't|not|no|avoid)\s+(?:fully\s+)?justif(?:y|ied)\b/i.test(text)) {
    const m = text.match(/\bleft[\s-]*align(?:ed|ment)?\b|\bragged[\s-]*right\b|\bflush[\s-]*left\b|\b(?:do\s+not|don't|not|no|avoid)\s+(?:fully\s+)?justif(?:y|ied)\b/i)!;
    next.alignment = 'left';
    matches.push({ field: 'Alignment', value: 'Left-aligned', snippet: m[0] });
  } else if (/\bjustified\b|\bjustify\b|\bfull\s+alignment\b/i.test(text)) {
    const m = text.match(/\bjustified\b|\bjustify\b|\bfull\s+alignment\b/i)!;
    next.alignment = 'justify';
    matches.push({ field: 'Alignment', value: 'Justified', snippet: m[0] });
  }

  // Double-blind / anonymization (guard against "not double-blind" / "non-blind")
  if (/\b(?:not|non[\s-]|no|without)\s+(?:double[\s-]*)?(?:blind|anonymi[sz](?:ed|e)|masked)(?:\s+review)?\b/i.test(text)) {
    const m = text.match(/\b(?:not|non[\s-]|no|without)\s+(?:double[\s-]*)?(?:blind|anonymi[sz](?:ed|e)|masked)(?:\s+review)?\b/i)!;
    next.blindReview = false;
    matches.push({ field: 'Review Mode', value: 'Non-blind (authors shown)', snippet: m[0] });
  } else if (/\b(?:double[\s-]*blind|anonymi[sz](?:ed|e)|masked\s+review|omit\s+author|without\s+author\s+names?)\b/i.test(text)) {
    const m = text.match(/\b(?:double[\s-]*blind|anonymi[sz](?:ed|e)|masked\s+review|omit\s+author|without\s+author\s+names?)\b/i)!;
    next.blindReview = true;
    matches.push({ field: 'Review Mode', value: 'Double-blind (authors hidden)', snippet: m[0] });
  }

  // Line numbers
  if (/\bline\s+number(?:s|ing)\b/i.test(text)) {
    const m = text.match(/\bline\s+number(?:s|ing)\b/i)!;
    next.lineNumbers = !/\bno\s+line\s+number|\bwithout\s+line\s+number/i.test(text);
    matches.push({
      field: 'Line Numbers',
      value: next.lineNumbers ? 'Enabled' : 'Disabled',
      snippet: m[0],
    });
  }

  // Numbered headings
  if (/\bnumbered\s+(?:headings?|sections?)\b|\bsection\s+numbering\b/i.test(text)) {
    const m = text.match(/\bnumbered\s+(?:headings?|sections?)\b|\bsection\s+numbering\b/i)!;
    next.numberedHeadings = true;
    matches.push({ field: 'Headings', value: 'Decimal numbered (1., 1.1)', snippet: m[0] });
  }

  // Title / cover page
  if (/\b(?:separate|dedicated)\s+(?:title|cover)\s+page\b/i.test(text)) {
    const m = text.match(/\b(?:separate|dedicated)\s+(?:title|cover)\s+page\b/i)!;
    next.separateTitlePage = true;
    matches.push({ field: 'Title Page', value: 'Separate title page', snippet: m[0] });
  } else if (/\bno\s+(?:separate\s+)?(?:title|cover)\s+page\b/i.test(text)) {
    const m = text.match(/\bno\s+(?:separate\s+)?(?:title|cover)\s+page\b/i)!;
    next.separateTitlePage = false;
    matches.push({ field: 'Title Page', value: 'Inline first page', snippet: m[0] });
  }

  // Running head
  if (/\brunning\s+head(?:er)?\b/i.test(text)) {
    const m = text.match(/\brunning\s+head(?:er)?\b/i)!;
    next.headerStyle = 'short_title_and_page';
    matches.push({ field: 'Header', value: 'Short title + page number', snippet: m[0] });
  }

  // Citation system
  if (/\bieee\b|\bvancouver\b|\bnumbered\s+(?:references?|citations?)\b|\b\[\d+\]\s*(?:style|citations?)/i.test(text)) {
    const m = text.match(/\bieee\b|\bvancouver\b|\bnumbered\s+(?:references?|citations?)\b|\b\[\d+\]\s*(?:style|citations?)/i)!;
    next.citationSystem = 'numbered';
    matches.push({ field: 'Citation System', value: 'Numbered [1] style', snippet: m[0] });
  } else if (/\bmla\b/i.test(text)) {
    const m = text.match(/\bmla(?:\s*9(?:th)?)?\b/i)!;
    next.citationSystem = 'mla9';
    next.referenceHeading = 'Works Cited';
    next.referenceHeadingBold = false;
    matches.push({ field: 'Citation System', value: 'MLA 9 Author-Page', snippet: m[0] });
  } else if (/\bapa\b|\bharvard\b|\bchicago\b|\bauthor[\s-]+date\b/i.test(text)) {
    const m = text.match(/\bapa(?:\s*7(?:th)?)?\b|\bharvard\b|\bchicago\b|\bauthor[\s-]+date\b/i)!;
    next.citationSystem = 'apa7';
    next.referenceHeading = 'References';
    next.referenceHeadingBold = true;
    matches.push({ field: 'Citation System', value: 'Author-Year (APA 7 base)', snippet: m[0] });
    if (/harvard|chicago/i.test(m[0])) {
      warnings.push(`"${m[0]}" detected — using APA 7 Author-Year as the closest base. Review punctuation nuances manually.`);
    }
  }

  // Abstract word limit (use upper bound when a range like "150–250 words" is given)
  const absMatch = text.match(/abstract[^.]{0,40}?(?:(\d{2,4})\s*[-–to]+\s*)?(\d{2,4})\s*words?/i);
  if (absMatch) {
    const n = Number.parseInt(absMatch[2], 10);
    if (n >= 50 && n <= 1000) {
      next.maxAbstractWords = n;
      next.includeAbstract = true;
      matches.push({ field: 'Abstract Limit', value: `${n} words max`, snippet: absMatch[0] });
    }
  }

  // Keywords limit (use upper bound when a range like "3–5 keywords" is given)
  const kwMatch = text.match(/(?:(\d{1,2})\s*[-–to]+\s*)?(\d{1,2})\s*keywords?/i);
  if (kwMatch) {
    const n = Number.parseInt(kwMatch[2], 10);
    if (n >= 1 && n <= 15) {
      next.maxKeywords = n;
      next.includeKeywords = true;
      matches.push({ field: 'Keywords Limit', value: `${n} keywords`, snippet: kwMatch[0] });
    }
  }

  // Total body word limit (supports 3-to-6 digit values with or without commas)
  const bodyWordMatch = text.match(
    /(?:max(?:imum)?|up\s+to|no\s+more\s+than|limit(?:\s+of)?|not\s+exceed)\s*(\d{1,3}(?:,\d{3})+|\d{3,6})\s*words?/i
  );
  if (bodyWordMatch) {
    const n = Number.parseInt(bodyWordMatch[1].replace(/,/g, ''), 10);
    if (n >= 500 && n <= 100000) {
      next.maxBodyWords = n;
      matches.push({ field: 'Word Limit', value: `${n.toLocaleString()} words max`, snippet: bodyWordMatch[0] });
    }
  }

  // Reference heading override
  if (/\bworks\s+cited\b/i.test(text)) {
    const m = text.match(/\bworks\s+cited\b/i)!;
    next.referenceHeading = 'Works Cited';
    next.referenceHeadingBold = false;
    matches.push({ field: 'Reference Heading', value: 'Works Cited', snippet: m[0] });
  } else if (/\bbibliography\b/i.test(text)) {
    const m = text.match(/\bbibliography\b/i)!;
    next.referenceHeading = 'Bibliography';
    matches.push({ field: 'Reference Heading', value: 'Bibliography', snippet: m[0] });
  }

  // Required declarations
  const sectionDetectors: { id: RequiredSectionId; pattern: RegExp; label: string }[] = [
    { id: 'funding', pattern: /\bfunding\b|\bgrant\s+information\b|\bfinancial\s+support\b/i, label: 'Funding' },
    { id: 'conflict_of_interest', pattern: /\bconflict(?:s)?\s+of\s+interest\b|\bcompeting\s+interest(?:s)?\b|\bdisclosure\s+statement\b/i, label: 'Conflict of Interest' },
    { id: 'ethics', pattern: /\bethic(?:s|al)\s+(?:statement|approval|clearance)\b|\birb\b|\binformed\s+consent\b/i, label: 'Ethics Statement' },
    { id: 'data_availability', pattern: /\bdata\s+availability\b|\bopen\s+data\b/i, label: 'Data Availability' },
    { id: 'acknowledgments', pattern: /\backnowledg(?:e)?ments?\b/i, label: 'Acknowledgments' },
  ];
  const detectedReq: RequiredSectionId[] = [];
  for (const det of sectionDetectors) {
    const m = text.match(det.pattern);
    if (m) {
      detectedReq.push(det.id);
      matches.push({ field: 'Required Section', value: det.label, snippet: m[0] });
    }
  }
  if (detectedReq.length > 0) {
    next.requiredSections = Array.from(new Set([...detectedReq]));
  }

  if (matches.length === 0) {
    warnings.push(
      'No explicit formatting rules were matched automatically. Please fill the questionnaire fields below directly.'
    );
  } else {
    warnings.push(
      'Please review every extracted setting below before applying — prose-only citation nuances should always be verified.'
    );
  }

  return { profile: next, matches, warnings };
}

export function saveCustomStyleLocal(profile: CustomStyleProfile): void {
  try {
    localStorage.setItem(CUSTOM_STYLE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

function sanitizeCustomStyle(raw: Partial<CustomStyleProfile>): CustomStyleProfile {
  const clamp = (val: unknown, fallback: number, min: number, max: number) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.min(max, Math.max(min, val)) : fallback;
  const validSpacing = [1, 1.15, 1.5, 2] as const;
  return {
    ...DEFAULT_CUSTOM_STYLE,
    ...raw,
    marginTopIn: clamp(raw.marginTopIn, DEFAULT_CUSTOM_STYLE.marginTopIn, 0.4, 2.5),
    marginBottomIn: clamp(raw.marginBottomIn, DEFAULT_CUSTOM_STYLE.marginBottomIn, 0.4, 2.5),
    marginLeftIn: clamp(raw.marginLeftIn, DEFAULT_CUSTOM_STYLE.marginLeftIn, 0.4, 2.5),
    marginRightIn: clamp(raw.marginRightIn, DEFAULT_CUSTOM_STYLE.marginRightIn, 0.4, 2.5),
    fontSizePt: clamp(raw.fontSizePt, DEFAULT_CUSTOM_STYLE.fontSizePt, 9, 14),
    firstLineIndentIn: clamp(raw.firstLineIndentIn, DEFAULT_CUSTOM_STYLE.firstLineIndentIn, 0, 1),
    lineSpacing: validSpacing.includes(raw.lineSpacing as 1 | 1.15 | 1.5 | 2)
      ? (raw.lineSpacing as 1 | 1.15 | 1.5 | 2)
      : DEFAULT_CUSTOM_STYLE.lineSpacing,
    columns: raw.columns === 2 ? 2 : 1,
    requiredSections: Array.isArray(raw.requiredSections)
      ? raw.requiredSections
      : DEFAULT_CUSTOM_STYLE.requiredSections,
  };
}

export function loadCustomStyleLocal(): CustomStyleProfile {
  try {
    const raw = localStorage.getItem(CUSTOM_STYLE_STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOM_STYLE;
    const parsed = JSON.parse(raw) as Partial<CustomStyleProfile>;
    return sanitizeCustomStyle(parsed);
  } catch {
    return DEFAULT_CUSTOM_STYLE;
  }
}

export function downloadCustomStyleJson(profile: CustomStyleProfile): void {
  const slug =
    profile.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'custom_journal';
  const payload = {
    format: 'formattix-style-profile',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.style.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseCustomStyleJson(raw: string): CustomStyleProfile {
  const parsed = JSON.parse(raw) as { profile?: Partial<CustomStyleProfile> } & Partial<CustomStyleProfile>;
  const data = parsed.profile ?? parsed;
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid .style.json file.');
  }
  return sanitizeCustomStyle(data);
}

const REQUIRED_SECTION_PATTERNS: Record<RequiredSectionId, RegExp> = {
  acknowledgments: /\backnowledg(?:e)?ments?\b/i,
  funding: /\bfunding\b|\bgrant\s+information\b|\bfinancial\s+support\b/i,
  conflict_of_interest: /\bconflicts?\s+of\s+interest\b|\bcompeting\s+interests?\b|\bdisclosure\s+statement\b/i,
  ethics: /\bethic(?:s|al)\b|\birb\b|\bconsent\b/i,
  data_availability: /\bdata\s+availability\b|\bavailability\s+of\s+data\b|\bdata\s+and\s+code\b/i,
};

export function hasRequiredSectionHeading(
  headingText: string,
  sectionId: RequiredSectionId
): boolean {
  const rx = REQUIRED_SECTION_PATTERNS[sectionId];
  return rx ? rx.test(headingText.trim()) : false;
}

export function buildRequiredDeclarationBlocks(
  requiredSections: RequiredSectionId[],
  existingBlocks: DocumentBlock[]
): DocumentBlock[] {
  const existingHeadings = existingBlocks
    .filter((b) => /^heading[1-3]$/.test(b.type))
    .map((b) => b.runs.map((r) => r.text).join('').trim());

  const additions: DocumentBlock[] = [];
  for (const id of requiredSections) {
    const meta = REQUIRED_SECTION_OPTIONS.find((opt) => opt.id === id);
    if (!meta) continue;
    const alreadyExists = existingHeadings.some((h) => hasRequiredSectionHeading(h, id));
    if (alreadyExists) continue;
    additions.push({
      id: createId('blk'),
      type: 'heading1',
      runs: [{ text: meta.heading }],
    });
    additions.push({
      id: createId('blk'),
      type: 'paragraph',
      runs: [{ text: meta.placeholder }],
    });
  }
  return additions;
}

export function getEffectiveTargetStyle(custom: CustomStyleProfile): 'apa7' | 'mla9' {
  return custom.citationSystem === 'mla9' ? 'mla9' : 'apa7';
}

import type {
  CitationRecord,
  CitationType,
  DocumentBlock,
  InTextMatch,
  ParsedAuthor,
  StyleId,
  TextRun,
} from '../types/document';
import { createId, stripLeadingArticle, toSentenceCase, toTitleCase } from './caseUtils';

const MONTH_ABBR_MLA: Record<string, string> = {
  january: 'Jan.',
  jan: 'Jan.',
  february: 'Feb.',
  feb: 'Feb.',
  march: 'Mar.',
  mar: 'Mar.',
  april: 'Apr.',
  apr: 'Apr.',
  may: 'May',
  june: 'June',
  jun: 'June',
  july: 'July',
  jul: 'July',
  august: 'Aug.',
  aug: 'Aug.',
  september: 'Sept.',
  sept: 'Sept.',
  sep: 'Sept.',
  october: 'Oct.',
  oct: 'Oct.',
  november: 'Nov.',
  nov: 'Nov.',
  december: 'Dec.',
  dec: 'Dec.',
};

const MONTH_FULL: Record<string, string> = {
  jan: 'January',
  january: 'January',
  feb: 'February',
  february: 'February',
  mar: 'March',
  march: 'March',
  apr: 'April',
  april: 'April',
  may: 'May',
  jun: 'June',
  june: 'June',
  jul: 'July',
  july: 'July',
  aug: 'August',
  august: 'August',
  sep: 'September',
  sept: 'September',
  september: 'September',
  oct: 'October',
  october: 'October',
  nov: 'November',
  november: 'November',
  dec: 'December',
  december: 'December',
};

export function runsToPlainText(runs: TextRun[]): string {
  return runs.map((r) => r.text).join('').trim();
}

export function extractItalicSegments(runs: TextRun[]): string[] {
  const segments: string[] = [];
  let buffer = '';
  for (const run of runs) {
    if (run.italic && run.text.trim()) {
      buffer += run.text;
    } else if (buffer.trim()) {
      segments.push(buffer.trim().replace(/[.,;:]+$/, ''));
      buffer = '';
    }
  }
  if (buffer.trim()) {
    segments.push(buffer.trim().replace(/[.,;:]+$/, ''));
  }
  return segments.filter(Boolean);
}

export function parseAuthorList(rawAuthors: string, sourceStyle: StyleId | 'unknown'): ParsedAuthor[] {
  const cleaned = rawAuthors.trim().replace(/\.+$/, '');
  if (!cleaned) return [];

  // Handle "et al."
  const hasEtAl = /\bet\s+al\.?/i.test(cleaned);
  const withoutEtAl = cleaned.replace(/,?\s*et\s+al\.?/i, '').trim();

  const authors: ParsedAuthor[] = [];

  if (sourceStyle === 'mla9' || /\band\b/.test(withoutEtAl)) {
    // MLA format: "Smith, John A., and Jane Doe" OR "Smith, John A., Jane Doe, and Bob Lee"
    const normalized = withoutEtAl.replace(/,\s+and\s+/g, ' | ').replace(/\s+and\s+/g, ' | ');
    const segments = normalized.split('|').map((s) => s.trim()).filter(Boolean);

    segments.forEach((seg, idx) => {
      if (idx === 0 && seg.includes(',')) {
        const parts = seg.split(',').map((p) => p.trim());
        const lastName = parts[0] || '';
        const rest = parts[1] || '';
        const tokens = rest.split(/\s+/).filter(Boolean);
        const firstName = tokens[0] || '';
        const middleInitial = tokens.slice(1).join(' ');
        authors.push({
          lastName,
          firstName,
          middleInitial: middleInitial || undefined,
          raw: seg,
          isInitialOnly: /^[A-Z]\.?$/.test(firstName),
        });
      } else if (seg.includes(',')) {
        // Might be multiple authors or inverted author
        const commaParts = seg.split(',').map((p) => p.trim()).filter(Boolean);
        if (commaParts.length === 2 && commaParts[0].split(' ').length === 1) {
          const tokens = commaParts[1].split(/\s+/).filter(Boolean);
          const firstName = tokens[0] || '';
          authors.push({
            lastName: commaParts[0],
            firstName,
            middleInitial: tokens.slice(1).join(' ') || undefined,
            raw: seg,
            isInitialOnly: /^[A-Z]\.?$/.test(firstName),
          });
        } else {
          for (const cp of commaParts) {
            const words = cp.split(/\s+/).filter(Boolean);
            const lastName = words.pop() || cp;
            const firstName = words[0] || '';
            authors.push({
              lastName,
              firstName,
              middleInitial: words.slice(1).join(' ') || undefined,
              raw: cp,
              isInitialOnly: /^[A-Z]\.?$/.test(firstName),
            });
          }
        }
      } else {
        const words = seg.split(/\s+/).filter(Boolean);
        const lastName = words.pop() || seg;
        const firstName = words[0] || '';
        authors.push({
          lastName,
          firstName,
          middleInitial: words.slice(1).join(' ') || undefined,
          raw: seg,
          isInitialOnly: /^[A-Z]\.?$/.test(firstName),
        });
      }
    });
  } else {
    // APA format: "Smith, J. A., Doe, B., & Lee, C. D."
    const normalized = withoutEtAl.replace(/,?\s*&\s*/g, ' | ');
    // Split pairs of "Last, Initials"
    const chunks = normalized.split('|').map((s) => s.trim()).filter(Boolean);
    for (const chunk of chunks) {
      // Regex finds "LastName, F. M." patterns
      const pairRegex = /([^,]+),\s*([A-Z]\.(?:\s*[A-Z]\.)*|[A-Za-z]+(?:\s+[A-Z]\.?)?)/g;
      let match: RegExpExecArray | null;
      let matchedAny = false;
      while ((match = pairRegex.exec(chunk)) !== null) {
        matchedAny = true;
        const lastName = match[1].replace(/^,\s*/, '').trim();
        const given = match[2].trim();
        const tokens = given.split(/\s+/).filter(Boolean);
        const firstName = tokens[0] || '';
        const middleInitial = tokens.slice(1).join(' ');
        authors.push({
          lastName,
          firstName,
          middleInitial: middleInitial || undefined,
          raw: `${lastName}, ${given}`,
          isInitialOnly: /^[A-Z]\.?$/.test(firstName),
        });
      }
      if (!matchedAny) {
        // Fallback single / organizational author
        authors.push({
          lastName: chunk.trim(),
          firstName: '',
          raw: chunk.trim(),
          isInitialOnly: false,
        });
      }
    }
  }

  if (hasEtAl && authors.length > 0) {
    // Mark note downstream by adding placeholder indicator if needed
    authors.push({
      lastName: 'et al.',
      firstName: '',
      raw: 'et al.',
      isInitialOnly: false,
    });
  }

  return authors;
}

export function detectReferenceStyle(rawText: string): StyleId | 'unknown' {
  const hasApaYear = /\(\d{4}[a-z]?(?:,\s*[^)]+)?\)\./.test(rawText) || /\(n\.d\.\)\./i.test(rawText);
  const hasApaAmp = /,\s*&\s+[A-Z]/.test(rawText);
  const hasMlaMarkers = /\bvol\.\s*\d+/i.test(rawText) || /\bno\.\s*\d+/i.test(rawText) || /\bpp?\.\s*\d+/i.test(rawText);
  const hasMlaQuotedTitle = /[“"][^”"]+[”"]/.test(rawText) && !hasApaYear;
  const hasMlaDate = /\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\b/i.test(rawText);

  if (hasApaYear || (hasApaAmp && !hasMlaMarkers)) return 'apa7';
  if (hasMlaMarkers || hasMlaQuotedTitle || hasMlaDate) return 'mla9';
  return 'unknown';
}

function normalizeDoi(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/[.,;]+$/, '');
  const match = trimmed.match(/10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i);
  if (match) {
    return `https://doi.org/${match[0]}`;
  }
  return undefined;
}

function extractUrl(raw: string): string | undefined {
  const match = raw.match(/https?:\/\/[^\s<>]+/i);
  if (!match) return undefined;
  const cleaned = match[0].replace(/[.,;)]+$/, '');
  if (/doi\.org\//i.test(cleaned)) return undefined;
  return cleaned;
}

export function parseReferenceEntry(runs: TextRun[], sourceBlockId?: string): CitationRecord {
  const rawText = runsToPlainText(runs);
  const italicSegments = extractItalicSegments(runs);
  const sourceStyle = detectReferenceStyle(rawText);
  const doi = normalizeDoi(rawText);
  const url = extractUrl(rawText);
  const notes: string[] = [];

  const base: CitationRecord = {
    id: createId('ref'),
    sourceBlockId,
    type: 'book',
    sourceStyle,
    rawText,
    authors: [],
    year: '',
    title: '',
    containerTitle: '',
    doi,
    url,
    confidence: 'manual',
    notes,
  };

  if (!rawText || rawText.length < 10) {
    notes.push('Entry is too short to parse automatically.');
    return base;
  }

  // ---- APA 7 PARSING ----
  if (sourceStyle === 'apa7') {
    const apaMatch = rawText.match(/^(.+?)\s*\((\d{4}[a-z]?|n\.d\.)(?:,\s*([^)]+))?\)\.\s*(.+)$/i);
    if (apaMatch) {
      base.authors = parseAuthorList(apaMatch[1], 'apa7');
      base.year = apaMatch[2];
      base.monthDay = apaMatch[3]?.trim();
      let rest = apaMatch[4].trim();

      // Remove trailing DOI / URL from rest for cleaner parsing
      rest = rest
        .replace(/https?:\/\/doi\.org\/\S+/gi, '')
        .replace(/https?:\/\/\S+/gi, '')
        .trim();

      // Check for edited book chapter: "Chapter title. In E. Editor (Ed.), Book title (2nd ed., pp. 10–20). Publisher."
      const chapterMatch = rest.match(
        /^(.+?)\.\s+In\s+(.+?)\s*\((Eds?\.)\),\s*([^(]+?)(?:\s*\((?:([^,)]*ed\.)(?:,\s*)?)?(?:(?:pp?\.\s*)?([\d–\-,\s]+))?\))?\.\s*(.*)$/i
      );
      if (chapterMatch) {
        base.type = 'chapter';
        base.title = chapterMatch[1].trim();
        base.editors = chapterMatch[2].trim();
        base.containerTitle = chapterMatch[4].trim().replace(/\.$/, '');
        base.edition = chapterMatch[5]?.trim() || undefined;
        base.pages = chapterMatch[6]?.trim() || undefined;
        base.publisher = chapterMatch[7]?.trim().replace(/\.$/, '') || undefined;
        base.confidence = 'high';
        return base;
      }

      // Check for Journal article: "Article title. Journal Title, 12(3), 45–67."
      const journalMatch = rest.match(/^(.+?[.?!])\s+([^,]+?),\s*(\d+)(?:\(([^)]+)\))?(?:,\s*([\d–\-e]+))?\.?$/);
      if (journalMatch) {
        base.type = 'journal';
        base.title = journalMatch[1].trim().replace(/\.$/, '');
        base.containerTitle = journalMatch[2].trim();
        base.volume = journalMatch[3].trim();
        base.issue = journalMatch[4]?.trim();
        base.pages = journalMatch[5]?.trim();
        base.confidence = italicSegments.length > 0 ? 'high' : 'review';
        if (italicSegments.length === 0) {
          notes.push('No italic journal title found in source .docx — please verify container title.');
        }
        return base;
      }

      // Check for Website: "Page title. Site Name." with URL
      if (url) {
        const parts = rest.split(/\.\s+/).map((p) => p.replace(/\.$/, '').trim()).filter(Boolean);
        base.type = 'website';
        base.title = parts[0] || rest.replace(/\.$/, '');
        base.containerTitle = parts[1] || '';
        base.confidence = parts.length >= 1 ? 'review' : 'manual';
        notes.push('Website entry parsed — verify site name and publication date.');
        return base;
      }

      // Check for Book: "Book title (2nd ed.). Publisher."
      const bookParts = rest.split(/\.\s+/).map((p) => p.replace(/\.$/, '').trim()).filter(Boolean);
      if (bookParts.length >= 1) {
        base.type = 'book';
        const titleWithEd = bookParts[0];
        const edMatch = titleWithEd.match(/^(.+?)\s*\(([^)]*ed\.)\)$/i);
        if (edMatch) {
          base.title = edMatch[1].trim();
          base.edition = edMatch[2].trim();
        } else {
          base.title = titleWithEd;
        }
        base.publisher = bookParts[1] || undefined;
        base.confidence = bookParts.length >= 2 ? 'high' : 'review';
        if (!base.publisher) {
          notes.push('Publisher not detected — confirm whether this is a book, report, or online source.');
        }
        return base;
      }
    }
  }

  // ---- MLA 9 PARSING ----
  if (sourceStyle === 'mla9') {
    // Require a period followed by whitespace and opening quote so middle initials / "et al." stay inside author field
    const mlaQuoteMatch = rawText.match(/^(.+?)\.\s+[“"](.+?)[”"]\s*(.+)$/);
    if (mlaQuoteMatch) {
      base.authors = parseAuthorList(mlaQuoteMatch[1], 'mla9');
      base.title = mlaQuoteMatch[2].trim().replace(/[.,]$/, '');
      const rest = mlaQuoteMatch[3]
        .replace(/https?:\/\/doi\.org\/\S+/gi, '')
        .replace(/https?:\/\/\S+/gi, '')
        .trim();

      const volMatch = rest.match(/\bvol\.\s*(\d+)/i);
      const noMatch = rest.match(/\bno\.\s*([\w\d]+)/i);
      const pagesMatch = rest.match(/\bpp?\.\s*([\d–\-]+)/i);
      const yearMatch = rest.match(/\b(19|20)\d{2}[a-z]?\b/);
      const monthDayMatch = rest.match(/\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?)\s+(?:19|20)\d{2}\b/i);

      base.volume = volMatch?.[1];
      base.issue = noMatch?.[1];
      base.pages = pagesMatch?.[1];
      base.year = yearMatch?.[0] || 'n.d.';
      base.monthDay = monthDayMatch?.[1];

      // Container title is usually the first italic segment or the text before the first comma
      base.containerTitle =
        italicSegments[0] ||
        rest.split(',')[0]?.trim().replace(/\.$/, '') ||
        '';

      if (base.volume || base.issue) {
        base.type = 'journal';
        base.confidence = base.containerTitle && base.year !== 'n.d.' ? 'high' : 'review';
      } else if (url) {
        base.type = 'website';
        base.confidence = 'review';
        notes.push('Website entry parsed — verify site name and date.');
      } else {
        base.type = 'chapter';
        base.confidence = 'review';
        notes.push('Chapter or article detected — verify editors and publisher.');
      }
      return base;
    }

    // MLA Book: "Author. Book Title. Publisher, 2022." (anchor author boundary with italic title when available)
    const mlaBookMatch =
      (italicSegments[0]
        ? (() => {
            const idx = rawText.indexOf(italicSegments[0]);
            if (idx <= 2) return null;
            const authorPart = rawText.slice(0, idx).trim().replace(/\.$/, '');
            const afterTitle = rawText.slice(idx + italicSegments[0].length).trim().replace(/^\.\s*/, '');
            const tail = afterTitle.match(/^([^,]+),\s*(\d{4})\.?$/);
            return tail ? [rawText, authorPart, italicSegments[0], tail[1], tail[2]] : null;
          })()
        : null) || rawText.match(/^(.+?)\.\s+([^.]+?)\.\s*([^,]+),\s*(\d{4})\.?$/);
    if (mlaBookMatch) {
      base.type = 'book';
      base.authors = parseAuthorList(mlaBookMatch[1], 'mla9');
      base.title = italicSegments[0] || mlaBookMatch[2].trim();
      base.publisher = mlaBookMatch[3].trim();
      base.year = mlaBookMatch[4];
      base.confidence = 'high';
      return base;
    }
  }

  // Fallback for unrecognized format
  base.title = italicSegments[0] || rawText;
  base.confidence = 'manual';
  notes.push('Format not automatically recognized — click Edit to fill structured fields.');
  return base;
}

function formatInitials(firstName: string, middleInitial?: string): string {
  const parts: string[] = [];
  if (firstName) {
    const cleanFirst = firstName.replace(/\.$/, '');
    parts.push(`${cleanFirst.charAt(0).toUpperCase()}.`);
  }
  if (middleInitial) {
    const tokens = middleInitial.split(/\s+/).filter(Boolean);
    for (const t of tokens) {
      parts.push(`${t.replace(/\.$/, '').charAt(0).toUpperCase()}.`);
    }
  }
  return parts.join(' ');
}

function formatApaAuthors(authors: ParsedAuthor[]): string {
  const realAuthors = authors.filter((a) => a.lastName.toLowerCase() !== 'et al.');
  if (realAuthors.length === 0) return '';

  const formatted = realAuthors.map((a) => {
    if (!a.firstName && !a.middleInitial) return a.lastName;
    const initials = formatInitials(a.firstName, a.middleInitial);
    return `${a.lastName}, ${initials}`;
  });

  if (formatted.length === 1) return formatted[0];
  if (formatted.length === 2) return `${formatted[0]}, & ${formatted[1]}`;
  if (formatted.length <= 20) {
    return `${formatted.slice(0, -1).join(', ')}, & ${formatted[formatted.length - 1]}`;
  }
  return `${formatted.slice(0, 19).join(', ')}, . . . ${formatted[formatted.length - 1]}`;
}

function formatMlaAuthors(authors: ParsedAuthor[]): string {
  const hasEtAl = authors.some((a) => a.lastName.toLowerCase() === 'et al.');
  const realAuthors = authors.filter((a) => a.lastName.toLowerCase() !== 'et al.');
  if (realAuthors.length === 0) return '';

  const first = realAuthors[0];
  const firstGiven = [first.firstName, first.middleInitial].filter(Boolean).join(' ');
  const firstStr = firstGiven ? `${first.lastName}, ${firstGiven}` : first.lastName;

  if (realAuthors.length === 1) {
    return hasEtAl ? `${firstStr}, et al.` : `${firstStr}`;
  }

  if (realAuthors.length >= 3 || hasEtAl) {
    return `${firstStr}, et al.`;
  }

  const second = realAuthors[1];
  const secondGiven = [second.firstName, second.middleInitial].filter(Boolean).join(' ');
  const secondStr = secondGiven ? `${secondGiven} ${second.lastName}` : second.lastName;
  return `${firstStr}, and ${secondStr}`;
}

function formatMonthForStyle(monthDay: string | undefined, target: StyleId): string | undefined {
  if (!monthDay) return undefined;
  const trimmed = monthDay.trim();
  const mlaStyle = trimmed.match(/^(\d{1,2})\s+([A-Za-z]+)\.?$/);
  const apaStyle = trimmed.match(/^([A-Za-z]+)\.?\s+(\d{1,2})$/);

  if (target === 'mla9') {
    if (apaStyle) {
      const m = MONTH_ABBR_MLA[apaStyle[1].toLowerCase()] || apaStyle[1];
      return `${apaStyle[2]} ${m}`;
    }
    if (mlaStyle) {
      const m = MONTH_ABBR_MLA[mlaStyle[2].toLowerCase()] || mlaStyle[2];
      return `${mlaStyle[1]} ${m}`;
    }
    // Douglas College MLA 9 guide p. 3: lowercase seasons in publication dates (e.g., winter 2021)
    if (/^(spring|summer|fall|autumn|winter)$/i.test(trimmed)) {
      return trimmed.toLowerCase();
    }
    return trimmed;
  }

  // APA 7 target: "March 15"
  if (mlaStyle) {
    const m = MONTH_FULL[mlaStyle[2].toLowerCase()] || mlaStyle[2];
    return `${m} ${mlaStyle[1]}`;
  }
  if (apaStyle) {
    const m = MONTH_FULL[apaStyle[1].toLowerCase()] || apaStyle[1];
    return `${m} ${apaStyle[2]}`;
  }
  return trimmed;
}

function ensurePeriod(text: string): string {
  const t = text.trim();
  if (!t) return '';
  return /[.?!]$/.test(t) ? t : `${t}.`;
}

export function getAuthorSortKey(record: CitationRecord): string {
  if (record.authors.length > 0 && record.authors[0].lastName) {
    return stripLeadingArticle(record.authors[0].lastName).toLowerCase();
  }
  return stripLeadingArticle(record.title || record.rawText).toLowerCase();
}

export function getAuthorGroupKey(record: CitationRecord): string {
  if (record.authors.length === 0) return '';
  return record.authors
    .map((a) => `${a.lastName.toLowerCase()}|${a.firstName.toLowerCase().charAt(0)}`)
    .join(';');
}

export function sortCitations(records: CitationRecord[], targetStyle: StyleId = 'apa7'): CitationRecord[] {
  return [...records].sort((a, b) => {
    const keyA = getAuthorSortKey(a);
    const keyB = getAuthorSortKey(b);
    if (keyA !== keyB) return keyA.localeCompare(keyB);

    if (targetStyle === 'apa7') {
      const groupA = getAuthorGroupKey(a);
      const groupB = getAuthorGroupKey(b);
      if (groupA === groupB) {
        const yearA = (a.year || '').toLowerCase() === 'n.d.' ? '0000' : (a.year || '9999');
        const yearB = (b.year || '').toLowerCase() === 'n.d.' ? '0000' : (b.year || '9999');
        if (yearA !== yearB) return yearA.localeCompare(yearB);
      } else {
        // APA 7 Section 9.45: single-author entries precede multi-author entries by the same first author
        const lenA = a.authors.length;
        const lenB = b.authors.length;
        if (lenA === 1 && lenB > 1) return -1;
        if (lenB === 1 && lenA > 1) return 1;
        if (groupA !== groupB) return groupA.localeCompare(groupB);
      }
      const titleA = stripLeadingArticle(a.title || a.rawText).toLowerCase();
      const titleB = stripLeadingArticle(b.title || b.rawText).toLowerCase();
      return titleA.localeCompare(titleB);
    }

    const titleA = stripLeadingArticle(a.title || a.rawText).toLowerCase();
    const titleB = stripLeadingArticle(b.title || b.rawText).toLowerCase();
    if (titleA !== titleB) return titleA.localeCompare(titleB);
    return (a.year || '').localeCompare(b.year || '');
  });
}

export function formatCitationToRuns(
  record: CitationRecord,
  targetStyle: StyleId,
  options?: { isRepeatedAuthorMla?: boolean }
): { runs: TextRun[]; conversionNotes: string[] } {
  const conversionNotes: string[] = [];

  if (record.confidence === 'manual' && !record.manuallyEdited) {
    return {
      runs: [{ text: record.rawText }],
      conversionNotes: ['Preserved as-is (manual field edit recommended for full conversion).'],
    };
  }

  const runs: TextRun[] = [];

  if (targetStyle === 'apa7') {
    const authorStr = formatApaAuthors(record.authors);
    if (authorStr) {
      runs.push({ text: `${ensurePeriod(authorStr)} ` });
    }

    const yearVal = record.year || 'n.d.';
    const monthPart = formatMonthForStyle(record.monthDay, 'apa7');
    const dateInside = monthPart ? `${yearVal}, ${monthPart}` : yearVal;
    runs.push({ text: `(${dateInside}). ` });

    const titleConverted = toSentenceCase(record.title);
    if (record.sourceStyle === 'mla9' && titleConverted.needsProperNounCheck) {
      conversionNotes.push('Verify proper nouns after Title Case → Sentence Case conversion.');
    }

    if (record.type === 'journal') {
      runs.push({ text: `${ensurePeriod(titleConverted.text)}` });
      if (record.containerTitle) {
        runs.push({ text: ' ' });
        runs.push({ text: toTitleCase(record.containerTitle), italic: true });
        if (record.volume) {
          // APA 7 Section 9.25: italicize journal title, comma, and volume number (not issue)
          runs.push({ text: ', ', italic: true });
          runs.push({ text: record.volume, italic: true });
        }
      } else if (record.volume) {
        runs.push({ text: ' ' });
        runs.push({ text: record.volume, italic: true });
      }
      if (record.issue) {
        runs.push({ text: `(${record.issue})` });
      }
      if (record.pages) {
        runs.push({ text: `, ${record.pages.replace(/-/g, '–')}` });
      }
      runs.push({ text: '.' });
    } else if (record.type === 'book') {
      runs.push({ text: titleConverted.text, italic: true });
      if (record.edition) {
        runs.push({ text: ` (${record.edition})` });
      }
      runs.push({ text: '.' });
      if (record.publisher) {
        runs.push({ text: ` ${ensurePeriod(record.publisher)}` });
      }
    } else if (record.type === 'chapter') {
      runs.push({ text: `${ensurePeriod(titleConverted.text)} ` });
      runs.push({ text: 'In ' });
      if (record.editors) {
        const cleanEditors = record.editors
          .replace(/^edited\s+by\s+/i, '')
          .replace(/\s*\((?:Eds?|ed)\.?\)\s*$/i, '')
          .replace(/;\s*/g, ', ')
          .trim();
        const isMultipleEditors =
          /\s(?:&|and)\s/i.test(cleanEditors) ||
          (cleanEditors.match(/,/g)?.length ?? 0) >= 2;
        const edLabel = isMultipleEditors ? '(Eds.)' : '(Ed.)';
        runs.push({ text: `${cleanEditors} ${edLabel}, ` });
      }
      if (record.containerTitle) {
        runs.push({ text: toSentenceCase(record.containerTitle).text, italic: true });
      }
      const chapterParen: string[] = [];
      if (record.edition) chapterParen.push(record.edition);
      if (record.pages) chapterParen.push(`pp. ${record.pages.replace(/-/g, '–')}`);
      if (chapterParen.length > 0) {
        runs.push({ text: ` (${chapterParen.join(', ')})` });
      }
      runs.push({ text: '.' });
      if (record.publisher) {
        runs.push({ text: ` ${ensurePeriod(record.publisher)}` });
      }
    } else if (record.type === 'website') {
      runs.push({ text: titleConverted.text, italic: true });
      runs.push({ text: '.' });
      if (record.containerTitle) {
        runs.push({ text: ` ${ensurePeriod(record.containerTitle)}` });
      }
    } else {
      runs.push({ text: titleConverted.text, italic: true });
      runs.push({ text: '.' });
      if (record.publisher) {
        runs.push({ text: ` ${ensurePeriod(record.publisher)}` });
      }
    }

    if (record.doi) {
      runs.push({ text: ' ' });
      runs.push({ text: record.doi, href: record.doi, underline: false });
    } else if (record.url) {
      runs.push({ text: ' ' });
      runs.push({ text: record.url, href: record.url, underline: false });
    }

    return { runs, conversionNotes };
  }

  // ---- TARGET: MLA 9 (Purdue OWL & Douglas College Library guides) ----
  const formatMlaPublisher = (raw: string): string => {
    let pub = raw.trim();
    if (/^\[.*\]$/.test(pub)) return pub;
    pub = pub.replace(/^The\s+/i, '');
    pub = pub.replace(/\s*&\s*|\s*\+\s*/g, ' and ');
    pub = pub.replace(/\bUniversity\s+of\s+([A-Za-z\s]+?)\s+Press\b/gi, 'U of $1 P');
    pub = pub.replace(/\bUniversity\s+Press\b/gi, 'UP');
    pub = pub
      .replace(/,?\s*\b(?:Company|Co\.|Corporation|Corp\.|Incorporated|Inc\.|Limited|Ltd\.)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/,\s*$/, '')
      .trim();
    return pub;
  };

  const formatMlaEdition = (raw?: string): string => {
    if (!raw) return '';
    const trimmed = raw.trim();
    if (/^(?:1st|first)\s*(?:ed\.?|edition)$/i.test(trimmed)) return '';
    return trimmed
      .replace(/\brevised\b/gi, 'rev.')
      .replace(/\bedition\b/gi, 'ed.')
      .replace(/\b(\d+(?:st|nd|rd|th))\s+ed\b\.?/gi, '$1 ed.');
  };

  const stripUrlProtocol = (raw: string): string => raw.replace(/^https?:\/\//i, '');

  const hasInitialOnly = record.authors.some(
    (a) => a.isInitialOnly && a.lastName.toLowerCase() !== 'et al.'
  );
  if (hasInitialOnly) {
    conversionNotes.push('Author first name is abbreviated; verify full first name for MLA 9.');
  }

  if (options?.isRepeatedAuthorMla && record.authors.length > 0) {
    runs.push({ text: '---. ' });
  } else {
    const authorStr = formatMlaAuthors(record.authors);
    if (authorStr) {
      runs.push({ text: `${ensurePeriod(authorStr)} ` });
    }
  }

  const mlaTitle = toTitleCase(record.title, 'mla9');
  const mlaContainer = toTitleCase(record.containerTitle || '', 'mla9');
  const monthPart = formatMonthForStyle(record.monthDay, 'mla9');
  const mlaDate = monthPart && record.year ? `${monthPart} ${record.year}` : record.year;
  const mlaEdition = formatMlaEdition(record.edition);
  const mlaPublisher = record.publisher ? formatMlaPublisher(record.publisher) : '';

  if (record.type === 'journal') {
    runs.push({ text: `“${ensurePeriod(mlaTitle)}” ` });
    if (mlaContainer) {
      runs.push({ text: mlaContainer, italic: true });
    }
    const tail: string[] = [];
    if (record.volume) tail.push(`vol. ${record.volume}`);
    if (record.issue) tail.push(`no. ${record.issue}`);
    if (mlaDate) tail.push(mlaDate);
    if (record.pages) {
      const prefix = /[-–]/.test(record.pages) ? 'pp.' : 'p.';
      tail.push(`${prefix} ${record.pages.replace(/-/g, '–')}`);
    }
    if (tail.length > 0) {
      runs.push({ text: `, ${tail.join(', ')}` });
    }
    runs.push({ text: record.doi || record.url ? ', ' : '.' });
  } else if (record.type === 'book') {
    runs.push({ text: mlaTitle, italic: true });
    runs.push({ text: '. ' });
    const tail: string[] = [];
    if (mlaEdition) tail.push(mlaEdition);
    if (mlaPublisher) tail.push(mlaPublisher);
    if (record.year) tail.push(record.year);
    if (tail.length > 0) {
      runs.push({ text: tail.join(', ') });
    }
    runs.push({ text: record.doi || record.url ? (tail.length > 0 ? ', ' : '') : '.' });
  } else if (record.type === 'chapter') {
    runs.push({ text: `“${ensurePeriod(mlaTitle)}” ` });
    if (mlaContainer) {
      runs.push({ text: mlaContainer, italic: true });
    }
    const tail: string[] = [];
    if (record.editors) {
      const mlaEditors = record.editors
        .replace(/^edited\s+by\s+/i, '')
        .replace(/\s*\((?:Eds?|ed)\.?\)\s*$/i, '')
        .replace(/\s*&\s*/g, ' and ')
        .trim();
      if (mlaEditors) tail.push(`edited by ${mlaEditors}`);
    }
    if (mlaEdition) tail.push(mlaEdition);
    if (mlaPublisher) tail.push(mlaPublisher);
    if (record.year) tail.push(record.year);
    if (record.pages) {
      const prefix = /[-–]/.test(record.pages) ? 'pp.' : 'p.';
      tail.push(`${prefix} ${record.pages.replace(/-/g, '–')}`);
    }
    if (tail.length > 0) {
      runs.push({ text: `, ${tail.join(', ')}` });
    }
    runs.push({ text: record.doi || record.url ? ', ' : '.' });
  } else if (record.type === 'website') {
    if (mlaContainer) {
      runs.push({ text: `“${ensurePeriod(mlaTitle)}” ` });
      runs.push({ text: mlaContainer, italic: true });
      if (mlaDate) runs.push({ text: `, ${mlaDate}` });
    } else {
      // Standalone website (Purdue Slide 32): italicize site title
      runs.push({ text: mlaTitle, italic: true });
      if (mlaDate) runs.push({ text: `. ${mlaDate}` });
    }
    runs.push({ text: record.url || record.doi ? ', ' : '.' });
  } else {
    runs.push({ text: mlaTitle, italic: true });
    runs.push({ text: '. ' });
    const tail = [mlaPublisher, record.year].filter(Boolean);
    if (tail.length > 0) runs.push({ text: tail.join(', ') });
    runs.push({ text: record.doi || record.url ? (tail.length > 0 ? ', ' : '') : '.' });
  }

  // MLA 9 (Purdue Slide 40 & Douglas PDF pp. 3–11): keep https://doi.org/ for DOIs; omit http(s):// on regular URLs
  if (record.doi) {
    runs.push({ text: record.doi, href: record.doi });
    runs.push({ text: '.' });
  } else if (record.url) {
    const displayUrl = stripUrlProtocol(record.url);
    runs.push({ text: displayUrl, href: record.url });
    runs.push({ text: '.' });
  }

  if (record.accessDate?.trim()) {
    const cleanAccess = record.accessDate.trim().replace(/^accessed\s+/i, '').replace(/\.+$/, '');
    runs.push({ text: ` Accessed ${cleanAccess}.` });
  }

  return { runs, conversionNotes };
}

/**
 * Finds and converts parenthetical in-text citations across body paragraphs.
 * Supports APA 7 <-> MLA 9 with automatic author->year lookup against the reference list.
 */
export function detectAndConvertInTextCitations(
  blocks: DocumentBlock[],
  references: CitationRecord[],
  targetStyle: StyleId
): InTextMatch[] {
  const matches: InTextMatch[] = [];

  // Build surname -> references lookup map
  const bySurname = new Map<string, CitationRecord[]>();
  for (const ref of references) {
    const first = ref.authors[0]?.lastName?.toLowerCase();
    if (!first) continue;
    const existing = bySurname.get(first) ?? [];
    existing.push(ref);
    bySurname.set(first, existing);
  }

  // Match parenthetical groups that look like citations
  const parenRegex = /\(([^()]{3,110})\)/g;

  for (const block of blocks) {
    if (block.type !== 'paragraph' && block.type !== 'blockquote' && block.type !== 'listItem') {
      continue;
    }
    const text = runsToPlainText(block.runs);
    if (!text) continue;

    let match: RegExpExecArray | null;
    while ((match = parenRegex.exec(text)) !== null) {
      const fullOriginal = match[0];
      const inner = match[1].trim();

      // Detect APA parenthetical: "Smith, 2020" / "Smith & Doe, 2020, p. 45" / "Smith et al., 2020; Jones, 2019"
      const apaPartRx =
        /^[A-Z][A-Za-z'’\-]+(?:\s+(?:&|and)\s+[A-Z][A-Za-z'’\-]+|\s+et\s+al\.?)?,\s*(?:\d{4}[a-z]?|n\.d\.)(?:,\s*pp?\.\s*[\d–\-]+)?$/;
      const partsForDetect = inner.split(';').map((p) => p.trim());
      const isApaLike =
        apaPartRx.test(inner) ||
        (partsForDetect.length > 1 && partsForDetect.every((p) => apaPartRx.test(p)));

      // Detect MLA parenthetical: "Smith 45" / "Smith and Doe 45–47" / "Smith et al. 12"
      const isMlaLike =
        !isApaLike &&
        /^[A-Z][A-Za-z'’\-]+(?:\s+and\s+[A-Z][A-Za-z'’\-]+|\s+et\s+al\.?)?\s+\d+(?:[-–]\d+)?$/.test(inner);

      if (!isApaLike && !isMlaLike) continue;

      if (isApaLike && targetStyle === 'mla9') {
        const parts = inner.split(';').map((p) => p.trim());
        let allMatched = true;
        const convertedParts = parts.map((part) => {
          const m = part.match(/^([A-Za-z'’\-&\s.]+?),\s*(?:\d{4}[a-z]?|n\.d\.)(?:,\s*pp?\.\s*([\d–\-]+))?$/i);
          if (!m) {
            allMatched = false;
            return part;
          }
          const authorPart = m[1].trim().replace(/\s*&\s*/g, ' and ');
          const pages = m[2]?.replace(/-/g, '–');
          return pages ? `${authorPart} ${pages}` : authorPart;
        });
        const converted = `(${convertedParts.join('; ')})`;
        matches.push({
          id: createId('itx'),
          blockId: block.id,
          original: fullOriginal,
          converted,
          sourceStyle: 'apa7',
          status: allMatched ? 'converted' : 'ambiguous',
          note: !allMatched
            ? 'Partial match — review this citation manually.'
            : converted.match(/\d/)
            ? undefined
            : 'Verify page number if quoting or referencing a specific passage.',
        });
      } else if (isMlaLike && targetStyle === 'apa7') {
        const m = inner.match(/^([A-Z][A-Za-z'’\-]+(?:\s+and\s+[A-Z][A-Za-z'’\-]+|\s+et\s+al\.?)?)\s+(\d+(?:[-–]\d+)?)$/);
        if (!m) continue;
        const rawAuthor = m[1].trim();
        const pages = m[2].replace(/-/g, '–');
        const primarySurname = rawAuthor.split(/\s+/)[0].toLowerCase();
        const candidates = bySurname.get(primarySurname) ?? [];
        const apaAuthor = rawAuthor.replace(/\s+and\s+/g, ' & ');
        const pagePrefix = /–/.test(pages) ? 'pp.' : 'p.';

        if (candidates.length === 1 && candidates[0].year) {
          matches.push({
            id: createId('itx'),
            blockId: block.id,
            original: fullOriginal,
            converted: `(${apaAuthor}, ${candidates[0].year}, ${pagePrefix} ${pages})`,
            sourceStyle: 'mla9',
            matchedRefId: candidates[0].id,
            status: 'converted',
            note: `Matched year ${candidates[0].year} from Works Cited.`,
          });
        } else if (candidates.length > 1) {
          matches.push({
            id: createId('itx'),
            blockId: block.id,
            original: fullOriginal,
            converted: `(${apaAuthor}, YEAR, ${pagePrefix} ${pages})`,
            sourceStyle: 'mla9',
            status: 'ambiguous',
            candidateRefIds: candidates.map((c) => c.id),
            note: `${candidates.length} works found for "${rawAuthor.split(/\s+/)[0]}" — select the matching year.`,
          });
        } else {
          matches.push({
            id: createId('itx'),
            blockId: block.id,
            original: fullOriginal,
            converted: `(${apaAuthor}, YEAR, ${pagePrefix} ${pages})`,
            sourceStyle: 'mla9',
            status: 'unmatched',
            note: `No matching entry for "${rawAuthor.split(/\s+/)[0]}" found in the reference list.`,
          });
        }
      } else {
        matches.push({
          id: createId('itx'),
          blockId: block.id,
          original: fullOriginal,
          converted: fullOriginal,
          sourceStyle: isApaLike ? 'apa7' : 'mla9',
          status: 'unchanged',
        });
      }
    }
  }

  return matches;
}

function readBalancedBraces(text: string, startIndex: number): { value: string; endIndex: number } {
  let depth = 0;
  let i = startIndex;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return { value: text.slice(startIndex + 1, i), endIndex: i + 1 };
      }
    }
    i += 1;
  }
  return { value: text.slice(startIndex + 1), endIndex: text.length };
}

function getBibField(entry: string, name: string): string {
  const rx = new RegExp(`(?:^|[,\\s])${name}\\s*=\\s*`, 'i');
  const m = rx.exec(entry);
  if (!m) return '';
  let idx = m.index + m[0].length;
  while (idx < entry.length && /\s/.test(entry[idx])) idx += 1;
  if (idx >= entry.length) return '';

  let raw = '';
  if (entry[idx] === '{') {
    raw = readBalancedBraces(entry, idx).value;
  } else if (entry[idx] === '"') {
    const endQuote = entry.indexOf('"', idx + 1);
    raw = endQuote >= 0 ? entry.slice(idx + 1, endQuote) : entry.slice(idx + 1);
  } else {
    const endToken = entry.slice(idx).match(/^([^,}\r\n]+)/);
    raw = endToken?.[1] ?? '';
  }

  return raw
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFlexibleAuthors(raw: string): ParsedAuthor[] {
  const cleaned = raw.trim();
  if (!cleaned) return [];

  // Split by ";", " and ", or " & " when multiple authors are clearly separated
  const parts = cleaned.includes(';')
    ? cleaned.split(';')
    : /\s+(?:and|&)\s+/i.test(cleaned)
    ? cleaned.split(/\s+(?:and|&)\s+/i)
    : [cleaned];

  return parts
    .map((s) => s.trim())
    .filter(Boolean)
    .map((p) => {
      if (p.includes(',')) {
        const [last, given] = p.split(',').map((s) => s.trim());
        const givenTokens = (given || '').split(/\s+/).filter(Boolean);
        const first = givenTokens[0] || '';
        return {
          lastName: last || p,
          firstName: first,
          middleInitial: givenTokens.slice(1).join(' ') || undefined,
          raw: p,
          isInitialOnly: /^[A-Z]\.?$/.test(first),
        };
      }
      const words = p.split(/\s+/).filter(Boolean);
      const lastName = words.pop() || p;
      const firstName = words[0] || '';
      return {
        lastName,
        firstName,
        middleInitial: words.slice(1).join(' ') || undefined,
        raw: p,
        isInitialOnly: /^[A-Z]\.?$/.test(firstName),
      };
    });
}

function mapCsvSourceType(raw: string): CitationType {
  const v = raw.trim().toLowerCase();
  if (!v) return 'journal';
  if (v.includes('book chapter') || v.includes('chapter') || v.includes('inbook') || v.includes('incollection')) {
    return 'chapter';
  }
  if (v.includes('book') || v.includes('monograph')) return 'book';
  if (v.includes('web') || v.includes('online') || v.includes('blog') || v.includes('misc')) return 'website';
  if (v.includes('report') || v.includes('thesis') || v.includes('dissertation')) return 'report';
  return 'journal';
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

/**
 * Parses CSV exports from spreadsheets, Zotero, Mendeley, Scopus, etc.
 */
export function parseCitationsFromCsv(csvText: string): CitationRecord[] {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s_-]+/g, ''));
  const colIndex = (aliases: string[]) =>
    headers.findIndex((h) => aliases.includes(h));

  const idxType = colIndex(['type', 'itemtype', 'sourcetype', 'publicationtype', 'referencetype']);
  const idxAuthor = colIndex(['author', 'authors', 'creator', 'creators']);
  const idxYear = colIndex(['year', 'publicationyear', 'date', 'pubyear']);
  const idxTitle = colIndex(['title', 'articletitle', 'worktitle', 'booktitle']);
  const idxContainer = colIndex([
    'journal',
    'publicationtitle',
    'containertitle',
    'source',
    'sourcetitle',
    'booktitle',
    'journalname',
    'website',
  ]);
  const idxVolume = colIndex(['volume', 'vol']);
  const idxIssue = colIndex(['issue', 'number', 'no']);
  const idxPages = colIndex(['pages', 'page', 'pagerange']);
  const idxPublisher = colIndex(['publisher', 'institution']);
  const idxEditors = colIndex(['editor', 'editors']);
  const idxDoi = colIndex(['doi']);
  const idxUrl = colIndex(['url', 'link', 'weburl']);
  const idxAccessDate = colIndex(['accessdate', 'accessed', 'dateaccessed']);

  if (idxTitle < 0 && idxAuthor < 0) return [];

  const get = (row: string[], idx: number) => (idx >= 0 ? (row[idx] ?? '').trim() : '');

  const results: CitationRecord[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const title = get(row, idxTitle);
    const authorRaw = get(row, idxAuthor);
    if (!title && !authorRaw) continue;

    const yearRaw = get(row, idxYear);
    const yearMatch = yearRaw.match(/\d{4}[a-z]?/);
    const year = yearMatch?.[0] ?? (yearRaw || 'n.d.');
    const pages = get(row, idxPages).replace(/--|-/g, '–');
    const doi = normalizeDoi(get(row, idxDoi));
    const rawUrl = get(row, idxUrl);
    const url = rawUrl && !/doi\.org\//i.test(rawUrl) ? rawUrl : undefined;
    const accessDate = get(row, idxAccessDate) || undefined;

    results.push({
      id: createId('csv'),
      type: mapCsvSourceType(get(row, idxType)),
      sourceStyle: 'unknown',
      rawText: [authorRaw, `(${year}).`, title].filter(Boolean).join(' '),
      authors: parseFlexibleAuthors(authorRaw),
      year,
      title,
      containerTitle: idxContainer === idxTitle ? '' : get(row, idxContainer),
      volume: get(row, idxVolume) || undefined,
      issue: get(row, idxIssue) || undefined,
      pages: pages || undefined,
      publisher: get(row, idxPublisher) || undefined,
      editors: get(row, idxEditors) || undefined,
      doi,
      url,
      accessDate,
      confidence: title ? 'high' : 'review',
      notes: ['Imported from CSV.'],
    });
  }

  return results;
}

/**
 * Optional BibTeX / RIS parser for Zotero, Mendeley, and EndNote users.
 */
export function parseBibTexOrRis(rawInput: string): CitationRecord[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];
  const results: CitationRecord[] = [];

  if (/^@\w+\s*\{/m.test(trimmed)) {
    const entries = trimmed.split(/(?=@\w+\s*\{)/).map((e) => e.trim()).filter(Boolean);
    for (const entry of entries) {
      const typeMatch = entry.match(/^@(\w+)\s*\{\s*[^,]*,/);
      const bibType = typeMatch?.[1]?.toLowerCase() ?? 'article';
      if (bibType === 'comment' || bibType === 'preamble' || bibType === 'string') continue;

      const authorRaw = getBibField(entry, 'author');
      const authors = parseFlexibleAuthors(authorRaw.replace(/\s+and\s+/gi, '; '));

      const type: CitationType =
        bibType === 'book' ? 'book' :
        bibType === 'incollection' || bibType === 'inbook' ? 'chapter' :
        bibType === 'techreport' || bibType === 'phdthesis' || bibType === 'mastersthesis' ? 'report' :
        bibType === 'online' || bibType === 'misc' ? 'website' : 'journal';

      const year = getBibField(entry, 'year') || 'n.d.';
      const title = getBibField(entry, 'title');
      const doi = normalizeDoi(getBibField(entry, 'doi'));
      const rawUrl = getBibField(entry, 'url');
      const url = rawUrl && !(doi && /doi\.org\//i.test(rawUrl)) ? rawUrl : undefined;

      results.push({
        id: createId('bib'),
        type,
        sourceStyle: 'unknown',
        rawText: [authorRaw, `(${year}).`, title].filter(Boolean).join(' '),
        authors,
        year,
        title,
        containerTitle: getBibField(entry, 'journal') || getBibField(entry, 'booktitle') || '',
        volume: getBibField(entry, 'volume') || undefined,
        issue: getBibField(entry, 'number') || undefined,
        pages: getBibField(entry, 'pages').replace(/--/g, '–') || undefined,
        publisher: getBibField(entry, 'publisher') || getBibField(entry, 'school') || undefined,
        editors: getBibField(entry, 'editor') || undefined,
        doi,
        url,
        confidence: title ? 'high' : 'review',
        notes: ['Imported from BibTeX.'],
      });
    }
    return results;
  }

  // RIS format
  if (/^TY\s*-/m.test(trimmed)) {
    const blocks = trimmed.split(/(?=^TY\s*-)/m).map((b) => b.trim()).filter(Boolean);
    for (const block of blocks) {
      const lines = block.split(/\r?\n/);
      const authors: ParsedAuthor[] = [];
      let title = '';
      let containerTitle = '';
      let year = '';
      let volume = '';
      let issue = '';
      let startPage = '';
      let endPage = '';
      let publisher = '';
      let edition = '';
      let editorsList: string[] = [];
      let doi = '';
      let url = '';
      let risType = 'JOUR';

      for (const line of lines) {
        const m = line.match(/^([A-Z0-9]{2})\s*-\s*(.*)$/);
        if (!m) continue;
        const [, tag, val] = m;
        const v = val.trim();
        if (tag === 'TY') risType = v;
        if (tag === 'AU' || tag === 'A1') {
          const [last, given] = v.split(',').map((s) => s.trim());
          const first = (given || '').split(/\s+/)[0] || '';
          authors.push({ lastName: last || v, firstName: first, middleInitial: (given || '').split(/\s+/).slice(1).join(' ') || undefined, raw: v, isInitialOnly: /^[A-Z]\.?$/.test(first) });
        }
        if (tag === 'A2' || tag === 'ED') editorsList.push(v);
        if (tag === 'ET') edition = v;
        if (tag === 'TI' || tag === 'T1') title = v;
        if (tag === 'JO' || tag === 'JF' || tag === 'T2') containerTitle = v;
        if (tag === 'PY' || tag === 'Y1') year = v.slice(0, 4);
        if (tag === 'VL') volume = v;
        if (tag === 'IS') issue = v;
        if (tag === 'SP') startPage = v;
        if (tag === 'EP') endPage = v;
        if (tag === 'PB') publisher = v;
        if (tag === 'DO') doi = v;
        if (tag === 'UR') url = v;
      }

      const type: CitationType =
        risType === 'BOOK' ? 'book' :
        risType === 'CHAP' ? 'chapter' :
        risType === 'RPRT' || risType === 'THES' ? 'report' :
        risType === 'ELEC' ? 'website' : 'journal';
      const normalizedDoi = normalizeDoi(doi);
      const cleanUrl = url && !(normalizedDoi && /doi\.org\//i.test(url)) ? url : undefined;

      results.push({
        id: createId('ris'),
        type,
        sourceStyle: 'unknown',
        rawText: [authors.map((a) => a.raw).join('; '), `(${year || 'n.d.'}).`, title].filter(Boolean).join(' '),
        authors,
        year: year || 'n.d.',
        title,
        containerTitle,
        volume: volume || undefined,
        issue: issue || undefined,
        pages: startPage ? (endPage ? `${startPage}–${endPage}` : startPage) : undefined,
        publisher: publisher || undefined,
        edition: edition || undefined,
        editors: editorsList.length > 0 ? editorsList.join('; ') : undefined,
        doi: normalizedDoi,
        url: cleanUrl,
        confidence: title ? 'high' : 'review',
        notes: ['Imported from RIS.'],
      });
    }
  }

  return results;
}

/**
 * Unified importer supporting BibTeX (.bib/.bibtex), RIS (.ris), and CSV (.csv).
 */
export function parseReferencesImport(rawInput: string, fileName?: string): CitationRecord[] {
  const lower = fileName?.toLowerCase() ?? '';
  if (lower.endsWith('.csv')) {
    return parseCitationsFromCsv(rawInput);
  }
  if (lower.endsWith('.bib') || lower.endsWith('.bibtex') || lower.endsWith('.ris')) {
    return parseBibTexOrRis(rawInput);
  }
  const bibOrRis = parseBibTexOrRis(rawInput);
  if (bibOrRis.length > 0) return bibOrRis;
  return parseCitationsFromCsv(rawInput);
}

export function downloadReferenceCsvTemplate(): void {
  const csv = [
    'Type,Authors,Year,Title,Journal,Volume,Issue,Pages,Publisher,Editors,DOI,URL',
    'journal,"Smith, John A.; Doe, Jane B.",2024,"Effects of structured outlining on academic clarity","Journal of Academic Writing",14,2,45-67,,,https://doi.org/10.1234/example,',
    'book,"Brown, Claire",2022,"Research Methods for Graduate Writers",,,,,Oxford University Press,,,',
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Formattix_References_Template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


const MINOR_WORDS = new Set([
  'a', 'an', 'the', 'and', 'as', 'at', 'but', 'by', 'for', 'if', 'in',
  'nor', 'of', 'on', 'or', 'per', 'so', 'to', 'up', 'via', 'yet',
]);

const KNOWN_PROPER_NOUNS = new Set([
  'american', 'america', 'english', 'french', 'german', 'spanish', 'chinese',
  'japanese', 'indian', 'british', 'european', 'african', 'asian', 'latin',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'june', 'july', 'august',
  'september', 'october', 'november', 'december', 'earth', 'internet',
  'shakespeare', 'freud', 'freudian', 'marx', 'marxist', 'darwin', 'darwinian',
  'einstein', 'kant', 'plato', 'aristotle', 'newton', 'harvard', 'oxford',
  'cambridge', 'stanford', 'yale', 'united', 'states', 'kingdom', 'nations',
  'apa', 'mla', 'covid', 'dna', 'rna', 'gdp', 'nato', 'unesco', 'who', 'fda',
]);

function isAcronym(word: string): boolean {
  const letters = word.replace(/[^A-Za-z]/g, '');
  return letters.length >= 2 && letters === letters.toUpperCase();
}

function capitalizeWord(word: string): string {
  const match = word.match(/^([^A-Za-z]*)([A-Za-z])(.*)$/);
  if (!match) return word;
  return `${match[1]}${match[2].toUpperCase()}${match[3]}`;
}

const MLA_PREPOSITIONS = new Set([
  'about', 'above', 'across', 'after', 'against', 'along', 'among', 'around',
  'before', 'behind', 'below', 'beneath', 'beside', 'between', 'beyond',
  'during', 'except', 'from', 'inside', 'into', 'like', 'near', 'onto',
  'outside', 'over', 'past', 'since', 'through', 'throughout', 'till',
  'toward', 'towards', 'under', 'underneath', 'until', 'upon', 'with',
  'within', 'without',
]);

/**
 * Converts text to APA 7 or MLA 9 Title Case.
 * - APA 7: capitalizes words of 4+ letters (and first/last/after colon or dash).
 * - MLA 9: lowercases articles, coordinating conjunctions, and prepositions of any length
 *   (unless first/last word or following a colon/em-dash/question/exclamation/period).
 * Preserves ALL-CAPS acronyms.
 */
export function toTitleCase(input: string, style: 'apa7' | 'mla9' = 'apa7'): string {
  if (!input.trim()) return input;
  // Split around whitespace and em/en dashes while keeping delimiters so "Title—Subtitle" capitalizes Subtitle.
  const tokens = input.split(/(\s+|[—–])/);
  const wordIndices: number[] = [];
  tokens.forEach((tok, idx) => {
    if (tok.trim() && !/^[—–]$/.test(tok)) wordIndices.push(idx);
  });

  let capitalizeNext = true;

  return tokens
    .map((tok, idx) => {
      if (!tok.trim()) return tok;
      if (/^[—–]$/.test(tok)) {
        capitalizeNext = true;
        return tok;
      }
      const isFirst = idx === wordIndices[0];
      const isLast = idx === wordIndices[wordIndices.length - 1];

      const subParts = tok.split('-');
      const transformed = subParts
        .map((part, pIdx) => {
          if (isAcronym(part)) return part;
          const clean = part.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '').toLowerCase();
          if (!clean) return part;

          const isSubLast = pIdx === subParts.length - 1;
          const forceCap =
            ((capitalizeNext || isFirst) && pIdx === 0) ||
            (isLast && isSubLast) ||
            (style === 'apa7' && pIdx > 0);
          if (forceCap) {
            return capitalizeWord(part.toLowerCase());
          }
          if (style === 'mla9' && (MINOR_WORDS.has(clean) || MLA_PREPOSITIONS.has(clean))) {
            return part.toLowerCase();
          }
          if (style === 'apa7' && clean.length < 4 && MINOR_WORDS.has(clean)) {
            return part.toLowerCase();
          }
          return capitalizeWord(part.toLowerCase());
        })
        .join('-');

      capitalizeNext = /[:.?!—–]$/.test(tok.trim());
      return transformed;
    })
    .join('');
}

/**
 * Converts text to APA 7 sentence case for article/book/chapter titles.
 * Preserves ALL-CAPS acronyms, pronoun "I", first word after colon/em-dash/question/exclamation,
 * and common proper nouns. Returns flag indicating whether a human should verify proper nouns.
 */
export function toSentenceCase(input: string): { text: string; needsProperNounCheck: boolean } {
  if (!input.trim()) return { text: input, needsProperNounCheck: false };

  const tokens = input.split(/(\s+|[—–])/);
  let capitalizeNext = true;
  let lowercasedInteriorCapital = false;

  const output = tokens
    .map((tok) => {
      if (!tok.trim()) return tok;
      if (/^[—–]$/.test(tok)) {
        capitalizeNext = true;
        return tok;
      }

      const subParts = tok.split('-');
      const transformed = subParts
        .map((part, pIdx) => {
          if (isAcronym(part)) return part;
          const stripped = part.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
          if (!stripped) return part;
          const lower = stripped.toLowerCase();

          if (capitalizeNext) {
            capitalizeNext = false;
            return capitalizeWord(part.toLowerCase());
          }

          if (stripped === 'I') {
            return part;
          }

          if (KNOWN_PROPER_NOUNS.has(lower)) {
            return capitalizeWord(part.toLowerCase());
          }

          // Track if an originally capitalized non-initial word is being lowercased
          if (pIdx === 0 && /^[A-Z][a-z]+/.test(stripped)) {
            lowercasedInteriorCapital = true;
          }

          return part.toLowerCase();
        })
        .join('-');

      if (/[:?!—–]$/.test(tok.trim())) {
        capitalizeNext = true;
      }
      return transformed;
    })
    .join('');

  return { text: output, needsProperNounCheck: lowercasedInteriorCapital };
}

export function normalizeWhitespace(input: string): string {
  // Preserve spaced ellipses (". . .") used in APA/MLA quotations
  const ellipsisTokens: string[] = [];
  const protectedText = input.replace(/(?:\.\s+){2}\./g, (match) => {
    const token = `__FORMATTIX_ELLIPSIS_${ellipsisTokens.length}__`;
    ellipsisTokens.push(match.replace(/\s+/g, ' '));
    return token;
  });
  let normalized = protectedText
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;:?!])/g, '$1');
  ellipsisTokens.forEach((orig, idx) => {
    normalized = normalized.replace(`__FORMATTIX_ELLIPSIS_${idx}__`, orig);
  });
  return normalized;
}

export function applySmartQuotes(input: string): string {
  return input
    .replace(/(^|[\s([{"'])"/g, '$1\u201C')
    .replace(/"/g, '\u201D')
    .replace(/(^|[\s([{"'])'/g, '$1\u2018')
    .replace(/'/g, '\u2019');
}

export function stripLeadingArticle(text: string): string {
  return text.replace(/^(the|a|an)\s+/i, '').trim();
}

export function extractPrimaryLastName(authorField: string): string {
  const clean = authorField.trim();
  if (!clean) return 'Author';
  if (/^\[.*\]$/.test(clean)) return '[Last Name]';
  if (clean.includes(',')) {
    return clean.split(',')[0].trim();
  }
  const parts = clean.split(/\s+/);
  return parts[parts.length - 1] || 'Author';
}

export function formatShortTitle(title: string, maxChars = 50): string {
  const trimmed = title.trim().replace(/^running\s+head\s*:\s*/i, '').trim();
  if (/^\[.*\]$/.test(trimmed)) return trimmed.toUpperCase();
  const cleaned = trimmed.replace(/[^\w\s:'\-]/g, '').toUpperCase();
  if (cleaned.length <= maxChars) return cleaned;
  const cut = cleaned.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 15 ? cut.slice(0, lastSpace) : cut).trim();
}

export function formatDateForStyle(isoOrRaw: string, style: 'apa7' | 'mla9'): string {
  const raw = isoOrRaw.trim();
  if (!raw) return '';

  const monthsLong = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const monthsMla = [
    'Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June',
    'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.',
  ];

  // Parse YYYY-MM-DD directly to avoid UTC-to-local off-by-one day shifts
  const isoDateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let day: number;
  let monthIdx: number;
  let year: number;
  if (isoDateOnly) {
    year = Number.parseInt(isoDateOnly[1], 10);
    monthIdx = Number.parseInt(isoDateOnly[2], 10) - 1;
    day = Number.parseInt(isoDateOnly[3], 10);
    if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return raw;
  } else {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    day = parsed.getDate();
    monthIdx = parsed.getMonth();
    year = parsed.getFullYear();
  }

  if (style === 'mla9') {
    return `${day} ${monthsMla[monthIdx]} ${year}`;
  }
  return `${monthsLong[monthIdx]} ${day}, ${year}`;
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

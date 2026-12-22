import type {
  CitationRecord,
  CustomStyleProfile,
  DocumentBlock,
  PaperMode,
  PublicationType,
  StyleId,
  TemplateMetadata,
} from '../types/document';
import { createId } from './caseUtils';

export interface TemplateSectionFlags {
  includeAbstract: boolean;
  includeAuthorNote: boolean;
  includeMlaCoverPage: boolean;
  includeLiteratureReview: boolean;
  includeMethod: boolean;
  includeResults: boolean;
  includeDiscussion: boolean;
  includeConclusion: boolean;
  includeHeadingShowcase: boolean;
  includeBlockQuote: boolean;
  includeTablePlaceholder: boolean;
  includeFigurePlaceholder: boolean;
  includeAppendix: boolean;
  includeReferences: boolean;
}

export function getDefaultSectionFlags(
  style: StyleId,
  pubType: PublicationType
): TemplateSectionFlags {
  const isPro =
    pubType === 'research_article' ||
    pubType === 'book_chapter' ||
    pubType === 'conference_paper';
  const isThesis = pubType === 'thesis' || pubType === 'dissertation';

  return {
    includeAbstract: style === 'apa7' && (isPro || isThesis),
    includeAuthorNote: style === 'apa7' && isPro,
    includeMlaCoverPage: style === 'mla9' && isThesis,
    includeLiteratureReview: true,
    includeMethod: isPro || isThesis || pubType === 'project_report',
    includeResults: isPro || isThesis || pubType === 'project_report',
    includeDiscussion: isPro || isThesis,
    includeConclusion: true,
    includeHeadingShowcase: false,
    includeBlockQuote: true,
    includeTablePlaceholder: true,
    includeFigurePlaceholder: isPro || isThesis,
    includeAppendix: isThesis,
    includeReferences: true,
  };
}

export function buildPlaceholderMetadata(
  style: StyleId,
  pubType: PublicationType,
  mode: PaperMode,
  sections: TemplateSectionFlags,
  overrides: Partial<TemplateMetadata>
): TemplateMetadata {
  const isThesis = pubType === 'thesis' || pubType === 'dissertation';
  const isPro = style === 'apa7' && mode === 'professional';
  const degreeDefault =
    pubType === 'dissertation'
      ? '[Doctor of Philosophy]'
      : pubType === 'thesis'
      ? '[Master of Science / Arts]'
      : '';

  const fallbackDate = style === 'mla9' ? '[Day Month Year]' : '[Month Day, Year]';

  return {
    publicationType: pubType,
    title:
      overrides.title?.trim() ||
      (style === 'apa7'
        ? '[Title of Your Manuscript in Title Case]'
        : '[Title of Your Paper in Title Case]'),
    runningHead: overrides.runningHead?.trim() || (isPro ? '[SHORTENED TITLE ≤ 50 CHARS]' : ''),
    author: overrides.author?.trim() || '[Author Full Name]',
    coAuthors: overrides.coAuthors?.trim() || '',
    affiliation:
      overrides.affiliation?.trim() || '[Department Name, Institution Name]',
    department: overrides.department?.trim() || '[Department Name]',
    degreeProgram: isThesis
      ? overrides.degreeProgram?.trim() || degreeDefault
      : '',
    course:
      !isPro && !isThesis
        ? overrides.course?.trim() || '[Course Number: Course Name]'
        : overrides.course?.trim() || '',
    instructor: isThesis
      ? overrides.instructor?.trim() || '[Supervisor / Advisor Name]'
      : !isPro
      ? overrides.instructor?.trim() || '[Instructor Full Name]'
      : '',
    date: overrides.date?.trim() || fallbackDate,
    authorNote:
      sections.includeAuthorNote && isPro
        ? overrides.authorNote?.trim() ||
          [
            '[First Author Name] https://orcid.org/0000-0000-0000-0000',
            '[Second paragraph (if applicable): Note any changes in affiliation or author death since the study was conducted.]',
            '[Third paragraph: Disclose study registration, data sharing, funding sources, or conflicts of interest, or write “We have no conflicts of interest to disclose.”]',
            'Correspondence concerning this article should be addressed to [Author Name, Department, Institution, Street Address, City, State ZIP, Country. Email: name@institution.edu]',
          ].join('\n')
        : '',
    abstract:
      sections.includeAbstract && style === 'apa7'
        ? overrides.abstract?.trim() ||
          '[Write a concise single-paragraph summary of 150–250 words without first-line indentation. State your research problem, participants or scope, method, key findings, and primary conclusion or implication. Keep the entire paragraph double-spaced.]'
        : '',
    keywords:
      sections.includeAbstract && style === 'apa7'
        ? overrides.keywords?.trim() || '[keyword one, keyword two, keyword three, keyword four]'
        : '',
    includeAbstract: sections.includeAbstract && style === 'apa7',
    includeMlaCoverPage: sections.includeMlaCoverPage && style === 'mla9',
    mlaRepeatedAuthorDash: true,
    includeSampleContent: true,
  };
}

export function buildPlaceholderTemplate(
  style: StyleId,
  pubType: PublicationType,
  sections: TemplateSectionFlags,
  customStyle?: CustomStyleProfile
): { blocks: DocumentBlock[]; citations: CitationRecord[] } {
  const isApa = customStyle ? customStyle.citationSystem !== 'mla9' : style === 'apa7';
  const isNumbered = customStyle?.citationSystem === 'numbered';
  const blocks: DocumentBlock[] = [];

  const spacingNote = customStyle
    ? customStyle.lineSpacing === 1
      ? 'single-space all lines'
      : customStyle.lineSpacing === 2
      ? 'double-space all lines'
      : `use ${customStyle.lineSpacing}× line spacing`
    : 'double-space all lines';
  const indentNote = customStyle
    ? customStyle.firstLineIndentIn > 0
      ? `indent the first line ${customStyle.firstLineIndentIn} in`
      : 'use no first-line indentation'
    : 'indent the first line 0.5 in';
  const alignNote = customStyle
    ? customStyle.alignment === 'justify'
      ? 'justify body text'
      : 'align text flush left (ragged right)'
    : 'align text flush left (ragged right)';
  const citeNote = isNumbered
    ? 'Cite sources sequentially in brackets like [1]'
    : isApa
    ? 'Cite a source in parentheses like (Author, Year, p. #) or narratively as Author (Year)'
    : 'Cite sources in parentheses with no comma like (Author #)';

  const openingText = customStyle
    ? `[Opening paragraph: Replace this placeholder with your introduction. ${indentNote.charAt(0).toUpperCase() + indentNote.slice(1)}, ${spacingNote}, ${alignNote}, and place one space after periods. ${citeNote}.]`
    : isApa
    ? '[Opening paragraph: Replace this placeholder with your introduction. Note that APA 7th edition does NOT use an “Introduction” heading—begin directly beneath your repeated bold centered title. Indent the first line 0.5 in, double-space all lines, align text flush left (ragged right), and place one space after periods. Cite a source in parentheses like (Author, Year, p. #) or narratively as Author (Year).]'
    : '[Opening paragraph: Replace this placeholder with your introduction directly beneath your centered plain-text title. Indent the first line 0.5 in, double-space every line with no extra blank lines between paragraphs, align text flush left (ragged right), and place one space after periods. Cite sources in parentheses with no comma like (Author #).]';

  // Opening body paragraph — per APA 7, do NOT put an "Introduction" Level 1 heading right below the repeated bold title.
  blocks.push({
    id: createId('tpl'),
    type: 'paragraph',
    runs: [{ text: openingText }],
  });

  if (sections.includeLiteratureReview) {
    blocks.push({
      id: createId('tpl'),
      type: 'heading1',
      runs: [{ text: isApa ? 'Literature Review' : 'Background and Critical Context' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: customStyle
            ? `[Synthesize prior peer-reviewed studies and theoretical frameworks relevant to your research question. Notice this Level 1 heading is ${customStyle.numberedHeadings ? 'numbered, flush left, bold' : isApa ? 'centered, bold' : 'flush left, bold'}, and in Title Case.]`
            : isApa
            ? '[Synthesize prior peer-reviewed studies and theoretical frameworks relevant to your research question. Notice this Level 1 heading is centered, bold, and in Title Case. Keep every paragraph double-spaced with a 0.5 in first-line indent.]'
            : '[Synthesize existing scholarship, primary texts, and critical debates relevant to your thesis. This top-level heading is flush left, bold, and in Title Case—keep heading styles consistent throughout your document.]',
        },
      ],
    });
  }

  if (sections.includeBlockQuote) {
    blocks.push({
      id: createId('tpl'),
      type: 'blockquote',
      runs: [
        {
          text: isApa
            ? '[Block quotation placeholder — use this format for direct quotations of 40 words or more. Indent the entire block 0.5 in from the left margin, keep it double-spaced, and do NOT enclose it in quotation marks. Place the closing period BEFORE the parenthetical citation. (Author, Year, p. #)]'
            : '[Block quotation placeholder — use this format for prose quotations exceeding four lines (or poetry exceeding three lines). Indent the entire block 0.5 in from the left margin, keep it double-spaced, and do NOT enclose it in quotation marks. Place the closing period BEFORE the parenthetical citation. (Author #)]',
        },
      ],
    });
  }

  if (sections.includeMethod) {
    blocks.push({
      id: createId('tpl'),
      type: 'heading1',
      runs: [{ text: pubType === 'project_report' ? 'Project Approach' : 'Method' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'heading2',
      runs: [{ text: isApa ? 'Participants or Data Sources' : 'Research Design and Sources' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: isApa
            ? '[Describe participants, sampling criteria, materials, or archival datasets. Notice this Level 2 heading is flush left, bold, and Title Case. If using subsections, advance sequentially without skipping levels.]'
            : '[Describe your methodology, materials, archive, or analytical framework. Notice this Level 2 heading is flush left, italic, and Title Case.]',
        },
      ],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'heading3',
      runs: [{ text: 'Procedure' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: isApa
            ? '[Outline each step of data collection and analysis. This Level 3 heading is flush left, bold italic, and Title Case.]'
            : '[Outline each phase of your investigation and analysis. Keep spacing uniform double-spaced with 0 pt before and after paragraphs.]',
        },
      ],
    });
  }

  if (sections.includeResults) {
    blocks.push({
      id: createId('tpl'),
      type: 'heading1',
      runs: [{ text: pubType === 'project_report' ? 'Key Outcomes' : 'Results' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: isApa
            ? '[Report findings objectively, referencing every table or figure by number in the prose (e.g., “as shown in Table 1”). For numbers 10 and above, use numerals; spell out zero through nine unless reporting exact units, scores, or statistics.]'
            : '[Present your observations and evidence clearly, referring to tables or figures by number in prose (e.g., “see Table 1”). Spell out numbers writable in one or two words and use numerals for measurements, dates, or complex figures.]',
        },
      ],
    });
  }

  if (sections.includeTablePlaceholder) {
    blocks.push({
      id: createId('tpl'),
      type: 'tableCaption',
      runs: [
        {
          text: isApa
            ? 'Table 1 Descriptive Title of Table in Italic Title Case'
            : 'Table 1. Descriptive Title of Table',
        },
      ],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'table',
      runs: [],
      table: {
        rows: [
          [
            { runs: [{ text: '[Column 1]', bold: true }], align: 'left' },
            { runs: [{ text: '[Column 2]', bold: true }], align: 'center' },
            { runs: [{ text: '[Column 3]', bold: true }], align: 'center' },
            { runs: [{ text: '[Column 4]', bold: true }], align: 'right' },
          ],
          [
            { runs: [{ text: '[Row Label 1]' }], align: 'left' },
            { runs: [{ text: '[00.0]' }], align: 'center' },
            { runs: [{ text: '[00.0]' }], align: 'center' },
            { runs: [{ text: '[00.0]' }], align: 'right' },
          ],
          [
            { runs: [{ text: '[Row Label 2]' }], align: 'left' },
            { runs: [{ text: '[00.0]' }], align: 'center' },
            { runs: [{ text: '[00.0]' }], align: 'center' },
            { runs: [{ text: '[00.0]' }], align: 'right' },
          ],
        ],
      },
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: isApa
        ? [
            { text: 'Note.', italic: true },
            {
              text: ' [Optional APA 7 table note: Explain abbreviations, units, or copyright attribution here. Keep horizontal borders only—no vertical grid lines.]',
            },
          ]
        : [
            {
              text: 'Source: [Provide author/title/page or institution if adapted from another work; otherwise write “Author’s compilation.”]',
            },
          ],
    });
  }

  if (sections.includeFigurePlaceholder) {
    if (isApa) {
      blocks.push({
        id: createId('tpl'),
        type: 'figureCaption',
        runs: [{ text: 'Figure 1 Descriptive Title of Figure in Italic Title Case' }],
      });
      blocks.push({
        id: createId('tpl'),
        type: 'paragraph',
        runs: [
          {
            text: '[Insert your high-resolution image, chart, or diagram centered here.]',
            italic: true,
          },
        ],
      });
      blocks.push({
        id: createId('tpl'),
        type: 'paragraph',
        runs: [
          { text: 'Note.', italic: true },
          {
            text: ' [Optional APA 7 figure note: Spell out “Figure” (never “Fig.”). Define symbols, scale bars, or source credit here.]',
          },
        ],
      });
    } else {
      blocks.push({
        id: createId('tpl'),
        type: 'paragraph',
        runs: [
          {
            text: '[Insert your image, chart, or diagram centered here — MLA 9 places “Fig. 1.” directly BELOW the visual.]',
            italic: true,
          },
        ],
      });
      blocks.push({
        id: createId('tpl'),
        type: 'figureCaption',
        runs: [
          {
            text: 'Fig. 1. [Brief caption describing the figure and full source credit if not listed in Works Cited.]',
          },
        ],
      });
    }
  }

  if (sections.includeDiscussion) {
    blocks.push({
      id: createId('tpl'),
      type: 'heading1',
      runs: [{ text: isApa ? 'Discussion' : 'Analysis and Interpretation' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: '[Interpret your findings, compare them against earlier literature, acknowledge limitations, and propose practical or theoretical implications.]',
        },
      ],
    });
  }

  if (sections.includeConclusion) {
    blocks.push({
      id: createId('tpl'),
      type: 'heading1',
      runs: [{ text: 'Conclusion' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: '[Summarize the central argument or contribution, revisit your thesis without simply repeating it word-for-word, and close with recommendations for future work.]',
        },
      ],
    });
  }

  if (sections.includeHeadingShowcase) {
    blocks.push({
      id: createId('tpl'),
      type: 'heading1',
      runs: [{ text: 'Level 1 Heading Example' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: isApa
            ? '[APA 7 Level 1: Centered, Bold, Title Case. Text starts on a new indented line.]'
            : '[MLA 9 Level 1: Flush Left, Bold, Title Case.]',
        },
      ],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'heading2',
      runs: [{ text: 'Level 2 Heading Example' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: isApa
            ? '[APA 7 Level 2: Flush Left, Bold, Title Case. Text starts on a new indented line.]'
            : '[MLA 9 Level 2: Flush Left, Italic, Title Case.]',
        },
      ],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'heading3',
      runs: [{ text: 'Level 3 Heading Example' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: isApa
            ? '[APA 7 Level 3: Flush Left, Bold Italic, Title Case. Text starts on a new indented line.]'
            : '[MLA 9 Level 3: Centered, Bold, Title Case.]',
        },
      ],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'heading4',
      runs: [{ text: 'Level 4 Heading Example' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: isApa
            ? '[APA 7 Level 4 is indented 0.5 in, bold, Title Case, ending with a period, and body text continues immediately on this line.]'
            : '[MLA 9 Level 4: Centered, Italic, Title Case.]',
        },
      ],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'heading5',
      runs: [{ text: 'Level 5 Heading Example' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: isApa
            ? '[APA 7 Level 5 is indented 0.5 in, bold italic, Title Case, ending with a period, and body text continues immediately on this line.]'
            : '[MLA 9 Level 5: Flush Left, Underlined, Title Case.]',
        },
      ],
    });
  }

  if (sections.includeAppendix) {
    blocks.push({
      id: createId('tpl'),
      type: 'heading1',
      runs: [{ text: 'Appendix' }],
    });
    blocks.push({
      id: createId('tpl'),
      type: 'paragraph',
      runs: [
        {
          text: isApa
            ? '[Place supplementary instruments, questionnaires, raw tables, or supporting documentation here. Per APA 7th edition (Section 2.17), appendices automatically start on a new page AFTER the References section. Use “Appendix” for one appendix, or label multiple appendices “Appendix A”, “Appendix B”, etc.]'
            : '[Place supplementary instruments, questionnaires, raw tables, or supporting documentation here. Starts on a new page automatically in the exported .docx. Label multiple appendices as Appendix A, Appendix B, etc.]',
        },
      ],
    });
  }

  const citations: CitationRecord[] = sections.includeReferences
    ? [
        {
          id: createId('ref'),
          type: 'journal',
          sourceStyle: style,
          rawText: '',
          authors: [
            { lastName: '[AuthorLastName]', firstName: 'First', middleInitial: 'M.', raw: '[AuthorLastName], First M.', isInitialOnly: false },
          ],
          year: '2026',
          title: isApa
            ? '[Journal article title in sentence case]'
            : '[Journal Article Title in Title Case]',
          containerTitle: '[Journal Title]',
          volume: '[Vol]',
          issue: '[Issue]',
          pages: '[pp–pp]',
          doi: 'https://doi.org/10.xxxx/placeholder',
          confidence: 'high',
          notes: [],
        },
        {
          id: createId('ref'),
          type: 'book',
          sourceStyle: style,
          rawText: '',
          authors: [
            { lastName: '[BookAuthorLastName]', firstName: 'First', raw: '[BookAuthorLastName], First', isInitialOnly: false },
            { lastName: '[CoAuthorLastName]', firstName: 'Second', raw: '[CoAuthorLastName], Second', isInitialOnly: false },
          ],
          year: '2025',
          title: '[Book title placeholder]',
          containerTitle: '',
          publisher: '[Publisher Name]',
          confidence: 'high',
          notes: [],
        },
        {
          id: createId('ref'),
          type: 'website',
          sourceStyle: style,
          rawText: '',
          authors: [
            { lastName: '[WebAuthorOrOrg]', firstName: 'First', raw: '[WebAuthorOrOrg], First', isInitialOnly: false },
          ],
          year: '2026',
          monthDay: style === 'mla9' ? '15 May' : 'May 15',
          title: '[Web page or online article title placeholder]',
          containerTitle: '[Website Name]',
          url: 'https://www.example.org/resource',
          accessDate: style === 'mla9' ? '[Day Mon. Year]' : undefined,
          confidence: 'high',
          notes: [],
        },
      ]
    : [];

  return { blocks, citations };
}

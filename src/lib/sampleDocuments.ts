import type {
  CitationRecord,
  DocumentBlock,
  PaperMode,
  ParsedDocxResult,
  StyleId,
  TemplateMetadata,
} from '../types/document';
import { createId } from './caseUtils';
import { detectAndConvertInTextCitations, parseReferenceEntry } from './citationEngine';
import { auditFiguresAndTables, buildChangeSummary } from './docxParser';

export function getDefaultMetadata(style: StyleId, mode: PaperMode): TemplateMetadata {
  if (style === 'apa7' && mode === 'professional') {
    return {
      title: 'Sleep Duration, Cognitive Load, and Academic Writing Performance in Graduate Cohorts',
      runningHead: 'SLEEP DURATION AND ACADEMIC WRITING',
      author: 'Dr. Elena M. Vance',
      coAuthors: 'Dr. Marcus H. Chen',
      affiliation: 'Department of Educational Psychology, Northbridge University',
      department: 'Department of Educational Psychology',
      course: '',
      instructor: '',
      date: 'December 21, 2026',
      authorNote: 'Elena M. Vance https://orcid.org/0000-0002-1825-0097. Correspondence concerning this article should be addressed to Elena M. Vance, Department of Educational Psychology, Northbridge University. Email: e.vance@northbridge.edu',
      abstract: 'This manuscript examines the relationship between nightly sleep duration, self-reported cognitive load, and structured academic writing quality among graduate researchers. Using a longitudinal diary design over 12 weeks, results indicate that consistent sleep exceeding 7 hours predicts clearer argumentation and fewer structural revisions across draft cycles. Implications for graduate writing support programs are discussed.',
      keywords: 'sleep duration, cognitive load, academic writing, graduate research, revision quality',
      includeAbstract: true,
      includeMlaCoverPage: false,
      mlaRepeatedAuthorDash: true,
      includeSampleContent: true,
    };
  }

  if (style === 'apa7') {
    return {
      title: 'Effects of Structured Outlining on Undergraduate Research Paper Quality',
      runningHead: 'EFFECTS OF STRUCTURED OUTLINING',
      author: 'Aisha R. Patel',
      coAuthors: '',
      affiliation: 'Department of Psychology, Oakridge State University',
      department: 'Department of Psychology',
      course: 'PSYC 304: Research Methods in Psychology',
      instructor: 'Dr. Thomas K. Holloway',
      date: 'December 21, 2026',
      authorNote: '',
      abstract: 'This paper explores whether guided outlining prior to drafting improves organization, source synthesis, and overall clarity in undergraduate term papers. Students who drafted hierarchical outlines scored higher on coherence and citation accuracy than peers who began with freewriting.',
      keywords: 'academic writing, outlining, undergraduate research, citation accuracy',
      includeAbstract: false,
      includeMlaCoverPage: false,
      mlaRepeatedAuthorDash: true,
      includeSampleContent: true,
    };
  }

  return {
    title: 'Memory and Civic Architecture in Contemporary Urban Fiction',
    runningHead: '',
    author: 'Jordan T. Morales',
    coAuthors: '',
    affiliation: 'Westfield College',
    department: 'Department of English Literature',
    course: 'ENGL 212: Modern Narrative & Culture',
    instructor: 'Professor Hannah L. Brooks',
    date: '21 Dec. 2026',
    authorNote: '',
    abstract: '',
    keywords: '',
    includeAbstract: false,
    includeMlaCoverPage: false,
    mlaRepeatedAuthorDash: true,
    includeSampleContent: true,
  };
}

export function buildTemplateBlocks(
  style: StyleId,
  mode: PaperMode,
  meta: TemplateMetadata
): { blocks: DocumentBlock[]; citations: CitationRecord[] } {
  const blocks: DocumentBlock[] = [];
  const includeSample = meta.includeSampleContent;

  if (includeSample) {
    blocks.push({
      id: createId('blk'),
      type: 'paragraph',
      runs: [
        {
          text:
            style === 'apa7'
              ? 'Academic writing relies on consistent structural conventions so readers can quickly locate claims, evidence, and source attribution. Previous research highlights that clear formatting reduces extraneous cognitive effort and strengthens perceived credibility (Walker, 2022, p. 118).'
              : 'Academic writing relies on consistent structural conventions so readers can quickly locate claims, evidence, and source attribution. Previous research highlights that clear formatting reduces extraneous cognitive effort and strengthens perceived credibility (Walker 118).',
        },
      ],
    });

    blocks.push({
      id: createId('blk'),
      type: 'heading1',
      runs: [{ text: style === 'apa7' ? 'Literature Review' : 'Background and Critical Context' }],
    });

    blocks.push({
      id: createId('blk'),
      type: 'paragraph',
      runs: [
        {
          text:
            style === 'apa7'
              ? 'Use this section to synthesize key findings from peer-reviewed articles, monographs, and institutional reports. For longer quotations of 40 words or more, format the excerpt as a free-standing block quotation indented 0.5 inches from the left margin without quotation marks.'
              : 'Use this section to synthesize key findings from peer-reviewed articles, monographs, and critical essays. For prose quotations exceeding four lines, format the excerpt as a free-standing block quotation indented half an inch from the left margin without quotation marks.',
        },
      ],
    });

    blocks.push({
      id: createId('blk'),
      type: 'blockquote',
      runs: [
        {
          text:
            style === 'apa7'
              ? 'Writers who separate formatting decisions from drafting decisions consistently produce stronger analytical prose, because structural templates protect working memory for reasoning, counterargument evaluation, and precise synthesis of evidence across multiple scholarly sources during extended revision sessions. (Walker & Rivera, 2023, p. 42)'
              : 'Writers who separate formatting decisions from drafting decisions consistently produce stronger analytical prose, because structural templates protect working memory for reasoning, counterargument evaluation, and precise synthesis of evidence across multiple scholarly sources during extended revision sessions. (Walker and Rivera 42)',
        },
      ],
    });

    blocks.push({
      id: createId('blk'),
      type: 'heading2',
      runs: [{ text: style === 'apa7' ? (mode === 'professional' ? 'Method' : 'Key Findings') : 'Primary Analysis' }],
    });

    blocks.push({
      id: createId('blk'),
      type: 'paragraph',
      runs: [
        {
          text: 'Replace this sample paragraph with your own analysis. Headings follow an ascending hierarchy so subsections stay clear without decorative borders or oversized font sizes.',
        },
      ],
    });

    blocks.push({
      id: createId('blk'),
      type: 'tableCaption',
      runs: [
        {
          text:
            style === 'apa7'
              ? 'Table 1 Summary of Sample Writing Metrics Across Draft Stages'
              : 'Table 1. Summary of Sample Writing Metrics Across Draft Stages',
        },
      ],
    });

    blocks.push({
      id: createId('tbl'),
      type: 'table',
      runs: [],
      table: {
        rows: [
          [
            { runs: [{ text: 'Draft Stage', bold: true }], align: 'left' },
            { runs: [{ text: 'Word Count', bold: true }], align: 'center' },
            { runs: [{ text: 'Citations Checked', bold: true }], align: 'center' },
            { runs: [{ text: 'Revision Score', bold: true }], align: 'right' },
          ],
          [
            { runs: [{ text: 'Initial Outline' }], align: 'left' },
            { runs: [{ text: '420' }], align: 'center' },
            { runs: [{ text: '4' }], align: 'center' },
            { runs: [{ text: '3.2' }], align: 'right' },
          ],
          [
            { runs: [{ text: 'Complete Draft' }], align: 'left' },
            { runs: [{ text: '1,850' }], align: 'center' },
            { runs: [{ text: '11' }], align: 'center' },
            { runs: [{ text: '4.1' }], align: 'right' },
          ],
          [
            { runs: [{ text: 'Final Manuscript' }], align: 'left' },
            { runs: [{ text: '2,120' }], align: 'center' },
            { runs: [{ text: '14' }], align: 'center' },
            { runs: [{ text: '4.7' }], align: 'right' },
          ],
        ],
      },
    });

    if (style === 'apa7') {
      blocks.push({
        id: createId('blk'),
        type: 'heading3',
        runs: [{ text: 'Implications for Writers' }],
      });
      blocks.push({
        id: createId('blk'),
        type: 'paragraph',
        runs: [
          {
            text: 'Conclude your argument by connecting your findings back to your thesis statement, noting any limitations, and suggesting directions for future inquiry.',
          },
        ],
      });
    }
  } else {
    blocks.push({
      id: createId('blk'),
      type: 'paragraph',
      runs: [{ text: 'Begin your opening paragraph here. Double-spaced lines and a 0.5-inch first-line indent are already configured.' }],
    });
    blocks.push({
      id: createId('blk'),
      type: 'heading1',
      runs: [{ text: 'Main Section Heading' }],
    });
    blocks.push({
      id: createId('blk'),
      type: 'paragraph',
      runs: [{ text: 'Add your main argument, evidence, and analysis under this heading.' }],
    });
  }

  const sampleCitations: CitationRecord[] = [
    {
      id: createId('ref'),
      type: 'journal',
      sourceStyle: style,
      rawText: '',
      authors: [{ lastName: 'Walker', firstName: 'Claire', middleInitial: 'M.', raw: 'Walker, Claire M.', isInitialOnly: false }],
      year: '2022',
      title: 'Cognitive fluency and structural conventions in scholarly drafting',
      containerTitle: 'Journal of Academic Writing',
      volume: '12',
      issue: '2',
      pages: '112–134',
      doi: 'https://doi.org/10.18552/joaw.v12i2.801',
      confidence: 'high',
      notes: [],
    },
    {
      id: createId('ref'),
      type: 'book',
      sourceStyle: style,
      rawText: '',
      authors: [
        { lastName: 'Walker', firstName: 'Claire', middleInitial: 'M.', raw: 'Walker, Claire M.', isInitialOnly: false },
        { lastName: 'Rivera', firstName: 'Daniel', raw: 'Rivera, Daniel', isInitialOnly: false },
      ],
      year: '2023',
      title: 'Designing clear research manuscripts',
      containerTitle: '',
      publisher: 'Oxford University Press',
      confidence: 'high',
      notes: [],
    },
    {
      id: createId('ref'),
      type: 'journal',
      sourceStyle: style,
      rawText: '',
      authors: [
        { lastName: 'Bennett', firstName: 'Samuel', raw: 'Bennett, Samuel', isInitialOnly: false },
        { lastName: 'Okafor', firstName: 'Nadia', raw: 'Okafor, Nadia', isInitialOnly: false },
        { lastName: 'Kim', firstName: 'Jisoo', raw: 'Kim, Jisoo', isInitialOnly: false },
      ],
      year: '2021',
      title: 'Citation accuracy across student and graduate cohorts',
      containerTitle: 'Composition Studies',
      volume: '49',
      issue: '1',
      pages: '64–82',
      confidence: 'high',
      notes: [],
    },
  ];

  return { blocks, citations: sampleCitations };
}

/**
 * Loads a realistic sample manuscript containing intentional APA 7 style quirks,
 * a table, a figure caption, and references so users can test Part 2 immediately.
 */
export function createSampleUploadResult(targetStyle: StyleId): ParsedDocxResult {
  const blocks: DocumentBlock[] = [
    {
      id: createId('blk'),
      type: 'title',
      originalType: 'title',
      runs: [{ text: 'Digital Note-Taking Strategies and Retention in University Seminars' }],
    },
    {
      id: createId('blk'),
      type: 'abstractHeading',
      originalType: 'abstractHeading',
      runs: [{ text: 'Abstract' }],
    },
    {
      id: createId('blk'),
      type: 'abstractBody',
      originalType: 'abstractBody',
      runs: [
        {
          text: 'This study compares structured outline note-taking with unstructured verbatim transcription among 84 university students across two seminar courses. Findings suggest that active synthesis during lectures improves recall on delayed essay exams and strengthens source integration.',
        },
      ],
    },
    {
      id: createId('blk'),
      type: 'heading1',
      originalType: 'heading1',
      runs: [{ text: 'Introduction' }],
    },
    {
      id: createId('blk'),
      type: 'paragraph',
      originalType: 'paragraph',
      runs: [
        {
          text: 'University students increasingly rely on digital devices to capture lecture material. However, recent studies question whether verbatim typing supports deeper comprehension compared to reflective summarizing (Mueller & Oppenheimer, 2014, p. 1160). When learners reorganize key ideas in their own words, encoding becomes more durable (Brown, 2021, pp. 44–46).',
        },
      ],
    },
    {
      id: createId('blk'),
      type: 'heading2',
      originalType: 'heading2',
      runs: [{ text: 'Comparing Synthesis and Transcription' }],
    },
    {
      id: createId('blk'),
      type: 'paragraph',
      originalType: 'paragraph',
      runs: [
        {
          text: 'In seminar discussions where arguments unfold nonlinearly, students who tag claims separately from evidence produce stronger analytical essays later in the term (Patel et al., 2023). Table 1 summarizes average recall scores across both conditions.',
        },
      ],
    },
    {
      id: createId('blk'),
      type: 'tableCaption',
      originalType: 'tableCaption',
      runs: [{ text: 'Table 1: Mean Recall Scores by Note-Taking Condition' }],
    },
    {
      id: createId('tbl'),
      type: 'table',
      originalType: 'table',
      runs: [],
      table: {
        rows: [
          [
            { runs: [{ text: 'Condition', bold: true }], align: 'left' },
            { runs: [{ text: 'n', italic: true, bold: true }], align: 'center' },
            { runs: [{ text: 'Immediate Score', bold: true }], align: 'center' },
            { runs: [{ text: 'Delayed Score (7 Days)', bold: true }], align: 'right' },
          ],
          [
            { runs: [{ text: 'Structured Outline' }], align: 'left' },
            { runs: [{ text: '42' }], align: 'center' },
            { runs: [{ text: '84.2%' }], align: 'center' },
            { runs: [{ text: '79.6%' }], align: 'right' },
          ],
          [
            { runs: [{ text: 'Verbatim Typing' }], align: 'left' },
            { runs: [{ text: '42' }], align: 'center' },
            { runs: [{ text: '82.1%' }], align: 'center' },
            { runs: [{ text: '64.8%' }], align: 'right' },
          ],
        ],
      },
    },
    {
      id: createId('blk'),
      type: 'figureCaption',
      originalType: 'figureCaption',
      runs: [{ text: 'Fig. 3 Distribution of Delayed Recall Scores Across Seminar Sections' }],
    },
    {
      id: createId('blk'),
      type: 'blockquote',
      originalType: 'blockquote',
      runs: [
        {
          text: 'The act of selecting what matters in a live lecture forces learners to construct an internal conceptual hierarchy; when transcription replaces judgment, the resulting notes may appear comprehensive while offering remarkably little support during subsequent synthesis and exam preparation. (Brown, 2021, p. 51)',
        },
      ],
    },
    {
      id: createId('blk'),
      type: 'referenceHeading',
      originalType: 'referenceHeading',
      runs: [{ text: 'References' }],
    },
  ];

  const refRunSets = [
    [
      { text: 'Patel, A. R., Gomez, L., & Wright, T. (2023). Active seminar note-taking and essay coherence. ' },
      { text: 'Higher Education Quarterly', italic: true },
      { text: ', ' },
      { text: '77', italic: true },
      { text: '(4), 512–529. https://doi.org/10.1111/hequ.12401' },
    ],
    [
      { text: 'Mueller, P. A., & Oppenheimer, D. M. (2014). The pen is mightier than the keyboard: Advantages of longhand over laptop note taking. ' },
      { text: 'Psychological Science', italic: true },
      { text: ', ' },
      { text: '25', italic: true },
      { text: '(6), 1159–1168. https://doi.org/10.1177/0956797614524581' },
    ],
    [
      { text: 'Brown, H. (2021). ' },
      { text: 'Learning with intention: Cognitive strategies for university seminars', italic: true },
      { text: '. Cambridge University Press.' },
    ],
  ];

  const refBlocks: DocumentBlock[] = refRunSets.map((runs) => ({
    id: createId('blk'),
    type: 'referenceEntry',
    originalType: 'referenceEntry',
    runs,
  }));

  const allBlocks = [...blocks, ...refBlocks];
  const citations = refBlocks.map((b) => parseReferenceEntry(b.runs, b.id));
  const inTextMatches = detectAndConvertInTextCitations(allBlocks, citations, targetStyle);
  const mediaAudit = auditFiguresAndTables(allBlocks, targetStyle);
  const changes = buildChangeSummary(allBlocks, citations, inTextMatches, mediaAudit, targetStyle, 0);

  return {
    fileName: 'Seminar_NoteTaking_Draft.docx',
    fileSizeBytes: 48240,
    wordCount: 274,
    footnotesCount: 0,
    imagesCount: 0,
    tablesCount: 1,
    detectedStyle: 'apa7',
    blocks: allBlocks,
    citations,
    inTextMatches,
    mediaAudit,
    changes,
    warnings: [],
  };
}

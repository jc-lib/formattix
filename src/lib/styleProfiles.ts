import type { FontId, FontOption, PageSizeId, StyleId } from '../types/document';

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'times',
    label: 'Times New Roman (12 pt)',
    cssFamily: '"Times New Roman", Times, serif',
    docxName: 'Times New Roman',
    defaultSizePt: 12,
    apaApproved: true,
    mlaRecommended: true,
  },
  {
    id: 'calibri',
    label: 'Calibri (11 pt)',
    cssFamily: 'Calibri, "Segoe UI", Arial, sans-serif',
    docxName: 'Calibri',
    defaultSizePt: 11,
    apaApproved: true,
    mlaRecommended: false,
  },
  {
    id: 'arial',
    label: 'Arial (11 pt)',
    cssFamily: 'Arial, Helvetica, sans-serif',
    docxName: 'Arial',
    defaultSizePt: 11,
    apaApproved: true,
    mlaRecommended: true,
  },
  {
    id: 'georgia',
    label: 'Georgia (11 pt)',
    cssFamily: 'Georgia, serif',
    docxName: 'Georgia',
    defaultSizePt: 11,
    apaApproved: true,
    mlaRecommended: true,
  },
  {
    id: 'lucida',
    label: 'Lucida Sans Unicode (10 pt)',
    cssFamily: '"Lucida Sans Unicode", "Lucida Grande", sans-serif',
    docxName: 'Lucida Sans Unicode',
    defaultSizePt: 10,
    apaApproved: true,
    mlaRecommended: false,
  },
];

export function getFontOption(id: FontId): FontOption {
  return FONT_OPTIONS.find((f) => f.id === id) ?? FONT_OPTIONS[0];
}

export const PAGE_SIZES: Record<PageSizeId, { label: string; widthIn: number; heightIn: number; widthTwip: number; heightTwip: number }> = {
  letter: {
    label: 'US Letter (8.5 × 11 in)',
    widthIn: 8.5,
    heightIn: 11,
    widthTwip: 12240,
    heightTwip: 15840,
  },
  a4: {
    label: 'A4 (210 × 297 mm)',
    widthIn: 8.27,
    heightIn: 11.69,
    widthTwip: 11906,
    heightTwip: 16838,
  },
};

export interface StyleProfile {
  id: StyleId;
  name: string;
  shortName: string;
  edition: string;
  marginIn: number;
  lineSpacing: number;
  indentIn: number;
  hangingIndentIn: number;
  defaultFontId: FontId;
  referenceTitleSingular: string;
  referenceTitlePlural: string;
  referenceTitleBold: boolean;
  figureLabelPrefix: string;
  tableLabelPrefix: string;
  blockQuoteRule: string;
  summary: string;
}

export const STYLE_PROFILES: Record<StyleId, StyleProfile> = {
  apa7: {
    id: 'apa7',
    name: 'APA 7th Edition',
    shortName: 'APA 7',
    edition: 'Publication Manual of the American Psychological Association (7th ed.)',
    marginIn: 1,
    lineSpacing: 2,
    indentIn: 0.5,
    hangingIndentIn: 0.5,
    defaultFontId: 'times',
    referenceTitleSingular: 'Reference',
    referenceTitlePlural: 'References',
    referenceTitleBold: true,
    figureLabelPrefix: 'Figure',
    tableLabelPrefix: 'Table',
    blockQuoteRule: '40+ words, 0.5 in left indent, double-spaced, no quotation marks, period before citation.',
    summary: 'Dedicated title page, double-spaced 1 in margins, Levels 1–5 bold/italic headings, and hanging-indent References.',
  },
  mla9: {
    id: 'mla9',
    name: 'MLA 9th Edition',
    shortName: 'MLA 9',
    edition: 'MLA Handbook (9th ed.)',
    marginIn: 1,
    lineSpacing: 2,
    indentIn: 0.5,
    hangingIndentIn: 0.5,
    defaultFontId: 'times',
    referenceTitleSingular: 'Work Cited',
    referenceTitlePlural: 'Works Cited',
    referenceTitleBold: false,
    figureLabelPrefix: 'Fig.',
    tableLabelPrefix: 'Table',
    blockQuoteRule: 'Over 4 lines of prose, 0.5 in left indent, double-spaced, no quotation marks, period before citation.',
    summary: 'First-page 4-line header block, Last Name + page number running header, plain centered title, and Works Cited.',
  },
};

export interface StyleComparisonRow {
  element: string;
  apa7: string;
  mla9: string;
}

export const STYLE_COMPARISON_MATRIX: StyleComparisonRow[] = [
  {
    element: 'Margins & Spacing',
    apa7: '1 in all sides · Double-spaced everywhere · Left-aligned',
    mla9: '1 in all sides · Double-spaced everywhere · Left-aligned',
  },
  {
    element: 'Typography',
    apa7: 'Times New Roman 12 pt, Arial 11 pt, Calibri 11 pt, Georgia 11 pt, Lucida Sans 10 pt',
    mla9: 'Readable 12 pt font (Times New Roman recommended)',
  },
  {
    element: 'Page Header',
    apa7: 'Student: page # flush right only · Professional: ALL CAPS short title left + page # right',
    mla9: 'Author last name and page # flush right (0.5 in from top)',
  },
  {
    element: 'Title Page / Opening',
    apa7: 'Separate title page required (bold title, author, affiliation, course/instructor/date or author note)',
    mla9: 'No title page by default · 4-line left block + centered plain-text title',
  },
  {
    element: 'Abstract',
    apa7: 'Standard for professional papers (optional for student) · Unindented paragraph + indented Keywords',
    mla9: 'Not normally required unless requested by an instructor or journal',
  },
  {
    element: 'Heading Level 1',
    apa7: 'Centered, Bold, Title Case',
    mla9: 'Flush Left, Bold, Title Case (consistent hierarchy)',
  },
  {
    element: 'Heading Level 2',
    apa7: 'Flush Left, Bold, Title Case',
    mla9: 'Flush Left, Italic, Title Case',
  },
  {
    element: 'Heading Level 3',
    apa7: 'Flush Left, Bold Italic, Title Case',
    mla9: 'Centered, Bold, Title Case',
  },
  {
    element: 'Heading Levels 4 & 5',
    apa7: 'Indented 0.5 in, Bold (L4) or Bold Italic (L5), Title Case, ending with period. Text runs in.',
    mla9: 'Centered, Italic (L4) · Flush Left, Underlined (L5)',
  },
  {
    element: 'Block Quotations',
    apa7: '40+ words · 0.5 in left indent · No quotes · Period before (Author, Year, p. #)',
    mla9: 'More than 4 lines · 0.5 in left indent · No quotes · Period before (Author #)',
  },
  {
    element: 'Tables Naming',
    apa7: 'Bold "Table 1" above table; italic Title Case title on next double-spaced line',
    mla9: 'Plain "Table 1" flush left above table; descriptive title on next line',
  },
  {
    element: 'Figures Naming',
    apa7: 'Bold "Figure 1" above image; italic Title Case title on next line',
    mla9: 'Abbreviated "Fig. 1." placed below figure with caption text',
  },
  {
    element: 'In-Text Citation',
    apa7: '(Smith, 2023, p. 45) · (Smith & Doe, 2023) · (Smith et al., 2023)',
    mla9: '(Smith 45) · (Smith and Doe 45) · (Smith et al. 45)',
  },
  {
    element: 'Source List Heading',
    apa7: 'Bold, centered: References (or Reference for 1 source)',
    mla9: 'Plain text, centered: Works Cited (or Work Cited for 1 source)',
  },
  {
    element: 'Author Listing (3+)',
    apa7: 'List up to 20 authors in References; use & before final author',
    mla9: 'First author followed by "et al." in Works Cited; use "and" for 2 authors',
  },
  {
    element: 'Repeated Author',
    apa7: 'Repeat full author name on every reference entry',
    mla9: 'Use three hyphens (---.) for consecutive entries by same author(s)',
  },
];

export interface StyleGuideSection {
  id: string;
  title: string;
  summary: string;
  rows: StyleComparisonRow[];
}

export const STYLE_GUIDE_SECTIONS: StyleGuideSection[] = [
  {
    id: 'page-setup',
    title: '01. Page Setup, Margins & Typography',
    summary: 'Paper size, margin widths, spacing, paragraph indentation, and approved fonts.',
    rows: [
      {
        element: 'Paper Size',
        apa7: 'US Letter (8.5 × 11 in) standard; A4 accepted where institution specifies.',
        mla9: 'US Letter (8.5 × 11 in) standard; A4 accepted internationally.',
      },
      {
        element: 'Margins',
        apa7: '1 in (2.54 cm) on all four sides (top, bottom, left, right).',
        mla9: '1 in (2.54 cm) on all four sides (top, bottom, left, right).',
      },
      {
        element: 'Line & Paragraph Spacing',
        apa7: 'Double-spaced throughout (title page, abstract, body, block quotes, tables, references). 0 pt before/after.',
        mla9: 'Double-spaced throughout (header block, title, body, block quotes, Works Cited). 0 pt before/after.',
      },
      {
        element: 'Alignment & Indent',
        apa7: 'Flush left (ragged right). Do not justify or auto-hyphenate. 0.5 in first-line indent on paragraphs.',
        mla9: 'Flush left (ragged right). 0.5 in first-line indent on body paragraphs (use Tab, not spaces).',
      },
      {
        element: 'Approved Fonts & Sizes',
        apa7: 'Sans: Calibri 11 pt, Arial 11 pt, Lucida Sans Unicode 10 pt. Serif: Times New Roman 12 pt, Georgia 11 pt, Computer Modern 10 pt.',
        mla9: 'Any easily readable 12 pt font where regular and italic styles look clearly distinct (Times New Roman 12 pt recommended).',
      },
      {
        element: 'Sentence Spacing',
        apa7: 'One space after a period at the end of a sentence.',
        mla9: 'One space after a period or other punctuation mark.',
      },
    ],
  },
  {
    id: 'headers-title',
    title: '02. Headers, Page Numbers & Title Page',
    summary: 'Student vs. professional title pages, running heads, abstracts, and opening blocks.',
    rows: [
      {
        element: 'Running Header',
        apa7: 'Student: page number flush right only (no running head). Professional: ALL CAPS shortened title (≤ 50 chars) flush left + page # right. Omit "Running head:" label.',
        mla9: 'Author last name and page number flush right, 0.5 in from the top edge on every page (e.g., Morales 1).',
      },
      {
        element: 'Title Page Requirement',
        apa7: 'Mandatory separate page 1. Bold Title Case title centered 3–4 double-spaced lines down.',
        mla9: 'No separate title page by default (unless requested by instructor or for a group project).',
      },
      {
        element: 'Author / Course Block',
        apa7: 'Student: Author, Affiliation (Dept., Univ.), Course # & Name, Instructor, Due Date. Professional: Author(s), Affiliation(s), optional Author Note with ORCID.',
        mla9: '4 lines flush left at top of page 1: Your Name (group project: each author on their own line), Instructor Name, Course Name/Number, Day Month Year (e.g., 12 February 2025).',
      },
      {
        element: 'Abstract & Keywords',
        apa7: 'Page 2 (standard for Professional, optional for Student). Centered bold "Abstract", single unindented paragraph (150–250 words), next line indented 0.5 in: italic "Keywords:" + lowercase terms, no trailing period.',
        mla9: 'Not normally required unless explicitly requested by an instructor or publisher. Place optional Endnotes on a separate page before Works Cited.',
      },
      {
        element: 'Paper Title on Body Page 1',
        apa7: 'Repeat paper title in Bold Title Case, centered on line 1. Do NOT use an "Introduction" heading.',
        mla9: 'Centered plain text Title Case right below the 4-line block. No bold, italics, underline, quotation marks, or larger font.',
      },
    ],
  },
  {
    id: 'headings',
    title: '03. Headings Hierarchy (Levels 1–5)',
    summary: 'Exact alignment, emphasis, casing, and run-in rules for every heading level.',
    rows: [
      {
        element: 'Level 1',
        apa7: 'Centered, Bold, Title Case. Body text begins as a new indented paragraph.',
        mla9: 'Flush Left, Bold, Title Case (consistent ascending hierarchy; optional Arabic numbering like "1. Introduction").',
      },
      {
        element: 'Level 2',
        apa7: 'Flush Left, Bold, Title Case. Body text begins as a new indented paragraph.',
        mla9: 'Flush Left, Italic, Title Case.',
      },
      {
        element: 'Level 3',
        apa7: 'Flush Left, Bold Italic, Title Case. Body text begins as a new indented paragraph.',
        mla9: 'Centered, Bold, Title Case.',
      },
      {
        element: 'Level 4',
        apa7: 'Indented 0.5 in, Bold, Title Case, ending with a period. Text continues on the same line (run-in).',
        mla9: 'Centered, Italic, Title Case.',
      },
      {
        element: 'Level 5',
        apa7: 'Indented 0.5 in, Bold Italic, Title Case, ending with a period. Text continues on the same line (run-in).',
        mla9: 'Flush Left, Underlined, Title Case.',
      },
    ],
  },
  {
    id: 'quotes-numbers',
    title: '04. Quotations, Numbers & Mechanics',
    summary: 'Short and block quotations, ellipses, punctuation order, numbers, and dates.',
    rows: [
      {
        element: 'Short Quotations',
        apa7: 'Under 40 words: enclose in double quotation marks inside prose; citation follows closing quote before period: "quote" (Smith, 2022, p. 14).',
        mla9: 'Up to 4 lines of prose (or 3 lines of verse): double quotation marks inside prose; citation follows closing quote before period: "quote" (Smith 14).',
      },
      {
        element: 'Block Quotations',
        apa7: '40+ words: new line, 0.5 in left indent (first line +0.5 in if multi-paragraph), double-spaced, NO quotes, period BEFORE parenthetical citation.',
        mla9: 'Over 4 lines prose (or > 3 lines verse): new line, 0.5 in left indent, double-spaced, NO quotes, period BEFORE parenthetical citation.',
      },
      {
        element: 'Brackets & Ellipses',
        apa7: 'Use [brackets] for added words and ... (or . ... between sentences) for omitted words. Use [sic] in italics for original errors.',
        mla9: 'Use [brackets] for clarifications and ... for omitted words (space before/after). Use [sic] for errors in original source.',
      },
      {
        element: 'Numbers',
        apa7: 'Numerals for 10 and above (and exact units, ages, scores, times, statistics); spell out zero through nine unless starting a sentence.',
        mla9: 'Spell out numbers written in one or two words (e.g., three, thirty-two, five million); use numerals for complex numbers, dates, and measurements.',
      },
      {
        element: 'Dates & Abbreviations',
        apa7: 'Month Day, Year (e.g., December 21, 2026). Use standard abbreviations after defining on first mention (e.g., APA).',
        mla9: 'Day Month Year in header & Works Cited; abbreviate months longer than 4 letters (Jan., Feb., Mar., Apr., Aug., Sept., Oct., Nov., Dec.).',
      },
    ],
  },
  {
    id: 'in-text',
    title: '05. In-Text Citations',
    summary: 'Parenthetical and narrative citations for single, multiple, group, and indirect sources.',
    rows: [
      {
        element: '1 Author',
        apa7: 'Parenthetical: (Smith, 2023) · With page: (Smith, 2023, p. 45) · Narrative: Smith (2023)',
        mla9: 'Parenthetical: (Smith 45) · No page source: (Smith) · Narrative: Smith notes ... (45)',
      },
      {
        element: '2 Authors',
        apa7: 'Parenthetical uses "&": (Smith & Doe, 2023, p. 12) · Narrative uses "and": Smith and Doe (2023)',
        mla9: 'Both forms use "and": (Smith and Doe 12) · Narrative: Smith and Doe (12)',
      },
      {
        element: '3+ Authors',
        apa7: 'Use "et al." from the FIRST citation: (Smith et al., 2023) · Narrative: Smith et al. (2023)',
        mla9: 'Use "et al." from the FIRST citation: (Smith et al. 12) · Narrative: Smith et al. (12)',
      },
      {
        element: 'Multiple Works in One Citation',
        apa7: 'Alphabetical order, separated by semicolons: (Adams, 2019; Patel, 2022)',
        mla9: 'Separated by semicolons: (Adams 18; Patel 44)',
      },
      {
        element: 'No Date / No Page',
        apa7: 'Use "n.d." for no date: (World Health Organization, n.d.). Use para. # or section name for direct quotes without page numbers.',
        mla9: 'Omit page number cleanly: (World Health Organization). Use par. # only if numbered; for audio/video use timestamps (00:03:16-17).',
      },
      {
        element: 'Secondary Source',
        apa7: '(Seidenberg, as cited in Coltheart et al., 1993) — list only the secondary source in References.',
        mla9: '(qtd. in Coltheart et al. 12) — list only the source you actually read in Works Cited. Same surname: add first initial (R. Miller 12). Same author, 2+ works: (Lightenor, "Too Soon" 38).',
      },
    ],
  },
  {
    id: 'tables-figures',
    title: '06. Tables, Figures & Visual Elements',
    summary: 'Numbering sequence, label formatting, title placement, borders, and notes.',
    rows: [
      {
        element: 'Table Labeling & Title',
        apa7: 'Flush left above table: Bold "Table 1" on line 1; Italic Title Case title on next double-spaced line. No period after number.',
        mla9: 'Flush left above table: Plain "Table 1" on line 1; descriptive title on next line (flush left).',
      },
      {
        element: 'Table Borders & Notes',
        apa7: 'Horizontal rules only (top, below header row, bottom). No vertical borders. Add "Note." in italics beneath table if explaining data/source.',
        mla9: 'Clean minimal borders; place source and explanatory notes immediately below table starting with "Source:" or lettered footnotes.',
      },
      {
        element: 'Figure Labeling & Placement',
        apa7: 'Spell out "Figure" (never "Fig."). Bold "Figure 1" above image, Italic Title Case title on next line; optional italic "Note." below image.',
        mla9: 'Abbreviate "Fig. 1." placed directly BELOW the image with caption text and full source information if not in Works Cited.',
      },
      {
        element: 'Sequential Numbering',
        apa7: 'Number Tables and Figures separately in order of first mention (Table 1, Table 2; Figure 1, Figure 2). Never skip or duplicate numbers.',
        mla9: 'Number Tables and Figures separately and consecutively as they appear in prose (Table 1, Table 2; Fig. 1, Fig. 2).',
      },
    ],
  },
  {
    id: 'references',
    title: '07. Reference List / Works Cited Formats',
    summary: 'Section naming, ordering, hanging indent, title casing, DOIs, and core source templates.',
    rows: [
      {
        element: 'Section Heading & Order',
        apa7: 'Starts on new page. Centered Bold "References" ("Reference" if 1 source). Alphabetical by first author surname. 0.5 in hanging indent.',
        mla9: 'Starts on new page (after optional Endnotes). Centered plain "Works Cited" ("Work Cited" if 1 source). Alphabetical ignoring A/An/The. 0.5 in hanging indent (annotated bib: annotations indented 1 in).',
      },
      {
        element: 'Author Listing Limits',
        apa7: 'List up to 20 authors (Surname, F. M.). For 21+, list first 19, ellipsis (. . .), and final author. Repeat author names for multiple works.',
        mla9: 'Spell out full first names. 1 author: Surname, First. 2: Surname, First, and First Last. 3+: First Author, et al. No author: omit "Anonymous" and begin with title. Repeated author: ---.',
      },
      {
        element: 'Journal Article',
        apa7: 'Author, A. A., & Author, B. B. (Year). Sentence case title. *Journal Title, Vol*(Issue), pp–pp. https://doi.org/xxxx',
        mla9: 'Author, First, and First Author. "Title Case Article." *Journal Title*, vol. #, no. #, season/Mon. Year, pp. #–#, https://doi.org/xxxx. (Seasons lowercase: winter 2021.)',
      },
      {
        element: 'Book (Single / Edited)',
        apa7: 'Author, A. A. (Year). *Sentence case book title* (2nd ed.). Publisher.',
        mla9: 'Author, First. *Title Case Book Title*. 2nd ed., Publisher, Year. (Abbreviate University Press as UP; omit Co./Corp./Inc./Ltd. and 1st ed.)',
      },
      {
        element: 'Book Chapter',
        apa7: 'Author, A. A. (Year). Chapter title. In E. Editor (Ed.), *Book title* (pp. #–#). Publisher.',
        mla9: 'Author, First. "Chapter Title." *Book Title*, edited by First Editor, Publisher, Year, pp. #–#.',
      },
      {
        element: 'Website / Online Article',
        apa7: 'Author, A. A. (Year, Month Day). *Page title*. Site Name. https://example.com',
        mla9: 'Author, First. "Page Title." *Website Name*, Day Mon. Year, www.example.com. Accessed Day Mon. Year (for undated/mutable works).',
      },
      {
        element: 'DOIs & URLs',
        apa7: 'Format DOIs as active hyperlinks starting with https://doi.org/. No period after DOI or URL. Omit "Retrieved from" unless content changes over time.',
        mla9: 'Prefer DOI with https://doi.org/...; for regular URLs omit http:// or https:// unless hyperlinking requires it. End every entry with a period.',
      },
    ],
  },
];

export interface OfficialStyleLink {
  id: string;
  style: 'APA 7' | 'MLA 9' | 'Tools';
  title: string;
  organization: string;
  description: string;
  url: string;
}

export const OFFICIAL_STYLE_LINKS: OfficialStyleLink[] = [
  {
    id: 'apa-official',
    style: 'APA 7',
    title: 'APA Style — Paper Format & Guidelines',
    organization: 'American Psychological Association',
    description: 'Official APA 7th edition manual updates, student & professional sample papers, tables, figures, and reference examples.',
    url: 'https://apastyle.apa.org/style-grammar-guidelines',
  },
  {
    id: 'apa-owl',
    style: 'APA 7',
    title: 'Purdue OWL — APA 7th Edition Guide',
    organization: 'Purdue Online Writing Lab',
    description: 'Detailed formatting walkthroughs, edge-case citation rules, and annotated example manuscripts.',
    url: 'https://owl.purdue.edu/owl/research_and_citation/apa_style/apa_formatting_and_style_guide/index.html',
  },
  {
    id: 'mla-official',
    style: 'MLA 9',
    title: 'MLA Style Center — Formatting & Works Cited',
    organization: 'Modern Language Association',
    description: 'Official MLA 9th edition core elements template, Ask the MLA Q&As, and sample research papers.',
    url: 'https://style.mla.org/formatting-papers/',
  },
  {
    id: 'mla-owl',
    style: 'MLA 9',
    title: 'Purdue OWL — MLA 9th Edition Guide',
    organization: 'Purdue Online Writing Lab',
    description: 'Complete MLA 9 guide covering in-text citations, Works Cited containers, footnotes, and sample layouts.',
    url: 'https://owl.purdue.edu/owl/research_and_citation/mla_style/mla_formatting_and_style_guide/index.html',
  },
  {
    id: 'mla-purdue-slides',
    style: 'MLA 9',
    title: 'Purdue OWL — MLA 9 Slide Presentation',
    organization: 'Purdue University OWL',
    description: 'Official downloadable slide deck covering page 1 formatting, numbered & unnumbered headings, in-text citations, core elements, and annotated bibliographies.',
    url: 'https://owl.purdue.edu/owl/research_and_citation/mla_style/mla_formatting_and_style_guide/mla_powerpoint_presentation.html',
  },
  {
    id: 'mla-douglas-guide',
    style: 'MLA 9',
    title: 'Douglas College Library — Cite Your Sources (MLA 9)',
    organization: 'Douglas College Library',
    description: 'Official library citation hub with downloadable MLA 9 PDF guides and worked examples for articles, books, websites, media, lectures, and indirect sources.',
    url: 'https://library.douglascollege.ca/cite-your-sources',
  },
  {
    id: 'doi-org',
    style: 'Tools',
    title: 'DOI Resolver & Verification',
    organization: 'International DOI Foundation',
    description: 'Verify or resolve persistent Digital Object Identifiers before finalizing APA or MLA reference lists.',
    url: 'https://www.doi.org/',
  },
];

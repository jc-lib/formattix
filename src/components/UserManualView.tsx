import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  ExternalLink,
  FileCheck2,
  FileJson,
  FilePenLine,
  HelpCircle,
  LayoutTemplate,
  Lightbulb,
  Library,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ActiveTab } from './TopBar';
import { OFFICIAL_STYLE_LINKS } from '../lib/styleProfiles';
import { logUserActivity } from '../lib/firebase';
import {
  generateUserManualPdf,
  triggerPdfDownload,
  type RgbTuple,
} from '../lib/userManualPdf';

interface UserManualViewProps {
  onNavigate: (tab: ActiveTab) => void;
  requireAuth: (actionLabel: string, action: () => void | Promise<void>) => void;
}

interface ManualStep {
  title: string;
  detail: string;
}

interface ManualSectionTheme {
  border: string;
  headerBg: string;
  headerHover: string;
  iconBg: string;
  numberText: string;
  headingText: string;
  tipBg: string;
  tipBorder: string;
  tipText: string;
  dotColor: string;
  buttonText: string;
  buttonBg: string;
  buttonHover: string;
  stepBg: string;
  stepText: string;
}

interface ManualSection {
  id: string;
  number: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  icon: LucideIcon;
  theme: ManualSectionTheme;
  keywords: string;
  overview: string;
  steps: ManualStep[];
  tips: string[];
  warning?: string;
  cta?: {
    label: string;
    tab: ActiveTab;
  };
  customTable?: 'shortcuts' | 'compare' | 'files';
}

const QUICK_START_STEPS: {
  step: string;
  title: string;
  description: string;
  colorClass: string;
  iconBg: string;
  icon: LucideIcon;
  tab: ActiveTab;
  actionLabel: string;
}[] = [
  {
    step: 'Step 1',
    title: 'Pick Your Style',
    description: 'Choose APA 7th (social sciences, education) or MLA 9th (humanities, literature).',
    colorClass: 'border-sky-200 bg-sky-50/60',
    iconBg: 'bg-sky-600 text-white',
    icon: BookOpen,
    tab: 'guide',
    actionLabel: 'View Style Guides',
  },
  {
    step: 'Step 2',
    title: 'Choose a Workspace',
    description: 'Grab a custom placeholder template, compose from scratch, or upload an existing .docx.',
    colorClass: 'border-teal-200 bg-teal-50/60',
    iconBg: 'bg-teal-600 text-white',
    icon: LayoutTemplate,
    tab: 'templates',
    actionLabel: 'Open Templates',
  },
  {
    step: 'Step 3',
    title: 'Add Content & Citations',
    description: 'Type structured blocks, add tables/figures, or bulk-import BibTeX, RIS, and CSV references.',
    colorClass: 'border-indigo-200 bg-indigo-50/60',
    iconBg: 'bg-indigo-600 text-white',
    icon: FilePenLine,
    tab: 'compose',
    actionLabel: 'Open Compose',
  },
  {
    step: 'Step 4',
    title: 'Review & Export .docx',
    description: 'Check flagged items, preview your formatted paper, and download a ready-to-submit Word file.',
    colorClass: 'border-emerald-200 bg-emerald-50/60',
    iconBg: 'bg-emerald-600 text-white',
    icon: FileCheck2,
    tab: 'formatter',
    actionLabel: 'Open Format',
  },
];

const MANUAL_SECTIONS: ManualSection[] = [
  {
    id: 'getting-started',
    number: '01',
    title: 'Getting Started & Signing In',
    shortTitle: 'Getting Started',
    subtitle: 'Free browsing, Google Sign-In for actions, and supported file types',
    icon: Sparkles,
    theme: {
      border: 'border-sky-200',
      headerBg: 'bg-gradient-to-r from-sky-50 to-cyan-50/70',
      headerHover: 'hover:from-sky-100/80 hover:to-cyan-100/60',
      iconBg: 'bg-sky-600 text-white',
      numberText: 'text-sky-700',
      headingText: 'text-sky-950',
      tipBg: 'bg-sky-50/80',
      tipBorder: 'border-sky-200',
      tipText: 'text-sky-900',
      dotColor: 'bg-sky-600',
      buttonText: 'text-sky-800',
      buttonBg: 'bg-sky-100',
      buttonHover: 'hover:bg-sky-200/80',
      stepBg: 'bg-sky-100',
      stepText: 'text-sky-800',
    },
    keywords: 'start sign in google account login browse free docx upload pdf doc txt requirements',
    overview:
      'Formattix is a zero-cost, browser-based studio for preparing clean APA 7th and MLA 9th academic documents. Everything related to your manuscript runs locally on your computer—nothing you write or upload is stored on any server.',
    steps: [
      {
        title: 'Explore freely without signing in',
        detail:
          'You can browse the Home page, inspect live template previews, read this User Manual, compare Style Guides, and review the Privacy policy without logging in.',
      },
      {
        title: 'Sign in & obtain admin approval for uploads and downloads',
        detail:
          'Browsing, previews, reading this User Manual, and viewing Style Guides are open to everyone. Uploading or downloading any file (.docx, .formattix.json, .style.json, .bib/.ris/.csv, images, User Manual PDF, CSV template, or change reports) requires signing in with Google AND waiting for administrator approval. New accounts automatically appear as Pending in the Admin Panel until approved.',
      },
      {
        title: 'Use Word (.docx) files for uploads',
        detail:
          'The Format workspace strictly accepts modern Microsoft Word (.docx) files. If you have an older .doc, PDF, Google Doc, or plain text file, export or save it as .docx first.',
      },
      {
        title: 'Pick your target citation style',
        detail:
          'Select APA 7th Edition for psychology, education, business, and social sciences, or MLA 9th Edition for literature, languages, and humanities.',
      },
    ],
    tips: [
      'Formattix works smoothly in desktop browsers (Chrome, Edge, Firefox, Safari) and adapts to tablets and phones for reading and quick edits.',
      'Not sure whether your course wants APA 7 or MLA 9? Jump to Section 07 below for a side-by-side comparison cheat sheet.',
    ],
    cta: {
      label: 'Explore Style Guides',
      tab: 'guide',
    },
  },
  {
    id: 'templates',
    number: '02',
    title: 'Templates Studio — Custom Placeholders',
    shortTitle: 'Templates Studio',
    subtitle: 'Generate a ready-to-edit .docx skeleton tailored to your exact paper type',
    icon: LayoutTemplate,
    theme: {
      border: 'border-teal-200',
      headerBg: 'bg-gradient-to-r from-teal-50 to-emerald-50/60',
      headerHover: 'hover:from-teal-100/80 hover:to-emerald-100/60',
      iconBg: 'bg-teal-600 text-white',
      numberText: 'text-teal-700',
      headingText: 'text-teal-950',
      tipBg: 'bg-teal-50/80',
      tipBorder: 'border-teal-200',
      tipText: 'text-teal-900',
      dotColor: 'bg-teal-600',
      buttonText: 'text-teal-800',
      buttonBg: 'bg-teal-100',
      buttonHover: 'hover:bg-teal-200/80',
      stepBg: 'bg-teal-100',
      stepText: 'text-teal-800',
    },
    keywords: 'templates placeholder download dropdown student paper research article thesis dissertation project report book chapter conference abstract author note keywords appendix',
    overview:
      'Instead of giving you one generic blank template, Templates Studio asks a few quick questions so your downloaded Word (.docx) file already contains properly spaced, indented, and styled placeholder sections.',
    steps: [
      {
        title: '01. Select Your Requirements',
        detail:
          'Use the dropdown menus to pick your Citation Style (APA 7, MLA 9, or Custom Format for journals/conferences) and Publication Type: Student Paper / Assignment, Research Article / Journal Manuscript, Thesis, Dissertation, Project Report, Book Chapter / Monograph, or Conference Paper.',
      },
      {
        title: '02. Sections to Include (Optional)',
        detail:
          'Check or uncheck the exact placeholder sections you need—such as Abstract & Keywords, Author Note (APA Professional), Optional Separate Cover Page (MLA), Literature Review, Block Quotation Example, Method & Procedure, Results, Table & Figure Placeholders with Notes/Sources, Discussion, Conclusion, Headings Levels 1–5 Showcase, Appendix (placed after References in APA 7), and References / Works Cited.',
      },
      {
        title: '03. Pre-Fill Publication Fields (Optional)',
        detail:
          'Fill in any details you already know—Title, Shortened Title, Author Name, Date, Institution, Degree/Supervisor or Course/Instructor, Author Note, Abstract, or Keywords. Leave any field blank to keep clean bracketed placeholders (like [Title of Your Manuscript in Title Case]) inside the Word file.',
      },
      {
        title: 'Inspect the live preview & download',
        detail:
          'Review how your pages look right on screen—margins, font size, double spacing, running head, hanging indents—then click Download Template (.docx) to open it in Microsoft Word, Google Docs, or LibreOffice.',
      },
    ],
    tips: [
      'In APA 7 Professional papers, leaving the Author Note box blank automatically inserts the official 4-paragraph APA 7 Author Note structure (ORCID, affiliation changes, disclosures, correspondence).',
      'Keywords in APA 7 should not end with a trailing period—Formattix automatically strips an accidental period if you type one.',
    ],
    cta: {
      label: 'Open Templates Studio',
      tab: 'templates',
    },
  },
  {
    id: 'compose',
    number: '03',
    title: 'Compose Studio — Build From Scratch',
    shortTitle: 'Compose Studio',
    subtitle: 'Write structured manuscripts, add media, toggle live preview, and export clean .docx',
    icon: FilePenLine,
    theme: {
      border: 'border-blue-200',
      headerBg: 'bg-gradient-to-r from-blue-50 to-indigo-50/60',
      headerHover: 'hover:from-blue-100/80 hover:to-indigo-100/60',
      iconBg: 'bg-[#0052A5] text-white',
      numberText: 'text-blue-700',
      headingText: 'text-[#061E45]',
      tipBg: 'bg-blue-50/80',
      tipBorder: 'border-blue-200',
      tipText: 'text-blue-950',
      dotColor: 'bg-[#0052A5]',
      buttonText: 'text-blue-800',
      buttonBg: 'bg-blue-100',
      buttonHover: 'hover:bg-blue-200/80',
      stepBg: 'bg-blue-100',
      stepText: 'text-blue-800',
    },
    keywords: 'compose builder write manuscript preview show hide headings sticky toolbar table figure image quick paste markdown introduction author note',
    overview:
      'Compose Studio turns academic writing into clean building blocks. You focus on your ideas while Formattix automatically applies APA 7th or MLA 9th margins, running heads, heading levels, block quotes, figure captions, and hanging-indent reference lists.',
    steps: [
      {
        title: 'Fill out 01. Publication Details',
        detail:
          'Select your style and publication type, enter your title, authors (click to add multiple co-authors—MLA 9 automatically puts each co-author on its own header line), institution, ORCID (optional), date (e.g., 21 December 2026 in MLA 9), course/instructor or degree/supervisor, Abstract, Keywords, and Author Note.',
      },
      {
        title: 'Toggle the Live Preview whenever you want',
        detail:
          'The preview pane is optional so you have more room to write! Click Show Preview in the toolbar to inspect your live formatted paper side-by-side, and Hide Preview when you want a distraction-free editor.',
      },
      {
        title: 'Build your paper in 02. Manuscript Body & Media',
        detail:
          'The section header and block-adding buttons stay locked at the top while you scroll through long drafts. Add Headings (Levels 1–5 automatically styled for APA 7 or MLA 9), Paragraphs, Block Quotes, Lists, Tables (with optional flush-left Note/Source), and Images/Figures (with captions and notes). Reorder or remove any block in one click.',
      },
      {
        title: 'Use Quick Paste shortcuts to draft faster',
        detail:
          'Paste plain Markdown-style text straight into Quick Paste (see the shortcut table below) to instantly turn lines into headings, quotes, or paragraphs.',
      },
      {
        title: 'Add 03. References / Works Cited & export',
        detail:
          'Add references manually or import BibTeX/RIS/CSV files (Section 06). When finished, click Export .docx to generate your submission-ready Word document.',
      },
    ],
    tips: [
      'In APA 7th edition, the paper title already serves as the opening heading—do not add a Heading 1 labeled "Introduction." Formattix shows a friendly inline warning if you accidentally type one.',
      'Running heads in APA 7 automatically strip any accidental "Running head:" prefix, convert to ALL CAPS, and stay within the 50-character limit.',
    ],
    customTable: 'shortcuts',
    cta: {
      label: 'Open Compose Studio',
      tab: 'compose',
    },
  },
  {
    id: 'drafts',
    number: '04',
    title: 'Saving & Resuming Drafts (.formattix.json)',
    shortTitle: 'Drafts & Encryption',
    subtitle: 'Keep unfinished work safe with local auto-save and AES-256-GCM encrypted files',
    icon: FileJson,
    theme: {
      border: 'border-emerald-200',
      headerBg: 'bg-gradient-to-r from-emerald-50 to-teal-50/60',
      headerHover: 'hover:from-emerald-100/80 hover:to-teal-100/60',
      iconBg: 'bg-emerald-600 text-white',
      numberText: 'text-emerald-700',
      headingText: 'text-emerald-950',
      tipBg: 'bg-emerald-50/80',
      tipBorder: 'border-emerald-200',
      tipText: 'text-emerald-900',
      dotColor: 'bg-emerald-600',
      buttonText: 'text-emerald-800',
      buttonBg: 'bg-emerald-100',
      buttonHover: 'hover:bg-emerald-200/80',
      stepBg: 'bg-emerald-100',
      stepText: 'text-emerald-800',
    },
    keywords: 'save draft resume json formattix.json encryption encrypt passphrase password aes-256-gcm pbkdf2 localstorage clear',
    overview:
      'Because Formattix never saves your manuscripts on a server, unfinished Compose drafts can be kept across sessions in two purely local ways: automatic browser working storage and downloadable .formattix.json backup files.',
    steps: [
      {
        title: 'Automatic working copy on your device',
        detail:
          'As you type in Compose, Formattix automatically saves a working copy inside your browser’s localStorage so refreshing the page will not lose your progress. (Remember: this stays on the same browser and device only.)',
      },
      {
        title: 'Save a portable .formattix.json backup',
        detail:
          'Click Save Draft in Compose to download a .formattix.json file containing all your publication details, body text, tables, embedded images, and references. You can store it anywhere—a laptop folder, USB drive, or personal cloud drive.',
      },
      {
        title: 'Protect it with built-in passphrase encryption',
        detail:
          'Encryption is turned ON by default. When you set a passphrase, your browser encrypts the entire draft using Web Crypto API standards: AES-256-GCM authenticated encryption with a 256-bit key derived via PBKDF2-SHA256 (250,000 iterations) plus a unique random salt and IV on every save.',
      },
      {
        title: 'Resume your draft on any computer',
        detail:
          'Click Load Draft in Compose, select your .formattix.json file, and enter your passphrase (if encrypted). Your draft is decrypted locally in browser memory—never uploaded anywhere.',
      },
      {
        title: 'Clear shared devices when finished',
        detail:
          'If you are working on a library or shared computer, save your .formattix.json file first and then click Clear in Compose to wipe the local browser copy.',
      },
    ],
    tips: [
      'If you prefer an unencrypted plain JSON backup (for version control or personal inspection), simply uncheck "Encrypt with passphrase" in the Save Draft dialog.',
    ],
    warning:
      'Important: Formattix never sees, transmits, or stores your encryption passphrase. If you forget your passphrase, your encrypted .formattix.json file cannot be reset or recovered—store it in a password manager!',
    cta: {
      label: 'Read Privacy & Encryption Details',
      tab: 'privacy',
    },
  },
  {
    id: 'formatter',
    number: '05',
    title: 'Format Existing Documents (.docx)',
    shortTitle: 'Format & Convert',
    subtitle: 'Upload a Word file, convert APA 7 ↔ MLA 9 transparently, and download reports',
    icon: FileCheck2,
    theme: {
      border: 'border-indigo-200',
      headerBg: 'bg-gradient-to-r from-indigo-50 to-violet-50/60',
      headerHover: 'hover:from-indigo-100/80 hover:to-violet-100/60',
      iconBg: 'bg-indigo-600 text-white',
      numberText: 'text-indigo-700',
      headingText: 'text-indigo-950',
      tipBg: 'bg-indigo-50/80',
      tipBorder: 'border-indigo-200',
      tipText: 'text-indigo-900',
      dotColor: 'bg-indigo-600',
      buttonText: 'text-indigo-800',
      buttonBg: 'bg-indigo-100',
      buttonHover: 'hover:bg-indigo-200/80',
      stepBg: 'bg-indigo-100',
      stepText: 'text-indigo-800',
    },
    keywords: 'format upload docx convert apa mla sample draft change report txt flagged review block type xml italics in-text citation',
    overview:
      'Already finished writing your paper in Word? Upload it to the Format workspace to standardize margins, spacing, headings, references, and in-text citations—with zero black-box guessing.',
    steps: [
      {
        title: 'Upload a .docx file (or test with a Sample Draft)',
        detail:
          'Drag and drop a Microsoft Word (.docx) manuscript, or click Try With Sample Draft to explore the formatter right away with an example seminar paper.',
      },
      {
        title: 'Choose your target style',
        detail:
          'Pick Convert to APA 7 or Convert to MLA 9 from the top selector. Formattix reads formatting cues directly from the Word XML—including preserved italics inside titles and journal names.',
      },
      {
        title: 'Verify detected block types',
        detail:
          'Check that each paragraph is tagged properly (Paper Title, Abstract Heading, Abstract Body, Headings 1–5, Body Paragraph, Block Quote, List Item, Table/Figure Caption, References Heading, or Reference Entry). You can reassign any block’s type with a dropdown.',
      },
      {
        title: 'Inspect the Change Report & flagged items',
        detail:
          'Open the Change Report tab to see exactly what Formattix converted—and which citations looked uncertain. Instead of silently guessing, Formattix flags ambiguous references so you can review or import clean BibTeX/RIS/CSV data.',
      },
      {
        title: 'Download your formatted .docx & Report (.txt)',
        detail:
          'Click Download .docx for your cleaned manuscript and Report (.txt) for a plain-text summary of all formatting changes to attach or keep for your records.',
      },
    ],
    tips: [
      'Before uploading, make sure every reference entry sits on its own paragraph in Word rather than separated by manual line breaks (Shift+Enter).',
      'Review tables, embedded graphics, and page breaks inside Microsoft Word after downloading to make sure they align cleanly with your instructor’s rubric.',
    ],
    customTable: 'files',
    cta: {
      label: 'Open Format Workspace',
      tab: 'formatter',
    },
  },
  {
    id: 'citations',
    number: '06',
    title: 'Importing References (BibTeX, RIS & CSV)',
    shortTitle: 'Import References',
    subtitle: 'Bulk-import citations from Zotero, Mendeley, EndNote, Google Scholar, or Excel',
    icon: Library,
    theme: {
      border: 'border-amber-200',
      headerBg: 'bg-gradient-to-r from-amber-50 to-orange-50/60',
      headerHover: 'hover:from-amber-100/80 hover:to-orange-100/60',
      iconBg: 'bg-amber-600 text-white',
      numberText: 'text-amber-700',
      headingText: 'text-amber-950',
      tipBg: 'bg-amber-50/80',
      tipBorder: 'border-amber-200',
      tipText: 'text-amber-950',
      dotColor: 'bg-amber-600',
      buttonText: 'text-amber-900',
      buttonBg: 'bg-amber-100',
      buttonHover: 'hover:bg-amber-200/80',
      stepBg: 'bg-amber-100',
      stepText: 'text-amber-900',
    },
    keywords: 'references bibtex bib ris csv upload import template zotero mendeley endnote google scholar citation sorting apa mla',
    overview:
      'Skip tedious manual typing! Both Compose Studio and the Format workspace support direct upload or paste import of BibTeX (.bib), RIS (.ris), and CSV (.csv) reference files—processed 100% locally in your browser.',
    steps: [
      {
        title: 'Export from your reference manager',
        detail:
          'Download your bibliography as BibTeX (.bib) from Google Scholar/Zotero/Overleaf, RIS (.ris) from EndNote/Mendeley/library databases, or spreadsheet CSV (.csv) from Excel/Google Sheets.',
      },
      {
        title: 'Need a starter spreadsheet? Download CSV Template',
        detail:
          'In either Compose or Format, click CSV Template (or Download CSV Template) to grab a ready-made spreadsheet with the exact column headers Formattix recognizes.',
      },
      {
        title: 'Upload a file or paste raw entries',
        detail:
          'Choose your .bib, .ris, or .csv file—or paste the text directly into the import box—and Formattix will parse every valid record in milliseconds.',
      },
      {
        title: 'Automatic APA 7 & MLA 9 compliance rules applied',
        detail:
          'Formattix automatically sorts entries (APA 7 sorts identical authors chronologically with n.d. first), italicizes the comma between journal title and volume in APA 7, uses (Eds.) vs. (Ed.) appropriately, abbreviates MLA 9 academic presses (e.g., University Press → UP), lowercases MLA 9 seasons, strips http(s):// from displayed non-DOI URLs, and appends Accessed dates.',
      },
    ],
    tips: [
      'Always verify DOIs with https://doi.org/ (and prefer DOIs over standard web URLs in both APA 7 and MLA 9).',
      'For edited books, include all editors in the editor field so Formattix formats "(Eds.)" in APA 7 and ", editors." in MLA 9 accurately.',
    ],
    cta: {
      label: 'Try Import in Compose',
      tab: 'compose',
    },
  },
  {
    id: 'cheat-sheet',
    number: '07',
    title: 'APA 7th vs. MLA 9th Quick Cheat Sheet',
    shortTitle: 'APA 7 vs. MLA 9',
    subtitle: 'Instant side-by-side reference for the most frequently checked formatting rules',
    icon: BookOpen,
    theme: {
      border: 'border-rose-200',
      headerBg: 'bg-gradient-to-r from-rose-50 to-pink-50/60',
      headerHover: 'hover:from-rose-100/80 hover:to-pink-100/60',
      iconBg: 'bg-rose-600 text-white',
      numberText: 'text-rose-700',
      headingText: 'text-rose-950',
      tipBg: 'bg-rose-50/80',
      tipBorder: 'border-rose-200',
      tipText: 'text-rose-950',
      dotColor: 'bg-rose-600',
      buttonText: 'text-rose-800',
      buttonBg: 'bg-rose-100',
      buttonHover: 'hover:bg-rose-200/80',
      stepBg: 'bg-rose-100',
      stepText: 'text-rose-800',
    },
    keywords: 'apa 7 mla 9 cheat sheet compare difference margin font spacing title page header appendix references works cited hanging indent block quote',
    overview:
      'Use this quick side-by-side card whenever you switch between courses or departments. For full rule coverage (journals, websites, interviews, legal citations, and more), open the Style Guides page.',
    steps: [
      {
        title: 'Check your instructor’s guidelines first',
        detail:
          'Both APA and MLA explicitly note that course instructors or target journals may customize specific preferences (such as font choice, cover page, or abstract). Always follow your assignment rubric when it differs from the default.',
      },
      {
        title: 'Watch out for section order differences',
        detail:
          'In APA 7th edition (Section 2.17), Appendices always come AFTER the References page, each starting on a new page. In MLA 9th edition, Endnotes appear on a separate page BEFORE the Works Cited list.',
      },
    ],
    tips: [
      'Formattix automatically handles these structural differences whenever you switch styles in Templates, Compose, or Format.',
    ],
    customTable: 'compare',
    cta: {
      label: 'Open Full Style Guides',
      tab: 'guide',
    },
  },
  {
    id: 'privacy-faq',
    number: '08',
    title: 'Privacy, Security & Troubleshooting',
    shortTitle: 'Privacy & FAQ',
    subtitle: 'How your data is protected and quick answers to common questions',
    icon: ShieldCheck,
    theme: {
      border: 'border-slate-300',
      headerBg: 'bg-gradient-to-r from-slate-100 to-blue-50/60',
      headerHover: 'hover:from-slate-200/70 hover:to-blue-100/60',
      iconBg: 'bg-[#061E45] text-white',
      numberText: 'text-slate-700',
      headingText: 'text-[#061E45]',
      tipBg: 'bg-slate-50',
      tipBorder: 'border-slate-200',
      tipText: 'text-slate-800',
      dotColor: 'bg-[#061E45]',
      buttonText: 'text-[#061E45]',
      buttonBg: 'bg-slate-200/80',
      buttonHover: 'hover:bg-slate-300/70',
      stepBg: 'bg-slate-200',
      stepText: 'text-slate-800',
    },
    keywords: 'privacy security faq help troubleshoot error pdf doc forgotten password passphrase group project co-author table note indent audit log',
    overview:
      'Formattix was designed so students, faculty, and researchers can prepare sensitive or unpublished manuscripts with total peace of mind.',
    steps: [
      {
        title: 'Zero document storage',
        detail:
          'Uploaded .docx files, composed text, abstracts, tables, embedded images, reference entries, and downloaded outputs stay strictly inside your browser memory and device storage.',
      },
      {
        title: 'Minimal audit log only',
        detail:
          'After Google Sign-In, only the account email, display name, server timestamp, operation type (e.g., template download), and chosen base style (APA 7, MLA 9, or Custom Format base) are recorded—protected by server-enforced Firestore security rules.',
      },
      {
        title: 'Still have a question?',
        detail:
          'Browse the expandable Troubleshooting & FAQ questions directly below or consult the official external APA 7 and MLA 9 manuals linked at the bottom of this page.',
      },
    ],
    tips: [
      'Always keep an unformatted master backup of important theses or dissertations in addition to your exported .docx file.',
    ],
    cta: {
      label: 'View Full Privacy Policy',
      tab: 'privacy',
    },
  },
];

const QUICK_PASTE_SHORTCUTS = [
  { syntax: '# Heading Text', result: 'Heading 1', styleNote: 'APA 7: Centered, Bold · MLA 9: Flush Left, Bold' },
  { syntax: '## Subheading', result: 'Heading 2', styleNote: 'APA 7: Flush Left, Bold · MLA 9: Flush Left, Italic' },
  { syntax: '### Sub-subheading', result: 'Heading 3', styleNote: 'APA 7: Flush Left, Bold Italic · MLA 9: Centered, Bold' },
  { syntax: '#### Deeper Heading', result: 'Heading 4', styleNote: 'APA 7: Indented, Bold, Period · MLA 9: Centered, Italic' },
  { syntax: '##### Deepest Heading', result: 'Heading 5', styleNote: 'APA 7: Indented, Bold Italic, Period · MLA 9: Flush Left, Underlined' },
  { syntax: '> Quoted passage…', result: 'Block Quote', styleNote: '0.5 in left indent, double-spaced, no quotation marks' },
  { syntax: 'Regular text line', result: 'Body Paragraph', styleNote: 'Double-spaced with 0.5 in first-line indent' },
];

const STYLE_CHEAT_ROWS = [
  { aspect: 'Margins & Spacing', apa7: '1 in all sides · Double-spaced', mla9: '1 in all sides · Double-spaced' },
  { aspect: 'Opening Page', apa7: 'Dedicated Title Page (Student or Professional)', mla9: 'No cover page (4-line header; group projects list each co-author on their own line)' },
  { aspect: 'Page Header', apa7: 'Page # top-right; ALL-CAPS short title (≤50 chars) on Professional papers', mla9: 'Author Last Name + Page # top-right (0.5 in from top)' },
  { aspect: 'Opening Heading', apa7: 'Do NOT add an "Introduction" H1 (paper title acts as intro heading)', mla9: 'Centered paper title in Title Case (no bold, italics, or underline)' },
  { aspect: 'Block Quotations', apa7: '40+ words · 0.5 in indent · period BEFORE (Author, Year, p. #)', mla9: 'More than 4 lines prose · 0.5 in indent · period BEFORE (Author #)' },
  { aspect: 'References Heading', apa7: 'References (Centered, Bold, new page)', mla9: 'Works Cited (Centered, plain text, new page)' },
  { aspect: 'Appendices / Notes', apa7: 'Appendices placed AFTER References (each on new page)', mla9: 'Endnotes placed BEFORE Works Cited (new page)' },
  { aspect: 'Table & Figure Notes', apa7: 'Flush-left Note. directly below table/figure (no extra gap)', mla9: 'Table Source/Notes flush-left below; Fig. caption below image' },
];

const FILE_FORMAT_ROWS = [
  { format: '.docx', purpose: 'Upload to Format & export from all studios', support: 'Supported directly', statusClass: 'text-emerald-700 font-semibold' },
  { format: '.formattix.json', purpose: 'Save & resume Compose drafts (AES-256-GCM encrypted by default)', support: 'Supported directly', statusClass: 'text-emerald-700 font-semibold' },
  { format: '.bib / .ris / .csv', purpose: 'Bulk-import citations in Compose & Format', support: 'Supported directly', statusClass: 'text-emerald-700 font-semibold' },
  { format: '.txt', purpose: 'Change Report summary exported from Format', support: 'Export supported', statusClass: 'text-sky-700 font-semibold' },
  { format: '.doc / .pdf', purpose: 'Legacy Word or PDF manuscripts', support: 'Convert to .docx first', statusClass: 'text-amber-700 font-semibold' },
];

const FAQ_ITEMS = [
  {
    q: 'Why does Formattix ask for sign-in and admin approval?',
    a: 'Browsing the site, previews, Style Guides, and this User Manual are completely open. To protect usage, every upload and download (.docx, .formattix.json, .style.json, .bib/.ris/.csv, images, PDF manual, CSV template, and change reports) requires Google Sign-In and administrator approval—without approval, no user can upload or download files.',
  },
  {
    q: 'Can I upload a PDF, Google Doc, or old .doc file directly?',
    a: 'No—only modern Word (.docx) files are accepted so Formattix can read exact paragraph XML styles, italics, and structure cleanly. In Google Docs choose File → Download → Microsoft Word (.docx); in Word choose Save As → .docx.',
  },
  {
    q: 'I forgot the passphrase for my encrypted .formattix.json file. Can you recover it?',
    a: 'No. Because encryption runs entirely inside your browser using PBKDF2-SHA256 and AES-256-GCM and your passphrase is never sent to or stored on any server, it cannot be reset or recovered. We recommend saving passphrases in a password manager.',
  },
  {
    q: 'Where did the "Introduction" heading go in APA 7 Compose samples?',
    a: 'Per APA 7th Edition guidelines, the first section of a paper is assumed to be the introduction, so you should NOT label it with a Heading 1 called "Introduction." Your bold centered paper title at the top of page 2 serves as the opening heading.',
  },
  {
    q: 'How do I format a group project header in MLA 9?',
    a: 'In Compose Studio, switch to MLA 9 and add multiple authors inside 01. Publication Details. Formattix automatically lists each co-author on their own line at the top left of page 1 before the instructor, course, and date.',
  },
  {
    q: 'Where are the official APA 7 and MLA 9 reference guides?',
    a: 'Formattix links directly to the official online style manuals (APA Style, MLA Style Center, Purdue OWL, Douglas College Library, and DOI.org) in both the Style Guides tab and the section right below—no third-party PDFs are bundled inside the repository.',
  },
];

export function UserManualView({ onNavigate, requireAuth }: UserManualViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [openIds, setOpenIds] = useState<string[]>(['getting-started', 'templates']);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!normalizedQuery) return MANUAL_SECTIONS;
    return MANUAL_SECTIONS.filter((sec) => {
      const hay = [
        sec.title,
        sec.subtitle,
        sec.overview,
        sec.keywords,
        ...sec.steps.map((s) => `${s.title} ${s.detail}`),
        ...sec.tips,
        sec.warning ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [normalizedQuery]);

  const filteredFaqs = useMemo(() => {
    if (!normalizedQuery) return FAQ_ITEMS;
    return FAQ_ITEMS.filter((item) =>
      `${item.q} ${item.a}`.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const isSectionOpen = (id: string) =>
    normalizedQuery.length > 0 || openIds.includes(id);

  const toggleSection = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const SECTION_PDF_COLORS: Record<string, { accent: RgbTuple; soft: RgbTuple; border: RgbTuple }> = {
    'getting-started': { accent: [2, 132, 199], soft: [240, 249, 255], border: [186, 230, 253] },
    templates: { accent: [13, 148, 136], soft: [240, 253, 250], border: [153, 246, 228] },
    compose: { accent: [0, 82, 165], soft: [239, 246, 255], border: [191, 219, 254] },
    drafts: { accent: [5, 150, 105], soft: [236, 253, 245], border: [167, 243, 208] },
    formatter: { accent: [79, 70, 229], soft: [238, 242, 255], border: [199, 210, 254] },
    citations: { accent: [217, 119, 6], soft: [255, 251, 235], border: [253, 230, 138] },
    'cheat-sheet': { accent: [225, 29, 72], soft: [255, 241, 242], border: [254, 205, 211] },
    'privacy-faq': { accent: [6, 30, 69], soft: [241, 245, 249], border: [203, 213, 225] },
  };

  const QUICK_START_RGB: RgbTuple[] = [
    [2, 132, 199],
    [13, 148, 136],
    [79, 70, 229],
    [5, 150, 105],
  ];

  const handleDownloadPdf = () => {
    requireAuth('download the Formattix User Manual (PDF)', () => {
      setPdfNotice(null);
      setDownloadingPdf(true);
      try {
        const blob = generateUserManualPdf({
          quickStart: QUICK_START_STEPS.map((item, idx) => ({
            step: item.step,
            title: item.title,
            description: item.description,
            rgb: QUICK_START_RGB[idx] ?? [0, 122, 130],
          })),
          sections: MANUAL_SECTIONS.map((sec) => {
            const palette = SECTION_PDF_COLORS[sec.id] ?? {
              accent: [0, 82, 165],
              soft: [239, 246, 255],
              border: [191, 219, 254],
            };
            return {
              id: sec.id,
              number: sec.number,
              title: sec.title,
              shortTitle: sec.shortTitle,
              subtitle: sec.subtitle,
              accentRgb: palette.accent,
              softRgb: palette.soft,
              borderRgb: palette.border,
              overview: sec.overview,
              steps: sec.steps,
              tips: sec.tips,
              warning: sec.warning,
              customTable: sec.customTable,
            };
          }),
          shortcuts: QUICK_PASTE_SHORTCUTS,
          fileFormats: FILE_FORMAT_ROWS.map((r) => ({
            format: r.format,
            purpose: r.purpose,
            support: r.support,
          })),
          styleCompare: STYLE_CHEAT_ROWS,
          faqs: FAQ_ITEMS,
          officialLinks: OFFICIAL_STYLE_LINKS,
        });

        triggerPdfDownload(blob, 'Formattix_User_Manual.pdf');
        void logUserActivity({
          jobType: 'download_manual_pdf',
          targetStyle: 'none',
          paperMode: 'none',
          detail: 'Downloaded User Manual PDF',
        });
        setPdfNotice('Downloaded Formattix_User_Manual.pdf');
        window.setTimeout(() => setPdfNotice(null), 4000);
      } catch (err) {
        setPdfNotice(
          err instanceof Error ? `PDF export failed: ${err.message}` : 'Could not generate PDF.'
        );
      } finally {
        setDownloadingPdf(false);
      }
    });
  };

  const jumpToSection = (id: string) => {
    if (!openIds.includes(id)) {
      setOpenIds((prev) => [...prev, id]);
    }
    requestAnimationFrame(() => {
      const el = document.getElementById(`manual-section-${id}`);
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 104;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    });
  };

  const allOpen = openIds.length === MANUAL_SECTIONS.length;

  const handleToggleAll = () => {
    if (allOpen) {
      setOpenIds([]);
    } else {
      setOpenIds(MANUAL_SECTIONS.map((s) => s.id));
    }
  };

  return (
    <div className="manual-print-root mx-auto max-w-[1320px] px-4 py-8 sm:px-6 sm:py-10">
      {/* Vibrant Hero Banner */}
      <section className="manual-print-card relative overflow-hidden rounded-2xl border border-[#0E346C] bg-gradient-to-br from-[#041633] via-[#072B66] to-[#007A82] p-6 text-white shadow-[0_12px_32px_rgba(4,22,51,0.2)] sm:p-9">
        <div
          className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-[#2DD4CF]/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-[#38BDF8]/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold tracking-wide text-[#7DECE8]">
              Complete Handbook · 8 Color-Coded Chapters · APA 7th &amp; MLA 9th
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white text-balance sm:text-4xl">
              Formattix User Manual
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#D4E4F7] sm:text-[15px]">
              Everything you need to generate custom placeholder templates, compose polished manuscripts, import BibTeX/RIS/CSV citations, encrypt local drafts, and format Word (<span className="font-mono text-[#7DECE8]">.docx</span>) papers—explained step by step.
            </p>
          </div>

          {/* Search & Expand Controls */}
          <div className="no-print flex w-full flex-col gap-2.5 sm:flex-row sm:flex-wrap lg:w-auto lg:min-w-[380px] lg:justify-end">
            <div className="relative flex-1 min-w-[210px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#072B66]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search manual (e.g., BibTeX, encryption, APA)…"
                aria-label="Search user manual"
                className="w-full rounded-lg border border-white/30 bg-white py-2.5 pr-9 pl-10 text-sm text-[#061E45] placeholder:text-[#6E829B] shadow-sm focus:border-[#2DD4CF] focus:outline-none focus:ring-2 focus:ring-[#2DD4CF]/60"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#6E829B] hover:bg-slate-100 hover:text-[#061E45] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleAll}
                className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {allOpen ? (
                  <>
                    <ChevronsDownUp className="h-4 w-4 text-[#7DECE8]" aria-hidden="true" />
                    <span>Collapse All</span>
                  </>
                ) : (
                  <>
                    <ChevronsUpDown className="h-4 w-4 text-[#7DECE8]" aria-hidden="true" />
                    <span>Expand All</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
                className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg bg-[#2DD4CF] px-4 py-2.5 text-xs font-bold text-[#041633] shadow-sm transition-colors hover:bg-[#5EEAD4] disabled:opacity-70 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{downloadingPdf ? 'Generating…' : 'Download PDF'}</span>
              </button>
            </div>
            {pdfNotice && (
              <p className="w-full text-right text-xs font-medium text-[#7DECE8]">
                {pdfNotice}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Colorful 4-Step Quick Start Roadmap */}
      <section className="mt-8" aria-label="Quick start roadmap">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[var(--color-brand-navy)] sm:text-xl">
            Quick Start in 4 Easy Steps
          </h2>
          <span className="text-xs text-[var(--color-ink-faint)]">
            Jump straight into any tool
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_START_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-transform duration-150 hover:-translate-y-0.5 ${item.colorClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`flex h-9 w-9 items-center justify-center rounded-lg shadow-sm ${item.iconBg}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-semibold text-[var(--color-ink-muted)] tabular-nums">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-sm font-semibold text-[var(--color-brand-navy)]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                    {item.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(item.tab)}
                  className="mt-4 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[var(--color-brand-blue)] transition-colors hover:text-[var(--color-brand-navy)] cursor-pointer"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Content: Sticky Table of Contents + Color-Coded Sections */}
      <div className="manual-print-grid mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Sidebar Table of Contents */}
        <aside className="no-print lg:sticky lg:top-[104px] lg:self-start">
          <div className="rounded-xl border border-[var(--color-line)] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[var(--color-brand-navy)]">
                Table of Contents
              </h2>
              <span className="text-xs text-[var(--color-ink-faint)] tabular-nums">
                {MANUAL_SECTIONS.length} sections
              </span>
            </div>
            <nav className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-1" aria-label="User manual sections">
              {MANUAL_SECTIONS.map((sec) => {
                const isActive = isSectionOpen(sec.id);
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpToSection(sec.id)}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--color-surface-subtle)] text-[var(--color-brand-navy)] font-semibold'
                        : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)]/70 hover:text-[var(--color-brand-navy)]'
                    }`}
                  >
                    <span className={`h-2 w-2 shrink-0 rounded-full ${sec.theme.dotColor}`} aria-hidden="true" />
                    <span className="font-mono text-[11px] text-[var(--color-ink-faint)] tabular-nums">
                      {sec.number}
                    </span>
                    <span className="truncate">{sec.shortTitle}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Right Column: Section-Wise Accordion Guides */}
        <div className="min-w-0 space-y-5">
          {filteredSections.length === 0 ? (
            <div className="rounded-xl border border-[var(--color-line)] bg-white p-10 text-center">
              <HelpCircle className="mx-auto h-8 w-8 text-[var(--color-ink-faint)]" aria-hidden="true" />
              <h3 className="mt-3 text-base font-semibold text-[var(--color-brand-navy)]">
                No matching sections found
              </h3>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                Try searching for a simpler word like &ldquo;template&rdquo;, &ldquo;BibTeX&rdquo;, &ldquo;encryption&rdquo;, or &ldquo;APA&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[var(--color-brand-navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-brand-blue)] cursor-pointer"
              >
                Show All Sections
              </button>
            </div>
          ) : (
            filteredSections.map((sec) => {
              const Icon = sec.icon;
              const isOpen = isSectionOpen(sec.id);
              const t = sec.theme;
              return (
                <article
                  key={sec.id}
                  id={`manual-section-${sec.id}`}
                  className={`manual-print-card overflow-hidden rounded-2xl border bg-white shadow-[0_2px_10px_rgba(6,30,69,0.03)] ${t.border}`}
                >
                  {/* Color-Coded Section Header */}
                  <button
                    type="button"
                    onClick={() => toggleSection(sec.id)}
                    aria-expanded={isOpen}
                    className={`flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors cursor-pointer sm:px-6 sm:py-5 ${t.headerBg} ${t.headerHover} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-brand-teal)]`}
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm ${t.iconBg}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className={`text-xs font-semibold tabular-nums ${t.numberText}`}>
                          Section {sec.number} · {sec.steps.length} steps
                        </div>
                        <h3 className={`mt-0.5 font-display text-lg font-semibold leading-snug sm:text-xl ${t.headingText}`}>
                          {sec.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[var(--color-ink-muted)] sm:text-sm">
                          {sec.subtitle}
                        </p>
                      </div>
                    </div>

                    <ChevronDown
                      className={`h-5 w-5 shrink-0 transition-transform duration-200 ${t.numberText} ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {/* Expanded Section Content */}
                  {isOpen && (
                    <div className="space-y-6 border-t border-[var(--color-line)]/80 px-5 py-6 sm:px-6">
                      <p className="max-w-3xl text-sm leading-relaxed text-[var(--color-ink-muted)] sm:text-[15px]">
                        {sec.overview}
                      </p>

                      {/* Numbered Step Cards */}
                      <ol className="space-y-3">
                        {sec.steps.map((step, idx) => (
                          <li
                            key={step.title}
                            className="flex gap-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-subtle)]/40 p-4"
                          >
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold tabular-nums ${t.stepBg} ${t.stepText}`}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <h4 className="text-sm font-semibold text-[var(--color-brand-navy)]">
                                {step.title}
                              </h4>
                              <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                                {step.detail}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>

                      {/* Optional Contextual Reference Table */}
                      {sec.customTable === 'shortcuts' && (
                        <div className="overflow-x-auto rounded-xl border border-blue-200">
                          <table className="w-full min-w-[580px] border-collapse text-left text-xs sm:text-sm">
                            <thead>
                              <tr className="border-b border-blue-200 bg-blue-50/80">
                                <th className="px-4 py-3 font-semibold text-[#061E45]">Quick Paste Syntax</th>
                                <th className="px-4 py-3 font-semibold text-[#061E45]">Creates Block</th>
                                <th className="px-4 py-3 font-semibold text-[#061E45]">Automatic Formatting</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-blue-100 bg-white">
                              {QUICK_PASTE_SHORTCUTS.map((row) => (
                                <tr key={row.syntax} className="hover:bg-blue-50/30">
                                  <td className="px-4 py-2.5 font-mono text-xs text-blue-800 whitespace-nowrap">
                                    {row.syntax}
                                  </td>
                                  <td className="px-4 py-2.5 font-medium text-[#061E45] whitespace-nowrap">
                                    {row.result}
                                  </td>
                                  <td className="px-4 py-2.5 text-[var(--color-ink-muted)]">
                                    {row.styleNote}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {sec.customTable === 'files' && (
                        <div className="overflow-x-auto rounded-xl border border-indigo-200">
                          <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                            <thead>
                              <tr className="border-b border-indigo-200 bg-indigo-50/80">
                                <th className="px-4 py-3 font-semibold text-indigo-950">File Type</th>
                                <th className="px-4 py-3 font-semibold text-indigo-950">What It Is Used For</th>
                                <th className="px-4 py-3 font-semibold text-indigo-950">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-indigo-100 bg-white">
                              {FILE_FORMAT_ROWS.map((row) => (
                                <tr key={row.format} className="hover:bg-indigo-50/30">
                                  <td className="px-4 py-2.5 font-mono text-xs font-medium text-indigo-900 whitespace-nowrap">
                                    {row.format}
                                  </td>
                                  <td className="px-4 py-2.5 text-[var(--color-ink-muted)]">
                                    {row.purpose}
                                  </td>
                                  <td className={`px-4 py-2.5 whitespace-nowrap ${row.statusClass}`}>
                                    {row.support}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {sec.customTable === 'compare' && (
                        <div className="overflow-x-auto rounded-xl border border-rose-200">
                          <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
                            <thead>
                              <tr className="border-b border-rose-200 bg-rose-50/80">
                                <th className="px-4 py-3 font-semibold text-rose-950 w-1/5">Element</th>
                                <th className="px-4 py-3 font-semibold text-teal-900 w-2/5">APA 7th Edition</th>
                                <th className="px-4 py-3 font-semibold text-[#0052A5] w-2/5">MLA 9th Edition</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-rose-100 bg-white">
                              {STYLE_CHEAT_ROWS.map((row) => (
                                <tr key={row.aspect} className="hover:bg-rose-50/30">
                                  <td className="px-4 py-2.5 font-semibold text-[#061E45]">
                                    {row.aspect}
                                  </td>
                                  <td className="px-4 py-2.5 text-[var(--color-ink-muted)]">
                                    {row.apa7}
                                  </td>
                                  <td className="px-4 py-2.5 text-[var(--color-ink-muted)]">
                                    {row.mla9}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Security / Recovery Callout Warning */}
                      {sec.warning && (
                        <div className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                          <p className="leading-relaxed">{sec.warning}</p>
                        </div>
                      )}

                      {/* Helpful Pro Tips */}
                      {sec.tips.length > 0 && (
                        <div className={`rounded-xl border p-4 ${t.tipBg} ${t.tipBorder}`}>
                          <div className={`flex items-center gap-2 text-xs font-semibold ${t.tipText}`}>
                            <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Helpful Tips</span>
                          </div>
                          <ul className={`mt-2 space-y-1.5 text-sm leading-relaxed ${t.tipText}`}>
                            {sec.tips.map((tip) => (
                              <li key={tip} className="flex gap-2">
                                <CheckCircle2 className="mt-1 h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Section Action Button */}
                      {sec.cta && (
                        <div className="no-print flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => onNavigate(sec.cta!.tab)}
                            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${t.buttonBg} ${t.buttonText} ${t.buttonHover}`}
                          >
                            <span>{sec.cta.label}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}

          {/* Expandable FAQ Block */}
          {filteredFaqs.length > 0 && (
            <section className="rounded-2xl border border-[var(--color-line)] bg-white p-6">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E6F7F7] text-[#007A82]">
                  <HelpCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-xl font-semibold text-[var(--color-brand-navy)]">
                    Frequently Asked Questions
                  </h2>
                  <p className="text-xs text-[var(--color-ink-faint)]">
                    Quick answers to the most common questions from students &amp; researchers
                  </p>
                </div>
              </div>

              <div className="divide-y divide-[var(--color-line)]">
                {filteredFaqs.map((faq, idx) => {
                  const isOpen = normalizedQuery.length > 0 || openFaqIdx === idx;
                  return (
                    <div key={faq.q} className="py-1">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-4 py-3 text-left text-sm font-semibold text-[var(--color-brand-navy)] hover:text-[var(--color-brand-blue)] cursor-pointer"
                      >
                        <span>{faq.q}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[var(--color-brand-teal-dark)] transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen && (
                        <p className="pb-3 pr-8 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                          {faq.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Official External Reference Links */}
          <section className="rounded-2xl border border-[var(--color-line)] bg-gradient-to-br from-[#F8FBFF] to-[#EEF7F7] p-6">
            <h2 className="font-display text-xl font-semibold text-[var(--color-brand-navy)]">
              Official External Style Manuals
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Need specialized citation rules (legal cases, archival sources, interviews, or multi-volume editions)? Open these official external guides directly:
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {OFFICIAL_STYLE_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col justify-between rounded-xl border border-[var(--color-line)] bg-white p-4 transition-colors hover:border-[var(--color-brand-teal)]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-ink-faint)]">
                      <span className="font-semibold text-[var(--color-brand-teal-dark)]">
                        {link.style}
                      </span>
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0 text-[var(--color-ink-faint)] group-hover:text-[var(--color-brand-blue)]"
                        aria-hidden="true"
                      />
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-[var(--color-brand-navy)] group-hover:text-[var(--color-brand-blue)]">
                      {link.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                      {link.organization}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

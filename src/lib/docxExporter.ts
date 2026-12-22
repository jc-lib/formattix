import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Header,
  ImageRun,
  LineNumberRestartFormat,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun as DocxTextRun,
  WidthType,
} from 'docx';
import type {
  ChangeItem,
  CitationRecord,
  DocumentBlock,
  FormattingOptions,
  InTextMatch,
  MediaAuditItem,
  TextRun,
} from '../types/document';
import { applySmartQuotes, extractPrimaryLastName, formatShortTitle, toTitleCase } from './caseUtils';
import { formatCitationToRuns, getAuthorGroupKey, sortCitations } from './citationEngine';
import { getFontOption, PAGE_SIZES, STYLE_PROFILES } from './styleProfiles';

function applyTextTransforms(
  rawText: string,
  options: FormattingOptions,
  blockId: string,
  inTextMatches: InTextMatch[]
): string {
  let out = rawText;

  if (options.applyInTextConversion) {
    const matchesForBlock = inTextMatches.filter(
      (m) => m.blockId === blockId && m.status === 'converted' && m.original !== m.converted
    );
    for (const m of matchesForBlock) {
      out = out.replace(m.original, m.converted);
    }
  }

  if (options.applySmartQuotes) {
    out = applySmartQuotes(out);
  }

  return out;
}

function buildDocxRuns(
  runs: TextRun[],
  fontName: string,
  sizeHalfPt: number,
  extra?: { forceBold?: boolean; forceItalic?: boolean; forceUnderline?: boolean }
): (DocxTextRun | ExternalHyperlink)[] {
  return runs.map((r) => {
    const tr = new DocxTextRun({
      text: r.text,
      font: fontName,
      size: sizeHalfPt,
      bold: extra?.forceBold ?? r.bold,
      italics: extra?.forceItalic ?? r.italic,
      underline: extra?.forceUnderline || r.underline ? {} : undefined,
      superScript: r.superscript,
      subScript: r.subscript,
      color: '000000',
    });

    if (r.href && /^https?:\/\//i.test(r.href)) {
      return new ExternalHyperlink({
        link: r.href,
        children: [tr],
      });
    }
    return tr;
  });
}

function fitImageWithinBox(
  widthPx: number,
  heightPx: number,
  maxWidth = 480,
  maxHeight = 360
): { width: number; height: number } {
  const w = Math.max(1, widthPx);
  const h = Math.max(1, heightPx);
  const scale = Math.min(1, maxWidth / w, maxHeight / h);
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

function makeParagraph(
  children: (DocxTextRun | ExternalHyperlink)[],
  opts?: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    firstLine?: number;
    leftIndent?: number;
    hanging?: number;
    pageBreakBefore?: boolean;
    lineSpacingTwip?: number;
  }
): Paragraph {
  return new Paragraph({
    children,
    alignment: opts?.alignment ?? AlignmentType.LEFT,
    spacing: { line: opts?.lineSpacingTwip ?? 480, before: 0, after: 0 },
    indent:
      opts?.firstLine || opts?.leftIndent || opts?.hanging
        ? {
            firstLine: opts.firstLine,
            left: opts.leftIndent,
            hanging: opts.hanging,
          }
        : undefined,
    pageBreakBefore: opts?.pageBreakBefore,
  });
}

export async function exportDocumentToDocx(params: {
  blocks: DocumentBlock[];
  citations: CitationRecord[];
  inTextMatches?: InTextMatch[];
  mediaAudit?: MediaAuditItem[];
  options: FormattingOptions;
  fileName: string;
}): Promise<void> {
  const { blocks, citations, options, fileName } = params;
  const inTextMatches = params.inTextMatches ?? [];
  const mediaAudit = params.mediaAudit ?? [];

  const custom = options.customStyle;
  const profile = STYLE_PROFILES[options.targetStyle];
  const font = getFontOption(custom ? custom.fontId : options.fontId);
  const pageSize = PAGE_SIZES[custom ? custom.pageSize : options.pageSize];
  const sizeHalfPt = Math.round((custom ? custom.fontSizePt : font.defaultSizePt) * 2);
  const lineTwip = Math.round((custom ? custom.lineSpacing : 2) * 240);
  const bodyAlign =
    custom?.alignment === 'justify' ? AlignmentType.BOTH : AlignmentType.LEFT;
  const firstLineTwip = custom
    ? Math.round(custom.firstLineIndentIn * 1440)
    : 720;
  const isNumberedRefs = custom?.citationSystem === 'numbered';
  const meta = options.metadata;

  const isApa = custom ? custom.citationSystem !== 'mla9' : options.targetStyle === 'apa7';
  const isApaPro = isApa && options.paperMode === 'professional';
  const isBlind = Boolean(custom?.blindReview);
  const authorLastName = isBlind ? 'Anonymous' : extractPrimaryLastName(meta.author || 'Author');
  const shortTitle = formatShortTitle(meta.runningHead || meta.title || 'RUNNING HEAD', 50);

  const mp = (
    children: (DocxTextRun | ExternalHyperlink)[],
    opts?: {
      alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
      firstLine?: number;
      leftIndent?: number;
      hanging?: number;
      pageBreakBefore?: boolean;
    }
  ) => makeParagraph(children, { ...opts, lineSpacingTwip: lineTwip });

  // Build Running Header
  const headerChildren: DocxTextRun[] = [];
  const effectiveHeaderStyle = custom
    ? custom.headerStyle
    : isApaPro
    ? 'short_title_and_page'
    : !isApa
    ? 'author_and_page'
    : 'page_only';
  const hasLeftHeaderText =
    effectiveHeaderStyle === 'short_title_and_page' ||
    (effectiveHeaderStyle === 'custom_text' && Boolean(custom?.customHeaderText.trim()));

  if (effectiveHeaderStyle === 'short_title_and_page') {
    headerChildren.push(
      new DocxTextRun({
        text: `${shortTitle}\t`,
        font: font.docxName,
        size: sizeHalfPt,
        color: '000000',
      })
    );
  } else if (effectiveHeaderStyle === 'custom_text' && custom?.customHeaderText.trim()) {
    headerChildren.push(
      new DocxTextRun({
        text: `${custom.customHeaderText.trim()}\t`,
        font: font.docxName,
        size: sizeHalfPt,
        color: '000000',
      })
    );
  } else if (effectiveHeaderStyle === 'author_and_page' && !isBlind) {
    headerChildren.push(
      new DocxTextRun({
        text: `${authorLastName} `,
        font: font.docxName,
        size: sizeHalfPt,
        color: '000000',
      })
    );
  }
  if (effectiveHeaderStyle !== 'none') {
    headerChildren.push(
      new DocxTextRun({
        children: [PageNumber.CURRENT],
        font: font.docxName,
        size: sizeHalfPt,
        color: '000000',
      })
    );
  }

  const header =
    effectiveHeaderStyle === 'none'
      ? undefined
      : new Header({
          children: [
            new Paragraph({
              alignment: hasLeftHeaderText ? AlignmentType.LEFT : AlignmentType.RIGHT,
              spacing: { before: 0, after: 0, line: 240 },
              children: headerChildren,
              tabStops: hasLeftHeaderText
                ? [
                    {
                      type: 'right',
                      position:
                        pageSize.widthTwip -
                        Math.round(((custom?.marginLeftIn ?? 1) + (custom?.marginRightIn ?? 1)) * 1440),
                    },
                  ]
                : undefined,
            }),
          ],
        });

  const docChildren: (Paragraph | Table)[] = [];
  const makeTextRun = (text: string, opts?: { bold?: boolean; italic?: boolean }) =>
    new DocxTextRun({
      text,
      font: font.docxName,
      size: sizeHalfPt,
      bold: opts?.bold,
      italics: opts?.italic,
      color: '000000',
    });

  // ---- Title Page (APA 7, optional MLA cover page, or Custom separateTitlePage) ----
  const showSeparateTitlePage = custom
    ? custom.separateTitlePage
    : isApa || options.includeMlaCoverPage;
  const docTitle = meta.title.trim() || blocks.find((b) => b.type === 'title')?.runs.map((r) => r.text).join('') || 'Untitled Document';

  if (showSeparateTitlePage) {
    for (let i = 0; i < 3; i++) {
      docChildren.push(mp([makeTextRun('')]));
    }
    docChildren.push(
      mp([makeTextRun(toTitleCase(docTitle, options.targetStyle), { bold: isApa })], {
        alignment: AlignmentType.CENTER,
      })
    );
    docChildren.push(mp([makeTextRun('')]));

    if (isBlind) {
      docChildren.push(
        mp([makeTextRun('[Author Name(s), Affiliation(s), and ORCID Omitted for Double-Blind Review]', { italic: true })], {
          alignment: AlignmentType.CENTER,
        })
      );
    } else {

    const authorEntries = meta.authorsList?.filter((a) => a.name.trim() || a.affiliation.trim()) ?? [];
    if (authorEntries.length > 0) {
      const uniqueAffs = Array.from(
        new Set(authorEntries.map((a) => a.affiliation.trim()).filter(Boolean))
      );
      if (uniqueAffs.length <= 1) {
        const namesLine = authorEntries.map((a) => a.name.trim()).filter(Boolean).join(', ');
        if (namesLine) {
          docChildren.push(mp([makeTextRun(namesLine)], { alignment: AlignmentType.CENTER }));
        }
        if (uniqueAffs[0]) {
          docChildren.push(mp([makeTextRun(uniqueAffs[0])], { alignment: AlignmentType.CENTER }));
        }
      } else {
        const authorRuns: DocxTextRun[] = [];
        authorEntries.forEach((a, idx) => {
          if (idx > 0) authorRuns.push(makeTextRun(', '));
          authorRuns.push(makeTextRun(a.name.trim()));
          const affIdx = uniqueAffs.indexOf(a.affiliation.trim());
          if (affIdx >= 0) {
            authorRuns.push(
              new DocxTextRun({
                text: String(affIdx + 1),
                font: font.docxName,
                size: sizeHalfPt,
                superScript: true,
                color: '000000',
              })
            );
          }
        });
        docChildren.push(mp(authorRuns, { alignment: AlignmentType.CENTER }));
        uniqueAffs.forEach((aff, idx) => {
          docChildren.push(
            mp(
              [
                new DocxTextRun({
                  text: String(idx + 1),
                  font: font.docxName,
                  size: sizeHalfPt,
                  superScript: true,
                  color: '000000',
                }),
                makeTextRun(aff),
              ],
              { alignment: AlignmentType.CENTER }
            )
          );
        });
      }
    } else {
      const authorsLine = [meta.author, meta.coAuthors].filter(Boolean).join(', ');
      if (authorsLine) {
        docChildren.push(mp([makeTextRun(authorsLine)], { alignment: AlignmentType.CENTER }));
      }
      if (meta.affiliation) {
        docChildren.push(mp([makeTextRun(meta.affiliation)], { alignment: AlignmentType.CENTER }));
      }
    }

    if (meta.degreeProgram?.trim()) {
      docChildren.push(mp([makeTextRun(meta.degreeProgram.trim())], { alignment: AlignmentType.CENTER }));
    }

    if (isApa && options.paperMode === 'student') {
      if (meta.course) docChildren.push(mp([makeTextRun(meta.course)], { alignment: AlignmentType.CENTER }));
      if (meta.instructor) docChildren.push(mp([makeTextRun(meta.instructor)], { alignment: AlignmentType.CENTER }));
      if (meta.date) docChildren.push(mp([makeTextRun(meta.date)], { alignment: AlignmentType.CENTER }));
    } else if (isApaPro && meta.authorNote.trim()) {
      for (let i = 0; i < 3; i++) docChildren.push(mp([makeTextRun('')]));
      docChildren.push(mp([makeTextRun('Author Note', { bold: true })], { alignment: AlignmentType.CENTER }));
      const noteParagraphs = meta.authorNote
        .split(/\r?\n+/)
        .map((line) => line.trim())
        .filter(Boolean);
      for (const noteLine of noteParagraphs) {
        docChildren.push(mp([makeTextRun(noteLine)], { firstLine: firstLineTwip || undefined }));
      }
    } else if (!isApa) {
      if (meta.course) docChildren.push(mp([makeTextRun(meta.course)], { alignment: AlignmentType.CENTER }));
      if (meta.instructor) docChildren.push(mp([makeTextRun(meta.instructor)], { alignment: AlignmentType.CENTER }));
      if (meta.date) docChildren.push(mp([makeTextRun(meta.date)], { alignment: AlignmentType.CENTER }));
    }
    } // end !isBlind

    docChildren.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // ---- Abstract Page (if APA 7 and included) ----
  const existingAbstract = blocks.find((b) => b.type === 'abstractBody');
  const abstractText = meta.abstract.trim() || existingAbstract?.runs.map((r) => r.text).join('').trim() || '';
  if (
    (custom ? custom.includeAbstract : isApa && options.includeAbstractPage) &&
    abstractText
  ) {
    docChildren.push(mp([makeTextRun('Abstract', { bold: true })], { alignment: AlignmentType.CENTER }));
    docChildren.push(mp([makeTextRun(abstractText)], { alignment: bodyAlign })); // unindented
    const kwText = meta.keywords.trim().replace(/\.+$/, '');
    if (kwText && (custom ? custom.includeKeywords : true)) {
      docChildren.push(
        mp([makeTextRun('Keywords: ', { italic: true }), makeTextRun(kwText)], {
          firstLine: firstLineTwip || undefined,
        })
      );
    }
    if (showSeparateTitlePage) {
      docChildren.push(new Paragraph({ children: [new PageBreak()] }));
    }
  }

  // ---- MLA 9 First-Page Header Block (no cover page; group projects list each author on their own line) ----
  if (!isApa && !showSeparateTitlePage) {
    const mlaAuthorLines = isBlind
      ? ['[Author Name Omitted for Double-Blind Review]']
      : meta.authorsList && meta.authorsList.some((a) => a.name.trim())
      ? meta.authorsList.map((a) => a.name.trim()).filter(Boolean)
      : [
          meta.author,
          ...(meta.coAuthors
            ? meta.coAuthors.split(',').map((s) => s.trim())
            : []),
        ].filter((l) => l.trim());
    const mlaLines = [...mlaAuthorLines, meta.instructor, meta.course, meta.date].filter((l) => l.trim());
    for (const line of mlaLines) {
      docChildren.push(mp([makeTextRun(line)]));
    }
    docChildren.push(
      mp([makeTextRun(toTitleCase(docTitle, 'mla9'))], { alignment: AlignmentType.CENTER })
    );
  } else if (isApa) {
    // Repeat bold centered title at top of body page 1 (APA 7 rule)
    docChildren.push(
      mp([makeTextRun(toTitleCase(docTitle, 'apa7'), { bold: true })], {
        alignment: AlignmentType.CENTER,
      })
    );
  }

  // ---- Body & Appendix Split (APA 7 Section 2.17: Appendices go AFTER References) ----
  const allFlowBlocks = blocks.filter(
    (b) =>
      b.type !== 'title' &&
      b.type !== 'abstractHeading' &&
      b.type !== 'abstractBody' &&
      b.type !== 'keywords' &&
      b.type !== 'referenceHeading' &&
      b.type !== 'referenceEntry'
  );

  const appendixStartIdx = isApa
    ? allFlowBlocks.findIndex(
        (b) => b.type === 'heading1' && /^Appendix\b/i.test(b.runs.map((r) => r.text).join('').trim())
      )
    : -1;
  const bodyBlocks = appendixStartIdx >= 0 ? allFlowBlocks.slice(0, appendixStartIdx) : allFlowBlocks;
  const appendixBlocks = appendixStartIdx >= 0 ? allFlowBlocks.slice(appendixStartIdx) : [];

  let h1Count = 0;
  let h2Count = 0;
  let h3Count = 0;
  const renderFlowBlocks = (list: DocumentBlock[]) => {
    for (let i = 0; i < list.length; i++) {
      const block = list[i];
      const nextBlock = list[i + 1];

      // Check run-in APA 7 Levels 4 & 5
      if (isApa && (block.type === 'heading4' || block.type === 'heading5')) {
        const hText = block.runs.map((r) => r.text).join('').trim().replace(/\.?$/, '. ');
        const runChildren: (DocxTextRun | ExternalHyperlink)[] = [
          makeTextRun(toTitleCase(hText), { bold: true, italic: block.type === 'heading5' }),
        ];
        if (nextBlock && nextBlock.type === 'paragraph') {
          const nextRuns = nextBlock.runs.map((r) => ({
            ...r,
            text: applyTextTransforms(r.text, options, nextBlock.id, inTextMatches),
          }));
          runChildren.push(...buildDocxRuns(nextRuns, font.docxName, sizeHalfPt));
          i += 1;
        }
        docChildren.push(mp(runChildren, { firstLine: firstLineTwip || undefined, alignment: bodyAlign }));
        continue;
      }

      if (block.type === 'heading1') {
        const rawText = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
        const startsNewPage = /^Appendix\b/i.test(rawText);
        if (!startsNewPage && custom?.numberedHeadings && !/^\d+\./.test(rawText)) {
          h1Count += 1;
          h2Count = 0;
          h3Count = 0;
        }
        const prefix =
          !startsNewPage && custom?.numberedHeadings && !/^\d+\./.test(rawText)
            ? `${h1Count}. `
            : '';
        docChildren.push(
          mp([makeTextRun(`${prefix}${rawText}`, { bold: true })], {
            alignment: isApa && !custom?.numberedHeadings ? AlignmentType.CENTER : AlignmentType.LEFT,
            pageBreakBefore: startsNewPage,
          })
        );
        continue;
      }

      if (block.type === 'heading2') {
        const rawText = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
        if (custom?.numberedHeadings && !/^\d+\.\d+/.test(rawText)) {
          h2Count += 1;
          h3Count = 0;
        }
        const prefix =
          custom?.numberedHeadings && !/^\d+\.\d+/.test(rawText)
            ? `${Math.max(1, h1Count)}.${h2Count} `
            : '';
        docChildren.push(
          mp([makeTextRun(`${prefix}${rawText}`, { bold: isApa, italic: !isApa })], {
            alignment: AlignmentType.LEFT,
          })
        );
        continue;
      }

      if (block.type === 'heading3') {
        const rawText = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
        if (custom?.numberedHeadings && !/^\d+\.\d+\.\d+/.test(rawText)) {
          h3Count += 1;
        }
        const prefix =
          custom?.numberedHeadings && !/^\d+\.\d+\.\d+/.test(rawText)
            ? `${Math.max(1, h1Count)}.${Math.max(1, h2Count)}.${h3Count} `
            : '';
        docChildren.push(
          mp([makeTextRun(`${prefix}${rawText}`, { bold: true, italic: isApa })], {
            alignment: isApa || custom?.numberedHeadings ? AlignmentType.LEFT : AlignmentType.CENTER,
          })
        );
        continue;
      }

      if (block.type === 'heading4' || block.type === 'heading5') {
        const text = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
        docChildren.push(
          mp(
            [
              new DocxTextRun({
                text,
                font: font.docxName,
                size: sizeHalfPt,
                italics: block.type === 'heading4',
                underline: block.type === 'heading5' ? {} : undefined,
                color: '000000',
              }),
            ],
            { alignment: block.type === 'heading4' ? AlignmentType.CENTER : AlignmentType.LEFT }
          )
        );
        continue;
      }

      if (block.type === 'blockquote') {
        const runs = block.runs.map((r) => ({
          ...r,
          text: applyTextTransforms(r.text, options, block.id, inTextMatches),
        }));
        docChildren.push(
          mp(buildDocxRuns(runs, font.docxName, sizeHalfPt), {
            leftIndent: 720,
            alignment: bodyAlign,
          })
        );
        continue;
      }

      if (block.type === 'tableCaption' || block.type === 'figureCaption') {
        const auditItem = mediaAudit.find((m) => m.blockId === block.id);
        const rawText = block.runs.map((r) => r.text).join('').trim();
        const useSuggested = options.applyCaptionFixes && auditItem && auditItem.applyFix;

        // In MLA 9, if a figureCaption immediately precedes an image block, defer it below the image
        if (!isApa && block.type === 'figureCaption' && nextBlock && nextBlock.type === 'image') {
          docChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 120, after: 120 },
              children: [
                new ImageRun({
                  type: nextBlock.image!.extension,
                  data: nextBlock.image!.data,
                  transformation: fitImageWithinBox(
                    nextBlock.image!.widthPx,
                    nextBlock.image!.heightPx
                  ),
                }),
              ],
            })
          );
          const displayText = useSuggested && auditItem ? auditItem.suggestedLabel : rawText;
          docChildren.push(mp([makeTextRun(displayText)]));
          i += 1;
          continue;
        }

        if (isApa) {
          const splitSource = useSuggested && auditItem ? auditItem.suggestedLabel : rawText;
          const m = splitSource.match(/^((?:Table|Figure|Fig\.?)\s*\d+)\s*[—.:\-–]?\s*(.*)$/i);
          if (m) {
            const prefixWord = block.type === 'tableCaption' ? 'Table' : 'Figure';
            const numMatch = m[1].match(/\d+/);
            const labelLine = `${prefixWord} ${numMatch?.[0] ?? '1'}`;
            docChildren.push(mp([makeTextRun(labelLine, { bold: true })]));
            if (m[2].trim()) {
              docChildren.push(mp([makeTextRun(toTitleCase(m[2].trim()), { italic: true })]));
            }
            continue;
          }
        }

        const displayText = useSuggested && auditItem ? auditItem.suggestedLabel : rawText;
        docChildren.push(mp([makeTextRun(displayText)]));
        continue;
      }

      if (block.type === 'table' && block.table) {
        const borderNone = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
        const borderRule = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
        const totalRows = block.table.rows.length;

        const tableRows = block.table.rows.map(
          (row, rIdx) =>
            new TableRow({
              children: row.map(
                (cell) =>
                  new TableCell({
                    columnSpan: cell.colSpan,
                    borders: {
                      top: rIdx === 0 ? borderRule : borderNone,
                      bottom: rIdx === totalRows - 1 || rIdx === 0 ? borderRule : borderNone,
                      left: borderNone,
                      right: borderNone,
                    },
                    children: [
                      new Paragraph({
                        alignment:
                          cell.align === 'center'
                            ? AlignmentType.CENTER
                            : cell.align === 'right'
                            ? AlignmentType.RIGHT
                            : AlignmentType.LEFT,
                        spacing: { before: 80, after: 80, line: 240 },
                        children: buildDocxRuns(cell.runs, font.docxName, Math.max(18, sizeHalfPt - 2)),
                      }),
                    ],
                  })
              ),
            })
        );

        docChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          })
        );

        // APA 7: place Note./Source: directly on the next double-spaced line without an extra blank line
        const nextText = nextBlock?.runs.map((r) => r.text).join('').trim() ?? '';
        const nextIsNote = nextBlock?.type === 'paragraph' && /^(?:Note\.|Source:)/i.test(nextText);
        if (!nextIsNote) {
          docChildren.push(mp([makeTextRun('')]));
        }
        continue;
      }

      if (block.type === 'image' && block.image) {
        docChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 120 },
            children: [
              new ImageRun({
                type: block.image.extension,
                data: block.image.data,
                transformation: fitImageWithinBox(block.image.widthPx, block.image.heightPx),
              }),
            ],
          })
        );
        continue;
      }

      if (block.type === 'listItem') {
        const runs = block.runs.map((r) => ({
          ...r,
          text: applyTextTransforms(r.text, options, block.id, inTextMatches),
        }));
        docChildren.push(
          mp(buildDocxRuns(runs, font.docxName, sizeHalfPt), {
            leftIndent: 720,
            hanging: 360,
            alignment: bodyAlign,
          })
        );
        continue;
      }

      // Standard body paragraph (with flush-left exception for Table/Figure Note. & Source: lines)
      const runs = block.runs.map((r) => ({
        ...r,
        text: applyTextTransforms(r.text, options, block.id, inTextMatches),
      }));
      const plain = runs.map((r) => r.text).join('').trim();
      const isNoteOrSource = /^(?:Note\.|Source:)/i.test(plain);
      const isCenteredPlaceholder = /^\[Insert your .*\]$/i.test(plain);

      docChildren.push(
        mp(buildDocxRuns(runs, font.docxName, sizeHalfPt), {
          alignment: isCenteredPlaceholder ? AlignmentType.CENTER : bodyAlign,
          firstLine: isNoteOrSource || isCenteredPlaceholder || !firstLineTwip ? undefined : firstLineTwip,
        })
      );
    }
  };

  renderFlowBlocks(bodyBlocks);

  // ---- References / Works Cited Section ----
  if (citations.length > 0) {
    const sorted = isNumberedRefs
      ? [...citations]
      : sortCitations(citations, options.targetStyle);
    const refHeading = custom?.referenceHeading.trim()
      ? custom.referenceHeading.trim()
      : sorted.length === 1
      ? profile.referenceTitleSingular
      : profile.referenceTitlePlural;
    const refBold = custom ? custom.referenceHeadingBold : profile.referenceTitleBold;

    docChildren.push(
      mp([makeTextRun(refHeading, { bold: refBold })], {
        alignment: custom?.columns === 2 ? AlignmentType.LEFT : AlignmentType.CENTER,
        pageBreakBefore: custom?.columns !== 2,
      })
    );

    let prevGroupKey = '';
    sorted.forEach((cite, cIdx) => {
      const groupKey = getAuthorGroupKey(cite);
      const isRepeatedMla =
        !isApa &&
        !isNumberedRefs &&
        options.mlaRepeatedAuthorDash &&
        Boolean(groupKey) &&
        groupKey === prevGroupKey;
      prevGroupKey = groupKey;

      const { runs } = formatCitationToRuns(cite, options.targetStyle, {
        isRepeatedAuthorMla: isRepeatedMla,
      });
      const finalRuns: TextRun[] = isNumberedRefs
        ? [{ text: `[${cIdx + 1}] ` }, ...runs]
        : runs;
      docChildren.push(
        mp(buildDocxRuns(finalRuns, font.docxName, sizeHalfPt), {
          leftIndent: isNumberedRefs ? 540 : 720,
          hanging: isNumberedRefs ? 540 : 720,
          alignment: bodyAlign,
        })
      );
    });
  }

  // ---- APA 7 Appendices (after References, each starting on a new page) ----
  if (appendixBlocks.length > 0) {
    renderFlowBlocks(appendixBlocks);
  }

  const marginTopTwip = Math.round((custom?.marginTopIn ?? 1) * 1440);
  const marginBottomTwip = Math.round((custom?.marginBottomIn ?? 1) * 1440);
  const marginLeftTwip = Math.round((custom?.marginLeftIn ?? 1) * 1440);
  const marginRightTwip = Math.round((custom?.marginRightIn ?? 1) * 1440);

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: font.docxName,
            size: sizeHalfPt,
            color: '000000',
          },
          paragraph: {
            spacing: { line: lineTwip, before: 0, after: 0 },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: pageSize.widthTwip,
              height: pageSize.heightTwip,
            },
            margin: {
              top: marginTopTwip,
              right: marginRightTwip,
              bottom: marginBottomTwip,
              left: marginLeftTwip,
              header: 720,
              footer: 720,
            },
          },
          column:
            custom?.columns === 2
              ? {
                  count: 2,
                  space: 480,
                }
              : undefined,
          lineNumbers: custom?.lineNumbers
            ? {
                countBy: 1,
                start: 1,
                restart: LineNumberRestartFormat.NEW_PAGE,
              }
            : undefined,
        },
        headers: header ? { default: header } : undefined,
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, fileName.endsWith('.docx') ? fileName : `${fileName}.docx`);
}

export function exportChangeReport(params: {
  sourceFileName: string;
  targetStyleLabel: string;
  changes: ChangeItem[];
  citations: CitationRecord[];
  inTextMatches: InTextMatch[];
  mediaAudit: MediaAuditItem[];
}): void {
  const lines: string[] = [
    'FORMATTIX — FORMATTING & COMPLIANCE REPORT',
    'Clean. Consistent. Compliant.',
    '==========================================',
    `Source file: ${params.sourceFileName}`,
    `Target style: ${params.targetStyleLabel}`,
    `Generated: ${new Date().toLocaleString()}`,
    `Processing mode: 100% local in browser (no API, no upload to external servers)`,
    '',
    '1. SUMMARY OF CHANGES',
    '---------------------',
  ];

  for (const c of params.changes) {
    lines.push(`[${c.severity.toUpperCase()}] ${c.title}`);
    if (c.before) lines.push(`  Before: ${c.before}`);
    if (c.after) lines.push(`  After:  ${c.after}`);
    lines.push(`  Note:   ${c.detail}`);
    lines.push('');
  }

  if (params.citations.length > 0) {
    lines.push('2. REFERENCE LIST AUDIT');
    lines.push('-----------------------');
    params.citations.forEach((cite, idx) => {
      lines.push(`${idx + 1}. [${cite.confidence.toUpperCase()}] ${cite.rawText || cite.title}`);
      cite.notes.forEach((n) => lines.push(`   - ${n}`));
    });
    lines.push('');
  }

  if (params.inTextMatches.length > 0) {
    lines.push('3. IN-TEXT CITATIONS CROSS-CHECK');
    lines.push('--------------------------------');
    params.inTextMatches.forEach((m) => {
      lines.push(`- [${m.status.toUpperCase()}] ${m.original}  -->  ${m.converted}`);
      if (m.note) lines.push(`  Note: ${m.note}`);
    });
    lines.push('');
  }

  if (params.mediaAudit.length > 0) {
    lines.push('4. FIGURES & TABLES NAMING AUDIT');
    lines.push('--------------------------------');
    params.mediaAudit.forEach((m) => {
      lines.push(`- [${m.status.toUpperCase()}] (${m.kind.toUpperCase()}) Original: "${m.originalLabel}"`);
      if (m.status === 'issue') lines.push(`  Suggested: "${m.suggestedLabel}"`);
      lines.push(`  Note: ${m.note}`);
    });
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const baseName = params.sourceFileName.replace(/\.docx$/i, '');
  triggerDownload(blob, `${baseName}_Change_Report.txt`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

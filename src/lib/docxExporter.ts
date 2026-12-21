import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Header,
  ImageRun,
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

function makeParagraph(
  children: (DocxTextRun | ExternalHyperlink)[],
  opts?: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    firstLine?: number;
    leftIndent?: number;
    hanging?: number;
    pageBreakBefore?: boolean;
  }
): Paragraph {
  return new Paragraph({
    children,
    alignment: opts?.alignment ?? AlignmentType.LEFT,
    spacing: { line: 480, before: 0, after: 0 },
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

  const profile = STYLE_PROFILES[options.targetStyle];
  const font = getFontOption(options.fontId);
  const pageSize = PAGE_SIZES[options.pageSize];
  const sizeHalfPt = font.defaultSizePt * 2;
  const meta = options.metadata;

  const isApa = options.targetStyle === 'apa7';
  const isApaPro = isApa && options.paperMode === 'professional';
  const authorLastName = extractPrimaryLastName(meta.author || 'Author');
  const shortTitle = formatShortTitle(meta.runningHead || meta.title || 'RUNNING HEAD', 50);

  // Build Running Header
  const headerChildren: DocxTextRun[] = [];
  if (isApaPro) {
    headerChildren.push(
      new DocxTextRun({
        text: `${shortTitle}\t`,
        font: font.docxName,
        size: sizeHalfPt,
        color: '000000',
      })
    );
  } else if (!isApa) {
    headerChildren.push(
      new DocxTextRun({
        text: `${authorLastName} `,
        font: font.docxName,
        size: sizeHalfPt,
        color: '000000',
      })
    );
  }
  headerChildren.push(
    new DocxTextRun({
      children: [PageNumber.CURRENT],
      font: font.docxName,
      size: sizeHalfPt,
      color: '000000',
    })
  );

  const header = new Header({
    children: [
      new Paragraph({
        alignment: isApaPro ? AlignmentType.LEFT : AlignmentType.RIGHT,
        spacing: { before: 0, after: 0, line: 240 },
        children: headerChildren,
        tabStops: isApaPro
          ? [{ type: 'right', position: pageSize.widthTwip - 2880 }]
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

  // ---- Title Page (APA 7 or optional MLA cover page) ----
  const showSeparateTitlePage = isApa || options.includeMlaCoverPage;
  const docTitle = meta.title.trim() || blocks.find((b) => b.type === 'title')?.runs.map((r) => r.text).join('') || 'Untitled Document';

  if (showSeparateTitlePage) {
    for (let i = 0; i < 3; i++) {
      docChildren.push(makeParagraph([makeTextRun('')]));
    }
    docChildren.push(
      makeParagraph([makeTextRun(toTitleCase(docTitle, options.targetStyle), { bold: isApa })], {
        alignment: AlignmentType.CENTER,
      })
    );
    docChildren.push(makeParagraph([makeTextRun('')]));

    const authorEntries = meta.authorsList?.filter((a) => a.name.trim() || a.affiliation.trim()) ?? [];
    if (authorEntries.length > 0) {
      const uniqueAffs = Array.from(
        new Set(authorEntries.map((a) => a.affiliation.trim()).filter(Boolean))
      );
      if (uniqueAffs.length <= 1) {
        const namesLine = authorEntries.map((a) => a.name.trim()).filter(Boolean).join(', ');
        if (namesLine) {
          docChildren.push(makeParagraph([makeTextRun(namesLine)], { alignment: AlignmentType.CENTER }));
        }
        if (uniqueAffs[0]) {
          docChildren.push(makeParagraph([makeTextRun(uniqueAffs[0])], { alignment: AlignmentType.CENTER }));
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
        docChildren.push(makeParagraph(authorRuns, { alignment: AlignmentType.CENTER }));
        uniqueAffs.forEach((aff, idx) => {
          docChildren.push(
            makeParagraph(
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
        docChildren.push(makeParagraph([makeTextRun(authorsLine)], { alignment: AlignmentType.CENTER }));
      }
      if (meta.affiliation) {
        docChildren.push(makeParagraph([makeTextRun(meta.affiliation)], { alignment: AlignmentType.CENTER }));
      }
    }

    if (meta.degreeProgram?.trim()) {
      docChildren.push(makeParagraph([makeTextRun(meta.degreeProgram.trim())], { alignment: AlignmentType.CENTER }));
    }

    if (isApa && options.paperMode === 'student') {
      if (meta.course) docChildren.push(makeParagraph([makeTextRun(meta.course)], { alignment: AlignmentType.CENTER }));
      if (meta.instructor) docChildren.push(makeParagraph([makeTextRun(meta.instructor)], { alignment: AlignmentType.CENTER }));
      if (meta.date) docChildren.push(makeParagraph([makeTextRun(meta.date)], { alignment: AlignmentType.CENTER }));
    } else if (isApaPro && meta.authorNote.trim()) {
      for (let i = 0; i < 3; i++) docChildren.push(makeParagraph([makeTextRun('')]));
      docChildren.push(makeParagraph([makeTextRun('Author Note', { bold: true })], { alignment: AlignmentType.CENTER }));
      const noteParagraphs = meta.authorNote
        .split(/\r?\n+/)
        .map((line) => line.trim())
        .filter(Boolean);
      for (const noteLine of noteParagraphs) {
        docChildren.push(makeParagraph([makeTextRun(noteLine)], { firstLine: 720 }));
      }
    } else if (!isApa && meta.date) {
      if (meta.course) docChildren.push(makeParagraph([makeTextRun(meta.course)], { alignment: AlignmentType.CENTER }));
      if (meta.instructor) docChildren.push(makeParagraph([makeTextRun(meta.instructor)], { alignment: AlignmentType.CENTER }));
      docChildren.push(makeParagraph([makeTextRun(meta.date)], { alignment: AlignmentType.CENTER }));
    }

    docChildren.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // ---- Abstract Page (if APA 7 and included) ----
  const existingAbstract = blocks.find((b) => b.type === 'abstractBody');
  const abstractText = meta.abstract.trim() || existingAbstract?.runs.map((r) => r.text).join('').trim() || '';
  if (isApa && options.includeAbstractPage && abstractText) {
    docChildren.push(makeParagraph([makeTextRun('Abstract', { bold: true })], { alignment: AlignmentType.CENTER }));
    docChildren.push(makeParagraph([makeTextRun(abstractText)])); // unindented per APA 7
    const kwText = meta.keywords.trim().replace(/\.+$/, ''); // APA 7: no period after keywords
    if (kwText) {
      docChildren.push(
        makeParagraph([makeTextRun('Keywords: ', { italic: true }), makeTextRun(kwText)], {
          firstLine: 720,
        })
      );
    }
    docChildren.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // ---- MLA 9 First-Page Header Block (no cover page; group projects list each author on their own line) ----
  if (!isApa && !options.includeMlaCoverPage) {
    const mlaAuthorLines =
      meta.authorsList && meta.authorsList.some((a) => a.name.trim())
        ? meta.authorsList.map((a) => a.name.trim()).filter(Boolean)
        : [
            meta.author,
            ...(meta.coAuthors
              ? meta.coAuthors.split(',').map((s) => s.trim())
              : []),
          ].filter((l) => l.trim());
    const mlaLines = [...mlaAuthorLines, meta.instructor, meta.course, meta.date].filter((l) => l.trim());
    for (const line of mlaLines) {
      docChildren.push(makeParagraph([makeTextRun(line)]));
    }
    docChildren.push(
      makeParagraph([makeTextRun(toTitleCase(docTitle, 'mla9'))], { alignment: AlignmentType.CENTER })
    );
  } else if (isApa) {
    // Repeat bold centered title at top of body page 1 (APA 7 rule)
    docChildren.push(
      makeParagraph([makeTextRun(toTitleCase(docTitle, 'apa7'), { bold: true })], {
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
        docChildren.push(makeParagraph(runChildren, { firstLine: 720 }));
        continue;
      }

      if (block.type === 'heading1') {
        const text = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
        const startsNewPage = /^Appendix\b/i.test(text);
        docChildren.push(
          makeParagraph([makeTextRun(text, { bold: true })], {
            alignment: isApa ? AlignmentType.CENTER : AlignmentType.LEFT,
            pageBreakBefore: startsNewPage,
          })
        );
        continue;
      }

      if (block.type === 'heading2') {
        const text = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
        docChildren.push(
          makeParagraph([makeTextRun(text, { bold: isApa, italic: !isApa })], {
            alignment: AlignmentType.LEFT,
          })
        );
        continue;
      }

      if (block.type === 'heading3') {
        const text = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
        docChildren.push(
          makeParagraph([makeTextRun(text, { bold: true, italic: isApa })], {
            alignment: isApa ? AlignmentType.LEFT : AlignmentType.CENTER,
          })
        );
        continue;
      }

      if (block.type === 'heading4' || block.type === 'heading5') {
        const text = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
        docChildren.push(
          makeParagraph(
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
          makeParagraph(buildDocxRuns(runs, font.docxName, sizeHalfPt), {
            leftIndent: 720,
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
                  transformation: {
                    width: Math.min(480, nextBlock.image!.widthPx),
                    height: Math.min(360, nextBlock.image!.heightPx),
                  },
                }),
              ],
            })
          );
          const displayText = useSuggested && auditItem ? auditItem.suggestedLabel : rawText;
          docChildren.push(makeParagraph([makeTextRun(displayText)]));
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
            docChildren.push(makeParagraph([makeTextRun(labelLine, { bold: true })]));
            if (m[2].trim()) {
              docChildren.push(makeParagraph([makeTextRun(toTitleCase(m[2].trim()), { italic: true })]));
            }
            continue;
          }
        }

        const displayText = useSuggested && auditItem ? auditItem.suggestedLabel : rawText;
        docChildren.push(makeParagraph([makeTextRun(displayText)]));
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
          docChildren.push(makeParagraph([makeTextRun('')]));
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
                transformation: {
                  width: Math.min(480, block.image.widthPx),
                  height: Math.min(360, block.image.heightPx),
                },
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
          makeParagraph(buildDocxRuns(runs, font.docxName, sizeHalfPt), {
            leftIndent: 720,
            hanging: 360,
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
        makeParagraph(buildDocxRuns(runs, font.docxName, sizeHalfPt), {
          alignment: isCenteredPlaceholder ? AlignmentType.CENTER : AlignmentType.LEFT,
          firstLine: isNoteOrSource || isCenteredPlaceholder ? undefined : 720,
        })
      );
    }
  };

  renderFlowBlocks(bodyBlocks);

  // ---- References / Works Cited Section ----
  if (citations.length > 0) {
    const sorted = sortCitations(citations, options.targetStyle);
    const refHeading =
      sorted.length === 1 ? profile.referenceTitleSingular : profile.referenceTitlePlural;

    docChildren.push(
      makeParagraph([makeTextRun(refHeading, { bold: profile.referenceTitleBold })], {
        alignment: AlignmentType.CENTER,
        pageBreakBefore: true,
      })
    );

    let prevGroupKey = '';
    for (const cite of sorted) {
      const groupKey = getAuthorGroupKey(cite);
      const isRepeatedMla =
        !isApa &&
        options.mlaRepeatedAuthorDash &&
        Boolean(groupKey) &&
        groupKey === prevGroupKey;
      prevGroupKey = groupKey;

      const { runs } = formatCitationToRuns(cite, options.targetStyle, {
        isRepeatedAuthorMla: isRepeatedMla,
      });
      docChildren.push(
        makeParagraph(buildDocxRuns(runs, font.docxName, sizeHalfPt), {
          leftIndent: 720,
          hanging: 720,
        })
      );
    }
  }

  // ---- APA 7 Appendices (after References, each starting on a new page) ----
  if (appendixBlocks.length > 0) {
    renderFlowBlocks(appendixBlocks);
  }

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
            spacing: { line: 480, before: 0, after: 0 },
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
              top: 1440,
              right: 1440,
              bottom: 1440,
              left: 1440,
              header: 720,
              footer: 720,
            },
          },
        },
        headers: { default: header },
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

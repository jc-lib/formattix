import JSZip from 'jszip';
import type {
  BlockType,
  ChangeItem,
  CitationRecord,
  CustomStyleProfile,
  DocumentBlock,
  ImageData,
  MediaAuditItem,
  ParsedDocxResult,
  StyleId,
  TableCellData,
  TableData,
  TextRun,
} from '../types/document';
import { createId, normalizeWhitespace, toTitleCase } from './caseUtils';
import {
  detectAndConvertInTextCitations,
  detectReferenceStyle,
  parseReferenceEntry,
  runsToPlainText,
} from './citationEngine';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const WP_NS = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';

function getFirstChild(el: Element, localName: string): Element | null {
  const nodes = el.getElementsByTagNameNS(W_NS, localName);
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].parentNode === el) return nodes[i];
  }
  return null;
}

function getAttr(el: Element, ns: string, localName: string): string | null {
  return el.getAttributeNS(ns, localName) || el.getAttribute(`w:${localName}`) || el.getAttribute(localName);
}

function isToggleOn(el: Element | null): boolean {
  if (!el) return false;
  const val = getAttr(el, W_NS, 'val');
  if (val === '0' || val === 'false' || val === 'none') return false;
  return true;
}

function extractRunsFromParagraph(p: Element, relsMap: Map<string, string>): TextRun[] {
  const runs: TextRun[] = [];

  const walk = (node: Node, href?: string) => {
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const ln = el.localName;

    if (ln === 'hyperlink') {
      const rId = el.getAttributeNS(R_NS, 'id') || el.getAttribute('r:id');
      const linkUrl = rId ? relsMap.get(rId) : undefined;
      for (let i = 0; i < el.childNodes.length; i++) {
        walk(el.childNodes[i], linkUrl);
      }
      return;
    }

    if (ln === 'r') {
      const rPr = getFirstChild(el, 'rPr');
      const bold = rPr ? isToggleOn(getFirstChild(rPr, 'b')) : false;
      const italic = rPr ? isToggleOn(getFirstChild(rPr, 'i')) : false;
      const underline = rPr ? isToggleOn(getFirstChild(rPr, 'u')) : false;
      const vertAlignEl = rPr ? getFirstChild(rPr, 'vertAlign') : null;
      const vertVal = vertAlignEl ? getAttr(vertAlignEl, W_NS, 'val') : null;
      const superscript = vertVal === 'superscript';
      const subscript = vertVal === 'subscript';

      let text = '';
      for (let i = 0; i < el.childNodes.length; i++) {
        const child = el.childNodes[i] as Element;
        if (child.nodeType !== 1) continue;
        if (child.localName === 't') text += child.textContent ?? '';
        else if (child.localName === 'tab') text += ' ';
        else if (child.localName === 'br') text += ' ';
      }

      if (text) {
        runs.push({
          text,
          bold: bold || undefined,
          italic: italic || undefined,
          underline: underline || undefined,
          superscript: superscript || undefined,
          subscript: subscript || undefined,
          href,
        });
      }
    }
  };

  for (let i = 0; i < p.childNodes.length; i++) {
    walk(p.childNodes[i]);
  }

  // Merge adjacent runs with identical formatting for cleaner AST
  const merged: TextRun[] = [];
  for (const run of runs) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.bold === run.bold &&
      prev.italic === run.italic &&
      prev.underline === run.underline &&
      prev.superscript === run.superscript &&
      prev.subscript === run.subscript &&
      prev.href === run.href
    ) {
      prev.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }

  return merged;
}

function getParagraphStyleId(p: Element): string {
  const pPr = getFirstChild(p, 'pPr');
  if (!pPr) return '';
  const pStyle = getFirstChild(pPr, 'pStyle');
  return pStyle ? getAttr(pStyle, W_NS, 'val') || '' : '';
}

function hasListNumbering(p: Element): { isList: boolean; level: number } {
  const pPr = getFirstChild(p, 'pPr');
  if (!pPr) return { isList: false, level: 0 };
  const numPr = getFirstChild(pPr, 'numPr');
  if (!numPr) return { isList: false, level: 0 };
  const ilvl = getFirstChild(numPr, 'ilvl');
  const level = ilvl ? Number.parseInt(getAttr(ilvl, W_NS, 'val') || '0', 10) || 0 : 0;
  return { isList: true, level };
}

function getParagraphLeftIndent(p: Element): number {
  const pPr = getFirstChild(p, 'pPr');
  if (!pPr) return 0;
  const ind = getFirstChild(pPr, 'ind');
  if (!ind) return 0;
  const left = getAttr(ind, W_NS, 'left') || getAttr(ind, W_NS, 'start');
  return left ? Number.parseInt(left, 10) || 0 : 0;
}

function mapStyleToBlockType(styleId: string, styleNameMap: Map<string, string>): BlockType | null {
  const name = (styleNameMap.get(styleId) || styleId).toLowerCase();
  if (!name) return null;
  if (name === 'title') return 'title';
  if (/heading\s*1\b|^h1$/.test(name)) return 'heading1';
  if (/heading\s*2\b|^h2$/.test(name)) return 'heading2';
  if (/heading\s*3\b|^h3$/.test(name)) return 'heading3';
  if (/heading\s*4\b|^h4$/.test(name)) return 'heading4';
  if (/heading\s*5\b|^h5$/.test(name)) return 'heading5';
  if (name.includes('quote') || name.includes('block')) return 'blockquote';
  if (name.includes('caption')) return 'figureCaption';
  return null;
}

function parseTableElement(tbl: Element, relsMap: Map<string, string>): TableData {
  const rows: TableCellData[][] = [];
  const trNodes = Array.from(tbl.childNodes).filter(
    (n) => n.nodeType === 1 && (n as Element).localName === 'tr'
  ) as Element[];

  for (const tr of trNodes) {
    const cells: TableCellData[] = [];
    const tcNodes = Array.from(tr.childNodes).filter(
      (n) => n.nodeType === 1 && (n as Element).localName === 'tc'
    ) as Element[];

    for (const tc of tcNodes) {
      const tcPr = getFirstChild(tc, 'tcPr');
      const gridSpanEl = tcPr ? getFirstChild(tcPr, 'gridSpan') : null;
      const colSpan = gridSpanEl ? Number.parseInt(getAttr(gridSpanEl, W_NS, 'val') || '1', 10) : undefined;
      const pNodes = Array.from(tc.childNodes).filter(
        (n) => n.nodeType === 1 && (n as Element).localName === 'p'
      ) as Element[];

      const cellRuns: TextRun[] = [];
      let align: 'left' | 'center' | 'right' = 'left';

      pNodes.forEach((p, idx) => {
        if (idx > 0 && cellRuns.length > 0) cellRuns.push({ text: ' ' });
        cellRuns.push(...extractRunsFromParagraph(p, relsMap));
        const pPr = getFirstChild(p, 'pPr');
        const jc = pPr ? getFirstChild(pPr, 'jc') : null;
        const jcVal = jc ? getAttr(jc, W_NS, 'val') : null;
        if (jcVal === 'center') align = 'center';
        else if (jcVal === 'right') align = 'right';
      });

      cells.push({
        runs: cellRuns.length > 0 ? cellRuns : [{ text: '' }],
        colSpan: colSpan && colSpan > 1 ? colSpan : undefined,
        align,
      });
    }
    if (cells.length > 0) rows.push(cells);
  }

  return { rows };
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function extractImagesFromParagraph(
  p: Element,
  zip: JSZip,
  relsMap: Map<string, string>
): Promise<ImageData[]> {
  const images: ImageData[] = [];
  const blips = p.getElementsByTagNameNS(A_NS, 'blip');
  const extents = p.getElementsByTagNameNS(WP_NS, 'extent');

  for (let i = 0; i < blips.length; i++) {
    const blip = blips[i];
    const embedId = blip.getAttributeNS(R_NS, 'embed') || blip.getAttribute('r:embed');
    if (!embedId) continue;
    const target = relsMap.get(embedId);
    if (!target) continue;

    const normalizedPath = target.startsWith('word/')
      ? target
      : target.startsWith('/')
      ? target.slice(1)
      : `word/${target.replace(/^\.\//, '')}`;

    const file = zip.file(normalizedPath);
    if (!file) continue;

    const extRaw = normalizedPath.split('.').pop()?.toLowerCase() ?? 'png';
    if (!['png', 'jpg', 'jpeg', 'gif', 'bmp'].includes(extRaw)) continue;

    const extension: ImageData['extension'] = extRaw === 'jpeg' ? 'jpg' : (extRaw as ImageData['extension']);
    const mimeType = extension === 'jpg' ? 'image/jpeg' : `image/${extension}`;
    const data = await file.async('uint8array');

    // Convert EMU to approximate CSS pixels (1 inch = 914400 EMU = 96 px)
    // Prefer the enclosing wp:inline / wp:anchor extent so non-image shapes don't shift indices
    let widthPx = 420;
    let heightPx = 280;
    let extentEl: Element | null = null;
    let ancestor: Node | null = blip.parentNode;
    while (ancestor && ancestor !== p) {
      if (ancestor.nodeType === 1) {
        const el = ancestor as Element;
        if (el.localName === 'inline' || el.localName === 'anchor') {
          const found = el.getElementsByTagNameNS(WP_NS, 'extent')[0];
          if (found) extentEl = found;
          break;
        }
      }
      ancestor = ancestor.parentNode;
    }
    if (!extentEl && extents[i]) extentEl = extents[i];
    if (extentEl) {
      const cx = Number.parseInt(extentEl.getAttribute('cx') || '0', 10);
      const cy = Number.parseInt(extentEl.getAttribute('cy') || '0', 10);
      if (cx > 0 && cy > 0) {
        widthPx = Math.min(540, Math.round((cx / 914400) * 96));
        heightPx = Math.round((cy / cx) * widthPx);
      }
    }

    images.push({
      data,
      dataUrl: `data:${mimeType};base64,${uint8ToBase64(data)}`,
      mimeType,
      extension,
      widthPx,
      heightPx,
      altText: normalizedPath.split('/').pop(),
    });
  }

  return images;
}

export function auditFiguresAndTables(
  blocks: DocumentBlock[],
  targetStyle: StyleId
): MediaAuditItem[] {
  const items: MediaAuditItem[] = [];
  let figCounter = 0;
  let tableCounter = 0;
  const seenFigNums = new Set<number>();
  const seenTableNums = new Set<number>();

  for (const block of blocks) {
    if (block.type !== 'figureCaption' && block.type !== 'tableCaption') continue;
    const raw = runsToPlainText(block.runs).trim();
    if (!raw) continue;

    const isTable = block.type === 'tableCaption' || /^table\b/i.test(raw);
    const kind: 'figure' | 'table' = isTable ? 'table' : 'figure';

    if (kind === 'table') {
      tableCounter += 1;
      const m = raw.match(/^(table)\s*(\d+)?\s*[.:\-–]?\s*(.*)$/i);
      const num = m?.[2] ? Number.parseInt(m[2], 10) : tableCounter;
      const titleBody = m?.[3]?.trim() || raw;
      const notes: string[] = [];

      if (m?.[2] && num !== tableCounter) {
        notes.push(`Numbering out of sequence (found Table ${num}, expected Table ${tableCounter}).`);
      }
      if (seenTableNums.has(num)) {
        notes.push(`Duplicate number detected (Table ${num}).`);
      }
      seenTableNums.add(num);

      if (!/^Table\s+\d+/.test(raw)) {
        notes.push(`Label should be capitalized as "Table ${tableCounter}".`);
      }
      if (targetStyle === 'apa7' && /^Table\s+\d+[.:]/.test(raw)) {
        notes.push('APA 7 omits periods/colons after the table number (use bold "Table 1" above italic title).');
      }

      const formattedTitle = targetStyle === 'apa7' ? toTitleCase(titleBody) : titleBody;

      items.push({
        id: createId('med'),
        blockId: block.id,
        kind: 'table',
        detectedNumber: num,
        originalLabel: raw,
        suggestedLabel: targetStyle === 'apa7' ? `Table ${tableCounter} — ${formattedTitle}` : `Table ${tableCounter}: ${formattedTitle}`,
        status: notes.length === 0 ? 'compliant' : 'issue',
        note:
          notes.length === 0
            ? `Compliant with ${targetStyle.toUpperCase()} table naming and sequential numbering.`
            : notes.join(' '),
        applyFix: notes.length > 0,
      });
    } else {
      figCounter += 1;
      const m = raw.match(/^(fig(?:ure)?\.?)\s*(\d+)?\s*[.:\-–]?\s*(.*)$/i);
      const rawPrefix = m?.[1] || 'Figure';
      const num = m?.[2] ? Number.parseInt(m[2], 10) : figCounter;
      const captionBody = m?.[3]?.trim() || raw;
      const notes: string[] = [];

      if (m?.[2] && num !== figCounter) {
        notes.push(`Numbering out of sequence (found ${num}, expected ${figCounter}).`);
      }
      if (seenFigNums.has(num)) {
        notes.push(`Duplicate figure number (${num}).`);
      }
      seenFigNums.add(num);

      if (targetStyle === 'apa7' && /^fig\.?$/i.test(rawPrefix)) {
        notes.push('APA 7 requires spelling out "Figure" (not "Fig.").');
      }
      if (targetStyle === 'mla9' && /^figure$/i.test(rawPrefix)) {
        notes.push('MLA 9 abbreviates figure labels as "Fig. 1."');
      }
      if (targetStyle === 'mla9' && !/^Fig\.\s+\d+\./.test(raw)) {
        notes.push('MLA 9 uses a period after the number ("Fig. 1. Caption").');
      }

      const formattedCaption = targetStyle === 'apa7' ? toTitleCase(captionBody) : captionBody;
      const suggestedLabel =
        targetStyle === 'apa7'
          ? `Figure ${figCounter} — ${formattedCaption}`
          : `Fig. ${figCounter}. ${formattedCaption}`;

      items.push({
        id: createId('med'),
        blockId: block.id,
        kind: 'figure',
        detectedNumber: num,
        originalLabel: raw,
        suggestedLabel,
        status: notes.length === 0 ? 'compliant' : 'issue',
        note:
          notes.length === 0
            ? `Compliant with ${targetStyle.toUpperCase()} figure labeling and numbering.`
            : notes.join(' '),
        applyFix: notes.length > 0,
      });
    }
  }

  return items;
}

export async function parseDocxFile(file: File, targetStyle: StyleId): Promise<ParsedDocxResult> {
  if (!file.name.toLowerCase().endsWith('.docx')) {
    throw new Error('Only Microsoft Word (.docx) files are accepted. Please convert .doc, .pdf, or .txt files to .docx first.');
  }

  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);

  const documentXmlFile = zip.file('word/document.xml');
  if (!documentXmlFile) {
    throw new Error('This file does not appear to be a valid Word (.docx) archive (missing word/document.xml).');
  }

  const parser = new DOMParser();
  const docXml = parser.parseFromString(await documentXmlFile.async('string'), 'application/xml');

  // Parse styles.xml for human-readable style names
  const styleNameMap = new Map<string, string>();
  const stylesFile = zip.file('word/styles.xml');
  if (stylesFile) {
    const stylesXml = parser.parseFromString(await stylesFile.async('string'), 'application/xml');
    const styleEls = stylesXml.getElementsByTagNameNS(W_NS, 'style');
    for (let i = 0; i < styleEls.length; i++) {
      const s = styleEls[i];
      const id = getAttr(s, W_NS, 'styleId');
      const nameEl = getFirstChild(s, 'name');
      const name = nameEl ? getAttr(nameEl, W_NS, 'val') : null;
      if (id && name) styleNameMap.set(id, name);
    }
  }

  // Parse relationships (hyperlinks + embedded media)
  const relsMap = new Map<string, string>();
  const relsFile = zip.file('word/_rels/document.xml.rels');
  if (relsFile) {
    const relsXml = parser.parseFromString(await relsFile.async('string'), 'application/xml');
    const relEls = relsXml.getElementsByTagName('Relationship');
    for (let i = 0; i < relEls.length; i++) {
      const r = relEls[i];
      const id = r.getAttribute('Id');
      const target = r.getAttribute('Target');
      if (id && target) relsMap.set(id, target);
    }
  }

  // Count footnotes if present
  let footnotesCount = 0;
  const footnotesFile = zip.file('word/footnotes.xml');
  if (footnotesFile) {
    const fnXml = parser.parseFromString(await footnotesFile.async('string'), 'application/xml');
    const fnEls = fnXml.getElementsByTagNameNS(W_NS, 'footnote');
    for (let i = 0; i < fnEls.length; i++) {
      const id = Number.parseInt(getAttr(fnEls[i], W_NS, 'id') || '0', 10);
      if (id > 0) footnotesCount += 1;
    }
  }

  const bodyEl = docXml.getElementsByTagNameNS(W_NS, 'body')[0];
  if (!bodyEl) {
    throw new Error('Document body could not be read from this .docx file.');
  }

  const blocks: DocumentBlock[] = [];
  let imagesCount = 0;
  let tablesCount = 0;
  let inReferencesSection = false;
  let seenTitle = false;
  let totalWords = 0;

  for (let i = 0; i < bodyEl.childNodes.length; i++) {
    const node = bodyEl.childNodes[i];
    if (node.nodeType !== 1) continue;
    const el = node as Element;

    if (el.localName === 'tbl') {
      tablesCount += 1;
      blocks.push({
        id: createId('tbl'),
        type: 'table',
        originalType: 'table',
        runs: [],
        table: parseTableElement(el, relsMap),
      });
      continue;
    }

    if (el.localName !== 'p') continue;

    // Extract any embedded images first (preserved losslessly!)
    const embeddedImages = await extractImagesFromParagraph(el, zip, relsMap);
    for (const img of embeddedImages) {
      imagesCount += 1;
      blocks.push({
        id: createId('img'),
        type: 'image',
        originalType: 'image',
        runs: [],
        image: img,
      });
    }

    const runs = extractRunsFromParagraph(el, relsMap);
    const plain = normalizeWhitespace(runsToPlainText(runs));
    if (!plain) continue;

    totalWords += plain.split(/\s+/).filter(Boolean).length;

    const styleId = getParagraphStyleId(el);
    const mappedStyle = mapStyleToBlockType(styleId, styleNameMap);
    const { isList, level } = hasListNumbering(el);
    const leftIndent = getParagraphLeftIndent(el);
    const isAllBold = runs.length > 0 && runs.every((r) => !r.text.trim() || r.bold);
    const wordCount = plain.split(/\s+/).filter(Boolean).length;

    let blockType: BlockType = mappedStyle || 'paragraph';
    let autoDetected = false;

    // Detect Abstract / Keywords / References boundaries
    if (/^abstract$/i.test(plain)) {
      blockType = 'abstractHeading';
      autoDetected = true;
    } else if (/^keywords?\s*:/i.test(plain)) {
      blockType = 'keywords';
      autoDetected = true;
    } else if (/^(references?|works?\s+cited|bibliography)$/i.test(plain)) {
      blockType = 'referenceHeading';
      inReferencesSection = true;
      autoDetected = true;
    } else if (
      inReferencesSection &&
      /^appendix(?:\s+[a-z0-9]+)?\b/i.test(plain) &&
      wordCount <= 12 &&
      (mappedStyle === 'heading1' || isAllBold || /^appendix(?:\s+[a-z0-9]+)?$/i.test(plain))
    ) {
      inReferencesSection = false;
      blockType = 'heading1';
      autoDetected = true;
    } else if (inReferencesSection) {
      blockType = 'referenceEntry';
      autoDetected = true;
    } else if (/^table\s+\d+\b/i.test(plain)) {
      blockType = 'tableCaption';
      autoDetected = true;
    } else if (/^(figure|fig\.?)\s+\d+\b/i.test(plain)) {
      blockType = 'figureCaption';
      autoDetected = true;
    } else if (!mappedStyle) {
      if (isList) {
        blockType = 'listItem';
      } else if (!seenTitle && wordCount <= 22 && blocks.filter((b) => b.type === 'paragraph').length === 0) {
        blockType = 'title';
        seenTitle = true;
        autoDetected = true;
      } else if (isAllBold && wordCount <= 12 && !/[.?!]$/.test(plain)) {
        blockType = 'heading1';
        autoDetected = true;
      } else if (leftIndent >= 500 && wordCount >= 30) {
        blockType = 'blockquote';
        autoDetected = true;
      } else if (blocks.length > 0 && blocks[blocks.length - 1].type === 'abstractHeading') {
        blockType = 'abstractBody';
        autoDetected = true;
      }
    }

    if (blockType === 'title') seenTitle = true;

    blocks.push({
      id: createId('blk'),
      type: blockType,
      originalType: mappedStyle || blockType,
      runs,
      listLevel: isList ? level : undefined,
      originalStyleName: styleNameMap.get(styleId) || styleId || undefined,
      autoDetected,
    });
  }

  // Parse references
  const citations: CitationRecord[] = blocks
    .filter((b) => b.type === 'referenceEntry')
    .map((b) => parseReferenceEntry(b.runs, b.id));

  // Detect dominant input style from references
  let apaCount = 0;
  let mlaCount = 0;
  for (const c of citations) {
    const s = c.sourceStyle !== 'unknown' ? c.sourceStyle : detectReferenceStyle(c.rawText);
    if (s === 'apa7') apaCount += 1;
    else if (s === 'mla9') mlaCount += 1;
  }
  const detectedStyle: ParsedDocxResult['detectedStyle'] =
    apaCount > 0 && mlaCount === 0
      ? 'apa7'
      : mlaCount > 0 && apaCount === 0
      ? 'mla9'
      : apaCount > 0 && mlaCount > 0
      ? 'mixed'
      : 'unknown';

  const inTextMatches = detectAndConvertInTextCitations(blocks, citations, targetStyle);
  const mediaAudit = auditFiguresAndTables(blocks, targetStyle);

  const warnings: string[] = [];
  if (footnotesCount > 0) {
    warnings.push(`${footnotesCount} footnote(s) detected in the original .docx. Review placement after exporting.`);
  }
  if (citations.length === 0) {
    warnings.push('No References / Works Cited section was automatically detected. You can re-tag paragraphs in the Structure tab.');
  }

  const changes: ChangeItem[] = buildChangeSummary(blocks, citations, inTextMatches, mediaAudit, targetStyle, footnotesCount);

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    wordCount: totalWords,
    footnotesCount,
    imagesCount,
    tablesCount,
    detectedStyle,
    blocks,
    citations,
    inTextMatches,
    mediaAudit,
    changes,
    warnings,
  };
}

export function buildChangeSummary(
  blocks: DocumentBlock[],
  citations: CitationRecord[],
  inTextMatches: ReturnType<typeof detectAndConvertInTextCitations>,
  mediaAudit: MediaAuditItem[],
  targetStyle: StyleId,
  footnotesCount: number,
  customStyle?: CustomStyleProfile
): ChangeItem[] {
  const changes: ChangeItem[] = [];
  const label = customStyle
    ? customStyle.name || 'Custom Format'
    : targetStyle === 'apa7'
    ? 'APA 7th'
    : 'MLA 9th';

  const layoutAfter = customStyle
    ? `${customStyle.marginTopIn}/${customStyle.marginBottomIn}/${customStyle.marginLeftIn}/${customStyle.marginRightIn} in margins · ${customStyle.lineSpacing}× spacing · ${customStyle.alignment === 'justify' ? 'Justified' : 'Left-aligned'} · ${customStyle.firstLineIndentIn} in indent · ${customStyle.columns}-col (${label})`
    : `1 in margins · Double-spaced · Left-aligned · 0.5 in first-line indent (${label})`;

  changes.push({
    id: createId('chg'),
    category: 'layout',
    severity: 'applied',
    title: 'Page margins, line spacing, and alignment normalized',
    before: 'Original Word layout',
    after: layoutAfter,
    detail: 'Applied uniformly across body paragraphs, title/header areas, block quotes, and references.',
  });

  const headerAfter = customStyle
    ? customStyle.headerStyle === 'none'
      ? 'No running header'
      : customStyle.headerStyle === 'page_only'
      ? 'Dynamic page number flush right'
      : customStyle.headerStyle === 'author_and_page'
      ? 'Author last name and dynamic page number flush right'
      : customStyle.headerStyle === 'custom_text'
      ? `Custom text ("${customStyle.customHeaderText || 'Custom'}") + dynamic page number`
      : 'Short title flush left + dynamic page number flush right'
    : targetStyle === 'apa7'
    ? 'Dynamic page number flush right (plus ALL CAPS short title in Professional mode)'
    : 'Author last name and dynamic page number flush right';

  changes.push({
    id: createId('chg'),
    category: 'header',
    severity: 'applied',
    title: 'Running header & page numbering configured',
    after: headerAfter,
    detail: 'Generated using native Microsoft Word PageNumber fields so numbering updates automatically.',
  });

  const headingCount = blocks.filter((b) => /^heading[1-5]$/.test(b.type)).length;
  if (headingCount > 0) {
    changes.push({
      id: createId('chg'),
      category: 'heading',
      severity: 'applied',
      title: `${headingCount} heading${headingCount === 1 ? '' : 's'} styled to ${label} hierarchy`,
      detail: 'Bold/italic styling, alignment, and run-in periods (APA Levels 4–5) applied automatically.',
    });
  }

  const refCount = citations.length;
  const highRefs = citations.filter((c) => c.confidence === 'high').length;
  const reviewRefs = citations.filter((c) => c.confidence === 'review').length;
  const manualRefs = citations.filter((c) => c.confidence === 'manual').length;

  if (refCount > 0) {
    changes.push({
      id: createId('chg'),
      category: 'citation',
      severity: reviewRefs + manualRefs > 0 ? 'review' : 'applied',
      title: `${refCount} reference entr${refCount === 1 ? 'y' : 'ies'} sorted & formatted with 0.5 in hanging indent`,
      after: `${highRefs} high-confidence · ${reviewRefs} check notes · ${manualRefs} manual edit`,
      detail: `Section title normalized to "${targetStyle === 'apa7' ? (refCount === 1 ? 'Reference' : 'References') : (refCount === 1 ? 'Work Cited' : 'Works Cited')}".`,
    });
  }

  const convertedInText = inTextMatches.filter((m) => m.status === 'converted').length;
  const flaggedInText = inTextMatches.filter((m) => m.status === 'ambiguous' || m.status === 'unmatched').length;
  if (inTextMatches.length > 0) {
    changes.push({
      id: createId('chg'),
      category: 'intext',
      severity: flaggedInText > 0 ? 'review' : 'applied',
      title: `${convertedInText} in-text citation${convertedInText === 1 ? '' : 's'} prepared for ${label}`,
      after: flaggedInText > 0 ? `${flaggedInText} require year confirmation` : 'All matched cleanly',
      detail: 'Cross-linked against your parsed source list without guessing missing years.',
    });
  }

  const mediaIssues = mediaAudit.filter((m) => m.status === 'issue').length;
  if (mediaAudit.length > 0) {
    changes.push({
      id: createId('chg'),
      category: 'media',
      severity: mediaIssues > 0 ? 'review' : 'applied',
      title: `Audited ${mediaAudit.length} figure/table caption${mediaAudit.length === 1 ? '' : 's'}`,
      after: mediaIssues > 0 ? `${mediaIssues} naming/numbering suggestion${mediaIssues === 1 ? '' : 's'}` : 'All captions compliant',
      detail: 'Embedded image binaries and table cell contents are preserved unchanged.',
    });
  }

  if (footnotesCount > 0) {
    changes.push({
      id: createId('chg'),
      category: 'warning',
      severity: 'info',
      title: `${footnotesCount} original footnote${footnotesCount === 1 ? '' : 's'} detected`,
      detail: 'Verify footnote placement in Word after exporting your formatted document.',
    });
  }

  return changes;
}

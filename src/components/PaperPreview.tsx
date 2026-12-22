import React from 'react';
import type {
  CitationRecord,
  DocumentBlock,
  FormattingOptions,
  InTextMatch,
  MediaAuditItem,
  TextRun,
} from '../types/document';
import { applySmartQuotes, extractPrimaryLastName, formatShortTitle, toTitleCase } from '../lib/caseUtils';
import { formatCitationToRuns, getAuthorGroupKey, sortCitations } from '../lib/citationEngine';
import { getFontOption, STYLE_PROFILES } from '../lib/styleProfiles';

interface PaperPreviewProps {
  blocks: DocumentBlock[];
  citations: CitationRecord[];
  inTextMatches?: InTextMatch[];
  mediaAudit?: MediaAuditItem[];
  options: FormattingOptions;
}

function renderRuns(
  runs: TextRun[],
  highlight?: boolean
): React.ReactNode {
  return runs.map((run, idx) => {
    let content: React.ReactNode = run.text;
    if (run.superscript) content = <sup>{content}</sup>;
    if (run.subscript) content = <sub>{content}</sub>;
    if (run.href) {
      content = (
        <a
          href={run.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-inherit underline decoration-neutral-400 underline-offset-2 hover:text-[var(--color-accent)]"
        >
          {content}
        </a>
      );
    }
    const cls = [
      run.bold ? 'font-bold' : '',
      run.italic ? 'italic' : '',
      run.underline ? 'underline' : '',
      highlight ? 'bg-amber-100/80 rounded-xs px-0.5' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <span key={idx} className={cls || undefined}>
        {content}
      </span>
    );
  });
}

export function PaperPreview({
  blocks,
  citations,
  inTextMatches = [],
  mediaAudit = [],
  options,
}: PaperPreviewProps) {
  const custom = options.customStyle;
  const font = getFontOption(custom ? custom.fontId : options.fontId);
  const profile = STYLE_PROFILES[options.targetStyle];
  const meta = options.metadata;
  const isApa = custom ? custom.citationSystem !== 'mla9' : options.targetStyle === 'apa7';
  const isApaPro = isApa && options.paperMode === 'professional';
  const isBlind = Boolean(custom?.blindReview);
  const isNumberedRefs = custom?.citationSystem === 'numbered';
  const showSeparateTitlePage = custom
    ? custom.separateTitlePage
    : isApa || options.includeMlaCoverPage;

  const authorLastName = isBlind ? 'Anonymous' : extractPrimaryLastName(meta.author || 'Author');
  const shortTitle = formatShortTitle(meta.runningHead || meta.title || 'SHORTENED TITLE', 50);
  const docTitle =
    meta.title.trim() ||
    blocks.find((b) => b.type === 'title')?.runs.map((r) => r.text).join('') ||
    'Untitled Document';

  const existingAbstract = blocks.find((b) => b.type === 'abstractBody');
  const abstractText =
    meta.abstract.trim() || existingAbstract?.runs.map((r) => r.text).join('').trim() || '';
  const showAbstractPage =
    (custom ? custom.includeAbstract : isApa && options.includeAbstractPage) && Boolean(abstractText);

  const transformRuns = (runs: TextRun[], blockId: string): { runs: TextRun[]; changed: boolean } => {
    let changed = false;
    const matchesForBlock = options.applyInTextConversion
      ? inTextMatches.filter((m) => m.blockId === blockId && m.status === 'converted' && m.original !== m.converted)
      : [];

    const next = runs.map((r) => {
      let text = r.text;
      for (const m of matchesForBlock) {
        if (text.includes(m.original)) {
          text = text.replace(m.original, m.converted);
          changed = true;
        }
      }
      if (options.applySmartQuotes) {
        const quoted = applySmartQuotes(text);
        if (quoted !== text) {
          text = quoted;
          changed = true;
        }
      }
      return { ...r, text };
    });

    return { runs: next, changed };
  };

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

  const sortedCitations = isNumberedRefs
    ? [...citations]
    : sortCitations(citations, options.targetStyle);
  const effectiveFontPt = custom ? custom.fontSizePt : font.defaultSizePt;
  const effectiveLineHeight = custom ? custom.lineSpacing : 2;
  const pageStyle: React.CSSProperties = {
    fontFamily: font.cssFamily,
    fontSize: `${Math.min(13.5, effectiveFontPt * 1.02)}px`,
    lineHeight: effectiveLineHeight,
    aspectRatio: (custom ? custom.pageSize : options.pageSize) === 'a4' ? '210 / 297' : '8.5 / 11',
  };

  const effectiveHeaderStyle = custom
    ? custom.headerStyle
    : isApaPro
    ? 'short_title_and_page'
    : !isApa
    ? 'author_and_page'
    : 'page_only';

  const renderHeader = (pageNumber: number) => {
    if (effectiveHeaderStyle === 'none') return null;
    const leftText =
      effectiveHeaderStyle === 'short_title_and_page'
        ? shortTitle
        : effectiveHeaderStyle === 'custom_text'
        ? custom?.customHeaderText.trim() || ''
        : '';
    return (
      <div
        className={`mb-6 flex items-center text-[11px] text-neutral-800 ${
          leftText ? 'justify-between' : 'justify-end'
        }`}
        style={{ fontFamily: font.cssFamily }}
      >
        {leftText && <span className="tracking-wide truncate pr-4">{leftText}</span>}
        <span className="tabular-nums">
          {effectiveHeaderStyle === 'author_and_page' && !isBlind ? `${authorLastName} ` : ''}
          {pageNumber}
        </span>
      </div>
    );
  };

  let nextPageNum = 1;
  const titlePageNumber = showSeparateTitlePage ? nextPageNum++ : null;
  const abstractPageNumber = showAbstractPage ? nextPageNum++ : null;
  const bodyStartPageNumber = nextPageNum++;
  const refPageNumber = sortedCitations.length > 0 ? nextPageNum++ : null;
  const appendixPageNumber = appendixBlocks.length > 0 ? nextPageNum++ : null;

  return (
    <div className="space-y-6 pb-8">
      {/* Page 1: Title Page (APA 7 or optional MLA cover) */}
      {showSeparateTitlePage && titlePageNumber !== null && (
        <article
          className="paper-sheet mx-auto flex w-full max-w-[680px] flex-col bg-white px-12 py-10 text-black sm:px-14 sm:py-12"
          style={pageStyle}
        >
          {renderHeader(titlePageNumber)}
          <div className="flex flex-1 flex-col items-center pt-16 text-center">
            <p className={`${isApa ? 'font-bold' : ''} max-w-[90%]`}>
              {toTitleCase(docTitle, options.targetStyle)}
            </p>
            <div className="mt-8 space-y-0">
              {isBlind ? (
                <p className="italic text-neutral-700">
                  [Author Name(s), Affiliation(s), and ORCID Omitted for Double-Blind Review]
                </p>
              ) : meta.authorsList && meta.authorsList.length > 0 ? (
                (() => {
                  const clean = meta.authorsList.filter((a) => a.name.trim() || a.affiliation.trim());
                  const uniqueAffs = Array.from(
                    new Set(clean.map((a) => a.affiliation.trim()).filter(Boolean))
                  );
                  if (uniqueAffs.length <= 1) {
                    return (
                      <>
                        {clean.length > 0 && (
                          <p>{clean.map((a) => a.name.trim()).filter(Boolean).join(', ')}</p>
                        )}
                        {uniqueAffs[0] && <p>{uniqueAffs[0]}</p>}
                      </>
                    );
                  }
                  return (
                    <>
                      <p>
                        {clean.map((a, idx) => {
                          const affIdx = uniqueAffs.indexOf(a.affiliation.trim());
                          return (
                            <span key={a.id}>
                              {idx > 0 ? ', ' : ''}
                              {a.name.trim()}
                              {affIdx >= 0 && <sup className="text-[10px]">{affIdx + 1}</sup>}
                            </span>
                          );
                        })}
                      </p>
                      <div className="mt-2 space-y-0">
                        {uniqueAffs.map((aff, idx) => (
                          <p key={aff}>
                            <sup className="text-[10px]">{idx + 1}</sup>
                            {aff}
                          </p>
                        ))}
                      </div>
                    </>
                  );
                })()
              ) : (
                <>
                  {(meta.author || meta.coAuthors) && (
                    <p>{[meta.author, meta.coAuthors].filter(Boolean).join(', ')}</p>
                  )}
                  {meta.affiliation && <p>{meta.affiliation}</p>}
                </>
              )}
              {meta.degreeProgram?.trim() && <p className="mt-2">{meta.degreeProgram.trim()}</p>}
              {(!isApaPro || !isApa) && (
                <>
                  {meta.course && <p>{meta.course}</p>}
                  {meta.instructor && <p>{meta.instructor}</p>}
                  {meta.date && <p>{meta.date}</p>}
                </>
              )}
            </div>

            {isApaPro && meta.authorNote.trim() && (
              <div className="mt-auto w-full pt-12 text-left">
                <p className="text-center font-bold">Author Note</p>
                {meta.authorNote
                  .split(/\r?\n+/)
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line, i) => (
                    <p key={i} className="indent-8">
                      {line}
                    </p>
                  ))}
              </div>
            )}
          </div>
          <div className="mt-4 text-center font-sans text-[11px] text-neutral-400">
            Title Page · {custom ? `${custom.name || 'Custom'}` : profile.shortName} · {(custom ? custom.pageSize : options.pageSize) === 'a4' ? 'A4' : 'US Letter'} · {custom ? `${custom.marginTopIn}/${custom.marginBottomIn}/${custom.marginLeftIn}/${custom.marginRightIn} in` : '1 in'} margins
          </div>
        </article>
      )}

      {/* Abstract Page (APA 7) */}
      {showAbstractPage && abstractPageNumber !== null && (
        <article
          className="paper-sheet mx-auto flex w-full max-w-[680px] flex-col bg-white px-12 py-10 text-black sm:px-14 sm:py-12"
          style={pageStyle}
        >
          {renderHeader(abstractPageNumber)}
          <div className="flex-1">
            <p className="text-center font-bold">Abstract</p>
            <p>{abstractText}</p>
            {meta.keywords.trim() && (
              <p className="indent-8">
                <span className="italic">Keywords:</span> {meta.keywords.trim().replace(/\.+$/, '')}
              </p>
            )}
          </div>
          <div className="mt-4 text-center font-sans text-[11px] text-neutral-400">
            Abstract Page · Unindented paragraph
          </div>
        </article>
      )}

      {/* Body Page(s) */}
      <article
        className="paper-sheet mx-auto flex w-full max-w-[680px] flex-col bg-white px-12 py-10 text-black sm:px-14 sm:py-12"
        style={{
          fontFamily: font.cssFamily,
          fontSize: `${Math.min(13.5, effectiveFontPt * 1.02)}px`,
          lineHeight: effectiveLineHeight,
          minHeight: '780px',
        }}
      >
        {renderHeader(bodyStartPageNumber)}

        {/* MLA 9 First Page header block (group projects list each author on their own line) */}
        {!isApa && !showSeparateTitlePage && (
          <div className="mb-1">
            {(() => {
              const mlaAuthors = isBlind
                ? ['[Author Name Omitted for Double-Blind Review]']
                : meta.authorsList && meta.authorsList.some((a) => a.name.trim())
                ? meta.authorsList.map((a) => a.name.trim()).filter(Boolean)
                : [
                    meta.author,
                    ...(meta.coAuthors
                      ? meta.coAuthors.split(',').map((s) => s.trim())
                      : []),
                  ].filter((l) => l.trim());
              return mlaAuthors.map((name, idx) => <p key={idx}>{name}</p>);
            })()}
            {meta.instructor && <p>{meta.instructor}</p>}
            {meta.course && <p>{meta.course}</p>}
            {meta.date && <p>{meta.date}</p>}
            <p className="text-center">{toTitleCase(docTitle, 'mla9')}</p>
          </div>
        )}

        {/* APA 7 repeated bold centered title on body page 1 */}
        {isApa && (
          <p className="text-center font-bold">{toTitleCase(docTitle, 'apa7')}</p>
        )}

        <div
          className={`flex-1 ${custom?.alignment === 'justify' ? 'text-justify' : 'text-left'} ${
            custom?.columns === 2 ? 'sm:columns-2 sm:gap-6' : ''
          }`}
        >
          {(() => {
            let h1Count = 0;
            let h2Count = 0;
            let h3Count = 0;
            return bodyBlocks.map((block, idx) => {
            if (isApa && (block.type === 'heading4' || block.type === 'heading5')) {
              const hText = toTitleCase(block.runs.map((r) => r.text).join('').trim().replace(/\.?$/, '. '), 'apa7');
              const next = bodyBlocks[idx + 1];
              const runIn = next && next.type === 'paragraph' ? transformRuns(next.runs, next.id) : null;
              return (
                <p key={block.id} className="indent-8">
                  <span className={`font-bold ${block.type === 'heading5' ? 'italic' : ''}`}>
                    {hText}
                  </span>
                  {runIn && renderRuns(runIn.runs, options.highlightChangesInPreview && runIn.changed)}
                </p>
              );
            }

            // Skip paragraph already rendered as run-in after APA L4/L5
            if (
              isApa &&
              idx > 0 &&
              block.type === 'paragraph' &&
              (bodyBlocks[idx - 1].type === 'heading4' || bodyBlocks[idx - 1].type === 'heading5')
            ) {
              return null;
            }

            if (block.type === 'heading1') {
              const raw = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
              const isApp = /^Appendix\b/i.test(raw);
              if (!isApp && custom?.numberedHeadings && !/^\d+\./.test(raw)) {
                h1Count += 1;
                h2Count = 0;
                h3Count = 0;
              }
              const prefix =
                !isApp && custom?.numberedHeadings && !/^\d+\./.test(raw) ? `${h1Count}. ` : '';
              return (
                <p
                  key={block.id}
                  className={`font-bold ${isApa && !custom?.numberedHeadings ? 'text-center' : 'text-left'}`}
                >
                  {prefix}{raw}
                </p>
              );
            }

            if (block.type === 'heading2') {
              const raw = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
              if (custom?.numberedHeadings && !/^\d+\.\d+/.test(raw)) {
                h2Count += 1;
                h3Count = 0;
              }
              const prefix =
                custom?.numberedHeadings && !/^\d+\.\d+/.test(raw)
                  ? `${Math.max(1, h1Count)}.${h2Count} `
                  : '';
              return (
                <p
                  key={block.id}
                  className={isApa ? 'text-left font-bold' : 'text-left italic'}
                >
                  {prefix}{raw}
                </p>
              );
            }

            if (block.type === 'heading3') {
              const raw = toTitleCase(block.runs.map((r) => r.text).join('').trim(), options.targetStyle);
              if (custom?.numberedHeadings && !/^\d+\.\d+\.\d+/.test(raw)) {
                h3Count += 1;
              }
              const prefix =
                custom?.numberedHeadings && !/^\d+\.\d+\.\d+/.test(raw)
                  ? `${Math.max(1, h1Count)}.${Math.max(1, h2Count)}.${h3Count} `
                  : '';
              return (
                <p
                  key={block.id}
                  className={isApa || custom?.numberedHeadings ? 'text-left font-bold italic' : 'text-center font-bold'}
                >
                  {prefix}{raw}
                </p>
              );
            }

            if (block.type === 'heading4') {
              return (
                <p key={block.id} className="text-center italic">
                  {toTitleCase(block.runs.map((r) => r.text).join(''), options.targetStyle)}
                </p>
              );
            }

            if (block.type === 'heading5') {
              return (
                <p key={block.id} className="text-left underline">
                  {toTitleCase(block.runs.map((r) => r.text).join(''), options.targetStyle)}
                </p>
              );
            }

            if (block.type === 'blockquote') {
              const transformed = transformRuns(block.runs, block.id);
              return (
                <p key={block.id} className="pl-8">
                  {renderRuns(transformed.runs, options.highlightChangesInPreview && transformed.changed)}
                </p>
              );
            }

            if (block.type === 'tableCaption' || block.type === 'figureCaption') {
              if (!isApa && block.type === 'figureCaption' && bodyBlocks[idx + 1]?.type === 'image') {
                return null;
              }
              const audit = mediaAudit.find((m) => m.blockId === block.id);
              const rawText = block.runs.map((r) => r.text).join('').trim();
              const applyFix = options.applyCaptionFixes && audit && audit.applyFix;
              const displaySource = applyFix && audit ? audit.suggestedLabel : rawText;

              if (isApa) {
                const m = displaySource.match(/^((?:Table|Figure|Fig\.?)\s*\d+)\s*[—.:\-–]?\s*(.*)$/i);
                if (m) {
                  const num = m[1].match(/\d+/)?.[0] ?? '1';
                  const prefixWord = block.type === 'tableCaption' ? 'Table' : 'Figure';
                  return (
                    <div
                      key={block.id}
                      className={options.highlightChangesInPreview && applyFix ? 'bg-amber-50/90 px-1 rounded-xs' : ''}
                    >
                      <p className="font-bold">{prefixWord} {num}</p>
                      {m[2]?.trim() && <p className="italic">{toTitleCase(m[2].trim())}</p>}
                    </div>
                  );
                }
              }

              return (
                <p
                  key={block.id}
                  className={options.highlightChangesInPreview && applyFix ? 'bg-amber-50/90 px-1 rounded-xs' : ''}
                >
                  {displaySource}
                </p>
              );
            }

            if (block.type === 'table' && block.table) {
              const nextPlain = bodyBlocks[idx + 1]?.runs.map((r) => r.text).join('').trim() ?? '';
              const nextIsNote = bodyBlocks[idx + 1]?.type === 'paragraph' && /^(?:Note\.|Source:)/i.test(nextPlain);
              return (
                <div
                  key={block.id}
                  className={`overflow-x-auto ${nextIsNote ? 'mt-3 mb-1' : 'my-3'}`}
                  style={{ lineHeight: 1.45 }}
                >
                  <table className="w-full border-collapse text-[11.5px]">
                    <tbody>
                      {block.table.rows.map((row, rIdx) => {
                        const isLast = rIdx === block.table!.rows.length - 1;
                        return (
                          <tr
                            key={rIdx}
                            className={`${rIdx === 0 ? 'border-t border-b border-black' : ''} ${
                              isLast ? 'border-b border-black' : ''
                            }`}
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                colSpan={cell.colSpan}
                                className={`px-2 py-1.5 ${
                                  cell.align === 'center'
                                    ? 'text-center'
                                    : cell.align === 'right'
                                    ? 'text-right'
                                    : 'text-left'
                                }`}
                              >
                                {renderRuns(cell.runs)}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            }

            if (block.type === 'image' && block.image) {
              const prevBlock = !isApa && idx > 0 ? bodyBlocks[idx - 1] : null;
              let prevCaption: string | null = null;
              let prevCaptionFixed = false;
              if (prevBlock && prevBlock.type === 'figureCaption') {
                const audit = mediaAudit.find((m) => m.blockId === prevBlock.id);
                const applyFix = Boolean(options.applyCaptionFixes && audit && audit.applyFix);
                prevCaption =
                  applyFix && audit
                    ? audit.suggestedLabel
                    : prevBlock.runs.map((r) => r.text).join('').trim();
                prevCaptionFixed = applyFix;
              }
              return (
                <div key={block.id} className="my-4">
                  <div className="flex flex-col items-center">
                    <img
                      src={block.image.dataUrl}
                      alt={block.image.altText || 'Embedded figure'}
                      className="max-h-[300px] max-w-full object-contain"
                    />
                  </div>
                  {prevCaption && (
                    <p
                      className={`mt-2 ${
                        options.highlightChangesInPreview && prevCaptionFixed
                          ? 'bg-amber-50/90 px-1 rounded-xs'
                          : ''
                      }`}
                    >
                      {prevCaption}
                    </p>
                  )}
                </div>
              );
            }

            if (block.type === 'listItem') {
              const transformed = transformRuns(block.runs, block.id);
              return (
                <p key={block.id} className="pl-8 -indent-4">
                  • {renderRuns(transformed.runs, options.highlightChangesInPreview && transformed.changed)}
                </p>
              );
            }

            const transformed = transformRuns(block.runs, block.id);
            const plain = transformed.runs.map((r) => r.text).join('').trim();
            const isNoteOrSource = /^(?:Note\.|Source:)/i.test(plain);
            const isCenteredPlaceholder = /^\[Insert your .*\]$/i.test(plain);
            const indentCls =
              isCenteredPlaceholder
                ? 'text-center'
                : isNoteOrSource || (custom && custom.firstLineIndentIn <= 0)
                ? ''
                : custom && custom.firstLineIndentIn < 0.35
                ? 'indent-4'
                : 'indent-8';
            return (
              <p key={block.id} className={indentCls}>
                {renderRuns(transformed.runs, options.highlightChangesInPreview && transformed.changed)}
              </p>
            );
          });
          })()}
        </div>

        <div className="mt-6 text-center font-sans text-[11px] text-neutral-400">
          Manuscript Body · {custom ? `${custom.name} · ` : ''}{font.docxName} {effectiveFontPt} pt · {effectiveLineHeight === 2 ? 'Double-spaced' : `${effectiveLineHeight}× spacing`}{custom?.columns === 2 ? ' · 2 columns' : ''}{custom?.lineNumbers ? ' · Line numbers in .docx' : ''}
        </div>
      </article>

      {/* References / Works Cited Page */}
      {sortedCitations.length > 0 && refPageNumber !== null && (
        <article
          className="paper-sheet mx-auto flex w-full max-w-[680px] flex-col bg-white px-12 py-10 text-black sm:px-14 sm:py-12"
          style={{
            fontFamily: font.cssFamily,
            fontSize: `${Math.min(13.5, effectiveFontPt * 1.02)}px`,
            lineHeight: effectiveLineHeight,
            minHeight: '540px',
          }}
        >
          {renderHeader(refPageNumber)}
          <p className={`text-center ${(custom ? custom.referenceHeadingBold : profile.referenceTitleBold) ? 'font-bold' : ''}`}>
            {custom?.referenceHeading.trim()
              ? custom.referenceHeading.trim()
              : sortedCitations.length === 1
              ? profile.referenceTitleSingular
              : profile.referenceTitlePlural}
          </p>
          <div className="flex-1">
            {(() => {
              let prevGroupKey = '';
              return sortedCitations.map((cite, cIdx) => {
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
                const needsAttention =
                  cite.confidence !== 'high' && options.highlightChangesInPreview;
                return (
                  <p
                    key={cite.id}
                    className={`pl-8 -indent-8 break-words ${
                      needsAttention ? 'bg-amber-50/90 rounded-xs px-1 -mx-1' : ''
                    }`}
                  >
                    {renderRuns(finalRuns)}
                  </p>
                );
              });
            })()}
          </div>
          <div className="mt-6 text-center font-sans text-[11px] text-neutral-400">
            {custom?.referenceHeading.trim() || (sortedCitations.length === 1 ? profile.referenceTitleSingular : profile.referenceTitlePlural)} · {isNumberedRefs ? 'Numbered [1]' : 'Alphabetical'} · Hanging indent
          </div>
        </article>
      )}

      {/* Appendix Page (APA 7 Section 2.17: after References) */}
      {appendixBlocks.length > 0 && appendixPageNumber !== null && (
        <article
          className="paper-sheet mx-auto flex w-full max-w-[680px] flex-col bg-white px-12 py-10 text-black sm:px-14 sm:py-12"
          style={{
            fontFamily: font.cssFamily,
            fontSize: `${Math.min(13.5, effectiveFontPt * 1.02)}px`,
            lineHeight: effectiveLineHeight,
            minHeight: '540px',
          }}
        >
          {renderHeader(appendixPageNumber)}
          <div className="flex-1 text-left">
            {appendixBlocks.map((block) => {
              if (block.type === 'heading1') {
                return (
                  <p key={block.id} className="text-center font-bold">
                    {toTitleCase(block.runs.map((r) => r.text).join(''), options.targetStyle)}
                  </p>
                );
              }
              if (block.type === 'heading2') {
                return (
                  <p key={block.id} className="text-left font-bold">
                    {toTitleCase(block.runs.map((r) => r.text).join(''), options.targetStyle)}
                  </p>
                );
              }
              if (block.type === 'table' && block.table) {
                return (
                  <div key={block.id} className="my-3 overflow-x-auto" style={{ lineHeight: 1.45 }}>
                    <table className="w-full border-collapse text-[11.5px]">
                      <tbody>
                        {block.table.rows.map((row, rIdx) => {
                          const isLast = rIdx === block.table!.rows.length - 1;
                          return (
                            <tr
                              key={rIdx}
                              className={`${rIdx === 0 ? 'border-t border-b border-black' : ''} ${
                                isLast ? 'border-b border-black' : ''
                              }`}
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  colSpan={cell.colSpan}
                                  className={`px-2 py-1.5 ${
                                    cell.align === 'center'
                                      ? 'text-center'
                                      : cell.align === 'right'
                                      ? 'text-right'
                                      : 'text-left'
                                  }`}
                                >
                                  {renderRuns(cell.runs)}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              }
              const plain = block.runs.map((r) => r.text).join('').trim();
              const isNote = /^(?:Note\.|Source:)/i.test(plain);
              return (
                <p key={block.id} className={isNote ? '' : 'indent-8'}>
                  {renderRuns(block.runs)}
                </p>
              );
            })}
          </div>
          <div className="mt-6 text-center font-sans text-[11px] text-neutral-400">
            Appendix · New page after References (APA 7 Section 2.17)
          </div>
        </article>
      )}
    </div>
  );
}

import { jsPDF } from 'jspdf';
import type { OfficialStyleLink } from './styleProfiles';

export type RgbTuple = [number, number, number];

export interface PdfManualSection {
  id: string;
  number: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  accentRgb: RgbTuple;
  softRgb: RgbTuple;
  borderRgb: RgbTuple;
  overview: string;
  steps: { title: string; detail: string }[];
  tips: string[];
  warning?: string;
  customTable?: 'shortcuts' | 'compare' | 'files';
}

export interface PdfManualPayload {
  quickStart: { step: string; title: string; description: string; rgb: RgbTuple }[];
  sections: PdfManualSection[];
  shortcuts: { syntax: string; result: string; styleNote: string }[];
  fileFormats: { format: string; purpose: string; support: string }[];
  styleCompare: { aspect: string; apa7: string; mla9: string }[];
  faqs: { q: string; a: string }[];
  officialLinks: OfficialStyleLink[];
}

// Convert non-WinAnsi Unicode glyphs so built-in Helvetica renders cleanly without garbled symbols
function pdfSafe(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2192/g, '->')
    .replace(/\u2194/g, '<->')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '');
}

const NAVY: RgbTuple = [6, 30, 69];
const NAVY_DARK: RgbTuple = [4, 22, 51];
const COBALT: RgbTuple = [0, 82, 165];
const TEAL: RgbTuple = [0, 122, 130];
const TEAL_BRIGHT: RgbTuple = [45, 212, 207];
const INK_MUTED: RgbTuple = [70, 90, 117];
const INK_FAINT: RgbTuple = [110, 130, 155];
const BORDER_LIGHT: RgbTuple = [215, 226, 238];
const SURFACE_SUBTLE: RgbTuple = [243, 247, 251];
const WHITE: RgbTuple = [255, 255, 255];

export function generateUserManualPdf(payload: PdfManualPayload): Blob {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter', // 612 x 792 pt
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 44;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 52;

  let y = 0;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > bottomLimit) {
      doc.addPage();
      y = 54;
    }
  };

  // ==========================================================
  // PAGE 1: COLORFUL COVER PAGE
  // ==========================================================
  doc.setFillColor(...NAVY_DARK);
  doc.rect(0, 0, pageWidth, 340, 'F');

  // Subtle decorative color bands on cover
  doc.setFillColor(...COBALT);
  doc.rect(0, 326, pageWidth * 0.62, 14, 'F');
  doc.setFillColor(...TEAL_BRIGHT);
  doc.rect(pageWidth * 0.62, 326, pageWidth * 0.38, 14, 'F');

  // Accent corner ribbon stripe
  doc.setFillColor(...TEAL);
  doc.rect(0, 0, pageWidth, 8, 'F');

  // Wordmark
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...WHITE);
  doc.text('FORMATTI', marginX, 74);
  const wordmarkW = doc.getTextWidth('FORMATTI');
  doc.setTextColor(...TEAL_BRIGHT);
  doc.text('X', marginX + wordmarkW, 74);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(197, 216, 238);
  doc.text('Clean. Consistent. Compliant.', marginX, 92);

  // Main Cover Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(...WHITE);
  doc.text('User Manual', marginX, 168);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14);
  doc.setTextColor(125, 236, 232);
  doc.text('Complete Handbook  |  APA 7th & MLA 9th Edition Studio', marginX, 196);

  doc.setFontSize(11);
  doc.setTextColor(212, 228, 247);
  const coverIntro = doc.splitTextToSize(
    pdfSafe(
      'Step-by-step instructions for generating customized .docx placeholder templates, composing manuscripts from scratch, bulk-importing BibTeX/RIS/CSV citations, encrypting local .formattix.json drafts, and formatting existing Word documents entirely inside your browser.'
    ),
    contentWidth - 20
  );
  doc.text(coverIntro, marginX, 232);

  // Quick Start 4-Step Cards on Cover
  y = 374;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text('Quick Start in 4 Easy Steps', marginX, y);
  y += 16;

  const qsGap = 10;
  const qsCardW = (contentWidth - qsGap) / 2;
  const qsCardH = 74;

  payload.quickStart.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = marginX + col * (qsCardW + qsGap);
    const cy = y + row * (qsCardH + qsGap);

    doc.setFillColor(...SURFACE_SUBTLE);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.8);
    doc.roundedRect(cx, cy, qsCardW, qsCardH, 6, 6, 'FD');

    doc.setFillColor(...item.rgb);
    doc.roundedRect(cx + 12, cy + 12, 42, 17, 4, 4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...WHITE);
    doc.text(pdfSafe(item.step), cx + 33, cy + 23.5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...NAVY);
    doc.text(pdfSafe(item.title), cx + 62, cy + 24);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...INK_MUTED);
    const descLines = doc.splitTextToSize(pdfSafe(item.description), qsCardW - 24);
    doc.text(descLines.slice(0, 2), cx + 12, cy + 44);
  });

  y += qsCardH * 2 + qsGap + 30;

  // Color-coded Contents Overview on Cover
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text('What Is Inside This Manual', marginX, y);
  y += 16;

  payload.sections.forEach((sec, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = marginX + col * (contentWidth / 2);
    const cy = y + row * 24;

    doc.setFillColor(...sec.accentRgb);
    doc.circle(cx + 5, cy - 3, 3.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...sec.accentRgb);
    doc.text(sec.number, cx + 15, cy);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...NAVY);
    doc.text(pdfSafe(sec.shortTitle), cx + 34, cy);
  });

  // Privacy Highlight Box at Bottom of Cover
  doc.setFillColor(230, 247, 247);
  doc.setDrawColor(167, 224, 224);
  doc.setLineWidth(0.8);
  doc.roundedRect(marginX, pageHeight - 122, contentWidth, 54, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...TEAL);
  doc.text('Privacy-First Architecture: Zero Document Storage', marginX + 14, pageHeight - 102);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...NAVY);
  doc.text(
    pdfSafe(
      'All .docx uploads, composed drafts, tables, images, and .formattix.json backups are processed strictly inside your browser.'
    ),
    marginX + 14,
    pageHeight - 85
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...INK_FAINT);
  doc.text(
    pdfSafe('© 2026 | Designed & Developed by Dr Joydip Chandra'),
    pageWidth / 2,
    pageHeight - 36,
    { align: 'center' }
  );

  // ==========================================================
  // CONTENT PAGES: 8 COLOR-CODED SECTIONS
  // ==========================================================
  const drawTable = (
    headers: string[],
    rows: string[][],
    colWidths: number[],
    headerRgb: RgbTuple,
    borderRgb: RgbTuple,
    tintRgb: RgbTuple
  ) => {
    const padX = 7;
    const padY = 6;
    const lineH = 11.5;

    const drawHeader = () => {
      ensureSpace(26);
      doc.setFillColor(...headerRgb);
      doc.rect(marginX, y, contentWidth, 22, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...WHITE);
      let x = marginX;
      headers.forEach((h, i) => {
        doc.text(pdfSafe(h), x + padX, y + 14);
        x += colWidths[i];
      });
      y += 22;
    };

    drawHeader();

    rows.forEach((row, rIdx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      const cellLines = row.map((cell, i) =>
        doc.splitTextToSize(pdfSafe(cell), colWidths[i] - padX * 2)
      );
      const maxLines = Math.max(...cellLines.map((l) => l.length), 1);
      const rowH = maxLines * lineH + padY * 2;

      if (y + rowH > bottomLimit) {
        doc.addPage();
        y = 54;
        drawHeader();
      }

      if (rIdx % 2 === 1) {
        doc.setFillColor(...tintRgb);
      } else {
        doc.setFillColor(...WHITE);
      }
      doc.setDrawColor(...borderRgb);
      doc.setLineWidth(0.5);
      doc.rect(marginX, y, contentWidth, rowH, 'FD');

      let x = marginX;
      cellLines.forEach((lines, i) => {
        doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(...(i === 0 ? NAVY : INK_MUTED));
        doc.text(lines, x + padX, y + padY + 8.5);
        x += colWidths[i];
      });
      y += rowH;
    });

    y += 12;
  };

  payload.sections.forEach((sec, sIdx) => {
    // Put every 2 sections comfortably, or start on a fresh page when space is tight
    if (sIdx === 0) {
      doc.addPage();
      y = 54;
    } else {
      ensureSpace(155);
      if (y > 60) y += 10;
    }

    // Color-coded section banner
    doc.setFillColor(...sec.softRgb);
    doc.setDrawColor(...sec.borderRgb);
    doc.setLineWidth(1);
    const subLines = doc.splitTextToSize(pdfSafe(sec.subtitle), contentWidth - 70);
    const bannerH = 44 + Math.max(0, subLines.length - 1) * 11;
    doc.roundedRect(marginX, y, contentWidth, bannerH, 6, 6, 'FD');

    // Number badge box
    doc.setFillColor(...sec.accentRgb);
    doc.roundedRect(marginX + 12, y + 10, 32, 24, 5, 5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...WHITE);
    doc.text(sec.number, marginX + 28, y + 26, { align: 'center' });

    // Title & subtitle
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...NAVY);
    doc.text(pdfSafe(sec.title), marginX + 54, y + 23);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...INK_MUTED);
    doc.text(subLines, marginX + 54, y + 36);

    y += bannerH + 14;

    // Overview paragraph
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...INK_MUTED);
    const ovLines = doc.splitTextToSize(pdfSafe(sec.overview), contentWidth);
    ensureSpace(ovLines.length * 13 + 8);
    doc.text(ovLines, marginX, y);
    y += ovLines.length * 13 + 10;

    // Numbered steps
    sec.steps.forEach((step, idx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      const detailLines = doc.splitTextToSize(pdfSafe(step.detail), contentWidth - 46);
      const boxH = 22 + detailLines.length * 12;
      ensureSpace(boxH + 6);

      doc.setFillColor(...SURFACE_SUBTLE);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.setLineWidth(0.5);
      doc.roundedRect(marginX, y, contentWidth, boxH, 5, 5, 'FD');

      doc.setFillColor(...sec.accentRgb);
      doc.roundedRect(marginX + 10, y + 10, 20, 18, 4, 4, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...WHITE);
      doc.text(String(idx + 1), marginX + 20, y + 22, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...NAVY);
      doc.text(pdfSafe(step.title), marginX + 38, y + 17);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...INK_MUTED);
      doc.text(detailLines, marginX + 38, y + 30);

      y += boxH + 7;
    });

    y += 4;

    // Contextual Tables
    if (sec.customTable === 'shortcuts') {
      drawTable(
        ['Quick Paste Syntax', 'Creates Block', 'Automatic Formatting'],
        payload.shortcuts.map((r) => [r.syntax, r.result, r.styleNote]),
        [140, 110, contentWidth - 250],
        COBALT,
        [191, 219, 254],
        [239, 246, 255]
      );
    }

    if (sec.customTable === 'files') {
      drawTable(
        ['File Type', 'Used For', 'Support'],
        payload.fileFormats.map((r) => [r.format, r.purpose, r.support]),
        [105, contentWidth - 220, 115],
        [79, 70, 229],
        [199, 210, 254],
        [238, 242, 255]
      );
    }

    if (sec.customTable === 'compare') {
      drawTable(
        ['Element', 'APA 7th Edition', 'MLA 9th Edition'],
        payload.styleCompare.map((r) => [r.aspect, r.apa7, r.mla9]),
        [116, (contentWidth - 116) / 2, (contentWidth - 116) / 2],
        [225, 29, 72],
        [254, 205, 211],
        [255, 241, 242]
      );
    }

    // Warning Callout
    if (sec.warning) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      const wLines = doc.splitTextToSize(pdfSafe(sec.warning), contentWidth - 26);
      const wH = wLines.length * 12 + 18;
      ensureSpace(wH + 8);
      doc.setFillColor(255, 251, 235);
      doc.setDrawColor(252, 211, 77);
      doc.setLineWidth(0.8);
      doc.roundedRect(marginX, y, contentWidth, wH, 5, 5, 'FD');
      doc.setTextColor(120, 53, 15);
      doc.setFont('helvetica', 'bold');
      doc.text(wLines, marginX + 12, y + 14);
      y += wH + 8;
    }

    // Helpful Tips Callout
    if (sec.tips.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      const tipLineSets = sec.tips.map((t) =>
        doc.splitTextToSize(pdfSafe(`- ${t}`), contentWidth - 26)
      );
      const totalTipLines = tipLineSets.reduce((acc, l) => acc + l.length, 0);
      const tipH = 22 + totalTipLines * 11.5 + sec.tips.length * 2;
      ensureSpace(tipH + 10);

      doc.setFillColor(...sec.softRgb);
      doc.setDrawColor(...sec.borderRgb);
      doc.setLineWidth(0.7);
      doc.roundedRect(marginX, y, contentWidth, tipH, 5, 5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...sec.accentRgb);
      doc.text('Helpful Tips', marginX + 12, y + 14);

      let ty = y + 27;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...NAVY);
      tipLineSets.forEach((lines) => {
        doc.text(lines, marginX + 12, ty);
        ty += lines.length * 11.5 + 2;
      });
      y += tipH + 10;
    }
  });

  // ==========================================================
  // FREQUENTLY ASKED QUESTIONS
  // ==========================================================
  ensureSpace(120);
  y += 10;
  doc.setFillColor(...TEAL);
  doc.roundedRect(marginX, y, contentWidth, 28, 5, 5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...WHITE);
  doc.text('Frequently Asked Questions', marginX + 14, y + 18);
  y += 40;

  payload.faqs.forEach((faq) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.4);
    const qLines = doc.splitTextToSize(pdfSafe(`Q: ${faq.q}`), contentWidth - 20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.7);
    const aLines = doc.splitTextToSize(pdfSafe(faq.a), contentWidth - 20);
    const blockH = qLines.length * 12 + aLines.length * 11.5 + 18;
    ensureSpace(blockH + 6);

    doc.setFillColor(...SURFACE_SUBTLE);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.5);
    doc.roundedRect(marginX, y, contentWidth, blockH, 5, 5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...NAVY);
    doc.text(qLines, marginX + 10, y + 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(...INK_MUTED);
    doc.text(aLines, marginX + 10, y + 14 + qLines.length * 12 + 3);
    y += blockH + 7;
  });

  // ==========================================================
  // OFFICIAL EXTERNAL STYLE MANUALS (CLICKABLE LINKS)
  // ==========================================================
  ensureSpace(120);
  y += 12;
  doc.setFillColor(...NAVY);
  doc.roundedRect(marginX, y, contentWidth, 28, 5, 5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...WHITE);
  doc.text('Official External Style Manuals', marginX + 14, y + 18);
  y += 40;

  payload.officialLinks.forEach((link) => {
    ensureSpace(40);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setFillColor(...WHITE);
    doc.setLineWidth(0.6);
    doc.roundedRect(marginX, y, contentWidth, 34, 4, 4, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...TEAL);
    doc.text(pdfSafe(link.style), marginX + 10, y + 14);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...NAVY);
    doc.text(pdfSafe(`${link.title} (${link.organization})`), marginX + 52, y + 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...COBALT);
    doc.textWithLink(pdfSafe(link.url), marginX + 52, y + 26, { url: link.url });

    y += 40;
  });

  // ==========================================================
  // RUNNING HEADER & FOOTER ON ALL CONTENT PAGES (PAGE 2+)
  // ==========================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);

    // Top accent bar
    doc.setFillColor(...COBALT);
    doc.rect(0, 0, pageWidth * 0.65, 4, 'F');
    doc.setFillColor(...TEAL_BRIGHT);
    doc.rect(pageWidth * 0.65, 0, pageWidth * 0.35, 4, 'F');

    // Header text
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    doc.text('FORMATTIX USER MANUAL', marginX, 28);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...INK_FAINT);
    doc.text('APA 7th & MLA 9th Edition', pageWidth - marginX, 28, { align: 'right' });

    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.5);
    doc.line(marginX, 35, pageWidth - marginX, 35);

    // Footer line & text
    doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...INK_FAINT);
    doc.text(
      pdfSafe('© 2026 | Designed & Developed by Dr Joydip Chandra'),
      marginX,
      pageHeight - 23
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 23, {
      align: 'right',
    });
  }

  return doc.output('blob');
}

export function triggerPdfDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

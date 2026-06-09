import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import type { PacketEntry, PacketInput } from './types';
import { GROUP_LABELS } from './types';
import { checkFile } from './files';

// ---------------------------------------------------------------------------
// Merged-PDF builder.
//
// Front matter = 1 cover page + N table-of-contents pages (N derived from the
// entry count). TOC page numbers are computed in a counting pass BEFORE any
// content is embedded, so the numbers printed are correct.
// ---------------------------------------------------------------------------

const LETTER = { w: 612, h: 792 };
const MARGIN = 54;
const INK = rgb(0.1, 0.1, 0.12);
const MUTED = rgb(0.42, 0.42, 0.47);
const RULE = rgb(0.8, 0.8, 0.83);
const TOC_LINE = 20;
const TOC_FIRST_PAGE_ROWS = 26; // after the heading block
const TOC_NEXT_PAGE_ROWS = 34;

const DISCLAIMER =
  'This packet is a document-preparation aid, not legal advice. Requirements vary by ' +
  'landlord and building. The 40x-rent (applicant) and 80x-rent (guarantor) income ' +
  'figures are common norms, not law. Verify exact requirements with the specific ' +
  'landlord or managing agent.';

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

/** Greedy word-wrap; returns the lines that fit within maxWidth. */
function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawWrapped(
  page: PDFPage,
  text: string,
  opts: { x: number; y: number; maxWidth: number; font: PDFFont; size: number; lineHeight: number; color?: ReturnType<typeof rgb> },
): number {
  const lines = wrapText(text, opts.font, opts.size, opts.maxWidth);
  let y = opts.y;
  for (const line of lines) {
    page.drawText(line, { x: opts.x, y, size: opts.size, font: opts.font, color: opts.color ?? INK });
    y -= opts.lineHeight;
  }
  return y;
}

async function readBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

/** How many pages a single file contributes to the merged document. */
async function pageCountOf(file: File): Promise<number> {
  const check = checkFile(file);
  if (check.ok && check.kind === 'pdf') {
    try {
      const doc = await PDFDocument.load(await readBytes(file), { ignoreEncryption: true });
      return doc.getPageCount();
    } catch {
      return 1; // unreadable PDF still gets a placeholder page
    }
  }
  return 1; // image → one page
}

function situationSummary(input: PacketInput): string[] {
  const s = input.situation;
  const lines: string[] = [];
  if (s.monthlyRent > 0) {
    lines.push(`Target monthly rent: $${s.monthlyRent.toLocaleString()}`);
  }
  lines.push(
    `Applicant: ${
      s.applicantType === 'student'
        ? 'Student'
        : s.employmentType === 'self_employed'
          ? 'Self-employed'
          : 'W-2 employee'
    }`,
  );
  if (s.hasGuarantor) {
    lines.push(
      `Guarantor: yes (${s.guarantorEmploymentType === 'self_employed' ? 'self-employed' : 'W-2'})`,
    );
  }
  if (s.isInternational) lines.push('International applicant: yes');
  lines.push(`Documents included: ${input.entries.length}`);
  return lines;
}

function drawCover(page: PDFPage, fonts: Fonts, input: PacketInput): void {
  const left = MARGIN;
  const maxWidth = LETTER.w - MARGIN * 2;
  let y = LETTER.h - MARGIN - 12;

  page.drawText('Apartment Application Packet', { x: left, y, size: 24, font: fonts.bold, color: INK });
  y -= 30;
  page.drawText(`Prepared ${new Date().toLocaleDateString()}`, { x: left, y, size: 11, font: fonts.regular, color: MUTED });
  y -= 28;

  page.drawLine({ start: { x: left, y }, end: { x: left + maxWidth, y }, thickness: 1, color: RULE });
  y -= 28;

  for (const line of situationSummary(input)) {
    page.drawText(line, { x: left, y, size: 12, font: fonts.regular, color: INK });
    y -= 20;
  }

  y -= 24;
  page.drawText('Please note', { x: left, y, size: 11, font: fonts.bold, color: MUTED });
  y -= 18;
  drawWrapped(page, DISCLAIMER, { x: left, y, maxWidth, font: fonts.regular, size: 10, lineHeight: 15, color: MUTED });
}

interface TocRow {
  index: number;
  label: string;
  group: string;
  startPage: number;
}

function drawTocPages(pages: PDFPage[], fonts: Fonts, rows: TocRow[]): void {
  const left = MARGIN;
  const right = LETTER.w - MARGIN;
  let pageIdx = 0;
  let page = pages[pageIdx];
  let y = LETTER.h - MARGIN - 6;

  page.drawText('Table of Contents', { x: left, y, size: 18, font: fonts.bold, color: INK });
  y -= 28;

  for (const row of rows) {
    if (y < MARGIN + TOC_LINE) {
      pageIdx += 1;
      page = pages[pageIdx];
      y = LETTER.h - MARGIN - 6;
    }
    const num = `${row.index}.`;
    const label = row.label;
    const pageNo = `p. ${row.startPage}`;
    const groupTag = `  (${row.group})`;

    page.drawText(num, { x: left, y, size: 11, font: fonts.bold, color: INK });
    page.drawText(label, { x: left + 22, y, size: 11, font: fonts.regular, color: INK });
    const labelWidth = fonts.regular.widthOfTextAtSize(label, 11);
    page.drawText(groupTag, { x: left + 22 + labelWidth, y, size: 9, font: fonts.regular, color: MUTED });
    const pnWidth = fonts.regular.widthOfTextAtSize(pageNo, 11);
    page.drawText(pageNo, { x: right - pnWidth, y, size: 11, font: fonts.regular, color: MUTED });
    y -= TOC_LINE;
  }
}

function tocPageCount(entryCount: number): number {
  if (entryCount <= TOC_FIRST_PAGE_ROWS) return 1;
  const remaining = entryCount - TOC_FIRST_PAGE_ROWS;
  return 1 + Math.ceil(remaining / TOC_NEXT_PAGE_ROWS);
}

async function embedEntry(
  finalDoc: PDFDocument,
  fonts: Fonts,
  entry: PacketEntry,
): Promise<void> {
  for (const file of entry.files) {
    const bytes = await readBytes(file);
    const check = checkFile(file);
    if (check.ok && check.kind === 'pdf') {
      try {
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const copied = await finalDoc.copyPages(src, src.getPageIndices());
        copied.forEach((p) => finalDoc.addPage(p));
      } catch {
        drawPlaceholder(finalDoc, fonts, entry.label, file.name, 'Could not read this PDF.');
      }
    } else {
      try {
        const img =
          check.ok && check.kind === 'image' && file.type === 'image/png'
            ? await finalDoc.embedPng(bytes)
            : await finalDoc.embedJpg(bytes);
        drawImagePage(finalDoc, fonts, img, entry.label, file.name);
      } catch {
        drawPlaceholder(finalDoc, fonts, entry.label, file.name, 'Could not read this image.');
      }
    }
  }
}

function drawImagePage(
  finalDoc: PDFDocument,
  fonts: Fonts,
  img: { width: number; height: number },
  label: string,
  fileName: string,
): void {
  const page = finalDoc.addPage([LETTER.w, LETTER.h]);
  const captionH = 24;
  const availW = LETTER.w - MARGIN * 2;
  const availH = LETTER.h - MARGIN * 2 - captionH;
  const scale = Math.min(availW / img.width, availH / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  const x = (LETTER.w - w) / 2;
  const y = (LETTER.h - h) / 2 - captionH / 2;
  page.drawImage(img as Parameters<PDFPage['drawImage']>[0], { x, y, width: w, height: h });
  page.drawText(`${label} — ${fileName}`, {
    x: MARGIN,
    y: MARGIN - 18,
    size: 9,
    font: fonts.regular,
    color: MUTED,
  });
}

function drawPlaceholder(
  finalDoc: PDFDocument,
  fonts: Fonts,
  label: string,
  fileName: string,
  reason: string,
): void {
  const page = finalDoc.addPage([LETTER.w, LETTER.h]);
  let y = LETTER.h - MARGIN - 6;
  page.drawText(label, { x: MARGIN, y, size: 14, font: fonts.bold, color: INK });
  y -= 22;
  page.drawText(fileName, { x: MARGIN, y, size: 11, font: fonts.regular, color: MUTED });
  y -= 26;
  page.drawText(reason, { x: MARGIN, y, size: 11, font: fonts.regular, color: rgb(0.7, 0.2, 0.2) });
}

export async function buildMergedPdf(input: PacketInput): Promise<Uint8Array> {
  const finalDoc = await PDFDocument.create();
  finalDoc.setTitle('Apartment Application Packet');
  finalDoc.setCreator('nyc-apartment-packet (client-side)');
  const fonts: Fonts = {
    regular: await finalDoc.embedFont(StandardFonts.Helvetica),
    bold: await finalDoc.embedFont(StandardFonts.HelveticaBold),
  };

  // --- Counting pass: per-entry page counts → TOC start pages -------------
  const entryPageCounts: number[] = [];
  for (const entry of input.entries) {
    let n = 0;
    for (const file of entry.files) n += await pageCountOf(file);
    entryPageCounts.push(n);
  }

  const frontMatter = 1 + tocPageCount(input.entries.length);
  const rows: TocRow[] = [];
  let cursor = frontMatter; // pages before content; first content page = frontMatter + 1
  input.entries.forEach((entry, i) => {
    rows.push({
      index: i + 1,
      label: entry.label,
      group: GROUP_LABELS[entry.group],
      startPage: cursor + 1,
    });
    cursor += entryPageCounts[i];
  });

  // --- Build front matter --------------------------------------------------
  const cover = finalDoc.addPage([LETTER.w, LETTER.h]);
  drawCover(cover, fonts, input);

  const tocPages: PDFPage[] = [];
  for (let i = 0; i < tocPageCount(input.entries.length); i++) {
    tocPages.push(finalDoc.addPage([LETTER.w, LETTER.h]));
  }
  drawTocPages(tocPages, fonts, rows);

  // --- Embed content in order ---------------------------------------------
  for (const entry of input.entries) {
    await embedEntry(finalDoc, fonts, entry);
  }

  return finalDoc.save();
}

import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { buildMergedPdf } from './buildPdf';
import { buildZip } from './buildZip';
import type { PacketEntry, PacketInput } from './types';
import type { Situation } from '../requirements';

// 1x1 transparent PNG.
const PNG_1x1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function fromBase64(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function pdfFile(name: string, pages: number): Promise<File> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 300]);
  return new File([await doc.save()], name, { type: 'application/pdf' });
}

function pngFile(name: string): File {
  return new File([fromBase64(PNG_1x1)], name, { type: 'image/png' });
}

const situation: Situation = { monthlyRent: 3000, applicantType: 'employed', employmentType: 'w2' };
const wrap = (entries: PacketEntry[]): PacketInput => ({ situation, entries });

describe('buildMergedPdf', () => {
  it('produces a valid PDF with cover + TOC + content pages, page count correct', async () => {
    const entries: PacketEntry[] = [
      { id: 'core-photo-id', label: 'Photo ID', group: 'core', files: [pngFile('id.png')] },
      {
        id: 'applicant-pay-stubs',
        label: 'Recent pay stubs',
        group: 'applicant_income',
        files: [await pdfFile('stubs.pdf', 2)],
      },
    ];
    const bytes = await buildMergedPdf(wrap(entries));

    // valid PDF header
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');

    const out = await PDFDocument.load(bytes);
    // 1 cover + 1 TOC + 1 image page + 2 PDF pages = 5
    expect(out.getPageCount()).toBe(5);
  });

  it('handles an entry with multiple files', async () => {
    const entries: PacketEntry[] = [
      {
        id: 'core-bank-statements',
        label: 'Bank statements',
        group: 'core',
        files: [await pdfFile('jan.pdf', 1), await pdfFile('feb.pdf', 3), pngFile('scan.png')],
      },
    ];
    const out = await PDFDocument.load(await buildMergedPdf(wrap(entries)));
    // cover + TOC + 1 + 3 + 1
    expect(out.getPageCount()).toBe(7);
  });
});

describe('buildZip', () => {
  it('organizes files into ordered, grouped folders with a manifest', async () => {
    const entries: PacketEntry[] = [
      { id: 'core-photo-id', label: 'Photo ID', group: 'core', files: [pngFile('id.png')] },
      {
        id: 'applicant-pay-stubs',
        label: 'Recent pay stubs',
        group: 'applicant_income',
        files: [await pdfFile('stubs.pdf', 1)],
      },
    ];
    const blob = await buildZip(wrap(entries));
    expect(blob.size).toBeGreaterThan(0);

    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const paths = Object.keys(zip.files);

    expect(paths).toContain('packet-contents.txt');
    // ordered, grouped folder names
    expect(paths.some((p) => p.startsWith('1 - Core documents - Photo ID/'))).toBe(true);
    expect(paths.some((p) => p.startsWith('2 - Applicant income - Recent pay stubs/'))).toBe(true);
    expect(paths.some((p) => p.endsWith('id.png'))).toBe(true);
    expect(paths.some((p) => p.endsWith('stubs.pdf'))).toBe(true);

    const manifest = await zip.file('packet-contents.txt')!.async('string');
    expect(manifest).toContain('1. Photo ID');
    expect(manifest).toContain('2. Recent pay stubs');
    expect(manifest).toContain('not legal advice');
  });
});

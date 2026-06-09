import JSZip from 'jszip';
import type { PacketInput } from './types';
import { GROUP_LABELS } from './types';

// ---------------------------------------------------------------------------
// ZIP builder. Files are written into per-section folders with an order prefix
// so the packet reads top-to-bottom. A plain-text manifest lists the contents.
// ---------------------------------------------------------------------------

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function safeName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_');
}

export async function buildZip(input: PacketInput): Promise<Blob> {
  const zip = new JSZip();
  const width = String(input.entries.length).length;
  const manifest: string[] = [
    'Apartment Application Packet',
    `Prepared ${new Date().toLocaleString()}`,
    '',
    'Contents (in order):',
  ];

  for (let i = 0; i < input.entries.length; i++) {
    const entry = input.entries[i];
    const order = pad(i + 1, width);
    const folder = `${order} - ${safeName(GROUP_LABELS[entry.group])} - ${safeName(entry.label)}`;
    manifest.push(`${order}. ${entry.label}  [${GROUP_LABELS[entry.group]}]`);
    for (let fi = 0; fi < entry.files.length; fi++) {
      const file = entry.files[fi];
      const fileName =
        entry.files.length > 1
          ? `${pad(fi + 1, 2)} - ${safeName(file.name)}`
          : safeName(file.name);
      zip.folder(folder)!.file(fileName, await file.arrayBuffer());
      manifest.push(`     - ${file.name}`);
    }
  }

  manifest.push(
    '',
    'Note: requirements vary by landlord/building. The 40x/80x income figures are',
    'common norms, not law. This is a document-prep aid, not legal advice.',
  );

  zip.file('packet-contents.txt', manifest.join('\n'));
  return zip.generateAsync({ type: 'blob' });
}

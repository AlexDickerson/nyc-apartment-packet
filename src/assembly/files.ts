// ---------------------------------------------------------------------------
// Accepted-input validation. Only PDF / JPG / PNG are allowed. Anything else is
// rejected with a message — and .docx gets a tailored "export to PDF" hint.
// There is NO docx conversion anywhere in this app, by design.
// ---------------------------------------------------------------------------

export type FileKind = 'pdf' | 'image';

export interface AcceptedFile {
  ok: true;
  kind: FileKind;
}

export interface RejectedFile {
  ok: false;
  /** Human-readable reason shown next to the upload control. */
  error: string;
}

export type FileCheck = AcceptedFile | RejectedFile;

const PDF_TYPES = new Set(['application/pdf']);
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png']);

function extOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i).toLowerCase() : '';
}

/**
 * Classify a dropped/selected file. We trust extension OR MIME type (browsers
 * are inconsistent about `file.type`), but require at least one to match an
 * accepted format.
 */
export function checkFile(file: File): FileCheck {
  const ext = extOf(file.name);
  const type = file.type;

  if (PDF_TYPES.has(type) || ext === '.pdf') {
    return { ok: true, kind: 'pdf' };
  }
  if (IMAGE_TYPES.has(type) || ext === '.jpg' || ext === '.jpeg' || ext === '.png') {
    return { ok: true, kind: 'image' };
  }

  if (ext === '.docx' || ext === '.doc') {
    return {
      ok: false,
      error:
        'Word documents aren’t supported. Open it and “Save as / Export to PDF”, then add the PDF.',
    };
  }

  return {
    ok: false,
    error: `Unsupported file type${ext ? ` (${ext})` : ''}. Add PDF, JPG, or PNG only.`,
  };
}

/** Partition a batch of files into accepted entries and rejection messages. */
export function partitionFiles(files: File[]): {
  accepted: { file: File; kind: FileKind }[];
  rejected: { name: string; error: string }[];
} {
  const accepted: { file: File; kind: FileKind }[] = [];
  const rejected: { name: string; error: string }[] = [];
  for (const file of files) {
    const check = checkFile(file);
    if (check.ok) accepted.push({ file, kind: check.kind });
    else rejected.push({ name: file.name, error: check.error });
  }
  return { accepted, rejected };
}

export const ACCEPT_ATTR = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

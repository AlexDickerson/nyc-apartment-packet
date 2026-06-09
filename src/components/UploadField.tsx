import { useRef, useState } from 'react';
import { ACCEPT_ATTR, partitionFiles } from '../assembly';

interface UploadFieldProps {
  files: File[];
  onAdd: (files: File[]) => void;
  onRemove: (index: number) => void;
}

export function UploadField({ files, onAdd, onRemove }: UploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<{ name: string; error: string }[]>([]);

  function handleFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const { accepted, rejected: bad } = partitionFiles(Array.from(list));
    setRejected(bad);
    if (accepted.length) onAdd(accepted.map((a) => a.file));
  }

  return (
    <div className="upload">
      <div className="upload-row">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => inputRef.current?.click()}
        >
          {files.length ? 'Add more files' : 'Add files'}
        </button>
        <span className="upload-types">PDF, JPG, or PNG</span>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTR}
          multiple
          hidden
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {files.length > 0 && (
        <ul className="file-list">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              <span className="file-name">{f.name}</span>
              <span className="file-size">{(f.size / 1024).toFixed(0)} KB</span>
              <button
                type="button"
                className="file-remove"
                aria-label={`Remove ${f.name}`}
                onClick={() => onRemove(i)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {rejected.length > 0 && (
        <ul className="file-errors">
          {rejected.map((r, i) => (
            <li key={`${r.name}-${i}`}>
              <strong>{r.name}:</strong> {r.error}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import type { DocRequirement } from '../requirements';
import type { PacketEntry } from '../assembly';
import { GROUP_LABELS } from '../assembly';

interface ReviewStepProps {
  entries: PacketEntry[];
  missingRequired: DocRequirement[];
  onMove: (index: number, dir: -1 | 1) => void;
  onBuildPdf: () => void;
  onBuildZip: () => void;
  busy: boolean;
  statusMessage?: string;
  error?: string;
}

export function ReviewStep({
  entries,
  missingRequired,
  onMove,
  onBuildPdf,
  onBuildZip,
  busy,
  statusMessage,
  error,
}: ReviewStepProps) {
  const hasFiles = entries.length > 0;
  const totalFiles = entries.reduce((n, e) => n + e.files.length, 0);

  return (
    <div className="step">
      <h2>Review &amp; assemble</h2>
      <p className="step-hint">
        This is the order documents will appear in the merged PDF and ZIP. Reorder if you like, then
        generate your packet. Everything is produced locally on this device.
      </p>

      {missingRequired.length > 0 && (
        <div className="warn">
          <strong>No file attached yet for {missingRequired.length} required item(s):</strong>
          <ul>
            {missingRequired.map((d) => (
              <li key={d.id}>{d.label}</li>
            ))}
          </ul>
          You can still assemble what you have and add these later.
        </div>
      )}

      {hasFiles ? (
        <ol className="review-list">
          {entries.map((entry, i) => (
            <li key={entry.id} className="review-row">
              <span className="review-pos">{i + 1}</span>
              <span className="review-main">
                <span className="review-label">{entry.label}</span>
                <span className="review-meta">
                  {GROUP_LABELS[entry.group]} · {entry.files.length} file
                  {entry.files.length > 1 ? 's' : ''}
                </span>
              </span>
              <span className="review-moves">
                <button
                  type="button"
                  className="btn btn-tiny"
                  disabled={i === 0}
                  aria-label="Move up"
                  onClick={() => onMove(i, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn-tiny"
                  disabled={i === entries.length - 1}
                  aria-label="Move down"
                  onClick={() => onMove(i, 1)}
                >
                  ↓
                </button>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty">
          No files attached yet. Go back to the checklist and add at least one document to assemble
          a packet.
        </p>
      )}

      <div className="assemble">
        <button type="button" className="btn btn-primary" disabled={!hasFiles || busy} onClick={onBuildPdf}>
          Download merged PDF
        </button>
        <button type="button" className="btn btn-primary" disabled={!hasFiles || busy} onClick={onBuildZip}>
          Download ZIP
        </button>
        {hasFiles && (
          <span className="assemble-meta">
            {entries.length} document(s), {totalFiles} file(s)
          </span>
        )}
      </div>

      {busy && <p className="status">{statusMessage ?? 'Working…'}</p>}
      {error && <p className="status status-error">{error}</p>}
    </div>
  );
}

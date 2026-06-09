import type { DocGroup, DocRequirement } from '../requirements';
import { GROUP_LABELS } from '../assembly';
import { UploadField } from './UploadField';

interface ChecklistStepProps {
  docs: DocRequirement[];
  checkedIds: Set<string>;
  toggleChecked: (id: string) => void;
  filesByDoc: Record<string, File[]>;
  addFiles: (id: string, files: File[]) => void;
  removeFile: (id: string, index: number) => void;
}

function groupOrder(docs: DocRequirement[]): DocGroup[] {
  const seen: DocGroup[] = [];
  for (const d of docs) if (!seen.includes(d.group)) seen.push(d.group);
  return seen;
}

export function ChecklistStep({
  docs,
  checkedIds,
  toggleChecked,
  filesByDoc,
  addFiles,
  removeFile,
}: ChecklistStepProps) {
  const groups = groupOrder(docs);

  return (
    <div className="step">
      <h2>Your document checklist</h2>
      <p className="step-hint">
        Check off what you’ve gathered and attach the file(s) for each. Items left empty are simply
        skipped when you assemble the packet — add them whenever you have them.
      </p>

      {groups.map((group) => (
        <section key={group} className="doc-group">
          <h3>{GROUP_LABELS[group]}</h3>
          {docs
            .filter((d) => d.group === group)
            .map((doc) => {
              const files = filesByDoc[doc.id] ?? [];
              return (
                <div key={doc.id} className="doc-item">
                  <label className="doc-check">
                    <input
                      type="checkbox"
                      checked={checkedIds.has(doc.id)}
                      onChange={() => toggleChecked(doc.id)}
                    />
                    <span>
                      <span className="doc-title">
                        {doc.label}
                        {doc.optional && <span className="badge">optional</span>}
                        {files.length > 0 && (
                          <span className="badge badge-ok">
                            {files.length} file{files.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </span>
                      {doc.description && <span className="doc-desc">{doc.description}</span>}
                    </span>
                  </label>
                  <UploadField
                    files={files}
                    onAdd={(f) => addFiles(doc.id, f)}
                    onRemove={(i) => removeFile(doc.id, i)}
                  />
                </div>
              );
            })}
        </section>
      ))}
    </div>
  );
}

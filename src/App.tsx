import { useEffect, useMemo, useState } from 'react';
import './App.css';
import { deriveRequirements, type DocRequirement, type Situation } from './requirements';
import {
  activeSteps,
  clearPersisted,
  defaultPersisted,
  loadPersisted,
  savePersisted,
  type StepId,
} from './wizard/state';
import {
  buildMergedPdf,
  buildZip,
  downloadBlob,
  type PacketEntry,
} from './assembly';
import { Disclaimer } from './components/Disclaimer';
import {
  EmploymentStep,
  GuarantorStep,
  IntakeStep,
  InternationalStep,
  ThresholdStep,
} from './components/ConfigSteps';
import { ChecklistStep } from './components/ChecklistStep';
import { ReviewStep } from './components/ReviewStep';

const STEP_LABELS: Record<StepId, string> = {
  intake: 'Basics',
  employment: 'Income',
  threshold: '40x rule',
  guarantor: 'Guarantor',
  international: 'International',
  checklist: 'Checklist',
  review: 'Review',
};

/** deriveRequirements throws on incomplete situations; mid-wizard that's expected. */
function safeDerive(situation: Situation): DocRequirement[] {
  try {
    return deriveRequirements(situation);
  } catch {
    return [];
  }
}

export default function App() {
  const initial = loadPersisted();
  const [situation, setSituation] = useState<Situation>(initial.situation);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set(initial.checkedIds));
  const [order, setOrder] = useState<string[]>(initial.order);
  const [stepIndex, setStepIndex] = useState(0);

  // Volatile only — uploaded bytes are never persisted.
  const [filesByDoc, setFilesByDoc] = useState<Record<string, File[]>>({});

  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>();
  const [error, setError] = useState<string>();

  const steps = activeSteps(situation);
  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const currentStep = steps[safeIndex];

  useEffect(() => {
    savePersisted({ situation, checkedIds: [...checkedIds], order });
  }, [situation, checkedIds, order]);

  const docs = useMemo(() => safeDerive(situation), [situation]);

  const effectiveOrder = useMemo(() => {
    const ids = docs.map((d) => d.id);
    const known = order.filter((id) => ids.includes(id));
    const appended = ids.filter((id) => !known.includes(id));
    return [...known, ...appended];
  }, [docs, order]);

  const docById = useMemo(() => {
    const map = new Map<string, DocRequirement>();
    for (const d of docs) map.set(d.id, d);
    return map;
  }, [docs]);

  const entries: PacketEntry[] = useMemo(() => {
    return effectiveOrder
      .map((id) => docById.get(id))
      .filter((d): d is DocRequirement => Boolean(d))
      .filter((d) => (filesByDoc[d.id]?.length ?? 0) > 0)
      .map((d) => ({ id: d.id, label: d.label, group: d.group, files: filesByDoc[d.id] }));
  }, [effectiveOrder, docById, filesByDoc]);

  const missingRequired = useMemo(
    () => docs.filter((d) => !d.optional && (filesByDoc[d.id]?.length ?? 0) === 0),
    [docs, filesByDoc],
  );

  function update(patch: Partial<Situation>) {
    setSituation((s) => ({ ...s, ...patch }));
  }

  function toggleChecked(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function addFiles(id: string, files: File[]) {
    setFilesByDoc((prev) => ({ ...prev, [id]: [...(prev[id] ?? []), ...files] }));
    setCheckedIds((prev) => new Set(prev).add(id));
  }

  function removeFile(id: string, index: number) {
    setFilesByDoc((prev) => {
      const next = [...(prev[id] ?? [])];
      next.splice(index, 1);
      return { ...prev, [id]: next };
    });
  }

  function moveEntry(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= entries.length) return;
    const next = [...effectiveOrder];
    const ia = next.indexOf(entries[i].id);
    const ib = next.indexOf(entries[j].id);
    [next[ia], next[ib]] = [next[ib], next[ia]];
    setOrder(next);
  }

  function canAdvance(): boolean {
    switch (currentStep) {
      case 'intake':
        return situation.monthlyRent > 0;
      case 'employment':
        return situation.employmentType !== undefined;
      case 'guarantor':
        return situation.guarantorEmploymentType !== undefined;
      default:
        return true;
    }
  }

  async function build(kind: 'pdf' | 'zip') {
    setBusy(true);
    setError(undefined);
    setStatusMessage('Assembling your packet locally…');
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      if (kind === 'pdf') {
        const bytes = await buildMergedPdf({ situation, entries });
        downloadBlob(bytes, `apartment-packet-${stamp}.pdf`, 'application/pdf');
      } else {
        const blob = await buildZip({ situation, entries });
        downloadBlob(blob, `apartment-packet-${stamp}.zip`, 'application/zip');
      }
      setStatusMessage('Done — check your downloads folder.');
    } catch (e) {
      setStatusMessage(undefined);
      setError(`Could not assemble the packet: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    if (
      !confirm(
        'Clear your answers and checklist? Uploaded files are only held in memory and will be cleared too.',
      )
    ) {
      return;
    }
    clearPersisted();
    setSituation(defaultPersisted.situation);
    setCheckedIds(new Set());
    setOrder([]);
    setFilesByDoc({});
    setStepIndex(0);
    setError(undefined);
    setStatusMessage(undefined);
  }

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>NYC Apartment Packet</h1>
          <p className="tagline">
            Gather the right documents, then bundle them — entirely in your browser.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={startOver}>
          Start over
        </button>
      </header>

      <Disclaimer />

      <nav className="progress" aria-label="Progress">
        {steps.map((id, i) => (
          <span
            key={id}
            className={`pip${i === safeIndex ? ' pip-on' : ''}${i < safeIndex ? ' pip-done' : ''}`}
          >
            {STEP_LABELS[id]}
          </span>
        ))}
      </nav>

      <main className="card">
        {currentStep === 'intake' && <IntakeStep situation={situation} update={update} />}
        {currentStep === 'employment' && <EmploymentStep situation={situation} update={update} />}
        {currentStep === 'threshold' && <ThresholdStep situation={situation} update={update} />}
        {currentStep === 'guarantor' && <GuarantorStep situation={situation} update={update} />}
        {currentStep === 'international' && (
          <InternationalStep situation={situation} update={update} />
        )}
        {currentStep === 'checklist' && (
          <ChecklistStep
            docs={docs}
            checkedIds={checkedIds}
            toggleChecked={toggleChecked}
            filesByDoc={filesByDoc}
            addFiles={addFiles}
            removeFile={removeFile}
          />
        )}
        {currentStep === 'review' && (
          <ReviewStep
            entries={entries}
            missingRequired={missingRequired}
            onMove={moveEntry}
            onBuildPdf={() => build('pdf')}
            onBuildZip={() => build('zip')}
            busy={busy}
            statusMessage={statusMessage}
            error={error}
          />
        )}
      </main>

      <footer className="nav">
        <button
          type="button"
          className="btn btn-ghost"
          disabled={safeIndex === 0}
          onClick={() => setStepIndex(safeIndex - 1)}
        >
          Back
        </button>
        <span className="nav-count">
          Step {safeIndex + 1} of {steps.length}
        </span>
        {safeIndex < steps.length - 1 ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canAdvance()}
            onClick={() => setStepIndex(safeIndex + 1)}
          >
            Next
          </button>
        ) : (
          <span className="btn-spacer" />
        )}
      </footer>
    </div>
  );
}

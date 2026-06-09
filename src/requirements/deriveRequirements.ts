import type { DocRequirement, Situation } from './types';
import {
  coreDocuments,
  studentDocs,
  internationalDocs,
  guarantorIdDoc,
} from './docSets';
import { incomeProofDocs } from './incomeProof';

// ---------------------------------------------------------------------------
// deriveRequirements — assembles the full, ordered document list from a
// Situation by composing the shared core, the income-proof module, and the
// optional add-ons. This is the single place where composition happens.
// ---------------------------------------------------------------------------

/** Return a fresh shallow copy so callers can reorder without mutating constants. */
function clone(docs: DocRequirement[]): DocRequirement[] {
  return docs.map((d) => ({ ...d }));
}

export function deriveRequirements(situation: Situation): DocRequirement[] {
  const docs: DocRequirement[] = [];

  // 1. Shared core — everyone.
  docs.push(...clone(coreDocuments));

  // 2. Applicant income — employed applicants only. Students are assumed to have
  //    no qualifying income and instead route to a guarantor.
  if (situation.applicantType === 'employed') {
    if (!situation.employmentType) {
      throw new Error(
        'employmentType is required when applicantType is "employed".',
      );
    }
    docs.push(...incomeProofDocs(situation.employmentType, 'applicant'));
  }

  // 3. Student add-on.
  if (situation.applicantType === 'student') {
    docs.push(...clone(studentDocs));
  }

  // 4. International add-on.
  if (situation.isInternational) {
    docs.push(...clone(internationalDocs));
  }

  // 5. Guarantor sub-workflow — re-run the income-proof module (80x context).
  if (situation.hasGuarantor) {
    if (!situation.guarantorEmploymentType) {
      throw new Error(
        'guarantorEmploymentType is required when hasGuarantor is true.',
      );
    }
    docs.push({ ...guarantorIdDoc });
    docs.push(...incomeProofDocs(situation.guarantorEmploymentType, 'guarantor'));
  }

  return docs;
}

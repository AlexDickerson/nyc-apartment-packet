import type { DocRequirement } from './types';

// ---------------------------------------------------------------------------
// Static document sets: shared core + composable add-ons.
// (Income proof lives in ./incomeProof because it is parameterized.)
// ---------------------------------------------------------------------------

/** Documents every applicant needs, regardless of situation. */
export const coreDocuments: DocRequirement[] = [
  {
    id: 'core-photo-id',
    label: 'Photo ID',
    description: 'Government-issued photo ID (driver license, state ID, or passport).',
    group: 'core',
    party: 'applicant',
  },
  {
    id: 'core-application',
    label: 'Completed application + authorization',
    description:
      'Rental application with signed credit / background-check authorization.',
    group: 'core',
    party: 'applicant',
  },
  {
    id: 'core-bank-statements',
    label: 'Bank statements',
    description: 'Most recent 1–3 months.',
    group: 'core',
    party: 'applicant',
  },
  {
    id: 'core-references',
    label: 'References',
    description: 'Prior landlord reference plus a personal or professional reference.',
    group: 'core',
    party: 'applicant',
  },
];

/** Student add-on: enrollment proof (required) + transcript (optional). */
export const studentDocs: DocRequirement[] = [
  {
    id: 'student-enrollment',
    label: 'Proof of enrollment / acceptance',
    description: 'Enrollment verification or an acceptance letter from the school.',
    group: 'student',
    party: 'applicant',
  },
  {
    id: 'student-transcript',
    label: 'Transcript',
    description: 'Recent transcript.',
    group: 'student',
    party: 'applicant',
    optional: true,
  },
];

/** International add-on: passport + immigration status. */
export const internationalDocs: DocRequirement[] = [
  {
    id: 'intl-passport',
    label: 'Passport',
    description: 'Photo page of a valid passport.',
    group: 'international',
    party: 'applicant',
  },
  {
    id: 'intl-visa-status',
    label: 'Visa / immigration status',
    description: 'Visa, I-20, EAD, or other proof of current immigration status.',
    group: 'international',
    party: 'applicant',
  },
];

/** Guarantor identity doc; their income docs come from the income-proof module. */
export const guarantorIdDoc: DocRequirement = {
  id: 'guarantor-photo-id',
  label: 'Guarantor photo ID',
  description: 'Government-issued photo ID for the guarantor.',
  group: 'guarantor',
  party: 'guarantor',
};

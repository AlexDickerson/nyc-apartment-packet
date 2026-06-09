// ---------------------------------------------------------------------------
// Requirements model — types
//
// The whole point of this module is that document lists are DATA, derived by a
// pure function from a small `Situation`. There are no per-persona code paths.
// ---------------------------------------------------------------------------

/** How a party proves income. Drives the income-proof module. */
export type EmploymentType = 'w2' | 'self_employed';

/** Whose document this is. Income proof runs once per party. */
export type Party = 'applicant' | 'guarantor';

/** Top-level applicant situation chosen at intake. */
export type ApplicantType = 'employed' | 'student';

/**
 * Section a requirement belongs to. Used for grouping in the checklist and for
 * default ordering in the assembled packet. Note that a guarantor's income
 * docs live under `guarantor`, not `applicant_income`.
 */
export type DocGroup =
  | 'core'
  | 'applicant_income'
  | 'student'
  | 'international'
  | 'guarantor';

/** A single document the applicant needs to gather. */
export interface DocRequirement {
  /** Stable, unique within a single derived list (namespaced by party). */
  id: string;
  /** Short human-readable name shown in the checklist. */
  label: string;
  /** Optional help text: what counts, how many months/years, etc. */
  description?: string;
  /** Which section this belongs to. */
  group: DocGroup;
  /** Who this document pertains to. */
  party: Party;
  /** True for nice-to-have / conditional docs (e.g. transcript, offer letter). */
  optional?: boolean;
}

/**
 * Everything the wizard collects that affects WHICH documents are required.
 * Monthly rent is informational in v1 (the 40x/80x gate informs, it does not
 * auto-route).
 */
export interface Situation {
  /** Informational in v1; used to display the 40x / 80x thresholds. */
  monthlyRent: number;
  /** Employed applicants supply income docs; students route to a guarantor. */
  applicantType: ApplicantType;
  /** Required when `applicantType === 'employed'`. */
  employmentType?: EmploymentType;
  /** Passport + visa/immigration add-on. */
  isInternational?: boolean;
  /** When true, the income-proof module is re-run for the guarantor. */
  hasGuarantor?: boolean;
  /** Required when `hasGuarantor` is true. */
  guarantorEmploymentType?: EmploymentType;
}

/**
 * Common (not legal) income-multiplier norms, surfaced in the UI as guidance.
 * v1 does NOT use these to compute routing.
 */
export const INCOME_MULTIPLIERS = {
  /** Applicant annual income commonly expected at ~40x monthly rent. */
  applicant: 40,
  /** Guarantor annual income commonly expected at ~80x monthly rent. */
  guarantor: 80,
} as const;

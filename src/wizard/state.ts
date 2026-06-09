import type { EmploymentType, Situation } from '../requirements';

// ---------------------------------------------------------------------------
// Wizard state + persistence.
//
// PRIVACY: only situation + checklist UI state + ordering are persisted to
// localStorage. Uploaded file bytes are held in volatile React state ONLY and
// are never written anywhere.
// ---------------------------------------------------------------------------

export type StepId =
  | 'intake'
  | 'employment'
  | 'threshold'
  | 'guarantor'
  | 'international'
  | 'checklist'
  | 'review';

/** The persisted slice. Files are deliberately NOT part of this. */
export interface PersistedState {
  situation: Situation;
  /** Doc ids the user has checked off as gathered. */
  checkedIds: string[];
  /** User-chosen ordering of doc ids for the assembled packet. */
  order: string[];
}

export const defaultSituation: Situation = {
  monthlyRent: 0,
  applicantType: 'employed',
  employmentType: undefined,
  isInternational: false,
  hasGuarantor: false,
  guarantorEmploymentType: undefined,
};

export const defaultPersisted: PersistedState = {
  situation: defaultSituation,
  checkedIds: [],
  order: [],
};

/**
 * The ordered list of steps that are active for a given situation. Employment
 * is skipped for students; the guarantor step only appears once the user has
 * said they need one.
 */
export function activeSteps(situation: Situation): StepId[] {
  const steps: StepId[] = ['intake'];
  if (situation.applicantType === 'employed') steps.push('employment');
  steps.push('threshold');
  if (situation.hasGuarantor) steps.push('guarantor');
  steps.push('international', 'checklist', 'review');
  return steps;
}

const STORAGE_KEY = 'nyc-packet-state-v1';

export function loadPersisted(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultPersisted;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      situation: { ...defaultSituation, ...parsed.situation },
      checkedIds: parsed.checkedIds ?? [],
      order: parsed.order ?? [],
    };
  } catch {
    return defaultPersisted;
  }
}

export function savePersisted(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable (private mode / quota). UI state is non-critical.
  }
}

export function clearPersisted(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/** Employment-type options shared by the applicant and guarantor steps. */
export const EMPLOYMENT_OPTIONS: { value: EmploymentType; label: string; hint: string }[] = [
  { value: 'w2', label: 'W-2 employee', hint: 'Paid via payroll; receives pay stubs and a W-2.' },
  { value: 'self_employed', label: 'Self-employed', hint: 'Freelance, contractor, or business owner; files 1099s / Schedule C.' },
];

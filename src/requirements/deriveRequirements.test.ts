import { describe, it, expect } from 'vitest';
import { deriveRequirements } from './deriveRequirements';
import { incomeProofDocs } from './incomeProof';
import type { Situation } from './types';

const ids = (s: Situation) => deriveRequirements(s).map((d) => d.id);

const CORE_IDS = [
  'core-photo-id',
  'core-application',
  'core-bank-statements',
  'core-references',
];

describe('deriveRequirements — invariants', () => {
  it('always includes the shared core, first and in order', () => {
    const result = ids({ monthlyRent: 3000, applicantType: 'employed', employmentType: 'w2' });
    expect(result.slice(0, CORE_IDS.length)).toEqual(CORE_IDS);
  });

  it('never produces duplicate ids', () => {
    const result = ids({
      monthlyRent: 4000,
      applicantType: 'student',
      isInternational: true,
      hasGuarantor: true,
      guarantorEmploymentType: 'self_employed',
    });
    expect(new Set(result).size).toBe(result.length);
  });

  it('does not mutate the shared coreDocuments constant between calls', () => {
    const a = deriveRequirements({ monthlyRent: 2000, applicantType: 'employed', employmentType: 'w2' });
    a[0].label = 'MUTATED';
    const b = deriveRequirements({ monthlyRent: 2000, applicantType: 'employed', employmentType: 'w2' });
    expect(b[0].label).not.toBe('MUTATED');
  });
});

describe('deriveRequirements — W2 applicant', () => {
  const w2: Situation = { monthlyRent: 3000, applicantType: 'employed', employmentType: 'w2' };

  it('adds the W2 income docs and no self-employed docs', () => {
    const result = ids(w2);
    expect(result).toEqual([
      ...CORE_IDS,
      'applicant-pay-stubs',
      'applicant-w2-forms',
      'applicant-employment-letter',
      'applicant-offer-letter',
    ]);
  });

  it('includes no guarantor, student, or international docs', () => {
    expect(deriveRequirements(w2).some((d) => d.party === 'guarantor')).toBe(false);
    expect(deriveRequirements(w2).some((d) => d.group === 'student')).toBe(false);
    expect(deriveRequirements(w2).some((d) => d.group === 'international')).toBe(false);
  });
});

describe('deriveRequirements — self-employed applicant', () => {
  const se: Situation = { monthlyRent: 3500, applicantType: 'employed', employmentType: 'self_employed' };

  it('adds the self-employed income docs and no W2 docs', () => {
    const result = ids(se);
    expect(result).toEqual([
      ...CORE_IDS,
      'applicant-cpa-letter',
      'applicant-tax-returns',
      'applicant-form-1099s',
      'applicant-profit-loss',
    ]);
  });
});

describe('deriveRequirements — W2 applicant + guarantor', () => {
  it('re-runs the income-proof module for the guarantor, namespaced', () => {
    const result = ids({
      monthlyRent: 3000,
      applicantType: 'employed',
      employmentType: 'w2',
      hasGuarantor: true,
      guarantorEmploymentType: 'w2',
    });
    expect(result).toEqual([
      ...CORE_IDS,
      'applicant-pay-stubs',
      'applicant-w2-forms',
      'applicant-employment-letter',
      'applicant-offer-letter',
      'guarantor-photo-id',
      'guarantor-pay-stubs',
      'guarantor-w2-forms',
      'guarantor-employment-letter',
      'guarantor-offer-letter',
    ]);
  });

  it('uses the same income-proof source of truth for both parties', () => {
    // Applicant and guarantor doc sets differ only by id prefix / group / party.
    const applicant = incomeProofDocs('w2', 'applicant');
    const guarantor = incomeProofDocs('w2', 'guarantor');
    expect(applicant.map((d) => d.label)).toEqual(guarantor.map((d) => d.label));
    expect(guarantor.every((d) => d.group === 'guarantor')).toBe(true);
    expect(applicant.every((d) => d.group === 'applicant_income')).toBe(true);
  });
});

describe('deriveRequirements — student → guarantor', () => {
  const student: Situation = {
    monthlyRent: 2500,
    applicantType: 'student',
    hasGuarantor: true,
    guarantorEmploymentType: 'w2',
  };

  it('adds student docs and NO applicant income docs', () => {
    const result = ids(student);
    expect(result).toContain('student-enrollment');
    expect(result).toContain('student-transcript');
    expect(result.some((id) => id.startsWith('applicant-'))).toBe(false);
  });

  it('still runs the income-proof module for the guarantor', () => {
    const result = ids(student);
    expect(result).toEqual([
      ...CORE_IDS,
      'student-enrollment',
      'student-transcript',
      'guarantor-photo-id',
      'guarantor-pay-stubs',
      'guarantor-w2-forms',
      'guarantor-employment-letter',
      'guarantor-offer-letter',
    ]);
  });

  it('marks the transcript optional and enrollment required', () => {
    const docs = deriveRequirements(student);
    expect(docs.find((d) => d.id === 'student-transcript')?.optional).toBe(true);
    expect(docs.find((d) => d.id === 'student-enrollment')?.optional).toBeFalsy();
  });
});

describe('deriveRequirements — international add-on', () => {
  it('appends passport + visa/immigration status', () => {
    const result = ids({
      monthlyRent: 3000,
      applicantType: 'employed',
      employmentType: 'w2',
      isInternational: true,
    });
    expect(result).toContain('intl-passport');
    expect(result).toContain('intl-visa-status');
  });

  it('composes with a self-employed applicant and a guarantor', () => {
    const result = ids({
      monthlyRent: 5000,
      applicantType: 'employed',
      employmentType: 'self_employed',
      isInternational: true,
      hasGuarantor: true,
      guarantorEmploymentType: 'self_employed',
    });
    expect(result).toEqual([
      ...CORE_IDS,
      'applicant-cpa-letter',
      'applicant-tax-returns',
      'applicant-form-1099s',
      'applicant-profit-loss',
      'intl-passport',
      'intl-visa-status',
      'guarantor-photo-id',
      'guarantor-cpa-letter',
      'guarantor-tax-returns',
      'guarantor-form-1099s',
      'guarantor-profit-loss',
    ]);
  });
});

describe('deriveRequirements — guard rails', () => {
  it('throws if an employed applicant has no employmentType', () => {
    expect(() => deriveRequirements({ monthlyRent: 3000, applicantType: 'employed' })).toThrow(
      /employmentType is required/,
    );
  });

  it('throws if hasGuarantor is set without guarantorEmploymentType', () => {
    expect(() =>
      deriveRequirements({ monthlyRent: 3000, applicantType: 'student', hasGuarantor: true }),
    ).toThrow(/guarantorEmploymentType is required/);
  });
});

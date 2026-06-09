import type { DocRequirement, EmploymentType, Party } from './types';

// ---------------------------------------------------------------------------
// Income-proof module — ONE source of truth.
//
// `incomeProofDocs` is called for the applicant and, when a guarantor is
// present, called again for the guarantor. The `party` argument namespaces the
// ids (so `applicant-pay-stubs` and `guarantor-pay-stubs` can coexist) and
// places guarantor docs in the `guarantor` group.
// ---------------------------------------------------------------------------

/** Group an income doc belongs to depends only on the party it pertains to. */
function incomeGroup(party: Party): DocRequirement['group'] {
  return party === 'guarantor' ? 'guarantor' : 'applicant_income';
}

/**
 * The documents a party needs to prove income, given how they are employed.
 * Pure: same inputs → equivalent output, no side effects.
 *
 * @param employmentType how this party earns ('w2' | 'self_employed')
 * @param party whose docs these are; defaults to the applicant
 */
export function incomeProofDocs(
  employmentType: EmploymentType,
  party: Party = 'applicant',
): DocRequirement[] {
  const group = incomeGroup(party);
  const make = (
    suffix: string,
    label: string,
    description: string,
    optional = false,
  ): DocRequirement => ({
    id: `${party}-${suffix}`,
    label,
    description,
    group,
    party,
    optional,
  });

  if (employmentType === 'w2') {
    return [
      make(
        'pay-stubs',
        'Recent pay stubs',
        'Two most recent pay stubs.',
      ),
      make(
        'w2-forms',
        'W-2 form(s)',
        'W-2 from the past 1–2 years.',
      ),
      make(
        'employment-letter',
        'Employment verification letter',
        'On company letterhead, stating title, salary, and start date.',
      ),
      make(
        'offer-letter',
        'Offer letter',
        'Only if newly hired and pay stubs are not yet available.',
        true,
      ),
    ];
  }

  // self_employed
  return [
    make(
      'cpa-letter',
      'CPA letter',
      'Covering the prior 2 years plus projected income for the current year.',
    ),
    make(
      'tax-returns',
      'Tax returns',
      'Personal tax returns from the past 1–2 years.',
    ),
    make(
      'form-1099s',
      '1099 form(s)',
      'All 1099s for the relevant tax years.',
    ),
    make(
      'profit-loss',
      'Profit & loss statement',
      'Current P&L for the business.',
    ),
  ];
}

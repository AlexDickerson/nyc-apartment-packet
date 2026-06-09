import type { Situation } from '../requirements';
import { INCOME_MULTIPLIERS } from '../requirements';
import { EMPLOYMENT_OPTIONS } from '../wizard/state';

interface StepProps {
  situation: Situation;
  update: (patch: Partial<Situation>) => void;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}

export function IntakeStep({ situation, update }: StepProps) {
  return (
    <div className="step">
      <h2>Let’s start with the basics</h2>
      <p className="step-hint">
        These shape the checklist. Monthly rent is informational in this version — it’s only used
        to show the common income thresholds.
      </p>

      <Field label="Target monthly rent (USD)">
        <input
          type="number"
          min={0}
          inputMode="numeric"
          placeholder="e.g. 3000"
          value={situation.monthlyRent || ''}
          onChange={(e) => update({ monthlyRent: Math.max(0, Number(e.target.value) || 0) })}
        />
      </Field>

      <fieldset className="choices">
        <legend>What best describes you?</legend>
        <Choice
          name="applicantType"
          checked={situation.applicantType === 'employed'}
          onChange={() => update({ applicantType: 'employed' })}
          title="Employed / earning income"
          hint="You’ll provide proof of income (W-2 or self-employed)."
        />
        <Choice
          name="applicantType"
          checked={situation.applicantType === 'student'}
          onChange={() =>
            update({ applicantType: 'student', employmentType: undefined })
          }
          title="Student"
          hint="No qualifying income on your own — you’ll typically use a guarantor."
        />
      </fieldset>
    </div>
  );
}

export function EmploymentStep({ situation, update }: StepProps) {
  return (
    <div className="step">
      <h2>How do you earn your income?</h2>
      <p className="step-hint">This decides which income documents you’ll be asked for.</p>
      <fieldset className="choices">
        <legend className="sr-only">Employment type</legend>
        {EMPLOYMENT_OPTIONS.map((opt) => (
          <Choice
            key={opt.value}
            name="employmentType"
            checked={situation.employmentType === opt.value}
            onChange={() => update({ employmentType: opt.value })}
            title={opt.label}
            hint={opt.hint}
          />
        ))}
      </fieldset>
    </div>
  );
}

export function ThresholdStep({ situation, update }: StepProps) {
  const rent = situation.monthlyRent;
  const applicantIncome = rent * INCOME_MULTIPLIERS.applicant;
  const guarantorIncome = rent * INCOME_MULTIPLIERS.guarantor;
  const fmt = (n: number) => `$${n.toLocaleString()}`;

  return (
    <div className="step">
      <h2>The 40x rule (for your awareness)</h2>
      <p className="step-hint">
        Most NYC landlords look for an applicant annual income around <strong>40x</strong> the
        monthly rent, or a guarantor around <strong>80x</strong>. It isn’t a law, and this version
        won’t decide for you — but in practice it’s applied consistently.
      </p>

      {rent > 0 ? (
        <div className="callout">
          <div>
            <span className="callout-num">{fmt(applicantIncome)}/yr</span>
            <span className="callout-cap">applicant (40x {fmt(rent)})</span>
          </div>
          <div>
            <span className="callout-num">{fmt(guarantorIncome)}/yr</span>
            <span className="callout-cap">guarantor (80x {fmt(rent)})</span>
          </div>
        </div>
      ) : (
        <p className="step-hint">Enter a monthly rent on the first step to see the thresholds.</p>
      )}

      <div className="emphasis" role="note">
        <strong>If your income falls short of {rent > 0 ? `${fmt(applicantIncome)}/yr` : '40x the rent'}, expect to need a guarantor.</strong>{' '}
        It isn’t a legal requirement, but landlords and brokers apply it so consistently that
        under-threshold applicants are almost always asked for one (or for extra months’ rent
        up front). If you’re close or below, plan on the guarantor path below.
      </div>

      <fieldset className="choices">
        <legend>Do you plan to use a guarantor?</legend>
        <Choice
          name="hasGuarantor"
          checked={situation.hasGuarantor === true}
          onChange={() => update({ hasGuarantor: true })}
          title="Yes, I’ll include a guarantor"
          hint="We’ll add a guarantor section (ID + their income proof)."
        />
        <Choice
          name="hasGuarantor"
          checked={situation.hasGuarantor === false}
          onChange={() => update({ hasGuarantor: false, guarantorEmploymentType: undefined })}
          title="No guarantor"
          hint="You can change this later if a landlord asks for one."
        />
      </fieldset>
    </div>
  );
}

export function GuarantorStep({ situation, update }: StepProps) {
  return (
    <div className="step">
      <h2>Your guarantor’s income</h2>
      <p className="step-hint">
        Same income-proof documents as an applicant, in the <strong>80x</strong> context. How is
        your guarantor employed?
      </p>
      <fieldset className="choices">
        <legend className="sr-only">Guarantor employment type</legend>
        {EMPLOYMENT_OPTIONS.map((opt) => (
          <Choice
            key={opt.value}
            name="guarantorEmploymentType"
            checked={situation.guarantorEmploymentType === opt.value}
            onChange={() => update({ guarantorEmploymentType: opt.value })}
            title={opt.label}
            hint={opt.hint}
          />
        ))}
      </fieldset>
    </div>
  );
}

export function InternationalStep({ situation, update }: StepProps) {
  return (
    <div className="step">
      <h2>Are you an international applicant?</h2>
      <p className="step-hint">
        If you’re not a U.S. citizen or permanent resident, landlords often ask for a passport and
        proof of immigration status.
      </p>
      <fieldset className="choices">
        <legend className="sr-only">International applicant</legend>
        <Choice
          name="isInternational"
          checked={situation.isInternational === true}
          onChange={() => update({ isInternational: true })}
          title="Yes — add passport + visa/status"
          hint="Adds a passport and visa/immigration-status item to your checklist."
        />
        <Choice
          name="isInternational"
          checked={situation.isInternational === false}
          onChange={() => update({ isInternational: false })}
          title="No"
          hint="U.S. citizen or permanent resident."
        />
      </fieldset>
    </div>
  );
}

function Choice({
  name,
  checked,
  onChange,
  title,
  hint,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  hint: string;
}) {
  return (
    <label className={`choice${checked ? ' choice-on' : ''}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span>
        <span className="choice-title">{title}</span>
        <span className="choice-hint">{hint}</span>
      </span>
    </label>
  );
}

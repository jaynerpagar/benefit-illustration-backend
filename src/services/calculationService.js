import { isValid, parseISO } from 'date-fns';

const DEFAULT_GROWTH_RATE = 0.04;
const DEFAULT_BENEFIT_FACTOR = 0.05;
const CALCULATION_BASE_CHARGE_RATE = 0.0;

const toNumber = (value, fallback = 0) => {
  if (value === null || value === undefined) {
    return fallback;
  }

  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
};

export class CalculationError extends Error {
  constructor(code, message, details = [], statusCode = 400) {
    super(message);
    this.name = 'CalculationError';
    this.code = code;
    this.details = details;
    this.statusCode = statusCode;
  }
}

export const calculateAge = (dobInput, asOnInput = new Date()) => {
  const dob = dobInput instanceof Date ? dobInput : new Date(dobInput);
  const asOn = asOnInput instanceof Date ? asOnInput : new Date(asOnInput);

  if (Number.isNaN(dob.getTime())) {
    throw new CalculationError('INVALID_DOB', 'Provided date of birth is invalid.');
  }

  if (Number.isNaN(asOn.getTime())) {
    throw new CalculationError('INVALID_AS_ON_DATE', 'Provided calculation date is invalid.');
  }

  if (dob > asOn) {
    throw new CalculationError('DOB_IN_FUTURE', 'Date of birth cannot be in the future.');
  }

  let age = asOn.getFullYear() - dob.getFullYear();
  const hasHadBirthday =
    asOn.getMonth() > dob.getMonth() ||
    (asOn.getMonth() === dob.getMonth() && asOn.getDate() >= dob.getDate());

  if (!hasHadBirthday) {
    age -= 1;
  }

  return age;
};

export const convertToAnnualPremium = (premium, mode = 'annual') => {
  const numericPremium = toNumber(premium);

  if (numericPremium <= 0) {
    throw new CalculationError('INVALID_PREMIUM', 'Premium must be a positive number.');
  }

  if (mode === 'annual') {
    return numericPremium;
  }

  if (mode === 'monthly') {
    return numericPremium * 12;
  }

  throw new CalculationError('INVALID_PREMIUM_MODE', 'Premium mode must be either annual or monthly.');
};

const normalizeDate = (input) => {
  if (!input) {
    return new Date();
  }

  if (input instanceof Date) {
    return input;
  }

  if (typeof input === 'string') {
    const parsed = parseISO(input);
    if (isValid(parsed)) {
      return parsed;
    }
  }

  const date = new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new CalculationError('INVALID_AS_ON_DATE', 'Provided calculation date is invalid.');
  }

  return date;
};

const validationResult = (code, message) => ({ code, message });

export const validation = {
  requiredFields: ({ policy, term, premium, premiumMode }) => {
    const missingFields = [];

    if (!policy) missingFields.push('policy');
    if (!term) missingFields.push('term');
    if (!premium) missingFields.push('premium');
    if (!premiumMode) missingFields.push('premiumMode');

    if (missingFields.length > 0) {
      return [
        validationResult(
          'REQUIRED_FIELDS_MISSING',
          `Required input fields are missing: ${missingFields.join(', ')}.`
        )
      ];
    }

    return [];
  },
  isAgeInRange: ({ age, policy }) => {
    const minAge = toNumber(policy?.min_age, 0);
    const maxAge = toNumber(policy?.max_age, Number.POSITIVE_INFINITY);

    if (age < minAge || age > maxAge) {
      return [validationResult('AGE_OUT_OF_RANGE', `Customer age ${age} is outside permitted range (${minAge}-${maxAge}).`)];
    }

    return [];
  },
  minPremium: ({ annualPremium, policy }) => {
    const minPremium = toNumber(policy?.min_premium, 0);

    if (annualPremium < minPremium) {
      return [validationResult('MIN_PREMIUM_NOT_MET', `Annual premium must be at least ${minPremium}.`)];
    }

    return [];
  },
  termAllowed: ({ term, policy }) => {
    const minTerm = toNumber(policy?.term_min, 0);
    const maxTerm = toNumber(policy?.term_max, Number.POSITIVE_INFINITY);

    if (term < minTerm || term > maxTerm) {
      return [validationResult('TERM_NOT_ALLOWED', `Term ${term} is outside permitted range (${minTerm}-${maxTerm}).`)];
    }

    return [];
  },
  ridersCompatibility: ({ riderSelections = [], policy }) => {
    if (!Array.isArray(riderSelections) || riderSelections.length === 0) {
      return [];
    }

    const permittedRiderIds = new Set((policy?.riders || []).map((rider) => rider.id));

    const invalidSelections = riderSelections
      .filter((selection) => selection.selected)
      .filter((selection) => !permittedRiderIds.has(selection.riderId));

    if (invalidSelections.length > 0) {
      return [
        validationResult(
          'INVALID_RIDER_SELECTION',
          'One or more selected riders are not available for the chosen policy.'
        )
      ];
    }

    return [];
  }
};

const collectValidationErrors = (context) => {
  const checks = [
    validation.requiredFields(context),
    validation.isAgeInRange(context),
    validation.minPremium(context),
    validation.termAllowed(context),
    validation.ridersCompatibility(context)
  ];

  return checks.flat();
};

export const buildIllustration = ({
  term,
  annualPremium,
  growthRate,
  baseChargeRate,
  riderAnnualCharge,
  benefitFactor,
  riderBenefitAddition
}) => {
  const normalizedGrowthRate = toNumber(growthRate, DEFAULT_GROWTH_RATE);
  const normalizedBaseChargeRate = toNumber(baseChargeRate, CALCULATION_BASE_CHARGE_RATE);
  const normalizedRiderCharge = toNumber(riderAnnualCharge, 0);
  const normalizedBenefitFactor = toNumber(benefitFactor, DEFAULT_BENEFIT_FACTOR);
  const normalizedRiderBenefit = toNumber(riderBenefitAddition, 0);

  const rows = [];
  let cumulativePremium = 0;
  let fundValue = 0;
  let totalBenefit = 0;

  for (let year = 1; year <= term; year += 1) {
    const premiumPaid = annualPremium;
    cumulativePremium += premiumPaid;

    const charges = premiumPaid * normalizedBaseChargeRate + normalizedRiderCharge;
    const nextFundValue = fundValue * (1 + normalizedGrowthRate) + premiumPaid - charges;
    const projectedBenefit = nextFundValue * (normalizedBenefitFactor + normalizedRiderBenefit);

    totalBenefit += projectedBenefit;
    fundValue = nextFundValue;

    rows.push({
      year,
      premiumPaid: Number(premiumPaid.toFixed(2)),
      cumulativePremium: Number(cumulativePremium.toFixed(2)),
      charges: Number(charges.toFixed(2)),
      fundValue: Number(fundValue.toFixed(2)),
      projectedBenefit: Number(projectedBenefit.toFixed(2))
    });
  }

  return {
    rows,
    maturityValue: Number(fundValue.toFixed(2)),
    totalPremiumPaid: Number(cumulativePremium.toFixed(2)),
    totalBenefit: Number(totalBenefit.toFixed(2))
  };
};

export const calculate = ({
  policy,
  term,
  premium,
  premiumMode,
  riderSelections = [],
  birthDate,
  asOnDate
}) => {
  if (!policy) {
    throw new CalculationError('POLICY_NOT_FOUND', 'Policy could not be located.', [], 404);
  }

  const ridersArray = Array.isArray(policy.riders)
    ? policy.riders
    : Array.isArray(policy.Riders)
      ? policy.Riders
      : [];

  const policyWithDefaults = {
    ...policy,
    riders: ridersArray
  };

  const calculationDate = normalizeDate(asOnDate);
  const dob = birthDate instanceof Date ? birthDate : new Date(birthDate);

  if (Number.isNaN(dob.getTime())) {
    throw new CalculationError('INVALID_DOB', 'Provided date of birth is invalid.');
  }

  const age = calculateAge(dob, calculationDate);
  const annualPremium = convertToAnnualPremium(premium, premiumMode);

  const validationContext = {
    policy: policyWithDefaults,
    term,
    premium,
    premiumMode,
    annualPremium,
    age,
    riderSelections
  };

  const errors = collectValidationErrors(validationContext);

  if (errors.length > 0) {
    throw new CalculationError('VALIDATION_FAILED', 'Calculation inputs did not pass validation.', errors, 400);
  }

  const selectedRiders = (policyWithDefaults.riders || []).filter((rider) =>
    riderSelections.some((selection) => selection.selected && selection.riderId === rider.id)
  );

  const policyGrowthRate = toNumber(policyWithDefaults.growth_rate, DEFAULT_GROWTH_RATE);
  const growthRateModifier = selectedRiders.reduce(
    (sum, rider) => sum + toNumber(rider.growth_rate_modifier, 0),
    0
  );
  const annualRiderCharges = selectedRiders.reduce(
    (sum, rider) => sum + toNumber(rider.annual_charge, 0),
    0
  );
  const riderBenefitAddition = selectedRiders.reduce(
    (sum, rider) => sum + toNumber(rider.benefit_factor, 0),
    0
  );

  const illustration = buildIllustration({
    term,
    annualPremium,
    growthRate: policyGrowthRate + growthRateModifier,
    baseChargeRate: toNumber(policyWithDefaults.base_charge_rate, CALCULATION_BASE_CHARGE_RATE),
    riderAnnualCharge: annualRiderCharges,
    benefitFactor: toNumber(policyWithDefaults.benefit_factor, DEFAULT_BENEFIT_FACTOR),
    riderBenefitAddition
  });

  const summary = {
    policyName: policyWithDefaults.name,
    term,
    age,
    totalPremiums: Number((illustration.totalPremiumPaid).toFixed(2))
  };

  return {
    summary,
    illustration: illustration.rows,
    totals: {
      maturityValue: illustration.maturityValue,
      totalPremiumPaid: illustration.totalPremiumPaid,
      totalBenefit: illustration.totalBenefit
    }
  };
};

export default {
  calculate,
  calculateAge,
  convertToAnnualPremium,
  buildIllustration,
  validation
};

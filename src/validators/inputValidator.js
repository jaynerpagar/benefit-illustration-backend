const failure = (code, message) => ({ valid: false, code, message });
const success = { valid: true };

const extractRiders = (policy = {}) => {
  if (Array.isArray(policy.riders)) {
    return policy.riders;
  }

  if (Array.isArray(policy.Riders)) {
    return policy.Riders;
  }

  return [];
};

const toNumber = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : NaN;
};

const normalizeDate = (input) => {
  if (!input) {
    return null;
  }

  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }

  const date = new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
};

const calculateCompletedAge = (dobInput, asOnInput = new Date()) => {
  const dob = normalizeDate(dobInput);
  const asOn = normalizeDate(asOnInput) ?? new Date();

  if (!dob) {
    throw new Error('Provided date of birth is invalid.');
  }

  if (dob > asOn) {
    throw new Error('Date of birth cannot be in the future.');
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

const convertPremiumToAnnual = (premium, premiumMode = 'annual') => {
  const numericPremium = toNumber(premium);

  if (!numericPremium || numericPremium <= 0) {
    throw new Error('Premium must be a positive number.');
  }

  if (premiumMode === 'annual') {
    return numericPremium;
  }

  if (premiumMode === 'monthly') {
    return numericPremium * 12;
  }

  throw new Error('Premium mode must be either annual or monthly.');
};

export const validateAgeRange = ({ dob, asOnDate = new Date(), policy }) => {
  if (!policy) {
    return failure('POLICY_REQUIRED', 'A policy must be provided to evaluate age eligibility.');
  }

  if (!dob) {
    return failure('DOB_REQUIRED', 'Date of birth is required to validate age.');
  }

  try {
    const age = calculateCompletedAge(dob, asOnDate);
    const minAge = Number(policy.min_age ?? policy.minAge ?? 0);
    const maxAge = Number(policy.max_age ?? policy.maxAge ?? Number.POSITIVE_INFINITY);

    if (age < minAge || age > maxAge) {
      return failure(
        'AGE_OUT_OF_RANGE',
        `Applicant age ${age} is outside the allowed range (${minAge}-${maxAge}).`
      );
    }

    return success;
  } catch (error) {
    return failure('INVALID_DOB', error.message || 'Unable to determine age from the supplied date of birth.');
  }
};

export const validateMinimumPremium = ({ premium, premiumMode = 'annual', policy }) => {
  if (!policy) {
    return failure('POLICY_REQUIRED', 'A policy must be provided to evaluate minimum premium.');
  }

  try {
    const annualPremium = convertPremiumToAnnual(premium, premiumMode);
    const minimum = Number(policy.min_premium ?? policy.minPremium ?? 0);

    if (annualPremium < minimum) {
      return failure(
        'MIN_PREMIUM_NOT_MET',
        `Annual premium ${annualPremium} must be at least ${minimum}.`
      );
    }

    return success;
  } catch (error) {
    return failure('INVALID_PREMIUM', error.message || 'Premium value or mode is invalid.');
  }
};

export const validateTermValidity = ({ term, policy }) => {
  if (!policy) {
    return failure('POLICY_REQUIRED', 'A policy must be provided to validate term.');
  }

  if (term === undefined || term === null) {
    return failure('TERM_REQUIRED', 'Term is required.');
  }

  const numericTerm = Number(term);

  if (!Number.isFinite(numericTerm) || numericTerm <= 0) {
    return failure('INVALID_TERM', 'Term must be a positive number.');
  }

  const minTerm = Number(policy.term_min ?? policy.termMin ?? 0);
  const maxTerm = Number(policy.term_max ?? policy.termMax ?? Number.POSITIVE_INFINITY);

  if (numericTerm < minTerm || numericTerm > maxTerm) {
    return failure(
      'TERM_NOT_ALLOWED',
      `Term ${numericTerm} is outside the permitted range (${minTerm}-${maxTerm}).`
    );
  }

  return success;
};

export const validateRiderCompatibility = ({ riderSelections = [], policy }) => {
  if (!riderSelections || riderSelections.length === 0) {
    return success;
  }

  if (!policy) {
    return failure('POLICY_REQUIRED', 'A policy must be provided to verify rider compatibility.');
  }

  const selected = riderSelections.filter((selection) => selection?.selected);

  if (selected.length === 0) {
    return success;
  }

  const riders = extractRiders(policy);
  const availableIds = new Set(riders.map((rider) => rider.id));
  const selectedIds = new Set(selected.map((selection) => selection.riderId));

  const unavailableSelections = selected.filter((selection) => !availableIds.has(selection.riderId));

  if (unavailableSelections.length > 0) {
    return failure(
      'INVALID_RIDER_SELECTION',
      'One or more selected riders are not available for the chosen policy.'
    );
  }

  const incompatiblePairs = policy.incompatibleRiderPairs || policy.incompatible_rider_pairs || [];

  for (const pair of incompatiblePairs) {
    if (Array.isArray(pair) && pair.every((riderId) => selectedIds.has(riderId))) {
      return failure(
        'INCOMPATIBLE_RIDERS',
        'The selected rider combination is not permitted for this policy.'
      );
    }
  }

  for (const rider of riders) {
    if (!selectedIds.has(rider.id)) {
      continue;
    }

    const disallowed = rider.incompatibleWith || rider.incompatible_with;
    if (!disallowed) {
      continue;
    }

    const disallowedIds = Array.isArray(disallowed)
      ? disallowed
      : typeof disallowed === 'string'
        ? disallowed.split(',').map((value) => value.trim())
        : [];

    if (disallowedIds.some((id) => selectedIds.has(id))) {
      return failure(
        'INCOMPATIBLE_RIDERS',
        'The selected rider combination is not permitted for this policy.'
      );
    }
  }

  return success;
};

export const validateRequiredFields = ({
  policyId,
  premium,
  premiumMode,
  dob,
  userId
}) => {
  if (!policyId) {
    return failure('POLICY_ID_REQUIRED', 'policyId is required.');
  }

  const numericPremium = Number(premium);
  if (!Number.isFinite(numericPremium) || numericPremium <= 0) {
    return failure('INVALID_PREMIUM', 'premium must be a positive number.');
  }

  if (!['annual', 'monthly'].includes(premiumMode)) {
    return failure('INVALID_PREMIUM_MODE', 'premiumMode must be either "annual" or "monthly".');
  }

  if (!userId && !dob) {
    return failure('DOB_OR_USER_REQUIRED', 'Either a userId or a date of birth must be supplied.');
  }

  return success;
};

export default {
  validateAgeRange,
  validateMinimumPremium,
  validateTermValidity,
  validateRiderCompatibility,
  validateRequiredFields
};

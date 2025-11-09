import Joi from 'joi';
import Policy from '../models/policy.js';
import Rider from '../models/rider.js';
import User from '../models/user.js';
import { decrypt } from '../utils/cryptoUtil.js';
import calculationService, { calculate, CalculationError } from '../services/calculationService.js';

const riderSelectionSchema = Joi.object({
  riderId: Joi.string().uuid().required(),
  selected: Joi.boolean().required()
});

const requestSchema = Joi.object({
  userId: Joi.string().uuid().optional(),
  name: Joi.string().when('userId', {
    is: Joi.exist(),
    then: Joi.optional(),
    otherwise: Joi.required()
  }),
  mobile: Joi.string().pattern(/^[0-9+()\s-]{7,20}$/).when('userId', {
    is: Joi.exist(),
    then: Joi.optional(),
    otherwise: Joi.required()
  }),
  dob: Joi.date().iso().when('userId', {
    is: Joi.exist(),
    then: Joi.optional(),
    otherwise: Joi.required()
  }),
  policyId: Joi.string().uuid().required(),
  term: Joi.number().integer().positive().required(),
  premium: Joi.number().positive().required(),
  premiumMode: Joi.string().valid('annual', 'monthly').required(),
  riders: Joi.array().items(riderSelectionSchema).default([]),
  asOnDate: Joi.date().iso().optional()
}).prefs({ abortEarly: false, stripUnknown: true });

const collectUserAndDob = async ({ userId, dob }) => {
  if (userId) {
    const user = await User.findByPk(userId);

    if (!user) {
      throw new CalculationError('USER_NOT_FOUND', 'User could not be located.', [], 404);
    }

    const decryptedDobString = decrypt(user.dob_encrypted);
    const parsedDob = new Date(decryptedDobString);

    if (Number.isNaN(parsedDob.getTime())) {
      throw new CalculationError('USER_DOB_INVALID', 'Stored user date of birth could not be parsed.');
    }

    return { user, dob: parsedDob };
  }

  if (!dob) {
    throw new CalculationError('DOB_REQUIRED', 'Date of birth is required when userId is not supplied.');
  }

  return { user: null, dob: new Date(dob) };
};

const loadPolicyWithRiders = async (policyId) => {
  const policy = await Policy.findByPk(policyId, {
    include: [
      {
        model: Rider,
        through: { attributes: [] }
      }
    ]
  });

  return policy;
};

export const calculateIllustration = async (req, res, next) => {
  try {
    const { error, value } = requestSchema.validate(req.body);

    if (error) {
      const details = error.details.map((detail) => detail.message);
      return res.status(400).json({ message: 'Validation failed', details });
    }

    const {
      userId,
      policyId,
      term,
      premium,
      premiumMode,
      riders,
      asOnDate,
      dob
    } = value;

    const policy = await loadPolicyWithRiders(policyId);

    if (!policy) {
      return res.status(404).json({ message: 'Policy not found.' });
    }

    const { user, dob: birthDate } = await collectUserAndDob({ userId, dob });

    const result = calculate({
      policy: policy.get({ plain: true }),
      term,
      premium,
      premiumMode,
      riderSelections: riders,
      birthDate,
      asOnDate
    });

    const summary = {
      ...result.summary,
      policyName: policy.name
    };

    return res.status(200).json({
      summary,
      illustration: result.illustration,
      totals: result.totals
    });
  } catch (err) {
    if (err instanceof CalculationError) {
      const statusCode = err.statusCode || 400;
      return res.status(statusCode).json({
        message: err.message,
        code: err.code,
        details: err.details
      });
    }

    return next(err);
  }
};

export default {
  calculateIllustration
};

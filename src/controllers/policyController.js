import Policy from '../models/policy.js';
import Rider from '../models/rider.js';

const riderAttributes = ['id', 'name', 'description'];

const buildPolicyResponse = (policy, { includeMeta = false } = {}) => {
  const plain = policy.get({ plain: true });

  const riders = (plain.Riders || plain.riders || []).map((rider) => ({
    id: rider.id,
    name: rider.name,
    description: rider.description || null
  }));

  const baseResponse = {
    id: plain.id,
    name: plain.name,
    type: plain.type,
    age_range: {
      min: plain.min_age,
      max: plain.max_age
    },
    allowed_terms: {
      min: plain.term_min,
      max: plain.term_max
    },
    premium_options: {
      min: plain.min_premium != null ? Number(plain.min_premium) : null
    },
    riders
  };

  if (includeMeta) {
    return {
      ...baseResponse,
      createdAt: plain.createdAt,
      updatedAt: plain.updatedAt
    };
  }

  return baseResponse;
};

const includeConfig = {
  model: Rider,
  through: { attributes: [] },
  attributes: riderAttributes
};

export const listPolicies = async (req, res, next) => {
  try {
    const policies = await Policy.findAll({
      include: [includeConfig],
      order: [['name', 'ASC']]
    });

    return res.json(policies.map((policy) => buildPolicyResponse(policy)));
  } catch (error) {
    return next(error);
  }
};

export const getPolicyById = async (req, res, next) => {
  try {
    const policy = await Policy.findByPk(req.params.id, {
      include: [includeConfig]
    });

    if (!policy) {
      return res.status(404).json({ message: 'Policy not found.' });
    }

    return res.json(buildPolicyResponse(policy, { includeMeta: true }));
  } catch (error) {
    return next(error);
  }
};

export default {
  listPolicies,
  getPolicyById
};

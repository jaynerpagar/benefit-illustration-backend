import request from 'supertest';
import app from '../server.js';
import { syncDatabase } from '../src/models/index.js';
import Policy from '../src/models/policy.js';
import Rider from '../src/models/rider.js';
import PolicyRider from '../src/models/policyRider.js';
import { clearCache } from '../src/middlewares/cache.js';

const basePolicyInput = {
  name: 'Comprehensive Benefit Plan',
  type: 'investment',
  min_age: 18,
  max_age: 60,
  min_premium: 1500.5,
  term_min: 10,
  term_max: 30
};

const createPolicyWithRider = async (overrides = {}, riderOverrides = {}) => {
  const policy = await Policy.create({ ...basePolicyInput, ...overrides });
  const rider = await Rider.create({
    name: riderOverrides.name || `${policy.name} Rider`,
    description: riderOverrides.description || 'Provides additional coverage.'
  });

  await PolicyRider.create({ policyId: policy.id, riderId: rider.id });

  return { policy, rider };
};

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key';
  process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef';
  await syncDatabase({ force: true });
});

beforeEach(async () => {
  clearCache();
  await syncDatabase({ force: true });
});

describe('Policy API', () => {
  test('GET /api/policies returns sanitized policy list with riders', async () => {
    const { policy, rider } = await createPolicyWithRider();

    const response = await request(app).get('/api/policies');

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body).toHaveLength(1);

    const [policyPayload] = response.body;

    expect(policyPayload).toMatchObject({
      id: policy.id,
      name: policy.name,
      type: policy.type,
      age_range: { min: policy.min_age, max: policy.max_age },
      allowed_terms: { min: policy.term_min, max: policy.term_max },
      premium_options: { min: Number(policy.min_premium) }
    });

    expect(policyPayload).not.toHaveProperty('min_premium');
    expect(policyPayload).not.toHaveProperty('term_min');
    expect(policyPayload).not.toHaveProperty('term_max');

    expect(policyPayload.riders).toEqual([
      expect.objectContaining({
        id: rider.id,
        name: rider.name,
        description: rider.description
      })
    ]);
  });

  test('GET /api/policies/:id returns full policy details', async () => {
    const { policy } = await createPolicyWithRider();

    const response = await request(app).get(`/api/policies/${policy.id}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: policy.id,
      name: policy.name,
      type: policy.type,
      age_range: { min: policy.min_age, max: policy.max_age },
      allowed_terms: { min: policy.term_min, max: policy.term_max },
      premium_options: { min: Number(policy.min_premium) }
    });

    expect(response.body.riders).toHaveLength(1);
    expect(response.body).toHaveProperty('createdAt');
    expect(response.body).toHaveProperty('updatedAt');
  });

  test('GET /api/policies/:id returns 404 when policy missing', async () => {
    const response = await request(app).get('/api/policies/non-existent-id');

    expect(response.status).toBe(404);
    expect(response.body.message).toMatch(/not found/i);
  });

  test('GET /api/policies caches responses for five minutes', async () => {
    await createPolicyWithRider({ name: 'Policy A', min_premium: 1000 });

    const firstResponse = await request(app).get('/api/policies');
    expect(firstResponse.status).toBe(200);
    expect(firstResponse.body).toHaveLength(1);

    await createPolicyWithRider({ name: 'Policy B', min_premium: 2000 });

    const cachedResponse = await request(app).get('/api/policies');
    expect(cachedResponse.body).toHaveLength(1);

    clearCache();

    const refreshedResponse = await request(app).get('/api/policies');
    expect(refreshedResponse.body).toHaveLength(2);
  });
});

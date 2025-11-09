import request from 'supertest';
import app from '../server.js';
import { syncDatabase, models } from '../src/models/index.js';
import Policy from '../src/models/policy.js';
import Rider from '../src/models/rider.js';
import PolicyRider from '../src/models/policyRider.js';
import User from '../src/models/user.js';
import { encrypt, maskMobile } from '../src/utils/cryptoUtil.js';

const seedPolicyWithRider = async () => {
  const policy = await Policy.create({
    name: 'Calc Policy',
    type: 'investment',
    min_age: 18,
    max_age: 60,
    min_premium: 1200,
    term_min: 10,
    term_max: 30,
    growth_rate: 0.04,
    base_charge_rate: 0.02,
    benefit_factor: 0.05
  });

  const rider = await Rider.create({
    name: 'Calc Rider',
    description: 'Adds extra coverage',
    annual_charge: 200,
    growth_rate_modifier: 0.01,
    benefit_factor: 0.01
  });

  await PolicyRider.create({ policyId: policy.id, riderId: rider.id });

  return { policy, rider };
};

describe('POST /api/calculate', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key';
    process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef';
    await syncDatabase({ force: true });
  });

  beforeEach(async () => {
    const { PolicyRider: PolicyRiderModel, Rider: RiderModel, Policy: PolicyModel, User: UserModel } = models;
    await PolicyRiderModel.destroy({ where: {} });
    await RiderModel.destroy({ where: {} });
    await PolicyModel.destroy({ where: {} });
    await UserModel.destroy({ where: {} });
  });

  test('calculates illustration for anonymous customer', async () => {
    const { policy, rider } = await seedPolicyWithRider();

    const payload = {
      policyId: policy.id,
      name: 'Test User',
      mobile: '+1 (555) 111-2222',
      dob: '1990-02-10',
      term: 15,
      premium: 1500,
      premiumMode: 'annual',
      riders: [{ riderId: rider.id, selected: true }]
    };

    const response = await request(app).post('/api/calculate').send(payload);

    if (response.status !== 200) {
      // eslint-disable-next-line no-console
      console.log('Calculation error response:', response.body);
    }

    expect(response.status).toBe(200);
    expect(response.body.summary).toMatchObject({
      policyName: policy.name,
      term: payload.term
    });
    expect(response.body.illustration).toHaveLength(payload.term);
    expect(response.body.totals).toHaveProperty('maturityValue');
  });

  test('uses stored user DOB when userId supplied', async () => {
    const { policy, rider } = await seedPolicyWithRider();
    const dob = '1988-09-25';

    const user = await User.create({
      name: 'Existing User',
      email: 'existing@example.com',
      mobile_masked: maskMobile('+1 (555) 555-0000'),
      dob_encrypted: encrypt(dob),
      password_hash: 'hashed'
    });

    const payload = {
      userId: user.id,
      policyId: policy.id,
      term: 12,
      premium: 1300,
      premiumMode: 'monthly',
      riders: [{ riderId: rider.id, selected: true }]
    };

    const response = await request(app).post('/api/calculate').send(payload);

    if (response.status !== 200) {
      // eslint-disable-next-line no-console
      console.log('Calculation error response (stored user):', response.body);
    }

    expect(response.status).toBe(200);
    expect(response.body.summary.age).toBeGreaterThan(0);
  });

  test('returns 404 when policy not found', async () => {
    const response = await request(app).post('/api/calculate').send({
      policyId: 'd22f1d78-0996-4b32-9af8-73d36d0b4b70',
      name: 'Test User',
      mobile: '+1 (555) 111-2222',
      dob: '1990-02-10',
      term: 15,
      premium: 1500,
      premiumMode: 'annual'
    });

    expect(response.status).toBe(404);
  });

  test('returns validation errors on bad input', async () => {
    const { policy } = await seedPolicyWithRider();

    const response = await request(app).post('/api/calculate').send({
      policyId: policy.id,
      name: 'Test User',
      mobile: '+1 (555) 111-2222',
      dob: '1990-02-10',
      term: 1,
      premium: 100,
      premiumMode: 'annual'
    });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('details');
  });
});

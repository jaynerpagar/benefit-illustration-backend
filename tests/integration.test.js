import request from 'supertest';
import app from '../server.js';
import { syncDatabase } from '../src/models/index.js';
import Policy from '../src/models/policy.js';
import Rider from '../src/models/rider.js';
import PolicyRider from '../src/models/policyRider.js';

const userPayload = {
  name: 'Integration User',
  email: 'integration@example.com',
  mobile: '+1 (555) 999-0000',
  dob: '1989-04-23',
  password: 'Integrat3dPass!'
};

const seedPolicyBundle = async () => {
  const policy = await Policy.create({
    name: 'Integration Policy',
    type: 'investment',
    min_age: 18,
    max_age: 60,
    min_premium: 1000,
    term_min: 10,
    term_max: 30,
    growth_rate: 0.04,
    base_charge_rate: 0.02,
    benefit_factor: 0.05
  });

  const rider = await Rider.create({
    name: 'Integration Rider',
    description: 'Adds additional coverage for integration tests.',
    annual_charge: 120,
    growth_rate_modifier: 0.008,
    benefit_factor: 0.007
  });

  await PolicyRider.create({ policyId: policy.id, riderId: rider.id });

  return { policy, rider };
};

describe('Integration: register → login → policies → calculate', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key';
    process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef';
    await syncDatabase({ force: true });
  });

  beforeEach(async () => {
    await syncDatabase({ force: true });
  });

  test('executes the happy path successfully', async () => {
    const { policy, rider } = await seedPolicyBundle();

    const registerResponse = await request(app).post('/api/auth/register').send(userPayload);
    expect(registerResponse.status).toBe(201);
    expect(registerResponse.body).toHaveProperty('token');

    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: userPayload.email, password: userPayload.password });
    expect(loginResponse.status).toBe(200);
    const token = loginResponse.body.token;
    expect(typeof token).toBe('string');

    const profileResponse = await request(app)
      .get('/api/profile')
      .set('Authorization', `Bearer ${token}`);
    expect(profileResponse.status).toBe(200);
    expect(profileResponse.body).toMatchObject({
      id: registerResponse.body.user.id,
      email: userPayload.email,
      name: userPayload.name
    });

    const policiesResponse = await request(app).get('/api/policies');
    expect(policiesResponse.status).toBe(200);
    expect(Array.isArray(policiesResponse.body)).toBe(true);
    const policyFromList = policiesResponse.body.find((item) => item.id === policy.id);
    expect(policyFromList).toBeDefined();

    const calculatePayload = {
      policyId: policy.id,
      name: userPayload.name,
      mobile: userPayload.mobile,
      dob: userPayload.dob,
      term: 15,
      premium: 1500,
      premiumMode: 'annual',
      riders: [{ riderId: rider.id, selected: true }]
    };

    const calculateResponse = await request(app)
      .post('/api/calculate')
      .set('Authorization', `Bearer ${token}`)
      .send(calculatePayload);

    expect(calculateResponse.status).toBe(200);
    expect(calculateResponse.body.summary).toMatchObject({
      policyName: policy.name,
      term: calculatePayload.term
    });
    expect(Array.isArray(calculateResponse.body.illustration)).toBe(true);
    expect(calculateResponse.body.illustration.length).toBeGreaterThan(0);
    expect(calculateResponse.body.totals).toHaveProperty('maturityValue');
  });
});

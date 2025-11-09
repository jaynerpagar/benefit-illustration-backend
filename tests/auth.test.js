import request from 'supertest';
import app from '../server.js';
import { sequelize } from '../src/config/database.js';
import { syncDatabase } from '../src/models/index.js';
import User from '../src/models/user.js';
import { maskMobile } from '../src/utils/cryptoUtil.js';

const baseRegisterPayload = {
  name: 'Alice Example',
  email: 'alice@example.com',
  mobile: '+1 (555) 123-4567',
  dob: '1990-06-15',
  password: 'Sup3rStr0ng!'
};

beforeAll(async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key';
  process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef';
  await syncDatabase({ force: true });
});

beforeEach(async () => {
  await syncDatabase({ force: true });
});

describe('Auth API', () => {
  test('register creates a user with masked mobile and encrypted DOB', async () => {
    const payload = { ...baseRegisterPayload };
    const response = await request(app).post('/api/auth/register').send(payload);

    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({
      id: expect.any(String),
      mobile_masked: maskMobile(payload.mobile)
    });
    expect(response.body.user).not.toHaveProperty('email');
    expect(response.body.user).not.toHaveProperty('dob');

    const storedUser = await User.findOne({ where: { email: payload.email } });
    expect(storedUser).not.toBeNull();
    expect(storedUser.mobile_masked).toBe(maskMobile(payload.mobile));
    expect(storedUser.dob_encrypted).toBeDefined();
    expect(storedUser.dob_encrypted).not.toBe(payload.dob);
    expect(storedUser.password_hash).not.toBe(payload.password);
  });

  test('register rejects duplicate email', async () => {
    const payload = { ...baseRegisterPayload };
    await request(app).post('/api/auth/register').send(payload);

    const duplicateResponse = await request(app).post('/api/auth/register').send(payload);

    expect(duplicateResponse.status).toBe(409);
    expect(duplicateResponse.body.message).toMatch(/already registered/i);
  });

  test('login returns token and masked user with valid credentials', async () => {
    const payload = { ...baseRegisterPayload };
    await request(app).post('/api/auth/register').send(payload);

    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: payload.email, password: payload.password });

    expect(loginResponse.status).toBe(200);
    expect(loginResponse.body.token).toEqual(expect.any(String));
    expect(loginResponse.body.user).toMatchObject({
      id: expect.any(String),
      mobile_masked: maskMobile(payload.mobile)
    });
    expect(loginResponse.body.user).not.toHaveProperty('email');
  });

  test('login rejects invalid password', async () => {
    const payload = { ...baseRegisterPayload };
    await request(app).post('/api/auth/register').send(payload);

    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: payload.email, password: 'WrongPassword1!' });

    expect(loginResponse.status).toBe(401);
    expect(loginResponse.body.message).toMatch(/invalid email or password/i);
  });

  test('register enforces required fields', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'invalid-email',
      mobile: '123',
      dob: '2099-01-01',
      password: 'short'
    });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('details');
    expect(Array.isArray(response.body.details)).toBe(true);
    expect(response.body.details).not.toHaveLength(0);
  });

  test('login validates request body', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: 'missing-password@example.com' });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('details');
  });
});

const request = require('supertest');
const path    = require('path');
const fs      = require('fs');

// Isolated test DB
const TEST_DB = path.join(__dirname, '../test-finance.db');
process.env.DB_PATH = TEST_DB;

const app = require('../src/app');

let adminToken, analystToken, viewerToken;
let createdRecordId;

afterAll(() => {
  [TEST_DB, TEST_DB + '-wal', TEST_DB + '-shm'].forEach(f => {
    try { fs.unlinkSync(f); } catch {}
  });
});

// ── Seed users before all tests ───────────────────────────────────────────────
beforeAll(async () => {
  const UserModel = require('../src/models/user.model');
  await UserModel.create({ name: 'Admin',   email: 'admin@test.com',   password: 'Password123!', role: 'admin'   });
  await UserModel.create({ name: 'Analyst', email: 'analyst@test.com', password: 'Password123!', role: 'analyst' });
  await UserModel.create({ name: 'Viewer',  email: 'viewer@test.com',  password: 'Password123!', role: 'viewer'  });
});

// ── Auth ───────────────────────────────────────────────────────────────────────
describe('Auth', () => {
  test('Admin can log in', async () => {
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'Password123!' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    adminToken = res.body.token;
  });

  test('Analyst can log in', async () => {
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'analyst@test.com', password: 'Password123!' });
    expect(res.status).toBe(200);
    analystToken = res.body.token;
  });

  test('Viewer can log in', async () => {
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'viewer@test.com', password: 'Password123!' });
    expect(res.status).toBe(200);
    viewerToken = res.body.token;
  });

  test('Wrong password returns 401', async () => {
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  test('GET /me returns current user', async () => {
    const res = await request(app).get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
  });

  test('GET /me without token returns 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});

// ── Financial Records ──────────────────────────────────────────────────────────
describe('Financial Records', () => {
  test('Viewer can list records', async () => {
    const res = await request(app).get('/api/records')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('records');
    expect(res.body).toHaveProperty('total');
  });

  test('Analyst can create a record', async () => {
    const res = await request(app).post('/api/records')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ amount: 1500, type: 'income', category: 'Salary', date: '2024-06-01' });
    expect(res.status).toBe(201);
    expect(res.body.record.amount).toBe(1500);
    createdRecordId = res.body.record.id;
  });

  test('Viewer CANNOT create a record (403)', async () => {
    const res = await request(app).post('/api/records')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ amount: 100, type: 'expense', category: 'Groceries', date: '2024-06-01' });
    expect(res.status).toBe(403);
  });

  test('Analyst can update a record', async () => {
    const res = await request(app).patch(`/api/records/${createdRecordId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ amount: 2000 });
    expect(res.status).toBe(200);
    expect(res.body.record.amount).toBe(2000);
  });

  test('Viewer CANNOT delete a record (403)', async () => {
    const res = await request(app).delete(`/api/records/${createdRecordId}`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });

  test('Admin can soft-delete a record', async () => {
    const res = await request(app).delete(`/api/records/${createdRecordId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  test('Validation: missing fields returns 400 with details', async () => {
    const res = await request(app).post('/api/records')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ type: 'income' });
    expect(res.status).toBe(400);
    expect(res.body.details).toBeDefined();
  });

  test('Can filter records by type', async () => {
    await request(app).post('/api/records')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ amount: 500, type: 'expense', category: 'Rent', date: '2024-06-01' });

    const res = await request(app).get('/api/records?type=expense')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(200);
    res.body.records.forEach(r => expect(r.type).toBe('expense'));
  });
});

// ── Dashboard ──────────────────────────────────────────────────────────────────
describe('Dashboard', () => {
  test('All roles can access /overview', async () => {
    const res = await request(app).get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.summary).toHaveProperty('total_income');
    expect(res.body.summary).toHaveProperty('total_expenses');
    expect(res.body.summary).toHaveProperty('net_balance');
  });

  test('Analyst can access /categories', async () => {
    const res = await request(app).get('/api/dashboard/categories')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(res.status).toBe(200);
  });

  test('Viewer CANNOT access /categories (403)', async () => {
    const res = await request(app).get('/api/dashboard/categories')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });

  test('Analyst can access monthly trends', async () => {
    const res = await request(app).get('/api/dashboard/trends/monthly')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('trends');
  });

  test('Analyst can access weekly trends', async () => {
    const res = await request(app).get('/api/dashboard/trends/weekly')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('trends');
  });
});

// ── User Management ────────────────────────────────────────────────────────────
describe('User Management', () => {
  test('Admin can list users', async () => {
    const res = await request(app).get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.users).toBeDefined();
  });

  test('Viewer CANNOT access user management (403)', async () => {
    const res = await request(app).get('/api/users')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });

  test('Admin can create a new user', async () => {
    const res = await request(app).post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'New User', email: 'new@test.com', password: 'Password123!', role: 'viewer' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('viewer');
  });

  test('Duplicate email returns 409', async () => {
    const res = await request(app).post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Dupe', email: 'new@test.com', password: 'Password123!' });
    expect(res.status).toBe(409);
  });

  test('Admin cannot delete their own account', async () => {
    const me = await request(app).get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    const res = await request(app).delete(`/api/users/${me.body.user.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });
});

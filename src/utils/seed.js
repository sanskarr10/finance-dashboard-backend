/**
 * Seed script - creates default users and sample financial records
 * Run with: node src/utils/seed.js
 */
const path = require('path');
process.env.DB_PATH = path.join(__dirname, '../../data/finance.db');

const { getDb }   = require('../models/database');
const UserModel   = require('../models/user.model');
const RecordModel = require('../models/record.model');

async function seed() {
  console.log('🌱 Seeding database...\n');

  const db = await getDb();

  // Clear existing data
  db.exec(`DELETE FROM financial_records; DELETE FROM users;`);

  // ── Users ──────────────────────────────────────────────────────────────────
  const admin = await UserModel.create({
    name: 'Alice Admin',
    email: 'admin@example.com',
    password: 'Password123!',
    role: 'admin'
  });

  const analyst = await UserModel.create({
    name: 'Bob Analyst',
    email: 'analyst@example.com',
    password: 'Password123!',
    role: 'analyst'
  });

  const viewer = await UserModel.create({
    name: 'Carol Viewer',
    email: 'viewer@example.com',
    password: 'Password123!',
    role: 'viewer'
  });

  console.log('✅ Users created:');
  console.log(`   admin@example.com    (admin)   — id: ${admin.id}`);
  console.log(`   analyst@example.com  (analyst) — id: ${analyst.id}`);
  console.log(`   viewer@example.com   (viewer)  — id: ${viewer.id}\n`);

  // ── Financial Records ──────────────────────────────────────────────────────
  const categories = {
    income:  ['Salary', 'Freelance', 'Investment', 'Bonus', 'Rental'],
    expense: ['Rent', 'Utilities', 'Groceries', 'Travel', 'Software', 'Marketing', 'Salaries']
  };

  const records = [];
  const now = new Date();

  for (let i = 0; i < 60; i++) {
    const daysAgo = Math.floor(Math.random() * 365);
    const date = new Date(now);
    date.setDate(date.getDate() - daysAgo);
    const type = Math.random() > 0.4 ? 'expense' : 'income';
    const cats = categories[type];
    const category = cats[Math.floor(Math.random() * cats.length)];
    const amount = parseFloat((Math.random() * 9000 + 100).toFixed(2));

    records.push(await RecordModel.create({
      amount,
      type,
      category,
      date: date.toISOString().slice(0, 10),
      notes: `Sample ${type} record`,
      created_by: [admin.id, analyst.id][Math.floor(Math.random() * 2)]
    }));
  }

  console.log(`✅ ${records.length} financial records created\n`);
  console.log('🎉 Seed complete! You can now start the server and log in.');
  console.log('   Default password for all users: Password123!\n');
}

seed().catch(err => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});

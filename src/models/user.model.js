const { getDb } = require('./database');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

const UserModel = {
  async create({ name, email, password, role = 'viewer' }) {
    const db = await getDb();
    const id = uuidv4();
    const password_hash = bcrypt.hashSync(password, 10);
    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, name, email, password_hash, role);
    return this.findById(id);
  },

  async findById(id) {
    const db = await getDb();
    return db.prepare(`
      SELECT id, name, email, role, status, created_at, updated_at
      FROM users WHERE id = ?
    `).get(id);
  },

  async findByEmail(email) {
    const db = await getDb();
    return db.prepare(`SELECT * FROM users WHERE email = ?`).get(email);
  },

  async findAll({ status, role, page = 1, limit = 20 } = {}) {
    const db = await getDb();
    let query = `SELECT id, name, email, role, status, created_at, updated_at FROM users WHERE 1=1`;
    const params = [];

    if (status) { query += ` AND status = ?`; params.push(status); }
    if (role)   { query += ` AND role = ?`;   params.push(role); }

    let countQ = `SELECT COUNT(*) as count FROM users WHERE 1=1`;
    if (status) countQ += ` AND status = ?`;
    if (role)   countQ += ` AND role = ?`;
    const total = db.prepare(countQ).get(...params).count;

    query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    const users = db.prepare(query).all(...params, limit, (page - 1) * limit);
    return { users, total, page, limit, pages: Math.ceil(total / limit) };
  },

  async update(id, { name, role, status }) {
    const db = await getDb();
    const fields = [];
    const params = [];

    if (name   !== undefined) { fields.push('name = ?');   params.push(name); }
    if (role   !== undefined) { fields.push('role = ?');   params.push(role); }
    if (status !== undefined) { fields.push('status = ?'); params.push(status); }

    if (fields.length === 0) return this.findById(id);

    fields.push("updated_at = datetime('now')");
    params.push(id);
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    return this.findById(id);
  },

  async delete(id) {
    const db = await getDb();
    return db.prepare(`DELETE FROM users WHERE id = ?`).run(id);
  },

  verifyPassword(plaintext, hash) {
    return bcrypt.compareSync(plaintext, hash);
  }
};

module.exports = UserModel;

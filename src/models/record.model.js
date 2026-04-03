const { getDb } = require('./database');
const { v4: uuidv4 } = require('uuid');

const RecordModel = {
  async create({ amount, type, category, date, notes, created_by }) {
    const db = await getDb();
    const id = uuidv4();
    db.prepare(`
      INSERT INTO financial_records (id, amount, type, category, date, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, amount, type, category, date, notes || null, created_by);
    return this.findById(id);
  },

  async findById(id) {
    const db = await getDb();
    return db.prepare(`
      SELECT r.*, u.name as created_by_name
      FROM financial_records r
      JOIN users u ON r.created_by = u.id
      WHERE r.id = ? AND r.deleted_at IS NULL
    `).get(id);
  },

  async findAll({ type, category, startDate, endDate, page = 1, limit = 20 } = {}) {
    const db = await getDb();
    let where = `WHERE r.deleted_at IS NULL`;
    const params = [];

    if (type)      { where += ` AND r.type = ?`;       params.push(type); }
    if (category)  { where += ` AND r.category = ?`;   params.push(category); }
    if (startDate) { where += ` AND r.date >= ?`;      params.push(startDate); }
    if (endDate)   { where += ` AND r.date <= ?`;      params.push(endDate); }

    const total = db.prepare(`SELECT COUNT(*) as count FROM financial_records r ${where}`).get(...params).count;

    const records = db.prepare(`
      SELECT r.*, u.name as created_by_name
      FROM financial_records r
      JOIN users u ON r.created_by = u.id
      ${where}
      ORDER BY r.date DESC, r.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, (page - 1) * limit);

    return { records, total, page, limit, pages: Math.ceil(total / limit) };
  },

  async update(id, { amount, type, category, date, notes }) {
    const db = await getDb();
    const fields = [];
    const params = [];

    if (amount   !== undefined) { fields.push('amount = ?');   params.push(amount); }
    if (type     !== undefined) { fields.push('type = ?');     params.push(type); }
    if (category !== undefined) { fields.push('category = ?'); params.push(category); }
    if (date     !== undefined) { fields.push('date = ?');     params.push(date); }
    if (notes    !== undefined) { fields.push('notes = ?');    params.push(notes); }

    if (fields.length === 0) return this.findById(id);

    fields.push("updated_at = datetime('now')");
    params.push(id);
    db.prepare(`UPDATE financial_records SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`).run(...params);
    return this.findById(id);
  },

  async softDelete(id) {
    const db = await getDb();
    return db.prepare(`
      UPDATE financial_records SET deleted_at = datetime('now') WHERE id = ? AND deleted_at IS NULL
    `).run(id);
  },

  async getTotals({ startDate, endDate } = {}) {
    const db = await getDb();
    let where = `WHERE deleted_at IS NULL`;
    const params = [];
    if (startDate) { where += ` AND date >= ?`; params.push(startDate); }
    if (endDate)   { where += ` AND date <= ?`; params.push(endDate); }

    return db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0) as total_income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expenses,
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE -amount END), 0) as net_balance,
        COUNT(*) as total_records
      FROM financial_records ${where}
    `).get(...params);
  },

  async getCategoryTotals({ type, startDate, endDate } = {}) {
    const db = await getDb();
    let where = `WHERE deleted_at IS NULL`;
    const params = [];
    if (type)      { where += ` AND type = ?`;   params.push(type); }
    if (startDate) { where += ` AND date >= ?`;  params.push(startDate); }
    if (endDate)   { where += ` AND date <= ?`;  params.push(endDate); }

    return db.prepare(`
      SELECT category, type, SUM(amount) as total, COUNT(*) as count
      FROM financial_records ${where}
      GROUP BY category, type
      ORDER BY total DESC
    `).all(...params);
  },

  async getMonthlyTrends({ year } = {}) {
    const db = await getDb();
    const targetYear = year || new Date().getFullYear();
    return db.prepare(`
      SELECT
        strftime('%Y-%m', date) as month,
        SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) as income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expenses,
        SUM(CASE WHEN type = 'income'  THEN amount ELSE -amount END) as net
      FROM financial_records
      WHERE deleted_at IS NULL AND strftime('%Y', date) = ?
      GROUP BY month
      ORDER BY month ASC
    `).all(String(targetYear));
  },

  async getRecentActivity(limit = 10) {
    const db = await getDb();
    return db.prepare(`
      SELECT r.*, u.name as created_by_name
      FROM financial_records r
      JOIN users u ON r.created_by = u.id
      WHERE r.deleted_at IS NULL
      ORDER BY r.created_at DESC
      LIMIT ?
    `).all(limit);
  },

  async getWeeklyTrends() {
    const db = await getDb();
    return db.prepare(`
      SELECT
        strftime('%Y-W%W', date) as week,
        SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) as income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expenses,
        SUM(CASE WHEN type = 'income'  THEN amount ELSE -amount END) as net
      FROM financial_records
      WHERE deleted_at IS NULL
        AND date >= date('now', '-12 weeks')
      GROUP BY week
      ORDER BY week ASC
    `).all();
  }
};

module.exports = RecordModel;

const RecordModel = require('../models/record.model');

const DashboardController = {
  async summary(req, res) {
    const { startDate, endDate } = req.validatedQuery || {};
    const totals = await RecordModel.getTotals({ startDate, endDate });
    return res.json({ summary: totals, filters: { startDate, endDate } });
  },

  async categoryBreakdown(req, res) {
    const { type, startDate, endDate } = req.validatedQuery || {};
    const categories = await RecordModel.getCategoryTotals({ type, startDate, endDate });
    const grouped = categories.reduce((acc, row) => {
      if (!acc[row.type]) acc[row.type] = [];
      acc[row.type].push({ category: row.category, total: row.total, count: row.count });
      return acc;
    }, {});
    return res.json({ breakdown: grouped, filters: { type, startDate, endDate } });
  },

  async monthlyTrends(req, res) {
    const { year } = req.validatedQuery || {};
    const trends = await RecordModel.getMonthlyTrends({ year });
    return res.json({ trends, year: year || new Date().getFullYear() });
  },

  async weeklyTrends(req, res) {
    const trends = await RecordModel.getWeeklyTrends();
    return res.json({ trends });
  },

  async recentActivity(req, res) {
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const records = await RecordModel.getRecentActivity(limit);
    return res.json({ records });
  },

  async overview(req, res) {
    const { startDate, endDate } = req.validatedQuery || {};
    const [summary, byCategory, monthly, recent] = await Promise.all([
      RecordModel.getTotals({ startDate, endDate }),
      RecordModel.getCategoryTotals({ startDate, endDate }),
      RecordModel.getMonthlyTrends({ year: new Date().getFullYear() }),
      RecordModel.getRecentActivity(5)
    ]);
    return res.json({
      summary,
      category_breakdown: byCategory,
      monthly_trends: monthly,
      recent_activity: recent,
      filters: { startDate, endDate }
    });
  }
};

module.exports = DashboardController;

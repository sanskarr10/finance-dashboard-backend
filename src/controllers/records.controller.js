const RecordModel = require('../models/record.model');

const RecordsController = {
  async list(req, res) {
    const filters = req.validatedQuery || {};
    const result = await RecordModel.findAll(filters);
    return res.json(result);
  },

  async getOne(req, res) {
    const record = await RecordModel.findById(req.params.id);
    if (!record) return res.status(404).json({ error: 'Record not found' });
    return res.json({ record });
  },

  async create(req, res) {
    const data = { ...req.validatedBody, created_by: req.user.id };
    try {
      const record = await RecordModel.create(data);
      return res.status(201).json({ record });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to create record' });
    }
  },

  async update(req, res) {
    const record = await RecordModel.findById(req.params.id);
    if (!record) return res.status(404).json({ error: 'Record not found' });

    const updated = await RecordModel.update(req.params.id, req.validatedBody);
    return res.json({ record: updated });
  },

  async remove(req, res) {
    const record = await RecordModel.findById(req.params.id);
    if (!record) return res.status(404).json({ error: 'Record not found' });

    await RecordModel.softDelete(req.params.id);
    return res.json({ message: 'Record deleted successfully' });
  }
};

module.exports = RecordsController;

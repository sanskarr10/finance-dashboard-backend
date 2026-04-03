const UserModel = require('../models/user.model');

const UsersController = {
  async list(req, res) {
    const { status, role, page, limit } = req.validatedQuery || {};
    const result = await UserModel.findAll({ status, role, page, limit });
    return res.json(result);
  },

  async getOne(req, res) {
    const user = await UserModel.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json({ user });
  },

  async create(req, res) {
    const data = req.validatedBody;
    const existing = await UserModel.findByEmail(data.email);
    if (existing) return res.status(409).json({ error: 'Email is already in use' });

    try {
      const user = await UserModel.create(data);
      return res.status(201).json({ user });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to create user' });
    }
  },

  async update(req, res) {
    const user = await UserModel.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (req.params.id === req.user.id && req.validatedBody.status === 'inactive') {
      return res.status(400).json({ error: 'Cannot deactivate your own account' });
    }

    const updated = await UserModel.update(req.params.id, req.validatedBody);
    return res.json({ user: updated });
  },

  async remove(req, res) {
    const user = await UserModel.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    await UserModel.delete(req.params.id);
    return res.json({ message: 'User deleted successfully' });
  }
};

module.exports = UsersController;

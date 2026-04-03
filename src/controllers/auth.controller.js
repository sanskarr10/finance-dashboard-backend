const UserModel = require('../models/user.model');
const { generateToken } = require('../middleware/auth');

const AuthController = {
  async login(req, res) {
    const { email, password } = req.validatedBody;

    const user = await UserModel.findByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!UserModel.verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ error: 'Account is inactive. Contact an administrator.' });
    }

    const token = generateToken(user.id);

    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  },

  me(req, res) {
    return res.json({ user: req.user });
  }
};

module.exports = AuthController;

const jwt = require('jsonwebtoken');
const UserModel = require('../models/user.model');

const JWT_SECRET = process.env.JWT_SECRET || 'finance-dashboard-secret-dev-only';

// Role hierarchy: admin > analyst > viewer
const ROLE_LEVELS = { viewer: 1, analyst: 2, admin: 3 };

/**
 * Middleware: Verify JWT token and attach user to req.user
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    UserModel.findById(payload.userId).then(user => {
      if (!user) {
        return res.status(401).json({ error: 'User not found' });
      }
      if (user.status !== 'active') {
        return res.status(403).json({ error: 'Account is inactive' });
      }
      req.user = user;
      next();
    }).catch(() => res.status(500).json({ error: 'Internal server error' }));
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Middleware factory: Require minimum role level
 * Usage: requireRole('analyst') — allows analyst AND admin
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userLevel = ROLE_LEVELS[req.user.role] || 0;
    const minRequired = Math.min(...allowedRoles.map(r => ROLE_LEVELS[r] || 99));

    if (userLevel < minRequired) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}. Your role: ${req.user.role}`
      });
    }

    next();
  };
}

/**
 * Generate access token for a user
 */
function generateToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '24h' });
}

module.exports = { authenticate, requireRole, generateToken, JWT_SECRET };

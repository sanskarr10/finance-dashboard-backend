const express = require('express');
const router = express.Router();
const UsersController = require('../controllers/users.controller');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate, createUserSchema, updateUserSchema } = require('../middleware/validate');
const { z } = require('zod');

const userQuerySchema = z.object({
  status: z.enum(['active', 'inactive']).optional(),
  role: z.enum(['viewer', 'analyst', 'admin']).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20)
});

// All user management requires admin
router.use(authenticate, requireRole('admin'));

router.get('/',    validate(userQuerySchema, 'query'), UsersController.list);
router.get('/:id', UsersController.getOne);
router.post('/',   validate(createUserSchema), UsersController.create);
router.patch('/:id', validate(updateUserSchema), UsersController.update);
router.delete('/:id', UsersController.remove);

module.exports = router;

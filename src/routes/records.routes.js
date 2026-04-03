const express = require('express');
const router = express.Router();
const RecordsController = require('../controllers/records.controller');
const { authenticate, requireRole } = require('../middleware/auth');
const {
  validate,
  createRecordSchema,
  updateRecordSchema,
  recordQuerySchema
} = require('../middleware/validate');

router.use(authenticate);

// All authenticated users can read
router.get('/',    validate(recordQuerySchema, 'query'), RecordsController.list);
router.get('/:id', RecordsController.getOne);

// Analyst and admin can create/update
router.post('/',
  requireRole('analyst'),
  validate(createRecordSchema),
  RecordsController.create
);

router.patch('/:id',
  requireRole('analyst'),
  validate(updateRecordSchema),
  RecordsController.update
);

// Only admin can delete
router.delete('/:id',
  requireRole('admin'),
  RecordsController.remove
);

module.exports = router;

const express = require('express');
const tripController = require('../controllers/tripController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateRequest');
const {
  tripIdParamSchema,
  createTripSchema,
  generateTripSchema,
  updateTripSchema,
  tripQuerySchema,
} = require('../schemas/tripSchemas');

const router = express.Router();

router.use(authMiddleware);

router.get('/', validateRequest(tripQuerySchema, 'query'), tripController.list);
router.post('/', validateRequest(createTripSchema), tripController.create);
router.post('/generate', validateRequest(generateTripSchema), tripController.generate);
router.get('/:id', validateRequest(tripIdParamSchema, 'params'), tripController.getById);
router.patch(
  '/:id',
  validateRequest(tripIdParamSchema, 'params'),
  validateRequest(updateTripSchema),
  tripController.update
);
router.delete('/:id', validateRequest(tripIdParamSchema, 'params'), tripController.remove);

module.exports = router;
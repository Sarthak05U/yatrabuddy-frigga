const express = require('express');
const authController = require('../controllers/authController');
const { validateRequest } = require('../middleware/validateRequest');
const { authMiddleware } = require('../middleware/authMiddleware');
const { registerSchema, loginSchema } = require('../schemas/authSchemas');

const router = express.Router();

router.post('/register', validateRequest(registerSchema), authController.register);
router.post('/login', validateRequest(loginSchema), authController.login);
router.get('/me', authMiddleware, authController.me);

module.exports = router;
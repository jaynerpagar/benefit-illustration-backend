import { Router } from 'express';
import { login, register } from '../src/controllers/authController.js';
import { listPolicies, getPolicyById } from '../src/controllers/policyController.js';
import { calculateIllustration } from '../src/controllers/calculateController.js';
import { getProfile } from '../src/controllers/profileController.js';
import authenticate from '../src/middlewares/auth.js';
import { cacheResponse } from '../src/middlewares/cache.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

router.post('/auth/register', register);
router.post('/auth/login', login);
router.get('/profile', authenticate, getProfile);

router.get('/policies', cacheResponse(300), listPolicies);
router.get('/policies/:id', getPolicyById);
router.post('/calculate', calculateIllustration);

export default router;

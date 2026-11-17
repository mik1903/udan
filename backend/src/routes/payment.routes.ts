import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller';
import { authenticate, optionalAuthenticate } from '../middlewares/auth';

const router = Router();

// Endpoint called by Android background notification listener (can be called with or without bearer token)
router.post('/listener-sync', optionalAuthenticate, PaymentController.syncFromAndroidListener);

// Testing & manual verification
router.post('/simulate', authenticate, PaymentController.simulateIncomingPayment);
router.get('/logs', authenticate, PaymentController.listLogs);
router.post('/manual-match', authenticate, PaymentController.manualMatch);

export default router;

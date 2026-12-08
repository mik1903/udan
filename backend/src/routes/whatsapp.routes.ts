import { Router } from 'express';
import { WhatsAppController } from '../controllers/whatsapp.controller';
import { authenticate, requireRole } from '../middlewares/auth';

const router = Router();

router.use(authenticate);

// Connection & settings (Owner / Admin can manage linking & rules; all authenticated can read status/trigger transactional events)
router.get('/status', WhatsAppController.getStatus);
router.post('/connect', requireRole('OWNER', 'ADMIN'), WhatsAppController.startConnect);
router.post('/disconnect', requireRole('OWNER', 'ADMIN'), WhatsAppController.disconnect);
router.put('/settings', requireRole('OWNER', 'ADMIN'), WhatsAppController.updateSettings);
router.post('/test', requireRole('OWNER', 'ADMIN'), WhatsAppController.sendTest);
router.get('/logs', WhatsAppController.getLogs);
router.post('/logs/:id/retry', requireRole('OWNER', 'ADMIN'), WhatsAppController.retryLog);

// Automation triggers
router.post('/trigger/invoice', WhatsAppController.triggerInvoice);
router.post('/trigger/low-stock', WhatsAppController.triggerLowStock);
router.post('/trigger/z-report', WhatsAppController.triggerZReport);
router.post('/trigger/hold-reminder', WhatsAppController.triggerHoldReminder);

export default router;

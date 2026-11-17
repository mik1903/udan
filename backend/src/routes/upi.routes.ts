import { Router } from 'express';
import { UpiController } from '../controllers/upi.controller';
import { authenticate, requireRole } from '../middlewares/auth';

const router = Router();

router.get('/', authenticate, UpiController.listAccounts);
router.post('/', authenticate, requireRole('OWNER'), UpiController.createAccount);
router.put('/:id', authenticate, requireRole('OWNER'), UpiController.updateAccount);
router.delete('/:id', authenticate, requireRole('OWNER'), UpiController.deleteAccount);
router.post('/reset/:id', authenticate, requireRole('OWNER', 'MANAGER'), UpiController.resetDailyTotals);

export default router;

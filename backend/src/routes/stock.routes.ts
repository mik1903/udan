import { Router } from 'express';
import { StockController } from '../controllers/stock.controller';
import { authenticate, requireRole } from '../middlewares/auth';

const router = Router();

router.post('/restock', authenticate, requireRole('OWNER', 'MANAGER'), StockController.restock);
router.post('/adjust', authenticate, requireRole('OWNER', 'MANAGER'), StockController.adjustStock);
router.get('/logs', authenticate, StockController.getLogs);
router.get('/low-stock', authenticate, StockController.getLowStockAlerts);

export default router;

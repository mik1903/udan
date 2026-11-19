import { Router } from 'express';
import { OrderController } from '../controllers/order.controller';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.post('/', authenticate, OrderController.createOrder);
router.get('/', authenticate, OrderController.listOrders);
router.get('/:id', authenticate, OrderController.getOrderById);
router.post('/:id/hold', authenticate, OrderController.holdOrder);
router.post('/:id/cancel', authenticate, OrderController.cancelOrder);
router.post('/:id/delete', authenticate, OrderController.deleteOrder);
router.post('/:id/restore', authenticate, OrderController.restoreOrder);

export default router;

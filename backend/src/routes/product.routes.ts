import { Router } from 'express';
import { ProductController } from '../controllers/product.controller';
import { authenticate, requireRole } from '../middlewares/auth';

const router = Router();

router.get('/', authenticate, ProductController.listProducts);
router.get('/barcode/:barcode', authenticate, ProductController.getByBarcode);
router.post('/', authenticate, requireRole('OWNER', 'MANAGER'), ProductController.createProduct);
router.put('/:id', authenticate, requireRole('OWNER', 'MANAGER'), ProductController.updateProduct);
router.delete('/:id', authenticate, requireRole('OWNER', 'MANAGER'), ProductController.deleteProduct);

export default router;

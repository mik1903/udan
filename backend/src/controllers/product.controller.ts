import { Response } from 'express';
import { prisma } from '../prisma';
import { AuthRequest } from '../middlewares/auth';
import { RealtimeEvents } from '../websocket/socketServer';

export class ProductController {
  public static async listProducts(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { search, category, lowStockOnly } = req.query;

      const where: any = { orgId, isActive: true };

      if (category && typeof category === 'string') {
        where.category = category;
      }

      if (search && typeof search === 'string') {
        where.OR = [
          { name: { contains: search } },
          { sku: { contains: search } },
          { barcode: { contains: search } },
        ];
      }

      let products = await prisma.product.findMany({
        where,
        orderBy: { name: 'asc' },
      });

      if (lowStockOnly === 'true') {
        products = products.filter((p) => p.currentStock <= p.lowStockThreshold);
      }

      return res.json({ products });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getByBarcode(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { barcode } = req.params;

      const product = await prisma.product.findFirst({
        where: {
          orgId,
          isActive: true,
          OR: [{ barcode }, { sku: barcode }],
        },
      });

      if (!product) {
        return res.status(404).json({ error: 'Product not found with this barcode/SKU' });
      }

      return res.json({ product });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async createProduct(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const {
        name,
        sku,
        barcode,
        category,
        costPrice,
        sellingPrice,
        taxRate,
        unit,
        initialStock,
        lowStockThreshold,
        imageUrl,
      } = req.body;

      if (!name || costPrice === undefined || sellingPrice === undefined) {
        return res.status(400).json({ error: 'Name, costPrice, and sellingPrice are required' });
      }

      const product = await prisma.$transaction(async (tx) => {
        const prod = await tx.product.create({
          data: {
            orgId,
            name,
            sku: sku || null,
            barcode: barcode || null,
            category: category || 'General',
            costPrice: parseFloat(costPrice),
            sellingPrice: parseFloat(sellingPrice),
            taxRate: taxRate !== undefined ? parseFloat(taxRate) : 0.0,
            unit: unit || 'PCS',
            currentStock: initialStock !== undefined ? parseFloat(initialStock) : 0.0,
            lowStockThreshold: lowStockThreshold !== undefined ? parseFloat(lowStockThreshold) : 5.0,
            imageUrl: imageUrl || null,
          },
        });

        if (initialStock && parseFloat(initialStock) > 0) {
          await tx.stockLog.create({
            data: {
              orgId,
              productId: prod.id,
              changeType: 'INITIAL',
              quantityChanged: parseFloat(initialStock),
              remainingStock: parseFloat(initialStock),
              notes: 'Initial stock on creation',
            },
          });
        }

        return prod;
      });

      RealtimeEvents.notifyStockUpdated(orgId, {
        productId: product.id,
        currentStock: product.currentStock,
        changeType: 'CREATE',
      });

      return res.status(201).json({ message: 'Product created successfully', product });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async updateProduct(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;
      const {
        name,
        sku,
        barcode,
        category,
        costPrice,
        sellingPrice,
        taxRate,
        unit,
        currentStock,
        lowStockThreshold,
        imageUrl,
      } = req.body;

      const existing = await prisma.product.findFirst({
        where: { id, orgId },
      });
      if (!existing) {
        return res.status(404).json({ error: 'Product not found' });
      }

      const newStockVal = currentStock !== undefined ? parseFloat(currentStock) : existing.currentStock;
      const stockDiff = newStockVal - existing.currentStock;

      const updated = await prisma.$transaction(async (tx) => {
        const prod = await tx.product.update({
          where: { id },
          data: {
            name: name ?? existing.name,
            sku: sku !== undefined ? sku : existing.sku,
            barcode: barcode !== undefined ? barcode : existing.barcode,
            category: category ?? existing.category,
            costPrice: costPrice !== undefined ? parseFloat(costPrice) : existing.costPrice,
            sellingPrice: sellingPrice !== undefined ? parseFloat(sellingPrice) : existing.sellingPrice,
            taxRate: taxRate !== undefined ? parseFloat(taxRate) : existing.taxRate,
            unit: unit ?? existing.unit,
            currentStock: newStockVal,
            lowStockThreshold:
              lowStockThreshold !== undefined ? parseFloat(lowStockThreshold) : existing.lowStockThreshold,
            imageUrl: imageUrl !== undefined ? imageUrl : existing.imageUrl,
          },
        });

        if (currentStock !== undefined && stockDiff !== 0) {
          await tx.stockLog.create({
            data: {
              orgId,
              productId: id,
              changeType: 'ADJUSTMENT',
              quantityChanged: stockDiff,
              remainingStock: newStockVal,
              notes: `Manual stock edit (${stockDiff >= 0 ? '+' : ''}${stockDiff})`,
            },
          });
        }

        return prod;
      });

      RealtimeEvents.notifyStockUpdated(orgId, {
        productId: id,
        currentStock: updated.currentStock,
        changeType: 'UPDATE',
      });

      return res.json({ message: 'Product updated successfully', product: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async deleteProduct(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { id } = req.params;

      const existing = await prisma.product.findFirst({ where: { id, orgId } });
      if (!existing) {
        return res.status(404).json({ error: 'Product not found' });
      }

      await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });

      RealtimeEvents.notifyStockUpdated(orgId, {
        productId: id,
        currentStock: 0,
        changeType: 'DELETE',
      });

      return res.json({ message: 'Product archived successfully' });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}

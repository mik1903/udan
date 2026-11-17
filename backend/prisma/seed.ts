import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding initial demo data...');

  // 1. Create Organization
  const org = await prisma.organization.create({
    data: {
      name: 'Udan Supermarket & Retail',
      phone: '9876543210',
      address: 'Shop 14, Main Market, MG Road, Pune, Maharashtra',
      gstNumber: '27AAAAA0000A1Z5',
      currency: 'INR',
    },
  });

  // 2. Create Users
  const passwordHash = await bcrypt.hash('password123', 10);

  const owner = await prisma.user.create({
    data: {
      orgId: org.id,
      name: 'Mihir Sharma (Owner)',
      phone: '9876543210',
      passwordHash,
      role: 'OWNER',
    },
  });

  const cashier = await prisma.user.create({
    data: {
      orgId: org.id,
      name: 'Rohan Cashier',
      phone: '9876543211',
      passwordHash,
      role: 'CASHIER',
    },
  });

  // 3. Create UPI Accounts (Demonstrating the manual selection & ₹50,000 threshold)
  const upi1 = await prisma.upiAccount.create({
    data: {
      orgId: org.id,
      upiId: 'udan.store@icici',
      payeeName: 'Udan Supermarket',
      bankName: 'ICICI Bank',
      dailyCap: 50000.0,
      currentDayReceived: 14500.0,
      isDefault: true,
    },
  });

  const upi2 = await prisma.upiAccount.create({
    data: {
      orgId: org.id,
      upiId: 'udan.secondary@hdfcbank',
      payeeName: 'Udan Supermarket',
      bankName: 'HDFC Bank',
      dailyCap: 50000.0,
      currentDayReceived: 0.0,
      isDefault: false,
    },
  });

  // 4. Create Products
  const productsData = [
    {
      name: 'India Gate Basmati Rice 5kg',
      sku: 'RICE-01',
      barcode: '890103000001',
      category: 'Grains & Staples',
      costPrice: 380.0,
      sellingPrice: 450.0,
      taxRate: 5.0,
      unit: 'PACK',
      currentStock: 25.0,
      lowStockThreshold: 5.0,
    },
    {
      name: 'Fortune Sunflower Oil 1L',
      sku: 'OIL-01',
      barcode: '890103000002',
      category: 'Oils & Ghee',
      costPrice: 135.0,
      sellingPrice: 160.0,
      taxRate: 5.0,
      unit: 'LTR',
      currentStock: 40.0,
      lowStockThreshold: 8.0,
    },
    {
      name: 'Tata Tea Gold 500g',
      sku: 'TEA-01',
      barcode: '890103000003',
      category: 'Beverages',
      costPrice: 230.0,
      sellingPrice: 280.0,
      taxRate: 5.0,
      unit: 'PACK',
      currentStock: 18.0,
      lowStockThreshold: 5.0,
    },
    {
      name: 'Maggi 2-Minute Noodles 4-Pack',
      sku: 'MAGGI-01',
      barcode: '890103000004',
      category: 'Packaged Food',
      costPrice: 48.0,
      sellingPrice: 60.0,
      taxRate: 12.0,
      unit: 'PACK',
      currentStock: 50.0,
      lowStockThreshold: 10.0,
    },
    {
      name: 'Cadbury Dairy Milk Silk 60g',
      sku: 'CHOC-01',
      barcode: '890103000005',
      category: 'Confectionery',
      costPrice: 68.0,
      sellingPrice: 85.0,
      taxRate: 18.0,
      unit: 'PCS',
      currentStock: 35.0,
      lowStockThreshold: 6.0,
    },
    {
      name: 'Amul Butter 500g',
      sku: 'DAIRY-01',
      barcode: '890103000006',
      category: 'Dairy',
      costPrice: 235.0,
      sellingPrice: 275.0,
      taxRate: 12.0,
      unit: 'PACK',
      currentStock: 12.0,
      lowStockThreshold: 4.0,
    },
  ];

  for (const p of productsData) {
    const prod = await prisma.product.create({
      data: {
        orgId: org.id,
        ...p,
      },
    });

    await prisma.stockLog.create({
      data: {
        orgId: org.id,
        productId: prod.id,
        changeType: 'INITIAL',
        quantityChanged: prod.currentStock,
        remainingStock: prod.currentStock,
        notes: 'Initial opening stock',
      },
    });
  }

  console.log('Seeding completed successfully!');
  console.log(`Demo Owner Login: phone: 9876543210, password: password123`);
  console.log(`Demo Cashier Login: phone: 9876543211, password: password123`);
  console.log(`Org ID: ${org.id}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

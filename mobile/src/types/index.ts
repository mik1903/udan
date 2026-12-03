export interface User {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: 'OWNER' | 'MANAGER' | 'CASHIER';
  avatarUrl?: string;
}

export interface Organization {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  hasGst?: boolean;
  gstNumber?: string;
  currency: string;
  orgImage?: string;
  legalName?: string;
  constitution?: string;
  owners?: string[];
  featureDefaults?: {
    barcodeScannerEnabled?: boolean;
    numpadPosEnabled?: boolean;
  };
}

export interface BusinessSuggestion {
  category: string;
  title: string;
  detail: string;
  automation: string;
  impact: string;
  tone: 'amber' | 'green' | 'blue';
}

export interface BusinessSuggestionContext {
  period: string;
  revenue: number;
  orderCount: number;
  stock: Array<{ name: string; stock: number; threshold: number; cost: number; price: number }>;
  topSellers: Array<{ name: string; units: number; revenue: number }>;
  slowMovers: Array<{ name: string; stock: number; cost: number }>;
  thinMargins: Array<{ name: string; margin: number }>;
}

export interface UpiAccount {
  id: string;
  upiId: string;
  payeeName: string;
  bankName?: string;
  dailyCap: number;
  currentDayReceived: number;
  remaining: number;
  percentUsed: number;
  isThresholdReached: boolean;
  isActive: boolean;
  isDefault: boolean;
}

export interface Product {
  id: string;
  name: string;
  sku?: string;
  barcode?: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  taxRate: number;
  unit: string;
  currentStock: number;
  maxStock?: number;
  lowStockThreshold: number;
  imageUrl?: string;
  isActive: boolean;
}

export interface OrderItem {
  id?: string;
  productId?: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  totalPrice: number;
  taxableAmount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
  customPrice?: number;
}

export interface ParkedCart {
  id: string;
  name: string;
  customerNote?: string;
  customerName?: string;
  customerPhone?: string;
  customerGst?: string;
  customerTradeName?: string;
  customerAddress?: string;
  items: CartItem[];
  discount: string;
  discountType: 'FIXED' | 'PERCENT';
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  subtotal: number;
  taxAmount: number;
  discount: number;
  totalAmount: number;
  paymentMode: 'CASH' | 'UPI' | 'SPLIT';
  cashAmount?: number;
  upiAmount?: number;
  paymentStatus: 'PENDING' | 'PAID' | 'HOLD' | 'CANCELLED' | 'DELETED';
  assignedUpiId?: string;
  assignedUpi?: UpiAccount;
  dynamicUpiUri?: string;
  paymentReference?: string;
  holdNote?: string;
  customerPhone?: string;
  customerName?: string;
  customerGst?: string;
  customerTradeName?: string;
  customerAddress?: string;
  taxableSubtotal?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  isInterState?: boolean;
  placeOfSupply?: string;
  gstSlabSummaries?: Array<{
    taxRate: number;
    taxableAmount: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalTax: number;
  }>;
  createdAt: string;
  paidAt?: string;
  deletedAt?: string;
  items: OrderItem[];
  createdBy?: { id: string; name: string };
}

export interface PaymentLog {
  id: string;
  amount: number;
  utr?: string;
  senderName?: string;
  receiverUpi?: string;
  rawNotification?: string;
  source: string;
  isMatched: boolean;
  createdAt: string;
  order?: { orderNumber: string; totalAmount: number };
}

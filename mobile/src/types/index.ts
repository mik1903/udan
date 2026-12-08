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
    contactEmail?: string;
    barcodeScannerEnabled?: boolean;
    numpadPosEnabled?: boolean;
    messageTemplates?: MessageTemplatesConfig;
    homeCard?: HomeCardConfig;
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

export interface WhatsAppAutomationStatus {
  orgId: string;
  status: 'DISCONNECTED' | 'PAIRING' | 'CONNECTED';
  phoneNumber?: string | null;
  pushName?: string | null;
  ownerWhatsappPhone?: string | null;
  autoInvoiceOnPaid: boolean;
  autoLowStockAlert: boolean;
  autoZReportDaily: boolean;
  autoHoldOrderReminder: boolean;
  holdReminderHours: number;
  dailyReportTime: string;
  lastConnectedAt?: string | null;
  lastError?: string | null;
  qrCode?: string | null;
  pairingCode?: string | null;
}

export interface WhatsAppMessageLogItem {
  id: string;
  orgId: string;
  triggerType: 'INVOICE' | 'LOW_STOCK' | 'Z_REPORT' | 'HOLD_REMINDER' | 'TEST' | string;
  recipient: string;
  message: string;
  referenceId?: string | null;
  status: 'QUEUED' | 'SENT' | 'FAILED' | string;
  error?: string | null;
  sentAt?: string | null;
  createdAt: string;
}

export interface SmsAutomationConfig {
  enabled: boolean;
  ownerSmsPhone: string;
  autoInvoiceOnPaid: boolean;
  autoLowStockAlert: boolean;
  autoZReportDaily: boolean;
  autoHoldOrderReminder: boolean;
  planName: string;
  planType: 'DAILY' | 'PACK';
  planLimit: number;
  lowSmsThreshold: number;
  sentCountToday: number;
  sentCountPack: number;
  manualUsedOffset: number;
  lastResetDate: string;
  pausedForDate?: string | null;
  lowAlertDismissedDate?: string | null;
}

export interface SmsQuotaSnapshot {
  planName: string;
  planType: 'DAILY' | 'PACK';
  limit: number;
  used: number;
  remaining: number;
  lowThreshold: number;
  isLow: boolean;
  isExhausted: boolean;
  isPausedToday: boolean;
  isLowAlertDismissedToday: boolean;
  percentUsed: number;
}

export interface SmsMessageLogItem {
  id: string;
  triggerType: 'INVOICE' | 'LOW_STOCK' | 'Z_REPORT' | 'HOLD_REMINDER' | 'TEST';
  recipient: string;
  message: string;
  referenceId?: string;
  status: 'SENT' | 'FAILED';
  parts?: number;
  error?: string;
  createdAt: string;
}

export interface MessageTemplatesConfig {
  whatsappInvoiceTemplate: string;
  smsInvoiceTemplate: string;
  holdReminderTemplate: string;
  updatedAt?: string;
}

export type HomeCardThemeId = 'obsidian' | 'emerald' | 'indigo' | 'saffron' | 'pearl';
export type HomeCardLayoutId = 'classic' | 'minimal' | 'split' | 'executive';
export type HomeCardAccentStyle = 'arc' | 'orb' | 'grid' | 'none';
export type HomeCardCornerStyle = 'sharp' | 'rounded' | 'soft';
export type HomeCardTextAlign = 'left' | 'center' | 'right';
export type HomeCardTextPosition = 'top' | 'center' | 'bottom';
export type HomeCardHeaderPosition = 'top' | 'bottom';
export type HomeCardTextScale = 'compact' | 'regular' | 'large';

export type CardElementId = 'name' | 'tag' | 'contact' | 'phone' | 'email' | 'logo';
export interface CardElementPlacement { x: number; y: number; scale: number }
export interface HomeCardConfig {
  templateId?: string;
  templateArtwork?: string;
  elementPlacements?: Partial<Record<CardElementId, CardElementPlacement>>;
  logoCrop?: { zoom: number; x: number; y: number };
  logoBackground?: 'transparent' | 'white';
  themeId: HomeCardThemeId;
  layout?: HomeCardLayoutId;
  accentStyle?: HomeCardAccentStyle;
  cornerStyle?: HomeCardCornerStyle;
  cardDensity?: 'compact' | 'standard' | 'tall';
  textAlign?: HomeCardTextAlign;
  textPosition?: HomeCardTextPosition;
  headerPosition?: HomeCardHeaderPosition;
  textScale?: HomeCardTextScale;
  customBgColor?: string;
  customTextColor?: string;
  customAccentColor?: string;
  displayName?: string;
  badgeText?: string;
  tagline?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  footerNote?: string;
  showStockValueOnHome: boolean;
  showPhone: boolean;
  showEmail?: boolean;
  showAddress: boolean;
  showGst: boolean;
  showLogo: boolean;
  showNeonArc: boolean;
  updatedAt?: string;
}

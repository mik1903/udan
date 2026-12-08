import React, { useState, useMemo, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import { Product, UpiAccount } from '../types';
import {
  CloseIcon,
  BanknoteIcon,
  QrCodeIcon,
  SplitIcon,
  ArrowRightIcon,
  ClockIcon,
  AlertIcon,
  ReceiptIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  WhatsAppIcon,
  UserIcon,
} from './Icons';
import { CustomSpinner } from './CustomSpinner';
import { Colors, Radius } from '../theme/colors';
import { useResponsive } from '../hooks/useResponsive';
import { formatQuantityWithUnit } from '../utils/unitHelper';
import { GstCalculationService } from '../services/gstCalculationService';
import { WhatsAppService, CustomerContact } from '../services/whatsappService';
import { SmsAutomationService } from '../services/smsAutomationService';
// [DISABLED] Automatic WhatsApp backend disabled in favor of Android SIM SMS
// import { WhatsAppAutomationService } from '../services/whatsappAutomationService';

interface CartItem {
  product: Product;
  quantity: number;
}

interface CheckoutModalProps {
  visible: boolean;
  isDarkMode?: boolean;
  grandTotal: number;
  cart?: CartItem[];
  subtotal?: number;
  taxAmount?: number;
  discountVal?: number;
  discount?: string | number;
  discountType?: 'FIXED' | 'PERCENT';
  organization?: any;
  cartName?: string;
  customerAddress?: string;
  paymentMode: 'CASH' | 'UPI' | 'SPLIT';
  onSetPaymentMode: (mode: 'CASH' | 'UPI' | 'SPLIT') => void;
  splitCashAmount: string;
  onSetSplitCashAmount: (amt: string) => void;
  upiAccounts: UpiAccount[];
  selectedUpiId: string;
  onSelectUpiId: (id: string) => void;
  isProcessing: boolean;
  onConfirmPayment: (putOnHold?: boolean) => void;
  onClose: () => void;
  isGstStore?: boolean;
  customerName?: string;
  customerPhone?: string;
  customerGst?: string;
  customerTradeName?: string;
  onSetCustomerPhone?: (phone: string, name?: string) => void;
}

export function CheckoutModal({
  visible,
  isDarkMode = false,
  grandTotal,
  cart,
  subtotal,
  taxAmount,
  discountVal,
  discount,
  discountType,
  organization,
  cartName,
  customerAddress,
  paymentMode,
  onSetPaymentMode,
  splitCashAmount,
  onSetSplitCashAmount,
  upiAccounts,
  selectedUpiId,
  onSelectUpiId,
  isProcessing,
  onConfirmPayment,
  onClose,
  isGstStore,
  customerName,
  customerPhone,
  customerGst,
  customerTradeName,
  onSetCustomerPhone,
}: CheckoutModalProps) {
  const isDark = !!isDarkMode;
  const { width } = useResponsive();
  const isWide = width >= 640;
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const [isBillExpanded, setIsBillExpanded] = useState<boolean>(true);
  const [recentCustomers, setRecentCustomers] = useState<CustomerContact[]>([]);

  useEffect(() => {
    if (visible) {
      WhatsAppService.loadCustomers()
        .then((list) => setRecentCustomers(list.slice(0, 5)))
        .catch(() => {});
    }
  }, [visible]);

  const cleanPhone = (customerPhone || '').replace(/\D/g, '').replace(/^91(\d{10})$/, '$1');
  const isPhoneValid = cleanPhone.length >= 10;
  const isAutoSmsReady = SmsAutomationService.isAutoInvoiceReady();

  const cashNum = parseFloat(splitCashAmount) || 0;
  const cashVal = Math.min(grandTotal, Math.max(0, cashNum));
  const upiVal = Math.max(0, grandTotal - cashVal);

  const itemsList = cart || [];
  const gstCalculation = GstCalculationService.calculateGst({
    items: itemsList.map((it) => ({
      productId: it.product.id,
      productName: it.product.name,
      quantity: it.quantity,
      unitPrice: it.product.sellingPrice,
      taxRate: it.product.taxRate || 0,
    })),
    discount,
    discountType,
    storeGstin: organization?.gstNumber,
    storeState: organization?.address || organization?.state,
    customerGstin: customerGst,
    isGstStore,
  });

  const computedSubtotal = subtotal !== undefined ? subtotal : gstCalculation.taxableSubtotal;
  const computedTax = taxAmount !== undefined ? taxAmount : gstCalculation.totalGst;
  const effectiveDiscountVal = discountVal !== undefined ? discountVal : gstCalculation.totalDiscount;
  const isInterState = gstCalculation.isInterState;
  const cgstAmount = isInterState ? 0 : gstCalculation.totalCgst;
  const sgstAmount = isInterState ? 0 : gstCalculation.totalSgst;
  const igstAmount = isInterState ? gstCalculation.totalIgst : 0;
  const storeGst = organization?.gstNumber || '';
  const totalItemCount = itemsList.reduce((sum, it) => sum + it.quantity, 0);

  // Current formatted date/time for the receipt
  const receiptDateStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const receiptTimeStr = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Modal visible={visible} animationType={isWide ? 'fade' : 'slide'} transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, isWide && styles.backdropCentered]}>
        <TouchableOpacity style={styles.dismissOverlay} onPress={onClose} activeOpacity={1} />

        <View style={[styles.sheetContent, isWide && styles.sheetContentCentered]}>
          {/* Top Handle */}
          <View style={styles.handleContainer}>
            <View style={styles.handleBar} />
          </View>

          {/* Header */}
          <View style={styles.sheetHeader}>
            <View>
              <Text style={styles.sheetTitle}>Select Payment Tender</Text>
              <Text style={styles.sheetSub}>Choose settlement mode for customer bill</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <CloseIcon size={18} color={Colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
            {/* Amount Banner in Obsidian/Onyx */}
            <View style={styles.amountCard}>
              <Text style={styles.amountLabel}>TOTAL BILL DUE</Text>
              <Text style={styles.amountNumber}>₹{grandTotal.toFixed(2)}</Text>
            </View>

            {/* ===================== COMPLETE BILL & TAX INVOICE PREVIEW CARD ===================== */}
            <View style={styles.billReceiptCard}>
              {/* Receipt Top Header with Store & Tax Invoice Type */}
              <TouchableOpacity
                style={styles.billHeaderBar}
                onPress={() => setIsBillExpanded(!isBillExpanded)}
                activeOpacity={0.85}
              >
                <View style={styles.billHeaderLeft}>
                  <ReceiptIcon size={16} color={isDark ? "#FFFFFF" : "#0F172A"} strokeWidth={2.2} />
                  <Text style={styles.billHeaderTitle}>COMPLETE BILL PREVIEW</Text>
                  <View style={styles.billItemCountBadge}>
                    <Text style={styles.billItemCountText}>
                      {itemsList.length} {itemsList.length === 1 ? 'item' : 'items'}
                    </Text>
                  </View>
                </View>

                <View style={styles.billHeaderRight}>
                  <Text style={styles.billToggleText}>
                    {isBillExpanded ? 'Collapse' : 'Show Details'}
                  </Text>
                  {isBillExpanded ? (
                    <ChevronUpIcon size={16} color="#64748B" />
                  ) : (
                    <ChevronDownIcon size={16} color="#64748B" />
                  )}
                </View>
              </TouchableOpacity>

              {isBillExpanded && (
                <View style={styles.billReceiptBody}>
                  {/* Store Brand & Invoice Metadata */}
                  <View style={styles.billStoreHeader}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.billStoreName}>
                        {(organization?.businessName || organization?.name || 'UDAN STORE').toUpperCase()}
                      </Text>
                      {organization?.address ? (
                        <Text style={styles.billStoreSub} numberOfLines={1}>
                          📍 {organization.address}
                        </Text>
                      ) : null}
                      {organization?.phone ? (
                        <Text style={styles.billStoreSub}>
                          📞 +91 {organization.phone.replace(/^91/, '')}
                        </Text>
                      ) : null}
                      {isGstStore && storeGst && storeGst !== 'Not Registered' ? (
                        <Text style={styles.billStoreGst}>
                          STORE GSTIN: <Text style={{ fontWeight: '800' }}>{storeGst}</Text>
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.billTypeBadgeCol}>
                      <View
                        style={[
                          styles.invoiceTypePill,
                          customerGst
                            ? styles.invoiceTypePillB2B
                            : isGstStore
                            ? styles.invoiceTypePillTax
                            : styles.invoiceTypePillRetail,
                        ]}
                      >
                        <Text
                          style={[
                            styles.invoiceTypePillText,
                            customerGst
                              ? styles.invoiceTypePillTextB2B
                              : isGstStore
                              ? styles.invoiceTypePillTextTax
                              : styles.invoiceTypePillTextRetail,
                          ]}
                        >
                          {customerGst ? 'B2B TAX INVOICE' : isGstStore ? 'TAX INVOICE' : 'RETAIL BILL'}
                        </Text>
                      </View>
                      <Text style={styles.billDateTimeText}>
                        {receiptDateStr} • {receiptTimeStr}
                      </Text>
                      {cartName ? (
                        <Text style={styles.billCartNameText}>{cartName}</Text>
                      ) : null}
                    </View>
                  </View>

                  {/* Dashed Cut Line */}
                  <View style={styles.dashedDivider} />

                  {/* Customer / Billed To Section */}
                  {customerGst ? (
                    <View style={styles.b2bCustomerSection}>
                      <View style={styles.b2bCustomerHeaderRow}>
                        <Text style={styles.b2bSectionLabel}>BILLED TO (BUYER DETAILS)</Text>
                        <View style={styles.verifiedBadge}>
                          <CheckCircleIcon size={12} color="#059669" />
                          <Text style={styles.verifiedBadgeText}>GST VERIFIED</Text>
                        </View>
                      </View>

                      <Text style={styles.b2bTradeName}>
                        {customerTradeName || 'GST Customer'}
                      </Text>
                      <Text style={styles.b2bGstin}>
                        GSTIN: <Text style={styles.b2bGstinBold}>{customerGst}</Text>
                      </Text>

                      {(customerName || customerPhone) && (
                        <Text style={styles.b2bContactText}>
                          {customerName ? `👤 ${customerName}` : ''}
                          {customerName && customerPhone ? '  •  ' : ''}
                          {customerPhone ? `📞 +91 ${customerPhone.replace(/^91/, '')}` : ''}
                        </Text>
                      )}

                      {customerAddress ? (
                        <Text style={styles.b2bAddressText} numberOfLines={2}>
                          📍 {customerAddress}
                        </Text>
                      ) : null}
                    </View>
                  ) : customerName || customerPhone ? (
                    <View style={styles.retailCustomerSection}>
                      <Text style={styles.b2bSectionLabel}>CUSTOMER</Text>
                      <Text style={styles.retailCustomerName}>
                        👤 {customerName || 'Walk-in Customer'}
                        {customerPhone ? `  •  📞 +91 ${customerPhone.replace(/^91/, '')}` : ''}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.retailCustomerSection}>
                      <Text style={styles.retailCustomerNameMuted}>
                        👤 Walk-in Retail Customer (Over-the-counter)
                      </Text>
                    </View>
                  )}

                  {/* Dashed Cut Line */}
                  <View style={styles.dashedDivider} />

                  {/* Itemized Table Header */}
                  <View style={styles.itemTableHeaderRow}>
                    <Text style={[styles.itemTableHeadCol, styles.colItem]}>ITEM</Text>
                    <Text style={[styles.itemTableHeadCol, styles.colQty]}>QTY</Text>
                    <Text style={[styles.itemTableHeadCol, styles.colRate]}>RATE</Text>
                    {isGstStore && (
                      <Text style={[styles.itemTableHeadCol, styles.colTax]}>GST</Text>
                    )}
                    <Text style={[styles.itemTableHeadCol, styles.colAmount]}>AMOUNT</Text>
                  </View>

                  {/* Itemized Table Rows */}
                  {itemsList.length > 0 ? (
                    itemsList.map(({ product, quantity }, idx) => {
                      const itemTotal = product.sellingPrice * quantity;
                      return (
                        <View
                          key={product.id || idx}
                          style={[
                            styles.itemTableRow,
                            idx === itemsList.length - 1 && { borderBottomWidth: 0 },
                          ]}
                        >
                          <View style={styles.colItem}>
                            <Text style={styles.itemRowName} numberOfLines={2}>
                              {product.name}
                            </Text>
                            {product.sku ? (
                              <Text style={styles.itemRowSku}>SKU: {product.sku}</Text>
                            ) : null}
                          </View>

                          <View style={styles.colQty}>
                            <Text style={styles.itemRowQty}>
                              {formatQuantityWithUnit(quantity, product.unit)}
                            </Text>
                          </View>

                          <View style={styles.colRate}>
                            <Text style={styles.itemRowRate}>
                              ₹{product.sellingPrice.toFixed(0)}
                            </Text>
                          </View>

                          {isGstStore && (
                            <View style={styles.colTax}>
                              <Text style={styles.itemRowTax}>
                                {product.taxRate ? `${product.taxRate}%` : '0%'}
                              </Text>
                            </View>
                          )}

                          <View style={styles.colAmount}>
                            <Text style={styles.itemRowAmount}>
                              ₹{itemTotal.toFixed(2)}
                            </Text>
                          </View>
                        </View>
                      );
                    })
                  ) : (
                    <View style={styles.itemTableRow}>
                      <View style={styles.colItem}>
                        <Text style={styles.itemRowName}>Standard Bill Order</Text>
                      </View>
                      <View style={styles.colQty}>
                        <Text style={styles.itemRowQty}>1</Text>
                      </View>
                      <View style={styles.colRate}>
                        <Text style={styles.itemRowRate}>₹{grandTotal.toFixed(0)}</Text>
                      </View>
                      {isGstStore && (
                        <View style={styles.colTax}>
                          <Text style={styles.itemRowTax}>-</Text>
                        </View>
                      )}
                      <View style={styles.colAmount}>
                        <Text style={styles.itemRowAmount}>₹{grandTotal.toFixed(2)}</Text>
                      </View>
                    </View>
                  )}

                  {/* Dashed Cut Line */}
                  <View style={styles.dashedDivider} />

                  {/* Calculation Breakdown */}
                  <View style={styles.billTotalsSection}>
                    <View style={styles.billTotalRow}>
                      <Text style={styles.billTotalLabel}>
                        Items Subtotal ({totalItemCount} {totalItemCount === 1 ? 'unit' : 'units'})
                      </Text>
                      <Text style={styles.billTotalValue}>
                        ₹{computedSubtotal.toFixed(2)}
                      </Text>
                    </View>

                    {effectiveDiscountVal > 0 && (
                      <View style={styles.billTotalRow}>
                        <Text style={[styles.billTotalLabel, { color: '#059669' }]}>
                          Discount Applied {discountType === 'PERCENT' ? `(${discount}%)` : '(Flat)'}
                        </Text>
                        <Text style={[styles.billTotalValue, { color: '#059669', fontWeight: '700' }]}>
                          -₹{effectiveDiscountVal.toFixed(2)}
                        </Text>
                      </View>
                    )}

                    {isGstStore && computedTax > 0 ? (
                      <>
                        {isInterState ? (
                          <View style={styles.billTotalRow}>
                            <Text style={styles.billTotalLabel}>Integrated GST (IGST)</Text>
                            <Text style={styles.billTotalValue}>
                              ₹{igstAmount.toFixed(2)}
                            </Text>
                          </View>
                        ) : (
                          <>
                            <View style={styles.billTotalRow}>
                              <Text style={styles.billTotalLabel}>Central GST (CGST)</Text>
                              <Text style={styles.billTotalValue}>
                                ₹{cgstAmount.toFixed(2)}
                              </Text>
                            </View>
                            <View style={styles.billTotalRow}>
                              <Text style={styles.billTotalLabel}>State GST (SGST)</Text>
                              <Text style={styles.billTotalValue}>
                                ₹{sgstAmount.toFixed(2)}
                              </Text>
                            </View>
                          </>
                        )}
                        <View style={[styles.billTotalRow, { marginTop: 2 }]}>
                          <Text style={[styles.billTotalLabel, { fontWeight: '700', color: '#0F172A' }]}>Total GST</Text>
                          <Text style={[styles.billTotalValue, { fontWeight: '700', color: '#0F172A' }]}>
                            ₹{computedTax.toFixed(2)}
                          </Text>
                        </View>
                        {gstCalculation.slabSummaries.length > 1 && (
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 4 }}>
                            {gstCalculation.slabSummaries.map((slab) => (
                              <View key={slab.taxRate} style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                                <Text style={{ fontSize: 10, color: '#475569', fontWeight: '600' }}>
                                  {slab.taxRate}% Slab: Tax ₹{slab.totalTax.toFixed(2)} (Taxable ₹{slab.taxableAmount.toFixed(0)})
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </>
                    ) : null}

                    {/* Net Grand Total Highlight Row */}
                    <View style={styles.billGrandTotalRow}>
                      <View>
                        <Text style={styles.billGrandTotalLabel}>NET PAYABLE AMOUNT</Text>
                        <Text style={styles.billGrandTotalSub}>Inclusive of all taxes & discounts</Text>
                      </View>
                      <Text style={styles.billGrandTotalValue}>
                        ₹{grandTotal.toFixed(2)}
                      </Text>
                    </View>
                  </View>

                  {/* B2B Input Tax Credit Notice */}
                  {customerGst ? (
                    <View style={styles.itcNoticePill}>
                      <CheckCircleIcon size={13} color="#1D4ED8" />
                      <Text style={styles.itcNoticeText}>
                        Input Tax Credit (ITC) Eligible • B2B GSTR-1 Ready
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </View>

            {/* Customer Mobile Number for Automatic SIM SMS Invoice */}
            {onSetCustomerPhone && (
              <View style={styles.waPhoneCard}>
                <View style={styles.waPhoneHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <WhatsAppIcon size={14} color="#2563EB" />
                    <Text style={styles.waPhoneTitle}>CUSTOMER MOBILE (AUTO SMS BILL)</Text>
                  </View>
                  {isPhoneValid ? (
                    <View style={styles.waReadyBadge}>
                      <Text style={styles.waReadyBadgeText}>
                        {isAutoSmsReady ? '⚡ Auto-Sends SMS' : '✓ Saved'}
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.waOptionalText}>Optional</Text>
                  )}
                </View>

                <View style={[styles.waInputWrap, isPhoneValid && styles.waInputWrapActive]}>
                  <Text style={styles.waPrefix}>+91</Text>
                  <TextInput
                    style={styles.waInput}
                    placeholder="Enter 10-digit mobile for auto bill"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    keyboardType="phone-pad"
                    maxLength={13}
                    value={cleanPhone}
                    onChangeText={(txt) => {
                      const digits = txt.replace(/\D/g, '');
                      onSetCustomerPhone(digits);
                    }}
                  />
                  {cleanPhone.length > 0 && (
                    <TouchableOpacity
                      onPress={() => onSetCustomerPhone('')}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <CloseIcon size={14} color="#94A3B8" />
                    </TouchableOpacity>
                  )}
                </View>

                {recentCustomers.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginTop: 8 }}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    {recentCustomers.map((c) => {
                      const digits = c.phone.replace(/^91(\d{10})$/, '$1');
                      return (
                        <TouchableOpacity
                          key={c.phone}
                          style={styles.waRecentChip}
                          onPress={() => onSetCustomerPhone(digits, c.name)}
                          activeOpacity={0.75}
                        >
                          <UserIcon size={10} color="#059669" />
                          <Text style={styles.waRecentChipText}>
                            {c.name ? `${c.name} (${digits.slice(-4)})` : digits}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
              </View>
            )}

            {/* Tender Mode Segmented Control */}
            <Text style={styles.sectionLabel}>PAYMENT METHOD</Text>
            <View style={styles.modeGrid}>
              <TouchableOpacity
                style={[styles.modeCard, paymentMode === 'CASH' && styles.modeCardActive]}
                onPress={() => onSetPaymentMode('CASH')}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.modeIconCircle,
                    paymentMode === 'CASH' ? styles.modeIconActive : styles.modeIconInactive,
                  ]}
                >
                  <BanknoteIcon
                    size={18}
                    color={paymentMode === 'CASH' ? '#FFFFFF' : Colors.muted}
                  />
                </View>
                <Text
                  style={[
                    styles.modeTitle,
                    paymentMode === 'CASH' && styles.modeTitleActive,
                  ]}
                >
                  Cash
                </Text>
                <Text style={styles.modeSub}>Drawer cash</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modeCard, paymentMode === 'UPI' && styles.modeCardActive]}
                onPress={() => onSetPaymentMode('UPI')}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.modeIconCircle,
                    paymentMode === 'UPI' ? styles.modeIconActive : styles.modeIconInactive,
                  ]}
                >
                  <QrCodeIcon
                    size={18}
                    color={paymentMode === 'UPI' ? '#FFFFFF' : Colors.muted}
                  />
                </View>
                <Text
                  style={[
                    styles.modeTitle,
                    paymentMode === 'UPI' && styles.modeTitleActive,
                  ]}
                >
                  UPI QR
                </Text>
                <Text style={styles.modeSub}>Full digital</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modeCard, paymentMode === 'SPLIT' && styles.modeCardActive]}
                onPress={() => onSetPaymentMode('SPLIT')}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.modeIconCircle,
                    paymentMode === 'SPLIT' ? styles.modeIconSplitActive : styles.modeIconInactive,
                  ]}
                >
                  <SplitIcon
                    size={18}
                    color={paymentMode === 'SPLIT' ? '#FFFFFF' : Colors.muted}
                  />
                </View>
                <Text
                  style={[
                    styles.modeTitle,
                    paymentMode === 'SPLIT' && styles.modeTitleActive,
                  ]}
                >
                  Split
                </Text>
                <Text style={styles.modeSub}>Cash + UPI</Text>
              </TouchableOpacity>
            </View>

            {/* Split Breakdown Configuration Card */}
            {paymentMode === 'SPLIT' && (
              <View style={styles.splitCard}>
                <View style={styles.splitCardHeader}>
                  <Text style={styles.splitCardTitle}>SPLIT TENDER BREAKDOWN</Text>
                  <Text style={styles.splitTotalBanner}>Total: ₹{grandTotal.toFixed(2)}</Text>
                </View>

                {/* Cash Input & UPI Balance */}
                <View style={styles.splitInputRow}>
                  <View style={styles.splitInputField}>
                    <Text style={styles.splitFieldLabel}>CASH COLLECTED</Text>
                    <View style={styles.splitInputBox}>
                      <Text style={styles.rupeeSign}>₹</Text>
                      <TextInput
                        style={styles.splitTextInput}
                        value={splitCashAmount}
                        onChangeText={onSetSplitCashAmount}
                        placeholder="0"
                        placeholderTextColor="#94A3B8"
                        keyboardType="numeric"
                        selectTextOnFocus
                      />
                    </View>
                  </View>

                  <View style={styles.splitInputField}>
                    <Text style={styles.splitFieldLabel}>UPI QR AMOUNT</Text>
                    <View style={[styles.splitInputBox, styles.splitInputBoxDisabled]}>
                      <Text style={styles.rupeeSign}>₹</Text>
                      <Text style={styles.splitDisabledText}>{upiVal.toFixed(2)}</Text>
                    </View>
                  </View>
                </View>

                {/* Quick Split Ratio Chips */}
                <View style={styles.splitChipsRow}>
                  <TouchableOpacity
                    style={styles.splitChip}
                    onPress={() => onSetSplitCashAmount(Math.round(grandTotal / 2).toString())}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.splitChipText}>50% Split</Text>
                  </TouchableOpacity>

                  {[50, 100, 200, 500].filter((amt) => amt < grandTotal).map((amt) => (
                    <TouchableOpacity
                      key={amt}
                      style={styles.splitChip}
                      onPress={() => onSetSplitCashAmount(amt.toString())}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.splitChipText}>₹{amt} Cash</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Visual Summary Pill */}
                <View style={styles.splitSummaryPill}>
                  <Text style={styles.splitSummaryText}>
                    💵 Collect ₹{cashVal.toFixed(2)} in Cash • 📲 Generate ₹{upiVal.toFixed(2)} UPI QR
                  </Text>
                </View>
              </View>
            )}

            {/* Manual UPI Selector with Threshold Alert */}
            {(paymentMode === 'UPI' || paymentMode === 'SPLIT') && (
              <View style={styles.upiSection}>
                <View style={styles.upiHeaderRow}>
                  <Text style={styles.sectionLabel}>
                    {paymentMode === 'SPLIT'
                      ? `RECEIVING UPI (FOR ₹${upiVal.toFixed(2)})`
                      : 'RECEIVING UPI ACCOUNT'}
                  </Text>
                  <Text style={styles.upiTip}>Manual Selection</Text>
                </View>

                {upiAccounts.map((acc) => {
                  const isSelected = selectedUpiId === acc.id;
                  const isOverLimit = acc.currentDayReceived >= 50000;
                  const percentUsed = Math.min(
                    100,
                    Math.round((acc.currentDayReceived / acc.dailyCap) * 100)
                  );

                  return (
                    <TouchableOpacity
                      key={acc.id}
                      style={[
                        styles.upiAccountItem,
                        isSelected && styles.upiAccountItemSelected,
                        isOverLimit && styles.upiAccountItemWarning,
                      ]}
                      onPress={() => onSelectUpiId(acc.id)}
                      activeOpacity={0.85}
                    >
                      <View style={styles.upiLeft}>
                        <View style={styles.upiVpaRow}>
                          <Text style={styles.upiVpaText}>{acc.upiId}</Text>
                          {isOverLimit && (
                            <View style={styles.warningPill}>
                              <AlertIcon size={11} color={Colors.redText} />
                              <Text style={styles.warningPillText}>&gt; ₹50k LIMIT</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.upiBankName}>
                          {acc.payeeName} • {acc.bankName || 'Current Account'}
                        </Text>

                        {/* Threshold Bar */}
                        <View style={styles.miniBarBg}>
                          <View
                            style={[
                              styles.miniBarFill,
                              { width: `${percentUsed}%` },
                              isOverLimit && styles.miniBarFillWarning,
                            ]}
                          />
                        </View>
                        <Text style={styles.collectionText}>
                          Today: ₹{acc.currentDayReceived.toFixed(0)} / ₹{acc.dailyCap.toFixed(0)} ({percentUsed}%)
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.radioCircle,
                          isSelected && styles.radioCircleSelected,
                        ]}
                      >
                        {isSelected && <View style={styles.radioDot} />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {/* Actions */}
          <View style={styles.sheetFooter}>
            <TouchableOpacity
              style={[styles.primaryActionBtn, isProcessing && styles.btnDisabled]}
              onPress={() => onConfirmPayment(false)}
              disabled={isProcessing}
              activeOpacity={0.85}
            >
              {isProcessing ? (
                <CustomSpinner size={20} color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.primaryActionText}>
                    {paymentMode === 'CASH'
                      ? `Confirm Cash Payment (₹${grandTotal.toFixed(0)})`
                      : paymentMode === 'SPLIT'
                      ? `Collect ₹${cashVal.toFixed(0)} Cash & Gen ₹${upiVal.toFixed(0)} QR`
                      : 'Generate Dynamic UPI QR'}
                  </Text>
                  <ArrowRightIcon size={16} color={isDark ? "#0F1115" : "#FFFFFF"} strokeWidth={2.8} />
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.holdActionBtn}
              onPress={() => onConfirmPayment(true)}
              disabled={isProcessing}
              activeOpacity={0.85}
            >
              <ClockIcon size={16} color={isDark ? "#FFFFFF" : Colors.black} />
              <Text style={styles.holdActionText}>Put on Hold & Bill Next Customer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(isDark: boolean) {
  return StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 11, 16, 0.65)',
    justifyContent: 'flex-end',
  },
  backdropCentered: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dismissOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  sheetContent: {
    backgroundColor: isDark ? '#12151C' : '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: Platform.OS === 'android' ? '86%' : '92%',
    paddingBottom: 24,
    borderWidth: 1,
    borderColor: isDark ? '#242936' : '#E4E7EC',
  },
  sheetContentCentered: {
    width: '100%',
    maxWidth: 560,
    borderRadius: Radius.xl,
    maxHeight: '88%',
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: isDark ? '#2E3544' : '#E5E7EB',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#20232B' : '#ECEFF2',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : Colors.black,
    letterSpacing: -0.3,
  },
  sheetSub: {
    fontSize: 12,
    color: isDark ? '#94A3B8' : Colors.muted,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  scrollArea: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexShrink: 1,
  },
  amountCard: {
    backgroundColor: isDark ? '#12141A' : '#F8F9FA',
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#ECEFF2',
    marginBottom: 12,
  },
  amountLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  amountNumber: {
    fontSize: 26,
    fontWeight: '900',
    color: isDark ? '#FFFFFF' : Colors.black,
    letterSpacing: -0.8,
    marginTop: 2,
  },
  /* ================= Complete Bill Preview Styles ================= */
  billReceiptCard: {
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#E2E8F0',
    marginBottom: 14,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  billHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#2A2E39' : '#E2E8F0',
  },
  billHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  billHeaderTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : '#0F172A',
    letterSpacing: 0.5,
  },
  billItemCountBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  billItemCountText: {
    fontSize: 10,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : '#475569',
  },
  billHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  billToggleText: {
    fontSize: 11,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : '#64748B',
  },
  billReceiptBody: {
    padding: 12,
  },
  billStoreHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  billStoreName: {
    fontSize: 13,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : '#0F172A',
    letterSpacing: -0.2,
  },
  billStoreSub: {
    fontSize: 10,
    color: isDark ? '#94A3B8' : '#64748B',
    marginTop: 1,
  },
  billStoreGst: {
    fontSize: 10,
    color: isDark ? '#CBD5E1' : '#334155',
    marginTop: 2,
  },
  billTypeBadgeCol: {
    alignItems: 'flex-end',
  },
  invoiceTypePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
  },
  invoiceTypePillB2B: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  invoiceTypePillTax: {
    backgroundColor: isDark ? '#20232B' : '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  invoiceTypePillRetail: {
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    borderColor: isDark ? '#2A2E39' : '#E2E8F0',
  },
  invoiceTypePillText: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  invoiceTypePillTextB2B: {
    color: '#1D4ED8',
  },
  invoiceTypePillTextTax: {
    color: isDark ? '#CBD5E1' : '#334155',
  },
  invoiceTypePillTextRetail: {
    color: isDark ? '#94A3B8' : '#64748B',
  },
  billDateTimeText: {
    fontSize: 9.5,
    color: '#94A3B8',
    marginTop: 3,
  },
  billCartNameText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: isDark ? '#94A3B8' : '#64748B',
    marginTop: 1,
  },
  dashedDivider: {
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#2A2E39' : '#E2E8F0',
    borderStyle: 'dashed',
    marginVertical: 8,
  },
  b2bCustomerSection: {
    backgroundColor: isDark ? '#20232B' : '#F8FAFC',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#E2E8F0',
  },
  b2bCustomerHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  b2bSectionLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    color: isDark ? '#94A3B8' : '#64748B',
    letterSpacing: 0.5,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  verifiedBadgeText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#059669',
  },
  b2bTradeName: {
    fontSize: 12,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#0F172A',
  },
  b2bGstin: {
    fontSize: 10.5,
    color: isDark ? '#CBD5E1' : '#334155',
    marginTop: 1,
  },
  b2bGstinBold: {
    fontWeight: '800',
    color: '#1D4ED8',
  },
  b2bContactText: {
    fontSize: 10,
    color: isDark ? '#94A3B8' : '#475569',
    marginTop: 2,
  },
  b2bAddressText: {
    fontSize: 9.5,
    color: isDark ? '#94A3B8' : '#64748B',
    marginTop: 1,
  },
  retailCustomerSection: {
    paddingVertical: 2,
  },
  retailCustomerName: {
    fontSize: 10.5,
    fontWeight: '600',
    color: isDark ? '#CBD5E1' : '#334155',
    marginTop: 1,
  },
  retailCustomerNameMuted: {
    fontSize: 10.5,
    color: isDark ? '#94A3B8' : '#64748B',
  },
  itemTableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#2A2E39' : '#E2E8F0',
    marginBottom: 3,
  },
  itemTableHeadCol: {
    fontSize: 8.5,
    fontWeight: '800',
    color: isDark ? '#94A3B8' : '#64748B',
    letterSpacing: 0.4,
  },
  colItem: {
    flex: 1,
    paddingRight: 6,
  },
  colQty: {
    width: 44,
    alignItems: 'center',
  },
  colRate: {
    width: 58,
    alignItems: 'flex-end',
  },
  colTax: {
    width: 38,
    alignItems: 'flex-end',
  },
  colAmount: {
    width: 66,
    alignItems: 'flex-end',
  },
  itemTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  itemRowName: {
    fontSize: 11.5,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#0F172A',
  },
  itemRowSku: {
    fontSize: 8.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  itemRowQty: {
    fontSize: 10.5,
    fontWeight: '600',
    color: isDark ? '#CBD5E1' : '#334155',
    textAlign: 'center',
  },
  itemRowRate: {
    fontSize: 10.5,
    color: isDark ? '#94A3B8' : '#475569',
    textAlign: 'right',
  },
  itemRowTax: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#2563EB',
    textAlign: 'right',
  },
  itemRowAmount: {
    fontSize: 11.5,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : '#0F172A',
    textAlign: 'right',
  },
  billTotalsSection: {
    paddingTop: 2,
  },
  billTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2.5,
  },
  billTotalLabel: {
    fontSize: 10.5,
    color: isDark ? '#94A3B8' : '#64748B',
    fontWeight: '500',
  },
  billTotalValue: {
    fontSize: 11.5,
    color: isDark ? '#FFFFFF' : '#0F172A',
    fontWeight: '600',
  },
  billGrandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: isDark ? '#2A2E39' : '#E2E8F0',
  },
  billGrandTotalLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: isDark ? '#FFFFFF' : '#0F172A',
    letterSpacing: 0.3,
  },
  billGrandTotalSub: {
    fontSize: 8.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  billGrandTotalValue: {
    fontSize: 16,
    fontWeight: '900',
    color: isDark ? '#FFFFFF' : '#0F172A',
  },
  itcNoticePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    marginTop: 6,
  },
  itcNoticeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  waPhoneCard: {
    backgroundColor: isDark ? '#12141A' : '#F8FAFC',
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#E2E8F0',
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
  },
  waPhoneHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  waPhoneTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: isDark ? '#E2E8F0' : '#0F172A',
    letterSpacing: 0.4,
  },
  waOptionalText: {
    fontSize: 10,
    fontWeight: '600',
    color: isDark ? '#64748B' : '#94A3B8',
  },
  waReadyBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  waReadyBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10B981',
  },
  waInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: isDark ? '#2E3544' : '#CBD5E1',
    backgroundColor: isDark ? '#161922' : '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
  },
  waInputWrapActive: {
    borderColor: '#25D366',
  },
  waPrefix: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : '#64748B',
    marginRight: 8,
  },
  waInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : '#0F172A',
  },
  waRecentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: isDark ? '#1A2421' : '#ECFDF5',
    borderWidth: 1,
    borderColor: isDark ? '#264538' : '#A7F3D0',
  },
  waRecentChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: isDark ? '#34D399' : '#047857',
  },
  /* ================================================================ */
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  modeGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  modeCard: {
    flex: 1,
    backgroundColor: isDark ? '#12141A' : '#F8F9FA',
    borderWidth: 1.5,
    borderColor: isDark ? '#2A2E39' : '#ECEFF2',
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
  },
  modeCardActive: {
    borderColor: Colors.black,
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderWidth: 2,
  },
  modeIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  modeIconActive: {
    backgroundColor: isDark ? '#FFFFFF' : Colors.black,
  },
  modeIconInactive: {
    backgroundColor: '#F1F3F5',
  },
  modeIconSplitActive: {
    backgroundColor: '#D97706',
  },
  splitCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
    marginBottom: 16,
  },
  splitCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  splitCardTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.5,
  },
  splitTotalBanner: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
  },
  splitInputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  splitInputField: {
    flex: 1,
  },
  splitFieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#78350F',
    marginBottom: 4,
  },
  splitInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 10,
    paddingHorizontal: 8,
    height: 42,
  },
  splitInputBoxDisabled: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  rupeeSign: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
    marginRight: 4,
  },
  splitTextInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#000000',
    paddingVertical: 0,
  },
  splitDisabledText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#B45309',
  },
  splitChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  splitChip: {
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  splitChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  splitSummaryPill: {
    backgroundColor: 'rgba(217, 119, 6, 0.1)',
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
  },
  splitSummaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
    textAlign: 'center',
  },
  modeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? '#94A3B8' : Colors.muted,
  },
  modeTitleActive: {
    color: isDark ? '#FFFFFF' : Colors.black,
  },
  modeSub: {
    fontSize: 10,
    color: isDark ? '#94A3B8' : Colors.muted,
    marginTop: 2,
  },
  upiSection: {
    marginTop: 4,
  },
  upiHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  upiTip: {
    fontSize: 11,
    color: isDark ? '#FFFFFF' : Colors.black,
    fontWeight: '600',
  },
  upiAccountItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: isDark ? '#12141A' : '#F8F9FA',
    borderWidth: 1,
    borderColor: isDark ? '#2A2E39' : '#ECEFF2',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
  },
  upiAccountItemSelected: {
    borderColor: Colors.black,
    backgroundColor: isDark ? '#16181F' : '#FFFFFF',
    borderWidth: 2,
  },
  upiAccountItemWarning: {
    borderColor: Colors.red,
  },
  upiLeft: {
    flex: 1,
    paddingRight: 12,
  },
  upiVpaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  upiVpaText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: isDark ? '#FFFFFF' : Colors.black,
  },
  warningPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.redBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 3,
  },
  warningPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: Colors.redText,
  },
  upiBankName: {
    fontSize: 11,
    color: isDark ? '#94A3B8' : Colors.muted,
    marginTop: 2,
  },
  miniBarBg: {
    height: 4,
    backgroundColor: isDark ? '#2E3544' : '#E5E7EB',
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  },
  miniBarFill: {
    height: '100%',
    backgroundColor: isDark ? '#FFFFFF' : Colors.black,
    borderRadius: 2,
  },
  miniBarFillWarning: {
    backgroundColor: Colors.red,
  },
  collectionText: {
    fontSize: 10,
    color: isDark ? '#94A3B8' : Colors.muted,
    fontWeight: '600',
    marginTop: 4,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioCircleSelected: {
    borderColor: Colors.black,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: isDark ? '#FFFFFF' : Colors.black,
  },
  sheetFooter: {
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: isDark ? '#20232B' : '#ECEFF2',
    gap: 10,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: isDark ? '#FFFFFF' : Colors.black,
    paddingVertical: 14,
    borderRadius: 16,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
    gap: 8,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  primaryActionText: {
    color: isDark ? '#0F1115' : '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  holdActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: isDark ? '#12141A' : '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 12,
    borderRadius: 16,
    gap: 6,
  },
  holdActionText: {
    color: isDark ? '#FFFFFF' : Colors.black,
    fontSize: 13,
    fontWeight: '700',
  },
});

}
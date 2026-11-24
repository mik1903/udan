import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Product } from '../types';
import {
  CartIcon,
  CloseIcon,
  TrashIcon,
  PlusIcon,
  MinusIcon,
  ArrowRightIcon,
  ReceiptIcon,
  PercentIcon,
  PauseIcon,
  StoreIcon,
  CheckCircleIcon,
  UserIcon,
} from './Icons';
import { Colors } from '../theme/colors';
import { isWeighedOrMeasured, formatQuantityWithUnit } from '../utils/unitHelper';
import { GstinService, STATE_CODE_MAP, PAN_CONSTITUTION_MAP } from '../services/gstinService';
import { GstCalculationService } from '../services/gstCalculationService';

interface CartItem {
  product: Product;
  quantity: number;
}

interface CartSheetModalProps {
  visible: boolean;
  cart: CartItem[];
  cartName?: string;
  discount: string;
  discountType?: 'FIXED' | 'PERCENT';
  onSetDiscount: (text: string) => void;
  onSetDiscountType?: (type: 'FIXED' | 'PERCENT') => void;
  onAddToCart: (product: Product) => void;
  onRemoveFromCart: (productId: string) => void;
  onUpdateQuantity?: (product: Product, quantity: number) => void;
  onOpenManualQuantity?: (product: Product) => void;
  onClearCart: () => void;
  onClose: () => void;
  onProceedToCheckout: () => void;
  onParkCart?: () => void;
  isGstStore?: boolean;
  storeGstin?: string | null;
  storeState?: string | null;
  customerName?: string;
  customerPhone?: string;
  customerGst?: string;
  customerTradeName?: string;
  customerAddress?: string;
  onSetCustomerGst?: (
    gst: string,
    tradeName?: string,
    address?: string,
    customerName?: string,
    customerPhone?: string
  ) => void;
}

export function CartSheetModal({
  visible,
  cart,
  cartName,
  discount,
  discountType,
  onSetDiscount,
  onSetDiscountType,
  onAddToCart,
  onRemoveFromCart,
  onUpdateQuantity,
  onOpenManualQuantity,
  onClearCart,
  onClose,
  onProceedToCheckout,
  onParkCart,
  isGstStore,
  storeGstin,
  storeState,
  customerName,
  customerPhone,
  customerGst,
  customerTradeName,
  customerAddress,
  onSetCustomerGst,
}: CartSheetModalProps) {
  const [internalDiscountType, setInternalDiscountType] = useState<'FIXED' | 'PERCENT'>('PERCENT');
  const [editingItemQty, setEditingItemQty] = useState<{ [id: string]: string }>({});
  const [keyboardHeight, setKeyboardHeight] = useState<number>(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const discountInputRef = useRef<TextInput>(null);

  const [gstInput, setGstInput] = useState<string>(customerGst || '');
  const [tradeNameInput, setTradeNameInput] = useState<string>(customerTradeName || '');
  const [nameInput, setNameInput] = useState<string>(customerName || '');
  const [phoneInput, setPhoneInput] = useState<string>(customerPhone || '');
  const [gstExpanded, setGstExpanded] = useState<boolean>(Boolean(customerGst));
  const [isFetchingGst, setIsFetchingGst] = useState<boolean>(false);
  const [gstError, setGstError] = useState<string | null>(null);
  const [isLiveGstVerified, setIsLiveGstVerified] = useState<boolean>(false);

  const [customerSuggestions, setCustomerSuggestions] = useState<
    Array<{
      gstNumber: string;
      tradeName?: string;
      name?: string;
      phone?: string;
      address?: string;
    }>
  >([]);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);

  const loadSuggestions = async (q?: string) => {
    try {
      const list = await GstinService.getSavedCustomers(q);
      setCustomerSuggestions(list);
      setShowSuggestions(list.length > 0);
    } catch {
      setCustomerSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleSelectCustomer = async (cust: {
    gstNumber: string;
    tradeName?: string;
    name?: string;
    phone?: string;
    address?: string;
  }) => {
    setShowSuggestions(false);
    setGstInput(cust.gstNumber);
    setTradeNameInput(cust.tradeName || '');
    setNameInput(cust.name || '');
    const cleanPhone = cust.phone ? cust.phone.replace(/^91/, '').slice(0, 10) : '';
    setPhoneInput(cleanPhone);

    await handleFetchGst(cust.gstNumber, {
      tradeName: cust.tradeName,
      name: cust.name,
      phone: cleanPhone,
      address: cust.address,
    });
  };

  useEffect(() => {
    setGstInput(customerGst || '');
    setTradeNameInput(customerTradeName || '');
    setNameInput(customerName || '');
    setPhoneInput(customerPhone || '');
    if (customerGst) {
      setGstExpanded(true);
    } else {
      setGstExpanded(false);
    }
  }, [customerGst, customerTradeName, customerName, customerPhone]);

  const handleFetchGst = async (
    overrideGst?: string,
    presetData?: { tradeName?: string; name?: string; phone?: string; address?: string }
  ) => {
    const target = overrideGst !== undefined ? overrideGst : gstInput;
    const clean = GstinService.sanitize(target);
    if (!clean || clean.length < 15) {
      setGstError('Enter a valid 15-character GSTIN');
      return;
    }
    setGstError(null);
    setIsFetchingGst(true);
    setShowSuggestions(false);
    try {
      const result = await GstinService.fetchGstinDetails(clean);
      if (result.success) {
        setIsLiveGstVerified(Boolean(result.isLiveFetched));
        const resolvedTradeName = result.tradeName || presetData?.tradeName || tradeNameInput;
        const isProprietor = result.pan && result.pan.charAt(3) === 'P';
        const resolvedName =
          result.contactName ||
          (isProprietor ? result.legalName : '') ||
          presetData?.name ||
          nameInput;
        const resolvedPhone = presetData?.phone || result.mobile || phoneInput;
        const resolvedAddress = result.address || presetData?.address || '';

        setTradeNameInput(resolvedTradeName);
        setNameInput(resolvedName);
        if (resolvedPhone) setPhoneInput(resolvedPhone);
        onSetCustomerGst?.(
          result.gstin,
          resolvedTradeName,
          resolvedAddress,
          resolvedName,
          resolvedPhone
        );
        GstinService.saveCustomerToDirectory(
          result.gstin,
          resolvedTradeName,
          resolvedName,
          resolvedPhone,
          resolvedAddress
        );
      } else {
        setGstError(result.error || 'Failed to fetch GST details');
      }
    } catch {
      setGstError('Network error while verifying GSTIN');
    } finally {
      setIsFetchingGst(false);
    }
  };

  const handleUpdateTradeName = (val: string) => {
    setTradeNameInput(val);
    onSetCustomerGst?.(
      customerGst || '',
      val,
      customerAddress || '',
      nameInput,
      phoneInput
    );
    if (customerGst) {
      GstinService.saveCustomerToDirectory(
        customerGst,
        val,
        nameInput,
        phoneInput,
        customerAddress || ''
      );
    }
  };

  const handleUpdateName = (val: string) => {
    setNameInput(val);
    onSetCustomerGst?.(
      customerGst || '',
      tradeNameInput || customerTradeName || '',
      customerAddress || '',
      val,
      phoneInput
    );
    if (customerGst) {
      GstinService.saveCustomerToDirectory(
        customerGst,
        tradeNameInput || customerTradeName || '',
        val,
        phoneInput,
        customerAddress || ''
      );
    }
  };

  const handleUpdatePhone = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 10);
    setPhoneInput(clean);
    onSetCustomerGst?.(
      customerGst || '',
      tradeNameInput || customerTradeName || '',
      customerAddress || '',
      nameInput,
      clean
    );
    if (customerGst) {
      GstinService.saveCustomerToDirectory(
        customerGst,
        tradeNameInput || customerTradeName || '',
        nameInput,
        clean,
        customerAddress || ''
      );
    }
  };

  const activeDiscountType = discountType !== undefined ? discountType : internalDiscountType;

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
        setTimeout(() => {
          scrollViewRef.current?.scrollToEnd({ animated: true });
        }, 120);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleInputFocus = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 320);
  };

  const handleDiscountTypeChange = (type: 'FIXED' | 'PERCENT') => {
    if (onSetDiscountType) {
      onSetDiscountType(type);
    } else {
      setInternalDiscountType(type);
    }
  };

  const gstCalculation = GstCalculationService.calculateGst({
    items: cart.map((it) => ({
      productId: it.product.id,
      productName: it.product.name,
      quantity: it.quantity,
      unitPrice: it.product.sellingPrice,
      taxRate: it.product.taxRate || 0,
    })),
    discount,
    discountType: activeDiscountType,
    storeGstin,
    storeState,
    customerGstin: customerGst,
    isGstStore,
  });

  const taxableAmount = gstCalculation.taxableSubtotal;
  const totalTax = gstCalculation.totalGst;
  const totalCgst = gstCalculation.totalCgst;
  const totalSgst = gstCalculation.totalSgst;
  const totalIgst = gstCalculation.totalIgst;
  const isInterState = gstCalculation.isInterState;
  const discountNum = parseFloat(discount) || 0;
  const discountVal = gstCalculation.totalDiscount;
  const grandTotal = gstCalculation.grandTotal;
  const subtotal = taxableAmount;
  const taxAmount = totalTax;

  const isKeyboardOpen = keyboardHeight > 0;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        style={styles.backdrop}
      >
        <TouchableOpacity
          style={styles.dismissOverlay}
          onPress={() => {
            if (isKeyboardOpen) {
              Keyboard.dismiss();
            } else {
              onClose();
            }
          }}
          activeOpacity={1}
        />

        <View style={[styles.sheetContent, isKeyboardOpen && styles.sheetContentKeyboard]}>
          {/* Handle bar */}
          <View style={styles.handleContainer}>
            <View style={styles.handleBar} />
          </View>

          {/* Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.titleRow}>
              <ReceiptIcon size={20} color={Colors.black} />
              <Text style={styles.sheetTitle}>{cartName ? `Cart · ${cartName}` : 'Review Bill & Cart'}</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{cart.length}</Text>
              </View>
            </View>

            <View style={styles.headerRightActions}>
              {cart.length > 0 && onParkCart && (
                <TouchableOpacity
                  onPress={() => {
                    Keyboard.dismiss();
                    onClose();
                    onParkCart();
                  }}
                  style={styles.parkBtn}
                  activeOpacity={0.8}
                >
                  <PauseIcon size={13} color="#92400E" strokeWidth={2.4} />
                  <Text style={styles.parkBtnText}>Hold</Text>
                </TouchableOpacity>
              )}
              {cart.length > 0 && (
                <TouchableOpacity onPress={onClearCart} style={styles.clearBtn}>
                  <TrashIcon size={14} color={Colors.red} />
                  <Text style={styles.clearBtnText}>Clear</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => {
                  Keyboard.dismiss();
                  onClose();
                }}
                style={styles.closeBtn}
              >
                <CloseIcon size={18} color={Colors.muted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Keyboard Bar if active */}
          {isKeyboardOpen && (
            <View style={styles.keyboardAccessoryBar}>
              <Text style={styles.keyboardAccessoryTitle}>Enter Custom Amount</Text>
              <TouchableOpacity
                style={styles.doneBtn}
                onPress={() => Keyboard.dismiss()}
                hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
              >
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Items & Discount List */}
          <ScrollView
            ref={scrollViewRef}
            style={[styles.itemsScroll, isKeyboardOpen && styles.itemsScrollKeyboard]}
            contentContainerStyle={[
              styles.itemsScrollContent,
              isKeyboardOpen && styles.itemsScrollContentKeyboard,
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          >
            {cart.length === 0 ? (
              <View style={styles.emptyContainer}>
                <CartIcon size={36} color={Colors.muted} />
                <Text style={styles.emptyTitle}>Cart is empty</Text>
                <Text style={styles.emptySub}>Select products to begin creating an invoice.</Text>
              </View>
            ) : (
              cart.map(({ product, quantity }) => {
                const words = product.name.trim().split(/\s+/);
                const monogram =
                  words.length >= 2
                    ? (words[0][0] + words[1][0]).toUpperCase()
                    : product.name.slice(0, 2).toUpperCase();

                const isEditingThis = editingItemQty[product.id] !== undefined;
                const displayQtyStr = isEditingThis
                  ? editingItemQty[product.id]
                  : String(quantity);

                return (
                  <View key={product.id} style={styles.itemRow}>
                    {product.imageUrl ? (
                      <Image
                        source={{ uri: product.imageUrl }}
                        style={styles.itemProductImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.itemMonogram}>
                        <Text style={styles.itemMonogramText}>{monogram}</Text>
                      </View>
                    )}

                    <View style={styles.itemMeta}>
                      <Text style={styles.itemName} numberOfLines={1}>
                        {product.name}
                      </Text>
                      <Text style={styles.itemPriceSub}>
                        ₹{product.sellingPrice} × {formatQuantityWithUnit(quantity, product.unit)}
                        {product.taxRate > 0 ? (
                          <Text style={styles.taxSub}> • +{product.taxRate}% GST</Text>
                        ) : null}
                      </Text>
                    </View>

                    <View style={styles.itemRight}>
                      <Text style={styles.itemTotal}>
                        ₹{(product.sellingPrice * quantity).toFixed(2)}
                      </Text>

                      {/* Direct Inline Editable Stepper */}
                      <View style={styles.stepperBox}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => {
                            if (isWeighedOrMeasured(product.unit)) {
                              if (quantity <= 0.05) {
                                onRemoveFromCart(product.id);
                              } else if (onOpenManualQuantity) {
                                onOpenManualQuantity(product);
                              } else {
                                onRemoveFromCart(product.id);
                              }
                            } else {
                              onRemoveFromCart(product.id);
                            }
                          }}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 4 }}
                        >
                          <MinusIcon size={12} color={Colors.black} />
                        </TouchableOpacity>

                        {isWeighedOrMeasured(product.unit) ? (
                          <TouchableOpacity
                            style={styles.stepQtyBadge}
                            onPress={() => onOpenManualQuantity?.(product)}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.stepQtyBadgeText}>
                              {formatQuantityWithUnit(quantity, product.unit)}
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <TextInput
                            style={styles.stepQtyInput}
                            value={displayQtyStr}
                            onChangeText={(text) => {
                              const cleaned = text.replace(/[^0-9]/g, '');
                              setEditingItemQty((prev) => ({ ...prev, [product.id]: cleaned }));
                              if (cleaned !== '') {
                                const val = parseInt(cleaned, 10);
                                if (val > 0 && onUpdateQuantity) {
                                  onUpdateQuantity(product, Math.min(product.currentStock, val));
                                }
                              }
                            }}
                            onFocus={handleInputFocus}
                            onBlur={() => {
                              const current = editingItemQty[product.id];
                              setEditingItemQty((prev) => {
                                const copy = { ...prev };
                                delete copy[product.id];
                                return copy;
                              });
                              if (current !== undefined) {
                                const val = parseInt(current.replace(/[^0-9]/g, ''), 10);
                                if (isNaN(val) || val <= 0) {
                                  onRemoveFromCart(product.id);
                                } else if (onUpdateQuantity) {
                                  onUpdateQuantity(product, Math.min(product.currentStock, val));
                                }
                              }
                            }}
                            keyboardType="number-pad"
                            selectTextOnFocus
                            maxLength={4}
                          />
                        )}

                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => {
                            if (isWeighedOrMeasured(product.unit) && onOpenManualQuantity) {
                              onOpenManualQuantity(product);
                            } else {
                              onAddToCart(product);
                            }
                          }}
                          hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
                        >
                          <PlusIcon size={12} color={Colors.black} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })
            )}

            {/* Direct Inline Custom Discount - No Dedicated Popups or Heavy Dropdowns */}
            {cart.length > 0 && (
              <View style={styles.discountCard}>
                <View style={styles.discountRow}>
                  <View style={styles.discountLeft}>
                    <View style={styles.discountIconCircle}>
                      <PercentIcon size={14} color={Colors.black} />
                    </View>
                    <Text style={styles.discountLabel}>Add Discount</Text>
                  </View>

                  <View style={styles.discountControlsGroup}>
                    {/* Inline % / ₹ Mode Selector */}
                    <View style={styles.unitToggleGroup}>
                      <TouchableOpacity
                        style={[
                          styles.unitToggleBtn,
                          activeDiscountType === 'PERCENT' && styles.unitToggleBtnActive,
                        ]}
                        onPress={() => handleDiscountTypeChange('PERCENT')}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.unitToggleText,
                            activeDiscountType === 'PERCENT' && styles.unitToggleTextActive,
                          ]}
                        >
                          %
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.unitToggleBtn,
                          activeDiscountType === 'FIXED' && styles.unitToggleBtnActive,
                        ]}
                        onPress={() => handleDiscountTypeChange('FIXED')}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.unitToggleText,
                            activeDiscountType === 'FIXED' && styles.unitToggleTextActive,
                          ]}
                        >
                          ₹
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Direct Numeric Input with Dynamic Symbol */}
                    <View style={styles.discountInputBox}>
                      <Text style={styles.discountSymbolPrefix}>
                        {activeDiscountType === 'PERCENT' ? '%' : '₹'}
                      </Text>
                      <TextInput
                        ref={discountInputRef}
                        style={styles.discountTextInput}
                        value={discount === '0' ? '' : discount}
                        onChangeText={(val) => {
                          const cleaned = val.replace(/[^0-9.]/g, '');
                          onSetDiscount(cleaned || '0');
                        }}
                        onFocus={handleInputFocus}
                        keyboardType="decimal-pad"
                        placeholder="0"
                        placeholderTextColor="#9CA3AF"
                        maxLength={activeDiscountType === 'PERCENT' ? 4 : 6}
                        selectTextOnFocus
                      />
                    </View>
                  </View>
                </View>

                {/* Live Real-time Savings Breakdown */}
                {discountVal > 0 && (
                  <View style={styles.discountSavingsRow}>
                    <View style={styles.discountSavingsDot} />
                    <Text style={styles.discountSavingsText}>
                      {activeDiscountType === 'PERCENT'
                        ? `${discountNum}% discount applied • Saves ₹${discountVal.toFixed(2)}`
                        : `₹${discountVal.toFixed(2)} flat discount applied • ${subtotal > 0 ? ((discountVal / subtotal) * 100).toFixed(1) : 0}% off`}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Customer GSTIN / B2B Section (only if organization supports GST) */}
            {cart.length > 0 && isGstStore && (
              <View style={styles.gstCard}>
                {!gstExpanded && !customerGst ? (
                  <TouchableOpacity
                    style={styles.addGstPillBtn}
                    onPress={() => setGstExpanded(true)}
                    activeOpacity={0.8}
                  >
                    <StoreIcon size={14} color="#2563EB" strokeWidth={2.2} />
                    <Text style={styles.addGstPillBtnText}>+ Add Customer GST (B2B Invoice)</Text>
                  </TouchableOpacity>
                ) : (
                  <View>
                    <View style={styles.gstCardHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <StoreIcon size={14} color={Colors.black} strokeWidth={2.2} />
                        <Text style={styles.gstCardTitle}>B2B Customer GSTIN</Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          setGstInput('');
                          setTradeNameInput('');
                          setNameInput('');
                          setPhoneInput('');
                          setGstError(null);
                          setIsLiveGstVerified(false);
                          onSetCustomerGst?.('', '', '', '', '');
                          setGstExpanded(false);
                        }}
                        style={styles.gstClearBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Text style={styles.gstClearBtnText}>{customerGst ? 'Remove' : 'Cancel'}</Text>
                      </TouchableOpacity>
                    </View>

                    {customerGst ? (
                      <View style={styles.gstVerifiedCard}>
                        <View style={styles.gstVerifiedTop}>
                          <View style={{ flex: 1, marginRight: 8 }}>
                            <Text style={styles.gstinCodeText}>GSTIN: {customerGst}</Text>
                            <Text style={styles.gstinSubText} numberOfLines={1}>
                              📍 {STATE_CODE_MAP[customerGst.substring(0, 2)] || 'India'} • {PAN_CONSTITUTION_MAP[customerGst.charAt(5)] || 'Registered Business'}
                            </Text>
                          </View>
                          <View style={[styles.gstActiveBadge, !isLiveGstVerified && !tradeNameInput && { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
                            <CheckCircleIcon size={13} color={isLiveGstVerified || tradeNameInput ? '#059669' : '#2563EB'} />
                            <Text style={[styles.gstActiveBadgeText, !isLiveGstVerified && !tradeNameInput && { color: '#2563EB' }]}>
                              {isLiveGstVerified || tradeNameInput ? 'VERIFIED' : 'FORMAT VALID'}
                            </Text>
                          </View>
                        </View>

                        {/* Customer Business / Contact Name & Mobile Number Box */}
                        <View style={styles.customerMetaBox}>
                          <View style={styles.metaFieldItem}>
                            <Text style={styles.metaFieldLabel}>BUSINESS / TRADE NAME *</Text>
                            <View style={styles.metaInputWrap}>
                              <StoreIcon size={13} color="#64748B" />
                              <TextInput
                                style={styles.metaTextInput}
                                placeholder="Enter registered business/firm name..."
                                placeholderTextColor="#94A3B8"
                                value={tradeNameInput}
                                onChangeText={handleUpdateTradeName}
                              />
                            </View>
                          </View>

                          <View style={styles.metaFieldItem}>
                            <Text style={styles.metaFieldLabel}>CUSTOMER / CONTACT PERSON</Text>
                            <View style={styles.metaInputWrap}>
                              <UserIcon size={13} color="#64748B" />
                              <TextInput
                                style={styles.metaTextInput}
                                placeholder="Contact person or proprietor..."
                                placeholderTextColor="#94A3B8"
                                value={nameInput}
                                onChangeText={handleUpdateName}
                              />
                            </View>
                          </View>

                          <View style={styles.metaFieldItem}>
                            <Text style={styles.metaFieldLabel}>MOBILE NUMBER (FOR DIGITAL BILLING)</Text>
                            <View style={styles.metaInputWrap}>
                              <Text style={styles.metaPhoneFlag}>🇮🇳 +91</Text>
                              <TextInput
                                style={styles.metaTextInput}
                                placeholder="10-digit mobile number"
                                placeholderTextColor="#94A3B8"
                                value={phoneInput}
                                onChangeText={handleUpdatePhone}
                                keyboardType="phone-pad"
                                maxLength={10}
                              />
                            </View>
                          </View>
                        </View>

                        {customerAddress ? (
                          <Text style={styles.gstAddressText} numberOfLines={2}>
                            📍 {customerAddress}
                          </Text>
                        ) : null}
                      </View>
                    ) : (
                      <View>
                        <View style={styles.gstInputRow}>
                          <TextInput
                            style={[styles.gstTextInput, gstError ? styles.gstTextInputError : null]}
                            placeholder="Enter 15-digit GSTIN or name..."
                            placeholderTextColor="#94A3B8"
                            value={gstInput}
                            onChangeText={(val) => {
                              const upper = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
                              setGstInput(upper);
                              setGstError(null);
                              if (upper.length > 0) {
                                loadSuggestions(upper);
                              } else {
                                setShowSuggestions(false);
                              }
                              if (upper.length === 15) {
                                setShowSuggestions(false);
                                handleFetchGst(upper);
                              }
                            }}
                            onFocus={() => {
                              loadSuggestions(gstInput);
                            }}
                            autoCapitalize="characters"
                            maxLength={15}
                          />
                          <TouchableOpacity
                            style={[
                              styles.gstFetchBtn,
                              (gstInput.length < 15 || isFetchingGst) && styles.gstFetchBtnDisabled,
                            ]}
                            onPress={() => handleFetchGst()}
                            disabled={gstInput.length < 15 || isFetchingGst}
                            activeOpacity={0.8}
                          >
                            {isFetchingGst ? (
                              <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                              <Text style={styles.gstFetchBtnText}>Fetch Details</Text>
                            )}
                          </TouchableOpacity>
                        </View>

                        {/* Dropdown Suggestions List While Typing */}
                        {showSuggestions && customerSuggestions.length > 0 && (
                          <View style={styles.suggestionsContainer}>
                            <View style={styles.suggestionsHeader}>
                              <Text style={styles.suggestionsHeaderTitle}>
                                SAVED B2B CUSTOMERS ({customerSuggestions.length})
                              </Text>
                              <TouchableOpacity
                                onPress={() => setShowSuggestions(false)}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <CloseIcon size={12} color="#94A3B8" />
                              </TouchableOpacity>
                            </View>
                            <ScrollView
                              style={styles.suggestionsList}
                              keyboardShouldPersistTaps="handled"
                              nestedScrollEnabled
                            >
                              {customerSuggestions.map((item) => (
                                <TouchableOpacity
                                  key={item.gstNumber}
                                  style={styles.suggestionItem}
                                  onPress={() => handleSelectCustomer(item)}
                                  activeOpacity={0.7}
                                >
                                  <View style={styles.suggestionIconWrap}>
                                    <StoreIcon size={14} color="#2563EB" strokeWidth={2.2} />
                                  </View>
                                  <View style={{ flex: 1 }}>
                                    <View style={styles.suggestionTopRow}>
                                      <Text style={styles.suggestionTradeName} numberOfLines={1}>
                                        {item.tradeName || item.name || 'GST Customer'}
                                      </Text>
                                      {item.phone ? (
                                        <View style={styles.suggestionPhoneBadge}>
                                          <Text style={styles.suggestionPhoneText}>📞 +91 {item.phone}</Text>
                                        </View>
                                      ) : null}
                                    </View>
                                    <View style={styles.suggestionBottomRow}>
                                      <Text style={styles.suggestionGstinText}>{item.gstNumber}</Text>
                                      {item.name && item.tradeName && item.name !== item.tradeName ? (
                                        <Text style={styles.suggestionContactText} numberOfLines={1}>
                                          👤 {item.name}
                                        </Text>
                                      ) : null}
                                    </View>
                                  </View>
                                </TouchableOpacity>
                              ))}
                            </ScrollView>
                          </View>
                        )}
                      </View>
                    )}

                    {gstError ? <Text style={styles.gstErrorText}>{gstError}</Text> : null}
                  </View>
                )}
              </View>
            )}
          </ScrollView>

          {/* Summary Breakdown Footer */}
          {cart.length > 0 && (
            <View style={styles.footerSummary}>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Taxable Amount</Text>
                <Text style={styles.summaryVal}>₹{taxableAmount.toFixed(2)}</Text>
              </View>

              {discountVal > 0 && (
                <View style={styles.summaryLine}>
                  <Text style={[styles.summaryLabel, { color: Colors.greenText }]}>
                    Discount {activeDiscountType === 'PERCENT' ? `(${discountNum}%)` : `(Flat)`}
                  </Text>
                  <Text style={[styles.summaryVal, { color: Colors.greenText }]}>
                    -₹{discountVal.toFixed(2)}
                  </Text>
                </View>
              )}

              {isGstStore && totalTax > 0 ? (
                isInterState ? (
                  <View style={styles.summaryLine}>
                    <Text style={styles.summaryLabel}>
                      IGST {gstCalculation.slabSummaries.length === 1 ? `(${gstCalculation.slabSummaries[0].taxRate}%)` : ''}
                    </Text>
                    <Text style={styles.summaryVal}>+₹{totalIgst.toFixed(2)}</Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.summaryLine}>
                      <Text style={styles.summaryLabel}>
                        CGST {gstCalculation.slabSummaries.length === 1 ? `(${gstCalculation.slabSummaries[0].taxRate / 2}%)` : ''}
                      </Text>
                      <Text style={styles.summaryVal}>+₹{totalCgst.toFixed(2)}</Text>
                    </View>
                    <View style={styles.summaryLine}>
                      <Text style={styles.summaryLabel}>
                        SGST {gstCalculation.slabSummaries.length === 1 ? `(${gstCalculation.slabSummaries[0].taxRate / 2}%)` : ''}
                      </Text>
                      <Text style={styles.summaryVal}>+₹{totalSgst.toFixed(2)}</Text>
                    </View>
                  </>
                )
              ) : null}

              {isGstStore && totalTax > 0 && (
                <View style={[styles.summaryLine, { marginTop: 2 }]}>
                  <Text style={[styles.summaryLabel, { fontWeight: '700', color: Colors.textPrimary }]}>Total GST</Text>
                  <Text style={[styles.summaryVal, { fontWeight: '700', color: Colors.textPrimary }]}>₹{totalTax.toFixed(2)}</Text>
                </View>
              )}

              {/* Multi-slab breakdown pills if mixed rates */}
              {isGstStore && gstCalculation.slabSummaries.length > 1 && (
                <View style={styles.multiSlabRow}>
                  {gstCalculation.slabSummaries.map((slab) => (
                    <View key={slab.taxRate} style={styles.slabPill}>
                      <Text style={styles.slabPillText}>
                        {slab.taxRate}% GST: ₹{slab.totalTax.toFixed(2)} (Taxable ₹{slab.taxableAmount.toFixed(0)})
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.divider} />

              <View style={styles.totalLine}>
                <View>
                  <Text style={styles.totalHeading}>Net Payable Amount</Text>
                  <Text style={styles.totalNumber}>₹{grandTotal.toFixed(2)}</Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {onParkCart && (
                    <TouchableOpacity
                      style={styles.parkActionBtn}
                      onPress={() => {
                        Keyboard.dismiss();
                        onClose();
                        onParkCart();
                      }}
                      activeOpacity={0.85}
                    >
                      <PauseIcon size={15} color="#92400E" strokeWidth={2.4} />
                      <Text style={styles.parkActionBtnText}>HOLD</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={styles.proceedBtn}
                    onPress={() => {
                      Keyboard.dismiss();
                      onClose();
                      onProceedToCheckout();
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.proceedBtnText}>TENDER & PAY</Text>
                    <ArrowRightIcon size={16} color="#FFFFFF" strokeWidth={2.8} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 17, 21, 0.65)',
    justifyContent: 'flex-end',
  },
  dismissOverlay: {
    flex: 1,
  },
  sheetContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '85%',
    paddingBottom: 24,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 12,
  },
  sheetContentKeyboard: {
    maxHeight: '92%',
    paddingBottom: 10,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5E7EB',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#ECEFF2',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.3,
  },
  countBadge: {
    backgroundColor: '#F1F3F5',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.black,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.redBg,
  },
  clearBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.redText,
  },
  closeBtn: {
    padding: 4,
  },
  keyboardAccessoryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: '#F8F9FA',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  keyboardAccessoryTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  doneBtn: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: Colors.black,
  },
  doneBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  itemsScroll: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    maxHeight: 440,
  },
  itemsScrollKeyboard: {
    maxHeight: 260,
  },
  itemsScrollContent: {
    paddingBottom: 16,
  },
  itemsScrollContentKeyboard: {
    paddingBottom: 28,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 36,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.black,
  },
  emptySub: {
    fontSize: 12,
    color: Colors.muted,
    textAlign: 'center',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  itemMonogram: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  itemProductImage: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginRight: 12,
  },
  itemMonogramText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.black,
  },
  itemMeta: {
    flex: 1,
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.black,
    marginBottom: 2,
  },
  itemPriceSub: {
    fontSize: 11,
    color: Colors.muted,
  },
  taxSub: {
    color: Colors.muted,
  },
  itemRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  itemTotal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: Colors.black,
  },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 2,
    height: 28,
  },
  stepBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  stepQtyInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginHorizontal: 1,
    minWidth: 32,
    height: 22,
    fontSize: 12,
    fontWeight: '800',
    color: Colors.black,
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: 4,
  },
  stepQtyBadge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginHorizontal: 1,
    paddingHorizontal: 7,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 42,
  },
  stepQtyBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.black,
  },
  discountCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  discountLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  discountIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  discountLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.black,
  },
  discountControlsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unitToggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    padding: 2,
  },
  unitToggleBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  unitToggleBtnActive: {
    backgroundColor: '#0F1115',
  },
  unitToggleText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
  unitToggleTextActive: {
    color: '#FFFFFF',
  },
  discountInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 32,
    minWidth: 70,
  },
  discountSymbolPrefix: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
    marginRight: 3,
  },
  discountTextInput: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.black,
    minWidth: 40,
    textAlign: 'right',
    padding: 0,
  },
  discountSavingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  discountSavingsDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  discountSavingsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  footerSummary: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#ECEFF2',
    backgroundColor: '#FFFFFF',
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  summaryLabel: {
    fontSize: 12.5,
    color: Colors.muted,
    fontWeight: '500',
  },
  summaryVal: {
    fontSize: 12.5,
    color: Colors.black,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#ECEFF2',
    marginVertical: 10,
  },
  totalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalHeading: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.muted,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  totalNumber: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.black,
    letterSpacing: -0.6,
  },
  proceedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.black,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  proceedBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  parkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  parkBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  parkActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  parkActionBtnText: {
    color: '#92400E',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  gstCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  addGstPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  addGstPillBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  gstCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  gstCardTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.black,
    letterSpacing: 0.3,
  },
  gstClearBtn: {
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  gstClearBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.red,
  },
  gstInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gstTextInput: {
    flex: 1,
    height: 38,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: 0.8,
  },
  gstTextInputError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  gstFetchBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gstFetchBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  gstFetchBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  gstVerifiedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  gstVerifiedTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  gstTradeName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  gstinCodeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#059669',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  gstinSubText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 2,
  },
  gstAddressText: {
    fontSize: 10.5,
    color: '#64748B',
    lineHeight: 14,
  },
  customerMetaBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  metaFieldItem: {
    gap: 3,
  },
  metaFieldLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.4,
  },
  metaInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingHorizontal: 8,
    height: 32,
    gap: 6,
  },
  metaPhoneFlag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  metaTextInput: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
    padding: 0,
  },
  gstActiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  gstActiveBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#059669',
  },
  gstErrorText: {
    fontSize: 11,
    color: '#EF4444',
    marginTop: 6,
    fontWeight: '600',
  },
  summaryB2bBadge: {
    backgroundColor: '#EFF6FF',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  summaryB2bBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  suggestionsContainer: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 3,
    maxHeight: 220,
  },
  suggestionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  suggestionsHeaderTitle: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  suggestionsList: {
    maxHeight: 180,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  suggestionIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  suggestionTradeName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  suggestionPhoneBadge: {
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  suggestionPhoneText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#166534',
  },
  suggestionBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    gap: 6,
  },
  suggestionGstinText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#2563EB',
    letterSpacing: 0.3,
  },
  suggestionContactText: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '500',
  },
  multiSlabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
    marginBottom: 4,
  },
  slabPill: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  slabPillText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
  },
});

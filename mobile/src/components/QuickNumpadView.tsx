import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Vibration,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import {
  QrCodeIcon,
  BanknoteIcon,
  CartIcon,
  ZapIcon,
  SearchIcon,
  CloseIcon,
  CheckIcon,
  PercentIcon,
  BarcodeIcon,
  WhatsAppIcon,
} from './Icons';
import { getThemeColors, TabularNumsStyle, WebInteractiveStyle } from '../theme/colors';
import { Product } from '../types';
import { useResponsive } from '../hooks/useResponsive';

export interface QuickBillDetails {
  baseAmount: number;
  discount: number;
  discountType?: 'PERCENT' | 'FIXED' | 'NONE';
  discountValue?: number;
  taxRate: number;
  isTaxInclusive: boolean;
  taxAmount: number;
  taxableAmount: number;
  finalPayable: number;
  note: string;
  selectedProduct?: Product;
  customerPhone?: string;
}

interface QuickNumpadViewProps {
  products?: Product[];
  onQuickCashCheckout: (amount: number, note: string, details?: QuickBillDetails) => void;
  onQuickUpiCheckout: (amount: number, note: string, details?: QuickBillDetails) => void;
  onAddToCart?: (name: string, amount: number, details?: QuickBillDetails) => void;
  hapticEnabled?: boolean;
  isDarkMode?: boolean;
}

export function QuickNumpadView({
  products = [],
  onQuickCashCheckout,
  onQuickUpiCheckout,
  onAddToCart,
  hapticEnabled = true,
  isDarkMode = false,
}: QuickNumpadViewProps) {
  const theme = getThemeColors(isDarkMode);
  const { width } = useResponsive();
  const isWide = width >= 640;
  // Calculator display and math
  const [displayValue, setDisplayValue] = useState<string>('0');
  const [expression, setExpression] = useState<string>('');
  const [operator, setOperator] = useState<'+' | '-' | null>(null);
  const [prevOperand, setPrevOperand] = useState<number | null>(null);
  const [note, setNote] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');

  // Item Search by Code or Name
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Discount: Percentage & Fixed
  const [discountType, setDiscountType] = useState<'NONE' | 'PERCENT' | 'FIXED'>('NONE');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [showCustomDiscountModal, setShowCustomDiscountModal] = useState<boolean>(false);
  const [customDiscountMode, setCustomDiscountMode] = useState<'PERCENT' | 'FIXED'>('PERCENT');
  const [customDiscountText, setCustomDiscountText] = useState<string>('');

  // Quick Tax Toggle
  const [taxRate, setTaxRate] = useState<number>(0); // 0, 5, 12, 18, 28
  const [isTaxInclusive, setIsTaxInclusive] = useState<boolean>(false); // false = Exclusive (+Tax), true = Inclusive

  const triggerHaptic = () => {
    if (hapticEnabled) {
      if (Platform.OS === 'ios') {
        Vibration.vibrate();
      } else {
        Vibration.vibrate(12);
      }
    }
  };

  // -------------------------------------------------------------
  // Instant Product Search Matching
  // -------------------------------------------------------------
  const searchResults = useMemo(() => {
    if (!searchQuery.trim() || !products || products.length === 0) return [];
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        const matchesName = p.name?.toLowerCase().includes(q);
        const matchesSku = p.sku && p.sku.toLowerCase().includes(q);
        const matchesBarcode = p.barcode && p.barcode.toLowerCase().includes(q);
        return matchesName || matchesSku || matchesBarcode;
      })
      .slice(0, 8);
  }, [searchQuery, products]);

  const handleSelectProduct = (product: Product) => {
    triggerHaptic();
    setSelectedProduct(product);
    setDisplayValue(product.sellingPrice.toString());
    setExpression('');
    setPrevOperand(null);
    setOperator(null);
    setNote(product.name);
    setSearchQuery('');
    setIsSearchOpen(false);

    // If product has predefined tax rate, auto-set tax toggle
    if (product.taxRate !== undefined && product.taxRate > 0) {
      setTaxRate(product.taxRate);
    }
  };

  const handleClearSelectedProduct = () => {
    triggerHaptic();
    setSelectedProduct(null);
  };

  // -------------------------------------------------------------
  // Number & Operator Handling
  // -------------------------------------------------------------
  const handleDigit = (digit: string) => {
    triggerHaptic();
    setDisplayValue((prev) => {
      if (prev === '0' && digit !== '.') {
        return digit;
      }
      if (digit === '.' && prev.includes('.')) {
        return prev;
      }
      if (prev.length >= 8) {
        return prev;
      }
      return prev + digit;
    });
  };

  const handleBackspace = () => {
    triggerHaptic();
    setDisplayValue((prev) => {
      if (prev.length <= 1) {
        return '0';
      }
      return prev.slice(0, -1);
    });
  };

  const handleClear = () => {
    triggerHaptic();
    setDisplayValue('0');
    setExpression('');
    setOperator(null);
    setPrevOperand(null);
    setDiscountType('NONE');
    setDiscountValue(0);
    setSelectedProduct(null);
  };

  const handleQuickAdd = (addAmount: number) => {
    triggerHaptic();
    const current = parseFloat(displayValue) || 0;
    const next = current + addAmount;
    setDisplayValue(next.toFixed(next % 1 === 0 ? 0 : 2));
    setExpression(`${current > 0 ? `${current} + ` : ''}${addAmount}`);
  };

  const handleOperator = (op: '+' | '-') => {
    triggerHaptic();
    const current = parseFloat(displayValue) || 0;
    if (prevOperand !== null && operator) {
      // Evaluate previous chain
      const evaluated = operator === '+' ? prevOperand + current : Math.max(0, prevOperand - current);
      setPrevOperand(evaluated);
      setExpression(`${evaluated} ${op} `);
      setDisplayValue('0');
      setOperator(op);
    } else if (current > 0) {
      setPrevOperand(current);
      setExpression(`${current} ${op} `);
      setDisplayValue('0');
      setOperator(op);
    }
  };

  // -------------------------------------------------------------
  // Calculations: Base, Discount, Tax, Payable
  // -------------------------------------------------------------
  const baseEntered = parseFloat(displayValue) || 0;
  // If an operator was active, evaluate base
  const effectiveBase = useMemo(() => {
    if (prevOperand !== null && operator) {
      return operator === '+'
        ? prevOperand + baseEntered
        : Math.max(0, prevOperand - baseEntered);
    }
    return baseEntered;
  }, [prevOperand, operator, baseEntered]);

  // Discount Calculation
  const discountAmount = useMemo(() => {
    if (effectiveBase <= 0 || discountType === 'NONE') return 0;
    if (discountType === 'PERCENT') {
      return (effectiveBase * discountValue) / 100;
    }
    if (discountType === 'FIXED') {
      return Math.min(effectiveBase, discountValue);
    }
    return 0;
  }, [effectiveBase, discountType, discountValue]);

  const subtotalAfterDiscount = Math.max(0, effectiveBase - discountAmount);

  // Tax Calculation
  const { taxableAmount, taxAmount, finalPayable } = useMemo(() => {
    if (subtotalAfterDiscount <= 0 || taxRate <= 0) {
      return {
        taxableAmount: subtotalAfterDiscount,
        taxAmount: 0,
        finalPayable: subtotalAfterDiscount,
      };
    }

    if (!isTaxInclusive) {
      // Exclusive: +Tax added on top of subtotal
      const tax = (subtotalAfterDiscount * taxRate) / 100;
      return {
        taxableAmount: subtotalAfterDiscount,
        taxAmount: tax,
        finalPayable: subtotalAfterDiscount + tax,
      };
    } else {
      // Inclusive: Tax already inside subtotal
      const taxable = (subtotalAfterDiscount * 100) / (100 + taxRate);
      const tax = subtotalAfterDiscount - taxable;
      return {
        taxableAmount: taxable,
        taxAmount: tax,
        finalPayable: subtotalAfterDiscount,
      };
    }
  }, [subtotalAfterDiscount, taxRate, isTaxInclusive]);

  // -------------------------------------------------------------
  // Discount Preset Triggers
  // -------------------------------------------------------------
  const handleTogglePercentDiscount = (percent: number) => {
    triggerHaptic();
    if (discountType === 'PERCENT' && discountValue === percent) {
      setDiscountType('NONE');
      setDiscountValue(0);
    } else {
      setDiscountType('PERCENT');
      setDiscountValue(percent);
    }
  };

  const handleToggleFixedDiscount = (fixed: number) => {
    triggerHaptic();
    if (discountType === 'FIXED' && discountValue === fixed) {
      setDiscountType('NONE');
      setDiscountValue(0);
    } else {
      setDiscountType('FIXED');
      setDiscountValue(fixed);
    }
  };

  const handleApplyCustomDiscount = () => {
    triggerHaptic();
    const val = parseFloat(customDiscountText) || 0;
    if (val > 0) {
      setDiscountType(customDiscountMode);
      setDiscountValue(val);
    } else {
      setDiscountType('NONE');
      setDiscountValue(0);
    }
    setShowCustomDiscountModal(false);
    setCustomDiscountText('');
  };

  // -------------------------------------------------------------
  // Quick Tax Toggle Triggers
  // -------------------------------------------------------------
  const handleToggleTaxRate = (rate: number) => {
    triggerHaptic();
    if (taxRate === rate) {
      setTaxRate(0); // toggle off
    } else {
      setTaxRate(rate);
    }
  };

  // -------------------------------------------------------------
  // Checkout & Cart Action Handlers
  // -------------------------------------------------------------
  const buildBillDetails = (): QuickBillDetails => ({
    baseAmount: effectiveBase,
    discount: discountAmount,
    discountType,
    discountValue,
    taxRate,
    isTaxInclusive,
    taxAmount,
    taxableAmount,
    finalPayable,
    note: note.trim() || (selectedProduct ? selectedProduct.name : 'Quick Sale'),
    selectedProduct: selectedProduct || undefined,
    customerPhone: customerPhone.trim() || undefined,
  });

  const handleCash = () => {
    if (finalPayable <= 0) return;
    const details = buildBillDetails();
    onQuickCashCheckout(finalPayable, details.note, details);
    handleClear();
    setNote('');
    setCustomerPhone('');
  };

  const handleUpi = () => {
    if (finalPayable <= 0) return;
    const details = buildBillDetails();
    onQuickUpiCheckout(finalPayable, details.note, details);
    handleClear();
    setNote('');
    setCustomerPhone('');
  };

  const handleAddCart = () => {
    if (finalPayable <= 0 || !onAddToCart) return;
    const details = buildBillDetails();
    onAddToCart(details.note, finalPayable, details);
    handleClear();
    setNote('');
  };

  const isDiscountActive = discountType !== 'NONE' && discountAmount > 0;
  const isTaxActive = taxRate > 0;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isWide && { width: '100%', maxWidth: 540, alignSelf: 'center', paddingTop: 12 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ===================== TILL DISPLAY SCREEN ===================== */}
        <View style={[styles.displayCard, isDarkMode && { backgroundColor: '#000000', borderWidth: 1, borderColor: '#2A2E39' }]}>
          <View style={styles.displayTopRow}>
            <View style={styles.badgeRow}>
              <View style={styles.quickBadge}>
                <ZapIcon size={12} color="#10B981" />
                <Text style={styles.quickBadgeText}>QUICK BILL / NUMPAD</Text>
              </View>
              {selectedProduct ? (
                <View style={styles.linkedProductBadge}>
                  <Text style={styles.linkedProductBadgeText} numberOfLines={1}>
                    📦 {selectedProduct.name}
                  </Text>
                  <TouchableOpacity onPress={handleClearSelectedProduct} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <CloseIcon size={12} color="#94A3B8" />
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
            {expression ? <Text style={styles.expressionText}>{expression}</Text> : null}
          </View>

          {/* Amount Display with Currency */}
          <View style={styles.amountDisplayRow}>
            <Text style={styles.currencySymbol}>₹</Text>
            <Text style={styles.amountNumber} numberOfLines={1} adjustsFontSizeToFit>
              {finalPayable > 0 ? finalPayable.toFixed(finalPayable % 1 === 0 ? 0 : 2) : displayValue}
            </Text>
          </View>

          {/* Live Discount & Tax Breakdown Indicator */}
          {(isDiscountActive || isTaxActive) && effectiveBase > 0 ? (
            <View style={styles.calcBreakdownRow}>
              <Text style={styles.breakdownText}>
                Base ₹{effectiveBase.toFixed(0)}
              </Text>
              {isDiscountActive ? (
                <Text style={[styles.breakdownText, styles.breakdownDiscountText]}>
                  -₹{discountAmount.toFixed(1)} ({discountType === 'PERCENT' ? `${discountValue}%` : `₹${discountValue}`})
                </Text>
              ) : null}
              {isTaxActive ? (
                <Text style={[styles.breakdownText, styles.breakdownTaxText]}>
                  {isTaxInclusive ? `Inc. GST ${taxRate}% (₹${taxAmount.toFixed(1)})` : `+GST ${taxRate}% (₹${taxAmount.toFixed(1)})`}
                </Text>
              ) : null}
            </View>
          ) : null}

          {/* Item Search Bar & Remark Input */}
          <View style={styles.searchContainer}>
            <View style={[styles.searchInputWrapper, isDarkMode && { backgroundColor: '#1A1D24', borderColor: '#2E3544' }]}>
              <SearchIcon size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <TextInput
                style={[styles.searchInput, isDarkMode && { color: '#FFFFFF' }]}
                placeholder="Search item by code or name (e.g. 101, Chai)..."
                placeholderTextColor={isDarkMode ? '#64748B' : '#94A3B8'}
                value={searchQuery || note}
                onChangeText={(text) => {
                  setSearchQuery(text);
                  setNote(text);
                  setIsSearchOpen(text.trim().length > 0);
                }}
                onFocus={() => {
                  if (searchQuery.trim().length > 0) setIsSearchOpen(true);
                }}
              />
              {(searchQuery || note) ? (
                <TouchableOpacity
                  onPress={() => {
                    setSearchQuery('');
                    setNote('');
                    setIsSearchOpen(false);
                    setSelectedProduct(null);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <CloseIcon size={14} color="#94A3B8" />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Instant Search Suggestions Dropdown */}
            {isSearchOpen && searchResults.length > 0 ? (
              <View style={[styles.searchDropdown, isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' }]}>
                {searchResults.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.searchResultItem, isDarkMode && { borderBottomColor: '#202430' }]}
                    onPress={() => handleSelectProduct(item)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.searchResultLeft}>
                      <Text style={[styles.searchResultName, isDarkMode && { color: '#FFFFFF' }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <View style={styles.searchResultMeta}>
                        {item.sku ? (
                          <View style={styles.skuTag}>
                            <BarcodeIcon size={10} color="#10B981" />
                            <Text style={styles.skuTagText}>{item.sku}</Text>
                          </View>
                        ) : null}
                        <Text style={[styles.searchResultStock, isDarkMode && { color: '#94A3B8' }]}>
                          {item.currentStock > 0 ? `${item.currentStock} ${item.unit || 'left'}` : 'Out of stock'}
                        </Text>
                        {item.taxRate > 0 ? (
                          <Text style={styles.searchResultTax}>GST {item.taxRate}%</Text>
                        ) : null}
                      </View>
                    </View>
                    <Text style={styles.searchResultPrice}>₹{item.sellingPrice}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
          </View>
        </View>

        {/* ===================== CONTROLS TOOLBAR: DISCOUNT & TAX ===================== */}

        {/* 1. DISCOUNT BUTTONS STRIP */}
        <View style={styles.toolSection}>
          <View style={styles.toolSectionHeader}>
            <View style={styles.toolHeaderLeft}>
              <PercentIcon size={12} color={isDiscountActive ? '#F59E0B' : (isDarkMode ? '#94A3B8' : '#64748B')} />
              <Text style={[styles.toolSectionTitle, isDarkMode && { color: '#94A3B8' }]}>
                DISCOUNT {isDiscountActive ? `(-₹${discountAmount.toFixed(0)})` : ''}
              </Text>
            </View>
            {isDiscountActive ? (
              <TouchableOpacity onPress={() => { setDiscountType('NONE'); setDiscountValue(0); }}>
                <Text style={styles.clearToolText}>Clear Disc</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScrollContent}>
            {/* Percentage Discount Buttons */}
            {[5, 10, 15, 20].map((pct) => {
              const isActive = discountType === 'PERCENT' && discountValue === pct;
              return (
                <TouchableOpacity
                  key={`pct-${pct}`}
                  style={[
                    styles.discountChip,
                    isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
                    isActive && styles.discountChipActive,
                  ]}
                  onPress={() => handleTogglePercentDiscount(pct)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.discountChipText, isDarkMode && { color: '#FFFFFF' }, isActive && styles.chipTextActive]}>
                    {pct}% Off
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* Fixed Amount Discount Buttons */}
            {[10, 20, 50, 100].map((amt) => {
              const isActive = discountType === 'FIXED' && discountValue === amt;
              return (
                <TouchableOpacity
                  key={`fix-${amt}`}
                  style={[
                    styles.discountChip,
                    isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
                    isActive && styles.discountChipActive,
                  ]}
                  onPress={() => handleToggleFixedDiscount(amt)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.discountChipText, isDarkMode && { color: '#FFFFFF' }, isActive && styles.chipTextActive]}>
                    -₹{amt}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* Custom Discount Button */}
            <TouchableOpacity
              style={[
                styles.customDiscountBtn,
                isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' },
                (discountType !== 'NONE' && ![5, 10, 15, 20].includes(discountValue) && ![10, 20, 50, 100].includes(discountValue)) && styles.discountChipActive,
              ]}
              onPress={() => setShowCustomDiscountModal(true)}
              activeOpacity={0.7}
            >
              <Text style={[styles.customDiscountBtnText, isDarkMode && { color: '#38BDF8' }]}>
                + Custom
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* 2. QUICK TAX TOGGLE STRIP */}
        <View style={styles.toolSection}>
          <View style={styles.toolSectionHeader}>
            <View style={styles.toolHeaderLeft}>
              <Text style={styles.toolEmoji}>🏛️</Text>
              <Text style={[styles.toolSectionTitle, isDarkMode && { color: '#94A3B8' }]}>
                TAX TOGGLE (GST) {isTaxActive ? `(${taxRate}% • ₹${taxAmount.toFixed(1)})` : ''}
              </Text>
            </View>
            {/* Inclusive vs Exclusive Toggle */}
            <TouchableOpacity
              style={[styles.taxModeToggle, isDarkMode && { backgroundColor: '#1E293B' }]}
              onPress={() => {
                triggerHaptic();
                setIsTaxInclusive((prev) => !prev);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.taxModeToggleText}>
                {isTaxInclusive ? 'Mode: Incl. GST' : 'Mode: +Add GST'}
              </Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScrollContent}>
            {/* Tax Slabs: 0% (OFF), 5%, 12%, 18%, 28% */}
            {[
              { rate: 0, label: '0% (OFF)' },
              { rate: 5, label: '5% GST' },
              { rate: 12, label: '12% GST' },
              { rate: 18, label: '18% GST' },
              { rate: 28, label: '28% GST' },
            ].map((slab) => {
              const isActive = taxRate === slab.rate;
              return (
                <TouchableOpacity
                  key={`tax-${slab.rate}`}
                  style={[
                    styles.taxChip,
                    isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
                    isActive && (slab.rate === 0 ? styles.taxChipOffActive : styles.taxChipActive),
                  ]}
                  onPress={() => handleToggleTaxRate(slab.rate)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.taxChipText,
                      isDarkMode && { color: '#FFFFFF' },
                      isActive && styles.chipTextActive,
                    ]}
                  >
                    {slab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* 3. PRESET QUICK-ADD AMOUNT CHIPS */}
        <View style={styles.presetChipsRow}>
          {[10, 20, 50, 100, 200, 500].map((amt) => (
            <TouchableOpacity
              key={amt}
              style={[styles.presetChip, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}
              onPress={() => handleQuickAdd(amt)}
              activeOpacity={0.7}
            >
              <Text style={[styles.presetChipText, isDarkMode && { color: '#FFFFFF' }]}>+₹{amt}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ===================== NUMPAD KEYPAD MATRIX ===================== */}
        <View style={styles.keypadMatrix}>
          <View style={styles.keypadRow}>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('1')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>1</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('2')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>2</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('3')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>3</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.operatorKeyBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]} onPress={() => handleOperator('+')} activeOpacity={0.7}>
              <Text style={[styles.operatorKeyText, isDarkMode && { color: '#FFFFFF' }]}>+</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.keypadRow}>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('4')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>4</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('5')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>5</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('6')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>6</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.operatorKeyBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]} onPress={() => handleOperator('-')} activeOpacity={0.7}>
              <Text style={[styles.operatorKeyText, isDarkMode && { color: '#FFFFFF' }]}>−</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.keypadRow}>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('7')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>7</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('8')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>8</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('9')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>9</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.clearKeyBtn, isDarkMode && { backgroundColor: 'rgba(239, 68, 68, 0.2)', borderColor: 'rgba(239, 68, 68, 0.4)' }]} onPress={handleClear} activeOpacity={0.7}>
              <Text style={styles.clearKeyText}>C</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.keypadRow}>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('.')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>.</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('0')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>0</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.keyBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]} onPress={() => handleDigit('00')} activeOpacity={0.7}>
              <Text style={[styles.keyText, isDarkMode && { color: '#FFFFFF' }]}>00</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.backspaceKeyBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]} onPress={handleBackspace} activeOpacity={0.7}>
              <Text style={[styles.backspaceKeyText, isDarkMode && { color: '#FFFFFF' }]}>⌫</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ===================== CHECKOUT ACTION BUTTONS ===================== */}
        <View style={styles.actionsContainer}>
          {onAddToCart && (
            <TouchableOpacity
              style={[
                styles.addToCartBtn,
                finalPayable <= 0 && styles.disabledBtn,
                isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
              ]}
              onPress={handleAddCart}
              disabled={finalPayable <= 0}
              activeOpacity={0.8}
            >
              <CartIcon size={16} color={finalPayable > 0 ? (isDarkMode ? '#FFFFFF' : '#1E293B') : '#94A3B8'} strokeWidth={2.4} />
              <Text style={[
                styles.addToCartBtnText,
                finalPayable <= 0 && styles.disabledBtnText,
                isDarkMode && finalPayable > 0 && { color: '#FFFFFF' },
              ]}>
                Add to Cart {finalPayable > 0 ? `• ₹${finalPayable.toFixed(finalPayable % 1 === 0 ? 0 : 2)}` : ''}
              </Text>
            </TouchableOpacity>
          )}

          <View
            style={[
              styles.quickPhoneRow,
              isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
            ]}
          >
            <WhatsAppIcon size={14} color="#2563EB" />
            <Text style={[styles.quickPhonePrefix, isDarkMode && { color: '#94A3B8' }]}>+91</Text>
            <TextInput
              style={[styles.quickPhoneInput, isDarkMode && { color: '#FFFFFF' }]}
              placeholder="Customer mobile for auto SMS bill (optional)"
              placeholderTextColor={isDarkMode ? '#64748B' : '#94A3B8'}
              keyboardType="phone-pad"
              maxLength={13}
              value={customerPhone}
              onChangeText={(txt) => setCustomerPhone(txt.replace(/\D/g, ''))}
            />
            {customerPhone.length >= 10 && (
              <Text style={{ fontSize: 10, fontWeight: '800', color: '#10B981', marginRight: 4 }}>
                ⚡ Auto
              </Text>
            )}
          </View>

          <View style={styles.primaryActionsRow}>
            <TouchableOpacity
              style={[styles.cashActionBtn, finalPayable <= 0 && styles.disabledBtn]}
              onPress={handleCash}
              disabled={finalPayable <= 0}
              activeOpacity={0.85}
            >
              <BanknoteIcon size={18} color="#FFFFFF" strokeWidth={2.5} />
              <View>
                <Text style={styles.cashBtnLabel}>CASH SALE</Text>
                <Text style={styles.actionBtnAmount}>
                  {finalPayable > 0 ? `₹${finalPayable.toFixed(finalPayable % 1 === 0 ? 0 : 2)}` : 'Enter Amount'}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.upiActionBtn,
                finalPayable <= 0 && styles.disabledBtn,
                isDarkMode && { backgroundColor: '#FFFFFF', shadowColor: '#FFFFFF' },
              ]}
              onPress={handleUpi}
              disabled={finalPayable <= 0}
              activeOpacity={0.85}
            >
              <QrCodeIcon size={18} color={isDarkMode ? '#0F1115' : '#FFFFFF'} strokeWidth={2.5} />
              <View>
                <Text style={[styles.upiBtnLabel, isDarkMode && { color: 'rgba(15, 17, 21, 0.85)' }]}>DYNAMIC UPI QR</Text>
                <Text style={[styles.actionBtnAmount, isDarkMode && { color: '#0F1115' }]}>
                  {finalPayable > 0 ? `₹${finalPayable.toFixed(finalPayable % 1 === 0 ? 0 : 2)}` : 'Enter Amount'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* ===================== CUSTOM DISCOUNT MODAL ===================== */}
      <Modal
        visible={showCustomDiscountModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCustomDiscountModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, isDarkMode && { backgroundColor: '#1A1D24', borderColor: '#2E3544' }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, isDarkMode && { color: '#FFFFFF' }]}>Custom Discount</Text>
              <TouchableOpacity onPress={() => setShowCustomDiscountModal(false)}>
                <CloseIcon size={18} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              </TouchableOpacity>
            </View>

            {/* Segment Toggle: % or ₹ */}
            <View style={[styles.modalSegment, isDarkMode && { backgroundColor: '#12141A' }]}>
              <TouchableOpacity
                style={[styles.segmentBtn, customDiscountMode === 'PERCENT' && styles.segmentBtnActive]}
                onPress={() => setCustomDiscountMode('PERCENT')}
              >
                <Text style={[styles.segmentBtnText, customDiscountMode === 'PERCENT' && styles.segmentBtnTextActive]}>
                  Percentage (%)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segmentBtn, customDiscountMode === 'FIXED' && styles.segmentBtnActive]}
                onPress={() => setCustomDiscountMode('FIXED')}
              >
                <Text style={[styles.segmentBtnText, customDiscountMode === 'FIXED' && styles.segmentBtnTextActive]}>
                  Fixed Rupees (₹)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Value Input */}
            <TextInput
              style={[styles.modalInput, isDarkMode && { backgroundColor: '#12141A', borderColor: '#2E3544', color: '#FFFFFF' }]}
              placeholder={customDiscountMode === 'PERCENT' ? 'Enter percentage (e.g. 12)' : 'Enter amount in ₹ (e.g. 75)'}
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
              value={customDiscountText}
              onChangeText={setCustomDiscountText}
              autoFocus
            />

            <View style={styles.modalActionRow}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, isDarkMode && { backgroundColor: '#20232B' }]}
                onPress={() => setShowCustomDiscountModal(false)}
              >
                <Text style={[styles.modalCancelBtnText, isDarkMode && { color: '#94A3B8' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalApplyBtn} onPress={handleApplyCustomDiscount}>
                <CheckIcon size={16} color="#FFFFFF" />
                <Text style={styles.modalApplyBtnText}>Apply Discount</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 12,
  },
  displayCard: {
    backgroundColor: '#000000',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  displayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  quickBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  quickBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#10B981',
    letterSpacing: 0.5,
  },
  linkedProductBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    maxWidth: 180,
  },
  linkedProductBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#38BDF8',
  },
  expressionText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  amountDisplayRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'flex-end',
    marginVertical: 1,
  },
  currencySymbol: {
    fontSize: 22,
    fontWeight: '700',
    color: '#10B981',
    marginRight: 4,
  },
  amountNumber: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  calcBreakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    marginTop: 1,
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  breakdownText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94A3B8',
  },
  breakdownDiscountText: {
    color: '#F59E0B',
    fontWeight: '700',
  },
  breakdownTaxText: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  searchContainer: {
    position: 'relative',
    marginTop: 4,
    zIndex: 50,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    gap: 6,
  },
  searchInput: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 11.5,
    paddingVertical: 2,
  },
  searchDropdown: {
    position: 'absolute',
    top: 36,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
    maxHeight: 180,
    zIndex: 999,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  searchResultLeft: {
    flex: 1,
    marginRight: 8,
  },
  searchResultName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  searchResultMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  skuTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  skuTagText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#10B981',
  },
  searchResultStock: {
    fontSize: 10,
    color: '#64748B',
  },
  searchResultTax: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#0284C7',
  },
  searchResultPrice: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#10B981',
  },
  toolSection: {
    marginTop: 6,
  },
  toolSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
    paddingHorizontal: 2,
  },
  toolHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toolEmoji: {
    fontSize: 11,
  },
  toolSectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.4,
  },
  clearToolText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#EF4444',
  },
  taxModeToggle: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  taxModeToggleText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  chipsScrollContent: {
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 1,
  },
  discountChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 1,
    elevation: 1,
  },
  discountChipActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#D97706',
  },
  discountChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#334155',
  },
  customDiscountBtn: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  customDiscountBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0284C7',
  },
  taxChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 1,
    elevation: 1,
  },
  taxChipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0369A1',
  },
  taxChipOffActive: {
    backgroundColor: '#64748B',
    borderColor: '#475569',
  },
  taxChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#334155',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  presetChipsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
    gap: 4,
  },
  presetChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 7,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 1,
    elevation: 1,
  },
  presetChipText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  keypadMatrix: {
    gap: 5,
    marginVertical: 2,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 5,
  },
  keyBtn: {
    flex: 1,
    height: 40,
    backgroundColor: '#FFFFFF',
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 1,
    elevation: 1,
  },
  keyText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
  },
  operatorKeyBtn: {
    flex: 1,
    height: 40,
    backgroundColor: '#F1F5F9',
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  operatorKeyText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#334155',
  },
  clearKeyBtn: {
    flex: 1,
    height: 40,
    backgroundColor: '#FEE2E2',
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  clearKeyText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#DC2626',
  },
  backspaceKeyBtn: {
    flex: 1,
    height: 40,
    backgroundColor: '#F1F5F9',
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  backspaceKeyText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#475569',
  },
  actionsContainer: {
    gap: 5,
    marginTop: 3,
  },
  addToCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingVertical: 6,
  },
  addToCartBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  primaryActionsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  cashActionBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    borderRadius: 11,
    paddingVertical: 8,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  cashBtnLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.95)',
    letterSpacing: 0.4,
  },
  upiActionBtn: {
    flex: 1.2,
    backgroundColor: '#0F1115',
    borderRadius: 11,
    paddingVertical: 8,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  upiBtnLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.95)',
    letterSpacing: 0.4,
  },
  actionBtnAmount: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  disabledBtnText: {
    color: '#94A3B8',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 6,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSegment: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 3,
    marginBottom: 12,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  segmentBtnTextActive: {
    fontWeight: '800',
    color: '#0F172A',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 14,
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
  modalApplyBtn: {
    flex: 1.5,
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  modalApplyBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  quickPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    marginBottom: 8,
  },
  quickPhonePrefix: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginLeft: 6,
    marginRight: 6,
  },
  quickPhoneInput: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
    paddingVertical: 0,
  },
});

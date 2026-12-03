import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Product } from '../types';
import { CloseIcon, PlusIcon, MinusIcon, CartIcon, CheckCircleIcon } from './Icons';
import { Colors } from '../theme/colors';
import {
  getUnitType,
  formatQuantityWithUnit,
  convertSubUnitToBase,
  convertBaseToSubUnit,
  calculateLineTotal,
  normalizeUnit,
} from '../utils/unitHelper';

interface ManualQuantityModalProps {
  visible: boolean;
  product: Product | null;
  initialQuantity?: number;
  initialUnitPrice?: number;
  onClose: () => void;
  onConfirm: (product: Product, quantity: number, customUnitPrice?: number, updateCatalogPrice?: boolean) => void;
  isModal?: boolean; // if false, renders as an overlay (for use inside another Modal)
  isDarkMode?: boolean;
}

export function ManualQuantityModal({
  visible,
  product,
  initialQuantity = 0,
  initialUnitPrice,
  onClose,
  onConfirm,
  isModal = true,
  isDarkMode = false,
}: ManualQuantityModalProps) {
  const [subUnit, setSubUnit] = useState<string>('g');
  const [inputValue, setInputValue] = useState<string>('100');
  const [rateValue, setRateValue] = useState<string>('');
  const [isEditingRate, setIsEditingRate] = useState<boolean>(false);
  const [saveToCatalog, setSaveToCatalog] = useState<boolean>(false);

  const unitType = getUnitType(product?.unit);
  const baseUnit = normalizeUnit(product?.unit);

  // Initialize subunit, input and dynamic rate when modal opens
  useEffect(() => {
    if (visible && product) {
      const startingRate = initialUnitPrice !== undefined && initialUnitPrice > 0
        ? initialUnitPrice
        : product.sellingPrice;
      setRateValue(String(startingRate));
      setIsEditingRate(initialUnitPrice !== undefined && Math.abs(initialUnitPrice - product.sellingPrice) > 0.01);
      setSaveToCatalog(false);

      if (unitType === 'weight') {
        if (initialQuantity > 0) {
          if (initialQuantity < 1) {
            setSubUnit('g');
            setInputValue(String(Math.round(initialQuantity * 1000)));
          } else {
            setSubUnit('kg');
            setInputValue(String(initialQuantity));
          }
        } else {
          // Default for new addition: start with Grams (g) and 100g (or 10g preset ready)
          setSubUnit('g');
          setInputValue('100');
        }
      } else if (unitType === 'volume') {
        if (initialQuantity > 0) {
          if (initialQuantity < 1) {
            setSubUnit('ml');
            setInputValue(String(Math.round(initialQuantity * 1000)));
          } else {
            setSubUnit('L');
            setInputValue(String(initialQuantity));
          }
        } else {
          setSubUnit('ml');
          setInputValue('250');
        }
      } else if (unitType === 'length') {
        if (initialQuantity > 0) {
          if (initialQuantity < 1) {
            setSubUnit('cm');
            setInputValue(String(Math.round(initialQuantity * 100)));
          } else {
            setSubUnit('m');
            setInputValue(String(initialQuantity));
          }
        } else {
          setSubUnit('m');
          setInputValue('1');
        }
      } else {
        // Discrete units (PCS, PACK, BOX)
        setSubUnit(baseUnit);
        setInputValue(initialQuantity > 0 ? String(initialQuantity) : '1');
      }
    }
  }, [visible, product, initialQuantity, initialUnitPrice, unitType, baseUnit]);

  if (!visible || !product) return null;

  // Handle switching sub-unit (e.g. g <-> kg, ml <-> L, cm <-> m)
  const handleSwitchSubUnit = (newSubUnit: string) => {
    if (newSubUnit === subUnit) return;
    const currentNum = parseFloat(inputValue) || 0;
    const currentBase = convertSubUnitToBase(currentNum, subUnit);
    const newDisplayVal = convertBaseToSubUnit(currentBase, newSubUnit);
    setSubUnit(newSubUnit);
    setInputValue(newDisplayVal > 0 ? String(newDisplayVal) : '');
  };

  // Parse current input value to base quantity
  const parsedInput = parseFloat(inputValue) || 0;
  const effectiveBaseQty = convertSubUnitToBase(parsedInput, subUnit);
  const maxStock = Math.max(0, product.currentStock);
  const isOverStock = maxStock > 0 && effectiveBaseQty > maxStock;

  // Dynamic Rate Calculation
  const parsedRate = parseFloat(rateValue);
  const effectiveUnitPrice = !isNaN(parsedRate) && parsedRate >= 0 ? parsedRate : product.sellingPrice;
  const isCustomRate = Math.abs(effectiveUnitPrice - product.sellingPrice) > 0.01;
  const subtotal = calculateLineTotal(effectiveUnitPrice, effectiveBaseQty);

  // Stepper adjustments
  const handleIncrement = () => {
    const curr = parseFloat(inputValue) || 0;
    let step = 1;
    if (subUnit === 'g' || subUnit === 'ml') {
      step = curr < 100 ? 10 : 50;
    } else if (subUnit === 'kg' || subUnit === 'L') {
      step = 0.5;
    } else if (subUnit === 'cm') {
      step = 10;
    }
    const next = Math.round((curr + step) * 100) / 100;
    setInputValue(String(next));
  };

  const handleDecrement = () => {
    const curr = parseFloat(inputValue) || 0;
    let step = 1;
    if (subUnit === 'g' || subUnit === 'ml') {
      step = curr <= 100 ? 10 : 50;
    } else if (subUnit === 'kg' || subUnit === 'L') {
      step = 0.5;
    } else if (subUnit === 'cm') {
      step = 10;
    }
    const next = Math.max(0, Math.round((curr - step) * 100) / 100);
    setInputValue(String(next));
  };

  // Quick preset chips
  const handleSelectPreset = (value: number, unitName: string) => {
    setSubUnit(unitName);
    setInputValue(String(value));
  };

  // Quick Amount (₹) helper: "give me ₹50 worth of Bhajiya"
  const handlePresetByRupees = (amount: number) => {
    const activeRate = effectiveUnitPrice > 0 ? effectiveUnitPrice : product.sellingPrice;
    if (activeRate <= 0) return;
    const baseAmount = amount / activeRate;
    if (unitType === 'weight') {
      if (baseAmount < 1) {
        setSubUnit('g');
        setInputValue(String(Math.round(baseAmount * 1000)));
      } else {
        setSubUnit('kg');
        setInputValue(String(parseFloat(baseAmount.toFixed(3))));
      }
    } else if (unitType === 'volume') {
      if (baseAmount < 1) {
        setSubUnit('ml');
        setInputValue(String(Math.round(baseAmount * 1000)));
      } else {
        setSubUnit('L');
        setInputValue(String(parseFloat(baseAmount.toFixed(3))));
      }
    } else {
      setInputValue(String(Math.round(baseAmount * 100) / 100));
    }
  };

  // Quick Rate Adjustments
  const handleAdjustRate = (delta: number) => {
    const curr = parseFloat(rateValue) || product.sellingPrice;
    const next = Math.max(0, Math.round((curr + delta) * 100) / 100);
    setRateValue(String(next));
    setIsEditingRate(true);
  };

  const handleResetRate = () => {
    setRateValue(String(product.sellingPrice));
    setSaveToCatalog(false);
  };

  const handleConfirm = () => {
    if (!product) return;
    const finalQty = effectiveBaseQty <= 0 ? 0 : effectiveBaseQty;
    const finalPrice = isCustomRate ? effectiveUnitPrice : undefined;
    onConfirm(product, finalQty, finalPrice, saveToCatalog);
    onClose();
  };

  const content = (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.backdrop}
    >
      <TouchableOpacity
        style={styles.dismissOverlay}
        onPress={onClose}
        activeOpacity={1}
      />

      <View style={[styles.card, isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' }]}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <View style={[styles.iconCircle, isDarkMode && { backgroundColor: '#202430' }]}>
              <CartIcon size={16} color={isDarkMode ? '#FFFFFF' : Colors.black} />
            </View>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={[styles.title, isDarkMode && { color: '#FFFFFF' }]}>Quantity & Measurement</Text>
              <Text style={[styles.subtitle, isDarkMode && { color: '#94A3B8' }]} numberOfLines={1}>
                {product.name}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <CloseIcon size={18} color={isDarkMode ? '#94A3B8' : Colors.muted} />
          </TouchableOpacity>
        </View>

        {/* Stock & Unit Price Banner with Dynamic Rate Adjustment */}
        <View style={[styles.infoBanner, isDarkMode && { backgroundColor: '#1E2330', borderColor: '#2A3142' }]}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[styles.infoPrice, isDarkMode && { color: '#FFFFFF' }]}>
                ₹{effectiveUnitPrice.toFixed(0)} <Text style={{ fontSize: 11, fontWeight: '500', color: isDarkMode ? '#94A3B8' : '#64748B' }}>/ {baseUnit.toLowerCase()}</Text>
              </Text>
              {isCustomRate && (
                <View style={styles.customRateBadge}>
                  <Text style={styles.customRateBadgeText}>Custom Rate</Text>
                </View>
              )}
            </View>
            <Text style={[styles.unitSubHint, isDarkMode && { color: '#94A3B8' }]}>
              Base billing unit: {baseUnit} {isCustomRate ? `(Catalog: ₹${product.sellingPrice})` : ''}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <View style={[styles.stockPill, isDarkMode && { backgroundColor: 'rgba(16, 185, 129, 0.2)' }]}>
              <Text style={[styles.stockPillText, isDarkMode && { color: '#34D399' }]}>
                {maxStock > 0 ? `${formatQuantityWithUnit(maxStock, product.unit)} stock` : 'Out of stock'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setIsEditingRate(!isEditingRate)}
              style={styles.adjustRateLink}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Text style={[styles.adjustRateLinkText, isDarkMode && { color: '#38BDF8' }]}>
                {isEditingRate ? 'Done' : '⚡ Adjust Rate'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Dynamic Rate Adjuster Section */}
        {isEditingRate && (
          <View style={[styles.rateAdjustBox, isDarkMode && { backgroundColor: '#1A1F2C', borderColor: '#2E384D' }]}>
            <View style={styles.rateAdjustHeader}>
              <Text style={[styles.rateAdjustTitle, isDarkMode && { color: '#E2E8F0' }]}>
                DYNAMIC RATE ADJUSTMENT
              </Text>
              {isCustomRate && (
                <TouchableOpacity onPress={handleResetRate}>
                  <Text style={styles.resetRateText}>Reset to ₹{product.sellingPrice}</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.rateInputRow}>
              <Text style={[styles.rateCurrency, isDarkMode && { color: '#94A3B8' }]}>₹</Text>
              <TextInput
                style={[styles.rateInput, isDarkMode && { color: '#FFFFFF', backgroundColor: '#111318', borderColor: '#333D52' }]}
                value={rateValue}
                onChangeText={(val) => {
                  setRateValue(val.replace(/[^0-9.]/g, ''));
                }}
                keyboardType="decimal-pad"
                placeholder={String(product.sellingPrice)}
                placeholderTextColor="#64748B"
              />
              <Text style={[styles.rateUnitLabel, isDarkMode && { color: '#94A3B8' }]}>
                per {baseUnit.toLowerCase()}
              </Text>
            </View>

            <View style={styles.rateQuickChips}>
              {[-10, -5, +5, +10].map((delta) => (
                <TouchableOpacity
                  key={delta}
                  style={[styles.rateChip, isDarkMode && { backgroundColor: '#252B3B', borderColor: '#3A445C' }]}
                  onPress={() => handleAdjustRate(delta)}
                >
                  <Text style={[styles.rateChipText, isDarkMode && { color: '#E2E8F0' }]}>
                    {delta > 0 ? `+₹${delta}` : `-₹${Math.abs(delta)}`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={styles.saveCatalogRow}
              onPress={() => setSaveToCatalog(!saveToCatalog)}
              activeOpacity={0.8}
            >
              <View style={[styles.checkbox, saveToCatalog && styles.checkboxActive]}>
                {saveToCatalog && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <Text style={[styles.saveCatalogText, isDarkMode && { color: '#94A3B8' }]}>
                Update product base price in store catalog
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Unit Selector Segment (Grams vs KG / ml vs LTR) */}
        {unitType === 'weight' && (
          <View style={[styles.unitToggleRow, isDarkMode && { backgroundColor: '#1E2330' }]}>
            <TouchableOpacity
              style={[styles.unitToggleBtn, subUnit === 'g' && styles.unitToggleBtnActive]}
              onPress={() => handleSwitchSubUnit('g')}
              activeOpacity={0.8}
            >
              <Text style={[styles.unitToggleText, subUnit === 'g' && styles.unitToggleTextActive]}>
                Grams (g)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.unitToggleBtn, subUnit === 'kg' && styles.unitToggleBtnActive]}
              onPress={() => handleSwitchSubUnit('kg')}
              activeOpacity={0.8}
            >
              <Text style={[styles.unitToggleText, subUnit === 'kg' && styles.unitToggleTextActive]}>
                Kilograms (kg)
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {unitType === 'volume' && (
          <View style={[styles.unitToggleRow, isDarkMode && { backgroundColor: '#1E2330' }]}>
            <TouchableOpacity
              style={[styles.unitToggleBtn, subUnit === 'ml' && styles.unitToggleBtnActive]}
              onPress={() => handleSwitchSubUnit('ml')}
              activeOpacity={0.8}
            >
              <Text style={[styles.unitToggleText, subUnit === 'ml' && styles.unitToggleTextActive]}>
                Milliliters (ml)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.unitToggleBtn, subUnit === 'L' && styles.unitToggleBtnActive]}
              onPress={() => handleSwitchSubUnit('L')}
              activeOpacity={0.8}
            >
              <Text style={[styles.unitToggleText, subUnit === 'L' && styles.unitToggleTextActive]}>
                Liters (L)
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {unitType === 'length' && (
          <View style={[styles.unitToggleRow, isDarkMode && { backgroundColor: '#1E2330' }]}>
            <TouchableOpacity
              style={[styles.unitToggleBtn, subUnit === 'cm' && styles.unitToggleBtnActive]}
              onPress={() => handleSwitchSubUnit('cm')}
              activeOpacity={0.8}
            >
              <Text style={[styles.unitToggleText, subUnit === 'cm' && styles.unitToggleTextActive]}>
                Centimeters (cm)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.unitToggleBtn, subUnit === 'm' && styles.unitToggleBtnActive]}
              onPress={() => handleSwitchSubUnit('m')}
              activeOpacity={0.8}
            >
              <Text style={[styles.unitToggleText, subUnit === 'm' && styles.unitToggleTextActive]}>
                Meters (m)
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Stepper & Numeric Input */}
        <View style={styles.inputSection}>
          <TouchableOpacity
            style={[styles.stepBtn, parsedInput <= 0 && styles.stepBtnDisabled, isDarkMode && { backgroundColor: '#1E2330', borderColor: '#2E3544' }]}
            onPress={handleDecrement}
            disabled={parsedInput <= 0}
            activeOpacity={0.7}
          >
            <MinusIcon size={16} color={parsedInput <= 0 ? Colors.muted : (isDarkMode ? '#FFFFFF' : Colors.black)} strokeWidth={2.5} />
          </TouchableOpacity>

          <View style={[styles.inputWrap, isDarkMode && { backgroundColor: '#12141A', borderColor: '#2E3544' }]}>
            <TextInput
              style={[styles.numericInput, isDarkMode && { color: '#FFFFFF' }]}
              value={inputValue}
              onChangeText={(text) => {
                // allow numeric with at most one decimal point
                const sanitized = text.replace(/[^0-9.]/g, '');
                // prevent multiple dots
                const parts = sanitized.split('.');
                if (parts.length > 2) return;
                setInputValue(sanitized);
              }}
              keyboardType="decimal-pad"
              autoFocus
              selectTextOnFocus
              maxLength={7}
              placeholder="0"
              placeholderTextColor={Colors.muted}
            />
            <View style={[styles.unitBadge, isDarkMode && { backgroundColor: '#202430' }]}>
              <Text style={[styles.unitLabel, isDarkMode && { color: '#38BDF8' }]}>{subUnit}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.stepBtn, isDarkMode && { backgroundColor: '#1E2330', borderColor: '#2E3544' }]}
            onPress={handleIncrement}
            activeOpacity={0.7}
          >
            <PlusIcon size={16} color={isDarkMode ? '#FFFFFF' : Colors.black} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        {/* Over Stock Warning */}
        {isOverStock && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              Entered amount exceeds available stock ({formatQuantityWithUnit(maxStock, product.unit)}).
            </Text>
          </View>
        )}

        {/* Quick Presets Section */}
        <View style={styles.presetsSection}>
          <Text style={[styles.presetsSectionTitle, isDarkMode && { color: '#94A3B8' }]}>
            QUICK PRESETS
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickAddRow}>
            {unitType === 'weight' && (
              <>
                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'g' && inputValue === '10' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(10, 'g')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'g' && inputValue === '10' && styles.quickAddChipTextActive]}>
                    10g
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'g' && inputValue === '50' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(50, 'g')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'g' && inputValue === '50' && styles.quickAddChipTextActive]}>
                    50g
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'g' && inputValue === '100' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(100, 'g')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'g' && inputValue === '100' && styles.quickAddChipTextActive]}>
                    100g
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'g' && inputValue === '250' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(250, 'g')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'g' && inputValue === '250' && styles.quickAddChipTextActive]}>
                    250g
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'g' && inputValue === '500' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(500, 'g')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'g' && inputValue === '500' && styles.quickAddChipTextActive]}>
                    500g
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'kg' && inputValue === '1' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(1, 'kg')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'kg' && inputValue === '1' && styles.quickAddChipTextActive]}>
                    1 kg
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'kg' && inputValue === '2' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(2, 'kg')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'kg' && inputValue === '2' && styles.quickAddChipTextActive]}>
                    2 kg
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {unitType === 'volume' && (
              <>
                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'ml' && inputValue === '100' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(100, 'ml')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'ml' && inputValue === '100' && styles.quickAddChipTextActive]}>
                    100ml
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'ml' && inputValue === '250' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(250, 'ml')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'ml' && inputValue === '250' && styles.quickAddChipTextActive]}>
                    250ml
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'ml' && inputValue === '500' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(500, 'ml')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'ml' && inputValue === '500' && styles.quickAddChipTextActive]}>
                    500ml
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'L' && inputValue === '1' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(1, 'L')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'L' && inputValue === '1' && styles.quickAddChipTextActive]}>
                    1 L
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'L' && inputValue === '2' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(2, 'L')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'L' && inputValue === '2' && styles.quickAddChipTextActive]}>
                    2 L
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {unitType === 'length' && (
              <>
                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'cm' && inputValue === '25' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(25, 'cm')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'cm' && inputValue === '25' && styles.quickAddChipTextActive]}>
                    25cm
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'cm' && inputValue === '50' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(50, 'cm')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'cm' && inputValue === '50' && styles.quickAddChipTextActive]}>
                    50cm
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'm' && inputValue === '1' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(1, 'm')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'm' && inputValue === '1' && styles.quickAddChipTextActive]}>
                    1m
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.quickAddChip, subUnit === 'm' && inputValue === '2' && styles.quickAddChipActive]}
                  onPress={() => handleSelectPreset(2, 'm')}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAddChipText, subUnit === 'm' && inputValue === '2' && styles.quickAddChipTextActive]}>
                    2m
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {unitType === 'discrete' && (
              <>
                {[1, 2, 5, 10, 20, 50].map((num) => (
                  <TouchableOpacity
                    key={num}
                    style={[styles.quickAddChip, inputValue === String(num) && styles.quickAddChipActive]}
                    onPress={() => setInputValue(String(num))}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.quickAddChipText, inputValue === String(num) && styles.quickAddChipTextActive]}>
                      {num} {baseUnit.toLowerCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </>
            )}
          </ScrollView>

          {/* Quick Rupees / Amount Helpers for weighed/measured items */}
          {unitType !== 'discrete' && product.sellingPrice > 0 && (
            <View style={{ marginTop: 8 }}>
              <Text style={[styles.amountHelperLabel, isDarkMode && { color: '#64748B' }]}>
                BY AMOUNT (₹ VALUE)
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.amountHelperRow}>
                {[10, 20, 50, 100, 200].map((amt) => (
                  <TouchableOpacity
                    key={amt}
                    style={[styles.amountChip, isDarkMode && { backgroundColor: '#1E2330', borderColor: '#2E3544' }]}
                    onPress={() => handlePresetByRupees(amt)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.amountChipText, isDarkMode && { color: '#E2E8F0' }]}>₹{amt}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Live Calculation Preview Banner */}
        <View style={[styles.calcBanner, isDarkMode && { backgroundColor: '#12141A', borderColor: '#2A2E39' }]}>
          <View style={styles.calcLeft}>
            <Text style={[styles.calcTitle, isDarkMode && { color: '#94A3B8' }]}>CALCULATED BILLING</Text>
            <Text style={[styles.calcMeasure, isDarkMode && { color: '#FFFFFF' }]}>
              {formatQuantityWithUnit(effectiveBaseQty, product.unit)}
              {unitType !== 'discrete' ? (
                <Text style={{ fontSize: 11, fontWeight: '500', color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                  {' '}(= {parseFloat(effectiveBaseQty.toFixed(4))} {baseUnit.toLowerCase()})
                </Text>
              ) : null}
            </Text>
            <Text style={[styles.calcRate, isDarkMode && { color: '#94A3B8' }]}>
              @ ₹{effectiveUnitPrice.toFixed(2)} per {baseUnit.toLowerCase()}
            </Text>
          </View>
          <View style={styles.calcRight}>
            <Text style={[styles.calcTotalLabel, isDarkMode && { color: '#94A3B8' }]}>Item Total</Text>
            <Text style={[styles.calcTotalAmount, isDarkMode && { color: '#38BDF8' }]}>
              ₹{subtotal.toFixed(2)}
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.cancelBtn, isDarkMode && { backgroundColor: '#1E2330', borderColor: '#2E3544' }]}
            onPress={onClose}
            activeOpacity={0.75}
          >
            <Text style={[styles.cancelBtnText, isDarkMode && { color: '#94A3B8' }]}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.confirmBtn, effectiveBaseQty <= 0 && styles.confirmBtnDisabled]}
            onPress={handleConfirm}
            disabled={effectiveBaseQty <= 0}
            activeOpacity={0.8}
          >
            <Text style={styles.confirmBtnText}>
              Add {formatQuantityWithUnit(effectiveBaseQty, product.unit)} • ₹{subtotal.toFixed(2)}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );

  if (isModal) {
    return (
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        {content}
      </Modal>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  dismissOverlay: {
    flex: 1,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 34 : 22,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F3F5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.black,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.muted,
    fontWeight: '500',
  },
  closeBtn: {
    padding: 4,
  },
  infoBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  infoPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.black,
  },
  unitSubHint: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  stockPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.greenBg,
  },
  stockPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.greenText,
  },
  unitToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 12,
  },
  unitToggleBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  unitToggleBtnActive: {
    backgroundColor: Colors.black,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  unitToggleText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  unitToggleTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  inputSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBtnDisabled: {
    opacity: 0.4,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
  },
  numericInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: Colors.black,
    textAlign: 'center',
    paddingVertical: 0,
  },
  unitBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  unitLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  warningBox: {
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: 8,
    marginBottom: 10,
  },
  warningText: {
    fontSize: 11,
    color: '#92400E',
    fontWeight: '600',
    textAlign: 'center',
  },
  presetsSection: {
    marginBottom: 12,
  },
  presetsSectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  quickAddRow: {
    flexDirection: 'row',
    gap: 6,
  },
  quickAddChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickAddChipActive: {
    backgroundColor: Colors.black,
    borderColor: Colors.black,
  },
  quickAddChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.black,
  },
  quickAddChipTextActive: {
    color: '#FFFFFF',
  },
  amountHelperLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  amountHelperRow: {
    flexDirection: 'row',
    gap: 6,
  },
  amountChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  amountChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  calcBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginBottom: 14,
  },
  calcLeft: {
    flex: 1,
  },
  calcTitle: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#15803D',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  calcMeasure: {
    fontSize: 15,
    fontWeight: '800',
    color: '#14532D',
  },
  calcRate: {
    fontSize: 10.5,
    color: '#166534',
    marginTop: 1,
  },
  calcRight: {
    alignItems: 'flex-end',
  },
  calcTotalLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#15803D',
    marginBottom: 1,
  },
  calcTotalAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#14532D',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  confirmBtn: {
    flex: 2,
    height: 46,
    borderRadius: 12,
    backgroundColor: Colors.black,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  confirmBtnDisabled: {
    opacity: 0.4,
  },
  confirmBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  customRateBadge: {
    marginLeft: 6,
    backgroundColor: '#38BDF8',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  customRateBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0F172A',
  },
  adjustRateLink: {
    marginTop: 4,
    paddingVertical: 2,
  },
  adjustRateLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284C7',
  },
  rateAdjustBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginBottom: 10,
  },
  rateAdjustHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  rateAdjustTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.5,
  },
  resetRateText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#EF4444',
  },
  rateInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  rateCurrency: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginRight: 4,
  },
  rateInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  rateUnitLabel: {
    fontSize: 12,
    color: '#64748B',
    marginLeft: 8,
    fontWeight: '500',
  },
  rateQuickChips: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  rateChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingVertical: 5,
    alignItems: 'center',
  },
  rateChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E293B',
  },
  saveCatalogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 2,
  },
  checkbox: {
    width: 16,
    height: 16,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: '#64748B',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  checkboxActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 12,
  },
  saveCatalogText: {
    fontSize: 11,
    color: '#64748B',
  },
});

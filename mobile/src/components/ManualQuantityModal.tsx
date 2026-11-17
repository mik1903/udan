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
} from 'react-native';
import { Product } from '../types';
import { CloseIcon, PlusIcon, MinusIcon, CartIcon } from './Icons';
import { Colors } from '../theme/colors';

interface ManualQuantityModalProps {
  visible: boolean;
  product: Product | null;
  initialQuantity?: number;
  onClose: () => void;
  onConfirm: (product: Product, quantity: number) => void;
  isModal?: boolean; // if false, renders as an overlay (for use inside another Modal)
}

export function ManualQuantityModal({
  visible,
  product,
  initialQuantity = 1,
  onClose,
  onConfirm,
  isModal = true,
}: ManualQuantityModalProps) {
  const [quantityStr, setQuantityStr] = useState<string>('1');

  useEffect(() => {
    if (visible && product) {
      setQuantityStr(initialQuantity > 0 ? initialQuantity.toString() : '1');
    }
  }, [visible, product, initialQuantity]);

  if (!visible || !product) return null;

  const parsedQty = parseInt(quantityStr.replace(/[^0-9]/g, ''), 10) || 0;
  const maxStock = Math.max(0, product.currentStock);
  const isOverStock = parsedQty > maxStock;
  const effectiveQty = isOverStock ? maxStock : parsedQty;
  const subtotal = effectiveQty * product.sellingPrice;

  function handleIncrement() {
    const next = Math.min(maxStock, parsedQty + 1);
    setQuantityStr(next.toString());
  }

  function handleDecrement() {
    const next = Math.max(0, parsedQty - 1);
    setQuantityStr(next.toString());
  }

  function handleQuickAdd(delta: number) {
    const next = Math.min(maxStock, parsedQty + delta);
    setQuantityStr(next.toString());
  }

  function handleSetMax() {
    setQuantityStr(maxStock.toString());
  }

  function handleConfirm() {
    if (!product) return;
    if (parsedQty <= 0) {
      onConfirm(product, 0);
    } else {
      onConfirm(product, effectiveQty);
    }
    onClose();
  }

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

      <View style={styles.card}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <View style={styles.iconCircle}>
              <CartIcon size={16} color={Colors.black} />
            </View>
            <View>
              <Text style={styles.title}>Enter Quantity</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {product.name}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <CloseIcon size={18} color={Colors.muted} />
          </TouchableOpacity>
        </View>

        {/* Stock & Unit Price Pill */}
        <View style={styles.infoBanner}>
          <Text style={styles.infoPrice}>₹{product.sellingPrice.toFixed(0)} / unit</Text>
          <View style={styles.stockPill}>
            <Text style={styles.stockPillText}>
              {maxStock > 0 ? `${maxStock} in stock` : 'Out of stock'}
            </Text>
          </View>
        </View>

        {/* Stepper & Numeric Input */}
        <View style={styles.inputSection}>
          <TouchableOpacity
            style={[styles.stepBtn, parsedQty <= 0 && styles.stepBtnDisabled]}
            onPress={handleDecrement}
            disabled={parsedQty <= 0}
            activeOpacity={0.7}
          >
            <MinusIcon size={16} color={parsedQty <= 0 ? Colors.muted : Colors.black} strokeWidth={2.5} />
          </TouchableOpacity>

          <View style={styles.inputWrap}>
            <TextInput
              style={styles.numericInput}
              value={quantityStr}
              onChangeText={(text) => setQuantityStr(text.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              autoFocus
              selectTextOnFocus
              maxLength={4}
              placeholder="0"
              placeholderTextColor={Colors.muted}
            />
            <Text style={styles.unitLabel}>{product.unit || 'units'}</Text>
          </View>

          <TouchableOpacity
            style={[styles.stepBtn, parsedQty >= maxStock && styles.stepBtnDisabled]}
            onPress={handleIncrement}
            disabled={parsedQty >= maxStock}
            activeOpacity={0.7}
          >
            <PlusIcon size={16} color={parsedQty >= maxStock ? Colors.muted : Colors.black} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        {/* Over Stock Warning */}
        {isOverStock && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              Entered amount exceeds stock. Will cap at {maxStock}.
            </Text>
          </View>
        )}

        {/* Quick Add Presets */}
        <View style={styles.quickAddRow}>
          {[5, 10, 25, 50].map((num) => (
            <TouchableOpacity
              key={num}
              style={styles.quickAddChip}
              onPress={() => handleQuickAdd(num)}
              activeOpacity={0.75}
            >
              <Text style={styles.quickAddChipText}>+{num}</Text>
            </TouchableOpacity>
          ))}
          {maxStock > 0 && (
            <TouchableOpacity
              style={[styles.quickAddChip, styles.maxChip]}
              onPress={handleSetMax}
              activeOpacity={0.75}
            >
              <Text style={[styles.quickAddChipText, styles.maxChipText]}>Max</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Subtotal Preview */}
        <View style={styles.subtotalRow}>
          <Text style={styles.subtotalLabel}>Item Subtotal</Text>
          <Text style={styles.subtotalAmount}>₹{subtotal.toFixed(2)}</Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={onClose}
            activeOpacity={0.8}
          >
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.confirmBtn,
              parsedQty === 0 ? styles.removeBtn : undefined,
            ]}
            onPress={handleConfirm}
            activeOpacity={0.85}
          >
            <Text style={styles.confirmBtnText}>
              {parsedQty === 0
                ? 'Remove Item'
                : `Set Quantity (${effectiveQty})`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );

  if (!isModal) {
    return <View style={StyleSheet.absoluteFill}>{content}</View>;
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 12, 14, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  dismissOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 10,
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
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.muted,
    fontWeight: '500',
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F1F3F5',
  },
  infoBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  infoPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.black,
  },
  stockPill: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  stockPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  inputSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    marginBottom: 12,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBtnDisabled: {
    opacity: 0.4,
  },
  inputWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: Colors.black,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
    minWidth: 110,
  },
  numericInput: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.black,
    textAlign: 'center',
    minWidth: 60,
    padding: 0,
    height: 34,
  },
  unitLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginTop: 4,
  },
  warningBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 12,
  },
  warningText: {
    fontSize: 11,
    color: '#D97706',
    fontWeight: '600',
    textAlign: 'center',
  },
  quickAddRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 14,
  },
  quickAddChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  quickAddChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.black,
  },
  maxChip: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  maxChipText: {
    color: '#B45309',
  },
  subtotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F3F5',
    marginBottom: 14,
  },
  subtotalLabel: {
    fontSize: 12.5,
    color: Colors.muted,
    fontWeight: '600',
  },
  subtotalAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.black,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#F1F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.muted,
  },
  confirmBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: Colors.black,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  removeBtn: {
    backgroundColor: '#DC2626',
  },
  confirmBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Vibration,
  Platform,
} from 'react-native';
import { QrCodeIcon, BanknoteIcon, CartIcon, ZapIcon } from './Icons';
import { Colors } from '../theme/colors';

interface QuickNumpadViewProps {
  onQuickCashCheckout: (amount: number, note: string) => void;
  onQuickUpiCheckout: (amount: number, note: string) => void;
  onAddToCart?: (name: string, amount: number) => void;
  hapticEnabled?: boolean;
  isDarkMode?: boolean;
}

export function QuickNumpadView({
  onQuickCashCheckout,
  onQuickUpiCheckout,
  onAddToCart,
  hapticEnabled = true,
  isDarkMode = false,
}: QuickNumpadViewProps) {
  const [displayValue, setDisplayValue] = useState<string>('0');
  const [expression, setExpression] = useState<string>('');
  const [note, setNote] = useState<string>('');

  const triggerHaptic = () => {
    if (hapticEnabled) {
      if (Platform.OS === 'ios') {
        Vibration.vibrate();
      } else {
        Vibration.vibrate(12);
      }
    }
  };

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
    if (current > 0) {
      setExpression(`${current} ${op} `);
      setDisplayValue('0');
    }
  };

  const currentAmount = parseFloat(displayValue) || 0;

  const handleCash = () => {
    if (currentAmount <= 0) return;
    onQuickCashCheckout(currentAmount, note.trim() || 'Quick Sale');
    setDisplayValue('0');
    setExpression('');
    setNote('');
  };

  const handleUpi = () => {
    if (currentAmount <= 0) return;
    onQuickUpiCheckout(currentAmount, note.trim() || 'Quick Sale');
    setDisplayValue('0');
    setExpression('');
    setNote('');
  };

  const handleAddCart = () => {
    if (currentAmount <= 0 || !onAddToCart) return;
    onAddToCart(note.trim() || 'Quick Sale', currentAmount);
    setDisplayValue('0');
    setExpression('');
    setNote('');
  };

  return (
    <View style={[styles.container, isDarkMode && { backgroundColor: '#0B0D13' }]}>
      {/* Till Display Screen */}
      <View style={[styles.displayCard, isDarkMode && { backgroundColor: '#16181F', borderWidth: 1, borderColor: '#2A2E39' }]}>
        <View style={styles.displayTopRow}>
          <View style={styles.badgeRow}>
            <View style={styles.quickBadge}>
              <ZapIcon size={12} color="#10B981" />
              <Text style={styles.quickBadgeText}>QUICK BILL / NUMPAD</Text>
            </View>
          </View>
          {expression ? <Text style={styles.expressionText}>{expression}</Text> : null}
        </View>

        <View style={styles.amountDisplayRow}>
          <Text style={styles.currencySymbol}>₹</Text>
          <Text style={styles.amountNumber} numberOfLines={1} adjustsFontSizeToFit>
            {displayValue}
          </Text>
        </View>

        {/* Optional Note / Item Description */}
        <TextInput
          style={[styles.noteInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}
          placeholder="Add remark (e.g. Chai, Samosa, Fruits)..."
          placeholderTextColor="#94A3B8"
          value={note}
          onChangeText={setNote}
          maxLength={40}
        />
      </View>

      {/* Preset Quick-Add Amount Chips */}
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

      {/* Numpad Keypad Matrix */}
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

      {/* Instant Checkout Action Buttons */}
      <View style={styles.actionsContainer}>
        {onAddToCart && (
          <TouchableOpacity
            style={[
              styles.addToCartBtn,
              currentAmount <= 0 && styles.disabledBtn,
              isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
            ]}
            onPress={handleAddCart}
            disabled={currentAmount <= 0}
            activeOpacity={0.8}
          >
            <CartIcon size={16} color={currentAmount > 0 ? (isDarkMode ? '#FFFFFF' : '#1E293B') : '#94A3B8'} strokeWidth={2.4} />
            <Text style={[
              styles.addToCartBtnText,
              currentAmount <= 0 && styles.disabledBtnText,
              isDarkMode && currentAmount > 0 && { color: '#FFFFFF' },
            ]}>
              Add to Cart
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.primaryActionsRow}>
          <TouchableOpacity
            style={[styles.cashActionBtn, currentAmount <= 0 && styles.disabledBtn]}
            onPress={handleCash}
            disabled={currentAmount <= 0}
            activeOpacity={0.85}
          >
            <BanknoteIcon size={18} color="#FFFFFF" strokeWidth={2.5} />
            <View>
              <Text style={styles.cashBtnLabel}>CASH SALE</Text>
              <Text style={styles.actionBtnAmount}>
                {currentAmount > 0 ? `₹${currentAmount.toFixed(0)}` : 'Enter Amount'}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.upiActionBtn,
              currentAmount <= 0 && styles.disabledBtn,
              isDarkMode && { backgroundColor: '#FFFFFF', shadowColor: '#FFFFFF' },
            ]}
            onPress={handleUpi}
            disabled={currentAmount <= 0}
            activeOpacity={0.85}
          >
            <QrCodeIcon size={18} color={isDarkMode ? '#0F1115' : '#FFFFFF'} strokeWidth={2.5} />
            <View>
              <Text style={[styles.upiBtnLabel, isDarkMode && { color: 'rgba(15, 17, 21, 0.85)' }]}>DYNAMIC UPI QR</Text>
              <Text style={[styles.actionBtnAmount, isDarkMode && { color: '#0F1115' }]}>
                {currentAmount > 0 ? `₹${currentAmount.toFixed(0)}` : 'Enter Amount'}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 8,
    justifyContent: 'space-between',
  },
  displayCard: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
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
    marginBottom: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  quickBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#10B981',
    letterSpacing: 0.5,
  },
  expressionText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  amountDisplayRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'flex-end',
    marginVertical: 2,
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: '700',
    color: '#10B981',
    marginRight: 5,
  },
  amountNumber: {
    fontSize: 34,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  noteInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: '#F8FAFC',
    fontSize: 12,
    marginTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  presetChipsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
    gap: 5,
  },
  presetChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1E293B',
  },
  keypadMatrix: {
    gap: 6,
    marginVertical: 2,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 6,
  },
  keyBtn: {
    flex: 1,
    height: 44,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  keyText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  operatorKeyBtn: {
    flex: 1,
    height: 44,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  operatorKeyText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#334155',
  },
  clearKeyBtn: {
    flex: 1,
    height: 44,
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  clearKeyText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#DC2626',
  },
  backspaceKeyBtn: {
    flex: 1,
    height: 44,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  backspaceKeyText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#475569',
  },
  actionsContainer: {
    gap: 6,
    marginTop: 4,
  },
  addToCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 7,
  },
  addToCartBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  primaryActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cashActionBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  cashBtnLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.95)',
    letterSpacing: 0.5,
  },
  upiActionBtn: {
    flex: 1.2,
    backgroundColor: '#0F1115',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  upiBtnLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.95)',
    letterSpacing: 0.5,
  },
  actionBtnAmount: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  disabledBtnText: {
    color: '#94A3B8',
  },
});

import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
  Alert,
} from 'react-native';
import { ParkedCart } from '../types';
import {
  CloseIcon,
  PauseIcon,
  TrashIcon,
  ArrowRightIcon,
  EditIcon,
  CheckIcon,
  CartIcon,
  PlusIcon,
} from './Icons';
import { Colors } from '../theme/colors';

interface ParkedCartsModalProps {
  visible: boolean;
  carts: ParkedCart[];
  activeCartId: string;
  onSelectCart: (cartId: string) => void;
  onAddNewCart: () => void;
  onDeleteCart: (cartId: string, cartName: string) => void;
  onRenameCart: (cartId: string, newName: string, customerNote?: string) => void;
  onQuickCheckoutParkedCart: (cartId: string) => void;
  onClose: () => void;
}

export function ParkedCartsModal({
  visible,
  carts,
  activeCartId,
  onSelectCart,
  onAddNewCart,
  onDeleteCart,
  onRenameCart,
  onQuickCheckoutParkedCart,
  onClose,
}: ParkedCartsModalProps) {
  const [editingCartId, setEditingCartId] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');

  const startEditing = (cart: ParkedCart) => {
    setEditingCartId(cart.id);
    setEditName(cart.name);
    setEditNote(cart.customerNote || '');
  };

  const saveEditing = (cartId: string) => {
    onRenameCart(cartId, editName.trim() || 'Customer', editNote.trim() || undefined);
    setEditingCartId(null);
  };

  const promptDiscard = (cart: ParkedCart) => {
    Alert.alert(
      `Discard ${cart.name}?`,
      `Are you sure you want to discard this held cart with ${cart.items.length} items? This cannot be undone.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => onDeleteCart(cart.id, cart.name),
        },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={styles.headerIconCircle}>
                <PauseIcon size={18} color="#92400E" strokeWidth={2.4} />
              </View>
              <View>
                <Text style={styles.modalTitle}>Parked Carts & Customer Tabs</Text>
                <Text style={styles.modalSubtitle}>
                  {carts.length} active {carts.length === 1 ? 'tab' : 'tabs'} in checkout queue
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
              <CloseIcon size={18} color={Colors.muted} />
            </TouchableOpacity>
          </View>

          {/* Carts List */}
          <ScrollView style={styles.scrollList} contentContainerStyle={{ paddingBottom: 24 }}>
            {carts.map((cart, index) => {
              const isActive = cart.id === activeCartId;
              const itemCount = cart.items.reduce((sum, it) => sum + it.quantity, 0);
              const subtotal = cart.items.reduce((sum, it) => sum + it.product.sellingPrice * it.quantity, 0);
              const isEditing = editingCartId === cart.id;

              return (
                <View
                  key={cart.id}
                  style={[styles.cartCard, isActive && styles.cartCardActive]}
                >
                  {/* Card Header */}
                  <View style={styles.cardHeaderRow}>
                    {isEditing ? (
                      <View style={{ flex: 1, gap: 6 }}>
                        <TextInput
                          style={styles.nameInput}
                          value={editName}
                          onChangeText={setEditName}
                          placeholder="Customer or Table name"
                          autoFocus
                        />
                        <TextInput
                          style={styles.noteInput}
                          value={editNote}
                          onChangeText={setEditNote}
                          placeholder="Optional note (e.g. Red shirt, Milk pending)"
                        />
                      </View>
                    ) : (
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={styles.cardName}>{cart.name}</Text>
                          {isActive && (
                            <View style={styles.currentActiveBadge}>
                              <Text style={styles.currentActiveBadgeText}>CURRENT TAB</Text>
                            </View>
                          )}
                        </View>
                        {cart.customerNote ? (
                          <Text style={styles.cardNote}>Note: {cart.customerNote}</Text>
                        ) : null}
                      </View>
                    )}

                    <View style={styles.cardActionsRow}>
                      {isEditing ? (
                        <TouchableOpacity
                          style={styles.saveEditBtn}
                          onPress={() => saveEditing(cart.id)}
                          activeOpacity={0.8}
                        >
                          <CheckIcon size={14} color="#FFFFFF" strokeWidth={2.5} />
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          style={styles.editBtn}
                          onPress={() => startEditing(cart)}
                          activeOpacity={0.7}
                        >
                          <EditIcon size={14} color="#64748B" />
                        </TouchableOpacity>
                      )}

                      {carts.length > 1 && (
                        <TouchableOpacity
                          style={styles.discardBtn}
                          onPress={() => promptDiscard(cart)}
                          activeOpacity={0.7}
                        >
                          <TrashIcon size={14} color="#EF4444" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  {/* Items Preview */}
                  <View style={styles.itemsPreviewBox}>
                    {cart.items.length === 0 ? (
                      <Text style={styles.emptyItemsText}>Empty cart (0 items)</Text>
                    ) : (
                      cart.items.map((it) => (
                        <View key={it.product.id} style={styles.itemPreviewRow}>
                          <Text style={styles.itemQtyPill}>{it.quantity}x</Text>
                          <Text style={styles.itemName} numberOfLines={1}>
                            {it.product.name}
                          </Text>
                          <Text style={styles.itemPrice}>
                            ₹{(it.product.sellingPrice * it.quantity).toFixed(2)}
                          </Text>
                        </View>
                      ))
                    )}
                  </View>

                  {/* Summary & Action Buttons */}
                  <View style={styles.cardFooter}>
                    <View>
                      <Text style={styles.footerCount}>
                        {itemCount} {itemCount === 1 ? 'item' : 'items'}
                      </Text>
                      <Text style={styles.footerTotal}>₹{subtotal.toFixed(2)}</Text>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {!isActive && (
                        <TouchableOpacity
                          style={styles.resumeBtn}
                          onPress={() => {
                            onSelectCart(cart.id);
                            onClose();
                          }}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.resumeBtnText}>Resume</Text>
                        </TouchableOpacity>
                      )}

                      {itemCount > 0 && (
                        <TouchableOpacity
                          style={styles.checkoutBtn}
                          onPress={() => {
                            onSelectCart(cart.id);
                            onClose();
                            setTimeout(() => {
                              onQuickCheckoutParkedCart(cart.id);
                            }, 200);
                          }}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.checkoutBtnText}>Checkout</Text>
                          <ArrowRightIcon size={12} color="#FFFFFF" strokeWidth={2.5} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          {/* Bottom Action: New Customer Cart */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={styles.newCartBtn}
              onPress={() => {
                onAddNewCart();
                onClose();
              }}
              activeOpacity={0.85}
            >
              <PlusIcon size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.newCartBtnText}>Open New Customer Tab</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollList: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  cartCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cartCardActive: {
    borderColor: '#000000',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#000000',
  },
  cardNote: {
    fontSize: 12,
    color: '#D97706',
    fontWeight: '600',
    marginTop: 2,
  },
  currentActiveBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  currentActiveBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.5,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveEditBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#000000',
  },
  noteInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    color: '#475569',
  },
  itemsPreviewBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    gap: 6,
    marginBottom: 12,
  },
  emptyItemsText: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  itemPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemQtyPill: {
    fontSize: 11,
    fontWeight: '800',
    backgroundColor: '#F1F5F9',
    color: '#334155',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  itemName: {
    flex: 1,
    fontSize: 12.5,
    color: '#1E293B',
    fontWeight: '500',
  },
  itemPrice: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#000000',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerCount: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  footerTotal: {
    fontSize: 17,
    fontWeight: '900',
    color: '#000000',
  },
  resumeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  resumeBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#000000',
  },
  checkoutBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  newCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#000000',
    paddingVertical: 13,
    borderRadius: 12,
  },
  newCartBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

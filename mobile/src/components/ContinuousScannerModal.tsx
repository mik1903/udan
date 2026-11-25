import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  TextInput,
  ScrollView,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';
// Safe dynamic require for expo-camera so the app does not crash if native module is absent (e.g. simulator)
let CameraView: any = null;
let useCameraPermissions: () => [any, () => Promise<any>] = () => [{ granted: true }, async () => ({ granted: true })];
type BarcodeScanningResult = { data: string; type: string };

try {
  const expoCam = require('expo-camera');
  if (expoCam && expoCam.CameraView) {
    CameraView = expoCam.CameraView;
    if (expoCam.useCameraPermissions) {
      useCameraPermissions = expoCam.useCameraPermissions;
    }
  }
} catch (e) {
  // Native ExpoCamera module not linked
}
import { Product, CartItem } from '../types';
import { scannerAudio } from '../services/scannerAudioService';
import {
  CloseIcon,
  FlashlightIcon,
  VolumeIcon,
  VolumeMuteIcon,
  CameraFlipIcon,
  BarcodeIcon,
  PlusIcon,
  MinusIcon,
  TrashIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  ArrowRightIcon,
} from './Icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const RETICLE_SIZE = Math.min(SCREEN_WIDTH - 64, 280);

interface ContinuousScannerModalProps {
  visible: boolean;
  onClose: () => void;
  products: Product[];
  cart: CartItem[];
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (product: Product, quantity: number) => void;
  onRemoveFromCart: (productId: string) => void;
  onOpenCheckout: () => void;
  hapticsEnabled?: boolean;
  onAddCustomItem?: (name: string, price: number) => void;
}

export function ContinuousScannerModal({
  visible,
  onClose,
  products,
  cart,
  onAddToCart,
  onUpdateQuantity,
  onRemoveFromCart,
  onOpenCheckout,
  hapticsEnabled = true,
  onAddCustomItem,
}: ContinuousScannerModalProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'back' | 'front'>('back');
  const [manualCodeInput, setManualCodeInput] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);

  // Scan feedback states
  const [flashSuccess, setFlashSuccess] = useState(false);
  const [flashError, setFlashError] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'SUCCESS' | 'ERROR' | 'INFO';
    title: string;
    message: string;
  } | null>(null);

  // Unregistered barcode prompt state
  const [unregisteredBarcode, setUnregisteredBarcode] = useState<string | null>(null);
  const [customPriceInput, setCustomPriceInput] = useState('');
  const [customNameInput, setCustomNameInput] = useState('');

  // Scanning laser animation
  const laserAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Smart multi-item debounce refs
  const lastScannedRef = useRef<{ barcode: string; time: number }>({ barcode: '', time: 0 });
  const bannerTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (visible) {
      scannerAudio.init();
      // Start animated laser sweep
      const laserLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(laserAnim, {
            toValue: RETICLE_SIZE - 4,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(laserAnim, {
            toValue: 0,
            duration: 1500,
            useNativeDriver: true,
          }),
        ])
      );
      laserLoop.start();

      // Start live indicator pulse
      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.3,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      pulseLoop.start();

      return () => {
        laserLoop.stop();
        pulseLoop.stop();
      };
    }
  }, [visible]);

  // Sync mute state
  const handleToggleSound = () => {
    const next = !soundMuted;
    setSoundMuted(next);
    scannerAudio.setMuted(next);
  };

  const showBanner = (type: 'SUCCESS' | 'ERROR' | 'INFO', title: string, message: string) => {
    if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
    setFeedbackBanner({ type, title, message });
    bannerTimeoutRef.current = setTimeout(() => {
      setFeedbackBanner(null);
    }, 2800);
  };

  const processBarcode = (scannedCode: string) => {
    const code = scannedCode.trim();
    if (!code) return;

    // Intelligent Multi-item Debounce
    const now = Date.now();
    const isSameCode = lastScannedRef.current.barcode === code;
    const elapsed = now - lastScannedRef.current.time;

    // Cooldown: 1200ms for exact duplicate, immediate (0ms) for different item
    if (isSameCode && elapsed < 1200) {
      return;
    }
    lastScannedRef.current = { barcode: code, time: now };

    // Search catalog by barcode or exact SKU
    const matchedProduct = products.find(
      (p) =>
        (p.barcode && p.barcode.trim().toLowerCase() === code.toLowerCase()) ||
        (p.sku && p.sku.trim().toLowerCase() === code.toLowerCase())
    );

    if (matchedProduct) {
      // Check stock
      if (matchedProduct.currentStock <= 0) {
        setFlashError(true);
        setTimeout(() => setFlashError(false), 500);
        scannerAudio.playError(hapticsEnabled);
        showBanner('ERROR', 'Out of Stock', `${matchedProduct.name} has 0 stock remaining.`);
        return;
      }

      // Check current cart quantity
      const existingInCart = cart.find((it) => it.product.id === matchedProduct.id);
      const currentQtyInCart = existingInCart ? existingInCart.quantity : 0;

      if (currentQtyInCart >= matchedProduct.currentStock) {
        setFlashError(true);
        setTimeout(() => setFlashError(false), 500);
        scannerAudio.playError(hapticsEnabled);
        showBanner(
          'ERROR',
          'Stock Limit Reached',
          `Cannot add more. Only ${matchedProduct.currentStock} units available.`
        );
        return;
      }

      // Successful Scan!
      setFlashSuccess(true);
      setTimeout(() => setFlashSuccess(false), 450);
      scannerAudio.playBeep(hapticsEnabled);
      onAddToCart(matchedProduct);

      const nextQty = currentQtyInCart + 1;
      showBanner(
        'SUCCESS',
        `+1 ${matchedProduct.name}`,
        `₹${matchedProduct.sellingPrice.toFixed(2)} • In cart: ${nextQty}x`
      );
      setUnregisteredBarcode(null);
    } else {
      // Unregistered barcode
      setFlashError(true);
      setTimeout(() => setFlashError(false), 500);
      scannerAudio.playError(hapticsEnabled);
      setUnregisteredBarcode(code);
      setCustomNameInput(`Item #${code.slice(-4)}`);
      setCustomPriceInput('');
      showBanner('ERROR', 'Unregistered Barcode', `Code "${code}" not found in your inventory.`);
    }
  };

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (!result || !result.data) return;
    processBarcode(result.data);
  };

  const handleManualSubmit = () => {
    if (!manualCodeInput.trim()) return;
    processBarcode(manualCodeInput);
    setManualCodeInput('');
    setShowManualInput(false);
  };

  const handleAddCustomUnregistered = () => {
    const price = parseFloat(customPriceInput);
    if (isNaN(price) || price <= 0) {
      showBanner('ERROR', 'Invalid Price', 'Please enter a valid ₹ amount.');
      return;
    }
    const name = customNameInput.trim() || `Item ${unregisteredBarcode?.slice(-4) || ''}`;
    if (onAddCustomItem) {
      onAddCustomItem(name, price);
      scannerAudio.playBeep(hapticsEnabled);
      showBanner('SUCCESS', `Added ${name}`, `₹${price.toFixed(2)} added as custom item.`);
    }
    setUnregisteredBarcode(null);
  };

  // Cart summary calculations
  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.sellingPrice * item.quantity, 0);

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#0B0D13" />

        {/* Top Control Bar */}
        <View style={styles.topBar}>
          <View style={styles.topBarLeft}>
            <View style={styles.liveBadge}>
              <Animated.View style={[styles.liveDot, { opacity: pulseAnim }]} />
              <BarcodeIcon size={14} color="#10B981" />
              <Text style={styles.liveText}>BEEP-BEEP SCANNER</Text>
            </View>
          </View>

          <View style={styles.topBarRight}>
            <TouchableOpacity
              style={[styles.iconButton, torchEnabled && styles.iconButtonActive]}
              onPress={() => setTorchEnabled(!torchEnabled)}
              activeOpacity={0.7}
            >
              <FlashlightIcon size={18} color={torchEnabled ? '#000000' : '#E2E8F0'} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconButton, soundMuted && styles.iconButtonActiveAmber]}
              onPress={handleToggleSound}
              activeOpacity={0.7}
            >
              {soundMuted ? (
                <VolumeMuteIcon size={18} color="#F59E0B" />
              ) : (
                <VolumeIcon size={18} color="#E2E8F0" />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => setCameraFacing(cameraFacing === 'back' ? 'front' : 'back')}
              activeOpacity={0.7}
            >
              <CameraFlipIcon size={18} color="#E2E8F0" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.closeButton} onPress={onClose} activeOpacity={0.7}>
              <CloseIcon size={20} color="#FFFFFF" strokeWidth={2.5} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Camera Viewport or Permission Notice */}
        {permission && !permission.granted ? (
          <View style={styles.permissionCard}>
            <BarcodeIcon size={48} color="#EBC02D" />
            <Text style={styles.permissionTitle}>Camera Access Required</Text>
            <Text style={styles.permissionDesc}>
              To scan barcodes rapidly in continuous "Beep-Beep" mode, Udan needs camera permission.
            </Text>
            <TouchableOpacity
              style={styles.grantButton}
              onPress={requestPermission}
              activeOpacity={0.8}
            >
              <Text style={styles.grantButtonText}>Grant Camera Access</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.cameraContainer}>
            {CameraView ? (
              <CameraView
                style={StyleSheet.absoluteFillObject}
                facing={cameraFacing}
                enableTorch={torchEnabled}
                barcodeScannerSettings={{
                  barcodeTypes: [
                    'ean13',
                    'ean8',
                    'upc_a',
                    'upc_e',
                    'code128',
                    'code39',
                    'qr',
                    'codabar',
                    'itf14',
                  ],
                }}
                onBarcodeScanned={handleBarcodeScanned}
              />
            ) : (
              <View style={[StyleSheet.absoluteFillObject, { backgroundColor: '#111827', justifyContent: 'center', alignItems: 'center' }]}>
                <BarcodeIcon size={48} color="#9CA3AF" />
                <Text style={{ color: '#FFFFFF', marginTop: 12, fontWeight: '700' }}>Camera unavailable on Simulator</Text>
                <Text style={{ color: '#9CA3AF', fontSize: 12, marginTop: 4 }}>Type barcode in the input below</Text>
              </View>
            )}

            {/* Dark Mask Vignette Around Target Area */}
            <View style={styles.maskContainer} pointerEvents="none">
              <View style={styles.maskTop} />
              <View style={styles.maskMiddle}>
                <View style={styles.maskSide} />
                <View
                  style={[
                    styles.reticle,
                    flashSuccess && styles.reticleSuccess,
                    flashError && styles.reticleError,
                  ]}
                >
                  {/* Reticle 4-Corner Target Brackets */}
                  <View style={[styles.corner, styles.cornerTL]} />
                  <View style={[styles.corner, styles.cornerTR]} />
                  <View style={[styles.corner, styles.cornerBL]} />
                  <View style={[styles.corner, styles.cornerBR]} />

                  {/* High-Tech Animated Laser Beam */}
                  <Animated.View
                    style={[
                      styles.laserLine,
                      {
                        transform: [{ translateY: laserAnim }],
                        backgroundColor: flashError
                          ? '#EF4444'
                          : flashSuccess
                          ? '#34D399'
                          : '#10B981',
                      },
                    ]}
                  />

                  {/* Reticle Target Hint */}
                  <Text style={styles.reticleHint}>Align Barcode or QR Inside</Text>
                </View>
                <View style={styles.maskSide} />
              </View>
              <View style={styles.maskBottom} />
            </View>

            {/* Scanned Feedback Toast Banner */}
            {feedbackBanner && (
              <View
                style={[
                  styles.banner,
                  feedbackBanner.type === 'SUCCESS' && styles.bannerSuccess,
                  feedbackBanner.type === 'ERROR' && styles.bannerError,
                ]}
              >
                {feedbackBanner.type === 'SUCCESS' ? (
                  <CheckCircleIcon size={20} color="#10B981" />
                ) : (
                  <AlertCircleIcon size={20} color="#EF4444" />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.bannerTitle}>{feedbackBanner.title}</Text>
                  <Text style={styles.bannerMessage}>{feedbackBanner.message}</Text>
                </View>
              </View>
            )}

            {/* Manual Code Input Bar (Toggleable) */}
            {showManualInput ? (
              <View style={styles.manualInputCard}>
                <TextInput
                  style={styles.manualTextInput}
                  placeholder="Enter barcode or SKU number..."
                  placeholderTextColor="#64748B"
                  value={manualCodeInput}
                  onChangeText={setManualCodeInput}
                  keyboardType="numeric"
                  autoFocus
                  onSubmitEditing={handleManualSubmit}
                />
                <TouchableOpacity
                  style={styles.manualSubmitBtn}
                  onPress={handleManualSubmit}
                  activeOpacity={0.8}
                >
                  <Text style={styles.manualSubmitText}>Scan</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.manualCancelBtn}
                  onPress={() => setShowManualInput(false)}
                >
                  <CloseIcon size={16} color="#94A3B8" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.manualPill}
                onPress={() => setShowManualInput(true)}
                activeOpacity={0.8}
              >
                <BarcodeIcon size={14} color="#E2E8F0" />
                <Text style={styles.manualPillText}>Barcode Damaged? Type Number</Text>
              </TouchableOpacity>
            )}

            {/* Unregistered Barcode Quick Action Sheet */}
            {unregisteredBarcode && (
              <View style={styles.unregisteredCard}>
                <View style={styles.unregHeader}>
                  <AlertCircleIcon size={18} color="#F59E0B" />
                  <Text style={styles.unregTitle}>Unknown Barcode: {unregisteredBarcode}</Text>
                  <TouchableOpacity onPress={() => setUnregisteredBarcode(null)}>
                    <CloseIcon size={16} color="#94A3B8" />
                  </TouchableOpacity>
                </View>
                <Text style={styles.unregSub}>
                  Quickly add this item to current bill without adding to catalog:
                </Text>
                <View style={styles.unregRow}>
                  <TextInput
                    style={[styles.unregInput, { flex: 2 }]}
                    placeholder="Item Name (e.g., Biscuits)"
                    placeholderTextColor="#64748B"
                    value={customNameInput}
                    onChangeText={setCustomNameInput}
                  />
                  <TextInput
                    style={[styles.unregInput, { flex: 1 }]}
                    placeholder="Price (₹)"
                    placeholderTextColor="#64748B"
                    keyboardType="numeric"
                    value={customPriceInput}
                    onChangeText={setCustomPriceInput}
                  />
                  <TouchableOpacity
                    style={styles.unregAddBtn}
                    onPress={handleAddCustomUnregistered}
                    activeOpacity={0.8}
                  >
                    <PlusIcon size={16} color="#000000" strokeWidth={2.5} />
                    <Text style={styles.unregAddBtnText}>Add</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Live Rolling Bottom Drawer (Cart Strip & Cashier Actions) */}
        <View style={styles.bottomDrawer}>
          <View style={styles.drawerHeader}>
            <View style={styles.drawerCartCount}>
              <Text style={styles.drawerCartTitle}>Active Cart</Text>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{totalCartCount} items</Text>
              </View>
            </View>
            <View style={styles.drawerTotal}>
              <Text style={styles.totalLabel}>TOTAL DUE</Text>
              <Text style={styles.totalValue}>₹{cartSubtotal.toFixed(2)}</Text>
            </View>
          </View>

          {/* Recently Scanned Items Scroll Strip */}
          {cart.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recentItemsContainer}
            >
              {cart.slice(0, 8).map((item) => (
                <View key={item.product.id} style={styles.cartChip}>
                  <View style={styles.cartChipInfo}>
                    <Text style={styles.cartChipName} numberOfLines={1}>
                      {item.product.name}
                    </Text>
                    <Text style={styles.cartChipPrice}>
                      ₹{(item.product.sellingPrice * item.quantity).toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.chipQtyRow}>
                    <TouchableOpacity
                      style={styles.qtyBtnSmall}
                      onPress={() => onRemoveFromCart(item.product.id)}
                    >
                      {item.quantity === 1 ? (
                        <TrashIcon size={12} color="#EF4444" />
                      ) : (
                        <MinusIcon size={12} color="#CBD5E1" />
                      )}
                    </TouchableOpacity>
                    <Text style={styles.qtyTextSmall}>{item.quantity}</Text>
                    <TouchableOpacity
                      style={styles.qtyBtnSmall}
                      onPress={() => onUpdateQuantity(item.product, item.quantity + 1)}
                    >
                      <PlusIcon size={12} color="#CBD5E1" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.emptyCartHint}>
              <BarcodeIcon size={16} color="#64748B" />
              <Text style={styles.emptyCartHintText}>
                Aim camera at barcodes. Scanned items appear here instantly.
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryActionText}>Done / POS</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.primaryCheckoutBtn,
                cart.length === 0 && styles.primaryCheckoutBtnDisabled,
              ]}
              onPress={() => {
                if (cart.length === 0) return;
                onClose();
                onOpenCheckout();
              }}
              activeOpacity={0.8}
              disabled={cart.length === 0}
            >
              <Text style={styles.primaryCheckoutText}>
                {cart.length === 0 ? 'Cart Empty' : `Checkout ₹${cartSubtotal.toFixed(2)}`}
              </Text>
              <ArrowRightIcon size={16} color="#000000" strokeWidth={2.5} />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0D13',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 4 : 0,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#0B0D13',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    zIndex: 20,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  liveText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#10B981',
    letterSpacing: 0.8,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  iconButtonActive: {
    backgroundColor: '#EBC02D',
    borderColor: '#EBC02D',
  },
  iconButtonActiveAmber: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderColor: '#F59E0B',
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000000',
  },
  maskContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  maskTop: {
    flex: 1,
    width: '100%',
    backgroundColor: 'rgba(11, 13, 19, 0.65)',
  },
  maskBottom: {
    flex: 1,
    width: '100%',
    backgroundColor: 'rgba(11, 13, 19, 0.65)',
  },
  maskMiddle: {
    flexDirection: 'row',
    height: RETICLE_SIZE,
    width: '100%',
  },
  maskSide: {
    flex: 1,
    backgroundColor: 'rgba(11, 13, 19, 0.65)',
  },
  reticle: {
    width: RETICLE_SIZE,
    height: RETICLE_SIZE,
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
    borderRadius: 12,
    backgroundColor: 'transparent',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 12,
  },
  reticleSuccess: {
    borderColor: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 2,
  },
  reticleError: {
    borderColor: '#EF4444',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 2,
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#10B981',
  },
  cornerTL: {
    top: -1,
    left: -1,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    top: -1,
    right: -1,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    bottom: -1,
    left: -1,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    bottom: -1,
    right: -1,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 8,
  },
  laserLine: {
    position: 'absolute',
    top: 0,
    left: 4,
    right: 4,
    height: 2.5,
    backgroundColor: '#10B981',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 4,
  },
  reticleHint: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.75)',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  banner: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  bannerSuccess: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  bannerError: {
    backgroundColor: '#7F1D1D',
    borderColor: '#EF4444',
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  bannerMessage: {
    fontSize: 12,
    color: '#E2E8F0',
    marginTop: 1,
  },
  manualPill: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#475569',
  },
  manualPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  manualInputCard: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1E293B',
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  manualTextInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  manualSubmitBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  manualSubmitText: {
    color: '#000000',
    fontWeight: '700',
    fontSize: 13,
  },
  manualCancelBtn: {
    padding: 6,
  },
  unregisteredCard: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    right: 16,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  unregHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  unregTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#F59E0B',
    flex: 1,
    marginHorizontal: 8,
  },
  unregSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginBottom: 10,
  },
  unregRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  unregInput: {
    backgroundColor: '#000000',
    color: '#FFFFFF',
    fontSize: 13,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#334155',
  },
  unregAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EBC02D',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  unregAddBtnText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '800',
  },
  bottomDrawer: {
    backgroundColor: '#000000',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 12 : 16,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  drawerCartCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  drawerCartTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  countPill: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10B981',
  },
  drawerTotal: {
    alignItems: 'flex-end',
  },
  totalLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#EBC02D',
  },
  recentItemsContainer: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 6,
  },
  cartChip: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 8,
    minWidth: 120,
    maxWidth: 160,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cartChipInfo: {
    marginBottom: 6,
  },
  cartChipName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cartChipPrice: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
    marginTop: 1,
  },
  chipQtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#000000',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  qtyBtnSmall: {
    padding: 4,
  },
  qtyTextSmall: {
    fontSize: 11,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  emptyCartHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  emptyCartHintText: {
    fontSize: 12,
    color: '#64748B',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  secondaryActionBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94A3B8',
  },
  primaryCheckoutBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#10B981',
    paddingVertical: 13,
    borderRadius: 10,
  },
  primaryCheckoutBtnDisabled: {
    backgroundColor: '#1E293B',
    opacity: 0.6,
  },
  primaryCheckoutText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#000000',
  },
  permissionCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: '#0B0D13',
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 16,
    marginBottom: 8,
  },
  permissionDesc: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 24,
  },
  grantButton: {
    backgroundColor: '#EBC02D',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
  },
  grantButtonText: {
    color: '#000000',
    fontWeight: '800',
    fontSize: 14,
  },
});

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  TextInput,
  SafeAreaView,
  StatusBar,
  Platform,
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

import { scannerAudio } from '../services/scannerAudioService';
import {
  CloseIcon,
  FlashlightIcon,
  BarcodeIcon,
  CheckCircleIcon,
} from './Icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const RETICLE_WIDTH = Math.min(SCREEN_WIDTH - 64, 280);
const RETICLE_HEIGHT = 160;

interface BarcodeScannerOverlayProps {
  onClose: () => void;
  onBarcodeScanned: (barcode: string) => void;
  title?: string;
  prompt?: string;
  hapticsEnabled?: boolean;
}

export function BarcodeScannerOverlay({
  onClose,
  onBarcodeScanned,
  title = 'Scan Product Barcode',
  prompt = 'Point camera at the barcode on the product packaging',
  hapticsEnabled = true,
}: BarcodeScannerOverlayProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [scannedSuccess, setScannedSuccess] = useState(false);
  const scannedLockRef = useRef(false);

  // Animated laser line
  const laserAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    scannerAudio.init();
    scannedLockRef.current = false;

    const laserLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(laserAnim, {
          toValue: RETICLE_HEIGHT - 6,
          duration: 1400,
          useNativeDriver: true,
        }),
        Animated.timing(laserAnim, {
          toValue: 0,
          duration: 1400,
          useNativeDriver: true,
        }),
      ])
    );
    laserLoop.start();

    return () => {
      laserLoop.stop();
    };
  }, []);

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (scannedLockRef.current) return;
    if (!result || !result.data) return;

    const code = result.data.trim();
    if (!code) return;

    scannedLockRef.current = true;
    setScannedSuccess(true);
    scannerAudio.playBeep(hapticsEnabled);

    setTimeout(() => {
      onBarcodeScanned(code);
    }, 400);
  };

  const handleManualSubmit = () => {
    const code = manualCode.trim();
    if (!code) return;
    scannedLockRef.current = true;
    setScannedSuccess(true);
    scannerAudio.playBeep(hapticsEnabled);
    setTimeout(() => {
      onBarcodeScanned(code);
    }, 200);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0B0D13" />

      {/* Top Header Bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <View style={styles.barcodeIconBadge}>
            <BarcodeIcon size={16} color="#10B981" />
          </View>
          <Text style={styles.topBarTitle}>{title}</Text>
        </View>

        <View style={styles.topBarRight}>
          <TouchableOpacity
            style={[styles.iconButton, torchEnabled && styles.iconButtonActive]}
            onPress={() => setTorchEnabled(!torchEnabled)}
            activeOpacity={0.7}
          >
            <FlashlightIcon size={18} color={torchEnabled ? '#000000' : '#E2E8F0'} />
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
            To scan product barcodes directly with your camera, Udan requires camera permission.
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
              facing="back"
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
            <View style={[StyleSheet.absoluteFillObject, styles.simulatorPlaceholder]}>
              <BarcodeIcon size={44} color="#94A3B8" />
              <Text style={styles.simulatorTitle}>Camera Preview (Physical Device)</Text>
              <Text style={styles.simulatorDesc}>Type barcode manually below to test</Text>
            </View>
          )}

          {/* Vignette Mask & Scanning Reticle */}
          <View style={styles.maskContainer} pointerEvents="none">
            <View style={styles.maskTop} />
            <View style={styles.maskMiddle}>
              <View style={styles.maskSide} />
              <View style={[styles.reticle, scannedSuccess && styles.reticleSuccess]}>
                {/* 4 Corner Target Brackets */}
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />

                {/* Animated Scanning Laser */}
                {!scannedSuccess && (
                  <Animated.View
                    style={[
                      styles.laserLine,
                      {
                        transform: [{ translateY: laserAnim }],
                      },
                    ]}
                  />
                )}

                {scannedSuccess && (
                  <View style={styles.successCheckOverlay}>
                    <CheckCircleIcon size={40} color="#10B981" />
                    <Text style={styles.successText}>Scanned!</Text>
                  </View>
                )}
              </View>
              <View style={styles.maskSide} />
            </View>
            <View style={styles.maskBottom} />
          </View>
        </View>
      )}

      {/* Guide Prompt */}
      <View style={styles.promptContainer}>
        <Text style={styles.promptText}>{prompt}</Text>
      </View>

      {/* Manual Input Fallback */}
      <View style={styles.manualInputCard}>
        <View style={styles.manualInputRow}>
          <TextInput
            style={styles.manualInput}
            placeholder="Or enter barcode manually..."
            placeholderTextColor="#64748B"
            value={manualCode}
            onChangeText={setManualCode}
            keyboardType="default"
            returnKeyType="done"
            onSubmitEditing={handleManualSubmit}
          />
          <TouchableOpacity
            style={[styles.manualSubmitBtn, !manualCode.trim() && styles.manualSubmitBtnDisabled]}
            onPress={handleManualSubmit}
            disabled={!manualCode.trim()}
            activeOpacity={0.7}
          >
            <Text style={styles.manualSubmitBtnText}>Apply</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.7}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0D13',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 4 : 0,
  },
  topBar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#0B0D13',
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
    zIndex: 10,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barcodeIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBarTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1E2330',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconButtonActive: {
    backgroundColor: '#F59E0B',
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#262D3D',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  simulatorPlaceholder: {
    backgroundColor: '#111827',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  simulatorTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 12,
  },
  simulatorDesc: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  maskContainer: {
    ...StyleSheet.absoluteFillObject,
  },
  maskTop: {
    flex: 1,
    backgroundColor: 'rgba(11, 13, 19, 0.65)',
  },
  maskMiddle: {
    height: RETICLE_HEIGHT,
    flexDirection: 'row',
  },
  maskSide: {
    flex: 1,
    backgroundColor: 'rgba(11, 13, 19, 0.65)',
  },
  reticle: {
    width: RETICLE_WIDTH,
    height: RETICLE_HEIGHT,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reticleSuccess: {
    borderColor: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: '#10B981',
  },
  cornerTL: {
    top: -1,
    left: -1,
    borderTopWidth: 3.5,
    borderLeftWidth: 3.5,
    borderTopLeftRadius: 14,
  },
  cornerTR: {
    top: -1,
    right: -1,
    borderTopWidth: 3.5,
    borderRightWidth: 3.5,
    borderTopRightRadius: 14,
  },
  cornerBL: {
    bottom: -1,
    left: -1,
    borderBottomWidth: 3.5,
    borderLeftWidth: 3.5,
    borderBottomLeftRadius: 14,
  },
  cornerBR: {
    bottom: -1,
    right: -1,
    borderBottomWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomRightRadius: 14,
  },
  laserLine: {
    position: 'absolute',
    top: 2,
    left: 8,
    right: 8,
    height: 2.5,
    backgroundColor: '#10B981',
    borderRadius: 2,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  successCheckOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  successText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#10B981',
    letterSpacing: 0.5,
  },
  maskBottom: {
    flex: 1,
    backgroundColor: 'rgba(11, 13, 19, 0.65)',
  },
  promptContainer: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    backgroundColor: '#0B0D13',
  },
  promptText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  manualInputCard: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    paddingTop: 8,
    backgroundColor: '#0B0D13',
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
  },
  manualInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  manualInput: {
    flex: 1,
    height: 44,
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#2E3544',
    borderRadius: 12,
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 14,
  },
  manualSubmitBtn: {
    height: 44,
    paddingHorizontal: 16,
    backgroundColor: '#2563EB',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  manualSubmitBtnDisabled: {
    backgroundColor: '#1E293B',
    opacity: 0.5,
  },
  manualSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  cancelBtn: {
    marginTop: 10,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  permissionCard: {
    flex: 1,
    backgroundColor: '#111827',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  permissionTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 16,
    textAlign: 'center',
  },
  permissionDesc: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  grantButton: {
    backgroundColor: '#EBC02D',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  grantButtonText: {
    color: '#0B0D13',
    fontWeight: '700',
    fontSize: 14,
  },
});

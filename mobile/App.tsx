import 'react-native-url-polyfill/auto';
import { showPlatformAlert } from './src/utils/platformAlert';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  FlatList,
  Modal,
  StyleSheet,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  LogBox,
  Image,
  Alert,
  ActivityIndicator,
  Switch,
  RefreshControl,
  BackHandler,
  ToastAndroid,
  AppState,
} from 'react-native';
import { io, Socket } from 'socket.io-client';
import { Product, UpiAccount, Order, PaymentLog, ParkedCart, BusinessSuggestionContext, CartItem } from './src/types';
import { SupabaseData } from './src/services/supabaseData';
import { Api } from './src/services/api';
import { batteryService, BatteryStatus } from './src/services/batteryService';
import { offlineSyncService, OfflineState } from './src/services/offlineSyncService';

LogBox.ignoreAllLogs(true);
import { Colors, getThemeColors, Radius, TabularNumsStyle, WebInteractiveStyle } from './src/theme/colors';
import { useResponsive } from './src/hooks/useResponsive';
import { EmptyState, SearchField, SegmentedTabs } from './src/components/ui/DesignSystem';
import {
  HomeIcon,
  ArrowLeftIcon,
  CheckIcon,
  IsometricCubeIcon,
  ReceiptIcon,
  ChartBarIcon,
  UserIcon,
  UsersIcon,
  BellIcon,
  SearchIcon,
  RefreshIcon,
  PlusIcon,
  CloseIcon,
  ShoppingBagIcon,
  CheckCircleIcon,
  ShieldCheckIcon,
  QrCodeIcon,
  ZapIcon,
  ClockIcon,
  TrashIcon,
  SettingsIcon,
  StoreIcon,
  EditIcon,
  CameraIcon,
  PowerIcon,
  UserCheckIcon,
  UserXIcon,
  VolumeIcon,
  PrinterIcon,
  SmartphoneIcon,
  DatabaseIcon,
  ChevronRightIcon,
  UndoIcon,
  WhatsAppIcon,
  BluetoothIcon,
  BarcodeIcon,
  FileTextIcon,
  MoonIcon,
  SunIcon,
  GridIcon,
  ListIcon,
  ImageIcon,
  ChevronDownIcon,
} from './src/components/Icons';
import { CustomSpinner } from './src/components/CustomSpinner';
import { ProductSkeletonGrid } from './src/components/SkeletonLoader';
import { ToastNotification, ToastConfig } from './src/components/ToastNotification';
import { ProductCard } from './src/components/ProductCard';
import { CartBottomBar } from './src/components/CartBottomBar';
import { CartSheetModal } from './src/components/CartSheetModal';
import { MultiCartTabsBar } from './src/components/MultiCartTabsBar';
import { ParkedCartsModal } from './src/components/ParkedCartsModal';
import { ManualQuantityModal } from './src/components/ManualQuantityModal';
import { CheckoutModal } from './src/components/CheckoutModal';
import { DynamicQrSheet } from './src/components/DynamicQrSheet';
import { HoldOrdersView } from './src/components/HoldOrdersView';
import { AnalyzerView } from './src/components/AnalyzerView';
import { InventoryView } from './src/components/InventoryView';
import { InvoicesView } from './src/components/InvoicesView';
import { UpiManagementView } from './src/components/UpiManagementView';
import { SimulatorView } from './src/components/SimulatorView';
import { AuthScreen } from './src/components/AuthScreen';
import { SplashScreen } from './src/components/SplashScreen';
import { EditOrganizationModal } from './src/components/EditOrganizationModal';
import { EditUserModal } from './src/components/EditUserModal';
import { QuickNumpadView, QuickBillDetails } from './src/components/QuickNumpadView';
import { WhatsAppInvoiceModal } from './src/components/WhatsAppInvoiceModal';
import { SmsAutomationModal } from './src/components/SmsAutomationModal';
import { SmsQuotaBanner } from './src/components/SmsQuotaBanner';
// [DISABLED] Automatic WhatsApp backend disabled in favor of Android SIM SMS (manual WhatsApp kept enabled)
// import { WhatsAppAutomationModal } from './src/components/WhatsAppAutomationModal';
import { CustomerDirectoryModal } from './src/components/CustomerDirectoryModal';
import { MessageTemplatesModal } from './src/components/MessageTemplatesModal';
import { HomeCardModal } from './src/components/HomeCardModal';
import { ThermalReceiptModal } from './src/components/ThermalReceiptModal';
import { ContinuousScannerModal } from './src/components/ContinuousScannerModal';
import { BarcodeScannerOverlay } from './src/components/BarcodeScannerOverlay';
import { DayEndClosingModal } from './src/components/DayEndClosingModal';
import { ThemeRevealOverlay, ThemeRevealHandle } from './src/components/ThemeRevealOverlay';
import { BatteryNotificationBanner } from './src/components/BatteryNotificationBanner';
import { OfflineStatusBanner } from './src/components/OfflineStatusBanner';
import { RestockReminderModal } from './src/components/RestockReminderModal';
import { FastVendorView } from './src/components/FastVendorView';
import { isWeighedOrMeasured, formatQuantityWithUnit } from './src/utils/unitHelper';
import { GST_SLABS, getGstSlabDisplay } from './src/utils/gstHelper';
import { ThermalPrinterService } from './src/services/thermalPrinterService';
import { WhatsAppService } from './src/services/whatsappService';
import { SmsAutomationService } from './src/services/smsAutomationService';
import { MessageTemplateService, TemplateChannel } from './src/services/messageTemplateService';
import { HomeCardService, DEFAULT_HOME_CARD_CONFIG } from './src/services/homeCardService';
import { SmsQuotaSnapshot, MessageTemplatesConfig, HomeCardConfig } from './src/types';
// [DISABLED] Automatic WhatsApp backend disabled in favor of Android SIM SMS
// import { WhatsAppAutomationService } from './src/services/whatsappAutomationService';
// import { WhatsAppAutomationStatus } from './src/types';
import { GstinService } from './src/services/gstinService';
import { GstCalculationService } from './src/services/gstCalculationService';
import { SupabaseAuth, UserProfile, TeamMember } from './src/services/supabaseAuth';
import { supabase } from './src/services/supabase';
import { ImageService } from './src/services/imageService';
import AsyncStorage from '@react-native-async-storage/async-storage';

const MAX_STOCK_STORAGE_KEY = '@udan_product_max_stock_v1';

async function getMaxStockMap(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(MAX_STOCK_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load max stock map', e);
  }
  return {};
}

async function saveMaxStockMap(map: Record<string, number>) {
  try {
    await AsyncStorage.setItem(MAX_STOCK_STORAGE_KEY, JSON.stringify(map));
  } catch (e) {
    console.error('Failed to save max stock map', e);
  }
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class RootErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('[RootErrorBoundary] Caught unhandled React error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0D13', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <StatusBar barStyle="light-content" backgroundColor="#0B0D13" />
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(239, 68, 68, 0.15)', justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
            <Text style={{ fontSize: 28 }}>⚠️</Text>
          </View>
          <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginBottom: 8, textAlign: 'center' }}>
            Something went wrong
          </Text>
          <Text style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center', marginBottom: 24, lineHeight: 20 }}>
            {this.state.error?.message || 'An unexpected rendering error occurred. Please tap below to reload.'}
          </Text>
          <TouchableOpacity
            style={{ backgroundColor: '#FFFFFF', paddingHorizontal: 28, paddingVertical: 12, borderRadius: 12 }}
            onPress={() => this.setState({ hasError: false, error: null })}
            activeOpacity={0.8}
          >
            <Text style={{ color: '#0F1115', fontWeight: '800', fontSize: 14 }}>Reload App</Text>
          </TouchableOpacity>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  // Navigation: HOME | INVOICES | POS | REPORTS | PROFILE | SETTINGS | DELETED_ORDERS
  const [activeTab, setActiveTab] = useState<'HOME' | 'INVOICES' | 'POS' | 'REPORTS' | 'PROFILE' | 'SETTINGS' | 'DELETED_ORDERS'>('HOME');
  const [deletedOrdersSearch, setDeletedOrdersSearch] = useState<string>('');
  const { isDesktop, isTablet, posGridColumns } = useResponsive();
  const isWide = isDesktop || isTablet;

  // Auth & Org State
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [user, setUser] = useState<any>(null);
  const [organization, setOrganization] = useState<any>(null);
  const isGstStore = Boolean(
    organization?.hasGst !== false &&
    organization?.gstNumber &&
    organization.gstNumber !== 'Not Registered'
  );
  const [activeUserRole, setActiveUserRole] = useState<'OWNER' | 'ADMIN' | 'CASHIER'>('OWNER');
  const isStoreOwner = Boolean(
    user?.isOwner ||
    user?.role === 'OWNER' ||
    activeUserRole === 'OWNER' ||
    organization?.owner_id === user?.id ||
    user?.email?.toLowerCase() === 'mihirjariwala334@gmail.com'
  );
  const [authModalVisible, setAuthModalVisible] = useState<boolean>(true);
  const [editOrgModalVisible, setEditOrgModalVisible] = useState<boolean>(false);

  // Floating Toast Notification
  const [toast, setToast] = useState<ToastConfig | null>(null);

  // WebSocket
  const socketRef = useRef<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState<boolean>(false);

  // Backend Data
  const [products, setProducts] = useState<Product[]>([]);
  const [upiAccounts, setUpiAccounts] = useState<UpiAccount[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [paymentLogs, setPaymentLogs] = useState<PaymentLog[]>([]);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Dynamically derived list of all categories in the store catalog
  const existingCategories = useMemo(() => {
    const raw = products.map((p) => (p.category || 'General').trim()).filter(Boolean);
    const unique = Array.from(new Set(raw));
    return unique.length > 0 ? unique : ['General'];
  }, [products]);

  // Filtering & Search in POS Catalog
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [posMode, setPosMode] = useState<'CATALOG' | 'NUMPAD' | 'FAST_VENDOR'>('CATALOG');

  // POS Cart State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState<string>('0');
  const [discountType, setDiscountType] = useState<'FIXED' | 'PERCENT'>('PERCENT');

  // Battery Monitoring State
  const [batteryStatus, setBatteryStatus] = useState<BatteryStatus>(batteryService.getStatus());

  // Offline Sync State
  const [offlineState, setOfflineState] = useState<OfflineState>({
    isOnline: true,
    isSyncing: false,
    pendingCount: 0,
  });

  // Automated Restock Reminder Modal State
  const [restockReminderVisible, setRestockReminderVisible] = useState<boolean>(false);

  // Multi-Customer Parked Carts State
  const [parkedCarts, setParkedCarts] = useState<ParkedCart[]>([
    {
      id: 'cart-1',
      name: 'Customer 1',
      items: [],
      discount: '0',
      discountType: 'PERCENT',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]);
  const [activeCartId, setActiveCartId] = useState<string>('cart-1');
  const [activeCartGst, setActiveCartGst] = useState<string>('');
  const [activeCartTradeName, setActiveCartTradeName] = useState<string>('');
  const [activeCartAddress, setActiveCartAddress] = useState<string>('');
  const [activeCartCustomerName, setActiveCartCustomerName] = useState<string>('');
  const [activeCartCustomerPhone, setActiveCartCustomerPhone] = useState<string>('');
  const [parkedCartsModalVisible, setParkedCartsModalVisible] = useState<boolean>(false);

  // Sheets & Modals
  const posFlatListRef = useRef<FlatList<Product> | null>(null);
  const [manualQtyProduct, setManualQtyProduct] = useState<{
    product: Product;
    quantity: number;
    initialUnitPrice?: number;
  } | null>(null);
  const [cartSheetVisible, setCartSheetVisible] = useState<boolean>(false);
  const [checkoutModalVisible, setCheckoutModalVisible] = useState<boolean>(false);
  const [qrSheetVisible, setQrSheetVisible] = useState<boolean>(false);
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'SPLIT'>('UPI');
  const [splitCashAmount, setSplitCashAmount] = useState<string>('');
  const [selectedUpiId, setSelectedUpiId] = useState<string>('');
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [qrCodeData, setQrCodeData] = useState<string | null>(null);
  const [isProcessingOrder, setIsProcessingOrder] = useState<boolean>(false);

  // WhatsApp Invoicing (Manual) & SIM SMS Automations (Android)
  const [whatsAppModalVisible, setWhatsAppModalVisible] = useState<boolean>(false);
  const [whatsAppOrder, setWhatsAppOrder] = useState<Order | null>(null);
  const [smsAutomationModalVisible, setSmsAutomationModalVisible] = useState<boolean>(false);
  const [smsAutomationActive, setSmsAutomationActive] = useState<boolean>(false);
  const [smsQuota, setSmsQuota] = useState<SmsQuotaSnapshot | null>(null);
  const [smsEnabled, setSmsEnabled] = useState<boolean>(true);
  // [DISABLED] Automatic WhatsApp backend modal state
  // const [whatsappAutomationModalVisible, setWhatsappAutomationModalVisible] = useState<boolean>(false);
  // const [whatsappAutomationStatus, setWhatsappAutomationStatus] = useState<WhatsAppAutomationStatus | null>(null);
  const [customerDirectoryModalVisible, setCustomerDirectoryModalVisible] = useState<boolean>(false);
  const [messageTemplatesModalVisible, setMessageTemplatesModalVisible] = useState<boolean>(false);
  const [messageTemplatesChannel, setMessageTemplatesChannel] = useState<TemplateChannel>('whatsapp');
  const [templatesCustomized, setTemplatesCustomized] = useState<boolean>(false);
  const [homeCardModalVisible, setHomeCardModalVisible] = useState<boolean>(false);
  const [homeCardModalMode, setHomeCardModalMode] = useState<'customize' | 'share'>('customize');
  const [homeCardConfig, setHomeCardConfig] = useState<HomeCardConfig>(DEFAULT_HOME_CARD_CONFIG);

  // Bluetooth Thermal Receipt Printing
  const [thermalReceiptModalVisible, setThermalReceiptModalVisible] = useState<boolean>(false);
  const [thermalReceiptOrder, setThermalReceiptOrder] = useState<Order | null>(null);

  // Continuous Camera Barcode Scanner ("Beep-Beep" Mode)
  const [continuousScannerVisible, setContinuousScannerVisible] = useState<boolean>(false);

  // Day-End Closing Hisab (Z-Report)
  const [dayEndClosingModalVisible, setDayEndClosingModalVisible] = useState<boolean>(false);

  // Notifications Drawer Modal
  const [notificationModalVisible, setNotificationModalVisible] = useState<boolean>(false);

  // FAB Quick Action Sheet Modal
  const [fabMenuVisible, setFabMenuVisible] = useState<boolean>(false);

  // Management Modals (Products, Restock, UPI)
  const [newProductModalVisible, setNewProductModalVisible] = useState<boolean>(false);
  const [newProdName, setNewProdName] = useState<string>('');
  const [newProdImage, setNewProdImage] = useState<string | null>(null);
  const [newProdSku, setNewProdSku] = useState<string>('');
  const [newProdBarcode, setNewProdBarcode] = useState<string>('');
  const [newProdUnit, setNewProdUnit] = useState<string>('PACK');
  const [newProdPrice, setNewProdPrice] = useState<string>('');
  const [newProdCost, setNewProdCost] = useState<string>('');
  const [newProdStock, setNewProdStock] = useState<string>('20');
  const [newProdTax, setNewProdTax] = useState<string>('0');
  const [newProdCategory, setNewProdCategory] = useState<string>('');
  const [newProdIsNewCategory, setNewProdIsNewCategory] = useState<boolean>(false);
  const [newProdCustomCategory, setNewProdCustomCategory] = useState<string>('');
  const [newProdCatDropdownVisible, setNewProdCatDropdownVisible] = useState<boolean>(false);
  const [newProdScannerActive, setNewProdScannerActive] = useState<boolean>(false);
  const [newProdGstDropdownVisible, setNewProdGstDropdownVisible] = useState<boolean>(false);
  const [newProdIsCustomGst, setNewProdIsCustomGst] = useState<boolean>(false);

  const [restockModalVisible, setRestockModalVisible] = useState<boolean>(false);
  const [selectedProductToRestock, setSelectedProductToRestock] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState<string>('15');

  const [addUpiModalVisible, setAddUpiModalVisible] = useState<boolean>(false);
  const [newUpiId, setNewUpiId] = useState<string>('');
  const [newUpiBank, setNewUpiBank] = useState<string>('HDFC Bank');

  // Edit Stock & Full Product Details State
  const [editStockModalVisible, setEditStockModalVisible] = useState<boolean>(false);
  const [selectedProductToEdit, setSelectedProductToEdit] = useState<Product | null>(null);
  const [editStockImage, setEditStockImage] = useState<string | null>(null);
  const [editStockName, setEditStockName] = useState<string>('');
  const [editStockCategory, setEditStockCategory] = useState<string>('');
  const [editStockBarcode, setEditStockBarcode] = useState<string>('');
  const [editStockScannerActive, setEditStockScannerActive] = useState<boolean>(false);
  const [editStockUnit, setEditStockUnit] = useState<string>('PACK');
  const [editStockTaxRate, setEditStockTaxRate] = useState<string>('0');
  const [editStockGstDropdownVisible, setEditStockGstDropdownVisible] = useState<boolean>(false);
  const [editStockIsCustomGst, setEditStockIsCustomGst] = useState<boolean>(false);
  const [editStockIsNewCategory, setEditStockIsNewCategory] = useState<boolean>(false);
  const [editStockCustomCategory, setEditStockCustomCategory] = useState<string>('');
  const [editStockCatDropdownVisible, setEditStockCatDropdownVisible] = useState<boolean>(false);
  const [editStockQty, setEditStockQty] = useState<string>('');
  const [editStockLowThreshold, setEditStockLowThreshold] = useState<string>('5');
  const [editStockSellingPrice, setEditStockSellingPrice] = useState<string>('');
  const [editStockCostPrice, setEditStockCostPrice] = useState<string>('');
  const [editStockSku, setEditStockSku] = useState<string>('');
  const [editStockMaxCapacity, setEditStockMaxCapacity] = useState<string>('');
  const [deleteProductModalVisible, setDeleteProductModalVisible] = useState<boolean>(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Edit & Delete UPI State
  const [editUpiModalVisible, setEditUpiModalVisible] = useState<boolean>(false);
  const [selectedUpiToEdit, setSelectedUpiToEdit] = useState<UpiAccount | null>(null);
  const [editUpiId, setEditUpiId] = useState<string>('');
  const [editUpiBank, setEditUpiBank] = useState<string>('HDFC Bank');
  const [editUpiPayee, setEditUpiPayee] = useState<string>('');
  const [editUpiDailyCap, setEditUpiDailyCap] = useState<string>('50000');
  const [editUpiIsDefault, setEditUpiIsDefault] = useState<boolean>(false);

  const [deleteUpiModalVisible, setDeleteUpiModalVisible] = useState<boolean>(false);
  const [upiToDelete, setUpiToDelete] = useState<{ id: string; vpa: string } | null>(null);

  // Simulator Test Bench Inputs
  const [simAmount, setSimAmount] = useState<string>('616');
  const [simUtr, setSimUtr] = useState<string>('');

  // Team & Staff Management (hydrated directly from Supabase `profiles`)
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [addUserModalVisible, setAddUserModalVisible] = useState<boolean>(false);
  const [newMemberName, setNewMemberName] = useState<string>('');
  const [newMemberEmail, setNewMemberEmail] = useState<string>('');
  const [newMemberRole, setNewMemberRole] = useState<'CASHIER' | 'ADMIN'>('CASHIER');
  const [newMemberPassword, setNewMemberPassword] = useState<string>('UdanPass2026!');
  const [isAddingUser, setIsAddingUser] = useState<boolean>(false);
  const [addUserError, setAddUserError] = useState<string | null>(null);
  const [newMemberBarcodeEnabled, setNewMemberBarcodeEnabled] = useState<boolean>(true);
  const [newMemberNumpadEnabled, setNewMemberNumpadEnabled] = useState<boolean>(true);
  const [orgBarcodeDefault, setOrgBarcodeDefault] = useState<boolean>(true);
  const [orgNumpadDefault, setOrgNumpadDefault] = useState<boolean>(true);

  // Edit Staff Member State
  const [editUserModalVisible, setEditUserModalVisible] = useState<boolean>(false);
  const [selectedMemberToEdit, setSelectedMemberToEdit] = useState<TeamMember | null>(null);
  const [isEditingOwner, setIsEditingOwner] = useState<boolean>(false);

  // Dedicated App Settings & Terminal Preferences
  const [soundAlertsEnabled, setSoundAlertsEnabled] = useState<boolean>(true);
  const [hapticFeedbackEnabled, setHapticFeedbackEnabled] = useState<boolean>(true);
  const [fastCheckoutEnabled, setFastCheckoutEnabled] = useState<boolean>(false);
  const [autoPrintReceipt, setAutoPrintReceipt] = useState<boolean>(false);
  const [askCustomerMobile, setAskCustomerMobile] = useState<boolean>(true);
  const [receiptPaperWidth, setReceiptPaperWidth] = useState<'58mm' | '80mm'>('80mm');
  const [offlineSyncEnabled, setOfflineSyncEnabled] = useState<boolean>(true);
  const [numpadPosEnabled, setNumpadPosEnabled] = useState<boolean>(true);
  const [barcodeScannerEnabled, setBarcodeScannerEnabled] = useState<boolean>(true);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [catalogLayout, setCatalogLayout] = useState<'grid' | 'list'>('grid');

  const themeRevealRef = useRef<ThemeRevealHandle>(null);
  const themeSwitchCoords = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleToggleTheme = (requestedVal?: boolean, originX?: number, originY?: number) => {
    const nextMode = requestedVal !== undefined ? requestedVal : !isDarkMode;
    const x = originX && originX > 0 ? originX : themeSwitchCoords.current.x;
    const y = originY && originY > 0 ? originY : themeSwitchCoords.current.y;

    themeRevealRef.current?.reveal({
      nextIsDark: nextMode,
      originX: x,
      originY: y,
      onThemeSwitch: () => {
        setIsDarkMode(nextMode);
        updateAppSetting('isDarkMode', nextMode);
      },
    });
  };

  useEffect(() => {
    async function loadStoredAppSettings() {
      try {
        const stored = await AsyncStorage.getItem('@udan_app_settings');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.soundAlerts !== undefined) setSoundAlertsEnabled(parsed.soundAlerts);
          if (parsed.hapticFeedback !== undefined) setHapticFeedbackEnabled(parsed.hapticFeedback);
          if (parsed.fastCheckout !== undefined) setFastCheckoutEnabled(parsed.fastCheckout);
          if (parsed.autoPrintReceipt !== undefined) setAutoPrintReceipt(parsed.autoPrintReceipt);
          if (parsed.askCustomerMobile !== undefined) setAskCustomerMobile(parsed.askCustomerMobile);
          if (parsed.receiptPaperWidth) setReceiptPaperWidth(parsed.receiptPaperWidth);
          if (parsed.offlineSync !== undefined) setOfflineSyncEnabled(parsed.offlineSync);
          if (parsed.numpadPosEnabled !== undefined) setNumpadPosEnabled(parsed.numpadPosEnabled);
          if (parsed.barcodeScannerEnabled !== undefined) setBarcodeScannerEnabled(parsed.barcodeScannerEnabled);
          if (parsed.isDarkMode !== undefined) setIsDarkMode(parsed.isDarkMode);
          if (parsed.catalogLayout !== undefined) setCatalogLayout(parsed.catalogLayout);
        }
      } catch {}
    }
    loadStoredAppSettings();
  }, []);

  const updateAppSetting = async (key: string, value: any) => {
    try {
      const stored = await AsyncStorage.getItem('@udan_app_settings');
      const current = stored ? JSON.parse(stored) : {};
      current[key] = value;
      await AsyncStorage.setItem('@udan_app_settings', JSON.stringify(current));
    } catch {}
  };

  const loadOrgFeatureDefaults = async (orgId?: string) => {
    try {
      const targetOrg = orgId || organization?.id || user?.orgId;
      if (!targetOrg) return;
      const stored = await AsyncStorage.getItem(`@udan_org_feature_defaults_${targetOrg}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.barcodeScannerEnabled !== undefined) setOrgBarcodeDefault(parsed.barcodeScannerEnabled);
        if (parsed.numpadPosEnabled !== undefined) setOrgNumpadDefault(parsed.numpadPosEnabled);
      }
    } catch {}
  };

  const updateBarcodeSetting = async (val: boolean) => {
    setBarcodeScannerEnabled(val);
    await updateAppSetting('barcodeScannerEnabled', val);
    if (user?.id) {
      const { error: profErr } = await supabase
        .from('profiles')
        .update({ barcode_scanner_enabled: val, updated_at: new Date().toISOString() })
        .eq('id', user.id);
      if (profErr) console.warn('Profile barcode setting sync warning:', profErr.message);
    }
    if (isStoreOwner) {
      setOrgBarcodeDefault(val);
      const targetOrg = organization?.id || user?.orgId;
      if (targetOrg) {
        try {
          const stored = await AsyncStorage.getItem(`@udan_org_feature_defaults_${targetOrg}`);
          const parsed = {
            ...(organization?.featureDefaults || {}),
            ...(stored ? JSON.parse(stored) : {}),
            barcodeScannerEnabled: val,
          };
          await AsyncStorage.setItem(`@udan_org_feature_defaults_${targetOrg}`, JSON.stringify(parsed));
          await SupabaseData.updateOrganization(targetOrg, { featureDefaults: parsed });
        } catch {}
      }
    }
  };

  const updateNumpadSetting = async (val: boolean) => {
    setNumpadPosEnabled(val);
    await updateAppSetting('numpadPosEnabled', val);
    if (user?.id) {
      const { error: profErr } = await supabase
        .from('profiles')
        .update({ numpad_pos_enabled: val, updated_at: new Date().toISOString() })
        .eq('id', user.id);
      if (profErr) console.warn('Profile numpad setting sync warning:', profErr.message);
    }
    if (!val && posMode === 'NUMPAD') {
      setPosMode('CATALOG');
    }
    if (isStoreOwner) {
      setOrgNumpadDefault(val);
      const targetOrg = organization?.id || user?.orgId;
      if (targetOrg) {
        try {
          const stored = await AsyncStorage.getItem(`@udan_org_feature_defaults_${targetOrg}`);
          const parsed = {
            ...(organization?.featureDefaults || {}),
            ...(stored ? JSON.parse(stored) : {}),
            numpadPosEnabled: val,
          };
          await AsyncStorage.setItem(`@udan_org_feature_defaults_${targetOrg}`, JSON.stringify(parsed));
          await SupabaseData.updateOrganization(targetOrg, { featureDefaults: parsed });
        } catch {}
      }
    }
  };

  const updateCatalogLayout = (layout: 'grid' | 'list') => {
    setCatalogLayout(layout);
    updateAppSetting('catalogLayout', layout);
  };

  // Tab Navigation History & Hardware Back Handler
  const [tabHistory, setTabHistory] = useState<('HOME' | 'INVOICES' | 'POS' | 'REPORTS' | 'PROFILE' | 'SETTINGS' | 'DELETED_ORDERS')[]>(['HOME']);
  const lastBackPressRef = useRef<number>(0);

  useEffect(() => {
    setTabHistory((prev) => {
      if (prev.length === 0) return [activeTab];
      if (prev[prev.length - 1] === activeTab) return prev;
      return [...prev.slice(-20), activeTab];
    });
  }, [activeTab]);

  const closeNewProductModal = useCallback(() => {
    setNewProductModalVisible(false);
    setNewProdImage(null);
    setNewProdCategory('');
    setNewProdIsNewCategory(false);
    setNewProdCustomCategory('');
    setNewProdCatDropdownVisible(false);
    setNewProdScannerActive(false);
    setNewProdGstDropdownVisible(false);
  }, []);

  const closeEditStockModal = useCallback(() => {
    setEditStockModalVisible(false);
    setEditStockImage(null);
    setEditStockCatDropdownVisible(false);
    setEditStockGstDropdownVisible(false);
    setEditStockScannerActive(false);
  }, []);

  const navStateRef = useRef<any>({});
  navStateRef.current = {
    isAuthenticated,
    activeTab,
    tabHistory,
    posMode,
    searchQuery,
    newProdCatDropdownVisible,
    newProdGstDropdownVisible,
    editStockCatDropdownVisible,
    editStockGstDropdownVisible,
    newProdScannerActive,
    editStockScannerActive,
    fabMenuVisible,
    notificationModalVisible,
    qrSheetVisible,
    cartSheetVisible,
    manualQtyOpen: manualQtyProduct !== null,
    parkedCartsModalVisible,
    checkoutModalVisible,
    restockModalVisible,
    restockReminderVisible,
    newProductModalVisible,
    addUpiModalVisible,
    editStockModalVisible,
    editUpiModalVisible,
    deleteUpiModalVisible,
    deleteProductModalVisible,
    editOrgModalVisible,
    editUserModalVisible,
    addUserModalVisible,
    isAddingUser,
    whatsAppModalVisible,
    smsAutomationModalVisible,
    customerDirectoryModalVisible,
    messageTemplatesModalVisible,
    homeCardModalVisible,
    thermalReceiptModalVisible,
    continuousScannerVisible,
    dayEndClosingModalVisible,
  };

  const handleGoBack = useCallback(() => {
    const state = navStateRef.current;

    // Unauthenticated state: Double back to exit
    if (!state.isAuthenticated) {
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        BackHandler.exitApp();
        return true;
      }
      lastBackPressRef.current = now;
      if (Platform.OS === 'android') {
        ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
      }
      return true;
    }

    // 1. Form dropdowns & scanner overlays inside modal views
    if (state.newProdScannerActive) {
      setNewProdScannerActive(false);
      return true;
    }
    if (state.editStockScannerActive) {
      setEditStockScannerActive(false);
      return true;
    }
    if (state.newProdCatDropdownVisible) {
      setNewProdCatDropdownVisible(false);
      return true;
    }
    if (state.newProdGstDropdownVisible) {
      setNewProdGstDropdownVisible(false);
      return true;
    }
    if (state.editStockCatDropdownVisible) {
      setEditStockCatDropdownVisible(false);
      return true;
    }
    if (state.editStockGstDropdownVisible) {
      setEditStockGstDropdownVisible(false);
      return true;
    }

    // 2. Modals, Sheets & Overlays
    if (state.fabMenuVisible) {
      setFabMenuVisible(false);
      return true;
    }
    if (state.notificationModalVisible) {
      setNotificationModalVisible(false);
      return true;
    }
    if (state.qrSheetVisible) {
      setQrSheetVisible(false);
      setCurrentOrder(null);
      setQrCodeData(null);
      return true;
    }
    if (state.cartSheetVisible) {
      setCartSheetVisible(false);
      return true;
    }
    if (state.manualQtyOpen) {
      setManualQtyProduct(null);
      return true;
    }
    if (state.parkedCartsModalVisible) {
      setParkedCartsModalVisible(false);
      return true;
    }
    if (state.checkoutModalVisible) {
      setCheckoutModalVisible(false);
      return true;
    }
    if (state.restockModalVisible) {
      setRestockModalVisible(false);
      return true;
    }
    if (state.restockReminderVisible) {
      setRestockReminderVisible(false);
      return true;
    }
    if (state.newProductModalVisible) {
      closeNewProductModal();
      return true;
    }
    if (state.addUpiModalVisible) {
      setAddUpiModalVisible(false);
      return true;
    }
    if (state.editStockModalVisible) {
      closeEditStockModal();
      return true;
    }
    if (state.editUpiModalVisible) {
      setEditUpiModalVisible(false);
      return true;
    }
    if (state.deleteUpiModalVisible) {
      setDeleteUpiModalVisible(false);
      setUpiToDelete(null);
      return true;
    }
    if (state.deleteProductModalVisible) {
      setDeleteProductModalVisible(false);
      setProductToDelete(null);
      return true;
    }
    if (state.editOrgModalVisible) {
      setEditOrgModalVisible(false);
      return true;
    }
    if (state.editUserModalVisible) {
      setEditUserModalVisible(false);
      return true;
    }
    if (state.addUserModalVisible) {
      if (!state.isAddingUser) {
        setAddUserModalVisible(false);
        setAddUserError(null);
      }
      return true;
    }
    if (state.whatsAppModalVisible) {
      setWhatsAppModalVisible(false);
      return true;
    }
    if (state.smsAutomationModalVisible) {
      setSmsAutomationModalVisible(false);
      return true;
    }
    if (state.customerDirectoryModalVisible) {
      setCustomerDirectoryModalVisible(false);
      return true;
    }
    if (state.messageTemplatesModalVisible) {
      setMessageTemplatesModalVisible(false);
      return true;
    }
    if (state.homeCardModalVisible) {
      setHomeCardModalVisible(false);
      return true;
    }
    if (state.thermalReceiptModalVisible) {
      setThermalReceiptModalVisible(false);
      return true;
    }
    if (state.continuousScannerVisible) {
      setContinuousScannerVisible(false);
      return true;
    }
    if (state.dayEndClosingModalVisible) {
      setDayEndClosingModalVisible(false);
      return true;
    }

    // 3. Sub-modes (POS Numpad calculator -> switch back to Catalog)
    if (state.activeTab === 'POS' && state.posMode === 'NUMPAD') {
      setPosMode('CATALOG');
      return true;
    }

    // 4. POS / Inventory Search Query
    if (state.searchQuery && state.searchQuery.trim().length > 0) {
      setSearchQuery('');
      return true;
    }

    // 5. Tab Navigation History Stack
    const currentHist = state.tabHistory;
    if (currentHist && currentHist.length > 1) {
      const nextHist = [...currentHist];
      nextHist.pop(); // Remove active tab
      const prevTab = nextHist[nextHist.length - 1];
      navStateRef.current.tabHistory = nextHist;
      setTabHistory(nextHist);
      setActiveTab(prevTab);
      return true;
    }

    // If active tab is not HOME, transition back to HOME
    if (state.activeTab !== 'HOME') {
      navStateRef.current.tabHistory = ['HOME'];
      setTabHistory(['HOME']);
      setActiveTab('HOME');
      return true;
    }

    // 6. At HOME root: Double back press within 2000ms exits app
    const now = Date.now();
    if (now - lastBackPressRef.current < 2000) {
      BackHandler.exitApp();
      return true;
    }

    lastBackPressRef.current = now;
    if (Platform.OS === 'android') {
      ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
    } else {
      showToast({
        id: Date.now().toString(),
        title: 'Press back again to exit',
        message: 'Tap back once more to close udan',
        type: 'INFO',
      });
    }
    return true;
  }, [closeNewProductModal, closeEditStockModal]);

  useEffect(() => {
    const backSubscription = BackHandler.addEventListener('hardwareBackPress', handleGoBack);
    return () => backSubscription.remove();
  }, [handleGoBack]);

  // Battery & Offline Subscriptions
  useEffect(() => {
    batteryService.init().then((st) => setBatteryStatus(st)).catch(() => {});
    const unsubBattery = batteryService.subscribe((st) => setBatteryStatus(st));

    offlineSyncService.init().catch(() => {});
    const unsubOffline = offlineSyncService.subscribe((st) => setOfflineState(st));

    return () => {
      unsubBattery();
      unsubOffline();
    };
  }, []);

  // Load persisted parked customer carts on app launch
  useEffect(() => {
    async function loadParkedCarts() {
      try {
        const saved = await AsyncStorage.getItem('@udan_parked_carts_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && Array.isArray(parsed.carts) && parsed.carts.length > 0) {
            // Sanitize carts so empty carts never carry stale customer details
            const sanitizedCarts = parsed.carts.map((c: ParkedCart) => {
              if (!c.items || c.items.length === 0) {
                return {
                  ...c,
                  customerGst: '',
                  customerTradeName: '',
                  customerAddress: '',
                  customerName: '',
                  customerPhone: '',
                };
              }
              return c;
            });
            setParkedCarts(sanitizedCarts);
            const validActive = parsed.activeId && sanitizedCarts.some((c: ParkedCart) => c.id === parsed.activeId)
              ? parsed.activeId
              : sanitizedCarts[0].id;
            setActiveCartId(validActive);
            const active = sanitizedCarts.find((c: ParkedCart) => c.id === validActive) || sanitizedCarts[0];
            if (active) {
              setCart(active.items || []);
              setDiscount(active.discount || '0');
              setDiscountType(active.discountType || 'PERCENT');
              // Only restore customer if cart actually has items, otherwise leave blank
              if (active.items && active.items.length > 0) {
                setActiveCartGst(active.customerGst || '');
                setActiveCartTradeName(active.customerTradeName || '');
                setActiveCartAddress(active.customerAddress || '');
                setActiveCartCustomerName(active.customerName || '');
                setActiveCartCustomerPhone(active.customerPhone || '');
              } else {
                setActiveCartGst('');
                setActiveCartTradeName('');
                setActiveCartAddress('');
                setActiveCartCustomerName('');
                setActiveCartCustomerPhone('');
              }
            }
          }
        }
      } catch (err) {
        console.error('Failed to load parked carts', err);
      }
    }
    loadParkedCarts();
  }, []);

  // Persist parked carts whenever they change
  useEffect(() => {
    if (parkedCarts.length > 0) {
      AsyncStorage.setItem(
        '@udan_parked_carts_v1',
        JSON.stringify({ carts: parkedCarts, activeId: activeCartId })
      ).catch((err) => console.error('Failed to save parked carts', err));
    }
  }, [parkedCarts, activeCartId]);

  // Keep active cart state in sync with current items and discounts
  useEffect(() => {
    setParkedCarts((prev) => {
      const idx = prev.findIndex((c) => c.id === activeCartId);
      if (idx === -1) {
        return [
          ...prev,
          {
            id: activeCartId,
            name: `Customer ${prev.length + 1}`,
            items: cart,
            discount,
            discountType,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ];
      }
      const current = prev[idx];
      if (
        current.items === cart &&
        current.discount === discount &&
        current.discountType === discountType
      ) {
        return prev;
      }
      const updated = [...prev];
      updated[idx] = {
        ...current,
        items: cart,
        discount,
        discountType,
        updatedAt: new Date().toISOString(),
      };
      return updated;
    });
  }, [cart, discount, discountType, activeCartId]);

  // Session verification triggered directly on Splash Screen
  const handleSessionCheckResult = async (profile: UserProfile | null) => {
    try {
      if (profile) {
        await handleAuthSuccess(profile);
        setActiveTab('HOME');
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }
    } catch (err) {
      console.warn('handleSessionCheckResult error, falling back to login:', err);
      setIsAuthenticated(false);
    } finally {
      setIsCheckingSession(false);
    }
  };

  const handleAuthSuccess = async (profile: UserProfile) => {
    const rawGst = profile.gstNumber && profile.gstNumber !== 'Not Registered' ? profile.gstNumber : undefined;
    const resolvedHasGst = profile.hasGst !== undefined ? Boolean(profile.hasGst && rawGst) : Boolean(rawGst);
    const cleanGst = resolvedHasGst ? rawGst : undefined;
    const isOwner = Boolean(
      profile.isOwner ||
      profile.role === 'OWNER' ||
      profile.email?.toLowerCase() === 'mihirjariwala334@gmail.com'
    );
    const resolvedRole: 'OWNER' | 'ADMIN' | 'CASHIER' = isOwner
      ? 'OWNER'
      : (profile.role === 'ADMIN' ? 'ADMIN' : 'CASHIER');

    setUser({
      id: profile.id,
      name: profile.name,
      email: profile.email,
      role: resolvedRole,
      isOwner,
      phone: profile.phone,
      avatarUrl: profile.profileImage,
    });
    setOrganization({
      id: profile.orgId,
      name: profile.orgName || 'udan',
      phone: profile.phone,
      hasGst: resolvedHasGst,
      gstNumber: cleanGst,
      address: profile.address || undefined,
      currency: 'INR',
      orgImage: profile.orgImage,
    });
    setActiveUserRole(resolvedRole);
    setIsAuthenticated(true);
    setAuthModalVisible(false);

    await loadOrgFeatureDefaults(profile.orgId);

    // Apply terminal settings from Supabase profile / org feature defaults first, then local cache
    try {
      const userSettingsKey = `@udan_app_settings_${profile.id}`;
      const orgDefaultsKey = `@udan_org_feature_defaults_${profile.orgId}`;
      if (profile.orgFeatureDefaults) {
        await AsyncStorage.setItem(orgDefaultsKey, JSON.stringify(profile.orgFeatureDefaults));
        if (profile.orgFeatureDefaults.barcodeScannerEnabled !== undefined) {
          setOrgBarcodeDefault(profile.orgFeatureDefaults.barcodeScannerEnabled);
        }
        if (profile.orgFeatureDefaults.numpadPosEnabled !== undefined) {
          setOrgNumpadDefault(profile.orgFeatureDefaults.numpadPosEnabled);
        }
        if (profile.orgFeatureDefaults.messageTemplates) {
          MessageTemplateService.loadTemplates(
            profile.orgId,
            profile.orgFeatureDefaults.messageTemplates
          ).catch(() => {});
        }
        if (profile.orgFeatureDefaults.homeCard) {
          HomeCardService.loadConfig(
            profile.orgId,
            profile.orgFeatureDefaults.homeCard
          )
            .then((c) => setHomeCardConfig(c))
            .catch(() => {});
        }
      }

      if (profile.barcodeScannerEnabled !== undefined || profile.numpadPosEnabled !== undefined) {
        const initBarcode = profile.barcodeScannerEnabled !== undefined ? profile.barcodeScannerEnabled : true;
        const initNumpad = profile.numpadPosEnabled !== undefined ? profile.numpadPosEnabled : true;
        setBarcodeScannerEnabled(initBarcode);
        setNumpadPosEnabled(initNumpad);
        await AsyncStorage.setItem(userSettingsKey, JSON.stringify({
          barcodeScannerEnabled: initBarcode,
          numpadPosEnabled: initNumpad,
        }));
      } else {
        const storedUser = await AsyncStorage.getItem(userSettingsKey);
        if (storedUser) {
          const parsed = JSON.parse(storedUser);
          if (parsed.barcodeScannerEnabled !== undefined) setBarcodeScannerEnabled(parsed.barcodeScannerEnabled);
          if (parsed.numpadPosEnabled !== undefined) setNumpadPosEnabled(parsed.numpadPosEnabled);
        } else if (!isOwner) {
          const storedOrgDef = await AsyncStorage.getItem(orgDefaultsKey);
          const orgDef = profile.orgFeatureDefaults || (storedOrgDef ? JSON.parse(storedOrgDef) : {});
          const initBarcode = orgDef.barcodeScannerEnabled !== undefined ? orgDef.barcodeScannerEnabled : true;
          const initNumpad = orgDef.numpadPosEnabled !== undefined ? orgDef.numpadPosEnabled : true;

          setBarcodeScannerEnabled(initBarcode);
          setNumpadPosEnabled(initNumpad);
          await AsyncStorage.setItem(userSettingsKey, JSON.stringify({
            barcodeScannerEnabled: initBarcode,
            numpadPosEnabled: initNumpad,
          }));
        }
      }
    } catch {}

    await refreshAllData(profile.orgId);
  };

  const handleSaveOrganization = async (updates: {
    name: string;
    hasGst: boolean;
    gstNumber: string | null;
    address?: string;
    phone?: string;
    contactEmail?: string;
    orgImage?: string | null;
    legalName?: string;
    constitution?: string;
    owners?: string[];
  }) => {
    if (!isStoreOwner) {
      Alert.alert('Access Denied', 'Only the organization owner can edit business details.');
      return;
    }
    const orgId = organization?.id || user?.orgId || user?.id;
    if (!orgId) return;
    try {
      const targetGst = updates.hasGst && updates.gstNumber && updates.gstNumber.trim().toUpperCase() !== 'NOT REGISTERED'
        ? updates.gstNumber.trim().toUpperCase()
        : null;
      const updated = await SupabaseData.updateOrganization(orgId, {
        name: updates.name,
        hasGst: Boolean(updates.hasGst && targetGst),
        gstNumber: targetGst,
        address: updates.address,
        phone: updates.phone,
        contactEmail: updates.contactEmail,
        legalName: updates.legalName,
        constitution: updates.constitution,
        owners: updates.owners,
        orgImage: updates.orgImage,
      });

      if (updates.orgImage !== undefined) {
        await ImageService.saveOrgImage(orgId, updates.orgImage);
      }

      setOrganization((prev: any) => ({
        ...prev,
        id: orgId,
        name: updated.name,
        hasGst: updated.hasGst,
        gstNumber: updated.hasGst ? updated.gstNumber : undefined,
        address: updated.address,
        phone: updated.phone,
        featureDefaults: updated.featureDefaults,
        orgImage: updated.orgImage !== undefined ? updated.orgImage : (updates.orgImage !== undefined ? updates.orgImage : prev?.orgImage),
        legalName: updated.legalName || updates.legalName,
        constitution: updated.constitution || updates.constitution,
        owners: updated.owners || updates.owners,
      }));

      setUser((prev: any) => (prev ? {
        ...prev,
        orgName: updated.name,
        phone: updated.phone || prev.phone,
        address: updated.address || prev.address,
        gstNumber: updated.hasGst ? updated.gstNumber : undefined,
      } : prev));

      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Store Details Saved',
        message: 'Organization details and picture saved.',
      });
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Save Failed',
        message: err.message || 'Could not update organization.',
      });
    }
  };

  const handlePickProfileImage = async () => {
    if (!user?.id) return;
    const uri = await ImageService.pickImage();
    if (uri) {
      await ImageService.saveProfileAvatar(user.id, uri);
      await ImageService.syncToSupabase({ profileImage: uri });
      const { error: avatarErr } = await supabase
        .from('profiles')
        .update({ avatar_url: uri, updated_at: new Date().toISOString() })
        .eq('id', user.id);
      if (avatarErr) {
        console.warn('Profile avatar DB sync warning:', avatarErr.message);
      }
      setUser((prev: any) => ({ ...prev, avatarUrl: uri }));
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Profile Picture Updated',
        message: 'Your profile picture has been updated.',
      });
    }
  };

  const handleRemoveProfileImage = async () => {
    if (!user?.id) return;
    await ImageService.saveProfileAvatar(user.id, null);
    await ImageService.syncToSupabase({ profileImage: null });
    const { error: avatarErr } = await supabase
      .from('profiles')
      .update({ avatar_url: null, updated_at: new Date().toISOString() })
      .eq('id', user.id);
    if (avatarErr) {
      console.warn('Profile avatar removal DB warning:', avatarErr.message);
    }
    setUser((prev: any) => ({ ...prev, avatarUrl: undefined }));
  };

  const handleLogout = async () => {
    try {
      await SupabaseAuth.signOut();
      await AsyncStorage.clear();
      setIsAuthenticated(false);
      setUser(null);
      setOrganization(null);
      setCart([]);
      setOrders([]);
      setProducts([]);
      setUpiAccounts([]);
      setPaymentLogs([]);
      setTeamMembers([]);
      setAuthModalVisible(true);
    } catch (e) {
      console.error(e);
    }
  };

  const currentOrderRef = useRef<Order | null>(null);
  useEffect(() => {
    currentOrderRef.current = currentOrder;
  }, [currentOrder]);

  // Realtime subscription via Supabase across all 8 synced tables + foreground resync
  useEffect(() => {
    const activeOrgId = organization?.id;
    if (!isAuthenticated || !activeOrgId) return;

    const orgFilter = `org_id=eq.${activeOrgId}`;
    const channel = supabase
      .channel(`udan-pos-realtime-${activeOrgId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: orgFilter },
        (payload: any) => {
          loadOrders(activeOrgId);
          if (payload.new && payload.new.payment_status === 'PAID') {
            if (currentOrderRef.current && currentOrderRef.current.id === payload.new.id) {
              setQrSheetVisible(false);
              setCurrentOrder(null);
              setQrCodeData(null);
            }
            showToast({
              id: Date.now().toString(),
              type: 'SUCCESS',
              title: 'Payment Received',
              message: `Order #${payload.new.order_number} marked PAID in Supabase!`,
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'organizations', filter: `id=eq.${activeOrgId}` },
        (payload: any) => {
          if (payload.new && payload.new.id === activeOrgId) {
            setOrganization((prev: any) => {
              const nextHasGst = payload.new.has_gst !== undefined && payload.new.has_gst !== null
                ? Boolean(payload.new.has_gst)
                : (payload.new.gst_number !== undefined ? Boolean(payload.new.gst_number) : prev?.hasGst);
              const nextGst = nextHasGst
                ? (payload.new.gst_number !== undefined ? (payload.new.gst_number || undefined) : prev?.gstNumber)
                : undefined;
              return {
                ...prev,
                id: payload.new.id,
                name: payload.new.name || prev?.name,
                phone: payload.new.phone !== undefined ? (payload.new.phone || undefined) : prev?.phone,
                address: payload.new.address !== undefined ? (payload.new.address || undefined) : prev?.address,
                hasGst: nextHasGst,
                gstNumber: nextGst,
                currency: payload.new.currency || 'INR',
                legalName: payload.new.legal_name !== undefined ? (payload.new.legal_name || undefined) : prev?.legalName,
                constitution: payload.new.constitution !== undefined ? (payload.new.constitution || undefined) : prev?.constitution,
                owners: Array.isArray(payload.new.owners) ? payload.new.owners : prev?.owners,
                orgImage: payload.new.org_image !== undefined ? (payload.new.org_image || undefined) : prev?.orgImage,
                featureDefaults: payload.new.feature_defaults || prev?.featureDefaults,
              };
            });
            if (payload.new.feature_defaults?.messageTemplates) {
              MessageTemplateService.loadTemplates(
                activeOrgId,
                payload.new.feature_defaults.messageTemplates
              ).catch(() => {});
            }
            if (payload.new.feature_defaults?.homeCard) {
              HomeCardService.loadConfig(
                activeOrgId,
                payload.new.feature_defaults.homeCard
              )
                .then((c) => setHomeCardConfig(c))
                .catch(() => {});
            }
            if (payload.new.org_image !== undefined) {
              ImageService.saveOrgImage(activeOrgId, payload.new.org_image || null).catch(() => {});
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products', filter: orgFilter },
        () => {
          loadProducts(activeOrgId);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stock_logs', filter: orgFilter },
        () => {
          loadProducts(activeOrgId);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles', filter: orgFilter },
        (payload: any) => {
          loadTeamMembers(activeOrgId);
          if (payload.new && user?.id && payload.new.id === user.id) {
            if (payload.new.is_active === false) {
              handleLogout();
              return;
            }
            setUser((prev: any) => (prev ? {
              ...prev,
              name: payload.new.name || prev.name,
              email: payload.new.email || prev.email,
              phone: payload.new.phone !== undefined ? (payload.new.phone || undefined) : prev.phone,
              avatarUrl: payload.new.avatar_url !== undefined ? (payload.new.avatar_url || undefined) : prev.avatarUrl,
            } : prev));
            if (payload.new.barcode_scanner_enabled !== undefined) {
              setBarcodeScannerEnabled(Boolean(payload.new.barcode_scanner_enabled));
            }
            if (payload.new.numpad_pos_enabled !== undefined) {
              setNumpadPosEnabled(Boolean(payload.new.numpad_pos_enabled));
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'upi_accounts', filter: orgFilter },
        () => {
          loadUpiAccounts(activeOrgId);
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'payment_logs', filter: orgFilter },
        (payload: any) => {
          loadPaymentLogs(activeOrgId);
          if (payload.new) {
            showToast({
              id: Date.now().toString(),
              type: 'INFO',
              title: 'Bank Payment Logged',
              message: `Incoming ₹${payload.new.amount} received via ${payload.new.source || 'UPI'}.`,
            });
          }
        }
      )
      .subscribe((status) => {
        setSocketConnected(status === 'SUBSCRIBED');
      });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshAllData(activeOrgId).catch(() => {});
      }
    });

    return () => {
      appStateSub.remove();
      supabase.removeChannel(channel);
    };
  }, [isAuthenticated, organization?.id, user?.id]);

  function showToast(config: ToastConfig) {
    setToast(config);
  }

  async function loadOrganization(orgId?: string) {
    try {
      const targetOrg = orgId || organization?.id || user?.orgId || 'cb64a099-71de-4be8-b809-09d93605ca05';
      const org = await SupabaseData.getOrganization(targetOrg);
      if (org) {
        setOrganization((prev: any) => ({
          ...prev,
          id: org.id,
          name: org.name || prev?.name || 'udan',
          phone: org.phone !== undefined ? org.phone : prev?.phone,
          address: org.address !== undefined ? org.address : prev?.address,
          hasGst: org.hasGst !== undefined ? org.hasGst : Boolean(org.gstNumber),
          gstNumber: org.hasGst === false ? undefined : org.gstNumber,
          currency: org.currency || prev?.currency || 'INR',
          legalName: org.legalName !== undefined ? org.legalName : prev?.legalName,
          constitution: org.constitution !== undefined ? org.constitution : prev?.constitution,
          owners: org.owners !== undefined ? org.owners : prev?.owners,
          orgImage: org.orgImage !== undefined ? org.orgImage : prev?.orgImage,
          featureDefaults: org.featureDefaults || prev?.featureDefaults,
        }));
        MessageTemplateService.loadTemplates(
          org.id,
          org.featureDefaults?.messageTemplates
        ).catch(() => {});
        HomeCardService.loadConfig(
          org.id,
          org.featureDefaults?.homeCard
        )
          .then((c) => setHomeCardConfig(c))
          .catch(() => {});
      }
    } catch (e) {
      console.warn('Failed to load organization:', e);
    }
  }

  function syncSmsQuotaState() {
    const cfg = SmsAutomationService.getCachedConfig();
    const quota = SmsAutomationService.getQuotaSnapshot();
    setSmsEnabled(cfg.enabled);
    setSmsQuota(quota);
    SmsAutomationService.hasPermission()
      .then((perm) => {
        setSmsAutomationActive(Boolean(Platform.OS === 'android' && cfg.enabled && perm && !quota.isPausedToday));
      })
      .catch(() => {});
  }

  function promptLowSmsIfNeeded(quota?: SmsQuotaSnapshot) {
    if (!quota || Platform.OS !== 'android') return;
    if (quota.isPausedToday) return;
    if (quota.isExhausted || (quota.isLow && !quota.isLowAlertDismissedToday)) {
      Alert.alert(
        quota.isExhausted ? 'Daily SIM SMS Limit Reached' : `Low SIM SMS (${quota.remaining} left)`,
        quota.isExhausted
          ? `Your "${quota.planName}" quota (${quota.limit} SMS) is finished. Disable auto-SMS for the rest of today?`
          : `Only ${quota.remaining} of ${quota.limit} SMS left on "${quota.planName}". Do you want to disable auto-SMS for the rest of today?`,
        [
          {
            text: 'Keep Sending',
            style: 'cancel',
            onPress: () => {
              SmsAutomationService.dismissLowAlertForToday().catch(() => {});
            },
          },
          {
            text: 'Disable for Today',
            style: 'destructive',
            onPress: () => {
              SmsAutomationService.pauseForToday()
                .then(() => {
                  syncSmsQuotaState();
                  showToast({
                    id: Date.now().toString(),
                    type: 'INFO',
                    title: 'Auto-SMS Paused for Today',
                    message: 'Automatic SMS is disabled until tomorrow. Manual WhatsApp remains active.',
                    duration: 3500,
                  });
                })
                .catch(() => {});
            },
          },
        ]
      );
    }
  }

  useEffect(() => {
    syncSmsQuotaState();
    const unsub = SmsAutomationService.subscribe(() => {
      syncSmsQuotaState();
    });
    return unsub;
  }, []);

  useEffect(() => {
    MessageTemplateService.loadTemplates(
      organization?.id,
      organization?.featureDefaults?.messageTemplates
    )
      .then((t) => setTemplatesCustomized(MessageTemplateService.isCustomized(t)))
      .catch(() => {});
    const unsub = MessageTemplateService.subscribe(() => {
      setTemplatesCustomized(MessageTemplateService.isCustomized());
    });
    return unsub;
  }, [organization?.id]);

  useEffect(() => {
    HomeCardService.loadConfig(
      organization?.id,
      organization?.featureDefaults?.homeCard
    )
      .then((c) => setHomeCardConfig(c))
      .catch(() => {});
    const unsub = HomeCardService.subscribe(() => {
      setHomeCardConfig(HomeCardService.getCachedConfig());
    });
    return unsub;
  }, [organization?.id]);

  const handleSaveHomeCardConfig = async (nextCard: HomeCardConfig) => {
    setHomeCardConfig(nextCard);
    const targetOrg = organization?.id || user?.orgId;
    if (targetOrg) {
      const mergedDefaults = {
        ...(organization?.featureDefaults || {}),
        homeCard: nextCard,
      };
      setOrganization((prev: any) =>
        prev ? { ...prev, featureDefaults: mergedDefaults } : prev
      );
      try {
        await AsyncStorage.setItem(
          `@udan_org_feature_defaults_${targetOrg}`,
          JSON.stringify(mergedDefaults)
        );
        await SupabaseData.updateOrganization(targetOrg, {
          featureDefaults: mergedDefaults,
        });
      } catch (err: any) {
        console.warn('Org home card sync warning:', err?.message || err);
      }
    }
    showToast({
      id: Date.now().toString(),
      type: 'SUCCESS',
      title: 'Home Card Updated',
      message: 'Your business card design is saved and ready to share.',
      duration: 2600,
    });
  };

  const handleSaveMessageTemplates = async (nextTemplates: MessageTemplatesConfig) => {
    setTemplatesCustomized(MessageTemplateService.isCustomized(nextTemplates));
    const targetOrg = organization?.id || user?.orgId;
    if (targetOrg) {
      const mergedDefaults = {
        ...(organization?.featureDefaults || {}),
        messageTemplates: nextTemplates,
      };
      setOrganization((prev: any) =>
        prev ? { ...prev, featureDefaults: mergedDefaults } : prev
      );
      try {
        await AsyncStorage.setItem(
          `@udan_org_feature_defaults_${targetOrg}`,
          JSON.stringify(mergedDefaults)
        );
        await SupabaseData.updateOrganization(targetOrg, {
          featureDefaults: mergedDefaults,
        });
      } catch (err: any) {
        console.warn('Org message template sync warning:', err?.message || err);
      }
    }
    showToast({
      id: Date.now().toString(),
      type: 'SUCCESS',
      title: 'Invoice Templates Saved',
      message: 'Future customer invoice messages will use your custom template.',
      duration: 2800,
    });
  };

  async function refreshAllData(orgId?: string) {
    const targetOrgId = orgId || organization?.id || user?.orgId || 'cb64a099-71de-4be8-b809-09d93605ca05';
    SmsAutomationService.loadConfig()
      .then(() => syncSmsQuotaState())
      .catch(() => {});
    // [DISABLED] Automatic WhatsApp backend disabled
    // WhatsAppAutomationService.setOrg(targetOrgId);
    // WhatsAppAutomationService.refreshStatus(targetOrgId).then((s) => { if (s) setWhatsappAutomationStatus(s); }).catch(() => {});
    await Promise.all([
      loadOrganization(targetOrgId),
      loadProducts(targetOrgId),
      loadUpiAccounts(targetOrgId),
      loadOrders(targetOrgId),
      loadPaymentLogs(targetOrgId),
      loadTeamMembers(targetOrgId),
    ]);
  }

  async function handleUserPullToRefresh() {
    setIsRefreshing(true);
    try {
      await refreshAllData();
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Data Synced',
        message: 'Store profile & database details updated.',
      });
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Sync Warning',
        message: err?.message || 'Could not refresh data.',
      });
    } finally {
      setIsRefreshing(false);
    }
  }

  // Ensure inventory is always loaded when user is active
  useEffect(() => {
    if (isAuthenticated && products.length === 0) {
      loadProducts(organization?.id || user?.orgId);
    }
  }, [isAuthenticated, organization?.id, user?.orgId, products.length]);

  async function loadProducts(orgId?: string) {
    try {
      const targetOrg = orgId || organization?.id || user?.orgId || 'cb64a099-71de-4be8-b809-09d93605ca05';
      let list = await SupabaseData.getProducts(targetOrg);
      if ((!list || list.length === 0) && targetOrg) {
        list = await SupabaseData.getProducts();
      }
      if (!list) list = [];

      const maxMap = await getMaxStockMap();
      let hasUpdates = false;

      let imageMap: Record<string, string> = {};
      try {
        const rawImgMap = await AsyncStorage.getItem('@udan_product_image_map_v1');
        if (rawImgMap) imageMap = JSON.parse(rawImgMap);
      } catch {}

      const enriched: Product[] = list.map((p) => {
        const storedMax = maxMap[p.id];
        let resolvedMax = storedMax !== undefined && storedMax > 0 ? storedMax : p.currentStock;
        if (p.currentStock > resolvedMax) {
          resolvedMax = p.currentStock;
          maxMap[p.id] = resolvedMax;
          hasUpdates = true;
        } else if (storedMax === undefined && p.currentStock > 0) {
          maxMap[p.id] = p.currentStock;
          hasUpdates = true;
        }

        const resolvedImage = p.imageUrl || imageMap[p.id] || undefined;

        return {
          ...p,
          imageUrl: resolvedImage,
          maxStock: resolvedMax > 0 ? resolvedMax : (p.currentStock > 0 ? p.currentStock : 1),
        };
      });

      if (hasUpdates) {
        await saveMaxStockMap(maxMap);
      }

      setProducts(enriched);
      setCart((prev) =>
        prev
          .map((c) => {
            const fresh = enriched.find((p: Product) => p.id === c.product.id);
            return fresh ? { ...c, product: fresh } : null;
          })
          .filter(Boolean) as { product: Product; quantity: number }[]
      );
    } catch (err) {
      console.log('Failed to load products from Supabase', err);
    }
  }

  async function loadUpiAccounts(orgId?: string) {
    try {
      const targetOrg = orgId || organization?.id;
      const accounts = await SupabaseData.getUpiAccounts(targetOrg);
      setUpiAccounts(accounts);
      if (accounts.length > 0 && (!selectedUpiId || !accounts.some((a) => a.id === selectedUpiId))) {
        const defaultAcc = accounts.find((a) => a.isDefault) || accounts[0];
        setSelectedUpiId(defaultAcc.id);
      } else if (accounts.length === 0) {
        setSelectedUpiId('');
      }
    } catch (err) {
      console.log('Failed to load UPI accounts from Supabase', err);
    }
  }

  async function loadOrders(orgId?: string) {
    try {
      const targetOrg = orgId || organization?.id;
      const ordersList = await SupabaseData.getOrders(targetOrg);
      setOrders(ordersList);
    } catch (err) {
      console.log('Failed to load orders from Supabase', err);
    }
  }

  async function loadPaymentLogs(orgId?: string) {
    try {
      const targetOrg = orgId || organization?.id;
      const logs = await SupabaseData.getPaymentLogs(targetOrg);
      setPaymentLogs(logs);
    } catch (err) {
      console.log('Failed to load payment logs from Supabase', err);
    }
  }

  async function loadTeamMembers(orgId?: string) {
    try {
      const targetOrg = orgId || organization?.id;
      if (!targetOrg) return;
      const members = await SupabaseData.getTeamMembers(targetOrg);
      setTeamMembers(members);
    } catch (err) {
      console.log('Failed to load team members from Supabase', err);
    }
  }

  const handleAddUserSubmit = async () => {
    if (!isStoreOwner) {
      setAddUserError('Only the store owner can add team members.');
      return;
    }
    setAddUserError(null);
    if (!newMemberName.trim()) {
      setAddUserError('Please enter full name.');
      return;
    }
    if (!newMemberEmail.trim() || !newMemberEmail.includes('@') || !newMemberEmail.includes('.')) {
      setAddUserError('Please enter a valid work email address.');
      return;
    }
    if (newMemberPassword.trim().length < 6) {
      setAddUserError('Password must be at least 6 characters.');
      return;
    }

    const orgId = organization?.id || user?.id || 'cb64a099-71de-4be8-b809-09d93605ca05';
    const newMember: TeamMember = {
      id: '',
      name: newMemberName.trim(),
      email: newMemberEmail.trim().toLowerCase(),
      role: newMemberRole,
      basePassword: newMemberPassword.trim() || 'UdanPass2026!',
      barcodeScannerEnabled: newMemberBarcodeEnabled,
      numpadPosEnabled: newMemberNumpadEnabled,
    };

    setIsAddingUser(true);
    try {
      const updated = await SupabaseData.addTeamMember(orgId, newMember, organization?.name);
      setTeamMembers(updated);
      setAddUserModalVisible(false);
      setNewMemberName('');
      setNewMemberEmail('');
      setNewMemberRole('CASHIER');
      setNewMemberPassword('UdanPass2026!');
      setAddUserError(null);

      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Staff Member Added',
        message: `${newMember.name} registered as ${newMemberRole}.`,
      });
    } catch (e: any) {
      console.warn('handleAddUserSubmit error:', e);
      setAddUserError(e?.message || 'Could not save member to Supabase.');
    } finally {
      setIsAddingUser(false);
    }
  };

  const handleRemoveTeamMember = (member: TeamMember) => {
    if (!isStoreOwner) {
      Alert.alert('Access Denied', 'Only the store owner can remove team members.');
      return;
    }
    Alert.alert(
      'Remove Staff Member',
      `Revoke retail terminal access for ${member.name} (${member.email})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            const orgId = organization?.id || user?.id || 'cb64a099-71de-4be8-b809-09d93605ca05';
            try {
              const updated = await SupabaseData.removeTeamMember(orgId, member.id);
              setTeamMembers(updated);
              showToast({
                id: Date.now().toString(),
                type: 'SUCCESS',
                title: 'Access Revoked',
                message: `${member.name} has been removed.`,
              });
            } catch (err: any) {
              Alert.alert('Remove Failed', err?.message || 'Could not remove team member from Supabase.');
            }
          },
        },
      ]
    );
  };

  const handleOpenCurrentUserEdit = () => {
    const dbSelf = teamMembers.find(
      (m) => m.id === user?.id || (user?.email && m.email?.toLowerCase() === user.email.toLowerCase())
    );
    handleOpenEditMember(
      {
        id: dbSelf?.id || user?.id || 'admin-profile',
        name: user?.name || dbSelf?.name || (isStoreOwner ? 'Store Owner' : 'Store Operator'),
        email: user?.email || dbSelf?.email || '',
        role: isStoreOwner ? 'ADMIN' : (user?.role || 'CASHIER'),
        phone: user?.phone || dbSelf?.phone,
        isActive: true,
        barcodeScannerEnabled: dbSelf?.barcodeScannerEnabled ?? barcodeScannerEnabled,
        numpadPosEnabled: dbSelf?.numpadPosEnabled ?? numpadPosEnabled,
      },
      isStoreOwner
    );
  };

  const handleOpenEditMember = (member: TeamMember, isOwner: boolean = false) => {
    setSelectedMemberToEdit(member);
    setIsEditingOwner(isOwner);
    setEditUserModalVisible(true);
  };

  const handleToggleMemberActive = (member: TeamMember) => {
    if (!isStoreOwner) {
      Alert.alert('Access Denied', 'Only the store owner can modify account status.');
      return;
    }
    const isCurrentlyActive = member.isActive !== false;
    const actionWord = isCurrentlyActive ? 'Disable' : 'Reactivate';
    Alert.alert(
      `${actionWord} User Account?`,
      isCurrentlyActive
        ? `Are you sure you want to disable ${member.name}? They will not be able to log in to the sales terminal.`
        : `Reactivate ${member.name} for sales terminal access?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: actionWord,
          style: isCurrentlyActive ? 'destructive' : 'default',
          onPress: async () => {
            const orgId = organization?.id || user?.id || 'cb64a099-71de-4be8-b809-09d93605ca05';
            try {
              const updated = await SupabaseData.toggleTeamMemberActive(orgId, member.id, !isCurrentlyActive);
              setTeamMembers(updated);
              showToast({
                id: Date.now().toString(),
                type: isCurrentlyActive ? 'INFO' : 'SUCCESS',
                title: isCurrentlyActive ? 'Account Disabled' : 'Account Reactivated',
                message: `${member.name} is now ${isCurrentlyActive ? 'disabled' : 'active'}.`,
              });
            } catch (err: any) {
              Alert.alert('Status Update Failed', err?.message || 'Could not update user status.');
            }
          },
        },
      ]
    );
  };

  const handleSaveMemberUpdates = async (updates: {
    id: string;
    name: string;
    email?: string;
    role: 'ADMIN' | 'CASHIER';
    phone?: string;
    isActive: boolean;
    newPassword?: string;
    barcodeScannerEnabled?: boolean;
    numpadPosEnabled?: boolean;
  }) => {
    if (!isStoreOwner && updates.id !== user?.id) {
      Alert.alert('Access Denied', 'Only the store owner can edit team members.');
      return;
    }
    const orgId = organization?.id || user?.id || 'cb64a099-71de-4be8-b809-09d93605ca05';

    if (isEditingOwner || updates.id === user?.id) {
      const updated = await SupabaseData.updateTeamMember(orgId, updates.id, updates);
      setTeamMembers(updated);
      setUser((prev: any) => ({
        ...prev,
        name: updates.name,
        email: updates.email ? updates.email.toLowerCase() : prev?.email,
        phone: updates.phone !== undefined ? (updates.phone || undefined) : prev?.phone,
      }));
      if (updates.barcodeScannerEnabled !== undefined) {
        setBarcodeScannerEnabled(updates.barcodeScannerEnabled);
        await updateAppSetting('barcodeScannerEnabled', updates.barcodeScannerEnabled);
      }
      if (updates.numpadPosEnabled !== undefined) {
        setNumpadPosEnabled(updates.numpadPosEnabled);
        await updateAppSetting('numpadPosEnabled', updates.numpadPosEnabled);
        if (!updates.numpadPosEnabled && posMode === 'NUMPAD') {
          setPosMode('CATALOG');
        }
      }
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Profile Updated',
        message: 'Your administrator profile details have been saved.',
      });
      return;
    }

    const updated = await SupabaseData.updateTeamMember(orgId, updates.id, updates);
    setTeamMembers(updated);
    showToast({
      id: Date.now().toString(),
      type: 'SUCCESS',
      title: 'Staff Member Updated',
      message: `${updates.name}'s details have been saved.`,
    });
  };

  // Cart Management
  function addToCart(product: Product, customPrice?: number) {
    if (product.currentStock <= 0) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Out of Stock',
        message: `${product.name} is currently sold out.`,
      });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.currentStock) {
          showToast({
            id: Date.now().toString(),
            type: 'WARNING',
            title: 'Stock Limit Reached',
            message: `Only ${product.currentStock} units available for ${product.name}.`,
          });
          return prev;
        }
        const updated = {
          ...existing,
          quantity: existing.quantity + 1,
          customPrice: customPrice !== undefined ? customPrice : existing.customPrice,
        };
        return [updated, ...prev.filter((item) => item.product.id !== product.id)];
      }
      return [{ product, quantity: 1, customPrice }, ...prev];
    });

    // Auto-scroll product grid to top so newly added item block is immediately visible
    setTimeout(() => {
      posFlatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }, 50);
  }

  function removeFromCart(productId: string) {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === productId);
      if (existing && existing.quantity > 1) {
        return prev.map((item) =>
          item.product.id === productId ? { ...item, quantity: item.quantity - 1 } : item
        );
      }
      return prev.filter((item) => item.product.id !== productId);
    });
  }

  function updateCartQuantity(product: Product, quantity: number, customPrice?: number) {
    if (quantity <= 0) {
      removeFromCart(product.id);
      return;
    }

    if (product.currentStock <= 0) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Out of Stock',
        message: `${product.name} is currently sold out.`,
      });
      return;
    }

    const clampedQty = Math.min(quantity, product.currentStock);
    if (quantity > product.currentStock) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Stock Limit Reached',
        message: `Only ${product.currentStock} units available for ${product.name}. Quantity set to maximum stock.`,
      });
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        const updated = {
          ...existing,
          quantity: clampedQty,
          customPrice: customPrice !== undefined ? customPrice : existing.customPrice,
        };
        return [updated, ...prev.filter((item) => item.product.id !== product.id)];
      }
      return [{ product, quantity: clampedQty, customPrice }, ...prev];
    });
  }

  const handleOpenManualQuantity = (prod: Product) => {
    const existing = cart.find((c) => c.product.id === prod.id);
    setManualQtyProduct({
      product: prod,
      quantity: existing ? existing.quantity : 0,
      initialUnitPrice: existing?.customPrice,
    });
  };

  function clearCart() {
    setCart([]);
    setDiscount('0');
    setActiveCartGst('');
    setActiveCartTradeName('');
    setActiveCartAddress('');
    setActiveCartCustomerName('');
    setActiveCartCustomerPhone('');
    setParkedCarts((prev) =>
      prev.map((c) =>
        c.id === activeCartId
          ? {
              ...c,
              items: [],
              discount: '0',
              customerGst: '',
              customerTradeName: '',
              customerAddress: '',
              customerName: '',
              customerPhone: '',
              updatedAt: new Date().toISOString(),
            }
          : c
      )
    );
  }

  function handleSetCustomerGst(
    gst: string,
    tradeName?: string,
    address?: string,
    customerName?: string,
    customerPhone?: string
  ) {
    setActiveCartGst(gst);
    setActiveCartTradeName(tradeName || '');
    setActiveCartAddress(address || '');
    setActiveCartCustomerName(customerName || '');
    setActiveCartCustomerPhone(customerPhone || '');
    setParkedCarts((prev) =>
      prev.map((c) =>
        c.id === activeCartId
          ? {
              ...c,
              customerGst: gst,
              customerTradeName: tradeName,
              customerAddress: address,
              customerName: customerName,
              customerPhone: customerPhone,
              updatedAt: new Date().toISOString(),
            }
          : c
      )
    );
  }

  function handleSetCustomerPhone(phone: string, name?: string) {
    setActiveCartCustomerPhone(phone);
    if (name !== undefined && name.trim()) {
      setActiveCartCustomerName(name.trim());
    }
    setParkedCarts((prev) =>
      prev.map((c) =>
        c.id === activeCartId
          ? {
              ...c,
              customerPhone: phone,
              customerName: name && name.trim() ? name.trim() : c.customerName,
              updatedAt: new Date().toISOString(),
            }
          : c
      )
    );
  }

  // ===================== MULTI-CART / PARKED TABS MANAGEMENT =====================
  function handleSwitchCart(targetCartId: string) {
    if (targetCartId === activeCartId) return;

    const target = parkedCarts.find((c) => c.id === targetCartId);
    if (!target) return;

    setActiveCartId(targetCartId);
    setCart(target.items || []);
    setDiscount(target.discount || '0');
    setDiscountType(target.discountType || 'PERCENT');
    setActiveCartGst(target.customerGst || '');
    setActiveCartTradeName(target.customerTradeName || '');
    setActiveCartAddress(target.customerAddress || '');
    setActiveCartCustomerName(target.customerName || '');
    setActiveCartCustomerPhone(target.customerPhone || '');
  }

  function handleCreateNewCart() {
    const nextNum = parkedCarts.length + 1;
    const newCartId = `cart-${Date.now()}`;
    const newCart: ParkedCart = {
      id: newCartId,
      name: `Customer ${nextNum}`,
      items: [],
      discount: '0',
      discountType: 'PERCENT',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setParkedCarts((prev) => [...prev, newCart]);
    setActiveCartId(newCartId);
    setCart([]);
    setDiscount('0');
    setDiscountType('PERCENT');
    setActiveCartGst('');
    setActiveCartTradeName('');
    setActiveCartAddress('');
    setActiveCartCustomerName('');
    setActiveCartCustomerPhone('');
  }

  function handleParkCurrentCart() {
    const currentCartObj = parkedCarts.find((c) => c.id === activeCartId);

    if (cart.length === 0) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Empty Cart',
        message: 'Add items to the cart before holding.',
        duration: 2000,
      });
      return;
    }

    const emptyCart = parkedCarts.find((c) => c.id !== activeCartId && c.items.length === 0);
    if (emptyCart) {
      handleSwitchCart(emptyCart.id);
    } else {
      const nextNum = parkedCarts.length + 1;
      const newCartId = `cart-${Date.now()}`;
      const newCart: ParkedCart = {
        id: newCartId,
        name: `Customer ${nextNum}`,
        items: [],
        discount: '0',
        discountType: 'PERCENT',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setParkedCarts((prev) => [...prev, newCart]);
      setActiveCartId(newCartId);
      setCart([]);
      setDiscount('0');
      setDiscountType('PERCENT');
      setActiveCartGst('');
      setActiveCartTradeName('');
      setActiveCartAddress('');
      setActiveCartCustomerName('');
      setActiveCartCustomerPhone('');
    }
  }

  function handleDeleteParkedCart(cartId: string, cartName: string) {
    if (parkedCarts.length <= 1) {
      clearCart();
      return;
    }

    const remaining = parkedCarts.filter((c) => c.id !== cartId);
    setParkedCarts(remaining);

    if (cartId === activeCartId) {
      const nextActive = remaining[0];
      setActiveCartId(nextActive.id);
      setCart(nextActive.items || []);
      setDiscount(nextActive.discount || '0');
      setDiscountType(nextActive.discountType || 'PERCENT');
      setActiveCartGst(nextActive.customerGst || '');
      setActiveCartTradeName(nextActive.customerTradeName || '');
      setActiveCartAddress(nextActive.customerAddress || '');
      setActiveCartCustomerName(nextActive.customerName || '');
      setActiveCartCustomerPhone(nextActive.customerPhone || '');
    }
  }

  function handleRenameParkedCart(cartId: string, newName: string, customerNote?: string) {
    setParkedCarts((prev) =>
      prev.map((c) =>
        c.id === cartId ? { ...c, name: newName, customerNote, updatedAt: new Date().toISOString() } : c
      )
    );
  }

  function handleAfterOrderSettled() {
    const otherCartsWithItems = parkedCarts.filter(
      (c) => c.id !== activeCartId && c.items.length > 0
    );
    if (otherCartsWithItems.length > 0) {
      const remaining = parkedCarts.filter((c) => c.id !== activeCartId);
      const nextCart = otherCartsWithItems[0];
      setParkedCarts(remaining);
      setActiveCartId(nextCart.id);
      setCart(nextCart.items || []);
      setDiscount(nextCart.discount || '0');
      setDiscountType(nextCart.discountType || 'PERCENT');
      setActiveCartGst(nextCart.customerGst || '');
      setActiveCartTradeName(nextCart.customerTradeName || '');
      setActiveCartAddress(nextCart.customerAddress || '');
      setActiveCartCustomerName(nextCart.customerName || '');
      setActiveCartCustomerPhone(nextCart.customerPhone || '');
      showToast({
        id: Date.now().toString(),
        type: 'INFO',
        title: 'Switched to Next Parked Cart',
        message: `Now serving ${nextCart.name} (${nextCart.items.length} items).`,
        duration: 3000,
      });
    } else {
      clearCart();
    }
  }

  // ===================== QUICK BILL / NUMPAD HANDLERS =====================
  async function handleQuickCashCheckout(amount: number, note: string, details?: QuickBillDetails) {
    if (!organization?.id) return;
    try {
      setIsProcessingOrder(true);
      if (batteryStatus.isCritical && !batteryStatus.isCharging) {
        showToast({
          id: Date.now().toString(),
          type: 'WARNING',
          title: 'Battery Low Safeguard',
          message: 'Plug in charger to prevent device shutdown.',
        });
      }

      const disc = details?.discount || 0;
      const subtotal = details?.taxableAmount !== undefined ? details.taxableAmount : (details?.baseAmount || amount);
      const taxAmt = details?.taxAmount || 0;
      const rate = details?.taxRate || 0;
      const selProduct = details?.selectedProduct;

      const orderItem = selProduct
        ? {
            productId: selProduct.id,
            productName: selProduct.name,
            quantity: 1,
            unitPrice: subtotal,
            taxRate: rate,
            totalPrice: amount,
          }
        : {
            productName: note || 'Quick Sale',
            quantity: 1,
            unitPrice: subtotal,
            taxRate: rate,
            totalPrice: amount,
          };

      const created = await SupabaseData.createOrder(
        {
          items: [orderItem],
          discount: disc,
          subtotal: subtotal,
          taxAmount: taxAmt,
          totalAmount: amount,
          paymentMode: 'CASH',
          customerPhone: details?.customerPhone,
        },
        organization.id,
        user?.id
      );

      if (details?.customerPhone) {
        created.customerPhone = details.customerPhone;
      }

      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Quick Cash Recorded',
        message: `Bill #${created.orderNumber} settled in cash (₹${amount.toFixed(2)}).`,
        duration: 3000,
      });
      await refreshAllData();
      handleAfterOrderSettled();
      if (autoPrintReceipt) {
        ThermalPrinterService.printOrder(created, organization, receiptPaperWidth);
      }
      const autoRes = await SmsAutomationService.tryAutoSendInvoice(created, organization);
      if (autoRes.sent && created.customerPhone) {
        WhatsAppService.saveCustomer(created.customerPhone, created.totalAmount, created.orderNumber).catch(() => {});
        showToast({
          id: Date.now().toString(),
          type: 'SUCCESS',
          title: 'SMS Invoice Auto-Sent',
          message: `Bill #${created.orderNumber} sent via SIM SMS to +91 ${created.customerPhone.replace(/^91/, '')}.`,
          duration: 3000,
        });
        promptLowSmsIfNeeded(autoRes.quota);
      } else {
        setWhatsAppOrder(created);
        setWhatsAppModalVisible(true);
      }
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Quick Bill Failed',
        message: err.message || 'Could not record sale.',
      });
    } finally {
      setIsProcessingOrder(false);
    }
  }

  async function handleQuickUpiCheckout(amount: number, note: string, details?: QuickBillDetails) {
    if (!organization?.id) return;
    try {
      setIsProcessingOrder(true);
      if (batteryStatus.isCritical && !batteryStatus.isCharging) {
        showToast({
          id: Date.now().toString(),
          type: 'WARNING',
          title: 'Battery Low Safeguard',
          message: 'Plug in charger to prevent device shutdown.',
        });
      }

      const disc = details?.discount || 0;
      const subtotal = details?.taxableAmount !== undefined ? details.taxableAmount : (details?.baseAmount || amount);
      const taxAmt = details?.taxAmount || 0;
      const rate = details?.taxRate || 0;
      const selProduct = details?.selectedProduct;

      const orderItem = selProduct
        ? {
            productId: selProduct.id,
            productName: selProduct.name,
            quantity: 1,
            unitPrice: subtotal,
            taxRate: rate,
            totalPrice: amount,
          }
        : {
            productName: note || 'Quick Sale',
            quantity: 1,
            unitPrice: subtotal,
            taxRate: rate,
            totalPrice: amount,
          };

      const assignedUpi = upiAccounts.find((u) => u.isDefault) || upiAccounts[0];
      const created = await SupabaseData.createOrder(
        {
          items: [orderItem],
          discount: disc,
          subtotal: subtotal,
          taxAmount: taxAmt,
          totalAmount: amount,
          paymentMode: 'UPI',
          assignedUpiId: assignedUpi?.id,
          customerPhone: details?.customerPhone,
        },
        organization.id,
        user?.id
      );

      if (details?.customerPhone) {
        created.customerPhone = details.customerPhone;
      }
      setCurrentOrder(created);
      setQrCodeData(created.dynamicUpiUri || null);
      setQrSheetVisible(true);
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Quick QR Failed',
        message: err.message || 'Could not generate QR.',
      });
    } finally {
      setIsProcessingOrder(false);
    }
  }

  function handleQuickAddToCart(name: string, amount: number, details?: QuickBillDetails) {
    if (details?.selectedProduct) {
      addToCart(details.selectedProduct, amount);
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Added to Cart',
        message: `${details.selectedProduct.name} (₹${amount.toFixed(2)}) added to bill.`,
        duration: 2000,
      });
      return;
    }

    const customProduct: Product = {
      id: `custom-${Date.now()}`,
      name: name || 'Custom Item',
      sellingPrice: amount,
      costPrice: 0,
      taxRate: details?.taxRate || 0,
      unit: 'ITEM',
      category: 'Custom',
      currentStock: 9999,
      lowStockThreshold: 0,
      isActive: true,
    };
    addToCart(customProduct);
    showToast({
      id: Date.now().toString(),
      type: 'SUCCESS',
      title: 'Added to Cart',
      message: `${customProduct.name} (₹${amount.toFixed(2)}) added to current customer bill.`,
      duration: 2000,
    });
  }

  // ===================== FAST VENDOR CHECKOUT HANDLERS =====================
  async function handleFastVendorCashCheckout(customerPhone?: string) {
    if (cart.length === 0 || !organization?.id) return;
    try {
      setIsProcessingOrder(true);
      if (batteryStatus.isCritical && !batteryStatus.isCharging) {
        showToast({
          id: Date.now().toString(),
          type: 'WARNING',
          title: 'Battery Low Safeguard',
          message: 'Plug in charger to prevent device shutdown.',
        });
      }

      const itemsPayload = cart.map((i) => {
        const rate = i.customPrice !== undefined ? i.customPrice : i.product.sellingPrice;
        return {
          productId: i.product.id.startsWith('custom-') ? undefined : i.product.id,
          productName: i.product.name,
          quantity: i.quantity,
          unitPrice: rate,
          taxRate: i.product.taxRate || 0,
          totalPrice: rate * i.quantity,
        };
      });

      const resolvedPhone = customerPhone || activeCartCustomerPhone || undefined;
      const totalVal = itemsPayload.reduce((sum, it) => sum + it.totalPrice, 0);
      const created = await SupabaseData.createOrder(
        {
          items: itemsPayload,
          discount: 0,
          subtotal: totalVal,
          taxAmount: 0,
          totalAmount: totalVal,
          paymentMode: 'CASH',
          customerPhone: resolvedPhone,
        },
        organization.id,
        user?.id
      );

      if (resolvedPhone) {
        created.customerPhone = resolvedPhone;
      }

      handleAfterOrderSettled();
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: '⚡ Fast Cash Sale Recorded',
        message: `Bill #${created.orderNumber} settled in cash (₹${created.totalAmount.toFixed(2)}).`,
      });

      if (autoPrintReceipt) {
        ThermalPrinterService.printOrder(created, organization, receiptPaperWidth);
      }

      if (resolvedPhone) {
        const autoRes = await SmsAutomationService.tryAutoSendInvoice(created, organization);
        if (autoRes.sent) {
          WhatsAppService.saveCustomer(resolvedPhone, created.totalAmount, created.orderNumber).catch(() => {});
          showToast({
            id: Date.now().toString(),
            type: 'SUCCESS',
            title: 'SMS Invoice Auto-Sent',
            message: `Bill #${created.orderNumber} sent via SIM SMS to +91 ${resolvedPhone.replace(/^91/, '')}.`,
            duration: 3000,
          });
          promptLowSmsIfNeeded(autoRes.quota);
        } else {
          setWhatsAppOrder(created);
          setWhatsAppModalVisible(true);
        }
      }

      const dippingLowProducts: Product[] = [];
      itemsPayload.forEach((it) => {
        const prod = products.find((p) => p.id === it.productId);
        if (!prod) return;
        const remaining = prod.currentStock - it.quantity;
        if (remaining <= (prod.lowStockThreshold || 5)) {
          dippingLowProducts.push({ ...prod, currentStock: remaining });
        }
      });
      if (dippingLowProducts.length > 0) {
        SmsAutomationService.tryAutoLowStockAlert(dippingLowProducts, organization).catch(() => {});
        setTimeout(() => {
          showToast({
            id: Date.now().toString(),
            type: 'WARNING',
            title: 'Low Stock Alert',
            message: `${dippingLowProducts[0].name} reached low stock!`,
          });
        }, 1200);
      }

      await refreshAllData();
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Checkout Error',
        message: err?.message || 'Could not record transaction.',
      });
    } finally {
      setIsProcessingOrder(false);
    }
  }

  async function handleFastVendorUpiCheckout(customerPhone?: string) {
    if (cart.length === 0 || !organization?.id) return;
    try {
      setIsProcessingOrder(true);
      const assignedUpi = upiAccounts.find((u) => u.isDefault) || upiAccounts[0];
      const itemsPayload = cart.map((i) => {
        const rate = i.customPrice !== undefined ? i.customPrice : i.product.sellingPrice;
        return {
          productId: i.product.id.startsWith('custom-') ? undefined : i.product.id,
          productName: i.product.name,
          quantity: i.quantity,
          unitPrice: rate,
          taxRate: i.product.taxRate || 0,
          totalPrice: rate * i.quantity,
        };
      });

      const resolvedPhone = customerPhone || activeCartCustomerPhone || undefined;
      const totalVal = itemsPayload.reduce((sum, it) => sum + it.totalPrice, 0);
      const created = await SupabaseData.createOrder(
        {
          items: itemsPayload,
          discount: 0,
          subtotal: totalVal,
          taxAmount: 0,
          totalAmount: totalVal,
          paymentMode: 'UPI',
          assignedUpiId: assignedUpi?.id,
          customerPhone: resolvedPhone,
        },
        organization.id,
        user?.id
      );

      if (resolvedPhone) {
        created.customerPhone = resolvedPhone;
      }
      setCurrentOrder(created);
      setQrCodeData(created.dynamicUpiUri || null);
      setQrSheetVisible(true);
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Quick QR Failed',
        message: err?.message || 'Could not generate dynamic QR.',
      });
    } finally {
      setIsProcessingOrder(false);
    }
  }

  const handleOfflineSyncComplete = async (syncedCount: number) => {
    showToast({
      id: Date.now().toString(),
      type: 'SUCCESS',
      title: 'Offline Sales Synced',
      message: `Successfully synchronized ${syncedCount} transaction${syncedCount === 1 ? '' : 's'} to cloud.`,
    });
    await refreshAllData();
  };

  // Price Computations with GST Calculation Service
  const gstCalculation = GstCalculationService.calculateGst({
    items: cart.map((it) => ({
      productId: it.product.id,
      productName: it.product.name,
      quantity: it.quantity,
      unitPrice: it.customPrice !== undefined ? it.customPrice : it.product.sellingPrice,
      taxRate: it.product.taxRate || 0,
    })),
    discount,
    discountType,
    storeGstin: organization?.gstNumber,
    storeState: organization?.address || organization?.state,
    customerGstin: activeCartGst,
    isGstStore,
  });

  const subtotal = gstCalculation.taxableSubtotal;
  const taxAmount = gstCalculation.totalGst;
  const discountNum = parseFloat(discount) || 0;
  const discountVal = gstCalculation.totalDiscount;
  const grandTotal = gstCalculation.grandTotal;
  const totalItemCount = cart.reduce((sum, item) => sum + (isWeighedOrMeasured(item.product.unit) ? 1 : item.quantity), 0);

  // Order & Payment Handlers
  async function handleConfirmOrder(putOnHold = false) {
    try {
      setIsProcessingOrder(true);
      if (batteryStatus.isCritical && !batteryStatus.isCharging) {
        showToast({
          id: Date.now().toString(),
          type: 'WARNING',
          title: 'Battery Critical',
          message: 'Device battery dangerously low! Plug in charger to avoid transaction interruption.',
        });
      }
      const itemsPayload = gstCalculation.items.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        taxRate: i.taxRate,
        totalPrice: i.totalAmount,
      }));

      const cashNum = parseFloat(splitCashAmount) || 0;
      const cashVal = paymentMode === 'SPLIT' ? Math.min(grandTotal, Math.max(0, cashNum)) : undefined;
      const upiVal = paymentMode === 'SPLIT' ? Math.max(0, grandTotal - (cashVal || 0)) : undefined;

      const created: Order = await SupabaseData.createOrder(
        {
          items: itemsPayload,
          discount: discountVal,
          subtotal,
          taxAmount,
          totalAmount: grandTotal,
          paymentMode,
          cashAmount: cashVal,
          upiAmount: upiVal,
          assignedUpiId: paymentMode !== 'CASH' ? selectedUpiId : undefined,
          customerGst: activeCartGst,
          customerTradeName: activeCartTradeName,
          customerAddress: activeCartAddress,
          customerName: activeCartCustomerName,
          customerPhone: activeCartCustomerPhone,
          taxableSubtotal: gstCalculation.taxableSubtotal,
          cgstAmount: gstCalculation.totalCgst,
          sgstAmount: gstCalculation.totalSgst,
          igstAmount: gstCalculation.totalIgst,
          isInterState: gstCalculation.isInterState,
          placeOfSupply: gstCalculation.placeOfSupplyName,
          gstSlabSummaries: gstCalculation.slabSummaries,
        },
        organization?.id,
        user?.id
      );

      const dippingLowProducts: Product[] = [];
      itemsPayload.forEach((it) => {
        const prod = products.find((p) => p.id === it.productId);
        if (!prod) return;
        const remaining = prod.currentStock - it.quantity;
        if (remaining <= (prod.lowStockThreshold || 5)) {
          dippingLowProducts.push({ ...prod, currentStock: remaining });
        }
      });
      if (dippingLowProducts.length > 0) {
        SmsAutomationService.tryAutoLowStockAlert(dippingLowProducts, organization).catch(() => {});
        setTimeout(() => {
          showToast({
            id: Date.now().toString(),
            type: 'WARNING',
            title: 'Low Stock Alert',
            message: `${dippingLowProducts[0].name} reached low stock!`,
          });
        }, 1200);
      }

      if (activeCartGst || activeCartCustomerName || activeCartCustomerPhone) {
        created.customerGst = activeCartGst;
        created.customerTradeName = activeCartTradeName;
        created.customerAddress = activeCartAddress;
        created.customerName = activeCartCustomerName;
        created.customerPhone = activeCartCustomerPhone;

        if (activeCartGst) {
          GstinService.saveCustomerToDirectory(
            activeCartGst,
            activeCartTradeName,
            activeCartCustomerName,
            activeCartCustomerPhone,
            activeCartAddress
          );
        }
      }

      if (paymentMode === 'CASH') {
        handleAfterOrderSettled();
        setCheckoutModalVisible(false);
        showToast({
          id: Date.now().toString(),
          type: 'SUCCESS',
          title: 'Cash Payment Recorded',
          message: `Bill #${created.orderNumber} settled in cash (₹${created.totalAmount.toFixed(2)}).`,
        });
        await refreshAllData();
        if (autoPrintReceipt) {
          ThermalPrinterService.printOrder(created, organization, receiptPaperWidth);
        }
        const autoRes = await SmsAutomationService.tryAutoSendInvoice(created, organization);
        if (autoRes.sent) {
          if (created.customerPhone) {
            WhatsAppService.saveCustomer(
              created.customerPhone,
              created.totalAmount,
              created.orderNumber,
              created.customerName || created.customerTradeName,
              created.customerGst,
              created.customerTradeName,
              created.customerAddress
            ).catch(() => {});
          }
          showToast({
            id: Date.now().toString(),
            type: 'SUCCESS',
            title: 'SMS Invoice Auto-Sent',
            message: `Bill #${created.orderNumber} sent automatically via SIM SMS.`,
            duration: 3000,
          });
          promptLowSmsIfNeeded(autoRes.quota);
        } else {
          setWhatsAppOrder(created);
          setWhatsAppModalVisible(true);
        }
      } else if (putOnHold) {
        await SupabaseData.holdOrder(created.id, 'Parked on hold during checkout');
        created.paymentStatus = 'HOLD';
        created.holdNote = 'Parked on hold during checkout';
        handleAfterOrderSettled();
        setCheckoutModalVisible(false);
        setCurrentOrder(null);
        setQrCodeData(null);
        showToast({
          id: Date.now().toString(),
          type: 'INFO',
          title: 'Order Placed on Hold',
          message: `Invoice #${created.orderNumber} parked in background queue.`,
        });
        await refreshAllData();
      } else {
        // Show Dynamic QR Sheet
        setCurrentOrder(created);
        setQrCodeData(created.dynamicUpiUri || null);
        handleAfterOrderSettled();
        setCheckoutModalVisible(false);
        setQrSheetVisible(true);
      }
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Order Failed',
        message: err.message || 'Could not process order.',
      });
    } finally {
      setIsProcessingOrder(false);
    }
  }

  async function handleParkCurrentOrderOnHold() {
    if (!currentOrder) return;
    try {
      await SupabaseData.holdOrder(currentOrder.id, 'Customer scanning UPI QR');
      setQrSheetVisible(false);
      setCurrentOrder(null);
      setQrCodeData(null);
      await refreshAllData();
      showToast({
        id: Date.now().toString(),
        type: 'INFO',
        title: 'Order Parked in Queue',
        message: `Order #${currentOrder.orderNumber} is held in Supabase. Line is clear for next customer.`,
      });
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Error Parking Order',
        message: err.message,
      });
    }
  }

  async function handlePickImageForNewProduct() {
    Alert.alert(
      'Product Image',
      'Select source for product photo:',
      [
        {
          text: 'Camera',
          onPress: async () => {
            const img = await ImageService.takePhoto();
            if (img) setNewProdImage(img);
          },
        },
        {
          text: 'Choose from Gallery',
          onPress: async () => {
            const img = await ImageService.pickImage();
            if (img) setNewProdImage(img);
          },
        },
        ...(newProdImage
          ? [
              {
                text: 'Remove Photo',
                style: 'destructive' as const,
                onPress: () => setNewProdImage(null),
              },
            ]
          : []),
        { text: 'Cancel', style: 'cancel' as const },
      ],
      { cancelable: true }
    );
  }

  async function handlePickImageForEditStock() {
    Alert.alert(
      'Product Image',
      'Select source for product photo:',
      [
        {
          text: 'Camera',
          onPress: async () => {
            const img = await ImageService.takePhoto();
            if (img) setEditStockImage(img);
          },
        },
        {
          text: 'Choose from Gallery',
          onPress: async () => {
            const img = await ImageService.pickImage();
            if (img) setEditStockImage(img);
          },
        },
        ...(editStockImage
          ? [
              {
                text: 'Remove Photo',
                style: 'destructive' as const,
                onPress: () => setEditStockImage(null),
              },
            ]
          : []),
        { text: 'Cancel', style: 'cancel' as const },
      ],
      { cancelable: true }
    );
  }

  // Add Product Submit
  async function handleCreateProductSubmit() {
    if (!newProdName.trim() || !newProdPrice || !newProdCost) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Missing Details',
        message: 'Product name, selling price, and cost price are required.',
      });
      return;
    }
    const finalCategory = newProdCustomCategory.trim()
      ? newProdCustomCategory.trim()
      : (newProdCategory.trim() || 'General');

    try {
      const created = await SupabaseData.createProduct(
        {
          name: newProdName.trim(),
          sku: newProdSku.trim() || undefined,
          barcode: newProdBarcode.trim() || undefined,
          category: finalCategory,
          costPrice: parseFloat(newProdCost),
          sellingPrice: parseFloat(newProdPrice),
          taxRate: isGstStore ? (parseFloat(newProdTax) || 0) : 0,
          currentStock: parseFloat(newProdStock) || 0,
          unit: newProdUnit || 'PACK',
          imageUrl: newProdImage || undefined,
        },
        organization?.id
      );

      if (created?.id && newProdImage) {
        await ImageService.saveProductImage(created.id, newProdImage);
      }

      const openingStock = parseFloat(newProdStock) || 0;
      if (created?.id && openingStock > 0) {
        const maxMap = await getMaxStockMap();
        maxMap[created.id] = openingStock;
        await saveMaxStockMap(maxMap);
      }

      setNewProductModalVisible(false);
      setNewProdImage(null);
      setNewProdName('');
      setNewProdPrice('');
      setNewProdCost('');
      setNewProdSku('');
      setNewProdBarcode('');
      setNewProdStock('20');
      setNewProdCategory('');
      setNewProdIsNewCategory(false);
      setNewProdCustomCategory('');
      setNewProdCatDropdownVisible(false);
      await loadProducts();
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Product Added',
        message: `${newProdName.trim()} added under ${finalCategory}.`,
      });
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Failed to Add',
        message: err.message,
      });
    }
  }

  function handleOpenNewProduct() {
    setNewProdImage(null);
    setNewProdName('');
    setNewProdPrice('');
    setNewProdCost('');
    setNewProdSku('');
    setNewProdBarcode('');
    setNewProdStock('20');
    setNewProdUnit('PACK');
    setNewProdCategory('');
    setNewProdIsNewCategory(false);
    setNewProdCustomCategory('');
    setNewProdCatDropdownVisible(false);
    setNewProdScannerActive(false);
    setNewProdTax('0');
    setNewProdGstDropdownVisible(false);
    setNewProdIsCustomGst(false);
    setNewProductModalVisible(true);
  }

  // Restock Submit
  async function handleRestockSubmit() {
    if (!selectedProductToRestock || !restockQty) return;
    try {
      await SupabaseData.restockProduct(
        selectedProductToRestock.id,
        parseFloat(restockQty),
        organization?.id
      );
      const addedQty = parseFloat(restockQty);
      if (!isNaN(addedQty) && addedQty > 0) {
        const maxMap = await getMaxStockMap();
        const newStock = selectedProductToRestock.currentStock + addedQty;
        maxMap[selectedProductToRestock.id] = Math.max(maxMap[selectedProductToRestock.id] || 0, newStock);
        await saveMaxStockMap(maxMap);
      }
      setRestockModalVisible(false);
      setSelectedProductToRestock(null);
      await loadProducts();
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Stock Updated',
        message: `Added +${restockQty} units to ${selectedProductToRestock.name}.`,
      });
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Restock Error',
        message: err.message,
      });
    }
  }

  // Add UPI Submit
  async function handleAddUpiSubmit() {
    if (!newUpiId) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'UPI ID Required',
        message: 'Please provide a valid UPI VPA address.',
      });
      return;
    }
    try {
      await SupabaseData.createUpiAccount(
        {
          upiId: newUpiId,
          payeeName: organization?.name || 'Store Payee',
          bankName: newUpiBank,
          dailyCap: 50000.0,
        },
        organization?.id
      );
      setAddUpiModalVisible(false);
      setNewUpiId('');
      await loadUpiAccounts();
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'UPI Endpoint Added',
        message: `${newUpiId} saved to Supabase.`,
      });
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Error Adding UPI',
        message: err.message,
      });
    }
  }

  // Edit UPI Handlers
  function handleOpenEditUpi(account: UpiAccount) {
    setSelectedUpiToEdit(account);
    setEditUpiId(account.upiId);
    setEditUpiBank(account.bankName || 'HDFC Bank');
    setEditUpiPayee(account.payeeName || organization?.name || 'Store Payee');
    setEditUpiDailyCap(account.dailyCap ? account.dailyCap.toString() : '50000');
    setEditUpiIsDefault(account.isDefault);
    setEditUpiModalVisible(true);
  }

  async function handleUpdateUpiSubmit() {
    if (!selectedUpiToEdit || !editUpiId) return;
    try {
      await SupabaseData.updateUpiAccount(selectedUpiToEdit.id, {
        upiId: editUpiId,
        bankName: editUpiBank,
        payeeName: editUpiPayee,
        dailyCap: parseFloat(editUpiDailyCap) || 50000,
        isDefault: editUpiIsDefault,
      });
      setEditUpiModalVisible(false);
      await loadUpiAccounts();
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'UPI Endpoint Updated',
        message: `${editUpiId} details saved to Supabase.`,
      });
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Update Failed',
        message: err.message,
      });
    }
  }

  function handlePromptDeleteUpi(id: string, vpa: string) {
    setUpiToDelete({ id, vpa });
    setDeleteUpiModalVisible(true);
  }

  async function handleConfirmDeleteUpi() {
    if (!upiToDelete) return;
    const deletedId = upiToDelete.id;
    const deletedVpa = upiToDelete.vpa;
    const removedAccount = upiAccounts.find((a) => a.id === deletedId);

    try {
      await SupabaseData.deleteUpiAccount(deletedId);
      setDeleteUpiModalVisible(false);
      setUpiToDelete(null);
      await loadUpiAccounts();
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'UPI Removed',
        message: `${deletedVpa} was removed from Supabase.`,
        duration: 7000,
        action: removedAccount
          ? {
              label: 'Undo',
              onPress: async () => {
                try {
                  await SupabaseData.createUpiAccount(
                    {
                      upiId: removedAccount.upiId,
                      bankName: removedAccount.bankName,
                      payeeName: removedAccount.payeeName,
                      dailyCap: removedAccount.dailyCap,
                      isDefault: removedAccount.isDefault,
                    },
                    organization?.id
                  );
                  await loadUpiAccounts();
                  showToast({
                    id: Date.now().toString(),
                    type: 'SUCCESS',
                    title: 'Restored',
                    message: `${deletedVpa} restored to active routing.`,
                  });
                } catch (undoErr: any) {
                  showToast({
                    id: Date.now().toString(),
                    type: 'WARNING',
                    title: 'Undo Failed',
                    message: undoErr.message,
                  });
                }
              },
            }
          : undefined,
      });
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Delete Failed',
        message: err.message,
      });
    }
  }

  // Edit Stock Handlers
  function handleOpenEditStock(product: Product) {
    setSelectedProductToEdit(product);
    setEditStockImage(product.imageUrl || null);
    setEditStockName(product.name || '');
    setEditStockCategory(product.category || 'General');
    setEditStockIsNewCategory(false);
    setEditStockCustomCategory('');
    setEditStockBarcode(product.barcode || '');
    setEditStockUnit(product.unit || 'PACK');
    const initialTax = (product.taxRate ?? 0).toString();
    setEditStockTaxRate(initialTax);
    const isCustomGst = !GST_SLABS.some((s) => s.rate === (product.taxRate ?? 0));
    setEditStockIsCustomGst(isCustomGst);
    setEditStockGstDropdownVisible(false);
    setEditStockQty(product.currentStock.toString());
    setEditStockLowThreshold(product.lowStockThreshold.toString());
    setEditStockSellingPrice(product.sellingPrice.toString());
    setEditStockCostPrice(product.costPrice.toString());
    setEditStockSku(product.sku || '');
    setEditStockScannerActive(false);
    const baseline = product.maxStock && product.maxStock > 0
      ? product.maxStock
      : (product.currentStock > 0 ? product.currentStock : 1);
    setEditStockMaxCapacity(baseline.toString());
    setEditStockModalVisible(true);
  }

  async function handleSaveEditStockSubmit() {
    if (!selectedProductToEdit) return;
    if (!editStockName.trim()) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Product Name Required',
        message: 'Please provide a valid product name.',
      });
      return;
    }
    const finalCategory = editStockCustomCategory.trim()
      ? editStockCustomCategory.trim()
      : (editStockCategory.trim() || selectedProductToEdit.category || 'General');

    try {
      const newQty = parseFloat(editStockQty);
      const newThreshold = parseFloat(editStockLowThreshold);
      const newSell = parseFloat(editStockSellingPrice);
      const newCost = parseFloat(editStockCostPrice);
      const explicitMax = parseFloat(editStockMaxCapacity);
      const newTax = parseFloat(editStockTaxRate);

      const finalQty = isNaN(newQty) ? selectedProductToEdit.currentStock : newQty;

      await SupabaseData.updateProduct(selectedProductToEdit.id, {
        name: editStockName.trim(),
        category: finalCategory,
        barcode: editStockBarcode.trim() || undefined,
        unit: editStockUnit,
        currentStock: finalQty,
        lowStockThreshold: isNaN(newThreshold) ? selectedProductToEdit.lowStockThreshold : newThreshold,
        sellingPrice: isNaN(newSell) ? selectedProductToEdit.sellingPrice : newSell,
        costPrice: isNaN(newCost) ? selectedProductToEdit.costPrice : newCost,
        taxRate: isNaN(newTax) ? selectedProductToEdit.taxRate : newTax,
        sku: editStockSku.trim() || undefined,
        imageUrl: editStockImage || null,
      });

      await ImageService.saveProductImage(selectedProductToEdit.id, editStockImage || null);

      // Update max stock benchmark in persistent storage
      const maxMap = await getMaxStockMap();
      const prevBenchmark = maxMap[selectedProductToEdit.id] || selectedProductToEdit.maxStock || selectedProductToEdit.currentStock;
      
      let resolvedMax = !isNaN(explicitMax) && explicitMax > 0
        ? Math.max(explicitMax, finalQty)
        : Math.max(prevBenchmark, finalQty);

      maxMap[selectedProductToEdit.id] = resolvedMax;
      await saveMaxStockMap(maxMap);

      setEditStockModalVisible(false);
      setEditStockImage(null);
      await loadProducts();
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Product Updated',
        message: `${editStockName.trim()} updated successfully.`,
      });
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Product Update Error',
        message: err.message,
      });
    }
  }

  // Delete Product Handlers
  function handlePromptDeleteProduct(product: Product) {
    setProductToDelete(product);
    setDeleteProductModalVisible(true);
  }

  async function handleConfirmDeleteProduct() {
    if (!productToDelete) return;
    const removedProduct = { ...productToDelete };

    try {
      await SupabaseData.deleteProduct(removedProduct.id);
      setDeleteProductModalVisible(false);
      setProductToDelete(null);
      setCart((prev) => prev.filter((item) => item.product.id !== removedProduct.id));
      await loadProducts();
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Product Removed',
        message: `${removedProduct.name} removed from Supabase.`,
        duration: 7000,
        action: {
          label: 'Undo',
          onPress: async () => {
            try {
              await SupabaseData.createProduct(
                {
                  name: removedProduct.name,
                  sku: removedProduct.sku,
                  barcode: removedProduct.barcode,
                  category: removedProduct.category,
                  costPrice: removedProduct.costPrice,
                  sellingPrice: removedProduct.sellingPrice,
                  taxRate: removedProduct.taxRate,
                  unit: removedProduct.unit,
                  currentStock: removedProduct.currentStock,
                  lowStockThreshold: removedProduct.lowStockThreshold,
                },
                organization?.id
              );
              await loadProducts();
              showToast({
                id: Date.now().toString(),
                type: 'SUCCESS',
                title: 'Restored',
                message: `${removedProduct.name} restored to catalog.`,
              });
            } catch (undoErr: any) {
              showToast({
                id: Date.now().toString(),
                type: 'WARNING',
                title: 'Undo Failed',
                message: undoErr.message,
              });
            }
          },
        },
      });
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Delete Failed',
        message: err.message,
      });
    }
  }

  // Open QR Again Handler for Pending/Hold Orders
  function handleOpenQrAgain(order: Order) {
    setCurrentOrder(order);
    let uri = order.dynamicUpiUri;
    if (!uri) {
      const upi = order.assignedUpi || upiAccounts.find((u) => u.isDefault) || upiAccounts[0];
      if (upi) {
        const payeeNameEncoded = encodeURIComponent(upi.payeeName);
        const noteEncoded = encodeURIComponent(`Bill ${order.orderNumber}`);
        uri = `upi://pay?pa=${upi.upiId}&pn=${payeeNameEncoded}&am=${order.totalAmount.toFixed(
          2
        )}&tr=${order.orderNumber}&cu=INR&tn=${noteEncoded}`;
      }
    }
    setQrCodeData(uri || null);
    setQrSheetVisible(true);
  }

  // Delete Completed Order Handler
  async function handleDeleteCompletedOrder(orderId: string, orderNumber: string) {
    try {
      const res = await SupabaseData.deleteOrder(orderId);
      const restoredCount = res?.restoredItems?.reduce((acc, i) => acc + i.quantity, 0) || 0;
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: restoredCount > 0 ? 'Order Deleted & Stock Restored' : 'Invoice Deleted',
        message: restoredCount > 0
          ? `Order #${orderNumber} deleted. Restored ${restoredCount} units back to stock.`
          : `Order #${orderNumber} deleted. You can restore it anytime from Profile.`,
        duration: 3500,
      });
      await refreshAllData();
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Error Deleting Order',
        message: err.message || 'Could not delete order.',
      });
    }
  }

  // Restore Deleted Order Handler
  async function handleRestoreOrder(orderId: string, orderNumber: string) {
    try {
      const res = await SupabaseData.restoreOrder(orderId);
      const deductedCount = res?.deductedItems?.reduce((acc, i) => acc + i.quantity, 0) || 0;
      showToast({
        id: Date.now().toString(),
        type: 'SUCCESS',
        title: 'Order Restored & Stock Adjusted',
        message: deductedCount > 0
          ? `Order #${orderNumber} restored. Deducted ${deductedCount} units from stock.`
          : `Order #${orderNumber} restored successfully to completed sales!`,
        duration: 3000,
      });
      await refreshAllData();
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Error Restoring Order',
        message: err.message || 'Could not restore order.',
      });
    }
  }

  // Simulator Trigger
  async function handleTriggerSimulation() {
    try {
      const amt = parseFloat(simAmount) || grandTotal || 616;
      const targetUtr = simUtr || `UTR${Date.now()}`;
      const res = await SupabaseData.simulatePayment(organization?.id, {
        amount: amt,
        utr: targetUtr,
        senderName: 'Test Customer',
        receiverUpi: selectedUpiAccount?.upiId || upiAccounts[0]?.upiId || '',
      });

      if (res.matchedOrder) {
        showToast({
          id: Date.now().toString(),
          type: 'SUCCESS',
          title: 'Payment Ingested & Matched',
          message: `Order #${res.matchedOrder.orderNumber} verified in Supabase!`,
        });
      } else {
        showToast({
          id: Date.now().toString(),
          type: 'INFO',
          title: 'Unmatched Notification Logged',
          message: `Logged ₹${amt} in Supabase payment_logs.`,
        });
      }
      await refreshAllData();
    } catch (err: any) {
      showToast({
        id: Date.now().toString(),
        type: 'WARNING',
        title: 'Simulation Error',
        message: err.message,
      });
    }
  }

  // Catalog Filters
  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category || 'General')))];

  const filteredProducts = useMemo(() => {
    const list = products.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (p.barcode && p.barcode.includes(searchQuery));
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      return matchesSearch && matchesCat;
    });

    // Bring items currently in cart to the top, ordered by most recently added/updated (cart index)
    return [...list].sort((a, b) => {
      const indexA = cart.findIndex((item) => item.product.id === a.id);
      const indexB = cart.findIndex((item) => item.product.id === b.id);
      const inCartA = indexA !== -1;
      const inCartB = indexB !== -1;

      if (inCartA && inCartB) {
        return indexA - indexB;
      }
      if (inCartA) return -1;
      if (inCartB) return 1;
      return 0;
    });
  }, [products, searchQuery, selectedCategory, cart]);

  const pendingHoldOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'HOLD' || o.paymentStatus === 'PENDING'),
    [orders]
  );

  const holdOrdersCount = pendingHoldOrders.length;

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.currentStock <= p.lowStockThreshold && p.currentStock >= 0),
    [products]
  );

  const actionableNotificationCount = lowStockProducts.length + holdOrdersCount;

  const deletedOrders = useMemo(
    () =>
      orders
        .filter((o) => o.paymentStatus === 'DELETED')
        .sort((a, b) => {
          const tA = new Date(a.deletedAt || a.createdAt || 0).getTime();
          const tB = new Date(b.deletedAt || b.createdAt || 0).getTime();
          return tB - tA;
        }),
    [orders]
  );

  const filteredDeletedOrders = useMemo(() => {
    const q = deletedOrdersSearch.trim().toLowerCase();
    if (!q) return deletedOrders;
    return deletedOrders.filter((o) => {
      const numMatch = (o.orderNumber || '').toLowerCase().includes(q);
      const modeMatch = (o.paymentMode || '').toLowerCase().includes(q);
      const amtMatch = (o.totalAmount || 0).toString().includes(q);
      const itemMatch = o.items?.some((it) => (it.productName || '').toLowerCase().includes(q));
      return numMatch || modeMatch || amtMatch || itemMatch;
    });
  }, [deletedOrders, deletedOrdersSearch]);

  const selectedUpiAccount = upiAccounts.find((u) => u.id === selectedUpiId);
  const theme = getThemeColors(isDarkMode);

  const renderDeletedOrderRow = (o: Order) => (
    <View
      key={o.id}
      style={[
        styles.deletedOrderItem,
        { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
      ]}
    >
      <View style={{ flex: 1, marginRight: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
          <Text style={[styles.deletedOrderNumber, { color: theme.textPrimary }, TabularNumsStyle]}>
            #{o.orderNumber}
          </Text>
          <View
            style={[
              styles.deletedOrderModePill,
              o.paymentMode === 'UPI' ? { backgroundColor: '#EDE9FE' } : { backgroundColor: theme.greenBg },
            ]}
          >
            <Text
              style={[
                styles.deletedOrderModeText,
                o.paymentMode === 'UPI' ? { color: '#6D28D9' } : { color: theme.greenText },
              ]}
            >
              {o.paymentMode}
            </Text>
          </View>
        </View>
        <Text style={[styles.deletedOrderMeta, { color: theme.textMuted }, TabularNumsStyle]}>
          ₹{o.totalAmount.toFixed(2)} · {o.items?.length || 0} {o.items?.length === 1 ? 'item' : 'items'}
          {o.deletedAt
            ? ` · Deleted ${new Date(o.deletedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}`
            : ''}
        </Text>
        {o.items && o.items.length > 0 && (
          <Text style={[styles.deletedOrderItemsPreview, { color: theme.textSecondary }]} numberOfLines={1}>
            {o.items.map((it) => `${it.quantity}x ${it.productName}`).join(', ')}
          </Text>
        )}
      </View>

      <TouchableOpacity
        style={[styles.restoreOrderBtn, WebInteractiveStyle]}
        onPress={() => handleRestoreOrder(o.id, o.orderNumber)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`Restore order ${o.orderNumber}`}
      >
        <UndoIcon size={13} color="#065F46" strokeWidth={2.4} />
        <Text style={styles.restoreOrderBtnText}>Restore</Text>
      </TouchableOpacity>
    </View>
  );

  if (isCheckingSession) {
    return <SplashScreen onSessionCheckComplete={handleSessionCheckResult} />;
  }

  if (!isAuthenticated) {
    return (
      <RootErrorBoundary>
        <View style={styles.appRoot}>
          <ToastNotification toast={toast} onDismiss={() => setToast(null)} />
          <AuthScreen onAuthSuccess={handleAuthSuccess} />
        </View>
      </RootErrorBoundary>
    );
  }

  const navItems: Array<{
    key: 'HOME' | 'INVOICES' | 'POS' | 'REPORTS' | 'PROFILE';
    label: string;
    badge?: number;
    renderIcon: (active: boolean) => React.ReactNode;
  }> = [
    {
      key: 'HOME',
      label: 'Home',
      renderIcon: (active) => (
        <HomeIcon
          size={isDesktop ? 18 : 22}
          color={active ? (isDesktop ? theme.primaryText : theme.textPrimary) : theme.textSubtle}
          strokeWidth={active ? 2.4 : 1.8}
        />
      ),
    },
    {
      key: 'INVOICES',
      label: 'Invoices',
      renderIcon: (active) => (
        <FileTextIcon
          size={isDesktop ? 18 : 22}
          color={active ? (isDesktop ? theme.primaryText : theme.textPrimary) : theme.textSubtle}
          strokeWidth={active ? 2.4 : 1.8}
        />
      ),
    },
    {
      key: 'POS',
      label: 'Bill',
      renderIcon: (active) => (
        <ReceiptIcon
          size={isDesktop ? 18 : 22}
          color={active ? (isDesktop ? theme.primaryText : theme.textPrimary) : theme.textSubtle}
          strokeWidth={active ? 2.4 : 1.8}
        />
      ),
    },
    {
      key: 'REPORTS',
      label: 'Analyze',
      badge: holdOrdersCount > 0 ? holdOrdersCount : undefined,
      renderIcon: (active) => (
        <ChartBarIcon
          size={isDesktop ? 18 : 22}
          color={active ? (isDesktop ? theme.primaryText : theme.textPrimary) : theme.textSubtle}
          strokeWidth={active ? 2.4 : 1.8}
        />
      ),
    },
    {
      key: 'PROFILE',
      label: 'Profile',
      renderIcon: (active) => (
        <UserIcon
          size={isDesktop ? 18 : 22}
          color={active ? (isDesktop ? theme.primaryText : theme.textPrimary) : theme.textSubtle}
          strokeWidth={active ? 2.4 : 1.8}
        />
      ),
    },
  ];

  return (
    <RootErrorBoundary>
      <View style={[styles.appRoot, { backgroundColor: theme.background }, isDesktop && styles.desktopShell]}>
      {/* Desktop Left Navigation Rail */}
      {isDesktop && (
        <View style={[styles.desktopSidebar, { backgroundColor: theme.surface, borderRightColor: theme.border }]}>
          <View style={styles.desktopSidebarBrand}>
            <View style={[styles.headerBrandBadge, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
              <Image
                source={organization?.orgImage ? { uri: organization.orgImage } : require('./assets/images/udan_logo.png')}
                style={[styles.headerLogoImg, organization?.orgImage && { width: 34, height: 34, borderRadius: 9 }]}
                resizeMode="cover"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.desktopOrgName, { color: theme.textPrimary }]} numberOfLines={1}>
                {organization?.name || 'Udan Store'}
              </Text>
              <Text style={[styles.desktopOrgRole, { color: theme.textMuted }]} numberOfLines={1}>
                {isStoreOwner ? 'Owner Workspace' : activeUserRole}
              </Text>
            </View>
          </View>

          <View style={styles.desktopNavGroup}>
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[
                    styles.desktopNavItem,
                    active && { backgroundColor: theme.primary },
                    WebInteractiveStyle,
                  ]}
                  onPress={() => setActiveTab(item.key)}
                  activeOpacity={0.82}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  {item.renderIcon(active)}
                  <Text
                    style={[
                      styles.desktopNavLabel,
                      { color: active ? theme.primaryText : theme.textSecondary },
                      active && { fontWeight: '700' },
                    ]}
                  >
                    {item.label}
                  </Text>
                  {item.badge ? (
                    <View
                      style={[
                        styles.desktopNavBadge,
                        { backgroundColor: active ? theme.primaryText : theme.amberBg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.desktopNavBadgeText,
                          { color: active ? theme.primary : theme.amberText },
                          TabularNumsStyle,
                        ]}
                      >
                        {item.badge}
                      </Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.desktopSidebarFooter, { borderTopColor: theme.borderLight }]}>
            <TouchableOpacity
              style={[
                styles.desktopNavItem,
                activeTab === 'SETTINGS' && { backgroundColor: theme.primary },
                WebInteractiveStyle,
              ]}
              onPress={() => setActiveTab(activeTab === 'SETTINGS' ? 'HOME' : 'SETTINGS')}
              activeOpacity={0.82}
              accessibilityRole="button"
            >
              <SettingsIcon
                size={18}
                color={activeTab === 'SETTINGS' ? theme.primaryText : theme.textSecondary}
                strokeWidth={2.1}
              />
              <Text
                style={[
                  styles.desktopNavLabel,
                  { color: activeTab === 'SETTINGS' ? theme.primaryText : theme.textSecondary },
                ]}
              >
                Settings
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.desktopNavItem,
                { backgroundColor: theme.surfaceRaised },
                WebInteractiveStyle,
              ]}
              onPress={(e) => {
                const { pageX, pageY } = e.nativeEvent;
                handleToggleTheme(!isDarkMode, pageX, pageY);
              }}
              activeOpacity={0.82}
              accessibilityRole="button"
            >
              {isDarkMode ? (
                <SunIcon size={17} color={theme.textPrimary} strokeWidth={2.1} />
              ) : (
                <MoonIcon size={17} color={theme.textPrimary} strokeWidth={2.1} />
              )}
              <Text style={[styles.desktopNavLabel, { color: theme.textPrimary }]}>
                {isDarkMode ? 'Light Mode' : 'Dark Mode'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor={theme.background} />

        {/* Floating Animated Toast Banner */}
        <ToastNotification toast={toast} onDismiss={() => setToast(null)} />

      {/* Top Bar */}
      <View
        style={[
          styles.topHeader,
          { backgroundColor: theme.background, borderBottomColor: theme.border },
          isDesktop && styles.topHeaderDesktop,
        ]}
      >
        <View style={styles.headerLeftGroup}>
          {!isDesktop && (
            <View style={[styles.headerBrandBadge, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Image
                source={organization?.orgImage ? { uri: organization.orgImage } : require('./assets/images/udan_logo.png')}
                style={[
                  styles.headerLogoImg,
                  organization?.orgImage && { width: 36, height: 36, borderRadius: 10 },
                ]}
                resizeMode="cover"
              />
            </View>
          )}
          {isDesktop && (
            <Text style={[styles.desktopHeaderBreadcrumb, { color: theme.textMuted }]}>
              {organization?.name || 'Udan Retail'} ·{' '}
              <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                {activeTab === 'HOME'
                  ? 'Inventory'
                  : activeTab === 'INVOICES'
                  ? 'Invoices'
                  : activeTab === 'POS'
                  ? 'Billing Terminal'
                  : activeTab === 'REPORTS'
                  ? 'Analytics'
                  : activeTab === 'PROFILE'
                  ? 'Store & Team'
                  : activeTab === 'DELETED_ORDERS'
                  ? 'Deleted Orders'
                  : 'Settings'}
              </Text>
            </Text>
          )}
        </View>

        <View style={styles.headerRightActions}>
          <TouchableOpacity
            style={[
              styles.bellBtn,
              { backgroundColor: theme.surface, borderColor: theme.border },
              WebInteractiveStyle,
            ]}
            onPress={() => setNotificationModalVisible(true)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <BellIcon size={17} color={theme.textPrimary} strokeWidth={2} />
            {actionableNotificationCount > 0 && <View style={[styles.bellDot, { borderColor: theme.surface }]} />}
          </TouchableOpacity>

          {!isDesktop && (
            <TouchableOpacity
              style={[
                styles.bellBtn,
                { backgroundColor: theme.surface, borderColor: theme.border },
                activeTab === 'SETTINGS' && { backgroundColor: theme.primary, borderColor: theme.primary },
                WebInteractiveStyle,
              ]}
              onPress={() => {
                if (activeTab === 'SETTINGS') {
                  handleGoBack();
                } else {
                  setActiveTab('SETTINGS');
                }
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <SettingsIcon
                size={17}
                color={activeTab === 'SETTINGS' ? theme.primaryText : theme.textPrimary}
                strokeWidth={activeTab === 'SETTINGS' ? 2.4 : 2}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Main Content Area */}
      <View
        style={[
          styles.mainContainer,
          { backgroundColor: theme.background },
          isWide && styles.mainContainerWide,
        ]}
      >
        {/* ===================== TAB 1: HOME (Inventory Screen) ===================== */}
        {activeTab === 'HOME' && (
          <InventoryView
            products={products}
            organization={organization}
            holdOrdersCount={holdOrdersCount}
            isAdmin={isStoreOwner || activeUserRole === 'ADMIN'}
            canManageCard={isStoreOwner}
            refreshing={isRefreshing}
            cardConfig={homeCardConfig}
            onRefresh={handleUserPullToRefresh}
            onOpenNewProduct={handleOpenNewProduct}
            onOpenRestock={(product) => {
              setSelectedProductToRestock(product);
              setRestockModalVisible(true);
            }}
            onOpenEditStock={(product) => handleOpenEditStock(product)}
            onDeleteProduct={(product) => handlePromptDeleteProduct(product)}
            onCustomizeCard={() => {
              if (!isStoreOwner) {
                showPlatformAlert('Owner Only', 'Only the store owner can edit the business card.');
                return;
              }
              setHomeCardModalMode('customize');
              setHomeCardModalVisible(true);
            }}
            onShareCard={() => {
              if (!isStoreOwner) {
                showPlatformAlert('Owner Only', 'Only the store owner can share the business card.');
                return;
              }
              setHomeCardModalMode('share');
              setHomeCardModalVisible(true);
            }}
            onGoToPos={() => setActiveTab('POS')}
            onGoToReports={() => setActiveTab('REPORTS')}
            onGoToProfile={() => setActiveTab('PROFILE')}
            isDarkMode={isDarkMode}
          />
        )}

        {/* ===================== TAB: INVOICES (Store Invoices & Billing Records) ===================== */}
        {activeTab === 'INVOICES' && (
          <InvoicesView
            orders={orders}
            organization={organization}
            isOwner={isStoreOwner}
            onDeleteOrder={handleDeleteCompletedOrder}
            onOpenWhatsAppInvoice={(order) => {
              setWhatsAppOrder(order);
              setWhatsAppModalVisible(true);
            }}
            onOpenThermalPrint={(order) => {
              setThermalReceiptOrder(order);
              setThermalReceiptModalVisible(true);
            }}
            onRefresh={handleUserPullToRefresh}
            isRefreshing={isRefreshing}
            isDarkMode={isDarkMode}
          />
        )}

        {/* ===================== TAB 2: ITEMS / POS BILLING TERMINAL ===================== */}
        {activeTab === 'POS' && (
          <View style={styles.posContainer}>
            {/* Multi-Customer Cart Tabs Bar */}
            <MultiCartTabsBar
              carts={parkedCarts}
              activeCartId={activeCartId}
              onSelectCart={handleSwitchCart}
              onAddNewCart={handleCreateNewCart}
              onCloseCart={(id) => {
                const target = parkedCarts.find((c) => c.id === id);
                if (target) handleDeleteParkedCart(id, target.name);
              }}
              onOpenParkedModal={() => setParkedCartsModalVisible(true)}
              isDarkMode={isDarkMode}
            />

            {/* POS Mode Switcher: Catalog vs Fast Vendor vs Calculator */}
            <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6 }}>
              <SegmentedTabs
                isDarkMode={isDarkMode}
                value={posMode}
                onChange={(next) => setPosMode(next)}
                options={[
                  {
                    key: 'CATALOG',
                    label: 'Catalog',
                    icon: (active) => (
                      <ShoppingBagIcon
                        size={14}
                        color={active ? theme.textPrimary : theme.textMuted}
                        strokeWidth={2.2}
                      />
                    ),
                  },
                  {
                    key: 'FAST_VENDOR',
                    label: 'Fast Mode',
                    icon: (active) => (
                      <ZapIcon
                        size={14}
                        color={active ? theme.textPrimary : theme.textMuted}
                        strokeWidth={2.2}
                      />
                    ),
                  },
                  ...(numpadPosEnabled
                    ? [
                        {
                          key: 'NUMPAD' as const,
                          label: 'Calculator',
                          icon: (active: boolean) => (
                            <ReceiptIcon
                              size={14}
                              color={active ? theme.textPrimary : theme.textMuted}
                              strokeWidth={2.2}
                            />
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            </View>

            {/* Low Battery Notification Banner */}
            <BatteryNotificationBanner status={batteryStatus} isDarkMode={isDarkMode} />

            {/* Offline Status & Local Queue Sync Banner */}
            <OfflineStatusBanner offlineState={offlineState} isDarkMode={isDarkMode} onSyncComplete={handleOfflineSyncComplete} />

            {/* Low SIM SMS Quota / Paused Today Banner */}
            <SmsQuotaBanner
              quota={smsQuota}
              enabled={smsEnabled}
              isDarkMode={isDarkMode}
              onOpenSettings={() => setSmsAutomationModalVisible(true)}
              onPauseToday={() => {
                SmsAutomationService.pauseForToday().catch(() => {});
              }}
              onResumeToday={() => {
                SmsAutomationService.resumeToday().catch(() => {});
              }}
              onDismissLowAlert={() => {
                SmsAutomationService.dismissLowAlertForToday().catch(() => {});
              }}
            />

            {/* Proactive Low Stock Header Alert Banner */}
            {lowStockProducts.length > 0 && (
              <TouchableOpacity
                style={[
                  styles.lowStockHeaderAlert,
                  isDarkMode && { backgroundColor: '#2D1F10', borderColor: '#78350F' },
                ]}
                onPress={() => setRestockReminderVisible(true)}
                activeOpacity={0.8}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <Text style={{ fontSize: 13, marginRight: 6 }}>⚠️</Text>
                  <Text
                    style={[
                      styles.lowStockHeaderAlertText,
                      isDarkMode && { color: '#FDE68A' },
                    ]}
                    numberOfLines={1}
                  >
                    {lowStockProducts.length} item{lowStockProducts.length === 1 ? '' : 's'} low in stock — Tap to reorder
                  </Text>
                </View>
                <Text style={[styles.reorderPill, isDarkMode && { color: '#38BDF8' }]}>
                  Reorder ↗
                </Text>
              </TouchableOpacity>
            )}

            {posMode === 'FAST_VENDOR' ? (
              <FastVendorView
                products={products}
                cart={cart}
                isDarkMode={isDarkMode}
                onAddToCart={addToCart}
                onRemoveFromCart={removeFromCart}
                onOpenManualQuantity={handleOpenManualQuantity}
                onQuickCashCheckout={handleFastVendorCashCheckout}
                onQuickUpiCheckout={handleFastVendorUpiCheckout}
                onAddCustomAmountItem={(amt, name) => handleQuickAddToCart(name || `Item ₹${amt}`, amt)}
                onClearCart={clearCart}
                onOpenStandardCart={() => setCartSheetVisible(true)}
                isProcessing={isProcessingOrder}
              />
            ) : posMode === 'NUMPAD' && numpadPosEnabled ? (
              <QuickNumpadView
                products={products}
                onQuickCashCheckout={handleQuickCashCheckout}
                onQuickUpiCheckout={handleQuickUpiCheckout}
                onAddToCart={handleQuickAddToCart}
                hapticEnabled={hapticFeedbackEnabled}
                isDarkMode={isDarkMode}
              />
            ) : (
              <>
                {/* Search & Category Filter Section */}
                <View style={[styles.searchSection, { backgroundColor: theme.background, borderBottomColor: theme.border }]}>
                  <SearchField
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search products by name, SKU, or barcode..."
                    isDarkMode={isDarkMode}
                    rightSlot={
                      barcodeScannerEnabled ? (
                        <TouchableOpacity
                          style={[
                            styles.searchBarcodeBtn,
                            { backgroundColor: theme.greenBg, borderColor: theme.greenBorder },
                            WebInteractiveStyle,
                          ]}
                          onPress={() => setContinuousScannerVisible(true)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          activeOpacity={0.7}
                          accessibilityRole="button"
                          accessibilityLabel="Scan barcode"
                        >
                          <BarcodeIcon size={18} color={theme.green} />
                        </TouchableOpacity>
                      ) : undefined
                    }
                  />

                  {/* Category Filter Carousel with View Switcher (Squares vs List) */}
                  <View style={styles.categoryRowWithToggle}>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={[styles.categoryScroll, { flex: 1 }]}
                      contentContainerStyle={styles.categoryContent}
                    >
                      {categories.map((cat) => {
                        const isActive = selectedCategory === cat;
                        const catCount =
                          cat === 'All'
                            ? products.length
                            : products.filter((p) => p.category === cat).length;
                        return (
                          <TouchableOpacity
                            key={cat}
                            style={[
                              styles.categoryPill,
                              isDarkMode && {
                                backgroundColor: '#16181F',
                                borderColor: '#2E3544',
                              },
                              isActive &&
                                (isDarkMode
                                  ? {
                                      backgroundColor: '#FFFFFF',
                                      borderColor: '#FFFFFF',
                                    }
                                  : styles.categoryPillActive),
                            ]}
                            onPress={() => setSelectedCategory(cat)}
                            activeOpacity={0.8}
                          >
                            <Text
                              style={[
                                styles.categoryPillText,
                                isDarkMode && { color: '#FFFFFF' },
                                isActive &&
                                  (isDarkMode
                                    ? { color: '#0F1115' }
                                    : styles.categoryPillTextActive),
                              ]}
                            >
                              {cat}
                            </Text>
                            <View
                              style={[
                                styles.categoryBadge,
                                isDarkMode && { backgroundColor: '#202430' },
                                isActive && styles.categoryBadgeActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.categoryBadgeText,
                                  isActive && styles.categoryBadgeTextActive,
                                ]}
                              >
                                {catCount}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    {/* View Switcher: Grid (Squares) vs List */}
                    <View style={[styles.viewTogglePill, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2E3544' }]}>
                      <TouchableOpacity
                        style={[
                          styles.viewToggleBtn,
                          catalogLayout === 'grid' && (isDarkMode ? styles.viewToggleBtnActiveDark : styles.viewToggleBtnActive),
                        ]}
                        onPress={() => updateCatalogLayout('grid')}
                        activeOpacity={0.8}
                      >
                        <GridIcon
                          size={13}
                          color={
                            catalogLayout === 'grid'
                              ? (isDarkMode ? '#000000' : '#000000')
                              : (isDarkMode ? '#64748B' : '#94A3B8')
                          }
                          strokeWidth={catalogLayout === 'grid' ? 2.6 : 2}
                        />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.viewToggleBtn,
                          catalogLayout === 'list' && (isDarkMode ? styles.viewToggleBtnActiveDark : styles.viewToggleBtnActive),
                        ]}
                        onPress={() => updateCatalogLayout('list')}
                        activeOpacity={0.8}
                      >
                        <ListIcon
                          size={13}
                          color={
                            catalogLayout === 'list'
                              ? (isDarkMode ? '#000000' : '#000000')
                              : (isDarkMode ? '#64748B' : '#94A3B8')
                          }
                          strokeWidth={catalogLayout === 'list' ? 2.6 : 2}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* Product Grid Area */}
                {loading && products.length === 0 ? (
                  <ProductSkeletonGrid />
                ) : (
                  <FlatList
                    ref={posFlatListRef}
                    key={catalogLayout === 'grid' ? `pos-grid-${posGridColumns}` : 'pos-list-1'}
                    data={filteredProducts}
                    keyExtractor={(item) => item.id}
                    numColumns={catalogLayout === 'grid' ? posGridColumns : 1}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={[
                      styles.productGridContent,
                      catalogLayout === 'list' && { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 16 },
                    ]}
                    columnWrapperStyle={catalogLayout === 'grid' && filteredProducts.length > 0 ? styles.gridRowWrapper : undefined}
                    renderItem={({ item }) => {
                      const cartItem = cart.find((c) => c.product.id === item.id);
                      const qty = cartItem ? cartItem.quantity : 0;
                      const colWidthPct = `${(100 / posGridColumns - 1.5).toFixed(2)}%`;
                      return (
                        <View
                          style={
                            catalogLayout === 'grid'
                              ? { width: colWidthPct as any }
                              : styles.listItemContainer
                          }
                        >
                          <ProductCard
                            product={item}
                            quantityInCart={qty}
                            onAddToCart={addToCart}
                            onRemoveFromCart={removeFromCart}
                            onUpdateQuantity={updateCartQuantity}
                            onOpenManualQuantity={(prod) => {
                              const existing = cart.find((c) => c.product.id === prod.id);
                              setManualQtyProduct({ product: prod, quantity: existing ? existing.quantity : 0 });
                            }}
                            isDarkMode={isDarkMode}
                            viewMode={catalogLayout}
                          />
                        </View>
                      );
                    }}
                    ListEmptyComponent={
                      <EmptyState
                        isDarkMode={isDarkMode}
                        icon={<ShoppingBagIcon size={28} color={theme.textMuted} />}
                        title={products.length === 0 ? 'No products in catalog' : 'No matching products'}
                        subtitle={
                          products.length === 0
                            ? 'Your catalog starts clean. Add your first product from Inventory to start billing.'
                            : 'No items match the selected category or search query.'
                        }
                        actionLabel={products.length === 0 ? 'Go to Inventory' : 'Reset Filter'}
                        onAction={() => {
                          if (products.length === 0) {
                            setActiveTab('HOME');
                          } else {
                            setSearchQuery('');
                            setSelectedCategory('All');
                          }
                        }}
                      />
                    }
                  />
                )}
              </>
            )}

            {/* Docked Thumb-Zone Cart Bottom Bar in Obsidian Gold (only in Catalog mode) */}
            {posMode === 'CATALOG' && (
              <CartBottomBar
                itemCount={totalItemCount}
                totalAmount={grandTotal}
                parkedCount={parkedCarts.filter((c) => c.id !== activeCartId && c.items.length > 0).length}
                onOpenCartSheet={() => setCartSheetVisible(true)}
                onQuickCheckout={() => setCartSheetVisible(true)}
                onClearCart={clearCart}
                isDarkMode={isDarkMode}
              />
            )}
          </View>
        )}

        {/* ===================== TAB 3: ANALYSER (Business Intelligence Dashboard) ===================== */}
        {activeTab === 'REPORTS' && (
          <AnalyzerView
            orders={orders}
            products={products}
            paymentLogs={paymentLogs}
            refreshing={isRefreshing}
            onRefresh={handleUserPullToRefresh}
            onManualVerify={async (orderId, orderNum) => {
              await SupabaseData.manualVerifyPayment(orderId);
              const matchedOrder = orders.find((o) => o.id === orderId);
              if (matchedOrder?.customerPhone) {
                const autoRes = await SmsAutomationService.tryAutoSendInvoice(
                  { ...matchedOrder, paymentStatus: 'PAID' },
                  organization
                );
                if (autoRes.sent) {
                  showToast({
                    id: Date.now().toString(),
                    type: 'SUCCESS',
                    title: 'Order Verified & SMS Sent',
                    message: `Invoice #${orderNum} confirmed PAID and sent via SIM SMS.`,
                  });
                  refreshAllData();
                  return;
                }
              }
              showToast({
                id: Date.now().toString(),
                type: 'SUCCESS',
                title: 'Order Verified',
                message: `Invoice #${orderNum} confirmed as PAID in Supabase.`,
              });
              refreshAllData();
            }}
            onCancelOrder={async (orderId) => {
              try {
                const res = await SupabaseData.cancelOrder(orderId);
                const restoredCount = res.restoredItems.reduce((acc, it) => acc + it.quantity, 0);
                showToast({
                  id: Date.now().toString(),
                  type: 'INFO',
                  title: 'Order Cancelled',
                  message: `Invoice #${res.order?.orderNumber || ''} cancelled. Restored ${restoredCount} units to stock.`,
                });
                await refreshAllData();
              } catch (err: any) {
                showToast({
                  id: Date.now().toString(),
                  type: 'WARNING',
                  title: 'Error Cancelling Order',
                  message: err.message || 'Could not cancel order.',
                });
              }
            }}
            onOpenQrAgain={handleOpenQrAgain}
            onDeleteOrder={handleDeleteCompletedOrder}
            onOpenWhatsApp={(order) => {
              setWhatsAppOrder(order);
              setWhatsAppModalVisible(true);
            }}
            onOpenCustomerDirectory={() => setCustomerDirectoryModalVisible(true)}
            onOpenThermalPrint={(order) => {
              setThermalReceiptOrder(order);
              setThermalReceiptModalVisible(true);
            }}
            onOpenZReport={() => setDayEndClosingModalVisible(true)}
            onFetchBusinessSuggestions={async (context: BusinessSuggestionContext) => {
              const result = await Api.getBusinessSuggestions(context);
              return result.suggestions;
            }}
            isDarkMode={isDarkMode}
          />
        )}

        {/* ===================== TAB 4: PROFILE ===================== */}
        {activeTab === 'PROFILE' && (
          <ScrollView
            style={[styles.profileContainer, { backgroundColor: theme.background }]}
            contentContainerStyle={[
              { paddingBottom: 50 },
              isWide && { width: '100%', maxWidth: 880, alignSelf: 'center', paddingTop: 12 },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleUserPullToRefresh}
                tintColor={isDarkMode ? '#10B981' : Colors.black}
                colors={['#10B981']}
              />
            }
          >
            {/* Store & Team Profile Header */}
            <View style={styles.settingsHeader}>
              <Text style={[styles.settingsHeaderTitle, isDarkMode && { color: '#FFFFFF' }]}>Store & Team Profile</Text>
              <Text style={[styles.settingsHeaderSub, isDarkMode && { color: '#94A3B8' }]}>
                Manage organization identity, operator profile & staff permissions
              </Text>
            </View>

            {/* Organization Settings Card */}
            <View style={[styles.profileCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={[styles.settingsSectionHeader, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <StoreIcon size={18} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                  <Text style={[styles.settingsSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>Organization Details</Text>
                </View>
                {isStoreOwner && (
                  <TouchableOpacity
                    style={[styles.editOrgBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}
                    onPress={() => setEditOrgModalVisible(true)}
                    activeOpacity={0.8}
                  >
                    <EditIcon size={13} color={isDarkMode ? '#FFFFFF' : Colors.textPrimary} />
                    <Text style={[styles.editOrgBtnText, isDarkMode && { color: '#FFFFFF' }]}>Edit</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.profileHeader}>
                <View style={[styles.profileAvatarBox, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}>
                  <Image
                    source={organization?.orgImage ? { uri: organization.orgImage } : require('./assets/images/udan_logo.png')}
                    style={styles.profileAvatarLogo}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.profileOrgName, isDarkMode && { color: '#FFFFFF' }]}>{organization?.name || 'udan'}</Text>
                  
                  {/* GST Status Badge */}
                  {isGstStore ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, marginBottom: 4 }}>
                      <View style={styles.gstRegisteredBadge}>
                        <CheckIcon size={11} color="#065F46" strokeWidth={3} />
                        <Text style={styles.gstRegisteredBadgeText}>GSTIN: {organization?.gstNumber}</Text>
                      </View>
                    </View>
                  ) : null}

                  {organization?.phone ? (
                    <Text style={[styles.profileOrgSub, isDarkMode && { color: '#94A3B8' }]}>
                      Phone: {organization.phone}
                    </Text>
                  ) : null}
                  {organization?.address && organization.address !== 'Not Configured' ? (
                    <Text style={[styles.profileOrgSub, isDarkMode && { color: '#94A3B8' }]}>
                      Address: {organization.address}
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>

            {/* User Profile Card */}
            <View style={[styles.profileCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={[styles.settingsSectionHeader, { justifyContent: 'space-between' }, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <UserIcon size={18} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                  <Text style={[styles.settingsSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>User Profile & Access</Text>
                </View>
                <TouchableOpacity
                  style={[styles.editOrgBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}
                  onPress={handleOpenCurrentUserEdit}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.editOrgBtnText, isDarkMode && { color: '#FFFFFF' }]}>Edit</Text>
                </TouchableOpacity>
              </View>

              {/* Profile Avatar Header */}
              <View style={styles.userAvatarHeaderRow}>
                <TouchableOpacity
                  style={[styles.userAvatarCircle, isDarkMode && { backgroundColor: '#20232B' }]}
                  onPress={handlePickProfileImage}
                  activeOpacity={0.8}
                >
                  {user?.avatarUrl ? (
                    <Image source={{ uri: user.avatarUrl }} style={styles.userAvatarImage} />
                  ) : (
                    <Text style={styles.userAvatarInitials}>
                      {(user?.name || 'U').split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                    </Text>
                  )}
                  <View style={styles.userAvatarCameraBtn}>
                    <CameraIcon size={11} color="#FFFFFF" strokeWidth={2.4} />
                  </View>
                </TouchableOpacity>
                <View style={{ flex: 1, marginLeft: 14, justifyContent: 'center' }}>
                  <Text style={[styles.userAvatarName, isDarkMode && { color: '#FFFFFF' }]}>{user?.name || 'Store User'}</Text>
                  <Text style={[styles.userAvatarEmail, isDarkMode && { color: '#94A3B8' }]}>{user?.email || 'admin@udan.store'}</Text>
                  {user?.avatarUrl ? (
                    <TouchableOpacity onPress={handleRemoveProfileImage} style={{ marginTop: 4 }} activeOpacity={0.7}>
                      <Text style={{ fontSize: 11, color: '#DC2626', fontWeight: '600' }}>Remove Photo</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              <View style={[styles.settingsFieldRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <Text style={[styles.settingsFieldLabel, isDarkMode && { color: '#94A3B8' }]}>Access Role</Text>
                <View style={[
                  styles.roleBadge,
                  isStoreOwner ? styles.roleBadgeOwner : (user?.role === 'ADMIN' ? styles.roleBadgeAdmin : styles.roleBadgeCashier)
                ]}>
                  <ShieldCheckIcon size={12} color={isStoreOwner ? '#059669' : (user?.role === 'ADMIN' ? '#92400E' : '#1E40AF')} />
                  <Text style={[
                    styles.roleBadgeText,
                    isStoreOwner ? styles.roleBadgeTextOwner : (user?.role === 'ADMIN' ? styles.roleBadgeTextAdmin : styles.roleBadgeTextCashier)
                  ]}>
                    {isStoreOwner ? 'OWNER (Store & Staff Control)' : (user?.role === 'ADMIN' ? 'ADMIN (Store Operations)' : 'CASHIER (Billing Only)')}
                  </Text>
                </View>
              </View>
            </View>

            {/* Team & Staff Access Card */}
            <View style={[styles.profileCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={[styles.settingsSectionHeader, { justifyContent: 'space-between' }, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <UsersIcon size={18} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                  <Text style={[styles.settingsSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>Team & Staff Access</Text>
                </View>
                {isStoreOwner && (
                  <TouchableOpacity
                    style={[styles.addStaffHeaderBtn, isDarkMode && { backgroundColor: '#FFFFFF' }]}
                    onPress={() => {
                      setNewMemberBarcodeEnabled(orgBarcodeDefault);
                      setNewMemberNumpadEnabled(orgNumpadDefault);
                      setAddUserModalVisible(true);
                    }}
                    activeOpacity={0.85}
                  >
                    <PlusIcon size={12} color={isDarkMode ? '#0F1115' : '#FFFFFF'} strokeWidth={2.6} />
                    <Text style={[styles.addStaffHeaderBtnText, isDarkMode && { color: '#0F1115' }]}>Add User</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={[styles.profileSectionSubtitle, isDarkMode && { color: '#94A3B8' }]}>
                Authorize store cashiers and administrators for terminal access
              </Text>

              {/* Primary Owner / Current User Row */}
              <View style={[styles.teamMemberItem, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}>
                <View style={styles.memberAvatar}>
                  <Text style={styles.memberAvatarText}>
                    {(user?.name || 'OU').split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.memberInfo}
                  onPress={handleOpenCurrentUserEdit}
                  activeOpacity={0.7}
                >
                  <View style={styles.memberNameRow}>
                    <Text style={[styles.memberName, isDarkMode && { color: '#FFFFFF' }]}>{user?.name || 'Store Owner'}</Text>
                    <View style={styles.ownerBadge}>
                      <Text style={styles.ownerBadgeText}>{isStoreOwner ? 'OWNER' : 'YOU'}</Text>
                    </View>
                  </View>
                  <Text style={[styles.memberEmail, isDarkMode && { color: '#94A3B8' }]}>{user?.email || 'admin@store.in'}</Text>
                </TouchableOpacity>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={[styles.roleBadge, isStoreOwner ? styles.roleBadgeOwner : (user?.role === 'ADMIN' ? styles.roleBadgeAdmin : styles.roleBadgeCashier)]}>
                    <ShieldCheckIcon size={11} color={isStoreOwner ? '#059669' : (user?.role === 'ADMIN' ? '#92400E' : '#1E40AF')} />
                    <Text style={[styles.roleBadgeText, isStoreOwner ? styles.roleBadgeTextOwner : (user?.role === 'ADMIN' ? styles.roleBadgeTextAdmin : styles.roleBadgeTextCashier)]}>
                      {isStoreOwner ? 'OWNER' : (user?.role === 'ADMIN' ? 'ADMIN' : 'CASHIER')}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.memberEditBtn, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}
                    onPress={handleOpenCurrentUserEdit}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    activeOpacity={0.75}
                  >
                    <EditIcon size={12} color={isDarkMode ? '#FFFFFF' : '#4B5563'} strokeWidth={2.2} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Additional Team Members */}
              {teamMembers
                .filter((member) => member.email?.toLowerCase() !== user?.email?.toLowerCase())
                .map((member) => {
                  const isMemberActive = member.isActive !== false;
                  return (
                    <View
                      key={member.id}
                      style={[styles.teamMemberItem, !isMemberActive && styles.teamMemberItemDisabled, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}
                    >
                      <View
                        style={[
                          styles.memberAvatar,
                          !isMemberActive
                            ? { backgroundColor: '#E2E8F0' }
                            : { backgroundColor: '#F1F5F9' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.memberAvatarText,
                            !isMemberActive ? { color: '#94A3B8' } : { color: '#334155' },
                          ]}
                        >
                          {member.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.memberInfo}
                        onPress={() => isStoreOwner && handleOpenEditMember(member, false)}
                        activeOpacity={isStoreOwner ? 0.7 : 1}
                      >
                        <View style={styles.memberNameRow}>
                          <Text
                            style={[styles.memberName, !isMemberActive && styles.memberNameDisabled, isDarkMode && { color: isMemberActive ? '#FFFFFF' : '#64748B' }]}
                            numberOfLines={1}
                          >
                            {member.name}
                          </Text>
                          {!isMemberActive && (
                            <View style={styles.disabledBadge}>
                              <Text style={styles.disabledBadgeText}>DISABLED</Text>
                            </View>
                          )}
                        </View>
                        <Text
                          style={[styles.memberEmail, !isMemberActive && { color: '#94A3B8' }]}
                          numberOfLines={1}
                        >
                          {member.email}
                        </Text>
                      </TouchableOpacity>

                      {isStoreOwner && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <View
                            style={[
                              styles.roleBadge,
                              member.role === 'ADMIN' ? styles.roleBadgeAdmin : styles.roleBadgeCashier,
                              !isMemberActive && { opacity: 0.6 },
                            ]}
                          >
                            <ShieldCheckIcon
                              size={11}
                              color={member.role === 'ADMIN' ? '#92400E' : '#1E40AF'}
                            />
                            <Text
                              style={[
                                styles.roleBadgeText,
                                member.role === 'ADMIN'
                                  ? styles.roleBadgeTextAdmin
                                  : styles.roleBadgeTextCashier,
                              ]}
                            >
                              {member.role}
                            </Text>
                          </View>

                          {/* Quick Toggle Active / Disabled Button */}
                          <TouchableOpacity
                            style={[
                              styles.memberActionBtn,
                              isMemberActive ? styles.memberDisableBtn : styles.memberEnableBtn,
                            ]}
                            onPress={() => handleToggleMemberActive(member)}
                            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                            activeOpacity={0.75}
                          >
                            {isMemberActive ? (
                              <PowerIcon size={13} color="#64748B" strokeWidth={2.2} />
                            ) : (
                              <UserCheckIcon size={13} color="#10B981" strokeWidth={2.4} />
                            )}
                          </TouchableOpacity>

                          {/* Edit Button */}
                          <TouchableOpacity
                            style={styles.memberEditBtn}
                            onPress={() => handleOpenEditMember(member, false)}
                            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                            activeOpacity={0.75}
                          >
                            <EditIcon size={12} color="#4B5563" strokeWidth={2.2} />
                          </TouchableOpacity>

                          {/* Delete Button */}
                          <TouchableOpacity
                            style={styles.memberDeleteBtn}
                            onPress={() => handleRemoveTeamMember(member)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            activeOpacity={0.75}
                          >
                            <TrashIcon size={13} color={Colors.red} />
                          </TouchableOpacity>
                        </View>
                      )}

                      {!isStoreOwner && (
                        <View style={[styles.roleBadge, member.role === 'ADMIN' ? styles.roleBadgeAdmin : styles.roleBadgeCashier]}>
                          <ShieldCheckIcon
                            size={11}
                            color={member.role === 'ADMIN' ? '#92400E' : '#1E40AF'}
                          />
                          <Text
                            style={[
                              styles.roleBadgeText,
                              member.role === 'ADMIN'
                                ? styles.roleBadgeTextAdmin
                                : styles.roleBadgeTextCashier,
                            ]}
                          >
                            {member.role}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })}

              {isStoreOwner && teamMembers.filter((member) => member.email?.toLowerCase() !== user?.email?.toLowerCase()).length === 0 && (
                <TouchableOpacity
                  style={styles.emptyTeamPrompt}
                  onPress={() => {
                    setNewMemberBarcodeEnabled(orgBarcodeDefault);
                    setNewMemberNumpadEnabled(orgNumpadDefault);
                    setAddUserModalVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <PlusIcon size={13} color={Colors.muted} strokeWidth={2.4} />
                  <Text style={styles.emptyTeamPromptText}>
                    Tap here to add your first Cashier or Manager
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Store UPI Routing & Limits */}
            <UpiManagementView
              upiAccounts={upiAccounts}
              selectedUpiId={selectedUpiId}
              isDarkMode={isDarkMode}
              onSelectUpiId={(id) => {
                setSelectedUpiId(id);
                const found = upiAccounts.find((a) => a.id === id);
                showToast({
                  id: Date.now().toString(),
                  type: 'SUCCESS',
                  title: 'Billing VPA Set',
                  message: `Dynamic QR will now generate for ${found?.upiId || id}`,
                  duration: 2500,
                });
              }}
              onOpenAddUpi={() => setAddUpiModalVisible(true)}
              onOpenEditUpi={(account) => handleOpenEditUpi(account)}
              onDeleteUpi={(id, vpa) => handlePromptDeleteUpi(id, vpa)}
              onResetDailyVolumes={async () => {
                await SupabaseData.resetUpiDailyVolumes(organization?.id);
                showToast({
                  id: Date.now().toString(),
                  type: 'SUCCESS',
                  title: 'Daily Counters Reset',
                  message: 'All UPI daily totals reset to ₹0 in Supabase.',
                });
                loadUpiAccounts();
              }}
            />

            {/* Deleted Orders (Recycle Bin & Restore) */}
            <View style={[styles.profileCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={[styles.settingsSectionHeader, { justifyContent: 'space-between' }, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TrashIcon size={18} color="#DC2626" />
                  <Text style={[styles.settingsSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>Deleted Orders (Recycle Bin)</Text>
                </View>
                <View style={[styles.deletedBadge, deletedOrders.length > 0 ? styles.deletedBadgeActive : styles.deletedBadgeEmpty]}>
                  <Text style={[styles.deletedBadgeText, deletedOrders.length > 0 ? styles.deletedBadgeTextActive : styles.deletedBadgeTextEmpty]}>
                    {deletedOrders.length} {deletedOrders.length === 1 ? 'Order' : 'Orders'}
                  </Text>
                </View>
              </View>

              <Text style={[styles.profileSectionSubtitle, isDarkMode && { color: '#94A3B8' }]}>
                Completed orders removed from active sales. Restore any order here if deleted by accident.
              </Text>

              {deletedOrders.length === 0 ? (
                <View style={[styles.emptyDeletedBox, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}>
                  <CheckCircleIcon size={20} color="#10B981" />
                  <Text style={[styles.emptyDeletedText, isDarkMode && { color: '#FFFFFF' }]}>Trash is clean — No deleted orders</Text>
                  <Text style={[styles.emptyDeletedSub, isDarkMode && { color: '#94A3B8' }]}>
                    When you delete a completed transaction from Analyser, it is safely preserved here for instant restoration.
                  </Text>
                </View>
              ) : (
                <View style={{ marginTop: 8 }}>
                  {deletedOrders.slice(0, 5).map(renderDeletedOrderRow)}

                  {deletedOrders.length > 5 && (
                    <TouchableOpacity
                      style={[
                        styles.viewMoreDeletedBtn,
                        {
                          backgroundColor: theme.surfaceRaised,
                          borderColor: theme.border,
                        },
                        WebInteractiveStyle,
                      ]}
                      onPress={() => {
                        setDeletedOrdersSearch('');
                        setActiveTab('DELETED_ORDERS');
                      }}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel={`View all ${deletedOrders.length} deleted orders`}
                    >
                      <Text style={[styles.viewMoreDeletedText, { color: theme.textPrimary }, TabularNumsStyle]}>
                        View More ({deletedOrders.length - 5} more)
                      </Text>
                      <ChevronRightIcon size={15} color={theme.textPrimary} strokeWidth={2.3} />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

                {/* Shortcut Card to Settings */}
                <TouchableOpacity
                  style={[styles.appSettingsEntryCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}
                  onPress={() => setActiveTab('SETTINGS')}
                  activeOpacity={0.8}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: isDarkMode ? '#20232B' : '#F3F4F6', justifyContent: 'center', alignItems: 'center' }}>
                      <SettingsIcon size={18} color={isDarkMode ? '#FFFFFF' : Colors.black} strokeWidth={2.2} />
                    </View>
                    <View>
                      <Text style={{ fontSize: 13.5, fontWeight: '700', color: isDarkMode ? '#FFFFFF' : Colors.black }}>Configure Sales & Terminal Settings</Text>
                      <Text style={{ fontSize: 11, color: isDarkMode ? '#94A3B8' : Colors.muted, marginTop: 1 }}>Quick Calculator, Barcode Scanner, Soundbox & Printer</Text>
                    </View>
                  </View>
                  <ChevronRightIcon size={16} color={isDarkMode ? '#64748B' : '#9CA3AF'} strokeWidth={2.2} />
                </TouchableOpacity>

                {/* Session Action in Profile */}
                <View style={[styles.profileActionsRow, { marginTop: 4, marginBottom: 20 }]}>
                  <TouchableOpacity
                    style={[styles.profileRoleBtn, { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }]}
                    onPress={handleLogout}
                  >
                    <Text style={[styles.profileRoleBtnText, { color: '#DC2626' }]}>
                      Sign Out & Clear Session
                    </Text>
                  </TouchableOpacity>
                </View>
          </ScrollView>
        )}

        {/* ===================== TAB 5: SETTINGS ===================== */}
        {activeTab === 'SETTINGS' && (
          <ScrollView
            style={[styles.profileContainer, { backgroundColor: theme.background }]}
            contentContainerStyle={[
              { paddingBottom: 50 },
              isWide && { width: '100%', maxWidth: 880, alignSelf: 'center', paddingTop: 12 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {/* Settings Header */}
            <View style={styles.settingsHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <TouchableOpacity
                    onPress={handleGoBack}
                    style={[
                      styles.settingsBackBtn,
                      isDarkMode && { backgroundColor: '#1E2330', borderColor: '#2A2E39' },
                    ]}
                    activeOpacity={0.7}
                  >
                    <ArrowLeftIcon size={18} color={isDarkMode ? '#FFFFFF' : '#0F172A'} strokeWidth={2.4} />
                  </TouchableOpacity>
                  <Text style={[styles.settingsHeaderTitle, isDarkMode && { color: '#FFFFFF' }]}>Sales & App Settings</Text>
                </View>
                <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: '#86EFAC' }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#15803D' }}>v1.0.12 (Build 25)</Text>
                </View>
              </View>
              <Text style={[styles.settingsHeaderSub, isDarkMode && { color: '#94A3B8' }]}>
                Quick calculator, barcode scanner, soundbox voice alerts, theme & printer
              </Text>
            </View>

            {/* Section 0: Appearance & Theme (Dark Mode) */}
            <View style={[styles.profileCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={[styles.settingsSectionHeader, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {isDarkMode ? (
                    <MoonIcon size={18} color="#FFFFFF" strokeWidth={2.4} />
                  ) : (
                    <SunIcon size={18} color={Colors.black} strokeWidth={2.4} />
                  )}
                  <Text style={[styles.settingsSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>Appearance & Theme</Text>
                </View>
                <TouchableOpacity
                  onPress={(e) => {
                    const { pageX, pageY } = e.nativeEvent;
                    handleToggleTheme(!isDarkMode, pageX, pageY);
                  }}
                  activeOpacity={0.75}
                  style={{ backgroundColor: isDarkMode ? '#20232B' : '#F1F5F9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: isDarkMode ? '#2E3544' : '#E5E7EB' }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: isDarkMode ? '#34D399' : '#000000' }}>
                    {isDarkMode ? '🌙 DARK ACTIVE' : '☀️ LIGHT ACTIVE'}
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.settingToggleRow, { borderBottomWidth: 0, paddingBottom: 4 }]}
                onPress={(e) => {
                  const { pageX, pageY } = e.nativeEvent;
                  handleToggleTheme(!isDarkMode, pageX, pageY);
                }}
                activeOpacity={0.8}
              >
                <View style={styles.settingToggleContent}>
                  <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Dark Mode</Text>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    Invert color theme: black becomes white and white becomes black
                  </Text>
                </View>
                <View
                  collapsable={false}
                  onLayout={(e) => {
                    e.currentTarget.measureInWindow((x, y, w, h) => {
                      if (w > 0 && h > 0) {
                        themeSwitchCoords.current = { x: x + w / 2, y: y + h / 2 };
                      }
                    });
                  }}
                >
                  <Switch
                    value={isDarkMode}
                    onValueChange={(val) => {
                      handleToggleTheme(val);
                    }}
                    trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </TouchableOpacity>
            </View>

            {/* Section 1: Audio & Voice Alerts */}
            <View style={[styles.profileCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={[styles.settingsSectionHeader, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <VolumeIcon size={18} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                  <Text style={[styles.settingsSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>Audio & Voice Alerts</Text>
                </View>
              </View>

              <View style={[styles.settingToggleRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={styles.settingToggleContent}>
                  <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Smart Soundbox Voice Alerts</Text>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    Speak payment received announcements when UPI payment is confirmed
                  </Text>
                </View>
                <Switch
                  value={soundAlertsEnabled}
                  onValueChange={(val) => {
                    setSoundAlertsEnabled(val);
                    updateAppSetting('soundAlerts', val);
                  }}
                  trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.settingToggleRow, { borderBottomWidth: 0, paddingBottom: 4 }]}>
                <View style={styles.settingToggleContent}>
                  <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Haptic Touch Feedback</Text>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    Tactile vibration when scanning barcodes, tapping numpad & checking out
                  </Text>
                </View>
                <Switch
                  value={hapticFeedbackEnabled}
                  onValueChange={(val) => {
                    setHapticFeedbackEnabled(val);
                    updateAppSetting('hapticFeedback', val);
                  }}
                  trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            {/* Section 2: POS Terminal & Billing Preferences */}
            <View style={[styles.profileCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={[styles.settingsSectionHeader, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ReceiptIcon size={18} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                  <Text style={[styles.settingsSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>Sales Terminal & Billing</Text>
                </View>
              </View>

              <View style={[styles.settingToggleRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={styles.settingToggleContent}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Quick Sales Calculator</Text>
                    {isStoreOwner && (
                      <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1, borderColor: '#86EFAC' }}>
                        <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#15803D' }}>ORG DEFAULT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    {isStoreOwner
                      ? 'Store default: Fast calculator ₹ billing mode. New staff inherit this default setting (staff can optionally customize in their settings).'
                      : 'Fast calculator screen in Bill tab for instant ₹ billing without selecting catalog items (optional)'}
                  </Text>
                </View>
                <Switch
                  value={numpadPosEnabled}
                  onValueChange={updateNumpadSetting}
                  trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.settingToggleRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={styles.settingToggleContent}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Continuous Barcode Scanner</Text>
                    {isStoreOwner && (
                      <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1, borderColor: '#86EFAC' }}>
                        <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#15803D' }}>ORG DEFAULT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    {isStoreOwner
                      ? 'Store default: "Beep-Beep" camera viewfinder & search scanner. New staff inherit this default setting (staff can optionally customize in their settings).'
                      : 'Enable "Beep-Beep" camera viewfinder and barcode icon in search bar (optional)'}
                  </Text>
                </View>
                <Switch
                  value={barcodeScannerEnabled}
                  onValueChange={updateBarcodeSetting}
                  trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.settingToggleRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={styles.settingToggleContent}>
                  <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Fast 1-Tap Cash Checkout</Text>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    Instantly complete exact cash transactions without confirmation popup
                  </Text>
                </View>
                <Switch
                  value={fastCheckoutEnabled}
                  onValueChange={(val) => {
                    setFastCheckoutEnabled(val);
                    updateAppSetting('fastCheckout', val);
                  }}
                  trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Catalog Layout View</Text>
                <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                  Display products as 2-column square cards or compact list rows
                </Text>
                <View style={styles.paperWidthRow}>
                  <TouchableOpacity
                    style={[
                      styles.paperWidthPill,
                      isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
                      catalogLayout === 'grid' && (isDarkMode ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' } : styles.paperWidthPillActive),
                      WebInteractiveStyle,
                    ]}
                    onPress={() => updateCatalogLayout('grid')}
                    activeOpacity={0.8}
                  >
                    <GridIcon size={12} color={catalogLayout === 'grid' ? (isDarkMode ? '#0F172A' : '#FFFFFF') : (isDarkMode ? '#94A3B8' : '#64748B')} />
                    <Text style={[
                      styles.paperWidthPillText,
                      isDarkMode && { color: '#94A3B8' },
                      catalogLayout === 'grid' && (isDarkMode ? { color: '#0F1115' } : styles.paperWidthPillTextActive),
                    ]}>
                      Squares
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.paperWidthPill,
                      isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
                      catalogLayout === 'list' && (isDarkMode ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' } : styles.paperWidthPillActive),
                      WebInteractiveStyle,
                    ]}
                    onPress={() => updateCatalogLayout('list')}
                    activeOpacity={0.8}
                  >
                    <ListIcon size={12} color={catalogLayout === 'list' ? (isDarkMode ? '#0F172A' : '#FFFFFF') : (isDarkMode ? '#94A3B8' : '#64748B')} />
                    <Text style={[
                      styles.paperWidthPillText,
                      isDarkMode && { color: '#94A3B8' },
                      catalogLayout === 'list' && (isDarkMode ? { color: '#0F1115' } : styles.paperWidthPillTextActive),
                    ]}>
                      List
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={[styles.settingToggleRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={styles.settingToggleContent}>
                  <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Prompt Customer Mobile</Text>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    Ask cashier for phone number at checkout for digital SMS / WhatsApp bill
                  </Text>
                </View>
                <Switch
                  value={askCustomerMobile}
                  onValueChange={(val) => {
                    setAskCustomerMobile(val);
                    updateAppSetting('askCustomerMobile', val);
                  }}
                  trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.settingToggleRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={styles.settingToggleContent}>
                  <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Auto-Print Thermal Receipt</Text>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    Automatically dispatch print job to thermal printer on payment success
                  </Text>
                </View>
                <Switch
                  value={autoPrintReceipt}
                  onValueChange={(val) => {
                    setAutoPrintReceipt(val);
                    updateAppSetting('autoPrintReceipt', val);
                  }}
                  trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {/* Receipt Paper Width Segmented Control */}
              <View style={{ paddingTop: 10, paddingBottom: 4 }}>
                <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Thermal Printer Paper Width</Text>
                <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                  Select roll width format for ESC/POS receipt layout
                </Text>
                <View style={styles.paperWidthRow}>
                  <TouchableOpacity
                    style={[
                      styles.paperWidthPill,
                      isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
                      receiptPaperWidth === '58mm' && (isDarkMode ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' } : styles.paperWidthPillActive),
                    ]}
                    onPress={() => {
                      setReceiptPaperWidth('58mm');
                      updateAppSetting('receiptPaperWidth', '58mm');
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[
                      styles.paperWidthPillText,
                      isDarkMode && { color: '#94A3B8' },
                      receiptPaperWidth === '58mm' && (isDarkMode ? { color: '#0F1115' } : styles.paperWidthPillTextActive),
                    ]}>
                      58mm (2-Inch Mini)
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.paperWidthPill,
                      isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' },
                      receiptPaperWidth === '80mm' && (isDarkMode ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' } : styles.paperWidthPillActive),
                    ]}
                    onPress={() => {
                      setReceiptPaperWidth('80mm');
                      updateAppSetting('receiptPaperWidth', '80mm');
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[
                      styles.paperWidthPillText,
                      isDarkMode && { color: '#94A3B8' },
                      receiptPaperWidth === '80mm' && (isDarkMode ? { color: '#0F1115' } : styles.paperWidthPillTextActive),
                    ]}>
                      80mm (3-Inch Standard)
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Bluetooth Printer Pairing & Test Slip Button */}
                <TouchableOpacity
                  style={[
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#F1F5F9',
                      borderRadius: 10,
                      paddingVertical: 10,
                      marginTop: 10,
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      gap: 6,
                    },
                    isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' },
                  ]}
                  onPress={() => {
                    const sampleOrRecent = orders.find((o) => o.paymentStatus === 'PAID') || orders[0] || null;
                    setThermalReceiptOrder(sampleOrRecent);
                    setThermalReceiptModalVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <BluetoothIcon size={14} color="#3B82F6" />
                  <Text style={[{ fontSize: 12, fontWeight: '700', color: '#000000' }, isDarkMode && { color: '#FFFFFF' }]}>
                    Pair Bluetooth Printer & Test Slip
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Section: WhatsApp Invoicing & Customer Directory */}
            <View style={[styles.profileCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={[styles.settingsSectionHeader, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <WhatsAppIcon size={18} color="#25D366" />
                  <Text style={[styles.settingsSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>WhatsApp & Customer Directory</Text>
                </View>
              </View>

              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: isDarkMode ? '#20232B' : '#F1F5F9',
                }}
                onPress={() => setSmsAutomationModalVisible(true)}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>SIM SMS Plan & Automations</Text>
                    <View
                      style={{
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        borderRadius: 6,
                        backgroundColor: smsQuota?.isPausedToday
                          ? 'rgba(245, 158, 11, 0.16)'
                          : smsAutomationActive
                            ? smsQuota?.isLow
                              ? 'rgba(245, 158, 11, 0.16)'
                              : 'rgba(16, 185, 129, 0.16)'
                            : isDarkMode
                              ? '#20232B'
                              : '#F1F5F9',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: '800',
                          color: smsQuota?.isPausedToday
                            ? '#D97706'
                            : smsAutomationActive
                              ? smsQuota?.isLow
                                ? '#D97706'
                                : '#10B981'
                              : isDarkMode
                                ? '#94A3B8'
                                : '#64748B',
                        }}
                      >
                        {smsQuota?.isPausedToday
                          ? 'PAUSED TODAY'
                          : smsAutomationActive && smsQuota
                            ? `${smsQuota.remaining}/${smsQuota.limit} LEFT`
                            : 'SETUP'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    {smsQuota
                      ? `${smsQuota.planName} • ${smsQuota.remaining} SMS remaining${smsQuota.isPausedToday ? ' (paused until tomorrow)' : ''}`
                      : "Auto-send SMS bills, low-stock alerts & Z-Reports using this phone's SIM card"}
                  </Text>
                </View>
                <ChevronRightIcon size={18} color={isDarkMode ? '#94A3B8' : Colors.muted} />
              </TouchableOpacity>

              {/* [DISABLED] Automatic WhatsApp backend linking replaced by Android SIM SMS
              <TouchableOpacity onPress={() => setWhatsappAutomationModalVisible(true)}>...</TouchableOpacity>
              */}

              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: isDarkMode ? '#20232B' : '#F1F5F9',
                }}
                onPress={() => {
                  setMessageTemplatesChannel('whatsapp');
                  setMessageTemplatesModalVisible(true);
                }}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Invoice Message Templates</Text>
                    <View
                      style={{
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        borderRadius: 6,
                        backgroundColor: templatesCustomized
                          ? 'rgba(16, 185, 129, 0.16)'
                          : isDarkMode
                            ? '#20232B'
                            : '#F1F5F9',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: '800',
                          color: templatesCustomized
                            ? '#10B981'
                            : isDarkMode
                              ? '#94A3B8'
                              : '#64748B',
                        }}
                      >
                        {templatesCustomized ? 'CUSTOMIZED' : 'DEFAULT'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    Edit WhatsApp, SIM SMS & payment reminder invoice messages sent to customers
                  </Text>
                </View>
                <ChevronRightIcon size={18} color={isDarkMode ? '#94A3B8' : Colors.muted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}
                onPress={() => setCustomerDirectoryModalVisible(true)}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Customer Phone Directory</Text>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    View saved customer contacts, total purchase value & export festival broadcast list
                  </Text>
                </View>
                <ChevronRightIcon size={18} color={isDarkMode ? '#94A3B8' : Colors.muted} />
              </TouchableOpacity>
            </View>

            {/* Section: Day-End Closing Hisab (Z-Report) */}
            <View style={[styles.profileCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={[styles.settingsSectionHeader, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ReceiptIcon size={18} color="#D97706" />
                  <Text style={[styles.settingsSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>Day-End Closing Hisab (Z-Report)</Text>
                </View>
              </View>

              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}
                onPress={() => setDayEndClosingModalVisible(true)}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Close Register & Daily Hisab</Text>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    Count drawer cash, reconcile daily UPI, lock today's register & send PDF to Owner's WhatsApp
                  </Text>
                </View>
                <ChevronRightIcon size={18} color={isDarkMode ? '#94A3B8' : Colors.muted} />
              </TouchableOpacity>
            </View>

            {/* Section 3: Cloud Sync & Diagnostics */}
            <View style={[styles.profileCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
              <View style={[styles.settingsSectionHeader, { justifyContent: 'space-between' }, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <DatabaseIcon size={18} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                  <Text style={[styles.settingsSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>Cloud Sync & Diagnostics</Text>
                </View>
                <TouchableOpacity
                  style={[styles.profileRefreshBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}
                  onPress={() => {
                    refreshAllData();
                  }}
                  activeOpacity={0.7}
                >
                  <RefreshIcon size={14} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                </TouchableOpacity>
              </View>

              <View style={[styles.settingsFieldRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <Text style={[styles.settingsFieldLabel, isDarkMode && { color: '#94A3B8' }]}>Database Provider</Text>
                <View style={[styles.cloudBadge, isDarkMode && { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                  <View style={styles.greenDot} />
                  <Text style={[styles.cloudBadgeText, isDarkMode && { color: '#34D399' }]}>Supabase PostgreSQL (Live)</Text>
                </View>
              </View>

              <View style={[styles.settingsFieldRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <Text style={[styles.settingsFieldLabel, isDarkMode && { color: '#94A3B8' }]}>Realtime Synchronization</Text>
                <Text style={[styles.settingsFieldValue, isDarkMode && { color: '#FFFFFF' }]}>Active (Postgres Pub/Sub)</Text>
              </View>

              <View style={[styles.settingToggleRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <View style={styles.settingToggleContent}>
                  <Text style={[styles.settingToggleLabel, isDarkMode && { color: '#FFFFFF' }]}>Offline Cache Fallback</Text>
                  <Text style={[styles.settingToggleSub, isDarkMode && { color: '#94A3B8' }]}>
                    Retain catalog & offline pending sales if internet disconnects
                  </Text>
                </View>
                <Switch
                  value={offlineSyncEnabled}
                  onValueChange={(val) => {
                    setOfflineSyncEnabled(val);
                    updateAppSetting('offlineSync', val);
                  }}
                  trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.settingsFieldRow, isDarkMode && { borderBottomColor: '#20232B' }]}>
                <Text style={[styles.settingsFieldLabel, isDarkMode && { color: '#94A3B8' }]}>App Version</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.settingsFieldValue, { fontWeight: '700' }, isDarkMode && { color: '#FFFFFF' }]}>v1.0.12 (Build 25)</Text>
                  <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#15803D' }}>LATEST</Text>
                  </View>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.syncActionBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2E3544' }]}
                onPress={() => {
                  refreshAllData();
                }}
                activeOpacity={0.8}
              >
                <RefreshIcon size={14} color={isDarkMode ? '#FFFFFF' : Colors.black} />
                <Text style={[styles.syncActionBtnText, isDarkMode && { color: '#FFFFFF' }]}>Clear Local Cache & Force Sync</Text>
              </TouchableOpacity>
            </View>

            {/* Section 4: Terminal Session Action */}
            <View style={[styles.profileActionsRow, { marginTop: 4, marginBottom: 20 }, isDarkMode && { borderTopColor: '#20232B' }]}>
              <TouchableOpacity
                style={[styles.profileRoleBtn, { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }]}
                onPress={handleLogout}
              >
                <Text style={[styles.profileRoleBtnText, { color: '#DC2626' }]}>
                  Sign Out & Clear Session
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {/* ===================== SUB-SCREEN: DELETED ORDERS (RECYCLE BIN) ===================== */}
        {activeTab === 'DELETED_ORDERS' && (
          <ScrollView
            style={[styles.profileContainer, { backgroundColor: theme.background }]}
            contentContainerStyle={[
              { paddingBottom: 60 },
              isWide && { width: '100%', maxWidth: 880, alignSelf: 'center', paddingTop: 12 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.settingsHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <TouchableOpacity
                    onPress={handleGoBack}
                    style={[
                      styles.settingsBackBtn,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                      WebInteractiveStyle,
                    ]}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel="Back to Profile"
                  >
                    <ArrowLeftIcon size={18} color={theme.textPrimary} strokeWidth={2.4} />
                  </TouchableOpacity>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.settingsHeaderTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                      Deleted Orders
                    </Text>
                  </View>
                </View>
                <View style={[styles.deletedBadge, deletedOrders.length > 0 ? styles.deletedBadgeActive : styles.deletedBadgeEmpty]}>
                  <Text style={[styles.deletedBadgeText, deletedOrders.length > 0 ? styles.deletedBadgeTextActive : styles.deletedBadgeTextEmpty, TabularNumsStyle]}>
                    {deletedOrders.length} {deletedOrders.length === 1 ? 'Order' : 'Orders'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.settingsHeaderSub, { color: theme.textMuted }]}>
                All deleted invoices preserved in Recycle Bin. Restore any order to bring it back to sales.
              </Text>
            </View>

            <SearchField
              value={deletedOrdersSearch}
              onChangeText={setDeletedOrdersSearch}
              placeholder="Search deleted invoice #, item, or mode..."
              isDarkMode={isDarkMode}
              style={{ marginBottom: 14 }}
            />

            {filteredDeletedOrders.length === 0 ? (
              <EmptyState
                isDarkMode={isDarkMode}
                icon={<TrashIcon size={26} color={theme.textMuted} />}
                title={deletedOrders.length === 0 ? 'Recycle bin is clean' : 'No matching deleted orders'}
                subtitle={
                  deletedOrders.length === 0
                    ? 'Any completed invoice deleted from Analyser or Invoices will appear here for instant restoration.'
                    : `No deleted orders match "${deletedOrdersSearch}".`
                }
                actionLabel={deletedOrdersSearch.trim() ? 'Clear Search' : 'Back to Profile'}
                onAction={() => {
                  if (deletedOrdersSearch.trim()) {
                    setDeletedOrdersSearch('');
                  } else {
                    handleGoBack();
                  }
                }}
              />
            ) : (
              <View style={[styles.profileCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                {filteredDeletedOrders.map(renderDeletedOrderRow)}
              </View>
            )}
          </ScrollView>
        )}
      </View>
    </SafeAreaView>

    {/* Responsive Bottom Navigation Bar (Mobile & Tablet only; Desktop uses Left Sidebar Rail) */}
    {!isDesktop && (
      <View style={[styles.navBar, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
        {navItems.map((item) => {
          const active = activeTab === item.key || (item.key === 'PROFILE' && activeTab === 'DELETED_ORDERS');
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.navItem, WebInteractiveStyle]}
              onPress={() => setActiveTab(item.key)}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={item.label}
            >
              <View style={styles.navIconWrapper}>
                {item.renderIcon(active)}
                {item.badge ? (
                  <View style={[styles.holdBadge, { backgroundColor: theme.primary }]}>
                    <Text style={[styles.holdBadgeText, { color: theme.primaryText }, TabularNumsStyle]}>
                      {item.badge}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                style={[
                  styles.navLabel,
                  { color: active ? theme.textPrimary : theme.textSubtle },
                  active && { fontWeight: '800' },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    )}

      {/* ===================== MEANINGFUL STORE NOTIFICATIONS MODAL ===================== */}
      <Modal visible={notificationModalVisible} animationType="slide" transparent onRequestClose={() => setNotificationModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.notificationCard, { maxHeight: '85%' }, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
            <View style={styles.dialogHeader}>
              <View style={styles.dialogHeaderLeft}>
                <BellIcon size={18} color={Colors.black} />
                <Text style={[styles.dialogTitle, isDarkMode && { color: '#FFFFFF' }]}>Store Notifications</Text>
                {actionableNotificationCount > 0 && (
                  <View style={{ backgroundColor: '#FEE2E2', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#DC2626' }}>
                      {actionableNotificationCount} NEW
                    </Text>
                  </View>
                )}
              </View>
              <TouchableOpacity onPress={() => setNotificationModalVisible(false)}>
                <CloseIcon size={20} color={Colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.notifScroll} showsVerticalScrollIndicator={false}>
              {/* Section 1: Low Stock Alerts */}
              {lowStockProducts.length > 0 && (
                <View style={{ marginBottom: 16 }}>
                  <Text style={[styles.notifSectionTitle, { color: '#DC2626', marginBottom: 8 }]}>
                    ⚠️ Low Stock Items ({lowStockProducts.length})
                  </Text>
                  {lowStockProducts.map((p) => {
                    const isSoldOut = p.currentStock <= 0;
                    return (
                      <View
                        key={p.id}
                        style={[
                          styles.notifItem,
                          {
                            borderColor: isDarkMode
                              ? (isSoldOut ? '#5C1D1D' : '#5C3E1D')
                              : (isSoldOut ? '#FECACA' : '#FED7AA'),
                            backgroundColor: isDarkMode
                              ? (isSoldOut ? '#2D1515' : '#2D2215')
                              : (isSoldOut ? '#FEF2F2' : '#FFFBEB'),
                          },
                        ]}
                      >
                        <View style={styles.notifItemTop}>
                          <Text
                            style={[
                              styles.notifAmount,
                              {
                                fontSize: 13.5,
                                color: isDarkMode
                                  ? (isSoldOut ? '#FCA5A5' : '#FDBA74')
                                  : (isSoldOut ? '#B91C1C' : '#C2410C'),
                              },
                            ]}
                          >
                            {p.name}
                          </Text>
                          <View
                            style={[
                              styles.notifTag,
                              {
                                backgroundColor: isDarkMode
                                  ? (isSoldOut ? '#451A1A' : '#452A1A')
                                  : (isSoldOut ? '#FEE2E2' : '#FFEDD5'),
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.notifTagText,
                                {
                                  color: isDarkMode
                                    ? (isSoldOut ? '#FCA5A5' : '#FDBA74')
                                    : (isSoldOut ? '#B91C1C' : '#9A3412'),
                                  fontWeight: '800',
                                },
                              ]}
                            >
                              {isSoldOut ? 'OUT OF STOCK' : `${p.currentStock} ${p.unit.toLowerCase()} left`}
                            </Text>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                          <Text style={{ fontSize: 11, color: isDarkMode ? '#94A3B8' : '#64748B' }}>
                            Category: {p.category} • Min: {p.lowStockThreshold}
                          </Text>
                          <TouchableOpacity
                            onPress={() => {
                              setNotificationModalVisible(false);
                              setSelectedProductToRestock(p);
                              setRestockModalVisible(true);
                            }}
                            style={{ backgroundColor: isDarkMode ? '#FFFFFF' : '#111827', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6 }}
                          >
                            <Text style={{ fontSize: 10, fontWeight: '700', color: isDarkMode ? '#0F1115' : '#FFFFFF' }}>+ Restock</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Section 2: Pending / On-Hold Orders */}
              {pendingHoldOrders.length > 0 && (
                <View style={{ marginBottom: 16 }}>
                  <Text style={[styles.notifSectionTitle, { color: '#D97706', marginBottom: 8 }]}>
                    ⏸️ Pending & Held Bills ({pendingHoldOrders.length})
                  </Text>
                  {pendingHoldOrders.map((ord) => (
                    <View key={ord.id} style={[styles.notifItem, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}>
                      <View style={styles.notifItemTop}>
                        <Text style={[styles.notifAmount, isDarkMode && { color: '#FFFFFF' }]}>Bill #{ord.orderNumber}</Text>
                        <View style={[styles.notifTag, { backgroundColor: isDarkMode ? '#3B2912' : '#FEF3C7' }]}>
                          <Text style={[styles.notifTagText, { color: isDarkMode ? '#FBBF24' : '#B45309' }]}>
                            {ord.paymentStatus}
                          </Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: isDarkMode ? '#FFFFFF' : Colors.black }}>
                          ₹{ord.totalAmount.toFixed(2)} • {ord.items.length} items
                        </Text>
                        <TouchableOpacity
                          onPress={() => {
                            setNotificationModalVisible(false);
                            handleOpenQrAgain(ord);
                          }}
                          style={{ backgroundColor: isDarkMode ? '#FFFFFF' : '#111827', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6 }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '700', color: isDarkMode ? '#0F1115' : '#FFFFFF' }}>Open QR</Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={[styles.notifTime, isDarkMode && { color: '#94A3B8' }]}>
                        Held at {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Section 3: Recent Confirmed Payments */}
              <View style={{ marginBottom: 8 }}>
                <Text style={[styles.notifSectionTitle, isDarkMode && { color: '#FFFFFF' }]}>
                  💰 Recent Confirmed Payments ({paymentLogs.length})
                </Text>
                {paymentLogs.length === 0 ? (
                  <View style={styles.emptyNotifs}>
                    <Text style={[styles.emptyNotifText, isDarkMode && { color: '#94A3B8' }]}>No recent payments received yet.</Text>
                  </View>
                ) : (
                  paymentLogs.slice(0, 8).map((log) => (
                    <View key={log.id} style={[styles.notifItem, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}>
                      <View style={styles.notifItemTop}>
                        <Text style={[styles.notifAmount, { color: '#10B981' }]}>+₹{log.amount.toFixed(2)}</Text>
                        <View style={[styles.notifTag, log.isMatched ? styles.notifTagOk : styles.notifTagPending, isDarkMode && { backgroundColor: log.isMatched ? '#14291F' : '#3B2912' }]}>
                          <Text style={[styles.notifTagText, log.isMatched ? styles.textOk : styles.textLow, isDarkMode && { color: log.isMatched ? '#34D399' : '#FBBF24' }]}>
                            {log.isMatched ? 'VERIFIED' : 'RECEIVED'}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.notifSender, isDarkMode && { color: '#CBD5E1' }]}>
                        {log.senderName || log.receiverUpi || 'UPI Payment'} • UTR: {log.utr || 'N/A'}
                      </Text>
                      <Text style={[styles.notifTime, isDarkMode && { color: '#94A3B8' }]}>
                        {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </View>
                  ))
                )}
              </View>

              {/* All Clear state if no low stock and no pending orders */}
              {actionableNotificationCount === 0 && (
                <View style={[{ backgroundColor: isDarkMode ? '#14291F' : '#F0FDF4', borderRadius: 12, padding: 12, alignItems: 'center', marginTop: 4, marginBottom: 8 }]}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: isDarkMode ? '#34D399' : '#166534' }}>
                    ✨ Stock levels healthy & all bills settled!
                  </Text>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.notifCloseBtn, isDarkMode && { backgroundColor: '#20232B' }]}
              onPress={() => setNotificationModalVisible(false)}
            >
              <Text style={[styles.notifCloseText, isDarkMode && { color: '#FFFFFF' }]}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ===================== FAB QUICK ACTION SHEET MODAL ===================== */}
      <Modal visible={fabMenuVisible} animationType="fade" transparent onRequestClose={() => setFabMenuVisible(false)}>
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setFabMenuVisible(false)}
        >
          <View style={[styles.fabMenuCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
            <Text style={[styles.fabMenuHeading, isDarkMode && { color: '#94A3B8' }]}>Quick Actions</Text>

            <TouchableOpacity
              style={styles.fabMenuItem}
              onPress={() => {
                setFabMenuVisible(false);
                setActiveTab('POS');
              }}
            >
              <View style={[styles.fabMenuIcon, isDarkMode && { backgroundColor: '#20232B' }]}>
                <ShoppingBagIcon size={18} color={Colors.goldTextDark} />
              </View>
              <View>
                <Text style={[styles.fabMenuTitle, isDarkMode && { color: '#FFFFFF' }]}>Start New Sale</Text>
                <Text style={[styles.fabMenuSub, isDarkMode && { color: '#94A3B8' }]}>Add items and charge via Dynamic UPI QR</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.fabMenuItem}
              onPress={() => {
                setFabMenuVisible(false);
                handleOpenNewProduct();
              }}
            >
              <View style={[styles.fabMenuIcon, isDarkMode && { backgroundColor: '#20232B' }]}>
                <IsometricCubeIcon size={18} color={Colors.goldTextDark} />
              </View>
              <View>
                <Text style={[styles.fabMenuTitle, isDarkMode && { color: '#FFFFFF' }]}>Add New Product</Text>
                <Text style={[styles.fabMenuSub, isDarkMode && { color: '#94A3B8' }]}>Register new SKU into inventory catalog</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.fabMenuItem}
              onPress={() => {
                setFabMenuVisible(false);
                if (products.length > 0) {
                  setSelectedProductToRestock(products[0]);
                  setRestockModalVisible(true);
                }
              }}
            >
              <View style={[styles.fabMenuIcon, isDarkMode && { backgroundColor: '#20232B' }]}>
                <RefreshIcon size={18} color={Colors.goldTextDark} />
              </View>
              <View>
                <Text style={[styles.fabMenuTitle, isDarkMode && { color: '#FFFFFF' }]}>Restock Inventory</Text>
                <Text style={[styles.fabMenuSub, isDarkMode && { color: '#94A3B8' }]}>Replenish opening stock levels</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.fabMenuItem}
              onPress={() => {
                setFabMenuVisible(false);
                setActiveTab('SETTINGS');
              }}
            >
              <View style={[styles.fabMenuIcon, isDarkMode && { backgroundColor: '#20232B' }]}>
                <ZapIcon size={18} color={Colors.goldTextDark} />
              </View>
              <View>
                <Text style={[styles.fabMenuTitle, isDarkMode && { color: '#FFFFFF' }]}>Test Sync & UPI Routing</Text>
                <Text style={[styles.fabMenuSub, isDarkMode && { color: '#94A3B8' }]}>Simulate incoming bank notifications</Text>
              </View>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ===================== CART REVIEW SHEET MODAL ===================== */}
      <CartSheetModal
        visible={cartSheetVisible}
        isDarkMode={isDarkMode}
        cart={cart}
        cartName={parkedCarts.find((c) => c.id === activeCartId)?.name}
        discount={discount}
        discountType={discountType}
        onSetDiscount={setDiscount}
        onSetDiscountType={setDiscountType}
        onAddToCart={addToCart}
        onRemoveFromCart={removeFromCart}
        onUpdateQuantity={updateCartQuantity}
        onOpenManualQuantity={(prod) => {
          setCartSheetVisible(false);
          const existing = cart.find((c) => c.product.id === prod.id);
          setManualQtyProduct({ product: prod, quantity: existing ? existing.quantity : 0 });
        }}
        onClearCart={clearCart}
        onClose={() => setCartSheetVisible(false)}
        onProceedToCheckout={() => {
          setCartSheetVisible(false);
          setCheckoutModalVisible(true);
        }}
        onParkCart={handleParkCurrentCart}
        isGstStore={isGstStore}
        storeGstin={organization?.gstNumber}
        storeState={organization?.address || organization?.state}
        customerGst={activeCartGst}
        customerTradeName={activeCartTradeName}
        customerAddress={activeCartAddress}
        customerName={activeCartCustomerName}
        customerPhone={activeCartCustomerPhone}
        onSetCustomerGst={handleSetCustomerGst}
        onSetCustomerPhone={handleSetCustomerPhone}
      />

      {/* ===================== PARKED CARTS & MULTI-CUSTOMER TABS MODAL ===================== */}
      <ParkedCartsModal
        visible={parkedCartsModalVisible}
        isDarkMode={isDarkMode}
        carts={parkedCarts}
        activeCartId={activeCartId}
        onSelectCart={handleSwitchCart}
        onAddNewCart={handleCreateNewCart}
        onDeleteCart={handleDeleteParkedCart}
        onRenameCart={handleRenameParkedCart}
        onQuickCheckoutParkedCart={(cartId) => {
          handleSwitchCart(cartId);
          setCartSheetVisible(true);
        }}
        onClose={() => setParkedCartsModalVisible(false)}
      />

      {/* ===================== MANUAL QUANTITY MODAL ===================== */}
      <ManualQuantityModal
        visible={manualQtyProduct !== null}
        product={manualQtyProduct?.product || null}
        initialQuantity={manualQtyProduct?.quantity || 0}
        initialUnitPrice={manualQtyProduct?.initialUnitPrice}
        isModal={true}
        isDarkMode={isDarkMode}
        onClose={() => setManualQtyProduct(null)}
        onConfirm={(prod, qty, customUnitPrice, updateCatalogPrice) => {
          updateCartQuantity(prod, qty, customUnitPrice);
          if (updateCatalogPrice && customUnitPrice !== undefined && organization?.id) {
            SupabaseData.updateProduct(prod.id, { sellingPrice: customUnitPrice }).catch(() => {});
            setProducts((prev) =>
              prev.map((p) => (p.id === prod.id ? { ...p, sellingPrice: customUnitPrice } : p))
            );
            showToast({
              id: Date.now().toString(),
              type: 'SUCCESS',
              title: 'Catalog Price Updated',
              message: `${prod.name} base price updated to ₹${customUnitPrice}.`,
            });
          }
          setManualQtyProduct(null);
        }}
      />

      {/* ===================== CHECKOUT & TENDER MODAL ===================== */}
      <CheckoutModal
        visible={checkoutModalVisible}
        isDarkMode={isDarkMode}
        grandTotal={grandTotal}
        cart={cart}
        subtotal={subtotal}
        taxAmount={taxAmount}
        discountVal={discountVal}
        discount={discount}
        discountType={discountType}
        organization={organization}
        cartName={parkedCarts.find((c) => c.id === activeCartId)?.name}
        customerAddress={activeCartAddress}
        paymentMode={paymentMode}
        onSetPaymentMode={setPaymentMode}
        splitCashAmount={splitCashAmount}
        onSetSplitCashAmount={setSplitCashAmount}
        upiAccounts={upiAccounts}
        selectedUpiId={selectedUpiId}
        onSelectUpiId={setSelectedUpiId}
        isProcessing={isProcessingOrder}
        onConfirmPayment={handleConfirmOrder}
        onClose={() => setCheckoutModalVisible(false)}
        isGstStore={isGstStore}
        customerGst={activeCartGst}
        customerTradeName={activeCartTradeName}
        customerName={activeCartCustomerName}
        customerPhone={activeCartCustomerPhone}
        onSetCustomerPhone={handleSetCustomerPhone}
      />

      {/* ===================== DYNAMIC UPI QR SHEET (FINTECH RECEIPT STYLE) ===================== */}
      <DynamicQrSheet
        visible={qrSheetVisible}
        isDarkMode={isDarkMode}
        order={currentOrder}
        qrData={qrCodeData}
        selectedUpi={selectedUpiAccount}
        onPutOnHold={handleParkCurrentOrderOnHold}
        onOpenWhatsApp={(order) => {
          setWhatsAppOrder(order);
          setWhatsAppModalVisible(true);
        }}
        onOpenThermalPrint={(order) => {
          setThermalReceiptOrder(order);
          setThermalReceiptModalVisible(true);
        }}
        onManualPaid={async (orderId, orderNum) => {
          try {
            await SupabaseData.manualVerifyPayment(orderId);
            const verifiedOrder = currentOrder ? { ...currentOrder, paymentStatus: 'PAID' as const } : null;
            setQrSheetVisible(false);
            setCurrentOrder(null);
            setQrCodeData(null);
            setCart([]);
            showToast({
              id: Date.now().toString(),
              type: 'SUCCESS',
              title: 'UPI Payment Confirmed',
              message: `Invoice #${orderNum} marked as PAID via UPI.`,
            });
            await refreshAllData();
            if (autoPrintReceipt && verifiedOrder) {
              ThermalPrinterService.printOrder(verifiedOrder, organization, receiptPaperWidth);
            }
            if (verifiedOrder) {
              const autoRes = await SmsAutomationService.tryAutoSendInvoice(verifiedOrder, organization);
              if (autoRes.sent) {
                if (verifiedOrder.customerPhone) {
                  WhatsAppService.saveCustomer(
                    verifiedOrder.customerPhone,
                    verifiedOrder.totalAmount,
                    verifiedOrder.orderNumber,
                    verifiedOrder.customerName || verifiedOrder.customerTradeName,
                    verifiedOrder.customerGst,
                    verifiedOrder.customerTradeName,
                    verifiedOrder.customerAddress
                  ).catch(() => {});
                }
                showToast({
                  id: Date.now().toString(),
                  type: 'SUCCESS',
                  title: 'SMS Invoice Auto-Sent',
                  message: `Bill #${orderNum} sent automatically via SIM SMS.`,
                  duration: 3000,
                });
                promptLowSmsIfNeeded(autoRes.quota);
              } else {
                setWhatsAppOrder(verifiedOrder);
                setWhatsAppModalVisible(true);
              }
            }
          } catch (err: any) {
            showToast({
              id: Date.now().toString(),
              type: 'WARNING',
              title: 'Verification Failed',
              message: err?.message || 'Could not verify payment.',
            });
          }
        }}
        onCancelOrder={async (orderId) => {
          try {
            const res = await SupabaseData.cancelOrder(orderId);
            setQrSheetVisible(false);
            setCurrentOrder(null);
            setQrCodeData(null);
            const restoredCount = res.restoredItems.reduce((acc, it) => acc + it.quantity, 0);
            showToast({
              id: Date.now().toString(),
              type: 'INFO',
              title: 'Order Cancelled',
              message: `Invoice #${res.order?.orderNumber || ''} cancelled. Restored ${restoredCount} units to stock.`,
            });
            await refreshAllData();
          } catch (err: any) {
            showToast({
              id: Date.now().toString(),
              type: 'WARNING',
              title: 'Error Cancelling Order',
              message: err.message || 'Could not cancel order.',
            });
          }
        }}
        onClose={() => {
          setQrSheetVisible(false);
          setCurrentOrder(null);
          setQrCodeData(null);
        }}
      />

      {/* ===================== RESTOCK MODAL ===================== */}
      <Modal visible={restockModalVisible} animationType="fade" transparent onRequestClose={() => setRestockModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
            <Text style={[styles.dialogTitle, isDarkMode && { color: '#FFFFFF' }]}>Restock Inventory</Text>
            <Text style={[styles.dialogSub, isDarkMode && { color: '#94A3B8' }]}>{selectedProductToRestock?.name}</Text>

            <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Quantity to Add:</Text>
            <TextInput
              style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
              value={restockQty}
              onChangeText={setRestockQty}
              keyboardType="numeric"
            />

            <View style={styles.dialogButtons}>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}
                onPress={() => setRestockModalVisible(false)}
              >
                <Text style={[styles.dialogCancelText, isDarkMode && { color: '#94A3B8' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogSubmitBtn, isDarkMode && { backgroundColor: '#FFFFFF' }]}
                onPress={handleRestockSubmit}
              >
                <Text style={[styles.dialogSubmitText, isDarkMode && { color: '#0F1115' }]}>Confirm Restock</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================== RESTOCK REMINDER & SUPPLIER ORDER MODAL ===================== */}
      <RestockReminderModal
        visible={restockReminderVisible}
        products={products}
        organization={organization}
        isDarkMode={isDarkMode}
        onClose={() => setRestockReminderVisible(false)}
        onRestockProduct={async (prod, qty) => {
          await SupabaseData.restockProduct(prod.id, qty, organization?.id || '');
          await loadProducts();
        }}
        onBatchRestock={async (items) => {
          for (const item of items) {
            await SupabaseData.restockProduct(item.product.id, item.quantity, organization?.id || '');
          }
          await loadProducts();
          showToast({
            id: Date.now().toString(),
            type: 'SUCCESS',
            title: 'Batch Restock Complete',
            message: `Restocked ${items.length} products to target inventory levels.`,
          });
        }}
      />

      {/* ===================== NEW PRODUCT MODAL ===================== */}
      <Modal
        visible={newProductModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (newProdScannerActive) {
            setNewProdScannerActive(false);
          } else if (newProdCatDropdownVisible) {
            setNewProdCatDropdownVisible(false);
          } else if (newProdGstDropdownVisible) {
            setNewProdGstDropdownVisible(false);
          } else {
            closeNewProductModal();
          }
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={[styles.formCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
            <View style={styles.formHeader}>
              <Text style={[styles.formTitle, isDarkMode && { color: '#FFFFFF' }]}>Add Product to Catalog</Text>
              <TouchableOpacity onPress={() => {
                setNewProductModalVisible(false);
                setNewProdImage(null);
                setNewProdCategory('');
                setNewProdIsNewCategory(false);
                setNewProdCustomCategory('');
                setNewProdCatDropdownVisible(false);
                setNewProdScannerActive(false);
              }}>
                <CloseIcon size={20} color={Colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.formBody}
              contentContainerStyle={styles.formBodyContent}
              keyboardShouldPersistTaps="handled"
              bounces={false}
            >
              {(newProdCatDropdownVisible || newProdGstDropdownVisible) && (
                <TouchableOpacity
                  style={[StyleSheet.absoluteFillObject, { zIndex: 70 }]}
                  onPress={() => {
                    setNewProdCatDropdownVisible(false);
                    setNewProdGstDropdownVisible(false);
                  }}
                  activeOpacity={1}
                />
              )}
              {/* Product Image Selection */}
              <View style={styles.imagePickerCard}>
                {newProdImage ? (
                  <View style={[styles.imagePreviewWrapper, isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' }]}>
                    <Image source={{ uri: newProdImage }} style={styles.imagePreviewThumb} />
                    <View style={styles.imageActionBtnsCol}>
                      <TouchableOpacity
                        style={[styles.imageChangeBtn, isDarkMode && { backgroundColor: '#202430', borderColor: '#333D50' }]}
                        onPress={handlePickImageForNewProduct}
                        activeOpacity={0.8}
                      >
                        <CameraIcon size={14} color={isDarkMode ? '#FFFFFF' : Colors.black} strokeWidth={2.2} />
                        <Text style={[styles.imageChangeBtnText, isDarkMode && { color: '#FFFFFF' }]}>Change Photo</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.imageRemoveBtn}
                        onPress={() => setNewProdImage(null)}
                        activeOpacity={0.8}
                      >
                        <TrashIcon size={13} color="#EF4444" strokeWidth={2.2} />
                        <Text style={styles.imageRemoveBtnText}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.imageUploadPlaceholder, isDarkMode && { backgroundColor: '#13161F', borderColor: '#262D3D' }]}
                    onPress={handlePickImageForNewProduct}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.imageUploadIconCircle, isDarkMode && { backgroundColor: '#1E2330' }]}>
                      <CameraIcon size={20} color={isDarkMode ? '#94A3B8' : '#64748B'} strokeWidth={2} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.imageUploadTitle, isDarkMode && { color: '#F1F5F9' }]}>Product Photo (Optional)</Text>
                      <Text style={[styles.imageUploadSub, isDarkMode && { color: '#94A3B8' }]}>Camera or Gallery</Text>
                    </View>
                    <View style={[styles.imageUploadPlusPill, isDarkMode && { backgroundColor: '#1E293B', borderColor: '#334155' }]}>
                      <Text style={[styles.imageUploadPlusPillText, isDarkMode && { color: '#38BDF8' }]}>+ Add</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Product Name *</Text>
              <TextInput
                style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                placeholder="e.g. Basmati Rice 25 kg"
                placeholderTextColor={Colors.muted}
                value={newProdName}
                onChangeText={setNewProdName}
              />

              {/* Category Selection with Floating Dropdown (Zero Layout Shift) */}
              <View style={{ position: 'relative', zIndex: 100, marginBottom: 12 }}>
                <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Category *</Text>
                <TouchableOpacity
                  style={[
                    styles.formDropdownBtn,
                    { marginBottom: 0 },
                    isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' },
                    newProdCatDropdownVisible && { borderColor: isDarkMode ? '#FFFFFF' : '#000000', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
                  ]}
                  onPress={() => {
                    setNewProdCatDropdownVisible(!newProdCatDropdownVisible);
                    setNewProdGstDropdownVisible(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.formDropdownBtnText,
                      isDarkMode && { color: '#FFFFFF' },
                      !newProdCategory && { color: isDarkMode ? '#94A3B8' : Colors.muted },
                    ]}
                    numberOfLines={1}
                  >
                    {newProdCategory || 'Select Category'}
                  </Text>
                  <ChevronDownIcon size={16} color={isDarkMode ? '#94A3B8' : Colors.muted} strokeWidth={2.2} />
                </TouchableOpacity>

                {newProdCatDropdownVisible && (
                  <View
                    style={[
                      styles.floatingDropdownMenu,
                      isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' },
                    ]}
                  >
                    <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                      <TouchableOpacity
                        style={[
                          styles.dropdownMenuItem,
                          !newProdCategory && styles.dropdownMenuItemActive,
                          isDarkMode && !newProdCategory && { backgroundColor: '#1E2433' },
                        ]}
                        onPress={() => {
                          setNewProdCategory('');
                          setNewProdCatDropdownVisible(false);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.dropdownMenuItemText,
                            !newProdCategory && styles.dropdownMenuItemTextActive,
                            isDarkMode && { color: !newProdCategory ? '#FFFFFF' : '#CBD5E1' },
                          ]}
                        >
                          Select Category
                        </Text>
                        {!newProdCategory && <CheckCircleIcon size={18} color="#10B981" />}
                      </TouchableOpacity>

                      {existingCategories.map((cat) => {
                        const isSelected = newProdCategory === cat;
                        return (
                          <TouchableOpacity
                            key={cat}
                            style={[
                              styles.dropdownMenuItem,
                              isSelected && styles.dropdownMenuItemActive,
                              isDarkMode && isSelected && { backgroundColor: '#1E2433' },
                            ]}
                            onPress={() => {
                              setNewProdCategory(cat);
                              setNewProdCustomCategory('');
                              setNewProdCatDropdownVisible(false);
                            }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.dropdownMenuItemText,
                                isSelected && styles.dropdownMenuItemTextActive,
                                isDarkMode && { color: isSelected ? '#FFFFFF' : '#CBD5E1' },
                              ]}
                            >
                              {cat}
                            </Text>
                            {isSelected && <CheckCircleIcon size={18} color="#10B981" />}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
              </View>

              {/* Or Add Category Input - Stays Fixed Without Shifting */}
              <View style={{ marginBottom: 12 }}>
                <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Or Add Category</Text>
                <TextInput
                  style={[
                    styles.fieldInput,
                    { marginBottom: 0 },
                    isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544', color: '#FFFFFF' },
                    newProdCustomCategory.trim().length > 0 && { borderColor: '#93C5FD', backgroundColor: isDarkMode ? '#1E293B' : '#EFF6FF' },
                  ]}
                  placeholder="Enter new category name..."
                  placeholderTextColor={Colors.muted}
                  value={newProdCustomCategory}
                  onChangeText={(val) => {
                    setNewProdCustomCategory(val);
                    if (val.trim().length > 0) {
                      setNewProdCategory('');
                    }
                  }}
                />
              </View>

              <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Unit of Measurement</Text>
              <View style={styles.chipGrid}>
                {['PACK', 'PCS', 'KG', 'LTR', 'BOX', 'MTR'].map((u) => {
                  const isSel = newProdUnit === u;
                  return (
                    <TouchableOpacity
                      key={u}
                      style={[styles.chipItem, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }, isSel && (isDarkMode ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' } : styles.chipItemActive)]}
                      onPress={() => setNewProdUnit(u)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.chipText, isDarkMode && { color: '#94A3B8' }, isSel && (isDarkMode ? { color: '#0F1115' } : styles.chipTextActive)]}>{u}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.rowTwo}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Selling Price (₹) *</Text>
                  <TextInput
                    style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                    placeholder="250"
                    placeholderTextColor={Colors.muted}
                    value={newProdPrice}
                    onChangeText={setNewProdPrice}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Cost Price (₹) *</Text>
                  <TextInput
                    style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                    placeholder="210"
                    placeholderTextColor={Colors.muted}
                    value={newProdCost}
                    onChangeText={setNewProdCost}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {isGstStore ? (
                <View style={{ position: 'relative', zIndex: 90, marginBottom: 12 }}>
                  <View style={[styles.rowTwo, { marginBottom: 0 }]}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Opening Stock</Text>
                      <TextInput
                        style={[styles.fieldInput, { marginBottom: 0 }, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                        placeholder="20"
                        placeholderTextColor={Colors.muted}
                        value={newProdStock}
                        onChangeText={setNewProdStock}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>GST Category / Slab *</Text>
                      <TouchableOpacity
                        style={[
                          styles.formDropdownBtn,
                          { marginBottom: 0 },
                          isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' },
                          newProdGstDropdownVisible && { borderColor: isDarkMode ? '#FFFFFF' : '#000000', borderTopLeftRadius: 0, borderTopRightRadius: 0 },
                        ]}
                        onPress={() => {
                          setNewProdGstDropdownVisible(!newProdGstDropdownVisible);
                          setNewProdCatDropdownVisible(false);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.formDropdownBtnText,
                            isDarkMode && { color: '#FFFFFF' },
                            (!newProdTax && newProdTax !== '0') && { color: isDarkMode ? '#94A3B8' : Colors.muted },
                          ]}
                          numberOfLines={1}
                        >
                          {getGstSlabDisplay(newProdTax)}
                        </Text>
                        <ChevronDownIcon size={16} color={isDarkMode ? '#94A3B8' : Colors.muted} strokeWidth={2.2} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {newProdGstDropdownVisible && (
                    <View
                      style={[
                        styles.floatingDropdownMenuUpward,
                        isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' },
                      ]}
                    >
                      <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                        {GST_SLABS.map((slab) => {
                          const isSelected = !newProdIsCustomGst && parseFloat(newProdTax) === slab.rate;
                          return (
                            <TouchableOpacity
                              key={slab.rate.toString()}
                              style={[
                                styles.dropdownMenuItem,
                                isSelected && styles.dropdownMenuItemActive,
                                isDarkMode && isSelected && { backgroundColor: '#1E2433' },
                              ]}
                              onPress={() => {
                                setNewProdTax(slab.rate.toString());
                                setNewProdIsCustomGst(false);
                                setNewProdGstDropdownVisible(false);
                              }}
                              activeOpacity={0.7}
                            >
                              <View style={{ flex: 1 }}>
                                <Text
                                  style={[
                                    styles.dropdownMenuItemText,
                                    isSelected && styles.dropdownMenuItemTextActive,
                                    isDarkMode && { color: isSelected ? '#FFFFFF' : '#CBD5E1' },
                                  ]}
                                >
                                  {slab.label}
                                </Text>
                                <Text style={{ fontSize: 10.5, color: isDarkMode ? '#64748B' : '#94A3B8', marginTop: 1 }}>
                                  {slab.description}
                                </Text>
                              </View>
                              {isSelected && <CheckCircleIcon size={18} color="#10B981" />}
                            </TouchableOpacity>
                          );
                        })}

                        <TouchableOpacity
                          style={[
                            styles.dropdownMenuItem,
                            newProdIsCustomGst && styles.dropdownMenuItemActive,
                            { borderTopWidth: 1, borderTopColor: isDarkMode ? '#262D3D' : '#F1F5F9', marginTop: 4 },
                          ]}
                          onPress={() => {
                            setNewProdIsCustomGst(true);
                            setNewProdGstDropdownVisible(false);
                          }}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.dropdownMenuItemText,
                              { color: '#2563EB', fontWeight: '700' },
                            ]}
                          >
                            + Custom GST Rate...
                          </Text>
                          {newProdIsCustomGst && <CheckCircleIcon size={18} color="#2563EB" />}
                        </TouchableOpacity>
                      </ScrollView>
                    </View>
                  )}

                  {newProdIsCustomGst && (
                    <View style={{ marginBottom: 12 }}>
                      <Text style={[styles.fieldLabel, { color: '#2563EB' }]}>Enter Custom GST Rate (%) *</Text>
                      <TextInput
                        style={[styles.fieldInput, { borderColor: '#93C5FD', backgroundColor: isDarkMode ? '#1E293B' : '#EFF6FF' }]}
                        placeholder="e.g. 7.5"
                        placeholderTextColor={Colors.muted}
                        value={newProdTax}
                        onChangeText={setNewProdTax}
                        keyboardType="numeric"
                        autoFocus
                      />
                    </View>
                  )}
                </View>
              ) : (
                <View style={{ marginBottom: 2 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Opening Stock</Text>
                  <TextInput
                    style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                    placeholder="20"
                    placeholderTextColor={Colors.muted}
                    value={newProdStock}
                    onChangeText={setNewProdStock}
                    keyboardType="numeric"
                  />
                </View>
              )}

              <View style={styles.rowTwo}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Barcode (Optional)</Text>
                  <View style={styles.barcodeInputWrapper}>
                    <TextInput
                      style={[styles.fieldInput, { paddingRight: 40, marginBottom: 0 }, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                      placeholder="e.g. 890123..."
                      placeholderTextColor={Colors.muted}
                      value={newProdBarcode}
                      onChangeText={setNewProdBarcode}
                    />
                    <TouchableOpacity
                      style={[
                        styles.barcodeInnerScanBtn,
                        isDarkMode && { backgroundColor: '#1E293B', borderColor: '#334155' },
                      ]}
                      onPress={() => setNewProdScannerActive(true)}
                      activeOpacity={0.7}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <BarcodeIcon size={16} color={isDarkMode ? '#38BDF8' : '#2563EB'} strokeWidth={2.2} />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>SKU / Aisle</Text>
                  <TextInput
                    style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                    placeholder="e.g. SKU-101"
                    placeholderTextColor={Colors.muted}
                    value={newProdSku}
                    onChangeText={setNewProdSku}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.formSubmitBtn, isDarkMode && { backgroundColor: '#FFFFFF' }]}
                onPress={handleCreateProductSubmit}
              >
                <Text style={[styles.formSubmitBtnText, isDarkMode && { color: '#0F1115' }]}>Save Product to Inventory</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {newProdScannerActive && (
            <View style={[StyleSheet.absoluteFillObject, { zIndex: 9999, backgroundColor: '#0B0D13' }]}>
              <BarcodeScannerOverlay
                title="Scan Barcode for New Product"
                onClose={() => setNewProdScannerActive(false)}
                onBarcodeScanned={(code) => {
                  setNewProdBarcode(code);
                  setNewProdScannerActive(false);
                  showToast({
                    id: Date.now().toString(),
                    type: 'SUCCESS',
                    title: 'Barcode Captured',
                    message: `Code: ${code}`,
                  });
                }}
              />
            </View>
          )}
        </KeyboardAvoidingView>
      </Modal>

      {/* ===================== ADD UPI MODAL ===================== */}
      <Modal visible={addUpiModalVisible} animationType="slide" transparent onRequestClose={() => setAddUpiModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
            <View style={styles.formHeader}>
              <Text style={[styles.dialogTitle, isDarkMode && { color: '#FFFFFF' }]}>Add UPI Payment VPA</Text>
              <TouchableOpacity onPress={() => setAddUpiModalVisible(false)}>
                <CloseIcon size={20} color={Colors.muted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>UPI Address (VPA) *</Text>
            <TextInput
              style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
              placeholder="e.g. storename@okhdfcbank"
              placeholderTextColor={Colors.muted}
              value={newUpiId}
              onChangeText={setNewUpiId}
              autoCapitalize="none"
            />

            <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Settlement Bank Name</Text>
            <TextInput
              style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
              placeholder="HDFC Bank"
              placeholderTextColor={Colors.muted}
              value={newUpiBank}
              onChangeText={setNewUpiBank}
            />

            <View style={styles.dialogButtons}>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}
                onPress={() => setAddUpiModalVisible(false)}
              >
                <Text style={[styles.dialogCancelText, isDarkMode && { color: '#94A3B8' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogSubmitBtn, isDarkMode && { backgroundColor: '#FFFFFF' }]}
                onPress={handleAddUpiSubmit}
              >
                <Text style={[styles.dialogSubmitText, isDarkMode && { color: '#0F1115' }]}>Save UPI Account</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================== EDIT STOCK & PRODUCT DETAILS MODAL ===================== */}
      <Modal
        visible={editStockModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (editStockScannerActive) {
            setEditStockScannerActive(false);
          } else if (editStockCatDropdownVisible) {
            setEditStockCatDropdownVisible(false);
          } else if (editStockGstDropdownVisible) {
            setEditStockGstDropdownVisible(false);
          } else {
            closeEditStockModal();
          }
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={[styles.formCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
            <View style={styles.formHeader}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[styles.formTitle, isDarkMode && { color: '#FFFFFF' }]}>Edit Product & Stock</Text>
                <Text style={styles.dialogSub} numberOfLines={1}>{selectedProductToEdit?.name}</Text>
              </View>
              <TouchableOpacity onPress={() => { setEditStockModalVisible(false); setEditStockImage(null); }}>
                <CloseIcon size={20} color={Colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.formBody}
              contentContainerStyle={styles.formBodyContent}
              keyboardShouldPersistTaps="handled"
              bounces={false}
            >
              {(editStockCatDropdownVisible || editStockGstDropdownVisible) && (
                <TouchableOpacity
                  style={[StyleSheet.absoluteFillObject, { zIndex: 70 }]}
                  onPress={() => {
                    setEditStockCatDropdownVisible(false);
                    setEditStockGstDropdownVisible(false);
                  }}
                  activeOpacity={1}
                />
              )}
              {/* Product Image Selection */}
              <View style={styles.imagePickerCard}>
                {editStockImage ? (
                  <View style={[styles.imagePreviewWrapper, isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' }]}>
                    <Image source={{ uri: editStockImage }} style={styles.imagePreviewThumb} />
                    <View style={styles.imageActionBtnsCol}>
                      <TouchableOpacity
                        style={[styles.imageChangeBtn, isDarkMode && { backgroundColor: '#202430', borderColor: '#333D50' }]}
                        onPress={handlePickImageForEditStock}
                        activeOpacity={0.8}
                      >
                        <CameraIcon size={14} color={isDarkMode ? '#FFFFFF' : Colors.black} strokeWidth={2.2} />
                        <Text style={[styles.imageChangeBtnText, isDarkMode && { color: '#FFFFFF' }]}>Change Photo</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.imageRemoveBtn}
                        onPress={() => setEditStockImage(null)}
                        activeOpacity={0.8}
                      >
                        <TrashIcon size={13} color="#EF4444" strokeWidth={2.2} />
                        <Text style={styles.imageRemoveBtnText}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.imageUploadPlaceholder, isDarkMode && { backgroundColor: '#13161F', borderColor: '#262D3D' }]}
                    onPress={handlePickImageForEditStock}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.imageUploadIconCircle, isDarkMode && { backgroundColor: '#1E2330' }]}>
                      <CameraIcon size={20} color={isDarkMode ? '#94A3B8' : '#64748B'} strokeWidth={2} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.imageUploadTitle, isDarkMode && { color: '#F1F5F9' }]}>Product Photo (Optional)</Text>
                      <Text style={[styles.imageUploadSub, isDarkMode && { color: '#94A3B8' }]}>Camera or Gallery</Text>
                    </View>
                    <View style={[styles.imageUploadPlusPill, isDarkMode && { backgroundColor: '#1E293B', borderColor: '#334155' }]}>
                      <Text style={[styles.imageUploadPlusPillText, isDarkMode && { color: '#38BDF8' }]}>+ Add</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Product Name *</Text>
              <TextInput
                style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                value={editStockName}
                onChangeText={setEditStockName}
                placeholder="Product Name"
                placeholderTextColor={Colors.muted}
              />

              {/* Category Selection with Floating Dropdown (Zero Layout Shift) */}
              <View style={{ position: 'relative', zIndex: 100, marginBottom: 12 }}>
                <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Category *</Text>
                <TouchableOpacity
                  style={[
                    styles.formDropdownBtn,
                    { marginBottom: 0 },
                    isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' },
                    editStockCatDropdownVisible && { borderColor: isDarkMode ? '#FFFFFF' : '#000000', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
                  ]}
                  onPress={() => {
                    setEditStockCatDropdownVisible(!editStockCatDropdownVisible);
                    setEditStockGstDropdownVisible(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.formDropdownBtnText,
                      isDarkMode && { color: '#FFFFFF' },
                      !editStockCategory && { color: isDarkMode ? '#94A3B8' : Colors.muted },
                    ]}
                    numberOfLines={1}
                  >
                    {editStockCategory || 'Select Category'}
                  </Text>
                  <ChevronDownIcon size={16} color={isDarkMode ? '#94A3B8' : Colors.muted} strokeWidth={2.2} />
                </TouchableOpacity>

                {editStockCatDropdownVisible && (
                  <View
                    style={[
                      styles.floatingDropdownMenu,
                      isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' },
                    ]}
                  >
                    <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                      <TouchableOpacity
                        style={[
                          styles.dropdownMenuItem,
                          !editStockCategory && styles.dropdownMenuItemActive,
                          isDarkMode && !editStockCategory && { backgroundColor: '#1E2433' },
                        ]}
                        onPress={() => {
                          setEditStockCategory('');
                          setEditStockCatDropdownVisible(false);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.dropdownMenuItemText,
                            !editStockCategory && styles.dropdownMenuItemTextActive,
                            isDarkMode && { color: !editStockCategory ? '#FFFFFF' : '#CBD5E1' },
                          ]}
                        >
                          Select Category
                        </Text>
                        {!editStockCategory && <CheckCircleIcon size={18} color="#10B981" />}
                      </TouchableOpacity>

                      {existingCategories.map((cat) => {
                        const isSelected = editStockCategory === cat;
                        return (
                          <TouchableOpacity
                            key={cat}
                            style={[
                              styles.dropdownMenuItem,
                              isSelected && styles.dropdownMenuItemActive,
                              isDarkMode && isSelected && { backgroundColor: '#1E2433' },
                            ]}
                            onPress={() => {
                              setEditStockCategory(cat);
                              setEditStockCustomCategory('');
                              setEditStockCatDropdownVisible(false);
                            }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.dropdownMenuItemText,
                                isSelected && styles.dropdownMenuItemTextActive,
                                isDarkMode && { color: isSelected ? '#FFFFFF' : '#CBD5E1' },
                              ]}
                            >
                              {cat}
                            </Text>
                            {isSelected && <CheckCircleIcon size={18} color="#10B981" />}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
              </View>

              {/* Or Add Category Input - Stays Fixed Without Shifting */}
              <View style={{ marginBottom: 12 }}>
                <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Or Add Category</Text>
                <TextInput
                  style={[
                    styles.fieldInput,
                    { marginBottom: 0 },
                    isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544', color: '#FFFFFF' },
                    editStockCustomCategory.trim().length > 0 && { borderColor: '#93C5FD', backgroundColor: isDarkMode ? '#1E293B' : '#EFF6FF' },
                  ]}
                  placeholder="Enter new category name..."
                  placeholderTextColor={Colors.muted}
                  value={editStockCustomCategory}
                  onChangeText={(val) => {
                    setEditStockCustomCategory(val);
                    if (val.trim().length > 0) {
                      setEditStockCategory('');
                    }
                  }}
                />
              </View>

              <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Unit of Measurement</Text>
              <View style={styles.chipGrid}>
                {['PACK', 'PCS', 'KG', 'LTR', 'BOX', 'MTR'].map((u) => {
                  const isSel = editStockUnit === u;
                  return (
                    <TouchableOpacity
                      key={u}
                      style={[styles.chipItem, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }, isSel && (isDarkMode ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' } : styles.chipItemActive)]}
                      onPress={() => setEditStockUnit(u)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.chipText, isDarkMode && { color: '#94A3B8' }, isSel && (isDarkMode ? { color: '#0F1115' } : styles.chipTextActive)]}>{u}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.rowTwo}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Selling Price (₹) *</Text>
                  <TextInput
                    style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                    value={editStockSellingPrice}
                    onChangeText={setEditStockSellingPrice}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={Colors.muted}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Cost Price (₹) *</Text>
                  <TextInput
                    style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                    value={editStockCostPrice}
                    onChangeText={setEditStockCostPrice}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={Colors.muted}
                  />
                </View>
              </View>

              <View style={styles.rowTwo}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Current Stock *</Text>
                  <TextInput
                    style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                    value={editStockQty}
                    onChangeText={setEditStockQty}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Low Threshold</Text>
                  <TextInput
                    style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                    value={editStockLowThreshold}
                    onChangeText={setEditStockLowThreshold}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <View style={styles.rowTwo}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Max Stock Capacity</Text>
                  <TextInput
                    style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                    value={editStockMaxCapacity}
                    onChangeText={setEditStockMaxCapacity}
                    placeholder="e.g. 124"
                    placeholderTextColor={Colors.muted}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>SKU / Aisle</Text>
                  <TextInput
                    style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                    value={editStockSku}
                    onChangeText={setEditStockSku}
                    placeholder="e.g. SKU-101 / Aisle 2"
                    placeholderTextColor={Colors.muted}
                  />
                </View>
              </View>

              {/* Row: Barcode & GST Category with Floating Dropdown (Zero Layout Shift) */}
              <View style={{ position: 'relative', zIndex: 90, marginBottom: 12 }}>
                <View style={[styles.rowTwo, { marginBottom: 0 }]}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Barcode (Optional)</Text>
                    <View style={styles.barcodeInputWrapper}>
                      <TextInput
                        style={[styles.fieldInput, { paddingRight: 40, marginBottom: 0 }, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                        value={editStockBarcode}
                        onChangeText={setEditStockBarcode}
                        placeholder="e.g. 890123..."
                        placeholderTextColor={Colors.muted}
                      />
                      <TouchableOpacity
                        style={[
                          styles.barcodeInnerScanBtn,
                          isDarkMode && { backgroundColor: '#1E293B', borderColor: '#334155' },
                        ]}
                        onPress={() => setEditStockScannerActive(true)}
                        activeOpacity={0.7}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <BarcodeIcon size={16} color={isDarkMode ? '#38BDF8' : '#2563EB'} strokeWidth={2.2} />
                      </TouchableOpacity>
                    </View>
                  </View>
                  {isGstStore ? (
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>GST Category / Slab *</Text>
                      <TouchableOpacity
                        style={[
                          styles.formDropdownBtn,
                          { marginBottom: 0 },
                          isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' },
                          editStockGstDropdownVisible && { borderColor: isDarkMode ? '#FFFFFF' : '#000000', borderTopLeftRadius: 0, borderTopRightRadius: 0 },
                        ]}
                        onPress={() => {
                          setEditStockGstDropdownVisible(!editStockGstDropdownVisible);
                          setEditStockCatDropdownVisible(false);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.formDropdownBtnText,
                            isDarkMode && { color: '#FFFFFF' },
                            (!editStockTaxRate && editStockTaxRate !== '0') && { color: isDarkMode ? '#94A3B8' : Colors.muted },
                          ]}
                          numberOfLines={1}
                        >
                          {getGstSlabDisplay(editStockTaxRate)}
                        </Text>
                        <ChevronDownIcon size={16} color={isDarkMode ? '#94A3B8' : Colors.muted} strokeWidth={2.2} />
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>

                {isGstStore && editStockGstDropdownVisible && (
                  <View
                    style={[
                      styles.floatingDropdownMenuUpward,
                      isDarkMode && { backgroundColor: '#161922', borderColor: '#2E3544' },
                    ]}
                  >
                    <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                      {GST_SLABS.map((slab) => {
                        const isSelected = !editStockIsCustomGst && parseFloat(editStockTaxRate) === slab.rate;
                        return (
                          <TouchableOpacity
                            key={slab.rate.toString()}
                            style={[
                              styles.dropdownMenuItem,
                              isSelected && styles.dropdownMenuItemActive,
                              isDarkMode && isSelected && { backgroundColor: '#1E2433' },
                            ]}
                            onPress={() => {
                              setEditStockTaxRate(slab.rate.toString());
                              setEditStockIsCustomGst(false);
                              setEditStockGstDropdownVisible(false);
                            }}
                            activeOpacity={0.7}
                          >
                            <View style={{ flex: 1 }}>
                              <Text
                                style={[
                                  styles.dropdownMenuItemText,
                                  isSelected && styles.dropdownMenuItemTextActive,
                                  isDarkMode && { color: isSelected ? '#FFFFFF' : '#CBD5E1' },
                                ]}
                              >
                                {slab.label}
                              </Text>
                              <Text style={{ fontSize: 10.5, color: isDarkMode ? '#64748B' : '#94A3B8', marginTop: 1 }}>
                                {slab.description}
                              </Text>
                            </View>
                            {isSelected && <CheckCircleIcon size={18} color="#10B981" />}
                          </TouchableOpacity>
                        );
                      })}

                      <TouchableOpacity
                        style={[
                          styles.dropdownMenuItem,
                          editStockIsCustomGst && styles.dropdownMenuItemActive,
                          { borderTopWidth: 1, borderTopColor: isDarkMode ? '#262D3D' : '#F1F5F9', marginTop: 4 },
                        ]}
                        onPress={() => {
                          setEditStockIsCustomGst(true);
                          setEditStockGstDropdownVisible(false);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.dropdownMenuItemText,
                            { color: '#2563EB', fontWeight: '700' },
                          ]}
                        >
                          + Custom GST Rate...
                        </Text>
                        {editStockIsCustomGst && <CheckCircleIcon size={18} color="#2563EB" />}
                      </TouchableOpacity>
                    </ScrollView>
                  </View>
                )}
              </View>

              {isGstStore && editStockIsCustomGst && (
                <View style={{ marginBottom: 12 }}>
                  <Text style={[styles.fieldLabel, { color: '#2563EB' }]}>Enter Custom GST Rate (%) *</Text>
                  <TextInput
                    style={[styles.fieldInput, { borderColor: '#93C5FD', backgroundColor: isDarkMode ? '#1E293B' : '#EFF6FF' }]}
                    placeholder="e.g. 7.5"
                    placeholderTextColor={Colors.muted}
                    value={editStockTaxRate}
                    onChangeText={setEditStockTaxRate}
                    keyboardType="numeric"
                    autoFocus
                  />
                </View>
              )}

              <TouchableOpacity
                style={[styles.formSubmitBtn, isDarkMode && { backgroundColor: '#FFFFFF' }]}
                onPress={handleSaveEditStockSubmit}
              >
                <Text style={[styles.formSubmitBtnText, isDarkMode && { color: '#0F1115' }]}>Save Product Changes</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.dialogDeleteProdBtn,
                  isDarkMode && { backgroundColor: '#2D1515', borderColor: '#4A1D24' },
                ]}
                onPress={() => {
                  if (selectedProductToEdit) {
                    setEditStockModalVisible(false);
                    handlePromptDeleteProduct(selectedProductToEdit);
                  }
                }}
                activeOpacity={0.8}
              >
                <TrashIcon size={14} color={isDarkMode ? '#FCA5A5' : Colors.red} />
                <Text style={[styles.dialogDeleteProdBtnText, isDarkMode && { color: '#FCA5A5' }]}>Remove Product from Catalog</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {editStockScannerActive && (
            <View style={[StyleSheet.absoluteFillObject, { zIndex: 9999, backgroundColor: '#0B0D13' }]}>
              <BarcodeScannerOverlay
                title="Scan Barcode for Product"
                onClose={() => setEditStockScannerActive(false)}
                onBarcodeScanned={(code) => {
                  setEditStockBarcode(code);
                  setEditStockScannerActive(false);
                  showToast({
                    id: Date.now().toString(),
                    type: 'SUCCESS',
                    title: 'Barcode Captured',
                    message: `Code: ${code}`,
                  });
                }}
              />
            </View>
          )}
        </KeyboardAvoidingView>
      </Modal>



      {/* ===================== EDIT UPI MODAL ===================== */}
      <Modal visible={editUpiModalVisible} animationType="slide" transparent onRequestClose={() => setEditUpiModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={[styles.dialogCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
            <View style={styles.formHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.dialogTitle, isDarkMode && { color: '#FFFFFF' }]}>Edit UPI Account</Text>
                <Text style={[styles.dialogSub, isDarkMode && { color: '#94A3B8' }]}>Update endpoint routing & daily threshold</Text>
              </View>
              <TouchableOpacity onPress={() => setEditUpiModalVisible(false)}>
                <CloseIcon size={20} color={Colors.muted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>UPI Address (VPA) *</Text>
            <TextInput
              style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
              value={editUpiId}
              onChangeText={setEditUpiId}
              autoCapitalize="none"
            />

            <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Settlement Bank</Text>
            <TextInput
              style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
              value={editUpiBank}
              onChangeText={setEditUpiBank}
            />

            <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Payee Display Name</Text>
            <TextInput
              style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
              value={editUpiPayee}
              onChangeText={setEditUpiPayee}
            />

            <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Daily Cap Threshold (₹)</Text>
            <TextInput
              style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
              value={editUpiDailyCap}
              onChangeText={setEditUpiDailyCap}
              keyboardType="numeric"
            />

            <TouchableOpacity
              style={styles.toggleRow}
              onPress={() => setEditUpiIsDefault(!editUpiIsDefault)}
              activeOpacity={0.8}
            >
              <View style={[styles.toggleCheckbox, editUpiIsDefault && styles.toggleCheckboxActive]}>
                {editUpiIsDefault && <CheckIcon size={12} color={Colors.goldTextDark} strokeWidth={3} />}
              </View>
              <Text style={styles.toggleText}>Set as primary default for dynamic QR</Text>
            </TouchableOpacity>

            <View style={styles.dialogButtons}>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}
                onPress={() => setEditUpiModalVisible(false)}
              >
                <Text style={[styles.dialogCancelText, isDarkMode && { color: '#94A3B8' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogSubmitBtn, isDarkMode && { backgroundColor: '#FFFFFF' }]}
                onPress={handleUpdateUpiSubmit}
              >
                <Text style={[styles.dialogSubmitText, isDarkMode && { color: '#0F1115' }]}>Save UPI Changes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ===================== DELETE UPI CONFIRMATION MODAL ===================== */}
      <Modal
        visible={deleteUpiModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => {
          setDeleteUpiModalVisible(false);
          setUpiToDelete(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
            <Text style={[styles.dialogTitle, isDarkMode && { color: '#FFFFFF' }]}>Remove UPI Account?</Text>
            <Text style={[styles.dialogSub, isDarkMode && { color: '#94A3B8' }]}>
              Are you sure you want to remove {upiToDelete?.vpa}? It will no longer receive or route customer payments.
            </Text>

            <View style={styles.dialogButtons}>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}
                onPress={() => {
                  setDeleteUpiModalVisible(false);
                  setUpiToDelete(null);
                }}
              >
                <Text style={[styles.dialogCancelText, isDarkMode && { color: '#94A3B8' }]}>Keep Account</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogSubmitBtn, { backgroundColor: Colors.red }]}
                onPress={handleConfirmDeleteUpi}
              >
                <Text style={[styles.dialogSubmitText, { color: '#FFFFFF' }]}>Delete Endpoint</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================== DELETE PRODUCT CONFIRMATION MODAL ===================== */}
      <Modal
        visible={deleteProductModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => {
          setDeleteProductModalVisible(false);
          setProductToDelete(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
            <Text style={[styles.dialogTitle, isDarkMode && { color: '#FFFFFF' }]}>Remove Product?</Text>
            <Text style={[styles.dialogSub, isDarkMode && { color: '#94A3B8' }]}>
              Are you sure you want to remove &quot;{productToDelete?.name}&quot;? It will be removed from inventory and the sales catalog.
            </Text>

            <View style={styles.dialogButtons}>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}
                onPress={() => {
                  setDeleteProductModalVisible(false);
                  setProductToDelete(null);
                }}
              >
                <Text style={[styles.dialogCancelText, isDarkMode && { color: '#94A3B8' }]}>Keep Product</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogSubmitBtn, { backgroundColor: Colors.red }]}
                onPress={handleConfirmDeleteProduct}
              >
                <Text style={[styles.dialogSubmitText, { color: '#FFFFFF' }]}>Delete Product</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {/* Edit Organization Details Modal */}
      <EditOrganizationModal
        visible={editOrgModalVisible}
        isDarkMode={isDarkMode}
        organization={organization}
        onClose={() => setEditOrgModalVisible(false)}
        onSave={handleSaveOrganization}
      />

      {/* Edit Staff Member Modal */}
      <EditUserModal
        visible={editUserModalVisible}
        isDarkMode={isDarkMode}
        member={selectedMemberToEdit}
        isOwner={isEditingOwner}
        canEditEmail={isStoreOwner}
        onClose={() => setEditUserModalVisible(false)}
        onSave={handleSaveMemberUpdates}
        onToggleStatus={handleToggleMemberActive}
      />

      {/* ===================== ADD USER / STAFF MODAL ===================== */}
      <Modal
        visible={addUserModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (!isAddingUser) {
            setAddUserModalVisible(false);
            setAddUserError(null);
          }
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={[styles.formCard, isDarkMode && { backgroundColor: '#16181F', borderColor: '#2A2E39' }]}>
            <View style={styles.formHeader}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[styles.formTitle, isDarkMode && { color: '#FFFFFF' }]}>Add Team Member</Text>
                <Text style={[styles.dialogSub, isDarkMode && { color: '#94A3B8' }]}>
                  Create staff credentials for store sales operations
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  if (!isAddingUser) {
                    setAddUserModalVisible(false);
                    setAddUserError(null);
                  }
                }}
                disabled={isAddingUser}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <CloseIcon size={20} color={Colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.formBody}
              contentContainerStyle={styles.formBodyContent}
              keyboardShouldPersistTaps="handled"
              bounces={false}
            >
              <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Full Name *</Text>
              <TextInput
                style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                placeholder="e.g. Rahul Sharma"
                placeholderTextColor={Colors.muted}
                value={newMemberName}
                onChangeText={(text) => {
                  setNewMemberName(text);
                  if (addUserError) setAddUserError(null);
                }}
                autoCapitalize="words"
                editable={!isAddingUser}
              />

              <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Work Email *</Text>
              <TextInput
                style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                placeholder="e.g. rahul@store.in"
                placeholderTextColor={Colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={newMemberEmail}
                onChangeText={(text) => {
                  setNewMemberEmail(text);
                  if (addUserError) setAddUserError(null);
                }}
                editable={!isAddingUser}
              />

              <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Access Role *</Text>
              <View style={styles.roleSelectorRow}>
                <TouchableOpacity
                  style={[
                    styles.roleSelectBox,
                    isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' },
                    newMemberRole === 'CASHIER' && (isDarkMode ? { backgroundColor: '#14291F', borderColor: '#10B981' } : styles.roleSelectBoxActive),
                  ]}
                  onPress={() => setNewMemberRole('CASHIER')}
                  activeOpacity={0.85}
                  disabled={isAddingUser}
                >
                  <Text style={[styles.roleSelectTitle, isDarkMode && { color: '#FFFFFF' }, newMemberRole === 'CASHIER' && (isDarkMode ? { color: '#34D399' } : styles.roleSelectTitleActive)]}>
                    CASHIER
                  </Text>
                  <Text style={[styles.roleSelectDesc, isDarkMode && { color: '#94A3B8' }]}>
                    Sales & billing checkout only. Cannot edit bank UPI or inventory prices.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.roleSelectBox,
                    isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' },
                    newMemberRole === 'ADMIN' && (isDarkMode ? { backgroundColor: '#14291F', borderColor: '#10B981' } : styles.roleSelectBoxActive),
                  ]}
                  onPress={() => setNewMemberRole('ADMIN')}
                  activeOpacity={0.85}
                  disabled={isAddingUser}
                >
                  <Text style={[styles.roleSelectTitle, isDarkMode && { color: '#FFFFFF' }, newMemberRole === 'ADMIN' && (isDarkMode ? { color: '#34D399' } : styles.roleSelectTitleActive)]}>
                    ADMIN
                  </Text>
                  <Text style={[styles.roleSelectDesc, isDarkMode && { color: '#94A3B8' }]}>
                    Full access to inventory, pricing, analytics & UPI routing.
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>Initial Password</Text>
              <TextInput
                style={[styles.fieldInput, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39', color: '#FFFFFF' }]}
                placeholder="e.g. UdanPass2026!"
                placeholderTextColor={Colors.muted}
                value={newMemberPassword}
                onChangeText={(text) => {
                  setNewMemberPassword(text);
                  if (addUserError) setAddUserError(null);
                }}
                editable={!isAddingUser}
              />

              <Text style={[styles.fieldLabel, isDarkMode && { color: '#94A3B8' }]}>DEFAULT FEATURE ACCESS</Text>
              <View style={[styles.modalFeatureCard, isDarkMode && { backgroundColor: '#20232B', borderColor: '#2A2E39' }]}>
                <View style={styles.modalFeatureRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[styles.modalFeatureTitle, isDarkMode && { color: '#FFFFFF' }]}>Continuous Barcode Scanner</Text>
                    <Text style={[styles.modalFeatureDesc, isDarkMode && { color: '#94A3B8' }]}>
                      Initial default: {newMemberBarcodeEnabled ? 'Enabled' : 'Disabled'} (inherited from store settings)
                    </Text>
                  </View>
                  <Switch
                    value={newMemberBarcodeEnabled}
                    onValueChange={setNewMemberBarcodeEnabled}
                    trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View style={[styles.modalFeatureRow, { borderTopWidth: 1, borderTopColor: isDarkMode ? '#2A2E39' : '#F1F5F9', marginTop: 10, paddingTop: 10 }]}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[styles.modalFeatureTitle, isDarkMode && { color: '#FFFFFF' }]}>Quick Sales Calculator</Text>
                    <Text style={[styles.modalFeatureDesc, isDarkMode && { color: '#94A3B8' }]}>
                      Initial default: {newMemberNumpadEnabled ? 'Enabled' : 'Disabled'} (inherited from store settings)
                    </Text>
                  </View>
                  <Switch
                    value={newMemberNumpadEnabled}
                    onValueChange={setNewMemberNumpadEnabled}
                    trackColor={{ false: '#E2E8F0', true: '#10B981' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>

              {addUserError && (
                <View style={styles.modalErrorBanner}>
                  <Text style={styles.modalErrorBannerText}>{addUserError}</Text>
                </View>
              )}

              <TouchableOpacity
                style={[styles.formSubmitBtn, isAddingUser && { opacity: 0.7 }, isDarkMode && { backgroundColor: '#FFFFFF' }]}
                onPress={handleAddUserSubmit}
                activeOpacity={0.85}
                disabled={isAddingUser}
              >
                {isAddingUser ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.dialogSubmitText, isDarkMode && { color: '#0F1115' }]}>Add Staff Member</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ===================== ONE-TAP WHATSAPP INVOICE MODAL ===================== */}
      <WhatsAppInvoiceModal
        visible={whatsAppModalVisible}
        isDarkMode={isDarkMode}
        order={whatsAppOrder}
        organization={organization}
        isGstStore={isGstStore}
        onClose={() => {
          setWhatsAppModalVisible(false);
          setWhatsAppOrder(null);
        }}
        onSent={(sentPhone) => {
          showToast({
            id: Date.now().toString(),
            type: 'SUCCESS',
            title: 'WhatsApp Invoice Dispatched',
            message: `Bill #${whatsAppOrder?.orderNumber || ''} sent to +${sentPhone.replace(/\D/g, '')}`,
            duration: 3000,
          });
        }}
        onEditTemplate={() => {
          setWhatsAppModalVisible(false);
          setMessageTemplatesChannel('whatsapp');
          setMessageTemplatesModalVisible(true);
        }}
      />

      {/* ===================== ANDROID SIM SMS AUTOMATIONS MODAL ===================== */}
      <SmsAutomationModal
        visible={smsAutomationModalVisible}
        isDarkMode={isDarkMode}
        organization={organization}
        canManage={isStoreOwner || user?.role === 'ADMIN'}
        onClose={() => setSmsAutomationModalVisible(false)}
        onConfigChanged={(cfg, perm) => {
          setSmsAutomationActive(Boolean(Platform.OS === 'android' && cfg.enabled && perm));
        }}
      />

      {/* [DISABLED] Automatic WhatsApp backend modal
      <WhatsAppAutomationModal
        visible={whatsappAutomationModalVisible}
        isDarkMode={isDarkMode}
        organization={organization}
        canManage={isStoreOwner || user?.role === 'ADMIN'}
        onClose={() => setWhatsappAutomationModalVisible(false)}
        onStatusChanged={(nextStatus) => {
          if (nextStatus) setWhatsappAutomationStatus(nextStatus);
        }}
      />
      */}

      {/* ===================== CUSTOMER DIRECTORY & FESTIVAL BROADCAST MODAL ===================== */}
      <CustomerDirectoryModal
        visible={customerDirectoryModalVisible}
        isDarkMode={isDarkMode}
        organization={organization}
        onClose={() => setCustomerDirectoryModalVisible(false)}
      />

      {/* ===================== INVOICE MESSAGE TEMPLATES MODAL ===================== */}
      <MessageTemplatesModal
        visible={messageTemplatesModalVisible}
        isDarkMode={isDarkMode}
        organization={organization}
        sampleOrder={whatsAppOrder || orders.find((o) => o.paymentStatus === 'PAID') || orders[0] || null}
        initialChannel={messageTemplatesChannel}
        onClose={() => setMessageTemplatesModalVisible(false)}
        onSaveTemplates={handleSaveMessageTemplates}
      />

      {/* ===================== CUSTOMIZE & SHARE HOME BUSINESS CARD MODAL ===================== */}
      <HomeCardModal
        visible={homeCardModalVisible}
        isOwner={isStoreOwner}
        isDarkMode={isDarkMode}
        organization={organization}
        totalStockValue={products.reduce((sum, p) => sum + p.costPrice * p.currentStock, 0)}
        totalProductsCount={products.length}
        initialMode={homeCardModalMode}
        onClose={() => setHomeCardModalVisible(false)}
        onSaveConfig={handleSaveHomeCardConfig}
      />

      {/* ===================== BLUETOOTH THERMAL RECEIPT MODAL (58mm / 80mm) ===================== */}
      <ThermalReceiptModal
        visible={thermalReceiptModalVisible}
        isDarkMode={isDarkMode}
        order={thermalReceiptOrder}
        organization={organization}
        paperWidth={receiptPaperWidth}
        onSetPaperWidth={(w) => {
          setReceiptPaperWidth(w);
          updateAppSetting('receiptPaperWidth', w);
        }}
        autoPrintEnabled={autoPrintReceipt}
        onSetAutoPrint={(val) => {
          setAutoPrintReceipt(val);
          updateAppSetting('autoPrintReceipt', val);
        }}
        onClose={() => {
          setThermalReceiptModalVisible(false);
          setThermalReceiptOrder(null);
        }}
        onPrinted={() => {
          showToast({
            id: Date.now().toString(),
            type: 'SUCCESS',
            title: 'Receipt Printed',
            message: `Slip for #${thermalReceiptOrder?.orderNumber || ''} sent to thermal printer.`,
            duration: 2500,
          });
        }}
      />

      {/* ===================== CONTINUOUS CAMERA BARCODE SCANNER ("BEEP-BEEP" MODE) ===================== */}
      <ContinuousScannerModal
        visible={continuousScannerVisible}
        onClose={() => setContinuousScannerVisible(false)}
        products={products}
        cart={cart}
        onAddToCart={addToCart}
        onUpdateQuantity={updateCartQuantity}
        onRemoveFromCart={removeFromCart}
        onOpenCheckout={() => {
          setContinuousScannerVisible(false);
          setCartSheetVisible(true);
        }}
        hapticsEnabled={hapticFeedbackEnabled}
        onAddCustomItem={handleQuickAddToCart}
      />

      {/* ===================== DAY-END CLOSING HISAB (END-OF-DAY Z-REPORT) ===================== */}
      <DayEndClosingModal
        visible={dayEndClosingModalVisible}
        onClose={() => setDayEndClosingModalVisible(false)}
        orders={orders}
        products={products}
        organization={organization}
        userProfile={user}
        isDarkMode={isDarkMode}
        onRegisterClosed={async (closedReport) => {
          const lowStockCount = products.filter(
            (p) => p.currentStock <= (p.lowStockThreshold || 5)
          ).length;
          const autoRes = await SmsAutomationService.tryAutoZReport(
            closedReport,
            organization,
            lowStockCount
          );
          if (autoRes.sent) promptLowSmsIfNeeded(autoRes.quota);
          showToast({
            id: Date.now().toString(),
            type: 'SUCCESS',
            title: autoRes.sent ? 'Register Closed & Sent via SMS' : 'Register Closed for Today',
            message: autoRes.sent
              ? `Hisab #${closedReport.id} locked and auto-sent to Owner via SIM SMS.`
              : `Hisab #${closedReport.id} locked. Total sales: ₹${closedReport.totalRevenue.toFixed(2)}`,
            duration: 3800,
          });
        }}
      />

      {/* ===================== CIRCULAR THEME REVEAL OVERLAY ===================== */}
      <ThemeRevealOverlay ref={themeRevealRef} />
    </View>
    </RootErrorBoundary>
  );
}

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
    backgroundColor: '#0B0D13',
  },
  desktopShell: {
    flexDirection: 'row',
  },
  desktopSidebar: {
    width: 232,
    borderRightWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 16,
    justifyContent: 'space-between',
  },
  desktopSidebarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 6,
    marginBottom: 22,
  },
  desktopOrgName: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  desktopOrgRole: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  desktopNavGroup: {
    flex: 1,
    gap: 4,
  },
  desktopNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
  },
  desktopNavLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    flex: 1,
  },
  desktopNavBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopNavBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  desktopSidebarFooter: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 4,
  },
  topHeaderDesktop: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  desktopHeaderBreadcrumb: {
    fontSize: 13,
    fontWeight: '500',
  },
  mainContainerWide: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#0B0D13',
    paddingTop: 0,
  },
  topHeader: {
    backgroundColor: '#0B0D13',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 0,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gridBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  bellDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  mainContainer: {
    flex: 1,
    backgroundColor: Colors.obsidian,
  },
  posContainer: {
    flex: 1,
  },
  posModeSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    padding: 3,
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  lowStockHeaderAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginHorizontal: 12,
    marginBottom: 8,
  },
  lowStockHeaderAlertText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#92400E',
  },
  reorderPill: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0284C7',
    marginLeft: 8,
  },
  posModeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 32,
    paddingHorizontal: 6,
    borderRadius: 9,
    gap: 4,
    overflow: 'hidden',
  },
  posModeBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  posModeBtnScanner: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  posModeText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
    letterSpacing: -0.2,
  },
  posModeTextActive: {
    color: '#000000',
    fontWeight: '700',
  },
  posModeTextScanner: {
    color: '#059669',
    fontWeight: '700',
  },
  searchSection: {
    backgroundColor: '#F8F9FA',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#ECEFF2',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
    borderWidth: 1,
    borderColor: '#ECEFF2',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.black,
    paddingVertical: 0,
    fontWeight: '500',
  },
  searchBarcodeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  categoryScroll: {
    marginTop: 4,
  },
  categoryRowWithToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  viewTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F3F5',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginLeft: 8,
    gap: 2,
    height: 34,
  },
  viewToggleBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewToggleBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  viewToggleBtnActiveDark: {
    backgroundColor: '#FFFFFF',
  },
  categoryContent: {
    gap: 8,
    paddingBottom: 4,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEFF2',
    gap: 6,
  },
  categoryPillActive: {
    backgroundColor: Colors.black,
    borderColor: Colors.black,
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.black,
  },
  categoryPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  categoryBadge: {
    backgroundColor: '#F1F3F5',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  categoryBadgeActive: {
    backgroundColor: '#262930',
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.muted,
  },
  categoryBadgeTextActive: {
    color: '#FFFFFF',
  },
  productGridContent: {
    padding: 12,
    paddingBottom: 16,
  },
  gridRowWrapper: {
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  gridItemContainer: {
    width: '48.5%',
  },
  listItemContainer: {
    width: '100%',
    marginBottom: 6,
  },
  profileContainer: {
    flex: 1,
    padding: 14,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    marginBottom: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  profileAvatarBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileAvatarText: {
    fontSize: 16,
    fontWeight: '900',
    color: Colors.black,
  },
  profileOrgName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.black,
    marginBottom: 2,
  },
  profileOrgSub: {
    fontSize: 11,
    color: Colors.muted,
    fontWeight: '500',
  },
  profileActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#ECEFF2',
  },
  profileRoleBtn: {
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  profileRoleBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Colors.black,
  },
  profileRefreshBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileHeaderRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  profileHeaderRefreshText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  settingsBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsHeader: {
    marginBottom: 16,
  },
  settingsHeaderTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.5,
  },
  settingsHeaderSub: {
    fontSize: 12,
    color: Colors.muted,
    marginTop: 4,
  },
  settingsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F5',
  },
  settingsSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.black,
    letterSpacing: -0.2,
  },
  settingsFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F9FAFB',
  },
  settingsFieldLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#6B7280',
  },
  settingsFieldValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.black,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  roleBadgeAdmin: {
    backgroundColor: '#FEF3C7',
  },
  roleBadgeCashier: {
    backgroundColor: '#DBEAFE',
  },
  roleBadgeOwner: {
    backgroundColor: '#DCFCE7',
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  roleBadgeTextAdmin: {
    color: '#92400E',
  },
  roleBadgeTextCashier: {
    color: '#1E40AF',
  },
  roleBadgeTextOwner: {
    color: '#15803D',
  },
  modalFeatureCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  modalFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalFeatureTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 2,
  },
  modalFeatureDesc: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
  },
  cloudBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  cloudBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  addStaffHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.black,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    gap: 4,
  },
  addStaffHeaderBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  profileSectionSubtitle: {
    fontSize: 11,
    color: Colors.muted,
    lineHeight: 15,
    marginBottom: 12,
  },
  teamMemberItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#ECEFF2',
  },
  memberAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.black,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  memberAvatarText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  memberInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.black,
  },
  memberEmail: {
    fontSize: 11,
    color: Colors.muted,
    marginTop: 1,
  },
  ownerBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
  },
  ownerBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#92400E',
  },
  memberDeleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberEditBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  memberActionBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberDisableBtn: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  memberEnableBtn: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  teamMemberItemDisabled: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    opacity: 0.82,
  },
  memberNameDisabled: {
    color: '#64748B',
  },
  disabledBadge: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  disabledBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.4,
  },
  emptyTeamPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#D1D5DB',
    borderRadius: 12,
    gap: 6,
    marginTop: 4,
  },
  emptyTeamPromptText: {
    fontSize: 11.5,
    color: Colors.muted,
    fontWeight: '600',
  },
  roleSelectorRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  roleSelectBox: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  roleSelectBoxActive: {
    backgroundColor: '#F0FDF4',
    borderColor: Colors.black,
    borderWidth: 1.5,
  },
  roleSelectTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.black,
    marginBottom: 2,
  },
  roleSelectTitleActive: {
    color: Colors.black,
  },
  roleSelectDesc: {
    fontSize: 10,
    color: Colors.muted,
    lineHeight: 13,
  },
  upiSectionWrap: {
    marginBottom: 14,
  },
  simulatorSectionWrap: {
    marginBottom: 40,
  },
  settingToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  settingToggleContent: {
    flex: 1,
    paddingRight: 12,
  },
  settingToggleLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 2,
  },
  settingToggleSub: {
    fontSize: 11,
    color: '#6B7280',
    lineHeight: 15,
  },
  paperWidthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  paperWidthPill: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paperWidthPillActive: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  paperWidthPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#4B5563',
  },
  paperWidthPillTextActive: {
    color: '#FFFFFF',
  },
  syncActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 14,
  },
  syncActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
  settingsDoneBtn: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#111827',
  },
  settingsDoneBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  appSettingsEntryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#ECEFF2',
  },
  viewMoreDeletedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginTop: 6,
  },
  viewMoreDeletedText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  navBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  navIconWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 26,
    height: 26,
  },
  navLabel: {
    color: '#9CA3AF',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 3,
    textAlign: 'center',
  },
  navLabelActive: {
    color: '#0F1115',
    fontWeight: '800',
  },
  centerFab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0F1115',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
    marginTop: -8,
  },
  holdBadge: {
    position: 'absolute',
    top: -3,
    right: -8,
    backgroundColor: '#0F1115',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  holdBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 12, 14, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  notificationCard: {
    width: '100%',
    maxWidth: 360,
    maxHeight: Platform.OS === 'android' ? '78%' : '80%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 8,
  },
  dialogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dialogHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  socketStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F3F5',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    gap: 8,
    marginBottom: 14,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  socketStatusText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.black,
  },
  notifSectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  notifScroll: {
    maxHeight: 280,
    marginBottom: 14,
  },
  emptyNotifs: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyNotifText: {
    color: Colors.muted,
    fontSize: 12,
  },
  notifItem: {
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#ECEFF2',
  },
  notifItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  notifAmount: {
    color: Colors.black,
    fontSize: 14,
    fontWeight: '800',
  },
  notifTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  notifTagOk: {
    backgroundColor: '#ECFDF5',
  },
  notifTagPending: {
    backgroundColor: '#FFFBEB',
  },
  notifTagText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  textOk: {
    color: '#065F46',
  },
  textLow: {
    color: '#92400E',
  },
  notifSender: {
    color: Colors.black,
    fontSize: 11,
    fontWeight: '600',
  },
  notifTime: {
    color: Colors.muted,
    fontSize: 9.5,
    marginTop: 2,
  },
  notifCloseBtn: {
    backgroundColor: '#F1F3F5',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  notifCloseText: {
    color: Colors.black,
    fontSize: 12.5,
    fontWeight: '700',
  },
  fabMenuCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 8,
  },
  fabMenuHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.black,
    marginBottom: 4,
  },
  fabMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#ECEFF2',
  },
  fabMenuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.black,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fabMenuTitle: {
    color: Colors.black,
    fontSize: 13,
    fontWeight: '800',
  },
  fabMenuSub: {
    color: Colors.muted,
    fontSize: 10.5,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 8,
  },
  dialogTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.black,
  },
  dialogSub: {
    fontSize: 12,
    color: Colors.muted,
    marginTop: 2,
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  fieldInput: {
    backgroundColor: '#F1F3F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: Colors.black,
    fontWeight: '600',
    marginBottom: 12,
  },
  fieldScanBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  fieldScanBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#2563EB',
    letterSpacing: 0.2,
  },
  barcodeInputWrapper: {
    position: 'relative',
    justifyContent: 'center',
    marginBottom: 12,
  },
  barcodeInnerScanBtn: {
    position: 'absolute',
    right: 7,
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialogButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  dialogCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#F1F3F5',
  },
  dialogCancelText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.muted,
  },
  dialogSubmitBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: Colors.black,
  },
  dialogSubmitText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  formCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    maxHeight: Platform.OS === 'android' ? '80%' : '85%',
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 8,
  },
  formHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  formTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.black,
  },
  formBody: {
    flexGrow: 0,
    flexShrink: 1,
  },
  formBodyContent: {
    flexGrow: 0,
  },
  rowTwo: {
    flexDirection: 'row',
  },
  formSubmitBtn: {
    backgroundColor: Colors.black,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 10,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  formSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  fieldSubHelp: {
    fontSize: 11,
    color: Colors.muted,
    marginBottom: 6,
    marginTop: -2,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  chipItem: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  chipItemActive: {
    backgroundColor: '#000000',
    borderColor: '#000000',
  },
  chipItemNew: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  chipItemNewActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  chipTextNew: {
    color: '#2563EB',
    fontWeight: '700',
  },
  chipTextNewActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalErrorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 6,
    marginBottom: 8,
  },
  modalErrorBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
    lineHeight: 16,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    marginTop: 4,
  },
  toggleCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#F1F3F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleCheckboxActive: {
    backgroundColor: Colors.black,
    borderColor: Colors.black,
  },
  toggleText: {
    fontSize: 12,
    color: Colors.black,
    fontWeight: '600',
  },
  dialogDeleteProdBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  dialogDeleteProdBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#EF4444',
  },
  posEmptyCard: {
    width: '100%',
    paddingVertical: 56,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  posEmptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  posEmptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 6,
    textAlign: 'center',
  },
  posEmptySub: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
  editOrgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  editOrgBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  gstRegisteredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  gstRegisteredBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  gstUnregisteredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  gstUnregisteredBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6B7280',
  },
  headerBrandBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  headerLogoImg: {
    width: 26,
    height: 26,
    borderRadius: 7,
  },
  profileAvatarLogo: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  userAvatarHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  userAvatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#0F1115',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  userAvatarImage: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  userAvatarInitials: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  userAvatarCameraBtn: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  userAvatarName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  userAvatarEmail: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 1,
  },
  userAvatarBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  userAvatarBtn: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  userAvatarBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#374151',
  },
  userAvatarRemoveBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  userAvatarRemoveBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#DC2626',
  },
  deletedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  deletedBadgeActive: {
    backgroundColor: '#FEE2E2',
  },
  deletedBadgeEmpty: {
    backgroundColor: '#F3F4F6',
  },
  deletedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  deletedBadgeTextActive: {
    color: '#DC2626',
  },
  deletedBadgeTextEmpty: {
    color: '#6B7280',
  },
  emptyDeletedBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 8,
  },
  emptyDeletedText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
    marginTop: 6,
  },
  emptyDeletedSub: {
    fontSize: 11,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 3,
    lineHeight: 16,
  },
  deletedOrderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 8,
  },
  deletedOrderNumber: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  deletedOrderModePill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  deletedOrderModeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  deletedOrderMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#4B5563',
    marginTop: 1,
  },
  deletedOrderItemsPreview: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 2,
  },
  restoreOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: '#D1FAE5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  restoreOrderBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  posModeSettingsBtn: {
    width: 28,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  imagePickerCard: {
    marginBottom: 16,
  },
  imageUploadPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  imageUploadIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageUploadTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  imageUploadSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  imageUploadPlusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  imageUploadPlusPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  imagePreviewWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  imagePreviewThumb: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
  imageActionBtnsCol: {
    flex: 1,
    gap: 6,
  },
  imageChangeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignSelf: 'flex-start',
  },
  imageChangeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  imageRemoveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 6,
    alignSelf: 'flex-start',
  },
  imageRemoveBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EF4444',
  },
  categoryDropdownBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEFF2',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 40,
    marginRight: 8,
  },
  categoryDropdownLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  categoryDropdownLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  categoryDropdownSelected: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  categoryDropdownCountBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  categoryDropdownCountBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284C7',
  },
  formDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  formDropdownBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1E293B',
  },
  dropdownModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dropdownMenuCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dropdownMenuHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  dropdownMenuTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownMenuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 2,
  },
  dropdownMenuItemActive: {
    backgroundColor: '#F8FAFC',
  },
  dropdownMenuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  dropdownMenuItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
  },
  dropdownMenuItemTextActive: {
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownItemBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  dropdownItemBadgeActive: {
    backgroundColor: '#E0F2FE',
  },
  dropdownItemBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  dropdownItemBadgeTextActive: {
    color: '#0284C7',
  },
  inlineDropdownMenu: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: '#E2E8F0',
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    marginBottom: 14,
    paddingVertical: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  floatingDropdownMenu: {
    position: 'absolute',
    top: 68,
    left: 0,
    right: 0,
    zIndex: 9999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: '#000000',
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    paddingVertical: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 12,
  },
  floatingDropdownMenuUpward: {
    position: 'absolute',
    bottom: 48,
    left: 0,
    right: 0,
    zIndex: 9999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: '#000000',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    paddingVertical: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 12,
  },
});

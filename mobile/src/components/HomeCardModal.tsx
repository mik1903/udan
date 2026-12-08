import React, { useState, useEffect, useMemo, useRef } from 'react';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { WebView } from 'react-native-webview';
import { LayoutTemplate, SlidersHorizontal, Type, Eye } from 'lucide-react-native';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Clipboard,
  PanResponder,
} from 'react-native';
import {
  CloseIcon,
  EditIcon,
  WhatsAppIcon,
  ShareIcon,
  FileTextIcon,
  RefreshIcon,
  CheckCircleIcon,
} from './Icons';
import {
  getThemeColors,
  Radius,
  ThemeColors,
  WebInteractiveStyle,
} from '../theme/colors';
import { useResponsive } from '../hooks/useResponsive';
import { confirmPlatformAction, showPlatformAlert } from '../utils/platformAlert';
import { buildRemoveBgHtml, removeLogoBackgroundWeb } from '../utils/removeLogoBackground';
import { supabaseData } from '../services/supabaseData';
import { SegmentedTabs } from './ui/DesignSystem';
import { CardTemplatePicker } from './CardTemplatePicker';
import { businessCards, expressCards } from '../services/businessCardCatalog';
import { StoreHeroCard } from './StoreHeroCard';
import {
  HomeCardConfig,
  CardElementId,
  HomeCardThemeId,
} from '../types';
import {
  HomeCardService,
  HOME_CARD_THEMES,
  CARD_BADGE_PRESETS,
  CARD_LAYOUT_OPTIONS,
  CARD_ACCENT_OPTIONS,
  CARD_CORNER_OPTIONS,
  CARD_BG_SWATCHES,
  CARD_ACCENT_SWATCHES,
  DEFAULT_HOME_CARD_CONFIG,
} from '../services/homeCardService';

interface HomeCardModalProps {
  visible: boolean;
  isOwner?: boolean;
  isDarkMode?: boolean;
  organization?: any | null;
  totalStockValue?: number;
  totalProductsCount?: number;
  initialMode?: 'customize' | 'share';
  onClose: () => void;
  onSaveConfig?: (config: HomeCardConfig) => Promise<void> | void;
}

type CustomizeSection = 'design' | 'position' | 'details';

function RangeSlider({
  label,
  value,
  min,
  max,
  step = 1,
  formatValue,
  onChange,
  theme,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  formatValue?: (v: number) => string;
  onChange: (v: number) => void;
  theme: ThemeColors;
}) {
  const trackWidth = useRef(1);
  const latestRef = useRef({ onChange, min, max, step });
  latestRef.current = { onChange, min, max, step };

  const updateFromX = (x: number) => {
    const { onChange: cb, min: lo, max: hi, step: st } = latestRef.current;
    const ratio = Math.max(0, Math.min(1, x / Math.max(1, trackWidth.current)));
    const raw = lo + ratio * (hi - lo);
    const snapped = Math.round(raw / st) * st;
    cb(Math.max(lo, Math.min(hi, Number(snapped.toFixed(2)))));
  };
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => updateFromX(e.nativeEvent.locationX),
      onPanResponderMove: (e) => updateFromX(e.nativeEvent.locationX),
    })
  ).current;
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(0.0001, max - min)) * 100));

  return (
    <View style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '600' }}>{label}</Text>
        <Text style={{ color: theme.textPrimary, fontSize: 12, fontWeight: '700' }}>
          {formatValue ? formatValue(value) : String(value)}
        </Text>
      </View>
      <View
        onLayout={(e) => {
          trackWidth.current = e.nativeEvent.layout.width;
        }}
        {...panResponder.panHandlers}
        style={{ height: 28, justifyContent: 'center' }}
      >
        <View style={{ height: 4, borderRadius: 2, backgroundColor: theme.border, overflow: 'hidden' }}>
          <View style={{ width: `${pct}%`, height: '100%', backgroundColor: theme.primary }} />
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: `${pct}%`,
            marginLeft: -9,
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: theme.primary,
            borderWidth: 2,
            borderColor: theme.surface,
          }}
        />
      </View>
    </View>
  );
}

export function HomeCardModal({
  visible,
  isOwner = false,
  isDarkMode = false,
  organization,
  totalStockValue = 0,
  totalProductsCount = 0,
  initialMode = 'customize',
  onClose,
  onSaveConfig,
}: HomeCardModalProps) {
  const isDark = !!isDarkMode;
  const theme = getThemeColors(isDark);
  const { width } = useResponsive();
  const isWide = width >= 640;
  const styles = useMemo(() => createStyles(theme, isDark), [theme, isDark]);

  const [draft, setDraft] = useState<HomeCardConfig>(() => HomeCardService.getCachedConfig());
  const [activeTab, setActiveTab] = useState<'customize' | 'share'>(initialMode);
  const [editSection, setEditSection] = useState<CustomizeSection>('design');
  const [designTool, setDesignTool] = useState<'templates' | 'colors'>('templates');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSharingPdf, setIsSharingPdf] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedElement, setSelectedElement] = useState<CardElementId>('name');
  const [removingBg, setRemovingBg] = useState(false);
  const [bgRemovalHtml, setBgRemovalHtml] = useState<string | null>(null);
  const [dragMode, setDragMode] = useState(false);
  const [cardColorInput, setCardColorInput] = useState('');
  const cardCapture = useRef<ViewShot>(null);

  useEffect(() => {
    if (visible && !isOwner) {
      onClose();
      return;
    }
    if (visible) {
      setActiveTab(initialMode);
      setDragMode(false);
      setNotice(null);
      HomeCardService.loadConfig(
        organization?.id,
        organization?.featureDefaults?.homeCard
      ).then((cfg) => {
        setDraft(cfg);
        setCardColorInput(cfg.customBgColor || '');
      });
    }
  }, [visible, isOwner, initialMode, organization?.id, organization?.featureDefaults?.homeCard]);

  const updateField = <K extends keyof HomeCardConfig>(key: K, value: HomeCardConfig[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };
  const updatePlacement = (id: CardElementId, patch: Partial<{ x: number; y: number; scale: number }>) => {
    setDraft(prev => ({ ...prev, elementPlacements: { ...prev.elementPlacements, [id]: { x: 0, y: 0, scale: 1, ...prev.elementPlacements?.[id], ...patch } } }));
  };
  const updateCrop = (patch: Partial<{ zoom: number; x: number; y: number }>) => {
    setDraft(prev => ({ ...prev, logoCrop: { zoom: 1, x: 0, y: 0, ...prev.logoCrop, ...patch } }));
  };

  const handleReset = () => {
    confirmPlatformAction({
      title: 'Reset Card Style?',
      message: 'Restore the Home card back to its default Udan design and text placement?',
      confirmText: 'Reset',
      destructive: true,
      onConfirm: () => {
        setDraft({ ...DEFAULT_HOME_CARD_CONFIG });
        setCardColorInput('');
        setNotice('Reset to default. Tap Save Card to apply.');
      },
    });
  };

  const handleSave = async () => {
    if (!isOwner) {
      showPlatformAlert('Owner Only', 'Only the store owner can edit the business card.');
      return;
    }
    if (draft.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      showPlatformAlert('Invalid email', 'Enter a valid contact email address.');
      return;
    }
    if (cardColorInput && !/^#[0-9a-fA-F]{6}$/.test(cardColorInput)) {
      showPlatformAlert('Invalid color', 'Enter a six-digit color such as #2563EB, or clear the field.');
      return;
    }
    setIsSaving(true);
    setNotice(null);
    try {
      const saved = await HomeCardService.saveConfig(draft, organization?.id);
      if (organization?.id) {
        const nextDefaults = { ...(organization.featureDefaults || {}), homeCard: saved };
        await supabaseData.updateOrganization(organization.id, { featureDefaults: nextDefaults });
        if (organization.featureDefaults) {
          organization.featureDefaults.homeCard = saved;
        } else {
          organization.featureDefaults = nextDefaults;
        }
      }
      if (onSaveConfig) {
        await onSaveConfig(saved);
      }
      setNotice('Card updated!');
      setTimeout(() => {
        onClose();
      }, 380);
    } catch (err: any) {
      showPlatformAlert('Save Failed', err?.message || 'Could not save card changes.');
    } finally {
      setIsSaving(false);
    }
  };

  const persistBeforeShare = async (): Promise<HomeCardConfig> => {
    if (!isOwner) {
      throw new Error('Only the store owner can share the business card.');
    }
    if (draft.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) throw new Error('Enter a valid contact email address.');
    if (cardColorInput && !/^#[0-9a-fA-F]{6}$/.test(cardColorInput)) throw new Error('Enter a valid six-digit card color, or clear the field.');
    const saved = await HomeCardService.saveConfig(draft, organization?.id);
    if (onSaveConfig) {
      Promise.resolve(onSaveConfig(saved)).catch(() => {});
    }
    return saved;
  };

  const handleShareImage = async () => {
    try {
      await persistBeforeShare();
      if (!cardCapture.current?.capture || !(await Sharing.isAvailableAsync())) throw new Error('Image sharing is unavailable on this device.');
      const uri = await cardCapture.current.capture();
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share business card' });
    } catch (err: any) {
      showPlatformAlert('Share Failed', err?.message || 'Could not share the card image.');
    }
  };
  const handleShareWhatsApp = handleShareImage;

  const handleSharePdf = async () => {
    setIsSharingPdf(true);
    try {
      const cfg = await persistBeforeShare();
      await HomeCardService.shareCardPdf(cfg, organization);
    } catch (err: any) {
      showPlatformAlert('Share Failed', err?.message || 'Could not generate business card.');
    } finally {
      setIsSharingPdf(false);
    }
  };

  const handleShareApps = handleShareImage;

  const handleCopyText = async () => {
    try {
      const cfg = await persistBeforeShare();
      const text = HomeCardService.formatShareText(cfg, organization);
      Clipboard.setString(text);
      setNotice('Business card text copied to clipboard!');
      setTimeout(() => setNotice(null), 2500);
    } catch (err: any) {
      showPlatformAlert('Copy Failed', err?.message || 'Could not copy card details.');
    }
  };

  const renderOptionChips = <T extends string>(
    items: Array<{ id: T; label: string }>,
    selected: T,
    onSelect: (id: T) => void
  ) => (
    <View style={styles.chipGrid}>
      {items.map((item) => {
        const active = selected === item.id;
        return (
          <TouchableOpacity
            key={item.id}
            style={[styles.optionPill, active && styles.optionPillActive, WebInteractiveStyle]}
            onPress={() => onSelect(item.id)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.optionPillText, active && styles.optionPillTextActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <Modal visible={visible} animationType={isWide ? 'fade' : 'slide'} transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.backdrop, isWide && styles.backdropCentered]}
      >
        <View style={[styles.sheet, isWide && styles.sheetCentered]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerBadge}>
                <EditIcon size={16} color={theme.primaryText} strokeWidth={2.3} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Card studio</Text>
                <Text style={styles.subtitle}>
                  Design your business card
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, WebInteractiveStyle]}
              accessibilityRole="button"
              accessibilityLabel="Close card editor"
            >
              <CloseIcon size={17} color={theme.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Top Mode Switcher */}
          <SegmentedTabs
            isDarkMode={isDark}
            value={activeTab}
            onChange={(next) => { setDragMode(false); setActiveTab(next); }}
            style={{ marginBottom: 12 }}
            options={[
              {
                key: 'customize',
                label: 'Edit Card',
                icon: (active) => (
                  <EditIcon
                    size={13}
                    color={active ? theme.textPrimary : theme.textMuted}
                  />
                ),
              },
              {
                key: 'share',
                label: 'Share with Clients',
                icon: (active) => (
                  <ShareIcon
                    size={13}
                    color={active ? theme.textPrimary : theme.textMuted}
                  />
                ),
              },
            ]}
          />

          {notice ? (
            <View style={[styles.noticeBanner, { marginHorizontal: 18, marginTop: 8, marginBottom: 0 }]}>
              <CheckCircleIcon size={14} color={theme.green} />
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          ) : null}

          <ScrollView style={styles.toolsScroll} contentContainerStyle={styles.toolsContent} stickyHeaderIndices={[0]} scrollEnabled={!dragMode} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Pinned Live Card Preview + Tool Bar */}
            <View style={{ backgroundColor: theme.background, paddingTop: 6, paddingBottom: 2 }}>
              <View style={styles.previewHeader}>
                <View style={styles.previewLabel}><Eye size={13} color={theme.textMuted} /><Text style={styles.previewLabelText}>{activeTab === 'share' ? 'CLIENT PREVIEW' : 'LIVE PREVIEW'}</Text></View>
                <Text numberOfLines={1} style={styles.previewName}>{businessCards.find(card => card.id === draft.templateId)?.name || expressCards.find(card => card.id === draft.templateId)?.name || 'Standard card'}</Text>
              </View>
              <View style={styles.previewStage}>
                <View style={[styles.previewCanvas, { width: Math.min(width - 36, 360), minHeight: draft.templateId ? Math.ceil(Math.min(width - 36, 360) / 1.78) : 160 }]}>
                <ViewShot ref={cardCapture} style={{ width: '100%' }} options={{ format: 'png', quality: 1, result: 'tmpfile' }}>
                <StoreHeroCard
                  config={draft}
                  organization={organization}
                  totalStockValue={totalStockValue}
                  productCount={totalProductsCount}
                  isSharePreview={activeTab === 'share'}
                  onElementChange={activeTab === 'customize' && editSection === 'position' && dragMode && !!draft.templateId ? (id, x, y) => {
                    if (!['name', 'tag', 'contact', 'phone', 'email', 'logo'].includes(id)) return;
                    const element = id as CardElementId;
                    setSelectedElement(element);
                    if (typeof x === 'number' && typeof y === 'number') updatePlacement(element, { x, y });
                  } : undefined}
                />
                </ViewShot>
                </View>
              </View>

              {activeTab === 'customize' && <View style={styles.toolBar}>
                {([
                  { id: 'design' as const, label: 'Design', Icon: LayoutTemplate },
                  { id: 'details' as const, label: 'Details', Icon: Type },
                  { id: 'position' as const, label: 'Arrange', Icon: SlidersHorizontal },
                ]).map(({ id, label, Icon }) => {
                  const selected = editSection === id;
                  return <TouchableOpacity key={id} accessibilityRole="tab" accessibilityLabel={`${label} tools`} accessibilityState={{ selected }} onPress={() => { setDragMode(false); setEditSection(id); }} style={[styles.toolTab, selected && styles.toolTabActive]}>
                    <Icon size={16} color={selected ? theme.primaryText : theme.textMuted} strokeWidth={2} />
                    <Text style={[styles.toolTabText, selected && styles.toolTabTextActive]}>{label}</Text>
                  </TouchableOpacity>;
                })}
              </View>}
            </View>

            {activeTab === 'customize' ? (
              <View style={styles.formSection}>
                {editSection === 'design' && (
                  <View>
                    <View style={styles.subToolRow}>
                      {([{ id: 'templates' as const, label: 'Templates' }, { id: 'colors' as const, label: 'Colors & style' }]).map(item => <TouchableOpacity key={item.id} accessibilityRole="tab" accessibilityState={{ selected: designTool === item.id }} onPress={() => setDesignTool(item.id)} style={[styles.subTool, designTool === item.id && styles.subToolActive]}><Text style={[styles.subToolText, designTool === item.id && styles.subToolTextActive]}>{item.label}</Text></TouchableOpacity>)}
                    </View>
                    {designTool === 'templates' ? <>
                    <CardTemplatePicker theme={theme} selected={draft.templateId}
                      onSelect={(templateId, templateArtwork) => setDraft(prev => ({ ...prev, templateId, templateArtwork, elementPlacements: templateId === prev.templateId ? prev.elementPlacements : {} }))} />
                    </> : <>
                    {!!draft.templateId && !draft.templateId.startsWith('express-') && <>
                      <Text style={styles.sectionLabel}>MAIN CARD COLOR</Text>
                      <Text style={{ color: theme.textMuted, marginBottom: 8 }}>Choose a color or enter a six-digit hex code. Some background patterns will be replaced by the selected color.</Text>
                      <View style={styles.swatchRow}>
                        {[...CARD_BG_SWATCHES, { label: 'Blue', value: '#2563EB' }, { label: 'Red', value: '#DC2626' }, { label: 'Gold', value: '#F5BD47' }, { label: 'Rose', value: '#CF8296' }].map(sw => (
                          <TouchableOpacity key={sw.label} accessibilityRole="button" accessibilityLabel={`Card color ${sw.label}`} onPress={() => { setCardColorInput(sw.value); updateField('customBgColor', sw.value); }} style={[styles.swatchChip, (draft.customBgColor || '') === sw.value && styles.swatchChipActive]}>
                            <View style={[styles.swatchCircle, { backgroundColor: sw.value || '#DBDFDA', borderColor: theme.borderStrong }]} /><Text style={styles.swatchLabel}>{sw.label}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <TextInput style={styles.input} value={cardColorInput} onChangeText={value => { setCardColorInput(value); if (!value || /^#[0-9a-fA-F]{6}$/.test(value)) updateField('customBgColor', value.toUpperCase()); }} placeholder="#RRGGBB" placeholderTextColor={theme.textSubtle} autoCapitalize="characters" autoCorrect={false} maxLength={7} />
                      {cardColorInput && !/^#[0-9a-fA-F]{6}$/.test(cardColorInput) ? <Text style={{ color: theme.textMuted }}>Enter a color like #2563EB to apply it.</Text> : null}
                    </>}
                    {draft.templateId?.startsWith('express-') ? <Text style={{ color: theme.textMuted, marginBottom: 8 }}>Imported Adobe artwork is an image; its colors must be edited in Adobe Express.</Text> : null}
                    {!draft.templateId && <>
                    <Text style={styles.sectionLabel}>CARD DESIGN PRESET</Text>
                    <View style={styles.layoutGrid}>
                      {CARD_LAYOUT_OPTIONS.map((opt) => {
                        const active = (draft.layout || 'classic') === opt.id;
                        return (
                          <TouchableOpacity
                            key={opt.id}
                            style={[styles.layoutCard, active && styles.layoutCardActive, WebInteractiveStyle]}
                            onPress={() => updateField('layout', opt.id)}
                            activeOpacity={0.82}
                          >
                            <Text style={[styles.layoutTitle, active && styles.layoutTitleActive]}>
                              {opt.label}
                            </Text>
                            <Text style={[styles.layoutDesc, active && styles.layoutDescActive]} numberOfLines={1}>
                              {opt.desc}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>DECORATIVE ACCENT</Text>
                    {renderOptionChips(
                      CARD_ACCENT_OPTIONS,
                      draft.accentStyle || 'arc',
                      (val) => {
                        updateField('accentStyle', val);
                        updateField('showNeonArc', val !== 'none');
                      }
                    )}

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>CORNER STYLE</Text>
                    {renderOptionChips(
                      CARD_CORNER_OPTIONS.map((c) => ({ id: c.id, label: c.label })),
                      draft.cornerStyle || 'rounded',
                      (val) => updateField('cornerStyle', val)
                    )}

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>CARD SIZE</Text>
                    {renderOptionChips(
                      [
                        { id: 'compact', label: 'Compact' },
                        { id: 'standard', label: 'Standard' },
                        { id: 'tall', label: 'Tall' },
                      ],
                      draft.cardDensity || 'standard',
                      (val) => updateField('cardDensity', val)
                    )}

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>CARD THEME</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.themesRow}
                    >
                      {(Object.keys(HOME_CARD_THEMES) as HomeCardThemeId[]).map((tid) => {
                        const t = HOME_CARD_THEMES[tid];
                        const active = draft.themeId === tid && !draft.customBgColor;
                        return (
                          <TouchableOpacity
                            key={tid}
                            style={[
                              styles.themeChip,
                              { backgroundColor: t.cardBg, borderColor: active ? theme.primary : t.borderColor },
                              active && { borderWidth: 2 },
                              WebInteractiveStyle,
                            ]}
                            onPress={() => {
                              updateField('themeId', tid);
                              updateField('customBgColor', '');
                              setCardColorInput('');
                            }}
                            activeOpacity={0.85}
                          >
                            <View style={[styles.themeDot, { backgroundColor: t.arcStops[3] }]} />
                            <Text style={[styles.themeChipText, { color: t.textColor }]}>
                              {t.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>CUSTOM BACKGROUND COLOR</Text>
                    <View style={styles.swatchRow}>
                      {CARD_BG_SWATCHES.map((sw) => {
                        const active = (draft.customBgColor || '') === sw.value;
                        return (
                          <TouchableOpacity
                            key={sw.label}
                            style={[
                              styles.swatchChip,
                              active && styles.swatchChipActive,
                              WebInteractiveStyle,
                            ]}
                            onPress={() => { setCardColorInput(sw.value); updateField('customBgColor', sw.value); }}
                            activeOpacity={0.8}
                          >
                            <View
                              style={[
                                styles.swatchCircle,
                                {
                                  backgroundColor: sw.value || HOME_CARD_THEMES[draft.themeId].cardBg,
                                  borderColor: theme.borderStrong,
                                },
                              ]}
                            />
                            <Text style={[styles.swatchLabel, active && { color: theme.textPrimary, fontWeight: '700' }]}>
                              {sw.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <TextInput style={styles.input} value={cardColorInput} onChangeText={value => { setCardColorInput(value); if (!value || /^#[0-9a-fA-F]{6}$/.test(value)) updateField('customBgColor', value.toUpperCase()); }} placeholder="Custom color: #RRGGBB" placeholderTextColor={theme.textSubtle} autoCapitalize="characters" autoCorrect={false} maxLength={7} />
                    {cardColorInput && !/^#[0-9a-fA-F]{6}$/.test(cardColorInput) ? <Text style={{ color: theme.textMuted }}>Enter a color like #2563EB to apply it.</Text> : null}

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>ACCENT HIGHLIGHT COLOR</Text>
                    <View style={styles.swatchRow}>
                      {CARD_ACCENT_SWATCHES.map((sw) => {
                        const active = (draft.customAccentColor || '') === sw.value;
                        return (
                          <TouchableOpacity
                            key={sw.label}
                            style={[
                              styles.swatchChip,
                              active && styles.swatchChipActive,
                              WebInteractiveStyle,
                            ]}
                            onPress={() => updateField('customAccentColor', sw.value)}
                            activeOpacity={0.8}
                          >
                            <View
                              style={[
                                styles.swatchCircle,
                                {
                                  backgroundColor: sw.value || HOME_CARD_THEMES[draft.themeId].arcStops[3],
                                  borderColor: theme.borderStrong,
                                },
                              ]}
                            />
                            <Text style={[styles.swatchLabel, active && { color: theme.textPrimary, fontWeight: '700' }]}>
                              {sw.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    </>}
                    </>}
                  </View>
                )}

                {editSection === 'position' && (
                  <View>
                    {!!draft.templateId && <>
                      <Text style={styles.sectionLabel}>MOVE &amp; RESIZE CARD ELEMENTS</Text>
                      <Text style={{ color: theme.textMuted, marginBottom: 10 }}>Turn on dragging, then move text or the logo on the preview. Turn it off to scroll and adjust sizes.</Text>
                      <TouchableOpacity accessibilityRole="switch" accessibilityState={{ checked: dragMode }} onPress={() => setDragMode(value => !value)} style={{ alignSelf: 'flex-start', borderRadius: 10, borderWidth: 1, borderColor: theme.borderStrong, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 10, backgroundColor: dragMode ? theme.primary : theme.surface }}>
                        <Text style={{ color: dragMode ? theme.primaryText : theme.textPrimary, fontWeight: '700' }}>{dragMode ? 'Done moving' : 'Move elements on card'}</Text>
                      </TouchableOpacity>
                      {draft.templateId.startsWith('express-') && <Text style={{ color: theme.textMuted, marginBottom: 10 }}>Imported artwork is a single image; its embedded text cannot be moved separately.</Text>}
                      {renderOptionChips<CardElementId>([
                        { id: 'name', label: 'Name' }, { id: 'tag', label: 'Tagline' },
                        { id: 'contact', label: 'Contact' }, { id: 'phone', label: 'Phone' }, { id: 'email', label: 'Email' }, { id: 'logo', label: 'Logo' },
                      ], selectedElement, setSelectedElement)}
                      {selectedElement === 'logo' && <>
                        <Text style={[styles.sectionLabel, { marginTop: 14 }]}>LOGO BACKGROUND</Text>
                        {renderOptionChips([{ id: 'transparent', label: 'Transparent' }, { id: 'white', label: 'White' }], draft.logoBackground || 'transparent', value => updateField('logoBackground', value))}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4, marginBottom: 4 }}>
                          <TouchableOpacity
                            disabled={removingBg}
                            onPress={async () => {
                              const sourceUri = (draft as any).customLogoUrl || organization?.orgImage;
                              if (!sourceUri) {
                                showPlatformAlert('No Logo', 'Upload a store logo first to remove its background.');
                                return;
                              }
                              setRemovingBg(true);
                              if (Platform.OS === 'web') {
                                try {
                                  const dataUrl = await removeLogoBackgroundWeb(sourceUri);
                                  setDraft(prev => ({ ...prev, customLogoUrl: dataUrl, logoBackground: 'transparent' } as HomeCardConfig));
                                } catch (err: any) {
                                  showPlatformAlert('Background Removal Failed', err?.message || 'Could not process logo image.');
                                } finally {
                                  setRemovingBg(false);
                                }
                              } else {
                                setBgRemovalHtml(buildRemoveBgHtml(sourceUri));
                              }
                            }}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              borderRadius: 10,
                              borderWidth: 1,
                              borderColor: theme.borderStrong,
                              backgroundColor: theme.surface,
                              opacity: removingBg ? 0.6 : 1,
                            }}
                          >
                            {removingBg && <ActivityIndicator size="small" color={theme.primary} />}
                            <Text style={{ color: theme.textPrimary, fontSize: 12, fontWeight: '700' }}>
                              {removingBg ? 'Removing...' : 'Remove Background'}
                            </Text>
                          </TouchableOpacity>
                          {Boolean((draft as any).customLogoUrl) && (
                            <TouchableOpacity
                              onPress={() => setDraft(prev => ({ ...prev, customLogoUrl: undefined } as HomeCardConfig))}
                              style={{
                                paddingHorizontal: 12,
                                paddingVertical: 8,
                                borderRadius: 10,
                                borderWidth: 1,
                                borderColor: theme.border,
                                backgroundColor: theme.surface,
                              }}
                            >
                              <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '600' }}>Reset Logo</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 6 }}>
                          <Text style={[styles.sectionLabel, { marginBottom: 0 }]}>CROP LOGO</Text>
                          <TouchableOpacity onPress={() => updateCrop({ zoom: 1, x: 0, y: 0 })}>
                            <Text style={{ color: theme.primary, fontSize: 11.5, fontWeight: '700' }}>Reset crop</Text>
                          </TouchableOpacity>
                        </View>
                        <RangeSlider
                          label="Zoom"
                          value={draft.logoCrop?.zoom ?? 1}
                          min={1}
                          max={3}
                          step={0.05}
                          formatValue={(v) => `${Math.round(v * 100)}%`}
                          onChange={(v) => updateCrop({ zoom: v })}
                          theme={theme}
                        />
                        <RangeSlider
                          label="Pan Horizontal"
                          value={draft.logoCrop?.x ?? 0}
                          min={-50}
                          max={50}
                          step={1}
                          formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`}
                          onChange={(v) => updateCrop({ x: v })}
                          theme={theme}
                        />
                        <RangeSlider
                          label="Pan Vertical"
                          value={draft.logoCrop?.y ?? 0}
                          min={-50}
                          max={50}
                          step={1}
                          formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`}
                          onChange={(v) => updateCrop({ y: v })}
                          theme={theme}
                        />
                      </>}
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 6 }}>
                        <Text style={[styles.sectionLabel, { marginBottom: 0 }]}>POSITION &amp; SIZE</Text>
                        <TouchableOpacity onPress={() => updatePlacement(selectedElement, { x: 0, y: 0, scale: 1 })}>
                          <Text style={{ color: theme.primary, fontSize: 11.5, fontWeight: '700' }}>Reset</Text>
                        </TouchableOpacity>
                      </View>
                      <RangeSlider
                        label="Horizontal"
                        value={draft.elementPlacements?.[selectedElement]?.x ?? 0}
                        min={-100}
                        max={100}
                        step={1}
                        formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`}
                        onChange={(v) => updatePlacement(selectedElement, { x: v })}
                        theme={theme}
                      />
                      <RangeSlider
                        label="Vertical"
                        value={draft.elementPlacements?.[selectedElement]?.y ?? 0}
                        min={-100}
                        max={100}
                        step={1}
                        formatValue={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`}
                        onChange={(v) => updatePlacement(selectedElement, { y: v })}
                        theme={theme}
                      />
                      <RangeSlider
                        label="Size"
                        value={draft.elementPlacements?.[selectedElement]?.scale ?? 1}
                        min={0.5}
                        max={2}
                        step={0.05}
                        formatValue={(v) => `${Math.round(v * 100)}%`}
                        onChange={(v) => updatePlacement(selectedElement, { scale: v })}
                        theme={theme}
                      />
                    </>}
                    {!draft.templateId && <>
                    <Text style={styles.sectionLabel}>TEXT HORIZONTAL ALIGNMENT</Text>
                    {renderOptionChips(
                      [
                        { id: 'left', label: 'Left' },
                        { id: 'center', label: 'Center' },
                        { id: 'right', label: 'Right' },
                      ],
                      draft.textAlign || 'left',
                      (val) => updateField('textAlign', val)
                    )}

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>MAIN TEXT VERTICAL POSITION</Text>
                    {renderOptionChips(
                      [
                        { id: 'top', label: 'Top' },
                        { id: 'center', label: 'Middle' },
                        { id: 'bottom', label: 'Bottom' },
                      ],
                      draft.textPosition || 'center',
                      (val) => updateField('textPosition', val)
                    )}

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>STORE HEADER POSITION</Text>
                    {renderOptionChips(
                      [
                        { id: 'top', label: 'Top Bar' },
                        { id: 'bottom', label: 'Bottom Bar' },
                      ],
                      draft.headerPosition || 'top',
                      (val) => updateField('headerPosition', val)
                    )}

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>TEXT SIZE</Text>
                    {renderOptionChips(
                      [
                        { id: 'compact', label: 'Compact' },
                        { id: 'regular', label: 'Regular' },
                        { id: 'large', label: 'Large' },
                      ],
                      draft.textScale || 'regular',
                      (val) => updateField('textScale', val)
                    )}

                    </>}
                    <Text style={[styles.sectionLabel, { marginTop: 16 }]}>VISIBLE CARD ELEMENTS</Text>
                    <View style={styles.togglesCard}>
                      <View style={styles.toggleRow}>
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <Text style={styles.toggleTitle}>Show Logo</Text>
                          <Text style={styles.toggleSub}>Display your store logo on the card</Text>
                        </View>
                        <Switch
                          value={draft.showLogo}
                          onValueChange={(v) => updateField('showLogo', v)}
                          trackColor={{ false: theme.borderStrong, true: theme.green }}
                          thumbColor="#FFFFFF"
                        />
                      </View>

                      <View style={styles.toggleRow}>
                        <View style={{ flex: 1, paddingRight: 10 }}><Text style={styles.toggleTitle}>Show Contact Email</Text><Text style={styles.toggleSub}>Display the business contact email on the card</Text></View>
                        <Switch value={draft.showEmail !== false} onValueChange={(v) => updateField('showEmail', v)} trackColor={{ false: theme.borderStrong, true: theme.green }} thumbColor="#FFFFFF" />
                      </View>

                      <View style={styles.toggleRow}>
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <Text style={styles.toggleTitle}>Show Phone Number</Text>
                          <Text style={styles.toggleSub}>Display phone on card &amp; client card</Text>
                        </View>
                        <Switch
                          value={draft.showPhone}
                          onValueChange={(v) => updateField('showPhone', v)}
                          trackColor={{ false: theme.borderStrong, true: theme.green }}
                          thumbColor="#FFFFFF"
                        />
                      </View>

                      <View style={[styles.toggleRow, !Boolean(organization?.gstNumber || organization?.taxNumber) && { borderBottomWidth: 0, paddingBottom: 0 }]}>
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <Text style={styles.toggleTitle}>Show Store Address</Text>
                          <Text style={styles.toggleSub}>Display location on card &amp; client card</Text>
                        </View>
                        <Switch
                          value={draft.showAddress}
                          onValueChange={(v) => updateField('showAddress', v)}
                          trackColor={{ false: theme.borderStrong, true: theme.green }}
                          thumbColor="#FFFFFF"
                        />
                      </View>

                      {Boolean(organization?.gstNumber || organization?.taxNumber) && (
                        <View style={[styles.toggleRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                          <View style={{ flex: 1, paddingRight: 10 }}>
                            <Text style={styles.toggleTitle}>Show GSTIN</Text>
                            <Text style={styles.toggleSub}>
                              Display {organization?.gstNumber || organization?.taxNumber}
                            </Text>
                          </View>
                          <Switch
                            value={draft.showGst}
                            onValueChange={(v) => updateField('showGst', v)}
                            trackColor={{ false: theme.borderStrong, true: theme.green }}
                            thumbColor="#FFFFFF"
                          />
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {editSection === 'details' && (
                  <View>
                    <Text style={styles.sectionLabel}>CARD BADGE TAG</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.themesRow}
                    >
                      {CARD_BADGE_PRESETS.map((preset) => {
                        const active = (draft.badgeText || 'LIVE STOCK').toUpperCase() === preset;
                        return (
                          <TouchableOpacity
                            key={preset}
                            style={[styles.presetChip, active && styles.presetChipActive, WebInteractiveStyle]}
                            onPress={() => updateField('badgeText', preset)}
                            activeOpacity={0.8}
                          >
                            <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>
                              {preset}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    <TextInput
                      style={[styles.input, { marginTop: 8 }]}
                      value={draft.badgeText || ''}
                      onChangeText={(v) => updateField('badgeText', v)}
                      placeholder="Or type custom badge (e.g. WHOLESALE)"
                      placeholderTextColor={theme.textSubtle}
                      maxLength={24}
                    />

                    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>BUSINESS DETAILS</Text>
                    <Text style={styles.fieldLabel}>Card Business Name</Text>
                    <TextInput
                      style={styles.input}
                      value={draft.displayName || ''}
                      onChangeText={(v) => updateField('displayName', v)}
                      placeholder={organization?.name || 'Leave blank to use Store Name'}
                      placeholderTextColor={theme.textSubtle}
                    />

                    <Text style={styles.fieldLabel}>Tagline / Headline</Text>
                    <TextInput
                      style={styles.input}
                      value={draft.tagline || ''}
                      onChangeText={(v) => updateField('tagline', v)}
                      placeholder="e.g. Quality groceries, wholesale & retail"
                      placeholderTextColor={theme.textSubtle}
                      maxLength={80}
                    />

                    <Text style={styles.fieldLabel}>Contact Person Name</Text>
                    <TextInput
                      style={styles.input}
                      value={draft.contactName || ''}
                      onChangeText={(v) => updateField('contactName', v)}
                      placeholder="e.g. Rajesh Patel (Owner)"
                      placeholderTextColor={theme.textSubtle}
                    />

                    <Text style={styles.fieldLabel}>Phone / WhatsApp Number</Text>
                    <TextInput
                      style={styles.input}
                      value={draft.phone || ''}
                      onChangeText={(v) => updateField('phone', v)}
                      placeholder={organization?.phone || 'e.g. +91 98765 43210'}
                      placeholderTextColor={theme.textSubtle}
                      keyboardType="phone-pad"
                    />

                    <Text style={styles.fieldLabel}>Contact Email</Text>
                    <TextInput
                      style={styles.input}
                      value={draft.email || ''}
                      onChangeText={(v) => updateField('email', v)}
                      placeholder={organization?.featureDefaults?.contactEmail || 'Leave blank to use business contact email'}
                      placeholderTextColor={theme.textSubtle}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />

                    <Text style={styles.fieldLabel}>Address / Location</Text>
                    <TextInput
                      style={styles.input}
                      value={draft.address || ''}
                      onChangeText={(v) => updateField('address', v)}
                      placeholder={organization?.address || 'e.g. 12 Market Road, Surat'}
                      placeholderTextColor={theme.textSubtle}
                    />

                    <Text style={styles.fieldLabel}>Footer Note / Timings / Offer</Text>
                    <TextInput
                      style={styles.input}
                      value={draft.footerNote || ''}
                      onChangeText={(v) => updateField('footerNote', v)}
                      placeholder="e.g. Open 9 AM – 9 PM · Free Home Delivery"
                      placeholderTextColor={theme.textSubtle}
                      maxLength={70}
                    />
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.resetBtn, WebInteractiveStyle]}
                  onPress={handleReset}
                  activeOpacity={0.75}
                >
                  <RefreshIcon size={13} color={theme.redText} />
                  <Text style={styles.resetBtnText}>Reset Card to Default</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.shareSection}>
                <Text style={styles.shareHint}>
                  Send your digital visiting card to wholesale buyers, regular customers, and suppliers.
                </Text>

                <TouchableOpacity
                  style={[styles.shareCardBtn, WebInteractiveStyle]}
                  onPress={handleSharePdf}
                  disabled={isSharingPdf}
                  activeOpacity={0.85}
                >
                  <View style={[styles.shareIconCircle, { backgroundColor: theme.primary }]}>
                    {isSharingPdf ? (
                      <ActivityIndicator size="small" color={theme.primaryText} />
                    ) : (
                      <FileTextIcon size={18} color={theme.primaryText} strokeWidth={2.2} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.shareCardTitle}>Share Styled Card PDF</Text>
                    <Text style={styles.shareCardSub}>Share your selected design and client details as a PDF</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.shareCardBtn, styles.shareBtnWhatsApp, WebInteractiveStyle]}
                  onPress={handleShareWhatsApp}
                  activeOpacity={0.85}
                >
                  <View style={[styles.shareIconCircle, { backgroundColor: '#10B981' }]}>
                    <WhatsAppIcon size={18} color="#FFFFFF" strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.shareCardTitle}>Share Card Image on WhatsApp</Text>
                    <Text style={styles.shareCardSub}>Send the designed card image to a client</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.shareCardBtn, WebInteractiveStyle]}
                  onPress={handleShareApps}
                  activeOpacity={0.85}
                >
                  <View style={[styles.shareIconCircle, { backgroundColor: theme.surfaceRaised }]}>
                    <ShareIcon size={18} color={theme.textPrimary} strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.shareCardTitle}>Share Card Image via Other Apps</Text>
                    <Text style={styles.shareCardSub}>Send the designed image through any app</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.copyTextBtn, WebInteractiveStyle]}
                  onPress={handleCopyText}
                  activeOpacity={0.8}
                >
                  <Text style={styles.copyTextBtnLabel}>Copy Business Card Text</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>

          {/* Footer Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.cancelBtn, WebInteractiveStyle]}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelBtnText}>Close</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.saveBtn, isSaving && { opacity: 0.7 }, WebInteractiveStyle]}
              onPress={handleSave}
              disabled={isSaving}
              activeOpacity={0.85}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color={theme.primaryText} />
              ) : (
                <Text style={styles.saveBtnText}>Save Card</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
      {bgRemovalHtml && Platform.OS !== 'web' && (
        <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}>
          <WebView
            originWhitelist={['*']}
            source={{ html: bgRemovalHtml }}
            onMessage={(event) => {
              setBgRemovalHtml(null);
              setRemovingBg(false);
              try {
                const res = JSON.parse(event.nativeEvent.data);
                if (res?.ok && res?.dataUrl) {
                  setDraft(prev => ({ ...prev, customLogoUrl: res.dataUrl, logoBackground: 'transparent' } as HomeCardConfig));
                } else {
                  showPlatformAlert('Background Removal Failed', res?.error || 'Could not process logo image.');
                }
              } catch {
                showPlatformAlert('Background Removal Failed', 'Could not process logo image.');
              }
            }}
            onError={() => {
              setBgRemovalHtml(null);
              setRemovingBg(false);
              showPlatformAlert('Background Removal Failed', 'Could not load image processor.');
            }}
          />
        </View>
      )}
    </Modal>
  );
}

const createStyles = (theme: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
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
    sheet: {
      height: '94%',
      backgroundColor: theme.background,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: Platform.OS === 'ios' ? 24 : 14,
      borderWidth: 1,
      borderColor: theme.border,
    },
    sheetCentered: {
      width: '100%',
      maxWidth: 560,
      borderRadius: Radius.xl,
      height: '88%',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    headerBadge: {
      width: 36,
      height: 36,
      borderRadius: Radius.md,
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 16.5,
      fontWeight: '800',
      color: theme.textPrimary,
      letterSpacing: -0.3,
    },
    subtitle: {
      fontSize: 11.5,
      color: theme.textMuted,
      marginTop: 1,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: theme.surfaceRaised,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    noticeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.greenBg,
      borderWidth: 1,
      borderColor: theme.greenBorder,
      borderRadius: Radius.md,
      paddingHorizontal: 10,
      paddingVertical: 8,
      marginBottom: 10,
    },
    noticeText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.greenText,
    },
    previewHeader: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7,
    },
    previewLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    previewLabelText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, color: theme.textMuted },
    previewName: { color: theme.textSecondary, fontSize: 11, fontWeight: '600', maxWidth: '52%' },
    previewStage: {
      alignItems: 'center', justifyContent: 'center', padding: 0, marginBottom: 8,
    },
    previewCanvas: { maxWidth: '100%' },
    toolBar: { flexDirection: 'row', gap: 6, padding: 4, backgroundColor: theme.surfaceRaised, borderRadius: Radius.md, marginBottom: 10 },
    toolTab: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, borderRadius: 8 },
    toolTabActive: { backgroundColor: theme.primary },
    toolTabText: { color: theme.textMuted, fontSize: 12, fontWeight: '700' },
    toolTabTextActive: { color: theme.primaryText },
    subToolRow: { flexDirection: 'row', gap: 16, borderBottomWidth: 1, borderBottomColor: theme.border, marginBottom: 14 },
    subTool: { paddingHorizontal: 2, paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
    subToolActive: { borderBottomColor: theme.textPrimary },
    subToolText: { fontSize: 12, fontWeight: '700', color: theme.textMuted },
    subToolTextActive: { color: theme.textPrimary },
    toolsScroll: { flex: 1 },
    toolsContent: { paddingTop: 4, paddingBottom: 18 },
    sectionLabel: {
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.7,
      color: theme.textMuted,
      marginBottom: 8,
    },
    formSection: {
      paddingBottom: 12,
    },
    layoutGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    layoutCard: {
      width: '48.5%',
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: Radius.md,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    layoutCardActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    layoutTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    layoutTitleActive: {
      color: theme.primaryText,
    },
    layoutDesc: {
      fontSize: 10.5,
      color: theme.textMuted,
      marginTop: 2,
    },
    layoutDescActive: {
      color: isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.78)',
    },
    chipGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    optionPill: {
      paddingHorizontal: 13,
      paddingVertical: 7.5,
      borderRadius: Radius.pill,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    optionPillActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    optionPillText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    optionPillTextActive: {
      color: theme.primaryText,
      fontWeight: '700',
    },
    themesRow: {
      gap: 8,
      paddingBottom: 2,
    },
    themeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: Radius.md,
      borderWidth: 1,
    },
    themeDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
    },
    themeChipText: {
      fontSize: 12,
      fontWeight: '700',
    },
    swatchRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    swatchChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6.5,
      borderRadius: Radius.pill,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    swatchChipActive: {
      borderColor: theme.primary,
      backgroundColor: theme.surfaceRaised,
    },
    swatchCircle: {
      width: 13,
      height: 13,
      borderRadius: 7,
      borderWidth: 1,
    },
    swatchLabel: {
      fontSize: 11.5,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    presetChip: {
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: Radius.pill,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    presetChipActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    presetChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    presetChipTextActive: {
      color: theme.primaryText,
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
      marginBottom: 5,
      marginTop: 10,
    },
    input: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: Radius.md,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 13.5,
      color: theme.textPrimary,
      fontWeight: '500',
    },
    togglesCard: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: Radius.lg,
      padding: 13,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderBottomColor: theme.borderLight,
    },
    toggleTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    toggleSub: {
      fontSize: 11,
      color: theme.textMuted,
      marginTop: 1,
    },
    resetBtn: {
      marginTop: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: Radius.md,
      backgroundColor: theme.redBg,
      borderWidth: 1,
      borderColor: theme.redBorder,
    },
    resetBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.redText,
    },
    shareSection: {
      paddingBottom: 12,
    },
    shareHint: {
      fontSize: 12,
      color: theme.textMuted,
      marginBottom: 12,
      lineHeight: 17,
    },
    shareCardBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: Radius.lg,
      padding: 12,
      marginBottom: 10,
    },
    shareBtnWhatsApp: {
      borderColor: theme.greenBorder,
      backgroundColor: theme.greenBg,
    },
    shareIconCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
    },
    shareCardTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    shareCardSub: {
      fontSize: 11.5,
      color: theme.textMuted,
      marginTop: 1,
    },
    copyTextBtn: {
      marginTop: 2,
      paddingVertical: 11,
      borderRadius: Radius.md,
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    copyTextBtnLabel: {
      fontSize: 12.5,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    footer: {
      flexDirection: 'row',
      gap: 10,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    cancelBtn: {
      flex: 0.9,
      height: 44,
      borderRadius: Radius.md,
      backgroundColor: theme.surfaceRaised,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelBtnText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    saveBtn: {
      flex: 1.5,
      height: 44,
      borderRadius: Radius.md,
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveBtnText: {
      fontSize: 13.5,
      fontWeight: '800',
      color: theme.primaryText,
    },
  });

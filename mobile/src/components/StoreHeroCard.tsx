import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
} from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Circle, Line } from 'react-native-svg';
import { Phone, Mail } from 'lucide-react-native';
import { BusinessCardPreview } from './BusinessCardPreview';
import { templateDocument } from '../services/businessCardCatalog';
import { HomeCardConfig } from '../types';
import { HomeCardService } from '../services/homeCardService';
import { TabularNumsStyle, WebInteractiveStyle } from '../theme/colors';

interface StoreHeroCardProps {
  config: HomeCardConfig;
  organization?: any | null;
  totalStockValue?: number;
  productCount?: number;
  isSharePreview?: boolean;
  compactHome?: boolean;
  onPress?: () => void;
  onElementChange?: (id: string, x?: number, y?: number) => void;
}

export function StoreHeroCard({
  config,
  organization,
  totalStockValue = 0,
  productCount,
  isSharePreview = false,
  compactHome = false,
  onPress,
  onElementChange,
}: StoreHeroCardProps) {
  const resolved = HomeCardService.resolveCardFields(config, organization);
  const template = templateDocument(config, resolved, { compact: !isSharePreview });
  if (template) {
    const preview = <View
      pointerEvents={onElementChange ? 'auto' : 'none'}
      style={compactHome ? styles.compactHomePreview : undefined}
    >
      <BusinessCardPreview html={template} onElementChange={onElementChange} />
    </View>;
    return onPress ? <TouchableOpacity accessibilityRole="button" accessibilityLabel="Edit business card" onPress={onPress}>{preview}</TouchableOpacity> : preview;
  }
  const layout = config.layout || 'classic';
  const accentStyle = config.accentStyle || (config.showNeonArc ? 'arc' : 'none');
  const cornerRadius =
    config.cornerStyle === 'sharp' ? 10 : config.cornerStyle === 'soft' ? 24 : 20;
  const densityPadding =
    compactHome || config.cardDensity === 'compact' ? 13 : config.cardDensity === 'tall' ? 20 : 16;
  const minHeight =
    compactHome || config.cardDensity === 'compact' ? 116 : config.cardDensity === 'tall' ? 176 : 140;

  const textAlign = layout === 'executive' && !config.textAlign ? 'center' : config.textAlign || 'left';
  const alignItems =
    textAlign === 'center' ? 'center' : textAlign === 'right' ? 'flex-end' : 'flex-start';

  const textPosition = config.textPosition || 'center';
  const headerPosition = config.headerPosition || 'top';

  const scaleFactor =
    config.textScale === 'compact' ? 0.86 : config.textScale === 'large' ? 1.15 : 1;

  const showValuation = false;
  const badgeDisplay =
    isSharePreview && resolved.badgeText === 'LIVE STOCK'
      ? 'BUSINESS CARD'
      : resolved.badgeText;

  const justifyContent =
    textPosition === 'top'
      ? 'flex-start'
      : textPosition === 'bottom'
      ? 'flex-end'
      : 'space-between';

  const gradId = `storeCardGrad_${config.themeId}_${layout}`;

  const renderBrandHeader = () => (
    <View
      style={[
        styles.topRow,
        layout === 'executive' && styles.topRowCentered,
      ]}
    >
      <View
        style={[
          styles.brandGroup,
          layout === 'executive' && { justifyContent: 'center', flex: 0 },
        ]}
      >
        {config.showLogo && resolved.orgImage ? (
            <Image
              source={{ uri: resolved.orgImage }}
              style={[styles.orgThumb, { borderColor: resolved.theme.pillBorder }]}
            />
        ) : null}

        <View
          style={[
            styles.logoPill,
            {
              backgroundColor: resolved.theme.pillBg,
              borderColor: resolved.theme.pillBorder,
            },
          ]}
        >
          <Text
            style={[styles.logoText, { color: resolved.theme.pillText }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {resolved.businessName}
          </Text>
        </View>
      </View>

      <View style={[styles.badgeTag, { backgroundColor: resolved.theme.tagBg }]}>
        <Text style={[styles.badgeText, { color: resolved.theme.tagText }]}>
          {badgeDisplay}
        </Text>
      </View>
    </View>
  );

  const renderMainContent = () => (
    <View
      style={[
        styles.mainContentBox,
        layout === 'minimal' && {
          borderTopWidth: 1,
          borderTopColor: resolved.theme.pillBorder,
          paddingTop: 10,
          marginTop: 10,
        },
        layout === 'split' && styles.splitRow,
        { alignItems: layout === 'split' ? 'center' : alignItems },
      ]}
    >
      <View
        style={[
          layout === 'split' ? { flex: 1, paddingRight: 10 } : { width: '100%' },
          { alignItems },
        ]}
      >
        {showValuation ? (
          <>
            <Text
              style={[
                styles.currencySymbol,
                {
                  color: resolved.theme.textColor,
                  fontSize: Math.round(18 * scaleFactor),
                  textAlign,
                },
                TabularNumsStyle,
              ]}
            >
              ₹
              <Text
                style={[
                  styles.amountInteger,
                  {
                    color: resolved.theme.textColor,
                    fontSize: Math.round(28 * scaleFactor),
                  },
                  TabularNumsStyle,
                ]}
              >
                {Math.floor(totalStockValue).toLocaleString('en-IN')}
              </Text>
              <Text
                style={[
                  styles.amountDecimals,
                  {
                    color: resolved.theme.subTextColor,
                    fontSize: Math.round(16 * scaleFactor),
                  },
                  TabularNumsStyle,
                ]}
              >
                .00
              </Text>
            </Text>
            <Text
              style={[
                styles.subLabel,
                { color: resolved.theme.subTextColor, textAlign },
              ]}
              numberOfLines={1}
            >
              {resolved.tagline ||
                (productCount !== undefined
                  ? `Total inventory valuation · ${productCount} items`
                  : 'Total inventory valuation')}
            </Text>
          </>
        ) : (
          <>
            <Text
              style={[
                styles.businessTitle,
                {
                  color: resolved.theme.textColor,
                  fontSize: Math.round(20 * scaleFactor),
                  textAlign,
                },
              ]}
              numberOfLines={1}
            >
              {resolved.businessName}
            </Text>
            <Text
              style={[
                styles.subLabel,
                { color: resolved.theme.subTextColor, textAlign },
              ]}
              numberOfLines={2}
            >
              {resolved.tagline || 'Quality products & fast digital billing'}
            </Text>
          </>
        )}
      </View>

      {(resolved.contactName ||
        resolved.phone ||
        resolved.email ||
        resolved.address ||
        resolved.gstin ||
        resolved.footerNote) && (
        <View
          style={[
            styles.metaStrip,
            layout === 'split' && styles.metaStripSplit,
            { alignItems: layout === 'split' ? 'flex-end' : alignItems },
          ]}
        >
          {resolved.contactName ? (
            <Text
              style={[
                styles.metaLine,
                {
                  color: resolved.theme.subTextColor,
                  textAlign: layout === 'split' ? 'right' : textAlign,
                },
              ]}
              numberOfLines={1}
            >
              {resolved.contactName}
            </Text>
          ) : null}
          {resolved.phone ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Phone size={12} color={resolved.theme.subTextColor} /><Text style={[styles.metaLine, { color: resolved.theme.subTextColor }]} numberOfLines={1}>{resolved.phone}</Text></View> : null}
          {resolved.email ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Mail size={12} color={resolved.theme.subTextColor} /><Text style={[styles.metaLine, { color: resolved.theme.subTextColor }]} numberOfLines={1}>{resolved.email}</Text></View> : null}
          {resolved.address ? (
            <Text
              style={[
                styles.metaLine,
                {
                  color: resolved.theme.subTextColor,
                  textAlign: layout === 'split' ? 'right' : textAlign,
                },
              ]}
              numberOfLines={1}
            >
              {resolved.address}
            </Text>
          ) : null}
          {resolved.gstin ? (
            <Text
              style={[
                styles.metaLine,
                {
                  color: resolved.theme.subTextColor,
                  textAlign: layout === 'split' ? 'right' : textAlign,
                },
              ]}
              numberOfLines={1}
            >
              GSTIN: {resolved.gstin}
            </Text>
          ) : null}
          {resolved.footerNote ? (
            <Text
              style={[
                styles.footerLine,
                {
                  color: resolved.theme.pillText,
                  textAlign: layout === 'split' ? 'right' : textAlign,
                },
              ]}
              numberOfLines={1}
            >
              {resolved.footerNote}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );

  const renderAccentDecoration = () => {
    if (accentStyle === 'none') return null;

    if (accentStyle === 'orb') {
      return (
        <View style={styles.decorationContainer} pointerEvents="none">
          <Svg width={130} height={110} viewBox="0 0 130 110">
            <Circle
              cx={112}
              cy={92}
              r={54}
              fill={resolved.theme.arcStops[3]}
              fillOpacity={0.14}
            />
            <Circle
              cx={112}
              cy={92}
              r={32}
              fill={resolved.theme.arcStops[2]}
              fillOpacity={0.18}
            />
          </Svg>
        </View>
      );
    }

    if (accentStyle === 'grid') {
      return (
        <View style={styles.decorationContainer} pointerEvents="none">
          <Svg width={110} height={80} viewBox="0 0 110 80">
            <Line x1={30} y1={80} x2={110} y2={0} stroke={resolved.theme.pillBorder} strokeWidth={1} />
            <Line x1={55} y1={80} x2={110} y2={25} stroke={resolved.theme.pillBorder} strokeWidth={1} />
            <Line x1={80} y1={80} x2={110} y2={50} stroke={resolved.theme.pillBorder} strokeWidth={1} />
          </Svg>
        </View>
      );
    }

    // Default: 'arc'
    return (
      <View style={styles.decorationContainer} pointerEvents="none">
        <Svg width={104} height={70} viewBox="0 0 130 95">
          <Defs>
            <LinearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={resolved.theme.arcStops[0]} />
              <Stop offset="30%" stopColor={resolved.theme.arcStops[1]} />
              <Stop offset="55%" stopColor={resolved.theme.arcStops[2]} />
              <Stop offset="75%" stopColor={resolved.theme.arcStops[3]} />
              <Stop offset="100%" stopColor={resolved.theme.arcStops[4]} />
            </LinearGradient>
          </Defs>
          <Path
            d="M 125 90 A 62 62 0 0 0 10 90"
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={12}
            strokeLinecap="round"
          />
        </Svg>
      </View>
    );
  };

  const cardInner = (
    <>
      {headerPosition === 'top' ? (
        <>
          {renderBrandHeader()}
          {renderMainContent()}
        </>
      ) : (
        <>
          {renderMainContent()}
          <View style={{ marginTop: 12 }}>{renderBrandHeader()}</View>
        </>
      )}
      {renderAccentDecoration()}
    </>
  );

  const cardStyle = [
    styles.card,
    {
      backgroundColor: resolved.theme.cardBg,
      borderColor: resolved.theme.borderColor,
      borderRadius: cornerRadius,
      padding: densityPadding,
      minHeight,
      justifyContent: justifyContent as any,
    },
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Customize store overview card"
        style={[cardStyle, WebInteractiveStyle]}
      >
        {cardInner}
      </TouchableOpacity>
    );
  }

  return <View style={cardStyle}>{cardInner}</View>;
}

const styles = StyleSheet.create({
  compactHomePreview: {
    width: '92%',
    alignSelf: 'center',
  },
  card: {
    borderWidth: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    zIndex: 2,
  },
  topRowCentered: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  orgThumb: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1,
  },
  monogramBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    fontSize: 10,
    fontWeight: '800',
  },
  logoPill: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: '75%',
  },
  logoText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  badgeTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  mainContentBox: {
    marginTop: 12,
    zIndex: 2,
    width: '100%',
  },
  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  currencySymbol: {
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  amountInteger: {
    fontWeight: '800',
  },
  amountDecimals: {
    fontWeight: '600',
  },
  businessTitle: {
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 3,
  },
  metaStrip: {
    marginTop: 8,
    gap: 2,
    width: '100%',
  },
  metaStripSplit: {
    width: 'auto',
    maxWidth: '46%',
    marginTop: 0,
  },
  metaLine: {
    fontSize: 11,
    fontWeight: '500',
  },
  footerLine: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  decorationContainer: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    zIndex: 1,
  },
});

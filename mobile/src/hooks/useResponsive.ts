import { useWindowDimensions, Platform } from 'react-native';

export interface ResponsiveLayout {
  width: number;
  height: number;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isWide: boolean;
  isWeb: boolean;
  contentMaxWidth: number;
  posGridColumns: number;
  cardGridColumns: number;
}

/**
 * Provides responsive viewport breakpoints for mobile, tablet, and desktop web.
 */
export function useResponsive(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  const isMobile = width < 640;
  const isTablet = width >= 640 && width < 1024;
  const isDesktop = width >= 1024;
  const isWide = width >= 1280;

  const posGridColumns = width >= 1200 ? 4 : width >= 840 ? 3 : 2;
  const cardGridColumns = width >= 900 ? 2 : 1;
  const contentMaxWidth = isDesktop ? 1160 : isTablet ? 780 : width;

  return {
    width,
    height,
    isMobile,
    isTablet,
    isDesktop,
    isWide,
    isWeb: Platform.OS === 'web',
    contentMaxWidth,
    posGridColumns,
    cardGridColumns,
  };
}

import { Dimensions, Platform, TextStyle, ViewStyle } from 'react-native';

/**
 * Sistem Desain: Clean Daylight & Natural Forest V2.0 (DESIGN_V2.md)
 * Palet terang yang tenang, garis pembatas tipis 1px (#ECEEEB), bayangan mikro,
 * dan aksen hijau hutan alami (#1B6B43).
 */
export const ThemeColors = {
  // Brand Forest Green & Soft Sage (V2.0)
  primary: '#1B6B43',
  primaryDark: '#143324',
  primaryLight: '#238253',
  primaryContainer: '#1B6B43',
  onPrimary: '#FFFFFF',
  onPrimaryDark: '#FFFFFF',
  onPrimaryLight: '#FFFFFF',
  onPrimaryContainer: '#D8EFE2',
  primaryFixed: '#E6F2EA',
  primaryFixedDim: '#C6E3D1',
  onPrimaryFixed: '#103B25',
  onPrimaryFixedVariant: '#1B6B43',

  // Secondary & Accents
  secondary: '#1B6B43',
  onSecondary: '#FFFFFF',
  secondaryFixed: '#E6F2EA',
  secondaryFixedDim: '#C6E3D1',
  secondaryContainer: '#E6F2EA',
  onSecondaryContainer: '#1B6B43',
  onSecondaryFixed: '#103B25',
  onSecondaryFixedVariant: '#1B6B43',
  tertiary: '#374151',
  tertiaryContainer: '#4B5563',

  // Navigation & Shell (Clean Daylight White Bars & Floating Pill)
  headerBackground: '#FFFFFF',
  onHeader: '#111827',
  onHeaderSubtitle: '#6B7280',
  tabBarBackground: '#FFFFFF',
  tabBarActive: '#1B6B43',
  tabBarInactive: '#6B7280',
  tabBarActivePill: '#1B6B43',
  onTabBarActivePill: '#FFFFFF',

  // Surfaces & Daylight Canvas (V2.0)
  background: '#F7F8F6',
  onBackground: '#111827',
  backgroundLight: '#FFFFFF',
  surfaceSage: '#EEF5F0',
  onSurfaceSage: '#1B6B43',
  surfaceSageLight: '#EEF5F0',
  surface: '#FFFFFF',
  onSurface: '#111827',
  surfaceVariant: '#F7F8F6',
  onSurfaceVariant: '#6B7280',
  surfaceLow: '#F2F4F1',
  surfaceContainer: '#F7F8F6',
  surfaceHigh: '#E6E9E5',
  surfaceHighest: '#D5DAD4',
  surfaceTintGreen: '#EEF5F0',
  surfaceDarkCard: '#143324',

  // Text & Content
  text: '#111827',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  onDark: '#FFFFFF',
  onDarkSecondary: '#A7C4B5',

  // Outlines & Borders (V2.0)
  outline: '#ECEEEB',
  outlineStrong: '#D1D5DB',
  border: '#ECEEEB',
  borderLight: '#F3F4F2',
  outlineVariant: '#D1D5DB',

  // Status & Financial Semantics (V2.0)
  profit: '#1B6B43',
  success: '#1B6B43',
  loss: '#DC2626',
  warning: '#D97706',
  warningContainer: '#FEF3C7',
  onWarningContainer: '#92400E',
  error: '#DC2626',
  errorContainer: '#FEE2E2',
  onErrorContainer: '#991B1B',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  gutterMd: 12,
  md: 16,
  gutterXl: 20,
  lg: 24,
  xl: 32,
  gutter: 16,
  margin: 16,
  bottomClearance: 112,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  card: 20,
  hero: 24,
  sheetTop: 28,
  xl: 20,
  xxl: 24,
  full: 9999,
};

export const FontFamilies = {
  displaySemiBold: 'PlusJakartaSans_600SemiBold',
  displayBold: 'PlusJakartaSans_700Bold',
  bodyRegular: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
};

export const Typography = {
  fontDisplay: Platform.select({
    ios: FontFamilies.displayBold,
    android: FontFamilies.displayBold,
    default: 'Plus Jakarta Sans, sans-serif',
  }),
  fontBody: Platform.select({
    ios: FontFamilies.bodyRegular,
    android: FontFamilies.bodyRegular,
    default: 'Inter, sans-serif',
  }),

  displayLg: {
    fontSize: 32,
    fontWeight: '700' as TextStyle['fontWeight'],
    lineHeight: 38,
    letterSpacing: -0.5,
    color: ThemeColors.text,
  },
  headlineLg: {
    fontSize: 22,
    fontWeight: '700' as TextStyle['fontWeight'],
    lineHeight: 28,
    letterSpacing: -0.3,
    color: ThemeColors.text,
  },
  headlineMd: {
    fontSize: 18,
    fontWeight: '700' as TextStyle['fontWeight'],
    lineHeight: 24,
    letterSpacing: -0.2,
    color: ThemeColors.text,
  },
  titleMd: {
    fontSize: 16,
    fontWeight: '700' as TextStyle['fontWeight'],
    lineHeight: 22,
    letterSpacing: -0.1,
    color: ThemeColors.text,
  },
  titleSm: {
    fontSize: 14,
    fontWeight: '600' as TextStyle['fontWeight'],
    lineHeight: 20,
    letterSpacing: 0,
    color: ThemeColors.text,
  },
  headlineSm: {
    fontSize: 16,
    fontWeight: '600' as TextStyle['fontWeight'],
    lineHeight: 24,
    color: ThemeColors.text,
  },
  bodyLg: {
    fontSize: 16,
    fontWeight: '400' as TextStyle['fontWeight'],
    lineHeight: 24,
    color: ThemeColors.text,
  },
  bodyMd: {
    fontSize: 14,
    fontWeight: '400' as TextStyle['fontWeight'],
    lineHeight: 20,
    color: ThemeColors.textSecondary,
  },
  bodySm: {
    fontSize: 12,
    fontWeight: '400' as TextStyle['fontWeight'],
    lineHeight: 16,
    color: ThemeColors.textSecondary,
  },
  labelLg: {
    fontSize: 14,
    fontWeight: '600' as TextStyle['fontWeight'],
    lineHeight: 20,
    color: ThemeColors.text,
  },
  labelMd: {
    fontSize: 12,
    fontWeight: '600' as TextStyle['fontWeight'],
    lineHeight: 16,
    letterSpacing: 0.1,
    color: ThemeColors.text,
  },
  labelSm: {
    fontSize: 11,
    fontWeight: '600' as TextStyle['fontWeight'],
    lineHeight: 14,
    letterSpacing: 0.2,
  },
  currencyDisplay: {
    fontSize: 22,
    fontWeight: '700' as TextStyle['fontWeight'],
    lineHeight: 28,
    color: ThemeColors.primary,
  },
};

export const Shadows = {
  card: {
    borderWidth: 1,
    borderColor: '#ECEEEB',
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  } as ViewStyle,
  hero: {
    shadowColor: '#143324',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 6,
  } as ViewStyle,
  floatingTabBar: {
    borderWidth: 1,
    borderColor: '#ECEEEB',
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 8,
  } as ViewStyle,
  fab: {
    shadowColor: '#1B6B43',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  } as ViewStyle,
  sheetTop: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 6,
  } as ViewStyle,
  button: {
    shadowColor: '#143324',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  } as ViewStyle,
  subtle: {
    borderWidth: 1,
    borderColor: '#ECEEEB',
    elevation: 0,
    shadowOpacity: 0,
  } as ViewStyle,
};

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const Layout = {
  window: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  isSmallDevice: SCREEN_WIDTH < 375,
  isMediumDevice: SCREEN_WIDTH >= 375 && SCREEN_WIDTH < 414,
  isLargeDevice: SCREEN_WIDTH >= 414,
  maxContentWidth: 480,
};

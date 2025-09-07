/**
 * Flush Finder App - Modern Figma-Style Color System
 * Designed for accessibility, visual hierarchy, and modern aesthetics
 */

// Primary Brand Colors - Modern gradient-friendly palette
const primaryBlue = '#1E40AF';      // Deep blue for primary actions
const secondaryBlue = '#3B82F6';    // Bright blue for secondary elements
const accentPurple = '#8B5CF6';     // Purple accent for premium features
const accentTeal = '#06B6D4';       // Teal for fresh, clean feeling

// Status & Semantic Colors
const successGreen = '#059669';     // Success states
const warningOrange = '#F59E0B';    // Warnings/info
const errorRed = '#DC2626';         // Errors/danger
const infoBlue = '#0EA5E9';         // Information

// Neutral Palette - Modern grays
const gray50 = '#F8FAFC';
const gray100 = '#F1F5F9';
const gray200 = '#E2E8F0';
const gray300 = '#CBD5E1';
const gray400 = '#94A3B8';
const gray500 = '#64748B';
const gray600 = '#475569';
const gray700 = '#334155';
const gray800 = '#1E293B';
const gray900 = '#0F172A';

// Surface Colors
const surface = '#FFFFFF';
const surfaceVariant = '#F8FAFC';
const surfaceDisabled = '#F1F5F9';

// Shadow & Elevation
export const Shadows = {
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  large: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
};

// Typography Scale
export const Typography = {
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  },
  weights: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extrabold: '800',
  },
};

export const Colors = {
  light: {
    // Text & Content
    text: gray900,
    textSecondary: gray600,
    textMuted: gray400,
    
    // Backgrounds
    background: surface,
    backgroundSecondary: gray50,
    backgroundTertiary: gray100,
    
    // Core Brand Colors
    primary: primaryBlue,
    primaryLight: secondaryBlue,
    primaryDark: '#1E3A8A',
    secondary: accentTeal,
    accent: accentPurple,
    
    // Semantic Colors
    success: successGreen,
    warning: warningOrange,
    error: errorRed,
    info: infoBlue,
    
    // UI Components
    cardBackground: surface,
    cardBackgroundSecondary: surfaceVariant,
    borderColor: gray200,
    borderColorLight: gray100,
    divider: gray200,
    
    // Interactive Elements
    buttonPrimary: primaryBlue,
    buttonSecondary: gray100,
    buttonTertiary: 'transparent',
    inputBackground: surface,
    inputBorder: gray300,
    inputFocused: primaryBlue,
    
    // Navigation
    tabBackground: surface,
    tabIconDefault: gray400,
    tabIconSelected: primaryBlue,
    
    // Status Colors (Toilet Types)
    free: successGreen,
    freeLight: '#ECFDF5',
    lowCost: warningOrange,
    lowCostLight: '#FFFBEB',
    premium: accentPurple,
    premiumLight: '#F3E8FF',
    
    // Legacy Support
    tint: primaryBlue,
    icon: gray500,
    danger: errorRed,
  },
  dark: {
    // Text & Content
    text: gray50,
    textSecondary: gray300,
    textMuted: gray500,
    
    // Backgrounds
    background: gray900,
    backgroundSecondary: gray800,
    backgroundTertiary: gray700,
    
    // Core Brand Colors
    primary: secondaryBlue,
    primaryLight: '#60A5FA',
    primaryDark: primaryBlue,
    secondary: accentTeal,
    accent: accentPurple,
    
    // Semantic Colors
    success: '#10B981',
    warning: '#FBBF24',
    error: '#F87171',
    info: '#38BDF8',
    
    // UI Components
    cardBackground: gray800,
    cardBackgroundSecondary: gray700,
    borderColor: gray600,
    borderColorLight: gray700,
    divider: gray600,
    
    // Interactive Elements
    buttonPrimary: secondaryBlue,
    buttonSecondary: gray700,
    buttonTertiary: 'transparent',
    inputBackground: gray800,
    inputBorder: gray600,
    inputFocused: secondaryBlue,
    
    // Navigation
    tabBackground: gray900,
    tabIconDefault: gray500,
    tabIconSelected: secondaryBlue,
    
    // Status Colors (Toilet Types)
    free: '#10B981',
    freeLight: '#064E3B',
    lowCost: '#FBBF24',
    lowCostLight: '#92400E',
    premium: '#A855F7',
    premiumLight: '#581C87',
    
    // Legacy Support
    tint: secondaryBlue,
    icon: gray400,
    danger: '#F87171',
  },
};

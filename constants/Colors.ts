/**
 * Flush Finder App Color Scheme - Consistent bathroom/toilet finder theme
 */

const primaryBlue = '#2563eb';      // Main blue for primary actions
const secondaryBlue = '#3b82f6';    // Lighter blue for secondary elements
const accentPink = '#ec4899';       // Pink accent for highlights
const warningRed = '#ef4444';       // Red for alerts/warnings
const successGreen = '#10b981';     // Green for success states
const warningYellow = '#f59e0b';    // Yellow for warnings/info
const neutralGray = '#6b7280';      // Gray for neutral elements

export const Colors = {
  light: {
    // Basic theme colors
    text: '#000000',
    background: '#2563eb',
    tint: primaryBlue,
    icon: neutralGray,
    tabIconDefault: neutralGray,
    tabIconSelected: primaryBlue,
    
    // Flush Finder specific colors
    primary: primaryBlue,
    secondary: secondaryBlue,
    accent: accentPink,
    success: successGreen,
    warning: warningYellow,
    danger: warningRed,
    
    // UI element colors
    cardBackground: '#f8fafc',
    borderColor: '#e5e7eb',
    inputBackground: '#f9fafb',
    buttonPrimary: primaryBlue,
    buttonSecondary: '#f1f5f9',
    
    // Status colors
    free: successGreen,
    lowCost: warningYellow,
    premium: accentPink,
  },
  dark: {
    // Basic theme colors
    text: '#f9fafb',
    background: '#111827',
    tint: secondaryBlue,
    icon: '#9ca3af',
    tabIconDefault: '#9ca3af',
    tabIconSelected: secondaryBlue,
    
    // Flush Finder specific colors
    primary: secondaryBlue,
    secondary: primaryBlue,
    accent: accentPink,
    success: successGreen,
    warning: warningYellow,
    danger: warningRed,
    
    // UI element colors
    cardBackground: '#1f2937',
    borderColor: '#374151',
    inputBackground: '#374151',
    buttonPrimary: secondaryBlue,
    buttonSecondary: '#374151',
    
    // Status colors
    free: successGreen,
    lowCost: warningYellow,
    premium: accentPink,
  },
};

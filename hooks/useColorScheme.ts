import { useColorScheme as useRNColorScheme } from 'react-native';

export function useColorScheme() {
  try {
    return useRNColorScheme();
  } catch (error) {
    // Fallback to light mode if useColorScheme is not available
    console.warn('useColorScheme not available, falling back to light mode');
    return 'light';
  }
}

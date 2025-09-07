import { useMemo } from 'react';
import { View, type ViewProps } from 'react-native';

import { useThemeColor } from '@/hooks/useThemeColor';

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
};

export function ThemedView({ style, lightColor, darkColor, ...otherProps }: ThemedViewProps) {
  const themeProps = useMemo(() => ({ light: lightColor, dark: darkColor }), [lightColor, darkColor]);
  const backgroundColor = useThemeColor(themeProps, 'background');

  return <View style={[{ backgroundColor }, style]} {...otherProps} />;
}

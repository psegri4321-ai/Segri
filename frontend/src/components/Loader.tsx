import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '../ThemeProvider';

export default function Loader({ size = 'large' }: { size?: 'small' | 'large' }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator size={size} color={colors.primary} />
    </View>
  );
}

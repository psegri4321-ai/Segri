import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../ThemeProvider';
import { radius, spacing, typography } from '../theme';

interface Props {
  label: string;
  color?: string;
  textColor?: string;
  onPress?: () => void;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
  testID?: string;
}

export default function Badge({ label, color, textColor, onPress, icon, size = 'md', testID }: Props) {
  const { colors } = useTheme();
  const bg = color || colors.surfaceMuted;
  const fg = textColor || colors.textPrimary;
  const Wrap: any = onPress ? Pressable : View;
  return (
    <Wrap
      testID={testID}
      onPress={onPress}
      style={[
        styles.badge,
        {
          backgroundColor: bg,
          paddingVertical: size === 'sm' ? 3 : 5,
          paddingHorizontal: size === 'sm' ? 8 : 10,
        },
      ]}
    >
      {icon}
      <Text style={[styles.text, { color: fg, fontSize: size === 'sm' ? 11 : 12 }]} numberOfLines={1}>
        {label}
      </Text>
    </Wrap>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
  },
  text: {
    ...typography.caption,
  },
});

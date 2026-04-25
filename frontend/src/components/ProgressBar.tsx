import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../ThemeProvider';

interface Props {
  value: number; // 0-100
  height?: number;
  color?: string;
  bgColor?: string;
}

export default function ProgressBar({ value, height = 10, color, bgColor }: Props) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View
      style={[
        styles.track,
        {
          backgroundColor: bgColor || colors.surfaceMuted,
          height,
          borderRadius: height / 2,
        },
      ]}
    >
      <View
        style={[
          styles.fill,
          {
            backgroundColor: color || colors.primary,
            width: `${pct}%`,
            borderRadius: height / 2,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden' },
  fill: { height: '100%' },
});

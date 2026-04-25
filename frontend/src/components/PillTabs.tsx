import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../ThemeProvider';
import { radius, spacing, typography } from '../theme';

interface Option {
  value: string;
  label: string;
}

interface Props {
  options: Option[];
  value: string;
  onChange: (v: string) => void;
  testIDPrefix?: string;
}

export default function PillTabs({ options, value, onChange, testIDPrefix }: Props) {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {options.map(o => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={testIDPrefix ? `${testIDPrefix}-${o.value}` : undefined}
            onPress={() => onChange(o.value)}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.primary : colors.surfaceMuted,
              },
            ]}
          >
            <Text
              style={[
                styles.txt,
                { color: active ? '#fff' : colors.textPrimary },
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
      <View style={{ width: spacing.lg }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    flexDirection: 'row',
  },
  chip: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
  },
  txt: {
    ...typography.bodyBold,
    fontSize: 13,
  },
});

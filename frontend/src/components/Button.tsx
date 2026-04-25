import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../ThemeProvider';
import { radius, spacing, typography } from '../theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
type Size = 'md' | 'sm' | 'lg';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ComponentProps<typeof Feather>['name'];
  fullWidth?: boolean;
  style?: ViewStyle;
  testID?: string;
}

export default function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled,
  loading,
  icon,
  fullWidth,
  style,
  testID,
}: Props) {
  const { colors } = useTheme();
  const heights = { sm: 40, md: 52, lg: 60 };
  const fontSizes = { sm: 14, md: 16, lg: 17 };

  let bg = colors.primary;
  let fg = '#fff';
  let border: string | undefined;

  if (variant === 'secondary') {
    bg = 'transparent';
    fg = colors.textPrimary;
    border = colors.border;
  } else if (variant === 'ghost') {
    bg = 'transparent';
    fg = colors.primary;
  } else if (variant === 'danger') {
    bg = colors.error;
    fg = '#fff';
  } else if (variant === 'accent') {
    bg = colors.accent;
    fg = '#1F2937';
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          borderColor: border || 'transparent',
          borderWidth: border ? 1.5 : 0,
          height: heights[size],
          paddingHorizontal: spacing.lg,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          width: fullWidth ? '100%' : undefined,
          borderRadius: radius.full,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Feather name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
          <Text style={[styles.label, { color: fg, fontSize: fontSizes[size] }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  label: {
    ...typography.bodyBold,
  },
});

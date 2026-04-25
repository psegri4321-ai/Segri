import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, usePathname } from 'expo-router';
import { useTheme } from '../ThemeProvider';
import { shadow } from '../theme';

export default function MentorFAB({ testID = 'ai-mentor-fab' }: { testID?: string }) {
  const { colors } = useTheme();
  const router = useRouter();
  const path = usePathname();

  // hide on mentor screen and auth flows
  if (
    path?.includes('/mentor') ||
    path?.includes('/login') ||
    path?.includes('/signup') ||
    path?.includes('/onboarding') ||
    path === '/'
  ) {
    return null;
  }

  return (
    <View pointerEvents="box-none" style={styles.wrap}>
      <Pressable
        testID={testID}
        onPress={() => router.push('/mentor')}
        style={({ pressed }) => [
          styles.fab,
          { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
          shadow.fab as any,
        ]}
      >
        <MaterialCommunityIcons name="brain" size={28} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 18,
    bottom: 100,
    zIndex: 999,
  },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

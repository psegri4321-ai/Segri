import React from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../../src/ThemeProvider';
import { useAuth } from '../../src/AuthProvider';
import { api } from '../../src/api';
import Card from '../../src/components/Card';
import Button from '../../src/components/Button';
import { radius, spacing, typography } from '../../src/theme';
import { GRADE_LABEL } from '../../src/constants';

export default function ProfileScreen() {
  const { colors, mode, setMode } = useTheme();
  const { profile, signout } = useAuth();
  const router = useRouter();

  const onLogout = () => {
    Alert.alert('Sair?', 'Tem certeza que quer sair da conta?', [
      { text: 'Cancelar' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          await signout();
          router.replace('/login');
        },
      },
    ]);
  };

  const onDelete = () => {
    Alert.alert(
      'Excluir conta',
      'Tem certeza? Todos os seus dados serão apagados e essa ação não pode ser desfeita.',
      [
        { text: 'Cancelar' },
        {
          text: 'Excluir tudo',
          style: 'destructive',
          onPress: async () => {
            await api.delete('/auth/me');
            await signout();
            router.replace('/signup');
          },
        },
      ]
    );
  };

  if (!profile) return null;

  const xp = profile.xp || 0;
  const level = profile.level || 1;

  const Item = ({
    icon, label, onPress, danger, right, testID,
  }: any) => (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={[styles.item, { borderColor: colors.border }]}
    >
      <Feather name={icon} size={20} color={danger ? colors.error : colors.textPrimary} />
      <Text style={{ flex: 1, color: danger ? colors.error : colors.textPrimary, fontSize: 15, fontWeight: '600' }}>
        {label}
      </Text>
      {right || <Feather name="chevron-right" size={18} color={colors.textMuted} />}
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}>
        <Text style={[typography.h2, { color: colors.textPrimary }]}>Perfil</Text>

        <Card style={{ marginTop: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
              <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>
                {profile.name?.[0]?.toUpperCase() || '?'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[typography.h3, { color: colors.textPrimary }]} numberOfLines={1}>
                {profile.name}
              </Text>
              <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={1}>
                {profile.email}
              </Text>
              <Text style={[typography.small, { color: colors.textMuted, marginTop: 2 }]} numberOfLines={1}>
                {GRADE_LABEL[profile.grade] || profile.grade}{profile.school ? ` • ${profile.school}` : ''}
              </Text>
            </View>
          </View>
          <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
            <View style={styles.stat}>
              <Text style={[typography.h3, { color: colors.primary }]}>{xp}</Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>XP</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[typography.h3, { color: colors.warning }]}>{level}</Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>NÍVEL</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[typography.h3, { color: colors.success }]}>{profile.streak || 0}</Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>STREAK</Text>
            </View>
          </View>
        </Card>

        <Text style={[typography.caption, { color: colors.textSecondary, marginTop: spacing.xl, marginBottom: spacing.sm }]}>
          ESTUDOS
        </Text>
        <Item testID="link-progress" icon="bar-chart-2" label="Meu progresso" onPress={() => router.push('/progress')} />
        <Item testID="link-reviews" icon="refresh-cw" label="Revisões" onPress={() => router.push('/reviews')} />
        <Item testID="link-exams" icon="calendar" label="Provas e trabalhos" onPress={() => router.push('/exams')} />
        <Item testID="link-essays" icon="edit-3" label="Redação" onPress={() => router.push('/redacao')} />

        <Text style={[typography.caption, { color: colors.textSecondary, marginTop: spacing.xl, marginBottom: spacing.sm }]}>
          CONTA
        </Text>
        <Item testID="link-edit-profile" icon="user" label="Editar perfil" onPress={() => router.push('/settings')} />
        <Item
          testID="theme-toggle"
          icon={mode === 'dark' ? 'moon' : mode === 'light' ? 'sun' : 'smartphone'}
          label={`Tema: ${mode === 'system' ? 'Automático' : mode === 'dark' ? 'Escuro' : 'Claro'}`}
          onPress={() => {
            const next = mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light';
            setMode(next);
          }}
          right={<Feather name="repeat" size={16} color={colors.textMuted} />}
        />

        <View style={{ marginTop: spacing.xl }}>
          <Button
            label="Sair da conta"
            testID="logout-button"
            variant="secondary"
            icon="log-out"
            onPress={onLogout}
            fullWidth
          />
        </View>
        <View style={{ marginTop: spacing.md }}>
          <Button
            label="Excluir conta e dados"
            testID="delete-account-button"
            variant="danger"
            icon="trash-2"
            onPress={onDelete}
            fullWidth
          />
        </View>

        <View style={[styles.privacyBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
          <MaterialCommunityIcons name="shield-check" size={20} color={colors.success} />
          <Text style={[typography.small, { color: colors.textSecondary, flex: 1 }]}>
            Seus dados são privados. Não compartilhamos com outros alunos.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    justifyContent: 'space-between',
  },
  stat: { alignItems: 'center', flex: 1 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    minHeight: 56,
  },
  privacyBox: {
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});

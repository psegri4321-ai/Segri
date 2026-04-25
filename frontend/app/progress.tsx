import React, { useCallback, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTheme } from '../src/ThemeProvider';
import { api } from '../src/api';
import Card from '../src/components/Card';
import Loader from '../src/components/Loader';
import ScreenHeader from '../src/components/ScreenHeader';
import ProgressBar from '../src/components/ProgressBar';
import { radius, spacing, typography } from '../src/theme';

export default function ProgressScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const d = await api.get('/analytics');
      setData(d);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading || !data) return <Loader />;

  const blocks = [
    { label: 'XP total', value: data.xp, color: colors.primary, icon: '⚡' },
    { label: 'Streak', value: data.streak, color: colors.warning, icon: '🔥' },
    { label: 'Flashcards', value: data.flashcards_total, color: colors.info, icon: '🃏' },
    { label: 'Dominados', value: data.flashcards_mastered, color: colors.success, icon: '⭐' },
    { label: 'Quizzes', value: data.quiz_attempts, color: colors.accent, icon: '✓' },
    { label: 'Blocos feitos', value: data.blocks_done, color: '#A855F7', icon: '📚' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScreenHeader title="Meu progresso" onBack={() => router.back()} />

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}>
        <Card>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>NÍVEL ATUAL</Text>
          <Text style={[typography.h1, { color: colors.textPrimary, marginTop: 4 }]}>{data.level}</Text>
          <Text style={[typography.small, { color: colors.textMuted, marginBottom: spacing.md }]}>
            {data.xp % 100} / 100 XP para o próximo nível
          </Text>
          <ProgressBar value={data.xp % 100} />
        </Card>

        <View style={styles.grid}>
          {blocks.map(b => (
            <View key={b.label} style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={{ fontSize: 22 }}>{b.icon}</Text>
              <Text style={[typography.h2, { color: b.color, marginTop: 4 }]}>{b.value}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{b.label}</Text>
            </View>
          ))}
        </View>

        <Text style={[typography.h4, { color: colors.textPrimary, marginTop: spacing.xl, marginBottom: spacing.md }]}>
          Acurácia por matéria
        </Text>
        {data.by_subject.length === 0 ? (
          <Card>
            <Text style={{ color: colors.textSecondary }}>
              Faça seu primeiro quiz para ver sua evolução por matéria!
            </Text>
          </Card>
        ) : (
          data.by_subject.map((s: any) => (
            <Card key={s.subject_id} style={{ marginBottom: spacing.sm }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm }}>
                <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{s.subject_name}</Text>
                <Text style={{ color: s.avg_accuracy >= 60 ? colors.success : colors.error, fontWeight: '700' }}>
                  {s.avg_accuracy}%
                </Text>
              </View>
              <ProgressBar
                value={s.avg_accuracy}
                color={s.avg_accuracy >= 70 ? colors.success : s.avg_accuracy >= 50 ? colors.warning : colors.error}
              />
              <Text style={[typography.small, { color: colors.textMuted, marginTop: 4 }]}>
                {s.attempts} {s.attempts === 1 ? 'tentativa' : 'tentativas'}
              </Text>
            </Card>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  statCard: {
    flex: 1,
    minWidth: '46%',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
});

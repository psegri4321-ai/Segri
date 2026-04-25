import React, { useCallback, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../src/ThemeProvider';
import { api } from '../src/api';
import Card from '../src/components/Card';
import Button from '../src/components/Button';
import Loader from '../src/components/Loader';
import ScreenHeader from '../src/components/ScreenHeader';
import { radius, spacing, typography } from '../src/theme';

export default function ReviewsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [summary, setSummary] = useState<any>(null);
  const [byNotebook, setByNotebook] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [s, dueCards, notebooks] = await Promise.all([
        api.get<any>('/reviews/summary'),
        api.get<any[]>('/flashcards', { due_only: true }),
        api.get<any[]>('/notebooks'),
      ]);
      setSummary(s);
      // group due cards by notebook
      const map: Record<string, { id: string; title: string; count: number }> = {};
      for (const c of dueCards) {
        const nb = notebooks.find(n => n.id === c.notebook_id);
        if (!nb) continue;
        if (!map[c.notebook_id]) map[c.notebook_id] = { id: c.notebook_id, title: nb.title, count: 0 };
        map[c.notebook_id].count += 1;
      }
      setByNotebook(Object.values(map));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading || !summary) return <Loader />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScreenHeader title="Revisões" subtitle="Repetição espaçada" onBack={() => router.back()} />

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}>
        <View style={styles.row}>
          <Card style={{ flex: 1, backgroundColor: summary.overdue > 0 ? colors.errorSoft : colors.surface }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>ATRASADAS</Text>
            <Text style={[typography.h1, { color: summary.overdue > 0 ? colors.error : colors.textPrimary }]}>
              {summary.overdue}
            </Text>
          </Card>
          <Card style={{ flex: 1 }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>HOJE</Text>
            <Text style={[typography.h1, { color: colors.textPrimary }]}>{summary.today}</Text>
          </Card>
        </View>

        <View style={styles.row}>
          <Card style={{ flex: 1 }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>DOMINADOS</Text>
            <Text style={[typography.h1, { color: colors.success }]}>{summary.mastered}</Text>
            <Text style={[typography.small, { color: colors.textSecondary }]}>de {summary.total}</Text>
          </Card>
          <Card style={{ flex: 1 }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>FUTURAS</Text>
            <Text style={[typography.h1, { color: colors.textPrimary }]}>{summary.upcoming}</Text>
          </Card>
        </View>

        <Text style={[typography.h4, { color: colors.textPrimary, marginTop: spacing.xl, marginBottom: spacing.md }]}>
          Por notebook
        </Text>
        {byNotebook.length === 0 ? (
          <Card>
            <Feather name="check-circle" size={28} color={colors.success} />
            <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: spacing.sm }]}>
              Nenhuma revisão pendente
            </Text>
            <Text style={[typography.small, { color: colors.textSecondary, marginTop: 4 }]}>
              Volte mais tarde ou crie novos flashcards.
            </Text>
          </Card>
        ) : (
          byNotebook.map(nb => (
            <Pressable key={nb.id} testID={`review-notebook-${nb.id}`} onPress={() => router.push(`/flashcards/${nb.id}`)}>
              <Card style={{ marginBottom: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <View style={[styles.dot, { backgroundColor: colors.primary }]}>
                    <Text style={{ color: '#fff', fontWeight: '800' }}>{nb.count}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.bodyBold, { color: colors.textPrimary }]} numberOfLines={1}>
                      {nb.title}
                    </Text>
                    <Text style={[typography.small, { color: colors.textSecondary }]}>
                      {nb.count} card{nb.count > 1 ? 's' : ''} para revisar
                    </Text>
                  </View>
                  <Button label="Revisar" size="sm" onPress={() => router.push(`/flashcards/${nb.id}`)} />
                </View>
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  dot: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

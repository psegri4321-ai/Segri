import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../src/ThemeProvider';
import { api } from '../../src/api';
import Card from '../../src/components/Card';
import Button from '../../src/components/Button';
import Loader from '../../src/components/Loader';
import ScreenHeader from '../../src/components/ScreenHeader';
import { radius, spacing, typography } from '../../src/theme';

const RATINGS = [
  { value: 'nao_sei', label: 'Não sei', color: '#EF4444' },
  { value: 'quase', label: 'Quase', color: '#F97316' },
  { value: 'acertei', label: 'Acertei', color: '#3B82F6' },
  { value: 'facil', label: 'Fácil', color: '#22C55E' },
];

export default function FlashcardsPlayer() {
  const { colors } = useTheme();
  const { notebookId } = useLocalSearchParams<{ notebookId: string }>();
  const router = useRouter();
  const [cards, setCards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [xpGained, setXpGained] = useState(0);

  const load = useCallback(async () => {
    if (!notebookId) return;
    try {
      const c = await api.get<any[]>('/flashcards', { notebook_id: notebookId });
      setCards(c);
    } finally {
      setLoading(false);
    }
  }, [notebookId]);

  useEffect(() => { load(); }, [load]);

  const onRate = async (rating: string) => {
    const c = cards[idx];
    if (!c) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const r = await api.post<{ xp_gained: number }>(`/flashcards/${c.id}/review`, { rating });
      setXpGained(prev => prev + (r.xp_gained || 0));
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Falha ao registrar');
      return;
    }
    setReviewedCount(prev => prev + 1);
    if (idx + 1 >= cards.length) {
      Alert.alert('Sessão concluída', `Você revisou ${cards.length} cards e ganhou ${xpGained + (RATINGS.find(r => r.value === rating)?.value === 'acertei' ? 8 : 0)} XP nesta sessão!`);
      router.back();
    } else {
      setIdx(idx + 1);
      setFlipped(false);
    }
  };

  if (loading) return <Loader />;

  if (cards.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <ScreenHeader title="Flashcards" onBack={() => router.back()} />
        <View style={{ padding: spacing.lg }}>
          <Card>
            <Feather name="layers" size={28} color={colors.textMuted} />
            <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: spacing.sm }]}>
              Nenhum flashcard
            </Text>
            <Text style={[typography.small, { color: colors.textSecondary, marginTop: 4, marginBottom: spacing.md }]}>
              Volte ao notebook e gere flashcards com a IA.
            </Text>
            <Button label="Voltar" onPress={() => router.back()} variant="secondary" />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  const c = cards[idx];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScreenHeader
        title="Flashcards"
        subtitle={`Card ${idx + 1} de ${cards.length}`}
        onBack={() => router.back()}
      />

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${((idx) / cards.length) * 100}%` }]} />
      </View>

      <View style={styles.body}>
        <Pressable
          testID="flashcard-flip"
          onPress={() => { setFlipped(!flipped); Haptics.selectionAsync(); }}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {flipped ? 'RESPOSTA' : 'PERGUNTA'}
          </Text>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text style={[styles.cardText, { color: colors.textPrimary }]}>
              {flipped ? c.back : c.front}
            </Text>
          </View>
          <View style={styles.tapHint}>
            <Feather name="refresh-cw" size={14} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted, fontSize: 12, marginLeft: 4 }}>
              Toque para virar
            </Text>
          </View>
        </Pressable>

        {flipped ? (
          <View style={styles.ratingRow}>
            {RATINGS.map(r => (
              <Pressable
                key={r.value}
                testID={`rate-${r.value}`}
                onPress={() => onRate(r.value)}
                style={[styles.ratingBtn, { backgroundColor: r.color }]}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>
                  {r.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Button
            label="Virar card"
            testID="flip-card-button"
            onPress={() => setFlipped(true)}
            fullWidth
            size="lg"
            icon="rotate-cw"
          />
        )}

        <Text style={[typography.small, { color: colors.textSecondary, textAlign: 'center', marginTop: spacing.lg }]}>
          {reviewedCount} revisados • {xpGained} XP nesta sessão
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  progressTrack: { height: 4, marginHorizontal: spacing.lg, marginBottom: spacing.lg, backgroundColor: '#0001', borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%' },
  body: { flex: 1, padding: spacing.lg },
  card: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardText: { fontSize: 22, lineHeight: 30, textAlign: 'center', fontWeight: '700' },
  tapHint: { flexDirection: 'row', alignItems: 'center' },
  ratingRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  ratingBtn: {
    flex: 1,
    paddingVertical: spacing.lg,
    borderRadius: radius.full,
    alignItems: 'center',
  },
});

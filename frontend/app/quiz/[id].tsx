import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../src/ThemeProvider';
import { api } from '../../src/api';
import Card from '../../src/components/Card';
import Button from '../../src/components/Button';
import Loader from '../../src/components/Loader';
import ScreenHeader from '../../src/components/ScreenHeader';
import { radius, spacing, typography } from '../../src/theme';

export default function QuizPlayer() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [quiz, setQuiz] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [idx, setIdx] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<any>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const r = await api.get<any>(`/quizzes/${id}`);
      setQuiz(r.quiz);
      setQuestions(r.questions);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const onNext = () => {
    if (chosen === null) return;
    const ans = [...answers, chosen];
    setAnswers(ans);
    setChosen(null);
    if (idx + 1 >= questions.length) {
      submit(ans);
    } else {
      setIdx(idx + 1);
    }
  };

  const submit = async (ans: number[]) => {
    setSubmitted(true);
    try {
      const r = await api.post<any>('/quiz-attempts', { quiz_id: id, answers: ans });
      setResult(r);
    } catch (e: any) {
      setResult({ error: e?.message });
    }
  };

  if (loading) return <Loader />;
  if (!quiz || questions.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <ScreenHeader title="Quiz" onBack={() => router.back()} />
        <View style={{ padding: spacing.lg }}>
          <Card><Text style={{ color: colors.textSecondary }}>Quiz não encontrado.</Text></Card>
        </View>
      </SafeAreaView>
    );
  }

  if (submitted && result) {
    if (result.error) {
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
          <ScreenHeader title="Erro" onBack={() => router.back()} />
          <View style={{ padding: spacing.lg }}>
            <Card><Text style={{ color: colors.error }}>{result.error}</Text></Card>
          </View>
        </SafeAreaView>
      );
    }
    const att = result.attempt;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <ScreenHeader title="Resultado" onBack={() => router.back()} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}>
          <Card>
            <View style={{ alignItems: 'center', padding: spacing.lg }}>
              <View style={[styles.scoreCircle, { borderColor: att.accuracy >= 60 ? colors.success : colors.error }]}>
                <Text style={[typography.h1, { color: colors.textPrimary }]}>{att.accuracy}%</Text>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>ACURÁCIA</Text>
              </View>
              <Text style={[typography.h3, { color: colors.textPrimary, marginTop: spacing.lg }]}>
                {att.score} de {att.total_questions} corretas
              </Text>
              <Text style={[typography.bodyBold, { color: colors.primary, marginTop: 4 }]}>
                +{result.xp_gained} XP
              </Text>
            </View>
          </Card>

          <Text style={[typography.caption, { color: colors.textSecondary, marginTop: spacing.xl, marginBottom: spacing.sm }]}>
            REVISÃO DAS QUESTÕES
          </Text>
          {att.details.map((d: any, i: number) => (
            <Card key={i} style={{ marginBottom: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
                <Feather
                  name={d.is_correct ? 'check-circle' : 'x-circle'}
                  size={22}
                  color={d.is_correct ? colors.success : colors.error}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[typography.bodyBold, { color: colors.textPrimary }]}>
                    {i + 1}. {d.question}
                  </Text>
                  <Text style={[typography.small, { color: colors.textSecondary, marginTop: 4 }]}>
                    Sua resposta: {d.options[d.chosen] ?? '—'}
                  </Text>
                  {!d.is_correct ? (
                    <Text style={[typography.small, { color: colors.success, marginTop: 2 }]}>
                      Correta: {d.options[d.correct_index]}
                    </Text>
                  ) : null}
                  {d.explanation ? (
                    <Text style={[typography.small, { color: colors.textMuted, marginTop: 4, lineHeight: 18 }]}>
                      💡 {d.explanation}
                    </Text>
                  ) : null}
                </View>
              </View>
            </Card>
          ))}

          <Button
            label="Voltar"
            testID="quiz-back-button"
            onPress={() => router.back()}
            fullWidth
            style={{ marginTop: spacing.lg }}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const q = questions[idx];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScreenHeader
        title={quiz.title}
        subtitle={`${idx + 1} de ${questions.length}`}
        onBack={() => router.back()}
      />

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${((idx) / questions.length) * 100}%` }]} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }}>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          QUESTÃO {idx + 1}
        </Text>
        <Text style={[typography.h3, { color: colors.textPrimary, marginTop: spacing.sm, lineHeight: 28 }]}>
          {q.question}
        </Text>

        <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
          {q.options.map((opt: string, i: number) => {
            const sel = chosen === i;
            const letter = String.fromCharCode(65 + i);
            return (
              <Pressable
                key={i}
                testID={`option-${i}`}
                onPress={() => setChosen(i)}
                style={[
                  styles.option,
                  {
                    backgroundColor: sel ? colors.primarySoft : colors.surface,
                    borderColor: sel ? colors.primary : colors.border,
                    borderWidth: sel ? 2 : 1,
                  },
                ]}
              >
                <View style={[styles.letterBox, { backgroundColor: sel ? colors.primary : colors.surfaceMuted }]}>
                  <Text style={{ color: sel ? '#fff' : colors.textPrimary, fontWeight: '800' }}>{letter}</Text>
                </View>
                <Text style={{ color: colors.textPrimary, flex: 1, fontSize: 15, lineHeight: 22 }}>
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Button
          label={idx + 1 >= questions.length ? 'Finalizar' : 'Próxima'}
          testID="quiz-next-button"
          onPress={onNext}
          disabled={chosen === null}
          fullWidth
          size="lg"
          icon="arrow-right"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  progressTrack: { height: 4, marginHorizontal: spacing.lg, marginBottom: spacing.lg, backgroundColor: '#0001', borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  letterBox: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  bottomBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
  },
  scoreCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

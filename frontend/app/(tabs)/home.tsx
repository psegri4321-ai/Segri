import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../../src/ThemeProvider';
import { useAuth } from '../../src/AuthProvider';
import { api } from '../../src/api';
import Card from '../../src/components/Card';
import Badge from '../../src/components/Badge';
import ProgressBar from '../../src/components/ProgressBar';
import Loader from '../../src/components/Loader';
import { radius, spacing, typography, subjectAccent } from '../../src/theme';
import { dayLabel, daysUntil, greeting } from '../../src/utils';
import { GRADE_LABEL } from '../../src/constants';

interface DashData {
  profile: any;
  tasks_today: any[];
  upcoming_exams: any[];
  overdue_reviews: number;
  today_reviews: number;
  recent_notebooks: any[];
  weak_subjects: any[];
  strong_subjects: any[];
  ai_suggestion: string;
}

export default function Home() {
  const { colors } = useTheme();
  const { profile } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<DashData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.get<DashData>('/dashboard');
      setData(d);
    } catch (e) {
      // ignore - protected route triggers logout
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !data) return <Loader />;

  const xp = data.profile.xp || 0;
  const level = data.profile.level || 1;
  const xpInLevel = xp % 100;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[typography.small, { color: colors.textSecondary }]}>{greeting()},</Text>
            <Text style={[typography.h2, { color: colors.textPrimary }]} numberOfLines={1}>
              {data.profile.name?.split(' ')[0]} <Text>👋</Text>
            </Text>
            <Text style={[typography.small, { color: colors.textMuted, marginTop: 2 }]}>
              {GRADE_LABEL[data.profile.grade] || data.profile.grade}{data.profile.school ? ` • ${data.profile.school}` : ''}
            </Text>
          </View>
          <View style={[styles.streakBadge, { backgroundColor: colors.accentSoft }]}>
            <MaterialCommunityIcons name="fire" size={20} color={colors.warning} />
            <Text style={[typography.bodyBold, { color: colors.warning, fontSize: 16 }]}>{data.profile.streak || 0}</Text>
          </View>
        </View>

        {/* XP card */}
        <Card style={{ marginTop: spacing.lg }}>
          <View style={styles.xpRow}>
            <View style={{ flex: 1 }}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>NÍVEL {level}</Text>
              <Text style={[typography.h3, { color: colors.textPrimary, marginTop: 2 }]}>{xp} XP</Text>
            </View>
            <View style={[styles.lvlChip, { backgroundColor: colors.primary }]}>
              <Text style={{ color: '#fff', fontWeight: '800' }}>Lv {level}</Text>
            </View>
          </View>
          <View style={{ marginTop: spacing.md }}>
            <ProgressBar value={xpInLevel} color={colors.primary} />
            <Text style={[typography.small, { color: colors.textMuted, marginTop: 4 }]}>
              {100 - xpInLevel} XP para o próximo nível
            </Text>
          </View>
        </Card>

        {/* AI Suggestion */}
        <Pressable
          testID="ai-suggestion-card"
          onPress={() => router.push('/(tabs)/mentor')}
          style={[styles.aiCard, { backgroundColor: colors.primary }]}
        >
          <View style={styles.aiHead}>
            <MaterialCommunityIcons name="brain" size={20} color="#fff" />
            <Text style={[typography.caption, { color: '#fff', marginLeft: 6 }]}>O QUE ESTUDAR AGORA</Text>
          </View>
          <Text style={[typography.bodyBold, { color: '#fff', fontSize: 16, marginTop: spacing.sm, lineHeight: 22 }]}>
            {data.ai_suggestion}
          </Text>
          <View style={styles.aiCta}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Falar com o Mentor</Text>
            <Feather name="arrow-right" size={18} color="#fff" />
          </View>
        </Pressable>

        {/* Reviews quick stats */}
        <View style={[styles.gridRow]}>
          <Pressable testID="reviews-overdue-card" onPress={() => router.push('/reviews')} style={{ flex: 1 }}>
            <Card style={{ backgroundColor: data.overdue_reviews > 0 ? colors.errorSoft : colors.surface }}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>ATRASADAS</Text>
              <Text style={[typography.h2, { color: data.overdue_reviews > 0 ? colors.error : colors.textPrimary, marginTop: 4 }]}>
                {data.overdue_reviews}
              </Text>
              <Text style={[typography.small, { color: colors.textMuted }]}>revisões</Text>
            </Card>
          </Pressable>
          <Pressable testID="reviews-today-card" onPress={() => router.push('/reviews')} style={{ flex: 1 }}>
            <Card style={{ backgroundColor: colors.surface }}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>HOJE</Text>
              <Text style={[typography.h2, { color: colors.textPrimary, marginTop: 4 }]}>{data.today_reviews}</Text>
              <Text style={[typography.small, { color: colors.textMuted }]}>revisões</Text>
            </Card>
          </Pressable>
        </View>

        {/* Tasks today */}
        <View style={styles.sectionHead}>
          <Text style={[typography.h4, { color: colors.textPrimary }]}>Tarefas de hoje</Text>
          <Pressable testID="see-all-tasks" onPress={() => router.push('/(tabs)/plan')}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Ver tudo</Text>
          </Pressable>
        </View>
        {data.tasks_today.length === 0 ? (
          <Card>
            <Text style={{ color: colors.textSecondary }}>Nenhuma tarefa para hoje. Que tal gerar um plano com a IA?</Text>
          </Card>
        ) : (
          data.tasks_today.map((t: any) => (
            <Card key={t.id} style={{ marginBottom: spacing.sm }}>
              <View style={styles.taskRow}>
                <View style={[styles.taskDot, { backgroundColor: subjectAccent(t.color) }]} />
                <View style={{ flex: 1 }}>
                  <Text style={[typography.bodyBold, { color: colors.textPrimary }]} numberOfLines={1}>
                    {t.title}
                  </Text>
                  <Text style={[typography.small, { color: colors.textSecondary }]}>
                    {t.activity_type} • {t.status === 'concluido' ? 'Feito' : 'Pendente'}
                  </Text>
                </View>
                {t.status === 'concluido' ? (
                  <Feather name="check-circle" size={20} color={colors.success} />
                ) : (
                  <Feather name="clock" size={18} color={colors.textMuted} />
                )}
              </View>
            </Card>
          ))
        )}

        {/* Upcoming exams */}
        <View style={styles.sectionHead}>
          <Text style={[typography.h4, { color: colors.textPrimary }]}>Próximas provas</Text>
          <Pressable testID="see-all-exams" onPress={() => router.push('/exams')}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Gerenciar</Text>
          </Pressable>
        </View>
        {data.upcoming_exams.length === 0 ? (
          <Card>
            <Text style={{ color: colors.textSecondary }}>Sem provas cadastradas. Adicione para gerar planos automáticos.</Text>
          </Card>
        ) : (
          data.upcoming_exams.map((e: any) => {
            const d = daysUntil(e.date);
            return (
              <Pressable key={e.id} testID={`exam-card-${e.id}`} onPress={() => router.push('/exams')}>
                <Card style={{ marginBottom: spacing.sm }}>
                  <View style={styles.taskRow}>
                    <View style={[styles.taskDot, { backgroundColor: colors.warning }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.bodyBold, { color: colors.textPrimary }]} numberOfLines={1}>
                        {e.title}
                      </Text>
                      <Text style={[typography.small, { color: colors.textSecondary }]}>
                        {dayLabel(e.date)} • {e.exam_type}
                      </Text>
                    </View>
                    <Badge
                      label={d != null ? (d <= 0 ? 'Hoje!' : `em ${d}d`) : '—'}
                      color={d != null && d <= 3 ? colors.errorSoft : colors.surfaceMuted}
                      textColor={d != null && d <= 3 ? colors.error : colors.textPrimary}
                    />
                  </View>
                </Card>
              </Pressable>
            );
          })
        )}

        {/* Recent notebooks */}
        <View style={styles.sectionHead}>
          <Text style={[typography.h4, { color: colors.textPrimary }]}>Notebooks recentes</Text>
          <Pressable testID="see-all-notebooks" onPress={() => router.push('/(tabs)/notebooks')}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Ver tudo</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {data.recent_notebooks.length === 0 ? (
            <Card style={{ width: 240 }}>
              <Feather name="book-open" size={20} color={colors.textMuted} />
              <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: 6 }]}>
                Sem notebooks ainda
              </Text>
              <Text style={{ color: colors.textSecondary, marginTop: 4 }}>
                Crie o primeiro para começar.
              </Text>
            </Card>
          ) : (
            data.recent_notebooks.map((n: any) => (
              <Pressable
                key={n.id}
                testID={`recent-notebook-${n.id}`}
                onPress={() => router.push(`/notebook/${n.id}`)}
                style={{ marginRight: spacing.md }}
              >
                <Card style={{ width: 220 }}>
                  <Feather name="book-open" size={18} color={colors.primary} />
                  <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: 8 }]} numberOfLines={2}>
                    {n.title}
                  </Text>
                  <Text style={[typography.small, { color: colors.textSecondary, marginTop: 4 }]}>
                    {n.status === 'nao_iniciado' ? 'Não iniciado' :
                      n.status === 'estudando' ? 'Estudando' :
                      n.status === 'revisar' ? 'Revisar' : 'Dominado'}
                  </Text>
                </Card>
              </Pressable>
            ))
          )}
        </ScrollView>

        {/* Strong / Weak */}
        {data.weak_subjects.length > 0 || data.strong_subjects.length > 0 ? (
          <>
            <View style={styles.sectionHead}>
              <Text style={[typography.h4, { color: colors.textPrimary }]}>Suas matérias</Text>
              <Pressable testID="see-progress" onPress={() => router.push('/progress')}>
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Progresso</Text>
              </Pressable>
            </View>
            {data.weak_subjects.length > 0 ? (
              <Card style={{ marginBottom: spacing.sm }}>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>FOQUE NESSAS</Text>
                {data.weak_subjects.map(s => (
                  <View key={s.subject_id} style={{ marginTop: spacing.sm }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{s.subject_name}</Text>
                      <Text style={{ color: colors.error, fontWeight: '700' }}>{s.avg_accuracy}%</Text>
                    </View>
                    <ProgressBar value={s.avg_accuracy} color={colors.error} />
                  </View>
                ))}
              </Card>
            ) : null}
            {data.strong_subjects.length > 0 ? (
              <Card>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>VOCÊ MANDA BEM</Text>
                {data.strong_subjects.map(s => (
                  <View key={s.subject_id} style={{ marginTop: spacing.sm }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{s.subject_name}</Text>
                      <Text style={{ color: colors.success, fontWeight: '700' }}>{s.avg_accuracy}%</Text>
                    </View>
                    <ProgressBar value={s.avg_accuracy} color={colors.success} />
                  </View>
                ))}
              </Card>
            ) : null}
          </>
        ) : null}

        {/* Quick actions */}
        <View style={styles.sectionHead}>
          <Text style={[typography.h4, { color: colors.textPrimary }]}>Ações rápidas</Text>
        </View>
        <View style={styles.quickGrid}>
          <Pressable testID="quick-add-notebook" onPress={() => router.push('/(tabs)/notebooks')} style={[styles.quickItem, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Feather name="plus-circle" size={22} color={colors.primary} />
            <Text style={{ color: colors.textPrimary, fontWeight: '600', marginTop: 4 }}>Novo notebook</Text>
          </Pressable>
          <Pressable testID="quick-add-exam" onPress={() => router.push('/exams')} style={[styles.quickItem, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Feather name="calendar" size={22} color={colors.warning} />
            <Text style={{ color: colors.textPrimary, fontWeight: '600', marginTop: 4 }}>Cadastrar prova</Text>
          </Pressable>
          <Pressable testID="quick-essay" onPress={() => router.push('/redacao')} style={[styles.quickItem, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Feather name="edit-3" size={22} color={colors.info} />
            <Text style={{ color: colors.textPrimary, fontWeight: '600', marginTop: 4 }}>Redação</Text>
          </Pressable>
          <Pressable testID="quick-progress" onPress={() => router.push('/progress')} style={[styles.quickItem, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Feather name="bar-chart-2" size={22} color={colors.success} />
            <Text style={{ color: colors.textPrimary, fontWeight: '600', marginTop: 4 }}>Progresso</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    gap: 6,
  },
  xpRow: { flexDirection: 'row', alignItems: 'center' },
  lvlChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  aiCard: {
    marginTop: spacing.lg,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  aiHead: { flexDirection: 'row', alignItems: 'center' },
  aiCta: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gridRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  taskDot: { width: 10, height: 10, borderRadius: 5 },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  quickItem: {
    flex: 1,
    minWidth: '46%',
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
});

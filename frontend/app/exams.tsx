import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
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
import Input from '../src/components/Input';
import Badge from '../src/components/Badge';
import Loader from '../src/components/Loader';
import ScreenHeader from '../src/components/ScreenHeader';
import { radius, spacing, typography } from '../src/theme';
import { EXAM_TYPES, EXAM_STATUS } from '../src/constants';
import { dayLabel, daysUntil } from '../src/utils';

function pad(n: number) { return n.toString().padStart(2, '0'); }

export default function ExamsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [exams, setExams] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [examType, setExamType] = useState('prova');
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });
  const [content, setContent] = useState('');
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [planning, setPlanning] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [e, s] = await Promise.all([
        api.get<any[]>('/exams'),
        api.get<any[]>('/subjects'),
      ]);
      setExams(e);
      setSubjects(s);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onCreate = async () => {
    if (!title.trim() || !date) return;
    setCreating(true);
    try {
      await api.post('/exams', {
        title: title.trim(),
        exam_type: examType,
        date: new Date(date + 'T18:00:00').toISOString(),
        content,
        subject_id: subjectId,
        status: 'nao_comecei',
        weight: 1.0,
        notebook_ids: [],
      });
      setCreateOpen(false);
      setTitle('');
      setContent('');
      setSubjectId(null);
      load();
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Falha ao criar');
    } finally {
      setCreating(false);
    }
  };

  const onAutoPlan = async (eid: string) => {
    setPlanning(eid);
    try {
      const r = await api.post<any[]>(`/exams/${eid}/auto-plan`);
      Alert.alert('Plano gerado!', `${r.length} blocos criados na sua agenda.`);
      router.push('/(tabs)/plan');
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Falha ao gerar plano');
    } finally {
      setPlanning(null);
    }
  };

  const onDelete = (eid: string) => {
    Alert.alert('Excluir prova?', '', [
      { text: 'Cancelar' },
      { text: 'Excluir', style: 'destructive', onPress: async () => { await api.delete(`/exams/${eid}`); load(); } },
    ]);
  };

  if (loading) return <Loader />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScreenHeader
        title="Provas e Trabalhos"
        onBack={() => router.back()}
        right={
          <Pressable testID="add-exam-button" onPress={() => setCreateOpen(true)} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
            <Feather name="plus" size={20} color="#fff" />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
      >
        {exams.length === 0 ? (
          <Card>
            <Feather name="calendar" size={28} color={colors.textMuted} />
            <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: spacing.sm }]}>
              Sem provas cadastradas
            </Text>
            <Text style={[typography.small, { color: colors.textSecondary, marginTop: 4 }]}>
              Toque em "+" para adicionar.
            </Text>
          </Card>
        ) : (
          exams.map(e => {
            const d = daysUntil(e.date);
            const st = EXAM_STATUS.find(s => s.value === e.status);
            const subj = subjects.find(s => s.id === e.subject_id);
            return (
              <Card key={e.id} style={{ marginBottom: spacing.md }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.bodyBold, { color: colors.textPrimary }]} numberOfLines={2}>
                      {e.title}
                    </Text>
                    <Text style={[typography.small, { color: colors.textSecondary, marginTop: 2 }]}>
                      {dayLabel(e.date)} • {e.exam_type}{subj ? ` • ${subj.name}` : ''}
                    </Text>
                    {e.content ? (
                      <Text style={[typography.small, { color: colors.textMuted, marginTop: 6 }]} numberOfLines={3}>
                        {e.content}
                      </Text>
                    ) : null}
                    <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' }}>
                      {st ? <Badge label={st.label} color={st.color + '33'} textColor={st.color} /> : null}
                      {d != null ? (
                        <Badge
                          label={d <= 0 ? 'Hoje!' : `em ${d} dia${d > 1 ? 's' : ''}`}
                          color={d <= 3 ? colors.errorSoft : colors.surfaceMuted}
                          textColor={d <= 3 ? colors.error : colors.textPrimary}
                        />
                      ) : null}
                    </View>
                  </View>
                  <Pressable testID={`delete-exam-${e.id}`} onPress={() => onDelete(e.id)} hitSlop={8}>
                    <Feather name="trash-2" size={18} color={colors.textMuted} />
                  </Pressable>
                </View>
                <View style={{ marginTop: spacing.md }}>
                  <Button
                    label={planning === e.id ? 'Gerando...' : 'Gerar plano de estudo'}
                    testID={`autoplan-exam-${e.id}`}
                    icon="zap"
                    variant="accent"
                    size="sm"
                    onPress={() => onAutoPlan(e.id)}
                    loading={planning === e.id}
                    fullWidth
                  />
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      <Modal visible={createOpen} transparent animationType="slide" onRequestClose={() => setCreateOpen(false)}>
        <Pressable style={[styles.modalBg, { backgroundColor: colors.overlay }]} onPress={() => setCreateOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surface }]} onPress={() => { }}>
            <View style={styles.modalHandle} />
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[typography.h3, { color: colors.textPrimary }]}>Nova prova / trabalho</Text>
              <Input testID="exam-title-input" label="Título" value={title} onChangeText={setTitle} placeholder="Ex: Prova de História" />

              <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: 8 }]}>
                TIPO
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  {EXAM_TYPES.map(t => (
                    <Pressable
                      key={t.value}
                      testID={`exam-type-${t.value}`}
                      onPress={() => setExamType(t.value)}
                      style={[styles.pill, { backgroundColor: examType === t.value ? colors.primary : colors.surfaceMuted }]}
                    >
                      <Text style={{ color: examType === t.value ? '#fff' : colors.textPrimary, fontWeight: '600' }}>
                        {t.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              {subjects.length > 0 ? (
                <>
                  <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: 8 }]}>
                    MATÉRIA
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                      {subjects.map(s => (
                        <Pressable
                          key={s.id}
                          testID={`exam-subject-${s.id}`}
                          onPress={() => setSubjectId(s.id)}
                          style={[styles.pill, { backgroundColor: subjectId === s.id ? colors.primary : colors.surfaceMuted }]}
                        >
                          <Text style={{ color: subjectId === s.id ? '#fff' : colors.textPrimary, fontWeight: '600' }}>
                            {s.name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </ScrollView>
                </>
              ) : null}

              <Input
                label="Data (AAAA-MM-DD)"
                testID="exam-date-input"
                value={date}
                onChangeText={setDate}
                placeholder="2026-04-15"
                hint="Use o formato ano-mês-dia"
              />
              <Input
                label="Conteúdo que cai"
                testID="exam-content-input"
                value={content}
                onChangeText={setContent}
                placeholder="Tópicos, capítulos, etc."
                multiline
              />
              <Button label="Salvar" testID="confirm-create-exam" onPress={onCreate} loading={creating} fullWidth size="lg" icon="check" />
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  addBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.full },
  modalBg: { flex: 1, justifyContent: 'flex-end' },
  modalCard: {
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '90%',
  },
  modalHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    backgroundColor: '#999',
    opacity: 0.3,
    borderRadius: 2,
    marginBottom: spacing.lg,
  },
});

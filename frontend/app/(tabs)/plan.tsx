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
import { useTheme } from '../../src/ThemeProvider';
import { api } from '../../src/api';
import Card from '../../src/components/Card';
import Button from '../../src/components/Button';
import Input from '../../src/components/Input';
import Loader from '../../src/components/Loader';
import { radius, spacing, typography } from '../../src/theme';
import { ACTIVITY_TYPES } from '../../src/constants';
import { dayLabel } from '../../src/utils';

function pad(n: number) { return n.toString().padStart(2, '0'); }

export default function PlanScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [blocks, setBlocks] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [bTitle, setBTitle] = useState('');
  const [bActivity, setBActivity] = useState('ler');
  const [bSubject, setBSubject] = useState<string | null>(null);
  const [bDate, setBDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });
  const [bTime, setBTime] = useState('18:00');
  const [bDuration, setBDuration] = useState('30');
  const [bNotes, setBNotes] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const [b, s] = await Promise.all([
        api.get<any[]>('/study-blocks'),
        api.get<any[]>('/subjects'),
      ]);
      setBlocks(b);
      setSubjects(s);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onComplete = async (id: string) => {
    await api.post(`/study-blocks/${id}/complete`);
    load();
  };

  const onDelete = (id: string) => {
    Alert.alert('Excluir bloco?', 'Tem certeza?', [
      { text: 'Cancelar' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await api.delete(`/study-blocks/${id}`);
          load();
        },
      },
    ]);
  };

  const onGenerate = async () => {
    setGenerating(true);
    try {
      await api.post('/study-blocks/generate-week');
      await load();
      Alert.alert('Plano gerado!', 'A IA montou seu plano da semana.');
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Tente novamente');
    } finally {
      setGenerating(false);
    }
  };

  const onCreate = async () => {
    if (!bTitle.trim()) return;
    setCreating(true);
    try {
      const start = new Date(`${bDate}T${bTime}:00`);
      const end = new Date(start.getTime() + Number(bDuration) * 60000);
      await api.post('/study-blocks', {
        title: bTitle.trim(),
        subject_id: bSubject,
        activity_type: bActivity,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        priority: 'media',
        notes: bNotes,
        status: 'pendente',
      });
      setCreateOpen(false);
      setBTitle('');
      setBNotes('');
      load();
    } catch (e: any) {
      Alert.alert('Erro', e?.message);
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <Loader />;

  // Group by day
  const grouped: Record<string, any[]> = {};
  for (const b of blocks) {
    const day = b.start_time?.slice(0, 10) || 'sem-data';
    if (!grouped[day]) grouped[day] = [];
    grouped[day].push(b);
  }
  const sortedDays = Object.keys(grouped).sort();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={[typography.h2, { color: colors.textPrimary }]}>Plano de estudo</Text>
          <Text style={[typography.small, { color: colors.textSecondary }]}>
            Sua rotina organizada
          </Text>
        </View>
        <Pressable
          testID="add-study-block"
          onPress={() => setCreateOpen(true)}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Feather name="plus" size={22} color="#fff" />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
      >
        <View style={{ flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg }}>
          <Button
            label="Gerar com IA"
            testID="generate-week-button"
            icon="zap"
            variant="accent"
            onPress={onGenerate}
            loading={generating}
            style={{ flex: 1 }}
          />
          <Button
            label="Provas"
            testID="manage-exams-button"
            icon="calendar"
            variant="secondary"
            onPress={() => router.push('/exams')}
            style={{ flex: 1 }}
          />
        </View>

        {sortedDays.length === 0 ? (
          <Card>
            <Feather name="calendar" size={28} color={colors.textMuted} />
            <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: spacing.sm }]}>
              Sem blocos planejados
            </Text>
            <Text style={[typography.small, { color: colors.textSecondary, marginTop: 4, marginBottom: spacing.md }]}>
              Toque em "Gerar com IA" ou no "+" para adicionar manualmente.
            </Text>
          </Card>
        ) : (
          sortedDays.map(day => (
            <View key={day} style={{ marginBottom: spacing.lg }}>
              <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
                {dayLabel(grouped[day][0].start_time)}
              </Text>
              {grouped[day].map(b => {
                const at = ACTIVITY_TYPES.find(a => a.value === b.activity_type);
                const done = b.status === 'concluido';
                return (
                  <Card key={b.id} style={{ marginBottom: spacing.sm, opacity: done ? 0.6 : 1 }}>
                    <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
                      <View style={[styles.activityIcon, { backgroundColor: colors.primarySoft }]}>
                        <Feather name={(at?.icon as any) || 'book-open'} size={20} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[typography.bodyBold, { color: colors.textPrimary, textDecorationLine: done ? 'line-through' : 'none' }]} numberOfLines={2}>
                          {b.title}
                        </Text>
                        <Text style={[typography.small, { color: colors.textSecondary, marginTop: 2 }]}>
                          {at?.label || b.activity_type} • {new Date(b.start_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                        {b.notes ? (
                          <Text style={[typography.small, { color: colors.textMuted, marginTop: 4 }]} numberOfLines={2}>
                            {b.notes}
                          </Text>
                        ) : null}
                      </View>
                      <View style={{ gap: spacing.sm }}>
                        {!done ? (
                          <Pressable testID={`complete-block-${b.id}`} onPress={() => onComplete(b.id)} hitSlop={8}>
                            <Feather name="check-circle" size={22} color={colors.success} />
                          </Pressable>
                        ) : (
                          <Feather name="check-circle" size={22} color={colors.success} />
                        )}
                        <Pressable testID={`delete-block-${b.id}`} onPress={() => onDelete(b.id)} hitSlop={8}>
                          <Feather name="trash-2" size={20} color={colors.textMuted} />
                        </Pressable>
                      </View>
                    </View>
                  </Card>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={createOpen} transparent animationType="slide" onRequestClose={() => setCreateOpen(false)}>
        <Pressable style={[styles.modalBg, { backgroundColor: colors.overlay }]} onPress={() => setCreateOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surface }]} onPress={() => { }}>
            <View style={styles.modalHandle} />
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[typography.h3, { color: colors.textPrimary }]}>Novo bloco de estudo</Text>
              <Input testID="block-title-input" label="Título" value={bTitle} onChangeText={setBTitle} placeholder="Ex: Revisar Matemática" />
              <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: 8 }]}>TIPO</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  {ACTIVITY_TYPES.map(a => (
                    <Pressable
                      key={a.value}
                      testID={`block-activity-${a.value}`}
                      onPress={() => setBActivity(a.value)}
                      style={[styles.pill, { backgroundColor: bActivity === a.value ? colors.primary : colors.surfaceMuted }]}
                    >
                      <Text style={{ color: bActivity === a.value ? '#fff' : colors.textPrimary, fontWeight: '600' }}>
                        {a.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
              {subjects.length > 0 ? (
                <>
                  <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: 8 }]}>MATÉRIA</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                      {subjects.map(s => (
                        <Pressable
                          key={s.id}
                          testID={`block-subject-${s.id}`}
                          onPress={() => setBSubject(s.id)}
                          style={[styles.pill, { backgroundColor: bSubject === s.id ? colors.primary : colors.surfaceMuted }]}
                        >
                          <Text style={{ color: bSubject === s.id ? '#fff' : colors.textPrimary, fontWeight: '600' }}>
                            {s.name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </ScrollView>
                </>
              ) : null}
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <Input testID="block-date-input" label="Data" value={bDate} onChangeText={setBDate} containerStyle={{ flex: 1 }} placeholder="2026-04-15" />
                <Input testID="block-time-input" label="Hora" value={bTime} onChangeText={setBTime} containerStyle={{ flex: 1 }} placeholder="18:00" />
              </View>
              <Input testID="block-duration-input" label="Duração (min)" value={bDuration} onChangeText={setBDuration} keyboardType="number-pad" />
              <Input testID="block-notes-input" label="Observações" value={bNotes} onChangeText={setBNotes} multiline placeholder="Detalhes opcionais..." />
              <Button label="Adicionar bloco" testID="confirm-create-block" onPress={onCreate} loading={creating} fullWidth size="lg" icon="check" />
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  activityIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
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

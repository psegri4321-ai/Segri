import React, { useCallback, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
import Badge from '../../src/components/Badge';
import Loader from '../../src/components/Loader';
import { radius, spacing, typography, subjectColor, subjectAccent } from '../../src/theme';
import { useTheme as useT } from '../../src/ThemeProvider';
import { NOTEBOOK_STATUS } from '../../src/constants';

export default function NotebooksScreen() {
  const { colors, scheme } = useT();
  const router = useRouter();
  const [subjects, setSubjects] = useState<any[]>([]);
  const [notebooks, setNotebooks] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState<string | null>(null);
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, n, c] = await Promise.all([
        api.get<any[]>('/subjects'),
        api.get<any[]>('/notebooks', { q: search || undefined }),
        api.get<Record<string, number>>('/notebooks/counts'),
      ]);
      setSubjects(s);
      setNotebooks(n);
      setCounts(c);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const filtered = notebooks.filter(n => {
    if (filterSubject !== 'all' && n.subject_id !== filterSubject) return false;
    if (filterStatus !== 'all' && n.status !== filterStatus) return false;
    return true;
  });

  const onCreate = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const nb = await api.post('/notebooks', {
        title: newTitle.trim(),
        subject_id: newSubject,
        description: newDesc.trim(),
        tags: [],
        status: 'nao_iniciado',
      });
      setCreateOpen(false);
      setNewTitle('');
      setNewSubject(null);
      setNewDesc('');
      router.push(`/notebook/${nb.id}`);
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={[typography.h2, { color: colors.textPrimary }]}>Notebooks</Text>
          <Text style={[typography.small, { color: colors.textSecondary }]}>
            {notebooks.length} no total
          </Text>
        </View>
        <Pressable
          testID="create-notebook-button"
          onPress={() => setCreateOpen(true)}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Feather name="plus" size={22} color="#fff" />
        </Pressable>
      </View>

      {/* Search */}
      <View style={[styles.searchBox, { backgroundColor: colors.surfaceMuted }]}>
        <Feather name="search" size={18} color={colors.textMuted} />
        <TextInput
          testID="notebook-search-input"
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          placeholder="Buscar notebook..."
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, color: colors.textPrimary, paddingVertical: 10, fontSize: 15 }}
          returnKeyType="search"
        />
      </View>

      {/* Subject filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Pressable
          testID="filter-subject-all"
          onPress={() => setFilterSubject('all')}
          style={[styles.subjectChip, { backgroundColor: filterSubject === 'all' ? colors.primary : colors.surfaceMuted }]}
        >
          <Text style={{ color: filterSubject === 'all' ? '#fff' : colors.textPrimary, fontWeight: '700' }}>
            Todos ({notebooks.length})
          </Text>
        </Pressable>
        {subjects.map(s => (
          <Pressable
            key={s.id}
            testID={`filter-subject-${s.id}`}
            onPress={() => setFilterSubject(s.id)}
            style={[
              styles.subjectChip,
              {
                backgroundColor: filterSubject === s.id ? subjectAccent(s.color) : subjectColor(scheme, s.color),
              },
            ]}
          >
            <Text style={{ color: filterSubject === s.id ? '#fff' : '#1F2937', fontWeight: '700' }}>
              {s.name} ({counts[s.id] || 0})
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Status filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Pressable
          testID="filter-status-all"
          onPress={() => setFilterStatus('all')}
          style={[styles.statusChip, { backgroundColor: filterStatus === 'all' ? colors.secondary : colors.surfaceMuted }]}
        >
          <Text style={{ color: filterStatus === 'all' ? colors.background : colors.textPrimary, fontWeight: '600', fontSize: 12 }}>
            Todos
          </Text>
        </Pressable>
        {NOTEBOOK_STATUS.map(s => (
          <Pressable
            key={s.value}
            testID={`filter-status-${s.value}`}
            onPress={() => setFilterStatus(s.value)}
            style={[
              styles.statusChip,
              { backgroundColor: filterStatus === s.value ? s.color : colors.surfaceMuted },
            ]}
          >
            <Text style={{ color: filterStatus === s.value ? '#fff' : colors.textPrimary, fontWeight: '600', fontSize: 12 }}>
              {s.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
      >
        {filtered.length === 0 ? (
          <Card>
            <Feather name="book" size={28} color={colors.textMuted} />
            <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: spacing.sm }]}>
              Nenhum notebook por aqui
            </Text>
            <Text style={[typography.small, { color: colors.textSecondary, marginTop: 4 }]}>
              Crie o primeiro tocando no botão "+"
            </Text>
          </Card>
        ) : (
          filtered.map(n => {
            const subj = subjects.find(s => s.id === n.subject_id);
            const status = NOTEBOOK_STATUS.find(s => s.value === n.status);
            return (
              <Pressable
                key={n.id}
                testID={`notebook-card-${n.id}`}
                onPress={() => router.push(`/notebook/${n.id}`)}
              >
                <Card style={{ marginBottom: spacing.md }}>
                  <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
                    <View
                      style={[
                        styles.bookIcon,
                        { backgroundColor: subj ? subjectColor(scheme, subj.color) : colors.surfaceMuted },
                      ]}
                    >
                      <Feather name="book-open" size={22} color={subj ? subjectAccent(subj.color) : colors.textPrimary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.bodyBold, { color: colors.textPrimary }]} numberOfLines={2}>
                        {n.title}
                      </Text>
                      {n.description ? (
                        <Text style={[typography.small, { color: colors.textSecondary, marginTop: 2 }]} numberOfLines={2}>
                          {n.description}
                        </Text>
                      ) : null}
                      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' }}>
                        {subj ? (
                          <Badge
                            label={subj.name}
                            color={subjectColor(scheme, subj.color)}
                            textColor={'#1F2937'}
                          />
                        ) : null}
                        {status ? (
                          <Badge label={status.label} color={status.color + '33'} textColor={status.color} />
                        ) : null}
                      </View>
                    </View>
                    <Feather name="chevron-right" size={20} color={colors.textMuted} />
                  </View>
                </Card>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* Create modal */}
      <Modal
        visible={createOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateOpen(false)}
      >
        <Pressable style={[styles.modalBg, { backgroundColor: colors.overlay }]} onPress={() => setCreateOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surface }]} onPress={() => { }}>
            <View style={styles.modalHandle} />
            <Text style={[typography.h3, { color: colors.textPrimary }]}>Novo notebook</Text>
            <Text style={[typography.small, { color: colors.textSecondary, marginBottom: spacing.lg }]}>
              Crie um caderno digital para uma matéria ou tema.
            </Text>
            <Input
              label="Título"
              testID="new-notebook-title"
              value={newTitle}
              onChangeText={setNewTitle}
              placeholder="Ex: Funções do 2º grau"
            />
            <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: 8 }]}>
              MATÉRIA
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                {subjects.map(s => (
                  <Pressable
                    key={s.id}
                    testID={`select-subject-${s.id}`}
                    onPress={() => setNewSubject(s.id)}
                    style={[
                      styles.subjectPill,
                      {
                        backgroundColor: newSubject === s.id ? subjectAccent(s.color) : subjectColor(scheme, s.color),
                      },
                    ]}
                  >
                    <Text style={{ color: newSubject === s.id ? '#fff' : '#1F2937', fontWeight: '700' }}>
                      {s.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
            <Input
              label="Descrição (opcional)"
              testID="new-notebook-description"
              value={newDesc}
              onChangeText={setNewDesc}
              placeholder="Sobre o que é esse notebook?"
              multiline
            />
            <Button
              label="Criar notebook"
              testID="confirm-create-notebook"
              onPress={onCreate}
              loading={creating}
              fullWidth
              size="lg"
              icon="plus"
            />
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
  searchBox: {
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  chipRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    flexDirection: 'row',
    paddingVertical: spacing.sm,
  },
  subjectChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  statusChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  bookIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  subjectPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
});

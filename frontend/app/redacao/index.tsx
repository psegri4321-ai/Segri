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
import ScreenHeader from '../../src/components/ScreenHeader';
import { radius, spacing, typography } from '../../src/theme';

const SUGGESTED_THEMES = [
  'Os desafios da educação no Brasil contemporâneo',
  'O impacto das redes sociais na saúde mental dos jovens',
  'Sustentabilidade e consumo consciente',
  'Combate à intolerância no Brasil',
  'O papel da tecnologia na transformação do mercado de trabalho',
];

const REPERTOIRE_TIPS = [
  'Cite uma reportagem recente (Folha, G1, Nexo)',
  'Use um filósofo: Bauman, Foucault, Kant, Hannah Arendt',
  'Mencione um dado estatístico (IBGE, OMS, IPEA)',
  'Cite um filme, música ou livro relevante',
  'Faça uma referência histórica',
];

export default function RedacaoList() {
  const { colors } = useTheme();
  const router = useRouter();
  const [essays, setEssays] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const e = await api.get<any[]>('/essays');
      setEssays(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onCreate = async () => {
    if (!title.trim() || !theme.trim()) return;
    setCreating(true);
    try {
      const e = await api.post<any>('/essays', {
        title: title.trim(),
        theme: theme.trim(),
        content: '',
        intro: '',
        development: '',
        conclusion: '',
        repertoire: [],
        status: 'rascunho',
      });
      setCreateOpen(false);
      setTitle('');
      setTheme('');
      router.push(`/redacao/${e.id}`);
    } catch (er: any) {
      Alert.alert('Erro', er?.message || 'Falha ao criar');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScreenHeader
        title="Redação"
        subtitle="Treinos e correções"
        onBack={() => router.back()}
        right={
          <Pressable testID="add-essay-button" onPress={() => setCreateOpen(true)} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
            <Feather name="plus" size={20} color="#fff" />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
      >
        <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
          DICAS DE REPERTÓRIO
        </Text>
        <Card style={{ marginBottom: spacing.lg }}>
          {REPERTOIRE_TIPS.map((t, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: i === REPERTOIRE_TIPS.length - 1 ? 0 : spacing.sm }}>
              <Feather name="check" size={16} color={colors.success} style={{ marginTop: 3 }} />
              <Text style={{ color: colors.textPrimary, flex: 1 }}>{t}</Text>
            </View>
          ))}
        </Card>

        <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
          SUAS REDAÇÕES
        </Text>
        {essays.length === 0 ? (
          <Card>
            <Feather name="edit-3" size={28} color={colors.textMuted} />
            <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: spacing.sm }]}>
              Nenhuma redação ainda
            </Text>
            <Text style={[typography.small, { color: colors.textSecondary, marginTop: 4 }]}>
              Crie sua primeira redação e treine para o ENEM.
            </Text>
          </Card>
        ) : (
          essays.map(e => (
            <Pressable key={e.id} testID={`essay-card-${e.id}`} onPress={() => router.push(`/redacao/${e.id}`)}>
              <Card style={{ marginBottom: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                    <Feather name="edit-3" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.bodyBold, { color: colors.textPrimary }]} numberOfLines={1}>
                      {e.title}
                    </Text>
                    <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={1}>
                      {e.theme}
                    </Text>
                    <Text style={[typography.small, { color: colors.textMuted, marginTop: 2 }]}>
                      {e.status === 'rascunho' ? '🟡 Rascunho' : e.status === 'concluida' ? '🟢 Concluída' : '⭐ Corrigida'}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={20} color={colors.textMuted} />
                </View>
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>

      <Modal visible={createOpen} transparent animationType="slide" onRequestClose={() => setCreateOpen(false)}>
        <Pressable style={[styles.modalBg, { backgroundColor: colors.overlay }]} onPress={() => setCreateOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surface }]} onPress={() => { }}>
            <View style={styles.modalHandle} />
            <Text style={[typography.h3, { color: colors.textPrimary }]}>Nova redação</Text>
            <Input testID="essay-title-input" label="Título" value={title} onChangeText={setTitle} placeholder="Ex: Treino #3" />
            <Input testID="essay-theme-input" label="Tema" value={theme} onChangeText={setTheme} placeholder="Tema da redação" multiline />
            <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: 8 }]}>SUGESTÕES DE TEMAS</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                {SUGGESTED_THEMES.map(t => (
                  <Pressable
                    key={t}
                    testID={`theme-suggestion-${t.slice(0, 10)}`}
                    onPress={() => setTheme(t)}
                    style={[styles.themeChip, { backgroundColor: colors.surfaceMuted }]}
                  >
                    <Text style={{ color: colors.textPrimary, fontWeight: '600', fontSize: 12 }}>
                      {t.length > 40 ? t.slice(0, 40) + '...' : t}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
            <Button label="Criar redação" testID="confirm-create-essay" onPress={onCreate} loading={creating} fullWidth size="lg" />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  addBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  themeChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.full,
    maxWidth: 280,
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
});

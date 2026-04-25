import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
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
import Input from '../../src/components/Input';
import Loader from '../../src/components/Loader';
import ScreenHeader from '../../src/components/ScreenHeader';
import { radius, spacing, typography } from '../../src/theme';

const CHECKLIST = [
  'Tese clara na introdução',
  'Pelo menos 2 argumentos no desenvolvimento',
  'Coesão entre parágrafos',
  'Proposta de intervenção (ENEM)',
  'Ortografia revisada',
  'Conclusão amarra os argumentos',
];

export default function RedacaoEditor() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [essay, setEssay] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [intro, setIntro] = useState('');
  const [dev, setDev] = useState('');
  const [conc, setConc] = useState('');
  const [repertoire, setRepertoire] = useState('');
  const [saving, setSaving] = useState(false);
  const [correcting, setCorrecting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const e = await api.get<any>(`/essays/${id}`);
      setEssay(e);
      setIntro(e.intro || '');
      setDev(e.development || '');
      setConc(e.conclusion || '');
      setRepertoire((e.repertoire || []).join('\n'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      await api.patch(`/essays/${id}`, {
        title: essay.title,
        theme: essay.theme,
        intro,
        development: dev,
        conclusion: conc,
        repertoire: repertoire.split('\n').filter(s => s.trim()),
        status: essay.status,
      });
      Alert.alert('Salvo!', 'Sua redação foi salva.');
    } catch (e: any) {
      Alert.alert('Erro', e?.message);
    } finally {
      setSaving(false);
    }
  };

  const correct = async () => {
    if (!intro.trim() && !dev.trim() && !conc.trim()) {
      Alert.alert('Escreva algo', 'Adicione conteúdo antes de pedir correção.');
      return;
    }
    setCorrecting(true);
    try {
      await save();
      const fb = await api.post<any>(`/essays/${id}/correct`);
      load();
      const summary = fb?.nota_total
        ? `Nota total: ${fb.nota_total}\n\nPontos fortes:\n- ${(fb.pontos_fortes || []).slice(0, 3).join('\n- ')}\n\nA melhorar:\n- ${(fb.pontos_fracos || []).slice(0, 3).join('\n- ')}`
        : 'Correção concluída. Veja abaixo.';
      Alert.alert('Correção pronta', summary);
    } catch (e: any) {
      Alert.alert('Erro', e?.message);
    } finally {
      setCorrecting(false);
    }
  };

  const del = () => {
    Alert.alert('Excluir redação?', '', [
      { text: 'Cancelar' },
      { text: 'Excluir', style: 'destructive', onPress: async () => { await api.delete(`/essays/${id}`); router.back(); } },
    ]);
  };

  if (loading || !essay) return <Loader />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScreenHeader
        title={essay.title}
        subtitle={essay.theme}
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }}>
          <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
            CHECKLIST
          </Text>
          <Card style={{ marginBottom: spacing.lg }}>
            {CHECKLIST.map((c, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: 6 }}>
                <Feather name="check-square" size={16} color={colors.primary} />
                <Text style={{ color: colors.textPrimary, flex: 1 }}>{c}</Text>
              </View>
            ))}
          </Card>

          <Input testID="intro-input" label="Introdução (com tese)" value={intro} onChangeText={setIntro} multiline placeholder="Apresente o tema e sua tese..." />
          <Input testID="dev-input" label="Desenvolvimento (argumentos)" value={dev} onChangeText={setDev} multiline placeholder="Argumento 1, argumento 2, repertório..." />
          <Input testID="conc-input" label="Conclusão (proposta de intervenção)" value={conc} onChangeText={setConc} multiline placeholder="Retome a tese e proponha solução..." />
          <Input testID="repertoire-input" label="Repertório (1 por linha)" value={repertoire} onChangeText={setRepertoire} multiline placeholder="Citações, dados, filmes..." />

          {essay.feedback && essay.feedback.competencias ? (
            <Card style={{ marginTop: spacing.md }}>
              <Text style={[typography.h4, { color: colors.textPrimary }]}>Feedback da IA</Text>
              <Text style={[typography.h2, { color: colors.primary, marginTop: spacing.sm }]}>
                Nota: {essay.feedback.nota_total}
              </Text>
              {(essay.feedback.competencias || []).map((c: any, i: number) => (
                <View key={i} style={{ marginTop: spacing.sm }}>
                  <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>
                    {c.nome} — {c.nota}
                  </Text>
                  <Text style={[typography.small, { color: colors.textSecondary }]}>{c.comentario}</Text>
                </View>
              ))}
              {(essay.feedback.sugestoes || []).length > 0 ? (
                <>
                  <Text style={[typography.caption, { color: colors.textSecondary, marginTop: spacing.md }]}>SUGESTÕES</Text>
                  {essay.feedback.sugestoes.map((s: string, i: number) => (
                    <Text key={i} style={[typography.small, { color: colors.textPrimary, marginTop: 4 }]}>• {s}</Text>
                  ))}
                </>
              ) : null}
            </Card>
          ) : null}

          <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg }}>
            <Button label="Salvar" testID="essay-save" onPress={save} loading={saving} variant="secondary" style={{ flex: 1 }} icon="save" />
            <Button label="Corrigir IA" testID="essay-correct" onPress={correct} loading={correcting} style={{ flex: 1 }} icon="zap" variant="accent" />
          </View>
          <Button label="Excluir" testID="essay-delete" onPress={del} variant="danger" icon="trash-2" style={{ marginTop: spacing.md }} fullWidth />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({});

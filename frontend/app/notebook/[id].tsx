import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../../src/ThemeProvider';
import { api } from '../../src/api';
import Card from '../../src/components/Card';
import Button from '../../src/components/Button';
import Input from '../../src/components/Input';
import Badge from '../../src/components/Badge';
import Loader from '../../src/components/Loader';
import ScreenHeader from '../../src/components/ScreenHeader';
import PillTabs from '../../src/components/PillTabs';
import { radius, spacing, typography, subjectAccent } from '../../src/theme';
import { NOTEBOOK_STATUS } from '../../src/constants';

const QUICK_ACTIONS = [
  { id: 'summary', label: 'Resumir isso', icon: 'file-text', color: '#3B82F6' },
  { id: 'simple', label: 'Explicar fácil', icon: 'help-circle', color: '#22C55E' },
  { id: 'enem', label: 'Estilo ENEM', icon: 'award', color: '#F97316' },
  { id: 'flashcards', label: 'Criar flashcards', icon: 'layers', color: '#A855F7' },
  { id: 'quiz', label: 'Criar quiz', icon: 'check-square', color: '#EAB308' },
  { id: 'mind', label: 'Mapa mental', icon: 'git-branch', color: '#06B6D4' },
];

export default function NotebookDetail() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'study' | 'materials' | 'practice'>('study');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [textOpen, setTextOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [textContent, setTextContent] = useState('');
  const [textName, setTextName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkDesc, setLinkDesc] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const d = await api.get(`/notebooks/${id}`);
      setData(d);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const runAction = async (actionId: string) => {
    if (!id) return;
    setActionLoading(actionId);
    try {
      if (actionId === 'summary') {
        await api.post('/ai/summary', { notebook_id: id });
      } else if (actionId === 'simple') {
        await api.post('/ai/explain', { notebook_id: id, style: 'simple' });
      } else if (actionId === 'enem') {
        await api.post('/ai/explain', { notebook_id: id, style: 'enem' });
      } else if (actionId === 'mind') {
        await api.post('/ai/mind-map', { notebook_id: id });
      } else if (actionId === 'flashcards') {
        const r = await api.post<any[]>('/ai/flashcards', { notebook_id: id, count: 8 });
        Alert.alert('Pronto!', `${r.length} flashcards criados.`);
      } else if (actionId === 'quiz') {
        const r = await api.post<any>('/ai/quiz', { notebook_id: id, count: 5 });
        if (r?.quiz?.id) router.push(`/quiz/${r.quiz.id}`);
        return;
      }
      await load();
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Não foi possível gerar agora');
    } finally {
      setActionLoading(null);
    }
  };

  const onAddText = async () => {
    if (!id || !textContent.trim()) return;
    await api.post('/source-files', {
      notebook_id: id,
      file_name: textName || 'Anotação',
      file_type: 'text',
      extracted_text: textContent,
    });
    setTextOpen(false);
    setTextContent('');
    setTextName('');
    load();
  };

  const onAddLink = async () => {
    if (!id || !linkUrl.trim()) return;
    await api.post('/source-files', {
      notebook_id: id,
      file_name: linkUrl,
      file_type: 'link',
      url: linkUrl,
      extracted_text: linkDesc,
    });
    setLinkOpen(false);
    setLinkUrl('');
    setLinkDesc('');
    load();
  };

  const onAddImage = async () => {
    if (!id) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permissão', 'Precisamos acesso à galeria.');
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      base64: true,
      quality: 0.6,
    });
    if (r.canceled) return;
    const a = r.assets[0];
    if (!a.base64) return;
    setActionLoading('upload');
    try {
      const f = await api.post<any>('/source-files', {
        notebook_id: id,
        file_name: a.fileName || 'imagem.jpg',
        file_type: 'image',
        mime_type: a.mimeType || 'image/jpeg',
        file_size: a.fileSize || 0,
        base64_data: a.base64,
      });
      // run OCR
      try {
        const ocr = await api.post<{ extracted_text: string }>(`/source-files/${f.id}/ocr`);
        if (ocr.extracted_text) {
          Alert.alert('Texto extraído', 'OCR aplicado com sucesso.');
        }
      } catch { /* keep silent */ }
      load();
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Falha no upload');
    } finally {
      setActionLoading(null);
    }
  };

  const onAddDocument = async () => {
    if (!id) return;
    const r = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'audio/*'],
      copyToCacheDirectory: true,
    });
    if (r.canceled) return;
    const a = r.assets[0];
    setActionLoading('upload');
    try {
      // Read file as base64
      const FileSystem = await import('expo-file-system/legacy');
      let b64 = '';
      try {
        b64 = await FileSystem.readAsStringAsync(a.uri, { encoding: 'base64' });
      } catch {
        b64 = '';
      }
      const isAudio = (a.mimeType || '').startsWith('audio/') || a.name?.match(/\.(mp3|m4a|wav|ogg)$/i);
      const f = await api.post<any>('/source-files', {
        notebook_id: id,
        file_name: a.name,
        file_type: isAudio ? 'audio' : 'pdf',
        mime_type: a.mimeType || (isAudio ? 'audio/mp4' : 'application/pdf'),
        file_size: a.size || 0,
        base64_data: b64,
      });
      if (isAudio) {
        try {
          await api.post(`/source-files/${f.id}/transcribe`);
          Alert.alert('Transcrição', 'Áudio transcrito com sucesso.');
        } catch { /* keep silent */ }
      }
      load();
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Falha no upload');
    } finally {
      setActionLoading(null);
    }
  };

  const deleteFile = (fid: string) => {
    Alert.alert('Excluir material?', '', [
      { text: 'Cancelar' },
      { text: 'Excluir', style: 'destructive', onPress: async () => { await api.delete(`/source-files/${fid}`); load(); } },
    ]);
  };

  const deleteNotebook = () => {
    Alert.alert('Excluir notebook?', 'Vai pra lixeira.', [
      { text: 'Cancelar' },
      { text: 'Excluir', style: 'destructive', onPress: async () => { await api.delete(`/notebooks/${id}`); router.back(); } },
    ]);
  };

  const updateStatus = async (st: string) => {
    await api.patch(`/notebooks/${id}`, { ...data.notebook, status: st });
    load();
  };

  if (loading || !data) return <Loader />;

  const nb = data.notebook;
  const status = NOTEBOOK_STATUS.find(s => s.value === nb.status);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScreenHeader
        title={nb.title}
        subtitle={status?.label}
        onBack={() => router.back()}
        right={
          <Pressable testID="delete-notebook-button" onPress={deleteNotebook} hitSlop={8}>
            <Feather name="trash-2" size={20} color={colors.textMuted} />
          </Pressable>
        }
      />

      <PillTabs
        testIDPrefix="notebook-tab"
        options={[
          { value: 'study', label: 'Estudo' },
          { value: 'materials', label: `Materiais (${data.files.length})` },
          { value: 'practice', label: `Prática (${data.flashcards.length + data.quizzes.length})` },
        ]}
        value={tab}
        onChange={(v: any) => setTab(v)}
      />

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }}>
        {/* Status row */}
        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', marginBottom: spacing.lg }}>
          {NOTEBOOK_STATUS.map(s => (
            <Pressable
              key={s.value}
              testID={`set-status-${s.value}`}
              onPress={() => updateStatus(s.value)}
              style={[
                styles.statusOpt,
                {
                  backgroundColor: nb.status === s.value ? s.color : colors.surfaceMuted,
                },
              ]}
            >
              <Text style={{
                color: nb.status === s.value ? '#fff' : colors.textPrimary,
                fontSize: 12,
                fontWeight: '700',
              }}>
                {s.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {tab === 'study' ? (
          <>
            {/* Quick Actions */}
            <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
              AÇÕES RÁPIDAS COM IA
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: spacing.sm, paddingBottom: spacing.md }}>
                {QUICK_ACTIONS.map(a => (
                  <Pressable
                    key={a.id}
                    testID={`action-${a.id}`}
                    onPress={() => runAction(a.id)}
                    disabled={actionLoading !== null}
                    style={[styles.action, { backgroundColor: colors.surface, borderColor: colors.border, opacity: actionLoading && actionLoading !== a.id ? 0.5 : 1 }]}
                  >
                    <View style={[styles.actionIcon, { backgroundColor: a.color + '20' }]}>
                      <Feather name={a.icon as any} size={18} color={a.color} />
                    </View>
                    <Text style={[typography.small, { color: colors.textPrimary, marginTop: 6, fontWeight: '600' }]}>
                      {actionLoading === a.id ? 'Gerando...' : a.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            {/* Notes / generated content */}
            {data.notes.length === 0 ? (
              <Card>
                <Feather name="file-text" size={28} color={colors.textMuted} />
                <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: spacing.sm }]}>
                  Sem conteúdo de estudo ainda
                </Text>
                <Text style={[typography.small, { color: colors.textSecondary, marginTop: 4 }]}>
                  Adicione materiais (aba Materiais) e gere resumos, explicações ou flashcards aqui!
                </Text>
              </Card>
            ) : (
              data.notes.map((n: any) => (
                <Card key={n.id} style={{ marginBottom: spacing.md }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm }}>
                    <Text style={[typography.bodyBold, { color: colors.textPrimary }]}>
                      {n.title}
                    </Text>
                    <Pressable testID={`delete-note-${n.id}`} onPress={async () => { await api.delete(`/notes/${n.id}`); load(); }}>
                      <Feather name="trash-2" size={16} color={colors.textMuted} />
                    </Pressable>
                  </View>
                  <Badge label={n.note_type} color={colors.primarySoft} textColor={colors.primary} />
                  <Text style={[{ color: colors.textPrimary, marginTop: spacing.md, lineHeight: 22 }]}>
                    {n.content}
                  </Text>
                </Card>
              ))
            )}
          </>
        ) : null}

        {tab === 'materials' ? (
          <>
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', marginBottom: spacing.md }}>
              <Pressable testID="add-text-button" onPress={() => setTextOpen(true)} style={[styles.addItem, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Feather name="type" size={18} color={colors.primary} />
                <Text style={{ color: colors.textPrimary, fontWeight: '600', marginTop: 4 }}>Texto</Text>
              </Pressable>
              <Pressable testID="add-image-button" onPress={onAddImage} style={[styles.addItem, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Feather name="image" size={18} color={colors.primary} />
                <Text style={{ color: colors.textPrimary, fontWeight: '600', marginTop: 4 }}>Imagem</Text>
              </Pressable>
              <Pressable testID="add-document-button" onPress={onAddDocument} style={[styles.addItem, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Feather name="file" size={18} color={colors.primary} />
                <Text style={{ color: colors.textPrimary, fontWeight: '600', marginTop: 4 }}>PDF/Áudio</Text>
              </Pressable>
              <Pressable testID="add-link-button" onPress={() => setLinkOpen(true)} style={[styles.addItem, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Feather name="link" size={18} color={colors.primary} />
                <Text style={{ color: colors.textPrimary, fontWeight: '600', marginTop: 4 }}>Link</Text>
              </Pressable>
            </View>

            {actionLoading === 'upload' ? (
              <Card><Text style={{ color: colors.textSecondary }}>Enviando...</Text></Card>
            ) : null}

            {data.files.length === 0 ? (
              <Card>
                <Feather name="upload-cloud" size={28} color={colors.textMuted} />
                <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: spacing.sm }]}>
                  Nenhum material ainda
                </Text>
                <Text style={[typography.small, { color: colors.textSecondary, marginTop: 4 }]}>
                  Adicione textos, imagens, áudios ou links para a IA estudar com você.
                </Text>
              </Card>
            ) : (
              data.files.map((f: any) => (
                <Card key={f.id} style={{ marginBottom: spacing.sm }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
                    <View style={[styles.fileIcon, { backgroundColor: colors.primarySoft }]}>
                      <Feather
                        name={
                          f.file_type === 'image' ? 'image' :
                          f.file_type === 'audio' ? 'volume-2' :
                          f.file_type === 'pdf' ? 'file-text' :
                          f.file_type === 'link' ? 'link' :
                          f.file_type === 'video' ? 'video' : 'type'
                        }
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.bodyBold, { color: colors.textPrimary }]} numberOfLines={1}>
                        {f.file_name}
                      </Text>
                      <Text style={[typography.small, { color: colors.textSecondary }]}>
                        {f.file_type.toUpperCase()}
                      </Text>
                      {f.extracted_text ? (
                        <Text style={[typography.small, { color: colors.textMuted, marginTop: 4 }]} numberOfLines={3}>
                          {f.extracted_text}
                        </Text>
                      ) : null}
                      {f.transcript ? (
                        <Text style={[typography.small, { color: colors.textMuted, marginTop: 4 }]} numberOfLines={3}>
                          🎙 {f.transcript}
                        </Text>
                      ) : null}
                    </View>
                    <Pressable testID={`delete-file-${f.id}`} onPress={() => deleteFile(f.id)}>
                      <Feather name="trash-2" size={18} color={colors.textMuted} />
                    </Pressable>
                  </View>
                </Card>
              ))
            )}
          </>
        ) : null}

        {tab === 'practice' ? (
          <>
            <View style={{ flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg }}>
              <Button
                label={`Flashcards (${data.flashcards.length})`}
                testID="open-flashcards-button"
                icon="layers"
                variant="secondary"
                onPress={() => router.push(`/flashcards/${id}`)}
                style={{ flex: 1 }}
              />
              <Button
                label="Criar com IA"
                testID="generate-flashcards-button"
                icon="zap"
                variant="accent"
                onPress={() => runAction('flashcards')}
                loading={actionLoading === 'flashcards'}
                style={{ flex: 1 }}
              />
            </View>

            <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
              QUIZZES
            </Text>
            <Button
              label="Gerar quiz com IA"
              testID="generate-quiz-button"
              icon="zap"
              onPress={() => runAction('quiz')}
              loading={actionLoading === 'quiz'}
              fullWidth
              style={{ marginBottom: spacing.md }}
            />
            {data.quizzes.length === 0 ? (
              <Card><Text style={{ color: colors.textSecondary }}>Sem quizzes ainda. Gere um agora!</Text></Card>
            ) : (
              data.quizzes.map((q: any) => (
                <Pressable
                  key={q.id}
                  testID={`quiz-card-${q.id}`}
                  onPress={() => router.push(`/quiz/${q.id}`)}
                >
                  <Card style={{ marginBottom: spacing.sm }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                      <View style={[styles.fileIcon, { backgroundColor: colors.accentSoft }]}>
                        <Feather name="check-square" size={20} color={colors.warning} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[typography.bodyBold, { color: colors.textPrimary }]} numberOfLines={1}>
                          {q.title}
                        </Text>
                        <Text style={[typography.small, { color: colors.textSecondary }]}>
                          Estilo: {q.style === 'enem' ? 'ENEM' : 'escolar'}
                        </Text>
                      </View>
                      <Feather name="chevron-right" size={18} color={colors.textMuted} />
                    </View>
                  </Card>
                </Pressable>
              ))
            )}
          </>
        ) : null}
      </ScrollView>

      {/* Add text modal */}
      <Modal visible={textOpen} transparent animationType="slide" onRequestClose={() => setTextOpen(false)}>
        <Pressable style={[styles.modalBg, { backgroundColor: colors.overlay }]} onPress={() => setTextOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surface }]} onPress={() => { }}>
            <View style={styles.modalHandle} />
            <Text style={[typography.h3, { color: colors.textPrimary }]}>Adicionar texto</Text>
            <Input testID="text-name-input" label="Título" value={textName} onChangeText={setTextName} placeholder="Ex: Resumo da aula 5" />
            <Input testID="text-content-input" label="Conteúdo" value={textContent} onChangeText={setTextContent} placeholder="Cole aqui o texto/conteúdo de estudo..." multiline />
            <Button label="Adicionar" testID="confirm-add-text" onPress={onAddText} fullWidth />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Add link modal */}
      <Modal visible={linkOpen} transparent animationType="slide" onRequestClose={() => setLinkOpen(false)}>
        <Pressable style={[styles.modalBg, { backgroundColor: colors.overlay }]} onPress={() => setLinkOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surface }]} onPress={() => { }}>
            <View style={styles.modalHandle} />
            <Text style={[typography.h3, { color: colors.textPrimary }]}>Adicionar link</Text>
            <Input testID="link-url-input" label="URL" value={linkUrl} onChangeText={setLinkUrl} placeholder="https://..." autoCapitalize="none" />
            <Input testID="link-desc-input" label="Descrição (opcional)" value={linkDesc} onChangeText={setLinkDesc} placeholder="Sobre o que é esse link?" multiline />
            <Button label="Adicionar" testID="confirm-add-link" onPress={onAddLink} fullWidth />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  statusOpt: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  action: {
    width: 110,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addItem: {
    flex: 1,
    minWidth: '22%',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  fileIcon: {
    width: 40,
    height: 40,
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
});

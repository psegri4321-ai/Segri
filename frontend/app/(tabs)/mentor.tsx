import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../../src/ThemeProvider';
import { useAuth } from '../../src/AuthProvider';
import { api } from '../../src/api';
import { radius, spacing, typography } from '../../src/theme';

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTIONS = [
  'O que estudar agora?',
  'Como organizar minha rotina?',
  'Estou com dificuldade em uma matéria',
  'Como melhorar minha redação?',
  'Como me preparar para a prova?',
  'Como parar de procrastinar?',
];

export default function MentorScreen() {
  const { colors } = useTheme();
  const { profile } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [convId, setConvId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const scroll = useRef<ScrollView>(null);

  const initialPush = useCallback(async () => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content: `Olá ${profile?.name?.split(' ')[0] || ''}! Eu sou seu Mentor Escolar AI. Posso te ajudar com dúvidas, montar plano de estudo, dar dicas pra prova, melhorar redação ou simplesmente ouvir. O que rola hoje?`,
      },
    ]);
  }, [profile]);

  useEffect(() => {
    initialPush();
  }, [initialPush]);

  const send = async (text?: string) => {
    const txt = (text || input).trim();
    if (!txt || sending) return;
    setInput('');
    const userMsg: Msg = { id: `u-${Date.now()}`, role: 'user', content: txt };
    setMessages(m => [...m, userMsg]);
    setSending(true);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    try {
      const r = await api.post<{ conversation_id: string; reply: string }>('/mentor/message', {
        conversation_id: convId,
        text: txt,
      });
      if (!convId) setConvId(r.conversation_id);
      const aiMsg: Msg = { id: `a-${Date.now()}`, role: 'assistant', content: r.reply };
      setMessages(m => [...m, aiMsg]);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    } catch (e: any) {
      setMessages(m => [...m, { id: `e-${Date.now()}`, role: 'assistant', content: `Erro: ${e?.message || 'Tente de novo'}` }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={[styles.header, { borderColor: colors.border }]}>
        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <MaterialCommunityIcons name="brain" size={22} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[typography.bodyBold, { color: colors.textPrimary }]}>Mentor Escolar AI</Text>
          <Text style={[typography.small, { color: colors.success }]}>● Online</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={80}
      >
        <ScrollView
          ref={scroll}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 30 }}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        >
          {messages.map(m => (
            <View
              key={m.id}
              style={[
                styles.bubbleRow,
                { justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' },
              ]}
            >
              <View
                style={[
                  styles.bubble,
                  {
                    backgroundColor: m.role === 'user' ? colors.primary : colors.surface,
                    borderColor: colors.border,
                    borderTopRightRadius: m.role === 'user' ? 4 : radius.lg,
                    borderTopLeftRadius: m.role === 'user' ? radius.lg : 4,
                  },
                ]}
              >
                <Text
                  style={{
                    color: m.role === 'user' ? '#fff' : colors.textPrimary,
                    fontSize: 15,
                    lineHeight: 22,
                  }}
                >
                  {m.content}
                </Text>
              </View>
            </View>
          ))}
          {sending ? (
            <View style={[styles.bubbleRow, { justifyContent: 'flex-start' }]}>
              <View style={[styles.bubble, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.textMuted }}>Pensando...</Text>
              </View>
            </View>
          ) : null}

          {messages.length <= 1 ? (
            <View style={{ marginTop: spacing.md }}>
              <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
                SUGESTÕES
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {SUGGESTIONS.map(s => (
                  <Pressable
                    key={s}
                    testID={`mentor-suggestion-${s.slice(0, 10)}`}
                    onPress={() => send(s)}
                    style={[styles.suggChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View style={[styles.inputBar, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <TextInput
            testID="mentor-input"
            value={input}
            onChangeText={setInput}
            placeholder="Pergunte algo ao Mentor..."
            placeholderTextColor={colors.textMuted}
            style={{ flex: 1, color: colors.textPrimary, fontSize: 15, maxHeight: 100 }}
            multiline
          />
          <Pressable
            testID="mentor-send-button"
            onPress={() => send()}
            disabled={sending || !input.trim()}
            style={[styles.sendBtn, { backgroundColor: input.trim() ? colors.primary : colors.surfaceMuted, opacity: sending ? 0.5 : 1 }]}
          >
            <Feather name="send" size={18} color={input.trim() ? '#fff' : colors.textMuted} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  bubbleRow: { flexDirection: 'row', marginBottom: spacing.md },
  bubble: {
    maxWidth: '85%',
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  suggChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    paddingBottom: Platform.OS === 'ios' ? spacing.md : spacing.sm,
    borderTopWidth: 1,
    gap: spacing.sm,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

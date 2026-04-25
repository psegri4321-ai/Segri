import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../src/ThemeProvider';
import { useAuth } from '../src/AuthProvider';
import Button from '../src/components/Button';
import Input from '../src/components/Input';
import { radius, spacing, typography } from '../src/theme';

export default function Login() {
  const { colors } = useTheme();
  const { signin } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async () => {
    setErr(null);
    if (!email || !password) {
      setErr('Preencha e-mail e senha');
      return;
    }
    setLoading(true);
    try {
      await signin(email.trim(), password);
      router.replace('/(tabs)/home');
    } catch (e: any) {
      setErr(e?.message || 'Erro ao entrar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.brand, { backgroundColor: colors.primarySoft }]}>
            <MaterialCommunityIcons name="school" size={48} color={colors.primary} />
          </View>
          <Text style={[typography.h1, { color: colors.textPrimary, textAlign: 'center', marginTop: spacing.lg }]}>
            Estuda+ AI
          </Text>
          <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center', marginTop: 4 }]}>
            Seu companheiro de estudos inteligente
          </Text>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[typography.h3, { color: colors.textPrimary, marginBottom: spacing.lg }]}>Entrar</Text>

            <Input
              label="E-mail"
              testID="login-email-input"
              placeholder="seu@email.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
            />
            <Input
              label="Senha"
              testID="login-password-input"
              placeholder="Sua senha"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
            />

            {err ? (
              <Text style={{ color: colors.error, marginBottom: spacing.md }}>{err}</Text>
            ) : null}

            <Button
              label="Entrar"
              testID="login-submit-button"
              onPress={onSubmit}
              loading={loading}
              fullWidth
              size="lg"
            />

            <View style={styles.bottomRow}>
              <Text style={{ color: colors.textSecondary }}>Não tem conta? </Text>
              <Pressable testID="go-to-signup-button" onPress={() => router.push('/signup')}>
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Criar conta</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flexGrow: 1,
    padding: spacing.xl,
    justifyContent: 'center',
  },
  brand: {
    alignSelf: 'center',
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    marginTop: spacing.xxl,
    borderRadius: radius.lg,
    padding: spacing.xl,
    borderWidth: 1,
  },
  bottomRow: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    justifyContent: 'center',
  },
});

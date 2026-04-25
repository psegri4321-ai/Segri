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
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../src/ThemeProvider';
import { useAuth } from '../src/AuthProvider';
import Button from '../src/components/Button';
import Input from '../src/components/Input';
import { radius, spacing, typography } from '../src/theme';
import { GRADES, GOALS, TUTOR_STYLES, COMMON_SUBJECTS_9, COMMON_SUBJECTS_EM } from '../src/constants';

type Step = 'account' | 'grade' | 'goal' | 'subjects' | 'style';

export default function Signup() {
  const { colors } = useTheme();
  const { signup } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<Step>('account');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [school, setSchool] = useState('');
  const [grade, setGrade] = useState('1em');
  const [goal, setGoal] = useState('Melhorar notas');
  const [hours, setHours] = useState('5');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [difficult, setDifficult] = useState<string[]>([]);
  const [tutorStyle, setTutorStyle] = useState('Professor paciente');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const subjectPool = grade === '9ano' ? COMMON_SUBJECTS_9 : COMMON_SUBJECTS_EM;

  const toggle = (arr: string[], setter: (v: string[]) => void, item: string) => {
    setter(arr.includes(item) ? arr.filter(i => i !== item) : [...arr, item]);
  };

  const next = () => {
    setErr(null);
    if (step === 'account') {
      if (!name.trim() || !email.trim() || !password) {
        setErr('Preencha todos os campos');
        return;
      }
      if (password.length < 6) {
        setErr('A senha precisa de no mínimo 6 caracteres');
        return;
      }
      setStep('grade');
    } else if (step === 'grade') setStep('goal');
    else if (step === 'goal') setStep('subjects');
    else if (step === 'subjects') setStep('style');
  };

  const back = () => {
    if (step === 'grade') setStep('account');
    else if (step === 'goal') setStep('grade');
    else if (step === 'subjects') setStep('goal');
    else if (step === 'style') setStep('subjects');
    else router.back();
  };

  const onFinish = async () => {
    setErr(null);
    setLoading(true);
    try {
      await signup({
        name: name.trim(),
        email: email.trim(),
        password,
        grade,
        school: school.trim() || null,
        goal,
        weekly_hours: Number(hours) || 5,
        tutor_style: tutorStyle,
        favorite_subjects: favorites,
        difficult_subjects: difficult,
      });
      router.replace('/(tabs)/home');
    } catch (e: any) {
      setErr(e?.message || 'Erro ao cadastrar');
    } finally {
      setLoading(false);
    }
  };

  const stepNumber = ['account', 'grade', 'goal', 'subjects', 'style'].indexOf(step) + 1;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.topRow}>
          <Pressable onPress={back} testID="signup-back-button" style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }]}>
            <Feather name="arrow-left" size={20} color={colors.textPrimary} />
          </Pressable>
          <Text style={[typography.bodyBold, { color: colors.textSecondary }]}>
            Passo {stepNumber} de 5
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {step === 'account' ? (
            <>
              <Text style={[typography.h1, { color: colors.textPrimary }]}>
                Bora começar
              </Text>
              <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.xl }]}>
                Crie sua conta para salvar tudo seu.
              </Text>
              <Input label="Nome" testID="signup-name-input" value={name} onChangeText={setName} placeholder="Seu nome" />
              <Input label="E-mail" testID="signup-email-input" value={email} onChangeText={setEmail} placeholder="seu@email.com" keyboardType="email-address" autoCapitalize="none" />
              <Input label="Senha" testID="signup-password-input" value={password} onChangeText={setPassword} placeholder="Mín. 6 caracteres" secureTextEntry />
              <Input label="Escola (opcional)" testID="signup-school-input" value={school} onChangeText={setSchool} placeholder="Nome da sua escola" />
            </>
          ) : null}

          {step === 'grade' ? (
            <>
              <Text style={[typography.h1, { color: colors.textPrimary }]}>Qual sua série?</Text>
              <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.lg }]}>
                Vamos personalizar tudo pra você.
              </Text>
              {GRADES.map(g => (
                <Pressable
                  key={g.value}
                  testID={`grade-option-${g.value}`}
                  onPress={() => setGrade(g.value)}
                  style={[
                    styles.optionCard,
                    {
                      backgroundColor: grade === g.value ? colors.primarySoft : colors.surface,
                      borderColor: grade === g.value ? colors.primary : colors.border,
                      borderWidth: grade === g.value ? 2 : 1,
                    },
                  ]}
                >
                  <Text style={[typography.bodyBold, { color: colors.textPrimary }]}>{g.label}</Text>
                </Pressable>
              ))}
              <Input
                label="Horas disponíveis por semana"
                testID="signup-hours-input"
                value={hours}
                onChangeText={setHours}
                keyboardType="number-pad"
                hint="Quantas horas você pode estudar por semana?"
              />
            </>
          ) : null}

          {step === 'goal' ? (
            <>
              <Text style={[typography.h1, { color: colors.textPrimary }]}>Seu objetivo</Text>
              <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.lg }]}>
                Vou focar em te ajudar nisso.
              </Text>
              {GOALS.map(g => (
                <Pressable
                  key={g}
                  testID={`goal-option-${g}`}
                  onPress={() => setGoal(g)}
                  style={[
                    styles.optionCard,
                    {
                      backgroundColor: goal === g ? colors.primarySoft : colors.surface,
                      borderColor: goal === g ? colors.primary : colors.border,
                      borderWidth: goal === g ? 2 : 1,
                    },
                  ]}
                >
                  <Text style={[typography.bodyBold, { color: colors.textPrimary }]}>{g}</Text>
                </Pressable>
              ))}
            </>
          ) : null}

          {step === 'subjects' ? (
            <>
              <Text style={[typography.h1, { color: colors.textPrimary }]}>Suas matérias</Text>
              <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.md }]}>
                Marque as <Text style={{ fontWeight: '700' }}>favoritas</Text> (toque uma vez)
              </Text>
              <View style={styles.chipWrap}>
                {subjectPool.map(s => {
                  const fav = favorites.includes(s);
                  return (
                    <Pressable
                      key={`fav-${s}`}
                      testID={`favorite-subject-${s}`}
                      onPress={() => toggle(favorites, setFavorites, s)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: fav ? colors.success : colors.surfaceMuted,
                          borderColor: fav ? colors.success : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ color: fav ? '#fff' : colors.textPrimary, fontWeight: '600' }}>{s}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.lg, marginBottom: spacing.md }]}>
                E as <Text style={{ fontWeight: '700' }}>com dificuldade</Text>:
              </Text>
              <View style={styles.chipWrap}>
                {subjectPool.map(s => {
                  const diff = difficult.includes(s);
                  return (
                    <Pressable
                      key={`dif-${s}`}
                      testID={`difficult-subject-${s}`}
                      onPress={() => toggle(difficult, setDifficult, s)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: diff ? colors.error : colors.surfaceMuted,
                          borderColor: diff ? colors.error : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ color: diff ? '#fff' : colors.textPrimary, fontWeight: '600' }}>{s}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          {step === 'style' ? (
            <>
              <Text style={[typography.h1, { color: colors.textPrimary }]}>Estilo do tutor IA</Text>
              <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.lg }]}>
                Como quer que o Mentor IA fale com você?
              </Text>
              {TUTOR_STYLES.map(t => (
                <Pressable
                  key={t.value}
                  testID={`tutor-style-${t.value}`}
                  onPress={() => setTutorStyle(t.value)}
                  style={[
                    styles.optionCard,
                    {
                      backgroundColor: tutorStyle === t.value ? colors.primarySoft : colors.surface,
                      borderColor: tutorStyle === t.value ? colors.primary : colors.border,
                      borderWidth: tutorStyle === t.value ? 2 : 1,
                    },
                  ]}
                >
                  <Text style={[typography.bodyBold, { color: colors.textPrimary }]}>{t.value}</Text>
                  <Text style={[typography.small, { color: colors.textSecondary, marginTop: 2 }]}>{t.desc}</Text>
                </Pressable>
              ))}
            </>
          ) : null}

          {err ? <Text style={{ color: colors.error, marginTop: spacing.md }}>{err}</Text> : null}

          <View style={{ height: spacing.xl }} />
          {step !== 'style' ? (
            <Button label="Continuar" testID="signup-next-button" onPress={next} fullWidth size="lg" icon="arrow-right" />
          ) : (
            <Button
              label="Criar minha conta"
              testID="signup-finish-button"
              onPress={onFinish}
              loading={loading}
              fullWidth
              size="lg"
              icon="check"
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  optionCard: {
    padding: spacing.lg,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
});

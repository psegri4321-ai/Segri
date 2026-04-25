import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/ThemeProvider';
import { useAuth } from '../src/AuthProvider';
import Button from '../src/components/Button';
import Input from '../src/components/Input';
import ScreenHeader from '../src/components/ScreenHeader';
import { radius, spacing, typography } from '../src/theme';
import { GRADES, GOALS, TUTOR_STYLES } from '../src/constants';

export default function Settings() {
  const { colors } = useTheme();
  const { profile, updateProfile } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [school, setSchool] = useState('');
  const [grade, setGrade] = useState('1em');
  const [goal, setGoal] = useState('Melhorar notas');
  const [hours, setHours] = useState('5');
  const [tutorStyle, setTutorStyle] = useState('Professor paciente');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setSchool(profile.school || '');
      setGrade(profile.grade || '1em');
      setGoal(profile.goal || 'Melhorar notas');
      setHours(String(profile.weekly_hours ?? 5));
      setTutorStyle(profile.tutor_style || 'Professor paciente');
    }
  }, [profile]);

  const save = async () => {
    setSaving(true);
    try {
      await updateProfile({
        name,
        school: school || null,
        grade,
        goal,
        weekly_hours: Number(hours) || 5,
        tutor_style: tutorStyle,
      });
      Alert.alert('Salvo!', 'Suas preferências foram atualizadas.');
    } catch (e: any) {
      Alert.alert('Erro', e?.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScreenHeader title="Configurações" onBack={() => router.back()} />

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }}>
        <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
          DADOS PESSOAIS
        </Text>
        <Input testID="settings-name" label="Nome" value={name} onChangeText={setName} />
        <Input testID="settings-school" label="Escola" value={school} onChangeText={setSchool} />

        <Text style={[typography.caption, { color: colors.textSecondary, marginTop: spacing.md, marginBottom: spacing.sm }]}>
          SÉRIE
        </Text>
        {GRADES.map(g => (
          <Pressable
            key={g.value}
            testID={`settings-grade-${g.value}`}
            onPress={() => setGrade(g.value)}
            style={[
              styles.option,
              {
                backgroundColor: grade === g.value ? colors.primarySoft : colors.surface,
                borderColor: grade === g.value ? colors.primary : colors.border,
                borderWidth: grade === g.value ? 2 : 1,
              },
            ]}
          >
            <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{g.label}</Text>
          </Pressable>
        ))}

        <Text style={[typography.caption, { color: colors.textSecondary, marginTop: spacing.md, marginBottom: spacing.sm }]}>
          OBJETIVO
        </Text>
        {GOALS.map(g => (
          <Pressable
            key={g}
            testID={`settings-goal-${g}`}
            onPress={() => setGoal(g)}
            style={[
              styles.option,
              {
                backgroundColor: goal === g ? colors.primarySoft : colors.surface,
                borderColor: goal === g ? colors.primary : colors.border,
                borderWidth: goal === g ? 2 : 1,
              },
            ]}
          >
            <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{g}</Text>
          </Pressable>
        ))}

        <Input
          label="Horas por semana"
          testID="settings-hours"
          value={hours}
          onChangeText={setHours}
          keyboardType="number-pad"
          containerStyle={{ marginTop: spacing.md }}
        />

        <Text style={[typography.caption, { color: colors.textSecondary, marginTop: spacing.md, marginBottom: spacing.sm }]}>
          ESTILO DO TUTOR IA
        </Text>
        {TUTOR_STYLES.map(t => (
          <Pressable
            key={t.value}
            testID={`settings-style-${t.value}`}
            onPress={() => setTutorStyle(t.value)}
            style={[
              styles.option,
              {
                backgroundColor: tutorStyle === t.value ? colors.primarySoft : colors.surface,
                borderColor: tutorStyle === t.value ? colors.primary : colors.border,
                borderWidth: tutorStyle === t.value ? 2 : 1,
              },
            ]}
          >
            <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{t.value}</Text>
            <Text style={[typography.small, { color: colors.textSecondary, marginTop: 2 }]}>{t.desc}</Text>
          </Pressable>
        ))}

        <Button
          label="Salvar"
          testID="settings-save"
          onPress={save}
          loading={saving}
          fullWidth
          size="lg"
          icon="save"
          style={{ marginTop: spacing.xl }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  option: {
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
});

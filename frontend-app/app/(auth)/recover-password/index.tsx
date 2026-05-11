import React, { useState } from 'react';
import {
  View, ScrollView, StyleSheet, KeyboardAvoidingView,
  Platform, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CustomAppBar } from '@/components/common/CustomAppBar';
import { CustomText } from '@/components/common/CustomText';
import { CustomTextField } from '@/components/common/CustomTextField';
import { authService } from '@/services/auth.service';
import { colors, borderRadius, rh, rw } from '@/theme';

type Step = 'email' | 'otp' | 'done';

export default function RecoverPasswordPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [step,     setStep]     = useState<Step>('email');
  const [email,    setEmail]    = useState('');
  const [code,     setCode]     = useState('');
  const [password, setPassword] = useState('');
  const [confirm,  setConfirm]  = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  const handleSendOtp = async () => {
    if (!email.trim()) { setError('Ingresa tu correo electrónico'); return; }
    setError('');
    setLoading(true);
    try {
      await authService.forgotPassword(email.trim().toLowerCase());
      setStep('otp');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!code.trim())           { setError('Ingresa el código enviado a tu correo'); return; }
    if (password.length < 8)    { setError('La contraseña debe tener al menos 8 caracteres'); return; }
    if (password !== confirm)   { setError('Las contraseñas no coinciden'); return; }
    setError('');
    setLoading(true);
    try {
      await authService.confirmForgotPassword(email.trim().toLowerCase(), code.trim(), password);
      setStep('done');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.root, { paddingBottom: insets.bottom }]}>
        <CustomAppBar title="Recuperar contraseña" onBack={() => router.replace('/login')} />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

          {step === 'done' && (
            <View style={styles.center}>
              <Ionicons name="checkmark-circle" size={rw(72)} color={colors.green200} />
              <CustomText size="xl" weight="bold" color="green200" align="center">¡Contraseña restablecida!</CustomText>
              <CustomText size="sm" color="grey100" align="center">
                Ahora puedes iniciar sesión con tu nueva contraseña.
              </CustomText>
              <TouchableOpacity style={styles.btn} onPress={() => router.replace('/login')} activeOpacity={0.85}>
                <CustomText size="md" weight="semibold" color="white100" align="center">Ir al inicio de sesión</CustomText>
              </TouchableOpacity>
            </View>
          )}

          {step === 'email' && (
            <View style={styles.section}>
              <View style={styles.iconBadge}>
                <Ionicons name="mail-outline" size={rw(32)} color={colors.brown200} />
              </View>
              <CustomText size="xl" weight="bold" color="black100" align="center">Recuperar contraseña</CustomText>
              <CustomText size="sm" color="grey100" align="center">
                Te enviaremos un código de verificación a tu correo electrónico.
              </CustomText>
              <CustomTextField
                label="Correo electrónico" type="email"
                value={email} onChangeText={setEmail}
                placeholder="tu@correo.com" error={error}
              />
              <TouchableOpacity style={[styles.btn, loading && styles.btnDisabled]}
                onPress={handleSendOtp} disabled={loading} activeOpacity={0.85}>
                {loading
                  ? <ActivityIndicator color={colors.white100} />
                  : <CustomText size="md" weight="semibold" color="white100" align="center">Enviar código</CustomText>
                }
              </TouchableOpacity>
            </View>
          )}

          {step === 'otp' && (
            <View style={styles.section}>
              <View style={styles.iconBadge}>
                <Ionicons name="key-outline" size={rw(32)} color={colors.brown200} />
              </View>
              <CustomText size="xl" weight="bold" color="black100" align="center">Verifica tu correo</CustomText>
              <CustomText size="sm" color="grey100" align="center">
                Ingresa el código enviado a{' '}
                <CustomText size="sm" weight="bold" color="brown200">{email}</CustomText>
                {' '}y crea tu nueva contraseña.
              </CustomText>
              <CustomTextField label="Código de verificación" value={code}
                onChangeText={setCode} placeholder="123456" type="dni" />
              <CustomTextField label="Nueva contraseña" type="password"
                value={password} onChangeText={setPassword} />
              <CustomTextField label="Confirmar contraseña" type="password"
                value={confirm} onChangeText={setConfirm} error={error} />
              <TouchableOpacity style={[styles.btn, loading && styles.btnDisabled]}
                onPress={handleConfirm} disabled={loading} activeOpacity={0.85}>
                {loading
                  ? <ActivityIndicator color={colors.white100} />
                  : <CustomText size="md" weight="semibold" color="white100" align="center">Restablecer contraseña</CustomText>
                }
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setError(''); setStep('email'); }}
                style={styles.link} activeOpacity={0.7}>
                <CustomText size="sm" color="grey100" align="center">
                  ¿No recibiste el código?{' '}
                  <CustomText size="sm" color="brown200" weight="semibold">Reintentar</CustomText>
                </CustomText>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.white100 },
  content: { flexGrow: 1, padding: rw(24) },
  section: { gap: rh(16), paddingTop: rh(8) },
  center:  { flex: 1, gap: rh(16), alignItems: 'center', justifyContent: 'center', paddingTop: rh(32) },
  iconBadge: {
    width: rw(72), height: rw(72), borderRadius: rw(36),
    backgroundColor: colors.brown200 + '12',
    justifyContent: 'center', alignItems: 'center', alignSelf: 'center',
  },
  btn:        { backgroundColor: colors.brown200, paddingVertical: rh(14), paddingHorizontal: rw(24), borderRadius: borderRadius.lg, alignItems: 'center' },
  btnDisabled:{ opacity: 0.6 },
  link:       { alignItems: 'center', paddingVertical: rh(4) },
});

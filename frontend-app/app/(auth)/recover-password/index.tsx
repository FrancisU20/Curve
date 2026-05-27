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
import { validatePassword } from '@/utils/validators';

type Step    = 'email' | 'otp' | 'done';
type Channel = 'email' | 'sms';

export default function RecoverPasswordPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [step,            setStep]           = useState<Step>('email');
  const [email,           setEmail]          = useState('');
  const [phone,           setPhone]          = useState('');
  const [selectedChannel, setSelectedChannel] = useState<Channel>('email');
  const [sentChannel,     setSentChannel]    = useState<Channel>('email');
  const [maskedPhone,     setMaskedPhone]    = useState('');
  const [code,            setCode]           = useState('');
  const [password,        setPassword]       = useState('');
  const [confirm,         setConfirm]        = useState('');
  const [loading,         setLoading]        = useState(false);
  const [resending,       setResending]      = useState(false);
  const [error,           setError]          = useState('');
  const [feedback,        setFeedback]       = useState('');

  const inputLabel = selectedChannel === 'sms' ? 'Número de teléfono' : 'Correo electrónico';
  const inputPlaceholder = selectedChannel === 'sms' ? '09999999999' : 'tu@correo.com';
  const inputValue = selectedChannel === 'sms' ? phone : email;

  const handleIdentifierChange = (value: string) => {
    if (selectedChannel === 'sms') {
      setPhone(value);
      return;
    }
    setEmail(value);
  };

  const handleSendOtp = async () => {
    if (selectedChannel === 'email' && !email.trim()) {
      setError('Ingresa tu correo electrónico');
      return;
    }
    if (selectedChannel === 'sms' && !phone.trim()) {
      setError('Ingresa tu número de teléfono');
      return;
    }
    setError('');
    setFeedback('');
    setLoading(true);
    try {
      const result = await authService.forgotPassword(
        selectedChannel === 'sms'
          ? { channel: 'sms', phone: phone.trim() }
          : { channel: 'email', email: email.trim().toLowerCase() },
      );
      setSentChannel(result.channel);
      setMaskedPhone(result.maskedPhone ?? '');
      setStep('otp');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setFeedback('');
    setResending(true);
    try {
      const result = await authService.forgotPassword(
        sentChannel === 'sms'
          ? { channel: 'sms', phone: phone.trim() }
          : { channel: 'email', email: email.trim().toLowerCase() },
      );
      setMaskedPhone(result.maskedPhone ?? maskedPhone);
      setFeedback(sentChannel === 'sms' ? 'Código reenviado a tu celular.' : 'Código reenviado. Revisa tu correo.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setResending(false);
    }
  };

  const handleConfirm = async () => {
    if (!code.trim())                  { setError('Ingresa el código de verificación'); return; }
    const pwdError = validatePassword(password);
    if (pwdError)                      { setError(pwdError); return; }
    if (password !== confirm)          { setError('Las contraseñas no coinciden'); return; }
    setError('');
    setFeedback('');
    setLoading(true);
    try {
      await authService.confirmForgotPassword(
        sentChannel === 'sms'
          ? { channel: 'sms', phone: phone.trim(), code: code.trim(), newPassword: password }
          : { channel: 'email', email: email.trim().toLowerCase(), code: code.trim(), newPassword: password },
      );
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

          {/* ── DONE ───────────────────────────────────────────────────── */}
          {step === 'done' && (
            <View style={styles.center}>
              <Ionicons name="checkmark-circle" size={rw(72)} color={colors.green200} />
              <CustomText size="xl" weight="bold" color="green200" align="center">¡Contraseña restablecida!</CustomText>
              <CustomText size="sm" color="grey100" align="center">
                Ahora puedes iniciar sesión con tu nueva contraseña.
              </CustomText>
              <TouchableOpacity style={[styles.btn, styles.doneBtn]} onPress={() => router.replace('/login')} activeOpacity={0.85}>
                <CustomText size="md" weight="semibold" color="white100" align="center">Ir al inicio de sesión</CustomText>
              </TouchableOpacity>
            </View>
          )}

          {/* ── EMAIL + CHANNEL SELECTOR ───────────────────────────────── */}
          {step === 'email' && (
            <View style={styles.section}>
              <View style={styles.iconBadge}>
                <Ionicons
                  name={selectedChannel === 'sms' ? 'phone-portrait-outline' : 'mail-outline'}
                  size={rw(32)}
                  color={colors.brown200}
                />
              </View>

              <CustomText size="xl" weight="bold" color="black100" align="center">Recuperar contraseña</CustomText>
              <View>
                <CustomText size="xs" color="grey100" style={{ marginBottom: rh(6) }}>
                  Enviar código por:
                </CustomText>
                <View style={styles.channelRow}>
                  <TouchableOpacity
                    style={[styles.channelBtn, selectedChannel === 'email' && styles.channelBtnActive]}
                    onPress={() => { setSelectedChannel('email'); setError(''); }}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={rw(18)}
                      color={selectedChannel === 'email' ? colors.brown200 : colors.grey100}
                    />
                    <CustomText
                      size="sm"
                      weight={selectedChannel === 'email' ? 'semibold' : 'normal'}
                      color={selectedChannel === 'email' ? 'brown200' : 'grey100'}
                    >
                      Correo
                    </CustomText>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.channelBtn, selectedChannel === 'sms' && styles.channelBtnActive]}
                    onPress={() => { setSelectedChannel('sms'); setError(''); }}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="phone-portrait-outline"
                      size={rw(18)}
                      color={selectedChannel === 'sms' ? colors.brown200 : colors.grey100}
                    />
                    <CustomText
                      size="sm"
                      weight={selectedChannel === 'sms' ? 'semibold' : 'normal'}
                      color={selectedChannel === 'sms' ? 'brown200' : 'grey100'}
                    >
                      Celular
                    </CustomText>
                  </TouchableOpacity>
                </View>
              </View>

              <CustomText size="sm" color="grey100" align="center">
                {selectedChannel === 'sms'
                  ? 'Ingresa tu número de teléfono para recibir el código.'
                  : 'Ingresa tu correo para recibir el código.'}
              </CustomText>

              <CustomTextField
                label={inputLabel}
                type={selectedChannel === 'sms' ? 'phoneIntl' : 'email'}
                value={inputValue}
                onChangeText={handleIdentifierChange}
                placeholder={inputPlaceholder}
                error={error}
              />

              <TouchableOpacity
                style={[styles.btn, loading && styles.btnDisabled]}
                onPress={handleSendOtp} disabled={loading} activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color={colors.white100} />
                  : <CustomText size="md" weight="semibold" color="white100" align="center">Enviar código</CustomText>
                }
              </TouchableOpacity>
            </View>
          )}

          {/* ── OTP + NEW PASSWORD ─────────────────────────────────────── */}
          {step === 'otp' && (
            <View style={styles.section}>
              <View style={styles.iconBadge}>
                <Ionicons
                  name={sentChannel === 'sms' ? 'phone-portrait-outline' : 'key-outline'}
                  size={rw(32)}
                  color={colors.brown200}
                />
              </View>

              <CustomText size="xl" weight="bold" color="black100" align="center">
                {sentChannel === 'sms' ? 'Revisa tu celular' : 'Verifica tu correo'}
              </CustomText>

              {sentChannel === 'sms' ? (
                <View style={styles.notice}>
                  <Ionicons name="phone-portrait-outline" size={rw(16)} color={colors.brown200} />
                  <CustomText size="sm" color="brown200" style={styles.noticeText}>
                    Código enviado al celular {maskedPhone}.
                  </CustomText>
                </View>
              ) : (
                <CustomText size="sm" color="grey100" align="center">
                  Ingresa el código enviado a{' '}
                  <CustomText size="sm" weight="bold" color="brown200">{email}</CustomText>
                  {' '}y crea tu nueva contraseña.
                </CustomText>
              )}

              <CustomTextField
                label="Código de verificación" value={code}
                onChangeText={setCode} placeholder="123456" type="dni"
              />
              <CustomTextField
                label="Nueva contraseña"
                type="password"
                value={password}
                onChangeText={setPassword}
                placeholder="Mín. 8 car., mayúscula, número y símbolo"
              />
              <CustomTextField
                label="Confirmar contraseña" type="password"
                value={confirm} onChangeText={setConfirm} error={error}
              />

              <TouchableOpacity
                style={[styles.btn, loading && styles.btnDisabled]}
                onPress={handleConfirm} disabled={loading} activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color={colors.white100} />
                  : <CustomText size="md" weight="semibold" color="white100" align="center">Restablecer contraseña</CustomText>
                }
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleResendOtp}
                disabled={resending}
                style={styles.link} activeOpacity={0.7}
              >
                <CustomText size="sm" color="grey100" align="center">
                  ¿No recibiste el código?{' '}
                  <CustomText size="sm" color="brown200" weight="semibold">
                    {resending ? 'Enviando...' : 'Reenviar'}
                  </CustomText>
                </CustomText>
              </TouchableOpacity>

              {!!feedback && (
                <CustomText size="xs" color="green200" align="center">{feedback}</CustomText>
              )}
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
  channelRow: {
    flexDirection: 'row',
    gap: rw(10),
  },
  channelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rw(6),
    paddingVertical: rh(12),
    borderWidth: 1.5,
    borderColor: colors.beige100,
    borderRadius: borderRadius.md,
  },
  channelBtnActive: {
    borderColor: colors.brown200,
    backgroundColor: colors.brown200 + '10',
  },
  btn:        { backgroundColor: colors.brown200, paddingVertical: rh(14), borderRadius: borderRadius.lg, alignItems: 'center' },
  doneBtn:    { paddingHorizontal: rw(28), minWidth: rw(250) },
  btnDisabled:{ opacity: 0.6 },
  link:       { alignItems: 'center', paddingVertical: rh(4) },
  notice:     { flexDirection: 'row', alignItems: 'center', gap: rw(6), backgroundColor: colors.brown200 + '12', borderRadius: 8, padding: rw(10) },
  noticeText: { flex: 1, fontSize: 13 },
});

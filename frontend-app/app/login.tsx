import { useState, useEffect, useRef } from 'react';
import {
  View, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, TouchableOpacity, Image, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { CustomTextField } from '@/components/common/CustomTextField';
import { useAuthStore } from '@/stores/auth.store';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { authService } from '@/services/auth.service';
import { assets } from '@/constants/assets';
import { isNewPasswordChallenge, type NewPasswordChallenge } from '@/types';
import { colors, borderRadius, rw, rh, useResponsive } from '@/theme';

// ─── Constants ────────────────────────────────────────────────────────────────

const CARD_W_PCT          = 0.90;  // card width as % of screen width
const CARD_MAX_W          = 420;   // max card width on wide screens
const CARD_PADDING        = rw(25);
const LOGO_H_PCT          = 0.15;  // logo height as % of safe screen height
const BIOMETRIC_BTN_W_PCT = 0.27;  // biometric button width as % of screen width
const BIOMETRIC_BTN_H_PCT = 0.12;  // biometric button height as % of safe height
const BIOMETRIC_ICON_SZ   = rw(40);
const BIOMETRIC_BORDER_W  = 1.5;
const SHADOW_OPACITY      = 0.20;

const GRADIENT_COLORS = [colors.brown400, colors.brown300, colors.brown200, colors.beige200] as const;

// ─── Types ────────────────────────────────────────────────────────────────────

type BiometricType = 'face' | 'fingerprint';

interface BiometricViewProps {
  type: BiometricType;
  onAuthenticate: () => void;
  onUseEmail: () => void;
}

interface EmailFormProps {
  isLoading: boolean;
  onSubmit: (email: string, password: string) => void;
  onForgotPassword: () => void;
  onRegister: () => void;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function BiometricView({ type, onAuthenticate, onUseEmail }: BiometricViewProps) {
  const { width, height } = useResponsive();
  const insets = useSafeAreaInsets();
  const safeH  = height - insets.top - insets.bottom;
  const btnW   = width * BIOMETRIC_BTN_W_PCT;
  const btnH   = safeH * BIOMETRIC_BTN_H_PCT;

  return (
    <View style={styles.biometricSection}>
      <TouchableOpacity
        style={[styles.biometricBtn, { width: btnW, height: btnH }]}
        onPress={onAuthenticate}
        activeOpacity={0.8}
      >
        <Ionicons
          name={type === 'face' ? 'scan-outline' : 'finger-print-outline'}
          size={BIOMETRIC_ICON_SZ}
          color={colors.brown200}
        />
        <CustomText size="sm" weight="medium" color="brown200" align="center">
          {type === 'face' ? 'Face ID' : 'Huella'}
        </CustomText>
      </TouchableOpacity>

      <TouchableOpacity onPress={onUseEmail} activeOpacity={0.7}>
        <CustomText size="sm" color="brown200" align="center">
          Iniciar sesión con correo y contraseña
        </CustomText>
      </TouchableOpacity>
    </View>
  );
}

function EmailForm({ isLoading, onSubmit, onForgotPassword, onRegister }: EmailFormProps) {
  const [email, setEmail]             = useState('');
  const [password, setPassword]       = useState('');
  const [emailError, setEmailError]   = useState('');
  const [passwordError, setPasswordError] = useState('');

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const validate = (): boolean => {
    const eMsg = !email.trim()
      ? 'El correo es requerido'
      : !EMAIL_RE.test(email)
      ? 'Correo inválido'
      : '';
    const pMsg = !password.trim() ? 'La contraseña es requerida' : '';
    setEmailError(eMsg);
    setPasswordError(pMsg);
    return !eMsg && !pMsg;
  };

  const handlePress = () => {
    if (validate()) onSubmit(email.toLowerCase(), password);
  };

  return (
    <View style={styles.form}>
      <CustomTextField
        label="Correo Electrónico"
        type="email"
        value={email}
        onChangeText={setEmail}
        placeholder="Ingrese su correo electrónico"
        error={emailError}
      />
      <CustomTextField
        label="Contraseña"
        type="password"
        value={password}
        onChangeText={setPassword}
        placeholder="Ingrese su contraseña"
        error={passwordError}
      />

      <TouchableOpacity
        style={[styles.loginBtn, isLoading && styles.loginBtnDisabled]}
        onPress={handlePress}
        disabled={isLoading}
        activeOpacity={0.85}
      >
        {isLoading
          ? <ActivityIndicator color={colors.white100} />
          : <CustomText size="md" weight="semibold" color="white100" align="center">Iniciar Sesión</CustomText>
        }
      </TouchableOpacity>

      <TouchableOpacity onPress={onForgotPassword} style={styles.textLink}>
        <CustomText size="sm" color="brown200" align="center">¿Olvidaste tu contraseña?</CustomText>
      </TouchableOpacity>

      <TouchableOpacity onPress={onRegister} style={styles.textLink}>
        <CustomText size="sm" color="brown200" align="center">¿Aún no tienes cuenta? Regístrate</CustomText>
      </TouchableOpacity>
    </View>
  );
}

// ─── NewPasswordForm ──────────────────────────────────────────────────────────

function NewPasswordForm({ challenge, onDone }: {
  challenge: NewPasswordChallenge;
  onDone: () => void;
}) {
  const { show } = useSnackBar();
  const { setLoggedInUser } = useAuthStore();
  const [password,       setPassword]       = useState('');
  const [confirm,        setConfirm]        = useState('');
  const [loading,        setLoading]        = useState(false);
  const [notifyChannel,  setNotifyChannel]  = useState<'email' | 'sms'>('sms');
  const [notifyLoading,  setNotifyLoading]  = useState(false);
  const [notifySent,     setNotifySent]     = useState(challenge.smsSent ?? false);

  const handleNotify = async () => {
    setNotifyLoading(true);
    try {
      await authService.notifyNewPassword(challenge.email, notifyChannel);
      setNotifySent(true);
      show(notifyChannel === 'sms' ? 'Instrucciones enviadas a tu celular.' : 'OK', 'success');
    } catch (e) {
      show((e as Error).message, 'error');
    } finally {
      setNotifyLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (password.length < 8) { show('Mínimo 8 caracteres', 'error'); return; }
    if (password !== confirm) { show('Las contraseñas no coinciden', 'error'); return; }
    setLoading(true);
    try {
      const user = await authService.completeNewPassword(challenge.email, password, challenge.session);
      await setLoggedInUser(user);
      onDone();
    } catch (e) {
      show((e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.form}>
      <CustomText size="sm" color="grey100" align="center">
        Es tu primer inicio de sesión. Por seguridad debes crear tu propia contraseña.
      </CustomText>

      {/* Notify section */}
      <View style={styles.notifyBox}>
        <CustomText size="xs" color="grey100" style={{ marginBottom: rh(6) }}>
          Recibir instrucciones por:
        </CustomText>
        <View style={styles.channelRow}>
          {(['sms', 'email'] as const).map((ch) => (
            <TouchableOpacity
              key={ch}
              style={[styles.channelBtn, notifyChannel === ch && styles.channelBtnActive]}
              onPress={() => setNotifyChannel(ch)}
              activeOpacity={0.8}
            >
              <Ionicons
                name={ch === 'sms' ? 'phone-portrait-outline' : 'mail-outline'}
                size={rw(16)}
                color={notifyChannel === ch ? colors.brown200 : colors.grey100}
              />
              <CustomText
                size="xs"
                weight={notifyChannel === ch ? 'semibold' : 'normal'}
                color={notifyChannel === ch ? 'brown200' : 'grey100'}
              >
                {ch === 'sms' ? 'Celular' : 'Correo'}
              </CustomText>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          style={[styles.notifyBtn, (notifyLoading || notifySent) && styles.loginBtnDisabled]}
          onPress={handleNotify}
          disabled={notifyLoading || notifySent}
          activeOpacity={0.85}
        >
          {notifyLoading
            ? <ActivityIndicator color={colors.white100} size="small" />
            : <CustomText size="sm" weight="semibold" color="white100" align="center">
                {notifySent ? '✓ Instrucciones enviadas' : 'Enviar instrucciones'}
              </CustomText>
          }
        </TouchableOpacity>
      </View>

      <CustomTextField label="Nueva contraseña" type="password" value={password} onChangeText={setPassword} />
      <CustomTextField label="Confirmar contraseña" type="password" value={confirm} onChangeText={setConfirm} />
      <TouchableOpacity
        style={[styles.loginBtn, loading && styles.loginBtnDisabled]}
        onPress={handleSubmit} disabled={loading} activeOpacity={0.85}
      >
        {loading
          ? <ActivityIndicator color={colors.white100} />
          : <CustomText size="md" weight="semibold" color="white100" align="center">Guardar contraseña</CustomText>
        }
      </TouchableOpacity>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function LoginPage() {
  const router   = useRouter();
  const insets   = useSafeAreaInsets();
  const { width, height } = useResponsive();
  const { login, isLoading, user, token, error, clearError, setLoggedInUser } = useAuthStore();
  const { show } = useSnackBar();
  const isMounted = useRef(true);

  const [biometricType,   setBiometricType]   = useState<BiometricType | null>(null);
  const [showBiometric,   setShowBiometric]   = useState(false);
  const [pendingChallenge, setPendingChallenge] = useState<NewPasswordChallenge | null>(null);

  const safeH = height - insets.top - insets.bottom;
  const cardW = Math.min(width * CARD_W_PCT, CARD_MAX_W);
  const logoH = safeH * LOGO_H_PCT;

  useEffect(() => {
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    if (!user || !token) return;
    const route = user.role === 'admin' ? '/admin/dashboard' : '/(client)/dashboard';
    router.replace(route as any);
  }, [user, token]);

  useEffect(() => {
    if (!error) return;
    show(error, 'error');
    clearError();
  }, [error]);

  useEffect(() => {
    initBiometrics();
  }, []);

  const initBiometrics = async () => {
    try {
      const hasHW = await LocalAuthentication.hasHardwareAsync();
      const isEnr = await LocalAuthentication.isEnrolledAsync();
      if (!hasHW || !isEnr) return;

      const types  = await LocalAuthentication.supportedAuthenticationTypesAsync();
      const isFace = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
      const saved  = await AsyncStorage.getItem('saved_email');

      if (!isMounted.current) return;
      setBiometricType(isFace ? 'face' : 'fingerprint');
      if (saved) setShowBiometric(true);
    } catch {
      // Device has no biometric support — silently ignore
    }
  };

  const handleEmailLogin = async (email: string, password: string) => {
    const response = await login({ email, password });
    if (!response) return;
    if (isNewPasswordChallenge(response)) {
      setPendingChallenge(response);
      return;
    }
    await AsyncStorage.setItem('saved_email', email);
    await AsyncStorage.setItem('saved_pwd', password);
  };

  const handleChallengeComplete = () => {
    const u = useAuthStore.getState().user;
    if (u) {
      const route = u.role === 'admin' ? '/admin/dashboard' : '/(client)/dashboard';
      router.replace(route as any);
    }
  };

  const handleBiometricLogin = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Valida tu identidad para continuar',
        cancelLabel: 'Cancelar',
      });
      if (!result.success) {
        show('No se pudo validar la biometría', 'error');
        return;
      }
      const email = await AsyncStorage.getItem('saved_email');
      const pwd   = await AsyncStorage.getItem('saved_pwd');
      if (!email || !pwd) {
        show('Inicia sesión manualmente primero', 'info');
        setShowBiometric(false);
        return;
      }
      await login({ email, password: pwd });
    } catch {
      show('Error al usar biometría', 'error');
    }
  };

  return (
    <LinearGradient colors={GRADIENT_COLORS} style={styles.gradient}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + rh(24), paddingBottom: insets.bottom + rh(24) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.card, { width: cardW, padding: CARD_PADDING }]}>

            <Image
              source={assets.logoRectangle}
              style={[styles.logo, { height: logoH }]}
              resizeMode="contain"
            />

            <CustomText size="xl" weight="medium" color="black100">Bienvenido,</CustomText>
            <CustomText size="sm" weight="medium" color="grey100">
              Es un gusto volver a verte
            </CustomText>

            {pendingChallenge ? (
              <>
                <CustomText size="lg" weight="bold" color="brown200" align="center">
                  Crea tu contraseña
                </CustomText>
                <NewPasswordForm
                  challenge={pendingChallenge}
                  onDone={handleChallengeComplete}
                />
              </>
            ) : showBiometric && biometricType ? (
              <BiometricView
                type={biometricType}
                onAuthenticate={handleBiometricLogin}
                onUseEmail={() => setShowBiometric(false)}
              />
            ) : (
              <EmailForm
                isLoading={isLoading}
                onSubmit={handleEmailLogin}
                onForgotPassword={() => router.push('/(auth)/recover-password')}
                onRegister={() => router.push('/(auth)/onboarding')}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  flex:     { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: rw(16),
  },
  card: {
    backgroundColor: colors.white100,
    borderRadius: borderRadius.lg,
    gap: rh(12),
    shadowColor: colors.black100,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: SHADOW_OPACITY,
    shadowRadius: rw(7),
    elevation: 8,
  },
  logo: {
    width: '100%',
  },
  form: {
    gap: rh(14),
  },
  loginBtn: {
    backgroundColor: colors.brown200,
    paddingVertical: rh(13),
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: rh(50),
  },
  loginBtnDisabled: {
    opacity: 0.6,
  },
  textLink: {
    alignItems: 'center',
    paddingVertical: rh(4),
  },
  notifyBox: {
    gap: rh(8),
    padding: rw(12),
    backgroundColor: colors.beige100,
    borderRadius: borderRadius.md,
  },
  channelRow: {
    flexDirection: 'row',
    gap: rw(8),
  },
  channelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rw(5),
    paddingVertical: rh(8),
    borderWidth: 1.5,
    borderColor: colors.beige200,
    borderRadius: borderRadius.md,
    backgroundColor: colors.white100,
  },
  channelBtnActive: {
    borderColor: colors.brown200,
    backgroundColor: colors.brown200 + '10',
  },
  notifyBtn: {
    backgroundColor: colors.brown200,
    paddingVertical: rh(10),
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  biometricSection: {
    gap: rh(14),
    alignItems: 'center',
    paddingVertical: rh(8),
  },
  biometricBtn: {
    borderWidth: BIOMETRIC_BORDER_W,
    borderColor: colors.brown200,
    borderRadius: borderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    gap: rh(6),
  },
});

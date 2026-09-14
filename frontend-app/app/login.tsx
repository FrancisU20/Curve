import { useState, useEffect, useRef } from 'react';
import {
  View, StyleSheet, Platform, TouchableOpacity,
} from 'react-native';
import { AuthScreen, authControlStyles } from '@/components/auth/AuthScreen';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { CustomButton } from '@/components/common/CustomButton';
import { CustomText } from '@/components/common/CustomText';
import { CustomTextField } from '@/components/common/CustomTextField';
import { useAuthStore } from '@/stores/auth.store';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { authService } from '@/services/auth.service';
import { OTP_ENABLED } from '@/config/auth';
import { isNewPasswordChallenge, type NewPasswordChallenge } from '@/types';
import { colors, borderRadius, rw, rh, useResponsive } from '@/theme';

// ─── Constants ────────────────────────────────────────────────────────────────

const BIOMETRIC_BTN_W_PCT = 0.27;  // biometric button width as % of screen width
const BIOMETRIC_BTN_H_PCT = 0.12;  // biometric button height as % of safe height
const BIOMETRIC_ICON_SZ   = rw(40);
const BIOMETRIC_BORDER_W  = 1.5;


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
          color={colors.grey200}
        />
        <CustomText size="sm" weight="medium" color="brand200" align="center">
          {type === 'face' ? 'Face ID' : 'Huella'}
        </CustomText>
      </TouchableOpacity>

      <TouchableOpacity onPress={onUseEmail} activeOpacity={0.7}>
        <CustomText size="sm" color="brand200" align="center">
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
        label="Correo electrónico"
        leadingIcon="mail-outline"
        inputContainerStyle={authControlStyles.field}
        type="email"
        value={email}
        onChangeText={setEmail}
        placeholder="Ingresa tu correo electrónico"
        error={emailError}
      />
      <CustomTextField
        label="Contraseña"
        leadingIcon="lock-closed-outline"
        inputContainerStyle={authControlStyles.field}
        type="password"
        value={password}
        onChangeText={setPassword}
        placeholder="Ingresa tu contraseña"
        error={passwordError}
      />

      {OTP_ENABLED && (
        <TouchableOpacity onPress={onForgotPassword} style={styles.forgotLink} accessibilityRole="link">
          <CustomText size="sm" style={styles.linkText}>¿Olvidaste tu contraseña?</CustomText>
        </TouchableOpacity>
      )}

      <CustomButton label="Iniciar sesión" onPress={handlePress} loading={isLoading} style={authControlStyles.button} />

      <View style={styles.registerRow}>
        <View style={styles.divider} />
        <View style={styles.registerCopy}>
          <CustomText size="sm" style={styles.registerText}>¿Aún no tienes cuenta?</CustomText>
          <TouchableOpacity onPress={onRegister} accessibilityRole="link" style={styles.registerLink}>
            <CustomText size="sm" weight="semibold" style={styles.linkText}>Regístrate</CustomText>
          </TouchableOpacity>
        </View>
        <View style={styles.divider} />
      </View>
    </View>
  );
}

// ─── NewPasswordForm ──────────────────────────────────────────────────────────

function NewPasswordForm({ challenge, onDone }: {
  challenge: NewPasswordChallenge;
  onDone: () => void;
}) {
  const { show } = useSnackBar();
  const { setSession } = useAuthStore();
  const [password,       setPassword]       = useState('');
  const [confirm,        setConfirm]        = useState('');
  const [loading,        setLoading]        = useState(false);

  const handleSubmit = async () => {
    if (password.length < 8) { show('Mínimo 8 caracteres', 'error'); return; }
    if (password !== confirm) { show('Las contraseñas no coinciden', 'error'); return; }
    setLoading(true);
    try {
      const response = await authService.completeNewPassword(challenge.email, password, challenge.session);
      await setSession(response);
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
        Ingresa una nueva contraseña para continuar.
      </CustomText>

      <CustomTextField label="Nueva contraseña" type="password" value={password} onChangeText={setPassword} />
      <CustomTextField label="Confirmar contraseña" type="password" value={confirm} onChangeText={setConfirm} />
      <CustomButton label="Guardar contraseña" onPress={handleSubmit} loading={loading} style={authControlStyles.button} />
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function LoginPage() {
  const router   = useRouter();
  const { expired } = useLocalSearchParams<{ expired?: string }>();
  const { login, isLoading, user, token, error, clearError } = useAuthStore();
  const { show } = useSnackBar();
  const isMounted = useRef(true);

  useEffect(() => {
    if (expired === '1') {
      show('Tu sesión expiró. Vuelve a iniciar sesión.', 'error');
    }
  }, [expired]);

  const [biometricType,   setBiometricType]   = useState<BiometricType | null>(null);
  const [showBiometric,   setShowBiometric]   = useState(false);
  const [pendingChallenge, setPendingChallenge] = useState<NewPasswordChallenge | null>(null);

  useEffect(() => {
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    if (!user || !token) return;
    const route = user.roles.includes('admin') ? '/admin/statistics' : '/(client)/dashboard';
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
    if (Platform.OS !== 'web') {
      await SecureStore.setItemAsync('saved_pwd', password);
    }
  };

  const handleChallengeComplete = () => {
    const u = useAuthStore.getState().user;
    if (u) {
      const route = u.roles.includes('admin') ? '/admin/statistics' : '/(client)/dashboard';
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
      const pwd   = Platform.OS !== 'web' ? await SecureStore.getItemAsync('saved_pwd') : null;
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
    <AuthScreen>
            <CustomText size="xl" weight="medium" color="black100">Bienvenido,</CustomText>
            <CustomText size="sm" weight="medium" color="grey100" style={styles.subtitle}>
              Es un gusto volver a verte
            </CustomText>

            {pendingChallenge ? (
              <>
                <CustomText size="lg" weight="bold" color="brand200" align="center">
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
    </AuthScreen>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  subtitle: { marginBottom: rh(12) },
  forgotLink: { alignSelf: 'flex-end', paddingVertical: 4 },
  linkText: { color: colors.brand400, textDecorationLine: 'underline' },
  registerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  registerCopy: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 5, flexShrink: 1 },
  registerText: { color: colors.grey100 },
  registerLink: { paddingVertical: 10 },
  divider: { flex: 1, height: 1, backgroundColor: colors.grey150 },
  form: {
    gap: rh(14),
  },
  biometricSection: {
    gap: rh(14),
    alignItems: 'center',
    paddingVertical: rh(8),
  },
  biometricBtn: {
    borderWidth: BIOMETRIC_BORDER_W,
    borderColor: colors.grey200,
    borderRadius: borderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    gap: rh(6),
  },
});

import { useRef, useState } from 'react';
import {
  View, ScrollView, StyleSheet, KeyboardAvoidingView,
  Platform, TouchableOpacity, Image, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { S3Image } from '@/components/common/S3Image';
import { CustomTextField } from '@/components/common/CustomTextField';
import { CustomButton } from '@/components/common/CustomButton';
import { DatePickerField } from '@/components/common/DatePickerField';
import { ImagePickerCropper } from '@/components/common/ImagePickerCropper';
import type { ImagePickerCropperRef } from '@/components/common/ImagePickerCropper';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { useRegisterStore } from '@/stores/register.store';
import type { Gender } from '@/stores/register.store';
import { userService } from '@/services/user.service';
import { authService } from '@/services/auth.service';
import { colors, borderRadius, rw, rh, useResponsive } from '@/theme';
import { validatePassword } from '@/utils/validators';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const EMAIL_RE  = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE  = /^09\d{8}$/;     // 10 digits, starts with 09

function toTitleCase(str: string): string {
  return str.replace(/\b\w/g, (c) => c.toUpperCase());
}

// ─── Constants ────────────────────────────────────────────────────────────────

const TOTAL_STEPS      = 4;
const CARD_W_PCT       = 0.90;
const CARD_MAX_W       = 440;
const CARD_PADDING     = rw(24);
const SEGMENT_RADIUS   = 2;
const AVATAR_SIZE      = rw(90);
const GRADIENT_COLORS  = [colors.brand400, colors.brand300, colors.brand200, colors.beige200] as const;

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'M', label: 'Hombre'  },
  { value: 'F', label: 'Mujer'   },
  { value: 'X', label: 'Prefiero no contestar' },
];

const STEP_LABELS = ['Cuenta', 'Datos', 'Género', 'Foto'] as const;

// ─── Sub-components ───────────────────────────────────────────────────────────

function StepBar({ current }: { current: number }) {
  return (
    <View style={styles.stepBar}>
      {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.stepSegment,
            { backgroundColor: i < current ? colors.brand200 : colors.beige100 },
          ]}
        />
      ))}
    </View>
  );
}

function StepTitle({ step }: { step: number }) {
  return (
    <View style={styles.stepTitleRow}>
      <CustomText size="xs" color="grey100">
        Paso {step} de {TOTAL_STEPS}
      </CustomText>
      <CustomText size="sm" weight="semibold" color="brand300">
        {STEP_LABELS[step - 1]}
      </CustomText>
    </View>
  );
}

// ─── Step 1: Cuenta ───────────────────────────────────────────────────────────

interface Step1Props {
  onNext: () => void;
}

function Step1({ onNext }: Step1Props) {
  const { data, updateData } = useRegisterStore();
  const [errors, setErrors] = useState({ email: '', password: '', repeat: '' });

  const validate = (): boolean => {
    const e = !data.email?.trim()
      ? 'El correo es requerido'
      : !EMAIL_RE.test(data.email)
      ? 'Correo inválido'
      : '';
    const p = validatePassword(data.password);
    const r = !data.repeatPassword?.trim()
      ? 'Repite tu contraseña'
      : data.repeatPassword !== data.password
      ? 'Las contraseñas no coinciden'
      : '';
    setErrors({ email: e, password: p, repeat: r });
    return !e && !p && !r;
  };

  return (
    <View style={styles.stepContent}>
      <CustomTextField
        label="Correo electrónico"
        type="email"
        value={data.email ?? ''}
        onChangeText={(v) => updateData({ email: v })}
        placeholder="info@ejemplo.com"
        error={errors.email}
      />
      <CustomTextField
        label="Contraseña"
        type="password"
        value={data.password ?? ''}
        onChangeText={(v) => updateData({ password: v })}
        placeholder="Mín. 8 car., mayúscula, número y símbolo"
        error={errors.password}
      />
      <CustomTextField
        label="Repite tu contraseña"
        type="password"
        value={data.repeatPassword ?? ''}
        onChangeText={(v) => updateData({ repeatPassword: v })}
        placeholder="Igual que arriba"
        error={errors.repeat}
      />
      <CustomButton label="Siguiente" onPress={() => { if (validate()) onNext(); }} />
    </View>
  );
}

// ─── Step 2: Datos personales ─────────────────────────────────────────────────

interface Step2Props {
  onNext: () => void;
  onBack: () => void;
}

function Step2({ onNext, onBack }: Step2Props) {
  const { data, updateData } = useRegisterStore();
  const [errors, setErrors] = useState({
    name: '', lastname: '', dniNumber: '', phone: '', birthdate: '',
  });

  const validate = (): boolean => {
    const n  = !data.name?.trim()       ? 'El nombre es requerido'         : '';
    const l  = !data.lastname?.trim()   ? 'El apellido es requerido'       : '';
    const d  = !data.dniNumber?.trim()  ? 'La cédula es requerida'
             : data.dniNumber.length !== 10 ? 'La cédula debe tener 10 dígitos' : '';
    const ph = !data.phone?.trim()      ? 'El teléfono es requerido'
             : !PHONE_RE.test(data.phone) ? 'Debe tener 10 dígitos e iniciar con 09' : '';
    const b  = !data.birthdate?.trim()  ? 'La fecha es requerida'          : '';
    setErrors({ name: n, lastname: l, dniNumber: d, phone: ph, birthdate: b });
    return !n && !l && !d && !ph && !b;
  };

  return (
    <View style={styles.stepContent}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <CustomTextField
            label="Nombre"
            value={data.name ?? ''}
            onChangeText={(v) => updateData({ name: toTitleCase(v) })}
            placeholder="Tu nombre"
            autoCapitalize="words"
            error={errors.name}
          />
        </View>
        <View style={{ flex: 1 }}>
          <CustomTextField
            label="Apellido"
            value={data.lastname ?? ''}
            onChangeText={(v) => updateData({ lastname: toTitleCase(v) })}
            placeholder="Tu apellido"
            autoCapitalize="words"
            error={errors.lastname}
          />
        </View>
      </View>
      <CustomTextField
        label="Cédula de identidad"
        type="dni"
        value={data.dniNumber ?? ''}
        onChangeText={(v) => updateData({ dniNumber: v })}
        placeholder="0000000000"
        error={errors.dniNumber}
      />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <CustomTextField
            label="Teléfono"
            type="phone"
            value={data.phone ?? ''}
            onChangeText={(v) => updateData({ phone: v })}
            placeholder="0987654321"
            error={errors.phone}
          />
        </View>
        <View style={{ flex: 1 }}>
          <DatePickerField
            label="Fecha de nac."
            value={data.birthdate ?? ''}
            onChange={(v) => updateData({ birthdate: v })}
            maxDate={new Date()}
            error={errors.birthdate}
          />
        </View>
      </View>
      <View style={styles.navRow}>
        <View style={{ flex: 1 }}>
          <CustomButton label="Atrás" onPress={onBack} variant="outline" />
        </View>
        <View style={{ flex: 1 }}>
          <CustomButton label="Siguiente" onPress={() => { if (validate()) onNext(); }} />
        </View>
      </View>
    </View>
  );
}

// ─── Step 3: Género ───────────────────────────────────────────────────────────

interface Step3Props {
  onNext: () => void;
  onBack: () => void;
}

function Step3({ onNext, onBack }: Step3Props) {
  const { data, updateData } = useRegisterStore();
  const [error, setError] = useState('');

  const handleNext = () => {
    if (!data.gender) { setError('Selecciona una opción'); return; }
    setError('');
    onNext();
  };

  return (
    <View style={styles.stepContent}>
      <CustomText size="sm" color="grey100" align="center">
        ¿Cuál es tu género?
      </CustomText>

      <View style={styles.genderRow}>
        {GENDERS.slice(0, 2).map((g) => (
          <TouchableOpacity
            key={g.value}
            style={[styles.genderCard, data.gender === g.value && styles.genderCardActive]}
            onPress={() => { updateData({ gender: g.value }); setError(''); }}
            activeOpacity={0.8}
          >
            <Ionicons
              name={g.value === 'M' ? 'male-outline' : 'female-outline'}
              size={rw(36)}
              color={data.gender === g.value ? colors.brand200 : colors.grey100}
            />
            <CustomText
              size="sm"
              weight={data.gender === g.value ? 'semibold' : 'normal'}
              color={data.gender === g.value ? 'brand200' : 'grey100'}
            >
              {g.label}
            </CustomText>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.genderCardWide, data.gender === 'X' && styles.genderCardActive]}
        onPress={() => { updateData({ gender: 'X' }); setError(''); }}
        activeOpacity={0.8}
      >
        <CustomText
          size="sm"
          weight={data.gender === 'X' ? 'semibold' : 'normal'}
          color={data.gender === 'X' ? 'brand200' : 'grey100'}
          align="center"
        >
          Prefiero no contestar
        </CustomText>
      </TouchableOpacity>

      {!!error && (
        <CustomText size="xs" color="red300" align="center">{error}</CustomText>
      )}

      <View style={styles.navRow}>
        <View style={{ flex: 1 }}>
          <CustomButton label="Atrás" onPress={onBack} variant="outline" />
        </View>
        <View style={{ flex: 1 }}>
          <CustomButton label="Siguiente" onPress={handleNext} />
        </View>
      </View>
    </View>
  );
}

// ─── Step 4: Foto ─────────────────────────────────────────────────────────────

interface Step4Props {
  onSubmit: () => void;
  onBack: () => void;
  isLoading: boolean;
  error: string | null;
}

function Step4({ onSubmit, onBack, isLoading, error }: Step4Props) {
  const { data, updateData } = useRegisterStore();
  const { show } = useSnackBar();
  const cropperRef = useRef<ImagePickerCropperRef>(null);

  const pickPhoto = () => cropperRef.current?.pick();

  return (
    <View style={styles.stepContent}>
      <ImagePickerCropper
        ref={cropperRef}
        cropMode="square"
        onPick={(uri: string) => updateData({ photo: uri })}
        onError={(e: Error) => show(e.message, 'error')}
      />

      <CustomText size="sm" color="grey100" align="center">
        Agrega una foto de perfil (opcional)
      </CustomText>

      <View style={styles.avatarSection}>
        <TouchableOpacity style={styles.avatarBtn} onPress={pickPhoto} activeOpacity={0.8}>
          {data.photo ? (
            <S3Image uri={data.photo} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="camera-outline" size={rw(36)} color={colors.brand200} />
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity onPress={pickPhoto} activeOpacity={0.7}>
          <CustomText size="sm" color="brand200" align="center">
            {data.photo ? 'Cambiar foto' : 'Subir una foto'}
          </CustomText>
        </TouchableOpacity>
      </View>

      {!!error && (
        <View style={styles.errorBanner}>
          <CustomText size="sm" color="red300" align="center">{error}</CustomText>
        </View>
      )}

      <View style={styles.navRow}>
        <View style={{ flex: 1 }}>
          <CustomButton label="Atrás" onPress={onBack} variant="outline" />
        </View>
        <View style={{ flex: 1 }}>
          <CustomButton label="Crear cuenta" onPress={onSubmit} loading={isLoading} />
        </View>
      </View>
    </View>
  );
}

// ─── Success ──────────────────────────────────────────────────────────────────

function SuccessScreen({ onLogin }: { onLogin: () => void }) {
  const { width } = useResponsive();
  const cardW = Math.min(width * CARD_W_PCT, CARD_MAX_W);
  return (
    <View style={styles.successContainer}>
      <View style={[styles.successCard, { width: cardW, padding: CARD_PADDING }]}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark-circle" size={rw(64)} color={colors.brand200} />
        </View>
        <CustomText size="2xl" weight="bold" color="brand200" align="center">
          ¡Bienvenida!
        </CustomText>
        <CustomText size="sm" color="grey100" align="center">
          Tu cuenta ha sido creada exitosamente. Ya puedes iniciar sesión.
        </CustomText>
        <CustomButton label="Iniciar sesión" onPress={onLogin} />
      </View>
    </View>
  );
}

// ─── OtpVerificationScreen ────────────────────────────────────────────────────

function OtpVerificationScreen({ email, phone, password, onConfirm, onEmailChange, onPhoneConfirmed, otpCode, setOtpCode, loading, error, cardW }: {
  email: string; password: string;
  phone: string;
  onConfirm: () => void;
  onEmailChange: (newEmail: string) => void;
  onPhoneConfirmed: () => void;
  otpCode: string; setOtpCode: (v: string) => void;
  loading: boolean; error: string; cardW: number;
}) {
  const [editMode,    setEditMode]    = useState<'email' | 'phone' | null>(null);
  const [mode,        setMode]        = useState<'email' | 'phone'>('email');
  const [newEmail,    setNewEmail]    = useState(email);
  const [currentPhone, setCurrentPhone] = useState(phone);
  const [newPhone,    setNewPhone]    = useState(phone);
  const [emailError,  setEmailError]  = useState('');
  const [phoneError,  setPhoneError]  = useState('');
  const [changing,    setChanging]    = useState(false);
  const [resending,   setResending]   = useState(false);
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [maskedPhone, setMaskedPhone] = useState('');
  const [feedback,    setFeedback]    = useState('');

  const handleChangeEmail = async () => {
    if (!EMAIL_RE.test(newEmail.trim())) { setEmailError('Correo inválido'); return; }
    if (newEmail.trim().toLowerCase() === email.toLowerCase()) { setEditMode(null); return; }
    setEmailError('');
    setChanging(true);
    try {
      await authService.updateRegisterEmail(email, newEmail.trim().toLowerCase(), password);
      onEmailChange(newEmail.trim().toLowerCase());
      setEditMode(null);
      setFeedback('Código enviado al nuevo correo.');
    } catch (e) {
      setEmailError((e as Error).message);
    } finally {
      setChanging(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setFeedback('');
    try {
      await authService.resendConfirmation(email);
      setFeedback('Código reenviado. Revisa tu bandeja.');
    } catch (e) {
      setFeedback((e as Error).message);
    } finally {
      setResending(false);
    }
  };

  const handleSendPhoneCode = async () => {
    setPhoneLoading(true);
    setFeedback('');
    try {
      const result = await authService.sendPhoneConfirmation(email, currentPhone);
      setMaskedPhone(result.maskedPhone);
      setOtpCode('');
      setMode('phone');
      setFeedback('Código enviado a tu celular.');
    } catch (e) {
      setFeedback((e as Error).message);
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleChangePhone = async () => {
    const normalized = newPhone.trim();
    if (!normalized) { setPhoneError('Ingresa tu número de teléfono'); return; }
    setPhoneError('');
    setPhoneLoading(true);
    setFeedback('');
    try {
      const result = await authService.sendPhoneConfirmation(email, normalized);
      setCurrentPhone(normalized);
      setMaskedPhone(result.maskedPhone);
      setOtpCode('');
      setEditMode(null);
      setFeedback('Código enviado al nuevo celular.');
    } catch (e) {
      setPhoneError((e as Error).message);
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleConfirmPhone = async () => {
    if (!otpCode.trim()) { setFeedback('Ingresa el código de tu celular.'); return; }
    setPhoneLoading(true);
    setFeedback('');
    try {
      await authService.confirmPhone(email, otpCode.trim());
      onPhoneConfirmed();
    } catch (e) {
      setFeedback((e as Error).message);
    } finally {
      setPhoneLoading(false);
    }
  };

  return (
    <LinearGradient colors={GRADIENT_COLORS} style={styles.gradient}>
      <View style={[styles.flex, { justifyContent: 'center', alignItems: 'center', padding: rw(24) }]}>
        <View style={[styles.card, { width: cardW, padding: CARD_PADDING, gap: rh(16) }]}>
          <Ionicons name="mail-outline" size={rw(48)} color={colors.brand200} style={{ alignSelf: 'center' }} />

          <CustomText size="xl" weight="bold" color="black100" align="center">
            {mode === 'phone' ? 'Confirma tu celular' : 'Confirma tu correo'}
          </CustomText>

          {mode === 'email' && editMode === 'email' && (
            <View style={{ gap: rh(8) }}>
              <CustomTextField
                label="Nuevo correo electrónico"
                type="email"
                value={newEmail}
                onChangeText={setNewEmail}
                error={emailError}
              />
              <View style={{ flexDirection: 'row', gap: rw(8) }}>
                <TouchableOpacity
                  style={[styles.otpBtn, { flex: 1, backgroundColor: colors.beige200 }, changing && { opacity: 0.6 }]}
                  onPress={() => setEditMode(null)} disabled={changing} activeOpacity={0.8}
                >
                  <CustomText size="sm" weight="semibold" color="grey100">Cancelar</CustomText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.otpBtn, { flex: 1.6 }, changing && { opacity: 0.6 }]}
                  onPress={handleChangeEmail} disabled={changing} activeOpacity={0.85}
                >
                  {changing
                    ? <ActivityIndicator color={colors.white100} size="small" />
                    : <CustomText size="sm" weight="semibold" color="white100">Guardar y reenviar</CustomText>
                  }
                </TouchableOpacity>
              </View>
            </View>
          )}

          {mode === 'email' && !editMode && (
            <View style={{ gap: rh(4) }}>
              <CustomText size="sm" color="grey100" align="center">
                Código enviado a{' '}
                <CustomText size="sm" weight="bold" color="brand200">{email}</CustomText>
              </CustomText>
              <TouchableOpacity onPress={() => { setEditMode('email'); setNewEmail(email); }} activeOpacity={0.7} style={{ alignItems: 'center' }}>
                <CustomText size="xs" color="brand200" align="center">
                  ¿Correo incorrecto? Editarlo
                </CustomText>
              </TouchableOpacity>
            </View>
          )}

          {mode === 'phone' && editMode === 'phone' && (
            <View style={{ gap: rh(8) }}>
              <CustomTextField
                label="Nuevo número de teléfono"
                type="phoneIntl"
                value={newPhone}
                onChangeText={setNewPhone}
                error={phoneError}
              />
              <View style={{ flexDirection: 'row', gap: rw(8) }}>
                <TouchableOpacity
                  style={[styles.otpBtn, { flex: 1, backgroundColor: colors.beige200 }, phoneLoading && { opacity: 0.6 }]}
                  onPress={() => setEditMode(null)} disabled={phoneLoading} activeOpacity={0.8}
                >
                  <CustomText size="sm" weight="semibold" color="grey100">Cancelar</CustomText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.otpBtn, { flex: 1.6 }, phoneLoading && { opacity: 0.6 }]}
                  onPress={handleChangePhone} disabled={phoneLoading} activeOpacity={0.85}
                >
                  {phoneLoading
                    ? <ActivityIndicator color={colors.white100} size="small" />
                    : <CustomText size="sm" weight="semibold" color="white100">Guardar y reenviar</CustomText>
                  }
                </TouchableOpacity>
              </View>
            </View>
          )}

          {mode === 'phone' && !editMode && (
            <View style={{ gap: rh(4) }}>
              <CustomText size="sm" color="grey100" align="center">
                Código enviado al celular{' '}
                <CustomText size="sm" weight="bold" color="brand200">{maskedPhone || currentPhone}</CustomText>
              </CustomText>
              <TouchableOpacity onPress={() => { setEditMode('phone'); setNewPhone(currentPhone); setPhoneError(''); }} activeOpacity={0.7} style={{ alignItems: 'center' }}>
                <CustomText size="xs" color="brand200" align="center">
                  ¿Celular incorrecto? Editarlo
                </CustomText>
              </TouchableOpacity>
            </View>
          )}

          {/* OTP input + verify */}
          {!editMode && mode === 'email' && (
            <>
              <CustomTextField
                label="Código de verificación"
                value={otpCode}
                onChangeText={setOtpCode}
                placeholder="123456"
                type="dni"
                error={error}
              />

              <TouchableOpacity
                style={[styles.otpBtn, loading && { opacity: 0.6 }]}
                onPress={onConfirm} disabled={loading} activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color={colors.white100} />
                  : <CustomText size="md" weight="semibold" color="white100" align="center">Verificar</CustomText>
                }
              </TouchableOpacity>

              <TouchableOpacity onPress={handleResend} disabled={resending} activeOpacity={0.7} style={{ alignItems: 'center' }}>
                <CustomText size="sm" color={resending ? 'grey200' : 'brand200'} align="center">
                  {resending ? 'Enviando...' : '¿No recibiste el código? Reenviar'}
                </CustomText>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleSendPhoneCode}
                disabled={phoneLoading}
                activeOpacity={0.7}
                style={{ alignItems: 'center', paddingTop: rh(2) }}
              >
                <CustomText size="sm" color={phoneLoading ? 'grey200' : 'brand200'} align="center">
                  {phoneLoading ? 'Enviando SMS...' : '¿No te llegó el correo? Verificar con teléfono'}
                </CustomText>
              </TouchableOpacity>

              {!!feedback && (
                <CustomText size="xs" color="green200" align="center">{feedback}</CustomText>
              )}
            </>
          )}

          {!editMode && mode === 'phone' && (
            <>
              <CustomTextField
                label="Código de verificación"
                value={otpCode}
                onChangeText={setOtpCode}
                placeholder="123456"
                type="dni"
              />

              <TouchableOpacity
                style={[styles.otpBtn, phoneLoading && { opacity: 0.6 }]}
                onPress={handleConfirmPhone}
                disabled={phoneLoading}
                activeOpacity={0.85}
              >
                {phoneLoading
                  ? <ActivityIndicator color={colors.white100} />
                  : <CustomText size="md" weight="semibold" color="white100" align="center">Verificar</CustomText>
                }
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleSendPhoneCode}
                disabled={phoneLoading}
                activeOpacity={0.7}
                style={{ alignItems: 'center' }}
              >
                <CustomText size="sm" color={phoneLoading ? 'grey200' : 'brand200'} align="center">
                  {phoneLoading ? 'Enviando SMS...' : '¿No recibiste el código? Reenviar'}
                </CustomText>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => { setMode('email'); setOtpCode(''); setFeedback(''); }} activeOpacity={0.7} style={{ alignItems: 'center' }}>
                <CustomText size="sm" color="brand200" align="center">Verificar con correo</CustomText>
              </TouchableOpacity>

              {!!feedback && (
                <CustomText size="xs" color={feedback.includes('enviado') ? 'green200' : 'red300'} align="center">{feedback}</CustomText>
              )}
            </>
          )}
        </View>
      </View>
    </LinearGradient>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function RegisterPage() {
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { width } = useResponsive();
  const isMounted = useRef(true);
  const { step, setStep, data, reset, isLoading, error, setLoading, setError } = useRegisterStore();
  const [success,          setSuccess]          = useState(false);
  const [pendingEmail,     setPendingEmail]     = useState<string | null>(null);
  const [pendingPhone,     setPendingPhone]     = useState<string | null>(null);
  const [pendingPassword,  setPendingPassword]  = useState<string | null>(null);
  const [otpCode,          setOtpCode]          = useState('');
  const [otpLoading,       setOtpLoading]       = useState(false);
  const [otpError,         setOtpError]         = useState('');

  const cardW = Math.min(width * CARD_W_PCT, CARD_MAX_W);

  const goNext = () => setStep((step + 1) as typeof step);
  const goBack = () => {
    if (step > 1) setStep((step - 1) as typeof step);
    else router.back();
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      let photoUrl: string | undefined;
      if (data.photo) {
        photoUrl = await userService.uploadPhoto(data.photo, data.dniNumber);
      }
      const registerResult = await userService.register({
        email:     data.email!,
        password:  data.password!,
        name:      data.name!,
        lastname:  data.lastname!,
        dniNumber: data.dniNumber!,
        phone:     data.phone!,
        birthdate: data.birthdate!,
        gender:    data.gender!,
        photo:     photoUrl,
      });
      if (!isMounted.current) return;
      if (!registerResult.requiresVerification) {
        reset();
        setSuccess(true);
        return;
      }
      setPendingEmail(data.email!);
      setPendingPhone(data.phone!);
      setPendingPassword(data.password!); // kept only in memory for email-change flow
      reset();
    } catch (e) {
      if (!isMounted.current) return;
      setError((e as Error).message);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  const handleConfirmOtp = async () => {
    if (!otpCode.trim()) { setOtpError('Ingresa el código de tu correo'); return; }
    setOtpError('');
    setOtpLoading(true);
    try {
      await authService.confirmEmail(pendingEmail!, otpCode.trim());
      setPendingEmail(null);
      setPendingPhone(null);
      setSuccess(true);
    } catch (e) {
      setOtpError((e as Error).message);
    } finally {
      setOtpLoading(false);
    }
  };

  // ── OTP verification screen ──────────────────────────────────────────────────
  if (pendingEmail) {
    return (
      <OtpVerificationScreen
        email={pendingEmail}
        phone={pendingPhone ?? ''}
        password={pendingPassword ?? ''}
        onConfirm={handleConfirmOtp}
        onEmailChange={(newEmail) => { setPendingEmail(newEmail); setOtpCode(''); setOtpError(''); }}
        onPhoneConfirmed={() => { setPendingEmail(null); setPendingPhone(null); setSuccess(true); }}
        otpCode={otpCode}
        setOtpCode={setOtpCode}
        loading={otpLoading}
        error={otpError}
        cardW={Math.min(width * CARD_W_PCT, CARD_MAX_W)}
      />
    );
  }

  if (success) {
    return (
      <LinearGradient colors={GRADIENT_COLORS} style={styles.gradient}>
        <SuccessScreen onLogin={() => router.replace('/login')} />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={GRADIENT_COLORS} style={styles.gradient}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + rh(20), paddingBottom: insets.bottom + rh(24) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.card, { width: cardW, padding: CARD_PADDING }]}>

            {/* Back button */}
            <TouchableOpacity onPress={goBack} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="chevron-back" size={rw(22)} color={colors.brand300} />
            </TouchableOpacity>

            {/* Stepper */}
            <StepBar current={step} />
            <StepTitle step={step} />

            {/* Step content */}
            {step === 1 && <Step1 onNext={goNext} />}
            {step === 2 && <Step2 onNext={goNext} onBack={goBack} />}
            {step === 3 && <Step3 onNext={goNext} onBack={goBack} />}
            {step === 4 && (
              <Step4
                onSubmit={handleSubmit}
                onBack={goBack}
                isLoading={isLoading}
                error={error}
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
    gap: rh(16),
    shadowColor: colors.black100,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.20,
    shadowRadius: rw(7),
    elevation: 8,
  },
  otpBtn: {
    backgroundColor: colors.brand200,
    paddingVertical: rh(14),
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  backBtn: {
    alignSelf: 'flex-start',
    padding: rw(4),
    marginBottom: -rh(4),
  },

  // Stepper
  stepBar: {
    flexDirection: 'row',
    gap: rw(6),
  },
  stepSegment: {
    flex: 1,
    height: rh(4),
    borderRadius: SEGMENT_RADIUS,
  },
  stepTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  // Step content
  stepContent: { gap: rh(14) },
  row:  { flexDirection: 'row', gap: rw(10) },
  navRow: { flexDirection: 'row', gap: rw(10) },

  // Gender
  genderRow: {
    flexDirection: 'row',
    gap: rw(10),
  },
  genderCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rh(8),
    paddingVertical: rh(16),
    borderWidth: 1.5,
    borderColor: colors.beige100,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
  },
  genderCardWide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: rh(14),
    borderWidth: 1.5,
    borderColor: colors.beige100,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
  },
  genderCardActive: {
    borderColor: colors.brand200,
    backgroundColor: colors.brand200 + '10',
  },

  // Photo
  avatarSection: {
    alignItems: 'center',
    gap: rh(10),
  },
  avatarBtn: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    overflow: 'hidden',
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  avatarPlaceholder: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: colors.beige100,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.beige200,
  },

  // Error
  errorBanner: {
    backgroundColor: colors.red300 + '15',
    padding: rw(12),
    borderRadius: borderRadius.md,
  },

  // Success
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: rw(16),
  },
  successCard: {
    backgroundColor: colors.white100,
    borderRadius: borderRadius.lg,
    gap: rh(16),
    alignItems: 'center',
    shadowColor: colors.black100,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.20,
    shadowRadius: rw(7),
    elevation: 8,
  },
  successIcon: {
    marginTop: rh(8),
  },
});

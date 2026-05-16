import { borderRadius, colors, rh, rw } from '@/theme';
import React, { useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { CustomText } from '@/components/common/CustomText';
import { S3Image } from '@/components/common/S3Image';
import { AppLoading } from '@/components/common/AppLoading';
import { ImageCropModal } from '@/components/common/ImageCropModal';
import { useAuthStore } from '@/stores/auth.store';
import { performLogout } from '@/utils/logout';
import { userClassService } from '@/services/userClass.service';
import { userPlanService } from '@/services/userPlan.service';
import { userService } from '@/services/user.service';

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <CustomText size="sm" color="grey100" style={styles.infoLabel}>{label}</CustomText>
      <CustomText size="sm" weight="medium" color="black100">{value}</CustomText>
    </View>
  );
}

export default function MyAccountPage() {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cropUri,        setCropUri]        = useState<string | null>(null);
  const [cropSize,       setCropSize]       = useState<{ w: number; h: number } | null>(null);
  const [photoVersion,   setPhotoVersion]   = useState(0);

  const uploadPhoto = async (uri: string) => {
    if (!user) return;
    setUploadingPhoto(true);
    try {
      const url     = await userService.uploadPhoto(uri, user.dniNumber);
      const updated = await userService.update(user.id, { photo: url });
      setUser(updated);
      setPhotoVersion(v => v + 1);
    } catch (e) {
      Alert.alert('Error', String((e as Error).message ?? e));
    } finally {
      setUploadingPhoto(false);
      // Libera el blob URL creado por ImageCropModal (solo existe en web)
      if (Platform.OS === 'web' && uri.startsWith('blob:')) {
        URL.revokeObjectURL(uri);
      }
    }
  };

  const handlePickPhoto = async () => {
    if (uploadingPhoto) return; // evita doble-upload si el usuario toca dos veces
    if (Platform.OS !== 'web') {
      // Nativo (iOS / Android): cropper del sistema, instantáneo
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (result.canceled) return;
      await uploadPhoto(result.assets[0].uri);
    } else {
      // Web: modal custom
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 1,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      setCropUri(asset.uri);
      setCropSize({ w: asset.width, h: asset.height });
    }
  };

  const handleCropDone = async (croppedUri: string) => {
    setCropUri(null);
    await uploadPhoto(croppedUri);
  };

  const { data: classes } = useQuery({
    queryKey: ['userClasses', user?.id],
    queryFn: () => userClassService.getAll(user?.id),
    enabled: !!user?.id,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['userPlans', user?.id],
    queryFn: () => userPlanService.getAll(user?.id),
    enabled: !!user?.id,
  });

  const activePlan   = plans.find((p) => p.status === 'A');
  const booked       = classes?.filter((c) => c.status === 'A').length ?? 0;
  const disponibles  = activePlan
    ? activePlan.plan.classesCount - activePlan.scheduledClasses
    : 0;

  const handleLogout = async () => {
    const handled = await performLogout();
    if (!handled) router.replace('/login');
  };

  if (!user) return <AppLoading fullScreen />;

  return (
    <>
    <ImageCropModal
      visible={!!cropUri}
      imageUri={cropUri ?? ''}
      imageWidth={cropSize?.w}
      imageHeight={cropSize?.h}
      aspect={[1, 1]}
      onCrop={handleCropDone}
      onCancel={() => { setCropUri(null); setCropSize(null); }}
    />
    <ScreenHeader title="Mi Cuenta" subtitle="Información de tu perfil" icon="person-circle-outline">
      <ScrollView contentContainerStyle={styles.content}>
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <TouchableOpacity onPress={handlePickPhoto} activeOpacity={0.8} style={styles.avatarWrapper}>
            {user.photo
              ? <S3Image
                  key={photoVersion}
                  uri={`${user.photo}?v=${photoVersion}`}
                  style={styles.avatar}
                />
              : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <CustomText size="2xl" weight="bold" color="white100">
                    {user.name[0]}{user.lastname[0]}
                  </CustomText>
                </View>
              )}
            <View style={styles.avatarEditBadge}>
              {uploadingPhoto
                ? <ActivityIndicator size="small" color={colors.white} />
                : <Ionicons name="camera" size={rw(14)} color={colors.white} />}
            </View>
          </TouchableOpacity>
          <CustomText size="xl" weight="bold" color="black100">
            {user.name} {user.lastname}
          </CustomText>
          <CustomText size="sm" color="grey100">{user.email}</CustomText>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <CustomText size="2xl" weight="bold" color="brown200">{booked}</CustomText>
            <CustomText size="xs" color="grey100">Agendadas</CustomText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <CustomText size="2xl" weight="bold" color={disponibles === 0 ? 'red300' : 'brown200'}>
              {disponibles}
            </CustomText>
            <CustomText size="xs" color="grey100">Disponibles</CustomText>
          </View>
        </View>

        {/* Info */}
        <View style={styles.infoCard}>
          <CustomText size="sm" weight="semibold" color="brown300" style={styles.cardTitle}>
            Datos personales
          </CustomText>
          <InfoRow label="Cédula"       value={user.dniNumber} />
          <InfoRow label="Teléfono"     value={user.phone} />
          <InfoRow label="Fecha de nac." value={new Date(user.birthdate).toLocaleDateString('es-EC')} />
          <InfoRow label="Género"       value={user.gender} />
        </View>

        {/* Actions */}
        <View style={styles.actionsCard}>
          {[
            { icon: 'id-card-outline',   label: 'Identificación digital', route: '/(client)/digital-id' },
            { icon: 'cube-outline',      label: 'Ver planes',             route: '/(client)/plans'      },
            { icon: 'nutrition-outline', label: 'Ficha nutricional',      route: '/(client)/nutritional-info' },
          ].map((item) => (
            <TouchableOpacity key={item.label} style={styles.actionRow} onPress={() => router.push(item.route as any)}>
              <Ionicons name={item.icon as any} size={rw(20)} color={colors.brown200} />
              <CustomText size="sm" color="black100" style={{ flex: 1 }}>{item.label}</CustomText>
              <Ionicons name="chevron-forward" size={rw(16)} color={colors.grey100} />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={rw(20)} color={colors.red300} />
          <CustomText size="sm" weight="semibold" color="red300">Cerrar sesión</CustomText>
        </TouchableOpacity>
      </ScrollView>
    </ScreenHeader>
    </>
  );
}

const styles = StyleSheet.create({
  content:       { padding: rw(16), gap: rh(14), paddingBottom: rh(24) },
  avatarSection:  { alignItems: 'center', gap: rh(6), paddingTop: rh(8) },
  avatarWrapper:  { position: 'relative' },
  avatar:         { width: rw(90), height: rw(90), borderRadius: rw(45) },
  avatarFallback: { backgroundColor: colors.brown200, justifyContent: 'center', alignItems: 'center' },
  avatarEditBadge: {
    position: 'absolute', bottom: 0, right: 0,
    width: rw(28), height: rw(28), borderRadius: rw(14),
    backgroundColor: colors.brown200,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: colors.white,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: rw(16),
    elevation: 2,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3,
  },
  stat:        { flex: 1, alignItems: 'center', gap: rh(2) },
  statDivider: { width: 1, backgroundColor: colors.beige100 },
  infoCard: {
    backgroundColor: colors.white, borderRadius: borderRadius.lg, padding: rw(14), gap: rh(8),
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3,
  },
  cardTitle:  { marginBottom: rh(4) },
  infoRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoLabel:  { flex: 0.45 },
  actionsCard:{
    backgroundColor: colors.white, borderRadius: borderRadius.lg, overflow: 'hidden',
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3,
  },
  actionRow: {
    flexDirection: 'row', alignItems: 'center', gap: rw(12),
    padding: rw(14), borderBottomWidth: 1, borderBottomColor: colors.beige100,
  },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: rw(8), padding: rh(14), borderWidth: 1.5, borderColor: colors.red300,
    borderRadius: borderRadius.lg,
  },
});

import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  View, ScrollView, StyleSheet,
  TouchableOpacity, Modal, Pressable, Image,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { AppLoading } from '@/components/common/AppLoading';
import { S3Image } from '@/components/common/S3Image';
import { ClientsListSkeleton } from '@/components/common/Skeleton';
import { AppEmptyData } from '@/components/common/AppEmptyData';
import { CustomTextField } from '@/components/common/CustomTextField';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { userService } from '@/services/user.service';
import { AdminSearchBar } from '@/components/admin';
import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';
import type { User } from '@/types';

const PAGE_SIZE = 20;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function initials(u: User) {
  return `${u.name.charAt(0)}${u.lastname.charAt(0)}`.toUpperCase();
}

function fmtDate(s: string) {
  if (!s) return '—';
  return new Date(s).toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' });
}

const GENDER_LABEL: Record<string, string> = { M: 'Masculino', F: 'Femenino' };
const ROLE_LABEL: Record<string, string> = {
  admin:    'Admin',
  client:   'Cliente',
  promoter: 'Promotor',
  tester:   'Tester',
};
const ROLE_COLOR: Record<string, string> = {
  admin:    colors.grey200,
  client:   colors.blue200,
  promoter: colors.green200,
  tester:   colors.grey100,
};
// El rol es una relación por tenant (user_tenant_roles): una persona puede
// tener varios a la vez (ej. client + promoter). Para el badge compacto se
// muestra solo el primero — el editor completo (abajo) sí maneja el
// conjunto completo vía PATCH /users/:id/roles.
function primaryRole(user: User): string {
  return user.roles[0] ?? 'client';
}

// ─── UserDetailModal ──────────────────────────────────────────────────────────

function UserDetailModal({ user, onClose, onEdit, onResetPassword, onDelete, onSyncCognito, resetLoading, syncLoading }: {
  user: User;
  onClose: () => void;
  onEdit: () => void;
  onResetPassword: () => Promise<unknown>;
  onDelete: () => void;
  onSyncCognito: () => Promise<unknown>;
  resetLoading?: boolean;
  syncLoading?: boolean;
}) {
  const [photoVisible, setPhotoVisible]       = useState(false);
  const [confirmDelete, setConfirmDelete]     = useState(false);
  const [confirmReset, setConfirmReset]       = useState(false);
  const [confirmSync, setConfirmSync]         = useState(false);

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={dm.overlay} onPress={onClose}>
        <Pressable style={dm.sheet} onPress={() => {}}>
          <View style={dm.handle} />

          {/* Header */}
          <View style={dm.userHeader}>
            <TouchableOpacity
              activeOpacity={user.photo ? 0.8 : 1}
              onPress={() => user.photo && setPhotoVisible(true)}
              style={dm.avatarWrap}
            >
              {user.photo ? (
                <S3Image uri={user.photo} style={dm.avatarImg} />
              ) : (
                <View style={dm.avatarFallback}>
                  <CustomText size="xl" weight="bold" color="white100">{initials(user)}</CustomText>
                </View>
              )}
              {user.photo && (
                <View style={dm.photoHint}>
                  <Ionicons name="eye-outline" size={rw(12)} color={colors.white100} />
                </View>
              )}
            </TouchableOpacity>
            <View style={{ flex: 1, gap: rh(2) }}>
              <CustomText size="lg" weight="bold" color="black100">
                {user.name} {user.lastname}
              </CustomText>
              <CustomText size="xs" color="grey100">CI: {user.dniNumber || '—'}</CustomText>
              <View style={[dm.roleBadge, { backgroundColor: (ROLE_COLOR[primaryRole(user)] ?? colors.grey100) + '18' }]}>
                <CustomText size="xs" weight="semibold" style={{ color: ROLE_COLOR[primaryRole(user)] ?? colors.grey100 }}>
                  {ROLE_LABEL[primaryRole(user)] ?? primaryRole(user)}
                </CustomText>
              </View>
            </View>
          </View>

          {/* Info rows */}
          <View style={dm.divider} />
          <View style={dm.infoGrid}>
            <InfoRow icon="mail-outline"       label="Email"       value={user.email} />
            <InfoRow icon="call-outline"        label="Teléfono"    value={user.phone} />
            <InfoRow icon="calendar-outline"    label="Nacimiento"  value={fmtDate(user.birthdate)} />
            <InfoRow icon="male-female-outline" label="Género"      value={GENDER_LABEL[user.gender] ?? user.gender} />
            <InfoRow icon="time-outline"        label="Registro"    value={fmtDate(user.createdAt)} />
          </View>
          <View style={dm.divider} />

          {/* Actions */}
          <View style={dm.actions}>
            <TouchableOpacity style={dm.btnEdit} onPress={onEdit} activeOpacity={0.85}>
              <Ionicons name="create-outline" size={rw(16)} color={colors.white100} />
              <CustomText size="sm" weight="bold" color="white100">Editar</CustomText>
            </TouchableOpacity>
            <TouchableOpacity style={dm.btnReset} onPress={() => setConfirmReset(true)} activeOpacity={0.85}>
              <Ionicons name="key-outline" size={rw(16)} color={colors.grey200} />
              <CustomText size="sm" weight="semibold" color="grey200">Clave</CustomText>
            </TouchableOpacity>
            <TouchableOpacity style={dm.btnClose} onPress={onClose} activeOpacity={0.8}>
              <CustomText size="sm" weight="semibold" color="grey200">Cerrar</CustomText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[dm.btnSync, syncLoading && { opacity: 0.5 }]}
              onPress={() => setConfirmSync(true)}
              disabled={syncLoading}
              activeOpacity={0.8}
            >
              <Ionicons name="sync-outline" size={rw(16)} color={colors.blue200} />
            </TouchableOpacity>
            <TouchableOpacity style={dm.btnDelete} onPress={() => setConfirmDelete(true)} activeOpacity={0.8}>
              <Ionicons name="trash-outline" size={rw(16)} color={colors.red300} />
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>

      {/* Delete confirm */}
      {confirmDelete && (
        <Modal visible animationType="fade" transparent onRequestClose={() => setConfirmDelete(false)}>
          <Pressable style={dm.confirmOverlay} onPress={() => setConfirmDelete(false)}>
            <Pressable style={dm.confirmCard} onPress={() => {}}>
              <Ionicons name="warning-outline" size={rw(36)} color={colors.red300} />
              <CustomText size="lg" weight="bold" color="black100" align="center">
                Eliminar usuario
              </CustomText>
              <CustomText size="sm" color="grey100" align="center">
                Se eliminarán todos los datos de {user.name} {user.lastname} incluyendo planes, clases y ficha nutricional. Esta acción no se puede deshacer.
              </CustomText>
              <View style={dm.confirmActions}>
                <TouchableOpacity style={dm.confirmCancel} onPress={() => setConfirmDelete(false)} activeOpacity={0.8}>
                  <CustomText size="sm" weight="semibold" color="grey200">Cancelar</CustomText>
                </TouchableOpacity>
                <TouchableOpacity style={dm.confirmDelete} onPress={() => { setConfirmDelete(false); onDelete(); }} activeOpacity={0.85}>
                  <CustomText size="sm" weight="bold" color="white100">Eliminar</CustomText>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {/* Reset password confirm */}
      {confirmReset && (
        <Modal visible animationType="fade" transparent onRequestClose={() => setConfirmReset(false)}>
          <Pressable style={dm.confirmOverlay} onPress={() => setConfirmReset(false)}>
            <Pressable style={dm.confirmCard} onPress={() => {}}>
              <Ionicons name="key-outline" size={rw(36)} color={colors.grey200} />
              <CustomText size="lg" weight="bold" color="black100" align="center">
                Resetear contraseña
              </CustomText>
              <CustomText size="sm" color="grey100" align="center">
                Se generará una nueva contraseña temporal para {user.name} {user.lastname}. Al iniciar sesión deberá crear una nueva contraseña.
              </CustomText>
              <View style={dm.confirmActions}>
                <TouchableOpacity style={dm.confirmCancel} onPress={() => setConfirmReset(false)} activeOpacity={0.8}>
                  <CustomText size="sm" weight="semibold" color="grey200">Cancelar</CustomText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[dm.confirmReset, resetLoading && { opacity: 0.6 }]}
                  onPress={async () => {
                    try {
                      await onResetPassword();
                    } catch {
                      // onError in the mutation already called show() — fall through
                    } finally {
                      setConfirmReset(false);
                      onClose();
                    }
                  }}
                  disabled={resetLoading}
                  activeOpacity={0.85}
                >
                  <CustomText size="sm" weight="bold" color="white100">
                    {resetLoading ? 'Procesando...' : 'Resetear'}
                  </CustomText>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {/* Sync Cognito confirm */}
      {confirmSync && (
        <Modal visible animationType="fade" transparent onRequestClose={() => setConfirmSync(false)}>
          <Pressable style={dm.confirmOverlay} onPress={() => setConfirmSync(false)}>
            <Pressable style={dm.confirmCard} onPress={() => {}}>
              <Ionicons name="sync-outline" size={rw(36)} color={colors.blue200} />
              <CustomText size="lg" weight="bold" color="black100" align="center">
                Sincronizar con Cognito
              </CustomText>
              <CustomText size="sm" color="grey100" align="center">
                Se creará la cuenta de {user.name} {user.lastname} en el sistema de autenticación con una contraseña temporal generada automáticamente. El usuario deberá cambiarla al iniciar sesión.
              </CustomText>
              <View style={dm.confirmActions}>
                <TouchableOpacity style={dm.confirmCancel} onPress={() => setConfirmSync(false)} activeOpacity={0.8}>
                  <CustomText size="sm" weight="semibold" color="grey200">Cancelar</CustomText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[dm.confirmSync, syncLoading && { opacity: 0.6 }]}
                  onPress={async () => {
                    try {
                      await onSyncCognito();
                    } catch {
                      // onError in the mutation already called show()
                    } finally {
                      setConfirmSync(false);
                      onClose();
                    }
                  }}
                  disabled={syncLoading}
                  activeOpacity={0.85}
                >
                  <CustomText size="sm" weight="bold" color="white100">
                    {syncLoading ? 'Sincronizando...' : 'Sincronizar'}
                  </CustomText>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {/* Full-screen photo */}
      {photoVisible && user.photo && (
        <Modal visible animationType="fade" transparent onRequestClose={() => setPhotoVisible(false)}>
          <Pressable style={dm.photoOverlay} onPress={() => setPhotoVisible(false)}>
            <S3Image uri={user.photo} style={dm.fullPhoto} resizeMode="contain" />
          </Pressable>
        </Modal>
      )}
    </Modal>
  );
}

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={dm.infoRow}>
      <View style={dm.infoIcon}>
        <Ionicons name={icon as any} size={rw(15)} color={colors.grey200} />
      </View>
      <View style={{ flex: 1 }}>
        <CustomText size="xs" color="grey100">{label}</CustomText>
        <CustomText size="sm" weight="semibold" color="black100">{value || '—'}</CustomText>
      </View>
    </View>
  );
}

const dm = StyleSheet.create({
  overlay:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.white100, borderTopLeftRadius: rw(24), borderTopRightRadius: rw(24),
    padding: rw(20), paddingBottom: rh(40), gap: rh(12),
    maxHeight: '90%',
  },
  handle: { width: rw(40), height: 4, backgroundColor: colors.grey150, borderRadius: 2, alignSelf: 'center', marginBottom: rh(4) },
  userHeader: { flexDirection: 'row', alignItems: 'center', gap: rw(14) },
  avatarWrap: { position: 'relative' },
  avatarImg:  { width: rw(68), height: rw(68), borderRadius: rw(34), borderWidth: 2, borderColor: colors.grey50 },
  avatarFallback: {
    width: rw(68), height: rw(68), borderRadius: rw(34),
    backgroundColor: colors.grey200,
    justifyContent: 'center', alignItems: 'center',
  },
  photoHint: {
    position: 'absolute', bottom: 0, right: 0,
    width: rw(22), height: rw(22), borderRadius: rw(11),
    backgroundColor: colors.grey200,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1.5, borderColor: colors.white100,
  },
  roleBadge: {
    alignSelf: 'flex-start', paddingHorizontal: rw(8), paddingVertical: rh(2),
    borderRadius: borderRadius.full, marginTop: rh(2),
  },
  divider: { height: 1, backgroundColor: colors.grey50 },
  infoGrid: { gap: rh(10) },
  infoRow:  { flexDirection: 'row', alignItems: 'center', gap: rw(12) },
  infoIcon: {
    width: rw(34), height: rw(34), borderRadius: rw(10),
    backgroundColor: colors.grey200 + '10',
    justifyContent: 'center', alignItems: 'center',
  },
  actions: { flexDirection: 'row', gap: rw(8) },
  btnEdit: {
    flex: 1.2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rw(6),
    backgroundColor: colors.grey200, borderRadius: borderRadius.lg, paddingVertical: rh(13),
  },
  btnReset: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rw(6),
    borderWidth: 1.5, borderColor: colors.grey150,
    borderRadius: borderRadius.lg, paddingVertical: rh(13),
  },
  btnClose: {
    flex: 1, borderWidth: 1.5, borderColor: colors.grey150,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  btnSync: {
    width: rw(48), borderWidth: 1.5, borderColor: colors.blue200 + '50',
    borderRadius: borderRadius.lg, backgroundColor: colors.blue200 + '08',
    justifyContent: 'center', alignItems: 'center',
  },
  btnDelete: {
    width: rw(48), borderWidth: 1.5, borderColor: colors.red300 + '50',
    borderRadius: borderRadius.lg, backgroundColor: colors.red300 + '08',
    justifyContent: 'center', alignItems: 'center',
  },
  confirmOverlay: { flex: 1, backgroundColor: 'rgba(49,48,49,0.5)', justifyContent: 'center', alignItems: 'center', padding: rw(24) },
  confirmCard: {
    backgroundColor: colors.white100, borderRadius: borderRadius.xl,
    padding: rw(24), width: '100%', maxWidth: 360, gap: rh(12), alignItems: 'center',
    elevation: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.2, shadowRadius: 16,
  },
  confirmActions: { flexDirection: 'row', gap: rw(10), marginTop: rh(4), width: '100%' },
  confirmCancel: {
    flex: 1, borderWidth: 1.5, borderColor: colors.grey150,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  confirmDelete: {
    flex: 1, backgroundColor: colors.red300,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  confirmReset: {
    flex: 1, backgroundColor: colors.grey200,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  confirmSync: {
    flex: 1, backgroundColor: colors.blue200,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  photoOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', padding: rw(16) },
  fullPhoto:    { width: '100%', height: rh(500), borderRadius: borderRadius.xl },
});

// ─── EditUserModal ────────────────────────────────────────────────────────────

const ASSIGNABLE_ROLES = ['client', 'promoter', 'admin', 'tester'] as const;

function EditUserModal({ user, onClose, onSaved }: {
  user: User; onClose: () => void; onSaved: () => void;
}) {
  const { show } = useSnackBar();
  const [form, setForm] = useState({
    name:      user.name,
    lastname:  user.lastname,
    email:     user.email,
    phone:     user.phone,
    dniNumber: user.dniNumber,
  });
  const [roles, setRoles] = useState<string[]>(user.roles);

  const toggleRole = (r: string) => {
    setRoles((prev) => prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]);
  };

  const updateMutation = useMutation({
    mutationFn: async () => {
      await userService.update(user.id, { ...form } as any);
      const rolesChanged =
        roles.length !== user.roles.length || roles.some((r) => !user.roles.includes(r as any));
      if (rolesChanged) await userService.setRoles(user.id, roles);
    },
    onSuccess: () => { show('Usuario actualizado', 'success'); onSaved(); onClose(); },
    onError: (e: Error) => show(e.message, 'error'),
  });

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={eu.overlay} onPress={onClose}>
        <Pressable style={eu.sheet} onPress={() => {}}>
          <View style={eu.handle} />
          <CustomText size="lg" weight="bold" color="black100">Editar cliente</CustomText>
          <CustomText size="xs" color="grey100">{user.name} {user.lastname}</CustomText>

          <View style={{ gap: rh(10) }}>
            <CustomTextField label="Nombre" value={form.name}
              onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} />
            <CustomTextField label="Apellido" value={form.lastname}
              onChangeText={(v) => setForm((f) => ({ ...f, lastname: v }))} />
            <CustomTextField label="Email" value={form.email} type="email"
              onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} />
            <CustomTextField label="Teléfono" value={form.phone} type="phone"
              onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))} />
            <CustomTextField label="Cédula" value={form.dniNumber} type="dni"
              onChangeText={(v) => setForm((f) => ({ ...f, dniNumber: v }))} />

            {/* Roles — puede tener varios a la vez (ej. client + promoter) */}
            <View style={{ gap: rh(6) }}>
              <CustomText size="xs" color="grey100">Rol</CustomText>
              <View style={eu.rolePills}>
                {ASSIGNABLE_ROLES.map((r) => {
                  const active = roles.includes(r);
                  const col    = ROLE_COLOR[r];
                  return (
                    <TouchableOpacity
                      key={r}
                      style={[eu.rolePill, active && { backgroundColor: col, borderColor: col }]}
                      onPress={() => toggleRole(r)}
                      activeOpacity={0.8}
                    >
                      <CustomText
                        size="xs"
                        weight={active ? 'bold' : 'normal'}
                        style={{ color: active ? colors.white100 : colors.grey100 }}
                      >
                        {ROLE_LABEL[r]}
                      </CustomText>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {roles.length === 0 && (
                <CustomText size="xs" color="red300">
                  Sin ningún rol, esta persona pierde acceso a la empresa.
                </CustomText>
              )}
            </View>
          </View>

          <View style={eu.actions}>
            <TouchableOpacity style={eu.btnCancel} onPress={onClose} activeOpacity={0.8}>
              <CustomText size="sm" weight="semibold" color="grey200">Cancelar</CustomText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[eu.btnSave, updateMutation.isPending && { opacity: 0.6 }]}
              onPress={() => updateMutation.mutate()}
              disabled={updateMutation.isPending} activeOpacity={0.85}
            >
              <CustomText size="sm" weight="bold" color="white100">
                {updateMutation.isPending ? 'Guardando...' : 'Guardar'}
              </CustomText>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const eu = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.white100, borderTopLeftRadius: rw(24), borderTopRightRadius: rw(24),
    padding: rw(20), paddingBottom: rh(40), gap: rh(12),
  },
  handle: { width: rw(40), height: 4, backgroundColor: colors.grey150, borderRadius: 2, alignSelf: 'center', marginBottom: rh(4) },
  actions: { flexDirection: 'row', gap: rw(10), marginTop: rh(4) },
  btnCancel: {
    flex: 1, borderWidth: 1.5, borderColor: colors.grey150,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  btnSave: {
    flex: 1.6, backgroundColor: colors.grey200,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  rolePills: { flexDirection: 'row', flexWrap: 'wrap', gap: rw(8) },
  rolePill: {
    paddingHorizontal: rw(12), paddingVertical: rh(9),
    borderRadius: borderRadius.lg, borderWidth: 1.5, borderColor: colors.grey50,
    backgroundColor: colors.white100,
  },
});

// ─── UserCard ─────────────────────────────────────────────────────────────────

function UserCard({ user, onPress, style }: { user: User; onPress: () => void; style?: object }) {
  const role      = primaryRole(user);
  const roleColor = ROLE_COLOR[role] ?? colors.grey100;
  return (
    <TouchableOpacity style={[uc.card, style]} onPress={onPress} activeOpacity={0.8}>
      <View style={uc.topRow}>
        {user.photo ? (
          <S3Image uri={user.photo} style={uc.avatar} />
        ) : (
          <View style={uc.avatarFallback}>
            <CustomText size="sm" weight="bold" color="white100">{initials(user)}</CustomText>
          </View>
        )}

        <View style={{ flex: 1, gap: rh(2) }}>
          <View style={uc.nameRow}>
            <CustomText size="sm" weight="bold" color="black100" numberOfLines={1} style={pcGrow}>
              {user.name} {user.lastname}
            </CustomText>
            <View style={[uc.roleBadge, { backgroundColor: roleColor + '18' }]}>
              <CustomText size="xs" weight="semibold" style={{ color: roleColor }}>
                {ROLE_LABEL[role] ?? role}
              </CustomText>
            </View>
          </View>
          <CustomText size="xs" color="grey100" numberOfLines={1}>{user.email}</CustomText>
          <CustomText size="xs" color="grey100">CI: {user.dniNumber || '—'}</CustomText>
        </View>
      </View>

      <View style={uc.divider} />

      <View style={uc.bottomRow}>
        <Ionicons name="person-outline" size={rw(14)} color={colors.grey100} />
        <CustomText size="xs" color="grey100" style={pcGrow}>{ROLE_LABEL[role] ?? role}</CustomText>
        <View style={uc.chevronBtn}>
          <Ionicons name="chevron-forward" size={rw(16)} color={colors.grey100} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const pcGrow = { flex: 1 };

const uc = StyleSheet.create({
  card: {
    backgroundColor: colors.white100,
    borderRadius: borderRadius.xl,
    padding: rw(14),
    gap: rh(10),
    elevation: 2, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8,
  },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: rw(12) },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: rw(6) },
  avatar: { width: rw(52), height: rw(52), borderRadius: rw(26), borderWidth: 1.5, borderColor: colors.grey50 },
  avatarFallback: {
    width: rw(52), height: rw(52), borderRadius: rw(26),
    backgroundColor: colors.grey200,
    justifyContent: 'center', alignItems: 'center',
  },
  roleBadge: {
    paddingHorizontal: rw(8), paddingVertical: rh(2),
    borderRadius: borderRadius.full,
  },
  divider: { height: 1, backgroundColor: colors.grey50 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: rw(6) },
  chevronBtn: {
    width: rw(28), height: rw(28), borderRadius: rw(14),
    backgroundColor: colors.grey50,
    justifyContent: 'center', alignItems: 'center',
  },
});

// ─── FilterDropdown ───────────────────────────────────────────────────────────
// Selector simple (sin <select> nativo en RN) — botón + lista flotante que se
// cierra al tocar fuera. Filtra/ordena solo lo ya cargado (la lista es
// infinita/paginada; no hay soporte de role/sort en el backend todavía).

function FilterDropdown({ label, options, value, onChange }: {
  label: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? label;

  return (
    <View style={fd.wrap}>
      <TouchableOpacity style={fd.btn} onPress={() => setOpen((o) => !o)} activeOpacity={0.8}>
        <CustomText size="sm" color="black100" numberOfLines={1}>{current}</CustomText>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={rw(14)} color={colors.grey100} />
      </TouchableOpacity>

      {open && (
        <>
          <Pressable style={fd.backdrop} onPress={() => setOpen(false)} />
          <View style={fd.menu}>
            {options.map((o) => (
              <TouchableOpacity
                key={o.value}
                style={fd.item}
                onPress={() => { onChange(o.value); setOpen(false); }}
                activeOpacity={0.7}
              >
                <CustomText size="sm" weight={o.value === value ? 'bold' : 'normal'} color={o.value === value ? 'grey200' : 'black100'}>
                  {o.label}
                </CustomText>
                {o.value === value && <Ionicons name="checkmark" size={rw(14)} color={colors.grey200} />}
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const fd = StyleSheet.create({
  wrap: { position: 'relative', zIndex: 20 },
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    backgroundColor: colors.white,
    borderWidth: 1, borderColor: colors.grey50,
    borderRadius: borderRadius.full,
    paddingHorizontal: rw(14), paddingVertical: rh(10),
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  backdrop: { position: 'absolute', top: -1000, left: -1000, right: -1000, bottom: -1000, zIndex: 1 },
  menu: {
    position: 'absolute', top: '100%', left: 0, marginTop: rh(6), minWidth: rw(160),
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    paddingVertical: rh(6),
    elevation: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 16,
    zIndex: 2,
  },
  item: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: rw(8),
    paddingHorizontal: rw(14), paddingVertical: rh(9),
  },
});

const ROLE_FILTER_OPTIONS = [
  { value: 'all', label: 'Todos los roles' },
  ...ASSIGNABLE_ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] })),
];

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AdminClientsPage() {
  const insets      = useSafeAreaInsets();
  const { width }   = useResponsive();
  const maxW        = Math.min(width, 1600);
  const queryClient = useQueryClient();

  const [search, setSearch]         = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [roleFilter, setRoleFilter] = useState('all');

  const [detailUser, setDetailUser] = useState<User | null>(null);
  const [editUser, setEditUser]     = useState<User | null>(null);

  const { show } = useSnackBar();

  const deleteMutation = useMutation({
    mutationFn: (id: string) => userService.deleteAccount(id),
    onSuccess: () => {
      show('Usuario eliminado', 'success');
      queryClient.invalidateQueries({ queryKey: ['adminClients'] });
    },
    onError: () => show('Error al eliminar el usuario', 'error'),
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (id: string) => userService.resetPassword(id),
    onSuccess: (data) => show(`Contraseña temporal: ${data.temporaryPassword}`, 'success'),
    onError: (e: Error) => show(e.message, 'error'),
  });

  const syncCognitoMutation = useMutation({
    mutationFn: (id: string) => userService.syncCognito(id),
    onSuccess: (data) => show(data.message, data.synced ? 'success' : 'info'),
    onError: (e: Error) => show(e.message, 'error'),
  });

  const handleSearchChange = useCallback((v: string) => {
    setSearch(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(v.trim()), 400);
  }, []);

  const {
    data, isLoading, isFetchingNextPage, fetchNextPage, hasNextPage,
  } = useInfiniteQuery({
    queryKey: ['adminClients', debouncedSearch],
    queryFn:  ({ pageParam }) =>
      userService.getPaginated({ page: pageParam as number, limit: PAGE_SIZE, search: debouncedSearch || undefined }),
    initialPageParam: 1,
    getNextPageParam: (last) => last.page < last.pages ? last.page + 1 : undefined,
    staleTime: 0,
  });

  const allLoadedUsers = useMemo(() => data?.pages.flatMap((p) => p.users) ?? [], [data]);
  const total = data?.pages[0]?.total ?? 0;

  // Filtro por rol — aplicado sobre lo ya cargado, no hay soporte de role en
  // el backend todavía (ver ROLE_FILTER_OPTIONS).
  const users = useMemo(() => (
    roleFilter === 'all'
      ? allLoadedUsers
      : allLoadedUsers.filter((u) => primaryRole(u) === roleFilter)
  ), [allLoadedUsers, roleFilter]);

  const handleSaved = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['adminClients'] });
    setDetailUser(null);
    setEditUser(null);
  }, [queryClient]);

  const fetchingRef = useRef(false);
  const handleLoadMore = useCallback(async () => {
    if (!hasNextPage || isFetchingNextPage || fetchingRef.current) return;
    fetchingRef.current = true;
    try { await fetchNextPage(); } finally { fetchingRef.current = false; }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + rh(20) }]}>
        <View style={{ gap: rh(4) }}>
          <CustomText size="xs" style={{ color: colors.grey150, letterSpacing: 0.5 }}>
            Panel de administración
          </CustomText>
          <CustomText size="xl" weight="bold" style={{ color: colors.white100 }}>
            Usuarios
          </CustomText>
        </View>
        {total > 0 && (
          <View style={styles.totalPill}>
            <Ionicons name="people" size={rw(14)} color={colors.white100} />
            <CustomText size="sm" weight="semibold" style={{ color: colors.white100 }}>
              {total} usuarios
            </CustomText>
          </View>
        )}
      </View>

      {/* Search + filtros */}
      <View style={styles.filterRow}>
        <View style={styles.searchGrow}>
          <AdminSearchBar
            value={search}
            onChange={handleSearchChange}
            placeholder="Buscar por nombre, cédula o email..."
          />
        </View>
        <FilterDropdown label="Todos los roles" options={ROLE_FILTER_OPTIONS} value={roleFilter} onChange={setRoleFilter} />
        <CustomText size="sm" color="grey100">
          {users.length} usuario{users.length !== 1 ? 's' : ''}
        </CustomText>
      </View>

      {/* List */}
      {isLoading ? (
        <ClientsListSkeleton />
      ) : users.length === 0 ? (
        <AppEmptyData message={debouncedSearch ? 'Sin resultados para tu búsqueda' : 'No hay usuarios'} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.list, { maxWidth: maxW, alignSelf: 'center', width: '100%' }]}
        >
          <View style={styles.grid}>
            {users.map((item) => (
              <UserCard key={item.id} user={item} onPress={() => setDetailUser(item)} style={styles.gridCard} />
            ))}
          </View>

          {/* Load more */}
          {hasNextPage && (
            <TouchableOpacity
              style={[styles.loadMoreBtn, isFetchingNextPage && { opacity: 0.6 }]}
              onPress={handleLoadMore}
              disabled={isFetchingNextPage}
              activeOpacity={0.85}
            >
              {isFetchingNextPage ? (
                <>
                  <ActivityIndicator size="small" color={colors.grey200} />
                  <CustomText size="sm" weight="semibold" color="grey200">Cargando...</CustomText>
                </>
              ) : (
                <>
                  <Ionicons name="chevron-down-circle-outline" size={rw(18)} color={colors.grey200} />
                  <CustomText size="sm" weight="semibold" color="grey200">
                    Cargar más usuarios
                  </CustomText>
                </>
              )}
            </TouchableOpacity>
          )}

          {!hasNextPage && users.length > 0 && roleFilter === 'all' && (
            <CustomText size="xs" color="grey200" align="center" style={{ marginTop: rh(8) }}>
              {users.length} de {total} usuarios
            </CustomText>
          )}
          {roleFilter !== 'all' && hasNextPage && (
            <CustomText size="xs" color="grey200" align="center" style={{ marginTop: rh(8) }}>
              El filtro por rol solo aplica a lo ya cargado — carga más para ver el resto
            </CustomText>
          )}

          <View style={{ height: rh(24) }} />
        </ScrollView>
      )}

      {/* Detail modal */}
      {detailUser && (
        <UserDetailModal
          user={detailUser}
          onClose={() => setDetailUser(null)}
          onEdit={() => { setEditUser(detailUser); setDetailUser(null); }}
          onResetPassword={() => resetPasswordMutation.mutateAsync(detailUser.id)}
          onDelete={() => { deleteMutation.mutate(detailUser.id); setDetailUser(null); }}
          onSyncCognito={() => syncCognitoMutation.mutateAsync(detailUser.id)}
          resetLoading={resetPasswordMutation.isPending}
          syncLoading={syncCognitoMutation.isPending}
        />
      )}

      {/* Edit modal */}
      {editUser && (
        <EditUserModal
          user={editUser}
          onClose={() => setEditUser(null)}
          onSaved={handleSaved}
        />
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white100 },

  header: {
    backgroundColor: colors.black200,
    paddingHorizontal: rw(20), paddingBottom: rh(24), gap: rh(14),
  },
  totalPill: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: rw(14), paddingVertical: rh(8),
    borderRadius: borderRadius.full, alignSelf: 'flex-start',
  },

  filterRow: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap',
    gap: rw(10), paddingRight: rw(16), paddingBottom: rh(6),
    // z-index alto — sin esto, aunque el menú del dropdown (fd.menu) tenga
    // su propio z-index, esta fila entera pierde frente al ScrollView de
    // abajo (hermano posterior en el DOM) porque ninguno de los dos tenía
    // z-index propio para compararse entre sí.
    zIndex: 10,
  },
  searchGrow: { flex: 1, minWidth: rw(220) },
  list: { padding: rw(16), gap: rh(10) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rw(12) },
  gridCard: { width: '31%', minWidth: rw(260), flexGrow: 1 },
  loadMoreBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rw(8),
    marginTop: rh(4),
    paddingVertical: rh(14),
    borderRadius: borderRadius.xl,
    borderWidth: 1.5, borderColor: colors.grey200 + '40',
    backgroundColor: colors.grey200 + '08',
  },
});

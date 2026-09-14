import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View, ScrollView, StyleSheet,
  TouchableOpacity, Modal, Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { S3Image } from '@/components/common/S3Image';
import { PlansListSkeleton } from '@/components/common/Skeleton';
import { AppEmptyData } from '@/components/common/AppEmptyData';
import { CustomTextField } from '@/components/common/CustomTextField';
import { PlanTypeSwiper } from '@/components/common/PlanTypeSwiper';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { userPlanService } from '@/services/userPlan.service';
import { AdminSearchBar } from '@/components/admin';
import { planService, totalPlanClasses } from '@/services/plan.service';
import { userService } from '@/services/user.service';
import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';
import type { Plan, UserPlan, User } from '@/types';

// ─── Types ────────────────────────────────────────────────────────────────────

type Tab = 'active' | 'pending';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(s: string) {
  return new Date(s).toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' });
}

function initials(name: string, last: string) {
  return `${name.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

const SIDEBAR_W = rw(180);

// ─── ConfirmModal ─────────────────────────────────────────────────────────────

function ConfirmModal({ visible, title, message, confirmLabel, confirmColor, onConfirm, onDismiss, loading }: {
  visible: boolean; title: string; message: string;
  confirmLabel: string; confirmColor: string;
  onConfirm: () => void; onDismiss: () => void; loading?: boolean;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <Pressable style={cm.overlay} onPress={onDismiss}>
        <Pressable style={cm.card} onPress={() => {}}>
          <CustomText size="lg" weight="bold" color="black100" align="center">{title}</CustomText>
          <CustomText size="sm" color="grey100" align="center">{message}</CustomText>
          <View style={cm.actions}>
            <TouchableOpacity style={cm.btnSecondary} onPress={onDismiss} activeOpacity={0.8}>
              <CustomText size="sm" weight="semibold" color="grey200">Cancelar</CustomText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[cm.btnPrimary, { backgroundColor: confirmColor }, loading && { opacity: 0.6 }]}
              onPress={onConfirm} disabled={loading} activeOpacity={0.85}
            >
              <CustomText size="sm" weight="bold" color="white100">
                {loading ? 'Procesando...' : confirmLabel}
              </CustomText>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const cm = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(49,48,49,0.45)', justifyContent: 'center', alignItems: 'center', padding: rw(24) },
  card: {
    backgroundColor: colors.white100, borderRadius: borderRadius.xl,
    padding: rw(24), width: '100%', maxWidth: 380, gap: rh(12), alignItems: 'center',
    elevation: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.2, shadowRadius: 16,
  },
  actions: { flexDirection: 'row', gap: rw(10), marginTop: rh(4), width: '100%' },
  btnSecondary: {
    flex: 1, borderWidth: 1.5, borderColor: colors.grey150,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  btnPrimary: { flex: 1, borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center' },
});

// ─── PhotoModal ───────────────────────────────────────────────────────────────

function PhotoModal({ uri, onClose }: { uri: string; onClose: () => void }) {
  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={pm.overlay} onPress={onClose}>
        <View style={pm.container}>
          <TouchableOpacity style={pm.closeBtn} onPress={onClose} activeOpacity={0.8}>
            <Ionicons name="close" size={rw(22)} color={colors.white100} />
          </TouchableOpacity>
          <S3Image uri={uri} style={pm.image} resizeMode="contain" />
          <CustomText size="xs" color="white200" align="center" style={{ marginTop: rh(8) }}>
            Comprobante de pago
          </CustomText>
        </View>
      </Pressable>
    </Modal>
  );
}

const pm = StyleSheet.create({
  overlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.88)', justifyContent: 'center', padding: rw(16) },
  container: { gap: rh(12) },
  closeBtn: {
    alignSelf: 'flex-end', width: rw(36), height: rw(36), borderRadius: rw(18),
    backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center',
  },
  image: { width: '100%', height: rh(420), borderRadius: borderRadius.xl },
});

// ─── ChangePlanModal ──────────────────────────────────────────────────────────

function ChangePlanModal({ visible, plans, currentPlanId, onConfirm, onClose, loading }: {
  visible: boolean; plans: Plan[]; currentPlanId: string;
  onConfirm: (planId: string) => void;
  onClose: () => void; loading?: boolean;
}) {
  const [selectedPlanId, setSelectedPlanId] = useState(currentPlanId);

  React.useEffect(() => {
    if (visible) setSelectedPlanId(currentPlanId);
  }, [visible, currentPlanId]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={cpm.overlay} onPress={onClose}>
        <Pressable style={cpm.sheet} onPress={() => {}}>
          <View style={cpm.handle} />
          <CustomText size="lg" weight="bold" color="black100">Cambiar plan</CustomText>

          <CustomText size="xs" color="grey100" style={{ marginTop: rh(4) }}>Selecciona el nuevo plan:</CustomText>
          <ScrollView style={{ maxHeight: rh(220) }} showsVerticalScrollIndicator={false}>
            {plans.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={[cpm.planOption, selectedPlanId === p.id && cpm.planOptionActive]}
                onPress={() => setSelectedPlanId(p.id)}
                activeOpacity={0.8}
              >
                <View style={{ flex: 1 }}>
                  <CustomText size="sm" weight="semibold" color={selectedPlanId === p.id ? 'grey200' : 'black100'}>
                    {p.name}
                  </CustomText>
                  <CustomText size="xs" color="grey100">
                    {totalPlanClasses(p)} clases · ${p.basePrice.toFixed(2)}
                  </CustomText>
                </View>
                {selectedPlanId === p.id && (
                  <Ionicons name="checkmark-circle" size={rw(20)} color={colors.grey200} />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={cpm.actions}>
            <TouchableOpacity style={cpm.btnCancel} onPress={onClose} activeOpacity={0.8}>
              <CustomText size="sm" weight="semibold" color="grey200">Cancelar</CustomText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[cpm.btnConfirm, loading && { opacity: 0.6 }]}
              onPress={() => onConfirm(selectedPlanId)}
              disabled={loading} activeOpacity={0.85}
            >
              <CustomText size="sm" weight="bold" color="white100">
                {loading ? 'Guardando...' : 'Guardar cambios'}
              </CustomText>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const cpm = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.white100, borderTopLeftRadius: rw(24), borderTopRightRadius: rw(24),
    padding: rw(20), paddingBottom: rh(32), gap: rh(10),
  },
  handle: { width: rw(40), height: 4, backgroundColor: colors.grey150, borderRadius: 2, alignSelf: 'center', marginBottom: rh(8) },
  planOption: {
    flexDirection: 'row', alignItems: 'center', gap: rw(10),
    paddingVertical: rh(12), paddingHorizontal: rw(12),
    borderRadius: borderRadius.lg, borderWidth: 1.5, borderColor: colors.grey50,
    marginBottom: rh(6),
  },
  planOptionActive: { borderColor: colors.grey200, backgroundColor: colors.grey200 + '08' },
  actions: { flexDirection: 'row', gap: rw(10), marginTop: rh(4) },
  btnCancel: {
    flex: 1, borderWidth: 1.5, borderColor: colors.grey150,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  btnConfirm: {
    flex: 1.6, backgroundColor: colors.grey200,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
});

// ─── EditUserModal ────────────────────────────────────────────────────────────

function EditUserModal({ visible, plan, onClose, onSaved }: {
  visible: boolean; plan: UserPlan | null;
  onClose: () => void; onSaved: () => void;
}) {
  const { show } = useSnackBar();
  const [form, setForm] = useState({
    name: '', lastname: '', email: '', phone: '', dniNumber: '',
  });

  React.useEffect(() => {
    if (plan) {
      setForm({
        name:      plan.user.name,
        lastname:  plan.user.lastname,
        email:     plan.user.email,
        phone:     plan.user.phone,
        dniNumber: plan.user.dniNumber,
      });
    }
  }, [plan]);

  const updateMutation = useMutation({
    mutationFn: () => userService.update(plan!.user.id, form),
    onSuccess: () => { show('Usuario actualizado', 'success'); onSaved(); onClose(); },
    onError: (e: Error) => show(e.message, 'error'),
  });

  if (!plan) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={eu.overlay} onPress={onClose}>
        <Pressable style={eu.sheet} onPress={() => {}}>
          <View style={eu.handle} />
          <CustomText size="lg" weight="bold" color="black100">Editar datos del cliente</CustomText>
          <CustomText size="xs" color="grey100">
            {plan.user.name} {plan.user.lastname}
          </CustomText>

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: rh(340) }}>
            <View style={{ gap: rh(10), paddingVertical: rh(4) }}>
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
            </View>
          </ScrollView>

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
    padding: rw(20), paddingBottom: rh(32), gap: rh(10),
  },
  handle: { width: rw(40), height: 4, backgroundColor: colors.grey150, borderRadius: 2, alignSelf: 'center', marginBottom: rh(8) },
  actions: { flexDirection: 'row', gap: rw(10), marginTop: rh(4) },
  btnCancel: {
    flex: 1, borderWidth: 1.5, borderColor: colors.grey150,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  btnSave: {
    flex: 1.6, backgroundColor: colors.grey200,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
});

// ─── PlanCard ─────────────────────────────────────────────────────────────────

// ─── ClientCardSidebar ────────────────────────────────────────────────────────
// Columna izquierda compartida por ActivePlanCard/PendingPlanCard: foto, nombre,
// CI, estado y el logotipo de marca al pie.

function ClientCardSidebar({ user, statusLabel, statusColor }: {
  user: User; statusLabel: string; statusColor: string;
}) {
  return (
    <View style={pc.sidebar}>
      {/* Ramita decorativa — tres hojas de tamaños/ángulos distintos, más orgánica que un ícono suelto */}
      <View style={pc.leafCluster} pointerEvents="none">
        <Ionicons name="leaf" size={rw(46)} color={colors.grey150} style={[pc.leafBack, { transform: [{ rotate: '18deg' }] }]} />
        <Ionicons name="leaf" size={rw(34)} color={colors.grey200} style={[pc.leafMid, { transform: [{ rotate: '-32deg' }] }]} />
        <Ionicons name="leaf" size={rw(24)} color={colors.grey50} style={[pc.leafFront, { transform: [{ rotate: '55deg' }] }]} />
      </View>

      {user.photo ? (
        <S3Image uri={user.photo} style={pc.sidebarAvatar} />
      ) : (
        <View style={pc.sidebarAvatar}>
          <CustomText size="xl" weight="bold" color="white100">
            {initials(user.name, user.lastname)}
          </CustomText>
        </View>
      )}

      <CustomText size="md" weight="bold" color="black100" align="center" numberOfLines={1}>
        {user.name} {user.lastname}
      </CustomText>
      <CustomText size="xs" color="grey100">CI: {user.dniNumber || '—'}</CustomText>

      <View style={[pc.statusBadge, { backgroundColor: statusColor + '18' }]}>
        <View style={[pc.statusDot, { backgroundColor: statusColor }]} />
        <CustomText size="xs" weight="semibold" style={{ color: statusColor }}>{statusLabel}</CustomText>
      </View>
    </View>
  );
}

function InfoCellIcon({ icon, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  return (
    <View style={pc.infoCellBox}>
      <View style={pc.infoCellIcon}>
        <Ionicons name={icon} size={rw(16)} color={colors.grey100} />
      </View>
      <View style={{ flex: 1 }}>
        <CustomText size="xs" color="grey100">{label}</CustomText>
        <CustomText size="sm" weight="bold" color="black100" numberOfLines={1}>{value}</CustomText>
      </View>
    </View>
  );
}

function ActivePlanCard({ plan, onDeactivate, onChangePlan, onEditUser, onDelete, onViewPhoto }: {
  plan: UserPlan;
  onDeactivate: () => void;
  onChangePlan: () => void;
  onEditUser: () => void;
  onDelete: () => void;
  onViewPhoto: () => void;
}) {
  const { width } = useResponsive();
  // Ancho de página del swiper = ancho de la columna derecha de contenido
  // (tarjeta - sidebar - paddings, ver pc.card2/pc.sidebar/pc.content).
  const pageWidth = Math.min(width, 1600) - rw(32) - SIDEBAR_W - rw(64);

  return (
    <View style={pc.card2}>
      <ClientCardSidebar user={plan.user} statusLabel="Activo" statusColor={colors.green200} />

      <View style={pc.content}>
        {/* Plan info */}
        <View style={pc.infoRow}>
          <InfoCellIcon icon="layers-outline" label="Plan" value={plan.plan.name} />
          <InfoCellIcon
            icon="calendar-outline"
            label="Vigencia"
            value={`${fmtDate(plan.planStart)} — ${fmtDate(plan.planEnd)}`}
          />
        </View>

        {/* Classes progress — una página por tipo de ejercicio del plan */}
        <PlanTypeSwiper
          consumption={plan.consumption}
          width={pageWidth}
          renderPage={(row) => {
            const ratio = row.allocatedClasses > 0 ? row.scheduledClasses / row.allocatedClasses : 0;
            const low   = ratio >= 0.75;
            return (
              <View style={{ gap: rh(6) }}>
                <View style={pc.usedRow}>
                  <Ionicons name="stats-chart-outline" size={rw(14)} color={colors.grey100} />
                  <CustomText size="xs" color="grey100" style={pc.grow}>
                    Clases usadas · {row.exerciseType?.name ?? 'Cualquier tipo'}
                  </CustomText>
                  <CustomText size="xs" weight="semibold" color={low ? 'red300' : 'black100'}>
                    {row.scheduledClasses} / {row.allocatedClasses}
                  </CustomText>
                </View>
                <View style={pc.progressTrack}>
                  <View style={[pc.progressFill, {
                    width: `${Math.min(ratio * 100, 100)}%` as any,
                    backgroundColor: low ? colors.red300 : (row.exerciseType?.color ?? colors.green200),
                  }]} />
                </View>
              </View>
            );
          }}
        />

        <View style={pc.contentDivider} />

        {/* Actions */}
        <View style={pc.actions}>
          {!!plan.paymentPhoto && (
            <TouchableOpacity style={pc.actionBtn} onPress={onViewPhoto} activeOpacity={0.8}>
              <Ionicons name="image-outline" size={rw(14)} color={colors.blue200} />
              <CustomText size="xs" weight="semibold" style={{ color: colors.blue200 }}>Ver comprobante</CustomText>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[pc.actionBtn, pc.actionPrimary]} onPress={onChangePlan} activeOpacity={0.85}>
            <Ionicons name="swap-horizontal-outline" size={rw(14)} color={colors.white100} />
            <CustomText size="xs" weight="bold" color="white100">Cambiar plan</CustomText>
          </TouchableOpacity>
          <TouchableOpacity style={pc.actionBtn} onPress={onEditUser} activeOpacity={0.8}>
            <Ionicons name="person-outline" size={rw(14)} color={colors.blue200} />
            <CustomText size="xs" weight="semibold" style={{ color: colors.blue200 }}>Editar cliente</CustomText>
          </TouchableOpacity>
          <TouchableOpacity style={[pc.actionBtn, pc.actionDanger]} onPress={onDeactivate} activeOpacity={0.8}>
            <Ionicons name="ban-outline" size={rw(14)} color={colors.red300} />
            <CustomText size="xs" weight="semibold" color="red300">Desactivar</CustomText>
          </TouchableOpacity>
          <TouchableOpacity style={[pc.actionBtn, pc.actionDanger]} onPress={onDelete} activeOpacity={0.8}>
            <Ionicons name="trash-outline" size={rw(14)} color={colors.red300} />
            <CustomText size="xs" weight="semibold" color="red300">Eliminar</CustomText>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

function PendingPlanCard({ plan, onActivate, onViewPhoto, onEditUser, onDelete }: {
  plan: UserPlan;
  onActivate: () => void;
  onViewPhoto: () => void;
  onEditUser: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={pc.card2}>
      <ClientCardSidebar user={plan.user} statusLabel="Pendiente" statusColor={colors.orange300} />

      <View style={pc.content}>
        {/* Plan info */}
        <View style={pc.infoRow}>
          <InfoCellIcon icon="layers-outline" label="Plan solicitado" value={plan.plan.name} />
          <InfoCellIcon icon="cash-outline" label="Precio" value={`$${plan.plan.basePrice.toFixed(2)}`} />
        </View>

        <View style={pc.contentDivider} />

        {/* Actions */}
        <View style={pc.actions}>
          {!!plan.paymentPhoto && (
            <TouchableOpacity style={pc.actionBtn} onPress={onViewPhoto} activeOpacity={0.8}>
              <Ionicons name="image-outline" size={rw(14)} color={colors.blue200} />
              <CustomText size="xs" weight="semibold" style={{ color: colors.blue200 }}>Ver comprobante</CustomText>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={pc.actionBtn} onPress={onEditUser} activeOpacity={0.8}>
            <Ionicons name="person-outline" size={rw(14)} color={colors.grey100} />
            <CustomText size="xs" weight="semibold" color="grey100">Editar cliente</CustomText>
          </TouchableOpacity>
          <TouchableOpacity style={[pc.actionBtn, pc.actionPrimary]} onPress={onActivate} activeOpacity={0.85}>
            <Ionicons name="checkmark-circle-outline" size={rw(14)} color={colors.white100} />
            <CustomText size="xs" weight="bold" color="white100">Activar plan</CustomText>
          </TouchableOpacity>
          <TouchableOpacity style={[pc.actionBtn, pc.actionDanger]} onPress={onDelete} activeOpacity={0.8}>
            <Ionicons name="trash-outline" size={rw(14)} color={colors.red300} />
            <CustomText size="xs" weight="semibold" color="red300">Eliminar</CustomText>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const pc = StyleSheet.create({
  grow: { flex: 1 },
  card2: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    elevation: 2, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8,
  },

  // ── Sidebar (columna izquierda) ──────────────────────────────────────────
  sidebar: {
    width: SIDEBAR_W,
    backgroundColor: colors.grey50,
    alignItems: 'center',
    padding: rw(16),
    paddingTop: rh(20),
    gap: rh(6),
    overflow: 'hidden',
  },
  leafCluster: { position: 'absolute', top: -rh(6), left: -rw(10), width: rw(90), height: rw(90) },
  leafBack:  { position: 'absolute', top: rh(2),  left: rw(6),  opacity: 0.35 },
  leafMid:   { position: 'absolute', top: rh(26), left: rw(30), opacity: 0.3 },
  leafFront: { position: 'absolute', top: rh(4),  left: rw(44), opacity: 0.45 },
  sidebarAvatar: {
    width: rw(76), height: rw(76), borderRadius: rw(38),
    backgroundColor: colors.grey200,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
    marginBottom: rh(4),
  },

  // ── Contenido (columna derecha) ──────────────────────────────────────────
  content: { flex: 1, padding: rw(18), gap: rh(14) },
  statusBadge:{ flexDirection: 'row', alignItems: 'center', gap: rw(5), paddingHorizontal: rw(10), paddingVertical: rh(4), borderRadius: borderRadius.full },
  statusDot:  { width: rw(6), height: rw(6), borderRadius: rw(3) },
  infoRow:    { flexDirection: 'row', gap: rw(12) },
  infoCellBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: rw(10),
    backgroundColor: colors.grey50,
    borderRadius: borderRadius.lg,
    padding: rw(12),
  },
  infoCellIcon: {
    width: rw(32), height: rw(32), borderRadius: rw(16),
    backgroundColor: colors.white,
    justifyContent: 'center', alignItems: 'center',
  },
  usedRow: { flexDirection: 'row', alignItems: 'center', gap: rw(6) },
  progressTrack: { height: rh(6), backgroundColor: colors.grey50, borderRadius: borderRadius.full, overflow: 'hidden' },
  progressFill:  { height: '100%', borderRadius: borderRadius.full },
  contentDivider: { height: 1, backgroundColor: colors.grey50 },
  actions:    { flexDirection: 'row', flexWrap: 'wrap', gap: rw(8) },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: rw(5),
    paddingHorizontal: rw(12), paddingVertical: rh(9),
    borderRadius: borderRadius.lg,
    borderWidth: 1, borderColor: colors.grey50,
    backgroundColor: colors.white100,
  },
  actionDanger:  { borderColor: colors.red300 + '40', backgroundColor: colors.red300 + '08' },
  actionPrimary: { borderColor: colors.green200, backgroundColor: colors.green200 },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AdminUsersPage() {
  const insets      = useSafeAreaInsets();
  const { show }    = useSnackBar();
  const queryClient = useQueryClient();
  const { width }   = useResponsive();
  const maxW        = Math.min(width, 1600);

  const [screenReady, setScreenReady] = useState(false);
  const [tab, setTab]       = useState<Tab>('active');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setScreenReady(true), 0);
    return () => clearTimeout(timer);
  }, []);

  // Modals
  const [confirmModal, setConfirmModal] = useState<{
    title: string; message: string; confirmLabel: string; color: string; action: () => void;
  } | null>(null);
  const [changePlanTarget, setChangePlanTarget] = useState<UserPlan | null>(null);
  const [photoUri, setPhotoUri]                 = useState<string | null>(null);
  const [editUserTarget, setEditUserTarget]     = useState<UserPlan | null>(null);

  // Queries
  const { data: allPlans = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['adminPlans'],
    queryFn:  () => userPlanService.getAll(),
    staleTime: 0,
  });

  const { data: availablePlans = [] } = useQuery({
    queryKey: ['plans'],
    queryFn:  planService.getAll,
    staleTime: 60000,
  });

  useFocusEffect(useCallback(() => { refetch(); }, [refetch]));

  // Filter
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPlans.filter((p) => {
      const matchTab = tab === 'active' ? p.status === 'A' : p.status === 'I';
      if (!matchTab) return false;
      if (!q) return true;
      const name = `${p.user.name} ${p.user.lastname}`.toLowerCase();
      const dni  = (p.user.dniNumber ?? '').toLowerCase();
      return name.includes(q) || dni.includes(q);
    });
  }, [allPlans, tab, search]);

  // Stats
  const activeCount  = allPlans.filter((p) => p.status === 'A').length;
  const pendingCount = allPlans.filter((p) => p.status === 'I').length;

  // Mutations
  const updatePlanMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => userPlanService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminPlans'] });
      show('Plan actualizado', 'success');
      setConfirmModal(null);
      setChangePlanTarget(null);
    },
    onError: (e: Error) => show(e.message, 'error'),
  });

  const deletePlanMutation = useMutation({
    mutationFn: (id: string) => userPlanService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminPlans'] });
      show('Membresía eliminada', 'success');
      setConfirmModal(null);
    },
    onError: () => show('Error al eliminar la membresía', 'error'),
  });

  if (!screenReady) {
    return (
      <View style={[styles.root, { paddingBottom: insets.bottom }]}>
        <View style={[styles.header, { paddingTop: insets.top + rh(20) }]}>
          <View style={{ gap: rh(4) }}>
            <CustomText size="xs" style={{ color: colors.grey150, letterSpacing: 0.5 }}>Panel de administración</CustomText>
            <CustomText size="xl" weight="bold" style={{ color: colors.white100 }}>Membresías</CustomText>
          </View>
        </View>
        <PlansListSkeleton />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>

      {/* Premium header */}
      <View style={[styles.header, { paddingTop: insets.top + rh(20) }]}>
        <View style={{ gap: rh(4) }}>
          <CustomText size="xs" style={{ color: colors.grey150, letterSpacing: 0.5 }}>
            Panel de administración
          </CustomText>
          <CustomText size="xl" weight="bold" style={{ color: colors.white100 }}>
            Membresías
          </CustomText>
        </View>
        <View style={styles.headerStats}>
          <View style={styles.statPill}>
            <View style={[styles.statDot, { backgroundColor: colors.green200 }]} />
            <CustomText size="xs" style={{ color: colors.white100 }}>{activeCount} activos</CustomText>
          </View>
          <View style={styles.statPill}>
            <View style={[styles.statDot, { backgroundColor: colors.orange300 }]} />
            <CustomText size="xs" style={{ color: colors.white100 }}>{pendingCount} pendientes</CustomText>
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {(['active', 'pending'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tabBtn, tab === t && styles.tabActive]}
            onPress={() => { setTab(t); setSearch(''); }}
            activeOpacity={0.8}
          >
            <CustomText
              size="sm"
              weight={tab === t ? 'semibold' : 'normal'}
              color={tab === t ? 'grey200' : 'grey100'}
            >
              {t === 'active' ? `Activos (${activeCount})` : `Pendientes (${pendingCount})`}
            </CustomText>
          </TouchableOpacity>
        ))}
      </View>

      {/* Search */}
      <AdminSearchBar
        value={search}
        onChange={(v) => { setSearch(v); }}
        placeholder="Buscar por nombre o cédula..."
      />

      {/* List */}
      {isLoading ? (
        <PlansListSkeleton />
      ) : isError ? (
        <View style={styles.errorContainer}>
          <Ionicons name="cloud-offline-outline" size={rw(44)} color={colors.grey100} />
          <CustomText size="sm" color="grey100" align="center">No se pudo cargar la información</CustomText>
          <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()} activeOpacity={0.8}>
            <CustomText size="sm" weight="semibold" color="white100">Reintentar</CustomText>
          </TouchableOpacity>
        </View>
      ) : filtered.length === 0 ? (
        <AppEmptyData message="No se encontraron clientes" />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.list, { maxWidth: maxW, alignSelf: 'center', width: '100%' }]}
        >
          {tab === 'active'
            ? filtered.map((plan) => (
                <ActivePlanCard
                  key={plan.id}
                  plan={plan}
                  onViewPhoto={() => setPhotoUri(plan.paymentPhoto)}
                  onDeactivate={() => setConfirmModal({
                    title: 'Desactivar plan',
                    message: `¿Desactivar el plan de ${plan.user.name} ${plan.user.lastname}? Se pasará a estado pendiente.`,
                    confirmLabel: 'Desactivar',
                    color: colors.red300,
                    action: () => updatePlanMutation.mutate({ id: plan.id, data: { status: 'I' } }),
                  })}
                  onChangePlan={() => setChangePlanTarget(plan)}
                  onEditUser={() => setEditUserTarget(plan)}
                  onDelete={() => setConfirmModal({
                    title: 'Eliminar membresía',
                    message: `Se eliminará la membresía de ${plan.user.name} ${plan.user.lastname} junto con sus clases agendadas. Esta acción no se puede deshacer.`,
                    confirmLabel: 'Eliminar',
                    color: colors.red300,
                    action: () => deletePlanMutation.mutate(plan.id),
                  })}
                />
              ))
            : filtered.map((plan) => (
                <PendingPlanCard
                  key={plan.id}
                  plan={plan}
                  onActivate={() => setConfirmModal({
                    title: 'Activar plan',
                    message: `¿Activar el plan de ${plan.user.name} ${plan.user.lastname}?`,
                    confirmLabel: 'Activar',
                    color: colors.green200,
                    action: () => updatePlanMutation.mutate({ id: plan.id, data: { status: 'A' } }),
                  })}
                  onViewPhoto={() => setPhotoUri(plan.paymentPhoto)}
                  onEditUser={() => setEditUserTarget(plan)}
                  onDelete={() => setConfirmModal({
                    title: 'Eliminar membresía',
                    message: `Se eliminará la membresía de ${plan.user.name} ${plan.user.lastname}. Esta acción no se puede deshacer.`,
                    confirmLabel: 'Eliminar',
                    color: colors.red300,
                    action: () => deletePlanMutation.mutate(plan.id),
                  })}
                />
              ))
          }
          <View style={{ height: rh(24) }} />
        </ScrollView>
      )}

      {/* Modals */}
      <ConfirmModal
        visible={!!confirmModal}
        title={confirmModal?.title ?? ''}
        message={confirmModal?.message ?? ''}
        confirmLabel={confirmModal?.confirmLabel ?? ''}
        confirmColor={confirmModal?.color ?? colors.grey200}
        onConfirm={() => confirmModal?.action()}
        onDismiss={() => setConfirmModal(null)}
        loading={updatePlanMutation.isPending}
      />

      <ChangePlanModal
        visible={!!changePlanTarget}
        plans={availablePlans}
        currentPlanId={changePlanTarget?.plan.id ?? ''}
        onConfirm={(planId) =>
          updatePlanMutation.mutate({
            id: changePlanTarget!.id,
            data: { planId },
          })
        }
        onClose={() => setChangePlanTarget(null)}
        loading={updatePlanMutation.isPending}
      />

      {!!photoUri && <PhotoModal uri={photoUri} onClose={() => setPhotoUri(null)} />}

      <EditUserModal
        visible={!!editUserTarget}
        plan={editUserTarget}
        onClose={() => setEditUserTarget(null)}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ['adminPlans'] })}
      />

    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white100 },
  errorContainer: {
    flex: 1, justifyContent: 'center', alignItems: 'center', gap: rh(12),
    paddingHorizontal: rw(32),
  },
  retryBtn: {
    backgroundColor: colors.grey200,
    paddingHorizontal: rw(32), paddingVertical: rh(12),
    borderRadius: borderRadius.lg, marginTop: rh(4),
  },

  header: {
    backgroundColor: colors.black200,
    paddingHorizontal: rw(20), paddingBottom: rh(24), gap: rh(14),
  },
  headerStats: { flexDirection: 'row', gap: rw(8) },
  statPill: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: rw(12), paddingVertical: rh(6),
    borderRadius: borderRadius.full,
  },
  statDot: { width: rw(7), height: rw(7), borderRadius: rw(4) },

  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1, borderBottomColor: colors.grey50,
    backgroundColor: colors.white,
  },
  tabBtn: { flex: 1, paddingVertical: rh(14), alignItems: 'center' },
  tabActive: { borderBottomWidth: 2.5, borderBottomColor: colors.grey200 },

  list: { padding: rw(16), gap: rh(12) },
});

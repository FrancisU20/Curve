import React, { useState } from 'react';
import {
  View, ScrollView, StyleSheet,
  TouchableOpacity, Modal, Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { AppEmptyData } from '@/components/common/AppEmptyData';
import { AppLoading } from '@/components/common/AppLoading';
import { CustomTextField } from '@/components/common/CustomTextField';
import { ColorPickerField } from '@/components/common/ColorPickerField';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { branchService } from '@/services/branch.service';
import { exerciseTypeService } from '@/services/exerciseType.service';
import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';
import type { Branch, ExerciseType, BranchExerciseType } from '@/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function ColorSwatch({ color }: { color: string | null }) {
  return (
    <View style={[cs.swatch, { backgroundColor: color ?? colors.grey50 }]}>
      {!color && <Ionicons name="color-palette-outline" size={rw(12)} color={colors.grey100} />}
    </View>
  );
}

const cs = StyleSheet.create({
  swatch: {
    width: rw(22), height: rw(22), borderRadius: rw(6),
    borderWidth: 1, borderColor: colors.grey150,
    justifyContent: 'center', alignItems: 'center',
    overflow: 'hidden',
  },
});

// ─── Branch form modal (crear/editar + tipos que ofrece) ─────────────────────

function BranchFormModal({ branch, onClose }: { branch: Branch | 'new' | null; onClose: () => void }) {
  const { show } = useSnackBar();
  const queryClient = useQueryClient();
  const isNew = branch === 'new';
  const editing = branch && branch !== 'new' ? branch : null;

  const [name, setName]   = useState(editing?.name ?? '');
  const [color, setColor] = useState(editing?.color ?? '');

  React.useEffect(() => {
    setName(editing?.name ?? '');
    setColor(editing?.color ?? '');
  }, [branch]);

  const { data: allTypes = [] } = useQuery({
    queryKey: ['exerciseTypes'],
    queryFn: exerciseTypeService.getAll,
    staleTime: 60000,
  });

  const { data: branchTypes = [], isLoading: typesLoading } = useQuery({
    queryKey: ['branchExerciseTypes', editing?.id],
    queryFn: () => branchService.getExerciseTypes(editing!.id),
    enabled: !!editing,
  });
  const enabledIds = new Set(branchTypes.map((bt: BranchExerciseType) => bt.exerciseType.id));

  const saveMutation = useMutation({
    mutationFn: () => {
      const color_ = HEX_RE.test(color) ? color : undefined;
      return isNew
        ? branchService.create({ name, color: color_ })
        : branchService.update(editing!.id, { name, color: color_ });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branches'] });
      show(isNew ? 'Sucursal creada' : 'Sucursal actualizada', 'success');
      onClose();
    },
    onError: (e: Error) => show(e.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => branchService.delete(editing!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branches'] });
      show('Sucursal eliminada', 'success');
      onClose();
    },
    onError: (e: Error) => show(e.message, 'error'),
  });

  const toggleType = useMutation({
    mutationFn: (typeId: string) =>
      enabledIds.has(typeId)
        ? branchService.disableExerciseType(editing!.id, typeId)
        : branchService.enableExerciseType(editing!.id, typeId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['branchExerciseTypes', editing?.id] }),
    onError: (e: Error) => show(e.message, 'error'),
  });

  if (!branch) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={fm.overlay} onPress={onClose}>
        <Pressable style={fm.sheet} onPress={() => {}}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={fm.handle} />
            <CustomText size="lg" weight="bold" color="black100">
              {isNew ? 'Nueva sucursal' : 'Editar sucursal'}
            </CustomText>

            <View style={{ gap: rh(10), marginTop: rh(12) }}>
              <CustomTextField label="Nombre" value={name} onChangeText={setName} />
              <ColorPickerField
                label="Color"
                value={HEX_RE.test(color) ? color : null}
                onChange={(hex) => setColor(hex ?? '')}
                fallbackLabel="Usar color del tenant"
              />
            </View>

            {editing && (
              <View style={{ marginTop: rh(18), gap: rh(8) }}>
                <CustomText size="sm" weight="semibold" color="black100">
                  Tipos de ejercicio que ofrece
                </CustomText>
                {typesLoading ? (
                  <AppLoading />
                ) : allTypes.length === 0 ? (
                  <CustomText size="xs" color="grey100">
                    No hay tipos de ejercicio creados todavía.
                  </CustomText>
                ) : (
                  allTypes.map((t: ExerciseType) => {
                    const enabled = enabledIds.has(t.id);
                    return (
                      <TouchableOpacity
                        key={t.id}
                        style={fm.typeRow}
                        onPress={() => toggleType.mutate(t.id)}
                        disabled={toggleType.isPending}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={enabled ? 'checkbox' : 'square-outline'}
                          size={rw(20)}
                          color={enabled ? colors.grey200 : colors.grey100}
                        />
                        <ColorSwatch color={t.color} />
                        <CustomText size="sm" color="black100" style={{ flex: 1 }}>{t.name}</CustomText>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            )}

            <View style={fm.actions}>
              <TouchableOpacity style={fm.btnCancel} onPress={onClose} activeOpacity={0.8}>
                <CustomText size="sm" weight="semibold" color="grey200">Cancelar</CustomText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[fm.btnSave, saveMutation.isPending && { opacity: 0.6 }]}
                onPress={() => saveMutation.mutate()}
                disabled={saveMutation.isPending || !name.trim()}
                activeOpacity={0.85}
              >
                <CustomText size="sm" weight="bold" color="white100">
                  {saveMutation.isPending ? 'Guardando...' : 'Guardar'}
                </CustomText>
              </TouchableOpacity>
            </View>

            {editing && (
              <TouchableOpacity
                style={fm.btnDelete}
                onPress={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
                activeOpacity={0.8}
              >
                <Ionicons name="trash-outline" size={rw(14)} color={colors.red300} />
                <CustomText size="xs" weight="semibold" color="red300">Eliminar sucursal</CustomText>
              </TouchableOpacity>
            )}
            <View style={{ height: rh(24) }} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const fm = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.white100, borderTopLeftRadius: rw(24), borderTopRightRadius: rw(24),
    padding: rw(20), paddingBottom: rh(20), maxHeight: '88%',
  },
  handle: { width: rw(40), height: 4, backgroundColor: colors.grey150, borderRadius: 2, alignSelf: 'center', marginBottom: rh(12) },
  typeRow: {
    flexDirection: 'row', alignItems: 'center', gap: rw(10),
    paddingVertical: rh(10), paddingHorizontal: rw(10),
    borderRadius: borderRadius.lg, borderWidth: 1, borderColor: colors.grey50,
  },
  actions: { flexDirection: 'row', gap: rw(10), marginTop: rh(18) },
  btnCancel: {
    flex: 1, borderWidth: 1.5, borderColor: colors.grey150,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  btnSave: {
    flex: 1.6, backgroundColor: colors.grey200,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  btnDelete: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rw(6),
    marginTop: rh(12), paddingVertical: rh(10),
    borderWidth: 1, borderColor: colors.red300 + '40', borderRadius: borderRadius.lg,
    backgroundColor: colors.red300 + '08',
  },
});

// ─── Exercise type form modal ──────────────────────────────────────────────────

function ExerciseTypeFormModal({ item, onClose }: { item: ExerciseType | 'new' | null; onClose: () => void }) {
  const { show } = useSnackBar();
  const queryClient = useQueryClient();
  const isNew = item === 'new';
  const editing = item && item !== 'new' ? item : null;

  const [code, setCode]   = useState(editing?.code ?? '');
  const [name, setName]   = useState(editing?.name ?? '');
  const [color, setColor] = useState(editing?.color ?? '');

  React.useEffect(() => {
    setCode(editing?.code ?? '');
    setName(editing?.name ?? '');
    setColor(editing?.color ?? '');
  }, [item]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const color_ = HEX_RE.test(color) ? color : undefined;
      return isNew
        ? exerciseTypeService.create({ code, name, color: color_ })
        : exerciseTypeService.update(editing!.id, { code, name, color: color_ });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exerciseTypes'] });
      show(isNew ? 'Tipo de ejercicio creado' : 'Tipo de ejercicio actualizado', 'success');
      onClose();
    },
    onError: (e: Error) => show(e.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => exerciseTypeService.delete(editing!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exerciseTypes'] });
      show('Tipo de ejercicio eliminado', 'success');
      onClose();
    },
    onError: (e: Error) => show(e.message, 'error'),
  });

  if (!item) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={fm.overlay} onPress={onClose}>
        <Pressable style={fm.sheet} onPress={() => {}}>
          <View style={fm.handle} />
          <CustomText size="lg" weight="bold" color="black100">
            {isNew ? 'Nuevo tipo de ejercicio' : 'Editar tipo de ejercicio'}
          </CustomText>

          <View style={{ gap: rh(10), marginTop: rh(12) }}>
            <CustomTextField label="Nombre" value={name} onChangeText={setName} placeholder="Aqua Pilates" />
            <CustomTextField label="Código" value={code} onChangeText={setCode} placeholder="aqua" autoCapitalize="none" />
            <ColorPickerField
              label="Color"
              value={HEX_RE.test(color) ? color : null}
              onChange={(hex) => setColor(hex ?? '')}
              fallbackLabel="Usar color de la sucursal o del tenant"
            />
          </View>

          <View style={fm.actions}>
            <TouchableOpacity style={fm.btnCancel} onPress={onClose} activeOpacity={0.8}>
              <CustomText size="sm" weight="semibold" color="grey200">Cancelar</CustomText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[fm.btnSave, saveMutation.isPending && { opacity: 0.6 }]}
              onPress={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !name.trim() || !code.trim()}
              activeOpacity={0.85}
            >
              <CustomText size="sm" weight="bold" color="white100">
                {saveMutation.isPending ? 'Guardando...' : 'Guardar'}
              </CustomText>
            </TouchableOpacity>
          </View>

          {editing && (
            <TouchableOpacity
              style={fm.btnDelete}
              onPress={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
              activeOpacity={0.8}
            >
              <Ionicons name="trash-outline" size={rw(14)} color={colors.red300} />
              <CustomText size="xs" weight="semibold" color="red300">Eliminar tipo de ejercicio</CustomText>
            </TouchableOpacity>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── CatalogCard ────────────────────────────────────────────────────────────

function CatalogCard({ icon, color, title, subtitle, onPress, style }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  color: string | null;
  title: string;
  subtitle?: string;
  onPress: () => void;
  style?: object;
}) {
  const tint = color ?? colors.grey100;
  return (
    <TouchableOpacity style={[cc.card, style]} onPress={onPress} activeOpacity={0.8}>
      <View style={cc.topRow}>
        <View style={[cc.avatar, { backgroundColor: tint + '18' }]}>
          <Ionicons name={icon} size={rw(20)} color={tint} />
        </View>
        <View style={{ flex: 1, gap: rh(2) }}>
          <CustomText size="sm" weight="bold" color="black100" numberOfLines={1}>{title}</CustomText>
          {!!subtitle && <CustomText size="xs" color="grey100" numberOfLines={1}>{subtitle}</CustomText>}
        </View>
      </View>

      <View style={cc.divider} />

      <View style={cc.bottomRow}>
        <View style={[cc.colorDot, { backgroundColor: color ?? colors.grey150 }]} />
        <CustomText size="xs" color="grey100" style={{ flex: 1 }}>
          {color ? color.toUpperCase() : 'Color del tenant'}
        </CustomText>
        <View style={cc.chevronBtn}>
          <Ionicons name="chevron-forward" size={rw(16)} color={colors.black200} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const cc = StyleSheet.create({
  card: {
    backgroundColor: colors.white100,
    borderRadius: borderRadius.xl,
    padding: rw(14),
    gap: rh(10),
    elevation: 2, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: rw(12) },
  avatar: {
    width: rw(44), height: rw(44), borderRadius: rw(22),
    justifyContent: 'center', alignItems: 'center',
  },
  divider: { height: 1, backgroundColor: colors.grey50 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: rw(8) },
  colorDot: { width: rw(12), height: rw(12), borderRadius: rw(6), borderWidth: 1, borderColor: colors.grey150 },
  chevronBtn: {
    width: rw(28), height: rw(28), borderRadius: rw(14),
    backgroundColor: colors.grey50,
    justifyContent: 'center', alignItems: 'center',
  },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

type Tab = 'branches' | 'types';

export default function AdminCatalogPage() {
  const insets    = useSafeAreaInsets();
  const { width } = useResponsive();
  const maxW      = Math.min(width, 1600);

  const [tab, setTab] = useState<Tab>('branches');
  const [branchTarget, setBranchTarget]         = useState<Branch | 'new' | null>(null);
  const [exerciseTypeTarget, setExerciseTypeTarget] = useState<ExerciseType | 'new' | null>(null);

  const { data: branches = [], isLoading: branchesLoading } = useQuery({
    queryKey: ['branches'],
    queryFn: branchService.getAll,
  });

  const { data: exerciseTypes = [], isLoading: typesLoading } = useQuery({
    queryKey: ['exerciseTypes'],
    queryFn: exerciseTypeService.getAll,
  });

  const count = tab === 'branches' ? branches.length : exerciseTypes.length;

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>
      <View style={[styles.header, { paddingTop: insets.top + rh(20) }]}>
        <View style={{ gap: rh(4) }}>
          <CustomText size="xs" style={{ color: colors.grey150, letterSpacing: 0.5 }}>
            Panel de administración
          </CustomText>
          <CustomText size="xl" weight="bold" style={{ color: colors.white100 }}>
            Catálogo
          </CustomText>
        </View>
        {count > 0 && (
          <View style={styles.totalPill}>
            <Ionicons name={tab === 'branches' ? 'business' : 'body'} size={rw(14)} color={colors.white100} />
            <CustomText size="sm" weight="semibold" style={{ color: colors.white100 }}>
              {count} {tab === 'branches' ? (count === 1 ? 'sucursal' : 'sucursales') : (count === 1 ? 'tipo' : 'tipos')}
            </CustomText>
          </View>
        )}
      </View>

      <View style={styles.tabsWrap}>
        {(['branches', 'types'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tabBtn, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
            activeOpacity={0.8}
          >
            <Ionicons
              name={t === 'branches' ? 'business-outline' : 'body-outline'}
              size={rw(15)}
              color={tab === t ? colors.grey200 : colors.grey100}
            />
            <CustomText size="sm" weight={tab === t ? 'semibold' : 'normal'} color={tab === t ? 'grey200' : 'grey100'}>
              {t === 'branches' ? 'Sucursales' : 'Tipos de ejercicio'}
            </CustomText>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, { maxWidth: maxW, alignSelf: 'center', width: '100%' }]}
      >
        {tab === 'branches' ? (
          branchesLoading ? (
            <AppLoading />
          ) : branches.length === 0 ? (
            <AppEmptyData message="No hay sucursales todavía" />
          ) : (
            <View style={styles.grid}>
              {branches.map((b) => (
                <CatalogCard
                  key={b.id}
                  icon="business-outline"
                  color={b.color}
                  title={b.name}
                  onPress={() => setBranchTarget(b)}
                  style={styles.gridCard}
                />
              ))}
            </View>
          )
        ) : typesLoading ? (
          <AppLoading />
        ) : exerciseTypes.length === 0 ? (
          <AppEmptyData message="No hay tipos de ejercicio todavía" />
        ) : (
          <View style={styles.grid}>
            {exerciseTypes.map((t) => (
              <CatalogCard
                key={t.id}
                icon="body-outline"
                color={t.color}
                title={t.name}
                subtitle={t.code}
                onPress={() => setExerciseTypeTarget(t)}
                style={styles.gridCard}
              />
            ))}
          </View>
        )}
        <View style={{ height: rh(80) }} />
      </ScrollView>

      <TouchableOpacity
        style={styles.fab}
        onPress={() => (tab === 'branches' ? setBranchTarget('new') : setExerciseTypeTarget('new'))}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={rw(20)} color={colors.white100} />
        <CustomText size="sm" weight="bold" style={{ color: colors.white100 }}>
          {tab === 'branches' ? 'Nueva sucursal' : 'Nuevo tipo'}
        </CustomText>
      </TouchableOpacity>

      <BranchFormModal branch={branchTarget} onClose={() => setBranchTarget(null)} />
      <ExerciseTypeFormModal item={exerciseTypeTarget} onClose={() => setExerciseTypeTarget(null)} />
    </View>
  );
}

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
  tabsWrap: {
    flexDirection: 'row', backgroundColor: colors.grey50,
    borderRadius: borderRadius.full, padding: rw(4),
    marginHorizontal: rw(16), marginTop: rh(16),
  },
  tabBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rw(6),
    paddingVertical: rh(10), borderRadius: borderRadius.full,
  },
  tabActive: {
    backgroundColor: colors.white100,
    elevation: 2, shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4,
  },
  list: { padding: rw(16), gap: rh(10) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rw(12) },
  gridCard: { width: '31%', minWidth: rw(240), flexGrow: 1 },
  fab: {
    position: 'absolute', right: rw(20), bottom: rh(96),
    flexDirection: 'row', alignItems: 'center', gap: rw(8),
    paddingHorizontal: rw(18), height: rh(52), borderRadius: rw(26),
    backgroundColor: colors.grey200,
    elevation: 4, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 8,
  },
});

import React, { useState } from 'react';
import {
  View, ScrollView, StyleSheet,
  TouchableOpacity, Modal, Pressable, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { AppEmptyData } from '@/components/common/AppEmptyData';
import { AppLoading } from '@/components/common/AppLoading';
import { CustomTextField } from '@/components/common/CustomTextField';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { branchService } from '@/services/branch.service';
import { exerciseTypeService } from '@/services/exerciseType.service';
import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';
import type { Branch, ExerciseType, BranchExerciseType } from '@/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function ColorSwatch({ color }: { color: string | null }) {
  return (
    <View style={[cs.swatch, { backgroundColor: color ?? colors.beige100 }]}>
      {!color && <Ionicons name="color-palette-outline" size={rw(12)} color={colors.grey100} />}
    </View>
  );
}

// Swatch editable: en web abre el selector de color nativo del navegador
// superponiendo un <input type="color"> invisible sobre el cuadro visual.
function ColorPickerSwatch({ color, onChange }: { color: string | null; onChange: (hex: string) => void }) {
  return (
    <View style={cs.swatch}>
      <View style={[StyleSheet.absoluteFill, cs.swatchFill, { backgroundColor: color ?? colors.beige100 }]}>
        {!color && <Ionicons name="color-palette-outline" size={rw(12)} color={colors.grey100} />}
      </View>
      {Platform.OS === 'web' &&
        React.createElement('input', {
          type: 'color',
          value: color ?? '#A0917D',
          onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
          style: {
            position: 'absolute', inset: 0, width: '100%', height: '100%',
            opacity: 0, cursor: 'pointer', border: 'none', padding: 0, margin: 0,
          },
        })}
    </View>
  );
}
const cs = StyleSheet.create({
  swatch: {
    width: rw(22), height: rw(22), borderRadius: rw(6),
    borderWidth: 1, borderColor: colors.beige200,
    justifyContent: 'center', alignItems: 'center',
    overflow: 'hidden',
  },
  swatchFill: {
    justifyContent: 'center', alignItems: 'center',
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
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: rw(10) }}>
                <View style={{ flex: 1 }}>
                  <CustomTextField
                    label="Color (hex, opcional)"
                    value={color}
                    onChangeText={setColor}
                    placeholder="#A0917D"
                  />
                </View>
                <View style={{ marginBottom: rh(10) }}>
                  <ColorPickerSwatch color={HEX_RE.test(color) ? color : null} onChange={setColor} />
                </View>
              </View>
              <CustomText size="xs" color="grey100">
                En blanco usa el color del tenant.
              </CustomText>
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
                          color={enabled ? colors.brown200 : colors.grey100}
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
                <CustomText size="sm" weight="semibold" color="brown200">Cancelar</CustomText>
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
  handle: { width: rw(40), height: 4, backgroundColor: colors.beige200, borderRadius: 2, alignSelf: 'center', marginBottom: rh(12) },
  typeRow: {
    flexDirection: 'row', alignItems: 'center', gap: rw(10),
    paddingVertical: rh(10), paddingHorizontal: rw(10),
    borderRadius: borderRadius.lg, borderWidth: 1, borderColor: colors.beige100,
  },
  actions: { flexDirection: 'row', gap: rw(10), marginTop: rh(18) },
  btnCancel: {
    flex: 1, borderWidth: 1.5, borderColor: colors.beige200,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
  btnSave: {
    flex: 1.6, backgroundColor: colors.brown200,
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
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: rw(10) }}>
              <View style={{ flex: 1 }}>
                <CustomTextField
                  label="Color (hex, opcional)"
                  value={color}
                  onChangeText={setColor}
                  placeholder="#475DA5"
                />
              </View>
              <View style={{ marginBottom: rh(10) }}>
                <ColorPickerSwatch color={HEX_RE.test(color) ? color : null} onChange={setColor} />
              </View>
            </View>
            <CustomText size="xs" color="grey100">
              En blanco usa el color de la sucursal o del tenant.
            </CustomText>
          </View>

          <View style={fm.actions}>
            <TouchableOpacity style={fm.btnCancel} onPress={onClose} activeOpacity={0.8}>
              <CustomText size="sm" weight="semibold" color="brown200">Cancelar</CustomText>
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

// ─── Screen ───────────────────────────────────────────────────────────────────

type Tab = 'branches' | 'types';

export default function AdminCatalogPage() {
  const insets    = useSafeAreaInsets();
  const { width } = useResponsive();
  const maxW      = Math.min(width, 780);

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

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>
      <View style={[styles.header, { paddingTop: insets.top + rh(20) }]}>
        <CustomText size="xs" style={{ color: colors.beige200, letterSpacing: 0.5 }}>
          Panel de administración
        </CustomText>
        <CustomText size="xl" weight="bold" style={{ color: colors.white100 }}>
          Catálogo
        </CustomText>
      </View>

      <View style={styles.tabs}>
        {(['branches', 'types'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tabBtn, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
            activeOpacity={0.8}
          >
            <CustomText size="sm" weight={tab === t ? 'semibold' : 'normal'} color={tab === t ? 'brown200' : 'grey100'}>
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
            branches.map((b) => (
              <TouchableOpacity key={b.id} style={styles.card} onPress={() => setBranchTarget(b)} activeOpacity={0.8}>
                <ColorSwatch color={b.color} />
                <CustomText size="sm" weight="semibold" color="black100" style={{ flex: 1 }}>{b.name}</CustomText>
                <Ionicons name="chevron-forward" size={rw(16)} color={colors.beige200} />
              </TouchableOpacity>
            ))
          )
        ) : typesLoading ? (
          <AppLoading />
        ) : exerciseTypes.length === 0 ? (
          <AppEmptyData message="No hay tipos de ejercicio todavía" />
        ) : (
          exerciseTypes.map((t) => (
            <TouchableOpacity key={t.id} style={styles.card} onPress={() => setExerciseTypeTarget(t)} activeOpacity={0.8}>
              <ColorSwatch color={t.color} />
              <View style={{ flex: 1 }}>
                <CustomText size="sm" weight="semibold" color="black100">{t.name}</CustomText>
                <CustomText size="xs" color="grey100">{t.code}</CustomText>
              </View>
              <Ionicons name="chevron-forward" size={rw(16)} color={colors.beige200} />
            </TouchableOpacity>
          ))
        )}
        <View style={{ height: rh(80) }} />
      </ScrollView>

      <TouchableOpacity
        style={styles.fab}
        onPress={() => (tab === 'branches' ? setBranchTarget('new') : setExerciseTypeTarget('new'))}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={rw(24)} color={colors.white100} />
      </TouchableOpacity>

      <BranchFormModal branch={branchTarget} onClose={() => setBranchTarget(null)} />
      <ExerciseTypeFormModal item={exerciseTypeTarget} onClose={() => setExerciseTypeTarget(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white100 },
  header: {
    backgroundColor: colors.brown400,
    paddingHorizontal: rw(20), paddingBottom: rh(24), gap: rh(4),
  },
  tabs: {
    flexDirection: 'row', backgroundColor: colors.white,
    borderBottomWidth: 1, borderBottomColor: colors.beige100,
  },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: rh(14) },
  tabActive: { borderBottomWidth: 2, borderBottomColor: colors.brown200 },
  list: { padding: rw(16), gap: rh(10) },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: rw(12),
    backgroundColor: colors.white100,
    borderRadius: borderRadius.xl,
    padding: rw(14),
    elevation: 2, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8,
  },
  fab: {
    position: 'absolute', right: rw(20), bottom: rh(96),
    width: rw(52), height: rw(52), borderRadius: rw(26),
    backgroundColor: colors.brown200,
    justifyContent: 'center', alignItems: 'center',
    elevation: 4, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 8,
  },
});

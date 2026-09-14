import React, { useRef, useState } from 'react';
import {
  View, TouchableOpacity, Modal, Pressable, PanResponder, StyleSheet,
  type GestureResponderEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from './CustomText';
import { borderRadius, colors, rh, rw } from '@/theme';

// ─── Color math (HSV, no external deps) ────────────────────────────────────

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60)       { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else              { r = c; g = 0; b = x; }
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { h: 28, s: 0.25, v: 0.63 };
  const int = parseInt(m[1], 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

const PRESET_COLORS = [
  '#A0917D', '#7C9473', '#5B7C99', '#C97B63', '#B8860B', '#8E7CC3',
  '#4A7C7C', '#C2555A', '#6B8E4E', '#475DA5', '#D4A574', '#9B6B9E',
  '#5C8374', '#B5495B', '#547C9F', '#8C6D4F', '#6FA8A0', '#A85751',
];

const SQUARE_SIZE = rw(260);
const HUE_HEIGHT  = rh(24);
const HUE_COLORS  = ['#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF', '#FF0000'] as const;
const HUE_LOCATIONS = [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1] as const;

// ─── Component ──────────────────────────────────────────────────────────────
// Selector visual de color (cuadro saturación/brillo + tira de matiz + swatches
// sugeridos), sin hexadecimal como entrada principal — funciona igual en web
// y en móvil vía el Responder System de RN (measure() + pageX/pageY en lugar
// de locationX/Y, que react-native-web no soporta de forma confiable).

interface Props {
  label: string;
  value: string | null;
  onChange: (hex: string | null) => void;
  fallbackLabel?: string;
}

export function ColorPickerField({ label, value, onChange, fallbackLabel = 'Usar color predeterminado' }: Props) {
  const [open, setOpen] = useState(false);
  const [hue, setHue]   = useState(28);
  const [sat, setSat]   = useState(0.25);
  const [val, setVal]   = useState(0.63);

  const draftHex = hsvToHex(hue, sat, val);
  const pureHueHex = hsvToHex(hue, 1, 1);

  const openPicker = () => {
    const hsv = value ? hexToHsv(value) : hexToHsv('#A0917D');
    setHue(hsv.h); setSat(hsv.s); setVal(hsv.v);
    setOpen(true);
  };

  // locationX/Y son relativos al propio View (RN y react-native-web las
  // recalculan en cada evento a partir del target real) — evita el registro
  // manual con measure()+pageX/Y, cuyo callback asíncrono llega demasiado
  // tarde para el primer onPanResponderMove y deja el thumb "pegado".
  const updateFromSquare = (evt: GestureResponderEvent) => {
    const { locationX, locationY } = evt.nativeEvent;
    const x = clamp(locationX, 0, SQUARE_SIZE);
    const y = clamp(locationY, 0, SQUARE_SIZE);
    setSat(x / SQUARE_SIZE);
    setVal(1 - y / SQUARE_SIZE);
  };
  const squarePan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: updateFromSquare,
    onPanResponderMove: updateFromSquare,
  })).current;

  const updateFromHue = (evt: GestureResponderEvent) => {
    const x = clamp(evt.nativeEvent.locationX, 0, SQUARE_SIZE);
    setHue((x / SQUARE_SIZE) * 360);
  };
  const huePan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: updateFromHue,
    onPanResponderMove: updateFromHue,
  })).current;

  const selectPreset = (hex: string) => {
    const hsv = hexToHsv(hex);
    setHue(hsv.h); setSat(hsv.s); setVal(hsv.v);
  };

  return (
    <View style={{ gap: rh(8) }}>
      <CustomText size="xs" weight="semibold" color="brand200">{label}</CustomText>
      <TouchableOpacity style={cp.trigger} onPress={openPicker} activeOpacity={0.8}>
        {value ? (
          <View style={[cp.triggerSwatch, { backgroundColor: value }]} />
        ) : (
          <View style={cp.triggerSwatchEmpty}>
            <Ionicons name="color-palette-outline" size={rw(16)} color={colors.grey100} />
          </View>
        )}
        <CustomText size="sm" color={value ? 'black100' : 'grey100'} style={{ flex: 1 }}>
          {value ? 'Color personalizado' : fallbackLabel}
        </CustomText>
        <Ionicons name="chevron-forward" size={rw(16)} color={colors.beige200} />
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={cp.overlay} onPress={() => setOpen(false)}>
          <Pressable style={cp.sheet} onPress={() => {}}>
            <View style={cp.handle} />
            <View style={cp.header}>
              <CustomText size="lg" weight="bold" color="black100">Elegir color</CustomText>
              <View style={cp.headerRight}>
                <View style={[cp.previewCircle, { backgroundColor: draftHex }]} />
                <TouchableOpacity style={cp.closeBtn} onPress={() => setOpen(false)} activeOpacity={0.7}>
                  <Ionicons name="close" size={rw(18)} color={colors.grey100} />
                </TouchableOpacity>
              </View>
            </View>

            <View
              style={[cp.square, { width: SQUARE_SIZE, height: SQUARE_SIZE }]}
              {...squarePan.panHandlers}
            >
              <LinearGradient
                colors={['#fff', pureHueHex]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
              <LinearGradient
                colors={['rgba(0,0,0,0)', '#000']}
                start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View
                pointerEvents="none"
                style={[cp.thumb, { left: sat * SQUARE_SIZE - rw(9), top: (1 - val) * SQUARE_SIZE - rw(9) }]}
              />
            </View>

            <View style={[cp.hueStrip, { height: HUE_HEIGHT }]} {...huePan.panHandlers}>
              <LinearGradient
                colors={HUE_COLORS}
                locations={HUE_LOCATIONS}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
              <View pointerEvents="none" style={[cp.hueThumb, { left: (hue / 360) * SQUARE_SIZE - rw(3) }]} />
            </View>

            <CustomText size="xs" weight="semibold" color="grey100" style={{ marginTop: rh(16) }}>
              Colores sugeridos
            </CustomText>
            <View style={cp.presetGrid}>
              {PRESET_COLORS.map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[cp.presetSwatch, { backgroundColor: c }, draftHex === c && cp.presetSwatchActive]}
                  onPress={() => selectPreset(c)}
                  activeOpacity={0.8}
                />
              ))}
            </View>

            <View style={cp.actions}>
              <TouchableOpacity
                style={cp.btnClear}
                onPress={() => { onChange(null); setOpen(false); }}
                activeOpacity={0.8}
              >
                <CustomText size="sm" weight="semibold" color="brand200" numberOfLines={1}>
                  {fallbackLabel}
                </CustomText>
              </TouchableOpacity>
              <TouchableOpacity
                style={cp.btnSave}
                onPress={() => { onChange(draftHex); setOpen(false); }}
                activeOpacity={0.85}
              >
                <CustomText size="sm" weight="bold" color="white100">Guardar</CustomText>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const cp = StyleSheet.create({
  trigger: {
    flexDirection: 'row', alignItems: 'center', gap: rw(12),
    borderWidth: 1, borderColor: colors.beige200, borderRadius: borderRadius.lg,
    paddingHorizontal: rw(14), paddingVertical: rh(12),
  },
  triggerSwatch: {
    width: rw(28), height: rw(28), borderRadius: rw(14),
    borderWidth: 1, borderColor: colors.beige200,
  },
  triggerSwatchEmpty: {
    width: rw(28), height: rw(28), borderRadius: rw(14),
    borderWidth: 1, borderColor: colors.beige200, backgroundColor: colors.beige100,
    justifyContent: 'center', alignItems: 'center',
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.white100, borderTopLeftRadius: rw(24), borderTopRightRadius: rw(24),
    padding: rw(20), paddingBottom: rh(24), alignItems: 'center',
  },
  handle: { width: rw(40), height: 4, backgroundColor: colors.beige200, borderRadius: 2, marginBottom: rh(12) },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    width: '100%', marginBottom: rh(16),
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: rw(10) },
  previewCircle: {
    width: rw(36), height: rw(36), borderRadius: rw(18),
    borderWidth: 2, borderColor: colors.beige100,
  },
  closeBtn: {
    width: rw(32), height: rw(32), borderRadius: rw(16),
    backgroundColor: colors.beige100,
    justifyContent: 'center', alignItems: 'center',
  },
  square: { borderRadius: borderRadius.lg, overflow: 'hidden' },
  thumb: {
    position: 'absolute', width: rw(18), height: rw(18), borderRadius: rw(9),
    borderWidth: 2.5, borderColor: colors.white100,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.4, shadowRadius: 2, elevation: 3,
  },
  hueStrip: { width: SQUARE_SIZE, borderRadius: borderRadius.full, overflow: 'hidden', marginTop: rh(12) },
  hueThumb: {
    position: 'absolute', top: -2, width: rw(6), height: HUE_HEIGHT + 4, borderRadius: rw(3),
    backgroundColor: colors.white100, borderWidth: 1.5, borderColor: colors.beige200,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.3, shadowRadius: 2, elevation: 3,
  },
  presetGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: rw(10),
    width: SQUARE_SIZE, marginTop: rh(8),
  },
  presetSwatch: {
    width: rw(28), height: rw(28), borderRadius: rw(14),
    borderWidth: 1, borderColor: colors.beige200,
  },
  presetSwatchActive: { borderWidth: 2.5, borderColor: colors.brand200 },
  actions: { flexDirection: 'row', gap: rw(10), marginTop: rh(20), width: SQUARE_SIZE },
  btnClear: {
    flex: 1, borderWidth: 1.5, borderColor: colors.beige200,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center', justifyContent: 'center',
  },
  btnSave: {
    flex: 1, backgroundColor: colors.brand200,
    borderRadius: borderRadius.lg, paddingVertical: rh(13), alignItems: 'center',
  },
});

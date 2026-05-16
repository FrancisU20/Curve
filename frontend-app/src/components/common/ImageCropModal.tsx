import React, { useRef, useState, useEffect } from 'react';
import {
  Modal,
  View,
  Image,
  Animated,
  PanResponder,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Platform,
  ActivityIndicator,
} from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { Ionicons } from '@expo/vector-icons';
import { colors, rw, rh } from '@/theme';
import { CustomText } from './CustomText';

const SCREEN = Dimensions.get('window');
const FRAME_MAX = Math.min(SCREEN.width * 0.88, 380);

interface Props {
  visible:      boolean;
  imageUri:     string;
  /** Dimensiones reales de la imagen — elimina el delay de Image.getSize */
  imageWidth?:  number;
  imageHeight?: number;
  /** [1,1] = cuadrado fijo. undefined = libre (4:3). */
  aspect?:      [number, number];
  onCrop:       (uri: string) => void;
  onCancel:     () => void;
}

export function ImageCropModal({ visible, imageUri, imageWidth, imageHeight, aspect, onCrop, onCancel }: Props) {
  const frameW = FRAME_MAX;
  const frameH = aspect ? Math.round(FRAME_MAX * aspect[1] / aspect[0]) : Math.round(FRAME_MAX * 3 / 4);

  // --- refs (never stale in PanResponder) ---
  const imageSizeRef  = useRef<{ w: number; h: number } | null>(null);
  const scaleRef      = useRef(1);
  const panRef        = useRef({ x: 0, y: 0 });
  const dragStart     = useRef({ x: 0, y: 0 });

  // --- animated value for smooth drag ---
  const animPan = useRef(new Animated.ValueXY()).current;

  // --- render state ---
  const [imageSize,   setImageSize]   = useState<{ w: number; h: number } | null>(null);
  const [scale,       setScale]       = useState(1);
  const [confirming,  setConfirming]  = useState(false);

  // Keep ref in sync
  useEffect(() => { scaleRef.current = scale; }, [scale]);

  // Reset cuando abre el modal
  useEffect(() => {
    if (!visible || !imageUri) return;
    setConfirming(false);
    setImageSize(null);

    const resolve = (w: number, h: number) => {
      const minScale = Math.max(frameW / w, frameH / h);
      imageSizeRef.current = { w, h };
      scaleRef.current     = minScale;
      panRef.current       = { x: 0, y: 0 };
      animPan.setValue({ x: 0, y: 0 });
      setImageSize({ w, h });
      setScale(minScale);
    };

    // Si el caller ya sabe las dimensiones (viene del image picker) úsalas directo
    // y evita cualquier carga async — elimina el delay de apertura
    if (imageWidth && imageHeight) {
      resolve(imageWidth, imageHeight);
      return;
    }

    // Fallback: calcular dimensiones si no vienen como prop
    if (Platform.OS === 'web') {
      const img = new (window as any).Image() as HTMLImageElement;
      img.onload = () => resolve(img.naturalWidth, img.naturalHeight);
      img.src    = imageUri;
    } else {
      Image.getSize(imageUri, (w, h) => resolve(w, h));
    }
  }, [visible, imageUri, imageWidth, imageHeight]);

  // ---  clamp helper (reads refs, no stale closure) ---
  const clamp = (x: number, y: number, s: number) => {
    const sz = imageSizeRef.current;
    if (!sz) return { x, y };
    const maxX = Math.max(0, (sz.w * s - frameW) / 2);
    const maxY = Math.max(0, (sz.h * s - frameH) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  // --- PanResponder ---
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder:  () => true,
      onPanResponderGrant: () => {
        dragStart.current = { ...panRef.current };
      },
      onPanResponderMove: (_, g) => {
        const nx = dragStart.current.x + g.dx;
        const ny = dragStart.current.y + g.dy;
        panRef.current = { x: nx, y: ny };
        animPan.setValue({ x: nx, y: ny });
      },
      onPanResponderRelease: () => {
        const clamped = clamp(panRef.current.x, panRef.current.y, scaleRef.current);
        panRef.current = clamped;
        Animated.spring(animPan, {
          toValue: clamped,
          useNativeDriver: true,
          tension: 120,
          friction: 8,
        }).start();
      },
    })
  ).current;

  // --- Zoom ---
  const adjustScale = (delta: number) => {
    const sz = imageSizeRef.current;
    if (!sz) return;
    const minScale = Math.max(frameW / sz.w, frameH / sz.h);
    const next     = Math.max(minScale, Math.min(minScale * 5, scaleRef.current + delta * minScale));
    scaleRef.current = next;
    const clamped = clamp(panRef.current.x, panRef.current.y, next);
    panRef.current = clamped;
    animPan.setValue(clamped);
    setScale(next);
  };

  // Web: scroll wheel to zoom
  const handleWheel = Platform.OS === 'web'
    ? (e: any) => { e.preventDefault(); adjustScale(e.deltaY > 0 ? -0.1 : 0.1); }
    : undefined;

  // --- Confirm crop ---
  const handleConfirm = async () => {
    const sz = imageSizeRef.current;
    if (!sz) return;
    setConfirming(true);
    try {
      const s  = scaleRef.current;
      const px = panRef.current.x;
      const py = panRef.current.y;

      // Crop origin in original image pixels
      const originX = Math.max(0, Math.round(sz.w / 2 - frameW / (2 * s) - px / s));
      const originY = Math.max(0, Math.round(sz.h / 2 - frameH / (2 * s) - py / s));
      const cropW   = Math.min(Math.round(frameW / s), sz.w - originX);
      const cropH   = Math.min(Math.round(frameH / s), sz.h - originY);

      const result = await ImageManipulator.manipulateAsync(
        imageUri,
        [{ crop: { originX, originY, width: cropW, height: cropH } }],
        { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG },
      );
      onCrop(result.uri);
    } catch {
      onCancel();
    } finally {
      setConfirming(false);
    }
  };

  // --- Display dimensions ---
  const dispW = imageSize ? imageSize.w * scale : frameW;
  const dispH = imageSize ? imageSize.h * scale : frameH;

  // Side overlay widths
  const sideW  = Math.max(0, (SCREEN.width - frameW) / 2);
  const topH   = Math.max(0, (SCREEN.height - frameH) / 2 - rh(56));

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent>
      <View style={s.root}>

        {/* ── Header ── */}
        <View style={s.header}>
          <TouchableOpacity onPress={onCancel} style={s.hBtn} disabled={confirming}>
            <CustomText color="white100">Cancelar</CustomText>
          </TouchableOpacity>

          <CustomText weight="semibold" color="white100">
            {aspect?.[0] === 1 ? 'Foto de perfil' : 'Recortar imagen'}
          </CustomText>

          <TouchableOpacity onPress={handleConfirm} style={s.hBtn} disabled={confirming || !imageSize}>
            {confirming
              ? <ActivityIndicator color={colors.beige200} size="small" />
              : <CustomText color="beige200" weight="semibold">Listo</CustomText>}
          </TouchableOpacity>
        </View>

        {/* ── Canvas ── */}
        <View style={s.canvas}>
          {/* Top overlay */}
          <View style={[s.overlay, { width: SCREEN.width, height: topH }]} />

          {/* Middle row */}
          <View style={{ flexDirection: 'row', height: frameH }}>
            {/* Left overlay */}
            <View style={[s.overlay, { width: sideW, height: frameH }]} />

            {/* Crop frame */}
            <View
              style={[s.cropFrame, { width: frameW, height: frameH }]}
              {...panResponder.panHandlers}
              {...(Platform.OS === 'web' && handleWheel ? { onWheel: handleWheel } as any : {})}
            >
              {!imageSize && (
                <ActivityIndicator color={colors.beige200} style={StyleSheet.absoluteFill} />
              )}

              {imageSize && (
                <Animated.Image
                  source={{ uri: imageUri }}
                  style={{
                    width:    dispW,
                    height:   dispH,
                    position: 'absolute',
                    left:     (frameW - dispW) / 2,
                    top:      (frameH - dispH) / 2,
                    transform: [
                      { translateX: animPan.x },
                      { translateY: animPan.y },
                    ],
                  }}
                  resizeMode="cover"
                />
              )}

              {/* Grid lines */}
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={[s.gridLine, s.gridH, { top: '33.33%' }]} />
                <View style={[s.gridLine, s.gridH, { top: '66.67%' }]} />
                <View style={[s.gridLine, s.gridV, { left: '33.33%' }]} />
                <View style={[s.gridLine, s.gridV, { left: '66.67%' }]} />
              </View>

              {/* Corner brackets */}
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                {([
                  { top: 0,    left: 0,    borderTopWidth: 3,    borderLeftWidth: 3  },
                  { top: 0,    right: 0,   borderTopWidth: 3,    borderRightWidth: 3 },
                  { bottom: 0, left: 0,    borderBottomWidth: 3, borderLeftWidth: 3  },
                  { bottom: 0, right: 0,   borderBottomWidth: 3, borderRightWidth: 3 },
                ] as const).map((style, i) => (
                  <View key={i} style={[s.corner, style]} />
                ))}
              </View>

              {/* Frame border */}
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.frameBorder]} />
            </View>

            {/* Right overlay */}
            <View style={[s.overlay, { width: sideW, height: frameH }]} />
          </View>

          {/* Bottom overlay */}
          <View style={[s.overlay, { width: SCREEN.width, flex: 1 }]} />
        </View>

        {/* ── Zoom controls ── */}
        <View style={s.controls}>
          <TouchableOpacity onPress={() => adjustScale(-0.15)} style={s.zoomBtn}>
            <Ionicons name="remove" size={rw(22)} color={colors.white} />
          </TouchableOpacity>

          <CustomText color="white200" size="xs">
            {imageSize
              ? `${Math.round(scale / Math.max(frameW / imageSize.w, frameH / imageSize.h) * 100)}%`
              : '—'}
          </CustomText>

          <TouchableOpacity onPress={() => adjustScale(0.15)} style={s.zoomBtn}>
            <Ionicons name="add" size={rw(22)} color={colors.white} />
          </TouchableOpacity>
        </View>

      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root:      { flex: 1, backgroundColor: colors.black200 },
  header:    {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: rw(16), paddingTop: rh(52), paddingBottom: rh(12),
    backgroundColor: colors.black200,
  },
  hBtn:      { minWidth: rw(70) },
  canvas:    { flex: 1, alignItems: 'center' },
  overlay:   { backgroundColor: 'rgba(0,0,0,0.6)' },
  cropFrame: { overflow: 'hidden', backgroundColor: colors.black },
  frameBorder: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  gridLine:  { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.25)' },
  gridH:     { left: 0, right: 0, height: 1 },
  gridV:     { top: 0, bottom: 0, width: 1 },
  corner:    {
    position: 'absolute', width: rw(20), height: rw(20),
    borderColor: colors.white,
  },
  controls:  {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: rw(24), paddingVertical: rh(20), backgroundColor: colors.black200,
  },
  zoomBtn:   {
    width: rw(40), height: rw(40), borderRadius: rw(20),
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
});

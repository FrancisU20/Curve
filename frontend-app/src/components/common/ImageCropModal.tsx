import React, { useRef, useState, useEffect, useLayoutEffect } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, rw, rh } from '@/theme';
import { CustomText } from './CustomText';

const SCREEN = Dimensions.get('window');
const FRAME_MAX = Math.min(SCREEN.width * 0.88, 380);

interface Props {
  visible:      boolean;
  imageUri:     string;
  imageWidth?:  number;
  imageHeight?: number;
  aspect?:      [number, number];
  onCrop:       (uri: string) => void;
  onCancel:     () => void;
}

export function ImageCropModal({ visible, imageUri, imageWidth, imageHeight, aspect, onCrop, onCancel }: Props) {
  const frameW = FRAME_MAX;
  const frameH = aspect ? Math.round(FRAME_MAX * aspect[1] / aspect[0]) : Math.round(FRAME_MAX * 3 / 4);

  const [imageSize, setImageSize] = useState<{ w: number; h: number } | null>(null);
  const [scale,     setScale]     = useState(1);
  const [confirming, setConfirming] = useState(false);

  // All mutable state lives in refs to avoid re-renders during drag/zoom
  const imageSizeRef  = useRef<{ w: number; h: number } | null>(null);
  const scaleRef      = useRef(1);
  const panRef        = useRef({ x: 0, y: 0 });
  const containerRef  = useRef<any>(null);
  const displayImgRef = useRef<any>(null);
  const dragStartRef  = useRef({ x: 0, y: 0 });
  const pinchRef      = useRef({ active: false, initDist: 0, initScale: 1 });
  const mouseDownRef  = useRef(false);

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

  // Directly mutates DOM — no React re-render, stays at 60fps during drag
  const applyImageStyle = (x: number, y: number, s: number) => {
    const sz = imageSizeRef.current;
    const el = displayImgRef.current;
    if (!sz || !el?.style) return;
    el.style.width  = `${sz.w * s}px`;
    el.style.height = `${sz.h * s}px`;
    el.style.left   = `${(frameW - sz.w * s) / 2 + x}px`;
    el.style.top    = `${(frameH - sz.h * s) / 2 + y}px`;
  };

  // After any React re-render (e.g. zoom label update), re-sync DOM position
  useLayoutEffect(() => {
    if (imageSize) applyImageStyle(panRef.current.x, panRef.current.y, scaleRef.current);
  });

  // Reset state when modal opens
  useEffect(() => {
    if (!visible || !imageUri) return;
    setConfirming(false);
    setImageSize(null);
    panRef.current = { x: 0, y: 0 };

    const resolve = (w: number, h: number) => {
      const minScale = Math.max(frameW / w, frameH / h);
      imageSizeRef.current = { w, h };
      scaleRef.current     = minScale;
      setImageSize({ w, h });
      setScale(minScale);
    };

    if (imageWidth && imageHeight) { resolve(imageWidth, imageHeight); return; }

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const img = new window.Image();
      img.onload = () => resolve(img.naturalWidth, img.naturalHeight);
      img.src    = imageUri;
    }
  }, [visible, imageUri, imageWidth, imageHeight]);

  // Native DOM event listeners — direct and passive:false for preventDefault()
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const container = containerRef.current;
    if (!container || !visible) return;

    const minScale = () => {
      const sz = imageSizeRef.current;
      return sz ? Math.max(frameW / sz.w, frameH / sz.h) : 1;
    };

    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length === 2) {
        const dist = Math.hypot(
          e.touches[1].clientX - e.touches[0].clientX,
          e.touches[1].clientY - e.touches[0].clientY,
        );
        pinchRef.current = { active: true, initDist: dist, initScale: scaleRef.current };
      } else {
        pinchRef.current.active = false;
        dragStartRef.current = {
          x: panRef.current.x - e.touches[0].clientX,
          y: panRef.current.y - e.touches[0].clientY,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length === 2 && pinchRef.current.active) {
        const dist = Math.hypot(
          e.touches[1].clientX - e.touches[0].clientX,
          e.touches[1].clientY - e.touches[0].clientY,
        );
        const min  = minScale();
        const next = Math.max(min, Math.min(min * 5, pinchRef.current.initScale * dist / pinchRef.current.initDist));
        scaleRef.current = next;
        const p = clamp(panRef.current.x, panRef.current.y, next);
        panRef.current = p;
        applyImageStyle(p.x, p.y, next);
        setScale(next); // only to refresh the % label
      } else if (e.touches.length === 1 && !pinchRef.current.active) {
        const x = dragStartRef.current.x + e.touches[0].clientX;
        const y = dragStartRef.current.y + e.touches[0].clientY;
        panRef.current = { x, y };
        applyImageStyle(x, y, scaleRef.current);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinchRef.current.active = false;
      const p = clamp(panRef.current.x, panRef.current.y, scaleRef.current);
      panRef.current = p;
      applyImageStyle(p.x, p.y, scaleRef.current);
    };

    const onMouseDown = (e: MouseEvent) => {
      mouseDownRef.current = true;
      dragStartRef.current = { x: panRef.current.x - e.clientX, y: panRef.current.y - e.clientY };
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!mouseDownRef.current) return;
      const x = dragStartRef.current.x + e.clientX;
      const y = dragStartRef.current.y + e.clientY;
      panRef.current = { x, y };
      applyImageStyle(x, y, scaleRef.current);
    };
    const onMouseUp = () => {
      mouseDownRef.current = false;
      const p = clamp(panRef.current.x, panRef.current.y, scaleRef.current);
      panRef.current = p;
      applyImageStyle(p.x, p.y, scaleRef.current);
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const min  = minScale();
      const next = Math.max(min, Math.min(min * 5, scaleRef.current + (e.deltaY > 0 ? -0.1 : 0.1) * min));
      scaleRef.current = next;
      const p = clamp(panRef.current.x, panRef.current.y, next);
      panRef.current = p;
      applyImageStyle(p.x, p.y, next);
      setScale(next);
    };

    container.addEventListener('touchstart', onTouchStart, { passive: false });
    container.addEventListener('touchmove',  onTouchMove,  { passive: false });
    container.addEventListener('touchend',   onTouchEnd);
    container.addEventListener('mousedown',  onMouseDown);
    container.addEventListener('mousemove',  onMouseMove);
    container.addEventListener('mouseup',    onMouseUp);
    container.addEventListener('wheel',      onWheel, { passive: false });

    return () => {
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchmove',  onTouchMove);
      container.removeEventListener('touchend',   onTouchEnd);
      container.removeEventListener('mousedown',  onMouseDown);
      container.removeEventListener('mousemove',  onMouseMove);
      container.removeEventListener('mouseup',    onMouseUp);
      container.removeEventListener('wheel',      onWheel);
    };
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  // Canvas-based crop (no expo-image-manipulator — more reliable on web)
  const handleConfirm = async () => {
    const sz = imageSizeRef.current;
    if (!sz || Platform.OS !== 'web') return;
    setConfirming(true);
    try {
      const s  = scaleRef.current;
      const px = panRef.current.x;
      const py = panRef.current.y;

      const originX = Math.max(0, Math.round(sz.w / 2 - frameW / (2 * s) - px / s));
      const originY = Math.max(0, Math.round(sz.h / 2 - frameH / (2 * s) - py / s));
      const cropW   = Math.min(Math.round(frameW / s), sz.w - originX);
      const cropH   = Math.min(Math.round(frameH / s), sz.h - originY);

      const blobUri = await new Promise<string>((resolve, reject) => {
        const canvas = document.createElement('canvas');
        canvas.width  = Math.round(frameW);
        canvas.height = Math.round(frameH);
        const ctx = canvas.getContext('2d')!;
        const img = new window.Image();
        img.onload = () => {
          ctx.drawImage(img, originX, originY, cropW, cropH, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('canvas empty')),
            'image/jpeg',
            0.9,
          );
        };
        img.onerror = reject;
        img.src = imageUri;
      });
      onCrop(blobUri);
    } catch {
      onCancel();
    } finally {
      setConfirming(false);
    }
  };

  const adjustScale = (delta: number) => {
    const sz = imageSizeRef.current;
    if (!sz) return;
    const min  = Math.max(frameW / sz.w, frameH / sz.h);
    const next = Math.max(min, Math.min(min * 5, scaleRef.current + delta * min));
    scaleRef.current = next;
    const p = clamp(panRef.current.x, panRef.current.y, next);
    panRef.current = p;
    applyImageStyle(p.x, p.y, next);
    setScale(next);
  };

  const sideW = Math.max(0, (SCREEN.width - frameW) / 2);
  const topH  = Math.max(0, (SCREEN.height - frameH) / 2 - rh(56));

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
          <View style={[s.overlay, { width: SCREEN.width, height: topH }]} />

          <View style={{ flexDirection: 'row', height: frameH }}>
            <View style={[s.overlay, { width: sideW, height: frameH }]} />

            {/* Crop frame — receives all touch/mouse events */}
            <View ref={containerRef} style={[s.cropFrame, { width: frameW, height: frameH }]}>
              {!imageSize && <ActivityIndicator color={colors.beige200} style={StyleSheet.absoluteFill} />}

              {imageSize && (
                // Raw <img> for direct DOM ref access — this component is web-only
                // @ts-ignore
                <img
                  ref={displayImgRef}
                  src={imageUri}
                  draggable={false}
                  style={{ position: 'absolute', userSelect: 'none', pointerEvents: 'none' } as any}
                />
              )}

              {/* Rule-of-thirds grid */}
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={[s.gridLine, s.gridH, { top: '33.33%' as any }]} />
                <View style={[s.gridLine, s.gridH, { top: '66.67%' as any }]} />
                <View style={[s.gridLine, s.gridV, { left: '33.33%' as any }]} />
                <View style={[s.gridLine, s.gridV, { left: '66.67%' as any }]} />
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

              <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.frameBorder]} />
            </View>

            <View style={[s.overlay, { width: sideW, height: frameH }]} />
          </View>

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
  root:    { flex: 1, backgroundColor: colors.black200 },
  header:  {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: rw(16), paddingTop: rh(52), paddingBottom: rh(12),
    backgroundColor: colors.black200,
  },
  hBtn:       { minWidth: rw(70) },
  canvas:     { flex: 1, alignItems: 'center' },
  overlay:    { backgroundColor: 'rgba(0,0,0,0.6)' },
  cropFrame:  { overflow: 'hidden', backgroundColor: colors.black },
  frameBorder:{ borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  gridLine:   { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.25)' },
  gridH:      { left: 0, right: 0, height: 1 },
  gridV:      { top: 0, bottom: 0, width: 1 },
  corner:     { position: 'absolute', width: rw(20), height: rw(20), borderColor: colors.white },
  controls:   {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: rw(24), paddingVertical: rh(20), backgroundColor: colors.black200,
  },
  zoomBtn: {
    width: rw(40), height: rw(40), borderRadius: rw(20),
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
});

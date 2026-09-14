import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import ReactCrop, { centerCrop, makeAspectCrop, convertToPixelCrop } from 'react-image-crop';
import type { Crop, PixelCrop } from 'react-image-crop';
import { colors, rw, rh } from '@/theme';
import { CustomText } from './CustomText';
import { MAX_IMAGE_DIMENSION, IMAGE_JPEG_QUALITY } from '@/utils/image.utils';

// ─── CSS injection (avoids Metro CSS import issues) ───────────────────────────

const REACT_CROP_CSS = `@keyframes marching-ants{0%{background-position:0 0,0 100%,0 0,100% 0}to{background-position:20px 0,-20px 100%,0 -20px,100% 20px}}:root{--rc-drag-handle-size:12px;--rc-drag-handle-mobile-size:24px;--rc-drag-handle-bg-colour:${colors.blackAlpha20};--rc-drag-bar-size:6px;--rc-border-color:${colors.whiteAlpha70};--rc-focus-color:${colors.blue200}}.ReactCrop{position:relative;display:inline-block;cursor:crosshair;max-width:100%}.ReactCrop *,.ReactCrop *:before,.ReactCrop *:after{box-sizing:border-box}.ReactCrop--disabled,.ReactCrop--locked{cursor:inherit}.ReactCrop__child-wrapper{overflow:hidden;max-height:inherit}.ReactCrop__child-wrapper>img,.ReactCrop__child-wrapper>video{display:block;max-width:100%;max-height:inherit}.ReactCrop:not(.ReactCrop--disabled) .ReactCrop__child-wrapper>img,.ReactCrop:not(.ReactCrop--disabled) .ReactCrop__child-wrapper>video{touch-action:none}.ReactCrop:not(.ReactCrop--disabled) .ReactCrop__crop-selection{touch-action:none}.ReactCrop__crop-mask{position:absolute;top:0;right:0;bottom:0;left:0;pointer-events:none;width:calc(100% + .5px);height:calc(100% + .5px)}.ReactCrop__crop-selection{position:absolute;top:0;left:0;transform:translateZ(0);cursor:move}.ReactCrop--disabled .ReactCrop__crop-selection{cursor:inherit}.ReactCrop--circular-crop .ReactCrop__crop-selection{border-radius:50%}.ReactCrop--no-animate .ReactCrop__crop-selection{outline:1px dashed ${colors.white}}.ReactCrop__crop-selection:not(.ReactCrop--no-animate .ReactCrop__crop-selection){animation:marching-ants 1s;background-image:linear-gradient(to right,${colors.white} 50%,${colors.grey200} 50%),linear-gradient(to right,${colors.white} 50%,${colors.grey200} 50%),linear-gradient(to bottom,${colors.white} 50%,${colors.grey200} 50%),linear-gradient(to bottom,${colors.white} 50%,${colors.grey200} 50%);background-size:10px 1px,10px 1px,1px 10px,1px 10px;background-position:0 0,0 100%,0 0,100% 0;background-repeat:repeat-x,repeat-x,repeat-y,repeat-y;color:${colors.white};animation-play-state:running;animation-timing-function:linear;animation-iteration-count:infinite}.ReactCrop__crop-selection:focus{outline:2px solid var(--rc-focus-color);outline-offset:-1px}.ReactCrop--invisible-crop .ReactCrop__crop-mask,.ReactCrop--invisible-crop .ReactCrop__crop-selection{display:none}.ReactCrop__rule-of-thirds-vt:before,.ReactCrop__rule-of-thirds-vt:after,.ReactCrop__rule-of-thirds-hz:before,.ReactCrop__rule-of-thirds-hz:after{content:"";display:block;position:absolute;background-color:${colors.whiteAlpha40}}.ReactCrop__rule-of-thirds-vt:before,.ReactCrop__rule-of-thirds-vt:after{width:1px;height:100%}.ReactCrop__rule-of-thirds-vt:before{left:33.3333%}.ReactCrop__rule-of-thirds-vt:after{left:66.6667%}.ReactCrop__rule-of-thirds-hz:before,.ReactCrop__rule-of-thirds-hz:after{width:100%;height:1px}.ReactCrop__rule-of-thirds-hz:before{top:33.3333%}.ReactCrop__rule-of-thirds-hz:after{top:66.6667%}.ReactCrop__drag-handle{position:absolute;width:var(--rc-drag-handle-size);height:var(--rc-drag-handle-size);background-color:var(--rc-drag-handle-bg-colour);border:1px solid var(--rc-border-color)}.ReactCrop__drag-handle:focus{background:var(--rc-focus-color)}.ReactCrop .ord-nw{top:0;left:0;transform:translate(-50%,-50%);cursor:nw-resize}.ReactCrop .ord-n{top:0;left:50%;transform:translate(-50%,-50%);cursor:n-resize}.ReactCrop .ord-ne{top:0;right:0;transform:translate(50%,-50%);cursor:ne-resize}.ReactCrop .ord-e{top:50%;right:0;transform:translate(50%,-50%);cursor:e-resize}.ReactCrop .ord-se{bottom:0;right:0;transform:translate(50%,50%);cursor:se-resize}.ReactCrop .ord-s{bottom:0;left:50%;transform:translate(-50%,50%);cursor:s-resize}.ReactCrop .ord-sw{bottom:0;left:0;transform:translate(-50%,50%);cursor:sw-resize}.ReactCrop .ord-w{top:50%;left:0;transform:translate(-50%,-50%);cursor:w-resize}.ReactCrop__drag-bar{position:absolute}.ReactCrop__drag-bar.ord-n{top:0;left:0;width:100%;height:var(--rc-drag-bar-size);transform:translateY(-50%)}.ReactCrop__drag-bar.ord-e{right:0;top:0;width:var(--rc-drag-bar-size);height:100%;transform:translate(50%)}.ReactCrop__drag-bar.ord-s{bottom:0;left:0;width:100%;height:var(--rc-drag-bar-size);transform:translateY(50%)}.ReactCrop__drag-bar.ord-w{top:0;left:0;width:var(--rc-drag-bar-size);height:100%;transform:translate(-50%)}.ReactCrop--new-crop .ReactCrop__drag-bar,.ReactCrop--new-crop .ReactCrop__drag-handle,.ReactCrop--fixed-aspect .ReactCrop__drag-bar,.ReactCrop--fixed-aspect .ReactCrop__drag-handle.ord-n,.ReactCrop--fixed-aspect .ReactCrop__drag-handle.ord-e,.ReactCrop--fixed-aspect .ReactCrop__drag-handle.ord-s,.ReactCrop--fixed-aspect .ReactCrop__drag-handle.ord-w{display:none}@media(pointer:coarse){.ReactCrop .ord-n,.ReactCrop .ord-e,.ReactCrop .ord-s,.ReactCrop .ord-w{display:none}.ReactCrop__drag-handle{width:var(--rc-drag-handle-mobile-size);height:var(--rc-drag-handle-mobile-size)}}`;

let cssInjected = false;
function ensureReactCropCss() {
  if (cssInjected || typeof document === 'undefined') return;
  cssInjected = true;
  const style = document.createElement('style');
  style.textContent = REACT_CROP_CSS;
  document.head.appendChild(style);
}

// ─── Canvas crop utility ──────────────────────────────────────────────────────

/**
 * Recorta y, en el mismo paso, escala el resultado para que ningún lado
 * exceda MAX_IMAGE_DIMENSION. Hacerlo en una sola pasada (un solo
 * drawImage + un toBlob asíncrono) es lo que evita que el navegador se
 * congele: fotos de cámara modernas pueden superar los 12 megapixeles, y
 * codificar un canvas de ese tamaño —o peor, encadenar una segunda pasada
 * de compresión sobre el resultado ya recortado— bloquea el hilo principal
 * el tiempo suficiente para que Safari en iOS parezca "colgado".
 */
async function cropToBlob(src: string, crop: PixelCrop): Promise<string> {
  return new Promise((resolve, reject) => {
    let settled = false;
    // canvas.toBlob() puede no invocar nunca su callback en algunos
    // WebViews embebidos de terceros (ej. el navegador interno de WhatsApp
    // Business) — sin este timeout, esa clienta se queda con el spinner de
    // "Listo" girando para siempre, sin ningún error que le permita
    // reintentar con otra foto.
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('crop timeout'));
    }, 15000);
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(crop.width, crop.height));
      const outWidth  = Math.max(1, Math.round(crop.width  * scale));
      const outHeight = Math.max(1, Math.round(crop.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width  = outWidth;
      canvas.height = outHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) { finish(() => reject(new Error('no 2d context'))); return; }
      ctx.drawImage(img, crop.x, crop.y, crop.width, crop.height, 0, 0, outWidth, outHeight);
      canvas.toBlob(
        (blob) => finish(() => blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('canvas empty'))),
        'image/jpeg',
        IMAGE_JPEG_QUALITY,
      );
    };
    img.onerror = () => finish(() => reject(new Error('image load failed')));
    img.src = src;
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

export interface ImageCropModalProps {
  visible:  boolean;
  imageUri: string;
  /** [width, height] ratio — undefined = free crop (no aspect lock) */
  aspect?:  [number, number];
  onCrop:   (uri: string) => void;
  onCancel: () => void;
  onError?: (error: Error) => void;
}

export function ImageCropModal({
  visible,
  imageUri,
  aspect,
  onCrop,
  onCancel,
  onError,
}: ImageCropModalProps) {
  const aspectRatio = aspect ? aspect[0] / aspect[1] : undefined;

  const [crop, setCrop]                     = useState<Crop>();
  const [completedCrop, setCompletedCrop]   = useState<PixelCrop>();
  const [confirming, setConfirming]         = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!visible) return;
    setCrop(undefined);
    setCompletedCrop(undefined);
    setConfirming(false);
    ensureReactCropCss();
  }, [visible, imageUri, aspect]);

  const initCropFromImage = useCallback(
    (img: HTMLImageElement) => {
      const { width, height } = img;
      const initialCrop: Crop = aspectRatio !== undefined
        ? centerCrop(
            makeAspectCrop({ unit: '%', width: 90 }, aspectRatio, width, height),
            width,
            height,
          )
        : { unit: '%', x: 0, y: 0, width: 100, height: 100 };
      setCrop(initialCrop);
      setCompletedCrop(convertToPixelCrop(initialCrop, width, height));
    },
    [aspectRatio],
  );

  const onImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => initCropFromImage(e.currentTarget),
    [initCropFromImage],
  );

  // Si la imagen (típicamente un URI blob: local) ya terminó de decodificar
  // antes de que React alcanzara a conectar onLoad, ese evento ya disparó y
  // se perdió — nunca vuelve a disparar. Sin este chequeo, completedCrop se
  // queda vacío para siempre y "Listo" queda deshabilitado en silencio,
  // sin ningún indicio de por qué (así se reprodujo: solo arrastrar el
  // dedo, que sí dispara onComplete, lo desbloqueaba).
  const setImgRef = useCallback(
    (el: HTMLImageElement | null) => {
      imgRef.current = el;
      if (el && el.complete && el.naturalWidth > 0) {
        initCropFromImage(el);
      }
    },
    [initCropFromImage],
  );

  const onImageError = useCallback(
    () => {
      const error = new Error('No pudimos cargar esta imagen. Intenta con una foto en formato JPG o PNG.');
      if (onError) onError(error);
      else onCancel();
    },
    [onCancel, onError],
  );

  const handleConfirm = async () => {
    const img = imgRef.current;
    if (!img) return;
    // Respaldo: si por lo que sea completedCrop nunca se llegó a fijar
    // (no debería, ver setImgRef, pero un botón "Listo" que no hace nada
    // sin explicación es peor que recortar de más) usa la imagen completa
    // tal cual en vez de dejar el tap sin efecto.
    const cropToUse = completedCrop?.width && completedCrop?.height
      ? completedCrop
      : { x: 0, y: 0, width: img.width, height: img.height };
    setConfirming(true);
    try {
      const scaleX = img.naturalWidth  / img.width;
      const scaleY = img.naturalHeight / img.height;
      const blobUri = await cropToBlob(imageUri, {
        unit:   'px',
        x:      Math.round(cropToUse.x      * scaleX),
        y:      Math.round(cropToUse.y      * scaleY),
        width:  Math.round(cropToUse.width  * scaleX),
        height: Math.round(cropToUse.height * scaleY),
      });
      onCrop(blobUri);
    } catch {
      const error = new Error('No pudimos procesar esta imagen. Intenta con una foto en formato JPG o PNG.');
      if (onError) onError(error);
      else onCancel();
    } finally {
      setConfirming(false);
    }
  };

  const isSquare = !!aspect && aspect[0] === aspect[1];

  if (!visible || !imageUri) return null;

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent>
      <View style={s.root}>

        {/* ── Header ── */}
        <View style={s.header}>
          <TouchableOpacity onPress={onCancel} style={s.hBtn} disabled={confirming}>
            <CustomText color="white100">Cancelar</CustomText>
          </TouchableOpacity>
          <CustomText weight="semibold" color="white100">
            {isSquare ? 'Foto de perfil' : 'Recortar imagen'}
          </CustomText>
          <TouchableOpacity
            onPress={handleConfirm}
            style={s.hBtn}
            disabled={confirming}
          >
            {confirming
              ? <ActivityIndicator color={colors.white100} size="small" />
              : <CustomText color="white100" weight="semibold">Listo</CustomText>}
          </TouchableOpacity>
        </View>

        {/* ── Crop area ── */}
        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <ReactCrop
            crop={crop}
            onChange={(c) => setCrop(c)}
            onComplete={(c) => setCompletedCrop(c)}
            aspect={aspectRatio}
            minWidth={40}
            minHeight={40}
          >
            {React.createElement('img', {
              ref:    setImgRef,
              src:    imageUri,
              onLoad: onImageLoad,
              onError: onImageError,
              alt:    '',
              style:  { display: 'block', maxWidth: '100%', maxHeight: '70vh' } as React.CSSProperties,
            })}
          </ReactCrop>
        </ScrollView>

      </View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: colors.black200 },
  header:        {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: rw(16), paddingTop: rh(52), paddingBottom: rh(12),
    backgroundColor: colors.black200,
  },
  hBtn:          { minWidth: rw(70) },
  scroll:        { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: rw(12) },
});

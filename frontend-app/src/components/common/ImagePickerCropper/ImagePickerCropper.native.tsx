import { forwardRef, useImperativeHandle } from 'react';
import ImageCropPicker from 'react-native-image-crop-picker';
import { MAX_IMAGE_DIMENSION, IMAGE_JPEG_QUALITY } from '@/utils/image.utils';
import type { ImagePickerCropperProps, ImagePickerCropperRef } from './types';

export const ImagePickerCropper = forwardRef<ImagePickerCropperRef, ImagePickerCropperProps>(
  function ImagePickerCropper({ onPick, onError, cropMode = 'free', aspect }, ref) {
    useImperativeHandle(ref, () => ({
      pick: async () => {
        try {
          const options: Parameters<typeof ImageCropPicker.openPicker>[0] = {
            mediaType: 'photo',
            cropping: true,
            cropperToolbarTitle: 'Recortar imagen',
            cropperCancelText: 'Cancelar',
            cropperChooseText: 'Listo',
            // Reduce la imagen ANTES de abrir el cropper nativo: las fotos de
            // cámaras modernas (12+ MP) hacen que el cropper tarde en cargar
            // y puede percibirse como un cuelgue en equipos con poca memoria.
            compressImageMaxWidth:  MAX_IMAGE_DIMENSION,
            compressImageMaxHeight: MAX_IMAGE_DIMENSION,
            compressImageQuality:   IMAGE_JPEG_QUALITY,
          };

          if (cropMode === 'square') {
            options.width  = 512;
            options.height = 512;
          } else if (aspect) {
            options.width  = aspect[0] * 100;
            options.height = aspect[1] * 100;
          } else {
            // Recorte libre: el usuario puede redimensionar el marco libremente
            options.freeStyleCropEnabled = true;
          }

          const result = await ImageCropPicker.openPicker(options);
          const uri = result.path.startsWith('file://') ? result.path : `file://${result.path}`;
          onPick(uri);
        } catch (e: unknown) {
          // E_PICKER_CANCELLED = usuario canceló, no es un error
          if ((e as { code?: string })?.code === 'E_PICKER_CANCELLED') return;
          onError?.(e instanceof Error ? e : new Error(String(e)));
        }
      },
    }));

    return null; // RNICP maneja su propia UI nativa
  },
);

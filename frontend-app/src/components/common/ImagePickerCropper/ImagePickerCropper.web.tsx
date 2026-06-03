import { forwardRef, useImperativeHandle, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { ImageCropModal } from '../ImageCropModal';
import type { ImagePickerCropperProps, ImagePickerCropperRef } from './types';

export const ImagePickerCropper = forwardRef<ImagePickerCropperRef, ImagePickerCropperProps>(
  function ImagePickerCropper({ onPick, onError, cropMode = 'free', aspect }, ref) {
    const [cropUri, setCropUri] = useState<string | null>(null);

    useImperativeHandle(ref, () => ({
      pick: async () => {
        try {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 1,
          });
          if (result.canceled) return;
          setCropUri(result.assets[0].uri);
        } catch (e: unknown) {
          onError?.(e instanceof Error ? e : new Error(String(e)));
        }
      },
    }));

    const resolvedAspect: [number, number] | undefined =
      cropMode === 'square' ? [1, 1] : aspect;

    const clearCrop = () => setCropUri(null);

    if (!cropUri) return null;

    return (
      <ImageCropModal
        visible
        imageUri={cropUri}
        aspect={resolvedAspect}
        onCrop={(uri: string) => { clearCrop(); onPick(uri); }}
        onCancel={clearCrop}
        onError={(error: Error) => { clearCrop(); onError?.(error); }}
      />
    );
  },
);

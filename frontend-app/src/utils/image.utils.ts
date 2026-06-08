/**
 * Tamaño y calidad objetivo para las imágenes que se suben al backend
 * (fotos de perfil y comprobantes de pago). Compartido entre el cropper
 * web (canvas) y el cropper nativo (react-native-image-crop-picker) para
 * que ambas plataformas produzcan archivos del mismo orden de magnitud
 * y el recorte sea siempre quien entrega la imagen lista para subir.
 */
export const MAX_IMAGE_DIMENSION = 1600;
export const IMAGE_JPEG_QUALITY  = 0.8;

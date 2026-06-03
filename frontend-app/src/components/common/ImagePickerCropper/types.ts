export interface ImagePickerCropperRef {
  pick: () => void;
}

export interface ImagePickerCropperProps {
  /** Callback con la URI de la imagen recortada */
  onPick: (uri: string) => void;
  /** Callback opcional de error (cancelación no es error) */
  onError?: (error: Error) => void;
  /**
   * 'square' → recorte cuadrado 1:1 (fotos de perfil)
   * 'free'   → recorte libre sin restricción de aspecto (comprobantes, documentos)
   */
  cropMode?: 'square' | 'free';
  /** Ratio fijo personalizado [ancho, alto]. Ignorado si cropMode es 'square'. */
  aspect?: [number, number];
}

import { Platform }    from 'react-native';
import AsyncStorage    from '@react-native-async-storage/async-storage';
import { BASE_URL }    from './api';
import { TENANT_ID }   from '@/config/tenant';

/**
 * Sube un archivo ya recortado por ImagePickerCropper. El cropper es quien
 * garantiza que la imagen llega acotada en tamaño y calidad (canvas en web,
 * compressImageMaxWidth/Height en nativo) — uploadFile no vuelve a procesarla,
 * evitando una segunda pasada de compresión que es justamente lo que congelaba
 * el navegador con fotos de cámara de alta resolución.
 */
export async function uploadFile(
  uri: string,
  folderPath = 'clients-photos',
  identifier = '',
): Promise<string> {
  const token    = await AsyncStorage.getItem('auth_token');
  const formData = new FormData();

  if (Platform.OS === 'web') {
    const blob = await fetch(uri).then((r) => r.blob());
    formData.append('file', blob, 'upload.jpg');
  } else {
    formData.append('file', {
      uri,
      name: 'upload.jpg',
      type: 'image/jpeg',
    } as unknown as Blob);
  }

  // tenantId es obligatorio desde que file-asset se volvió multi-tenant: el
  // backend lo usa para prefijar la ruta en S3 y aislar archivos por
  // empresa. Sin esto, la subida falla con "El tenant indicado no existe."
  const s3Path = identifier ? `${folderPath}/${identifier}` : folderPath;
  formData.append('data', JSON.stringify({ path: s3Path, tenantId: TENANT_ID }));

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${BASE_URL}/file-asset`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.message ?? 'Error al subir archivo');
  }

  const json = await response.json();
  return json.data?.path ?? json.path;
}

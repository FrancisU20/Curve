import { Platform }    from 'react-native';
import AsyncStorage    from '@react-native-async-storage/async-storage';
import { BASE_URL }    from './api';
import { compressImage, dataUrlToBlob } from '../utils/image.utils';

export async function uploadFile(
  uri: string,
  folderPath = 'clients-photos',
  identifier = '',
): Promise<string> {
  const compressedUri = await compressImage(uri);
  const token         = await AsyncStorage.getItem('auth_token');
  const formData      = new FormData();

  if (Platform.OS === 'web') {
    const blob = compressedUri.startsWith('data:')
      ? dataUrlToBlob(compressedUri)
      : await fetch(compressedUri).then((r) => r.blob());
    formData.append('file', blob, 'upload.jpg');
  } else {
    formData.append('file', {
      uri:  compressedUri,
      name: 'upload.jpg',
      type: 'image/jpeg',
    } as unknown as Blob);
  }

  const s3Path = identifier ? `${folderPath}/${identifier}` : folderPath;
  formData.append('data', JSON.stringify({ path: s3Path }));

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

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';

export const BASE_URL     = 'https://api.curvexperience.com';
export const FRONTEND_URL = 'https://curvexperience.com';

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const data = error.response?.data;
    const rawMessage = data?.message ?? data?.error ?? error.message;
    const message = Array.isArray(rawMessage)
      ? rawMessage.join('\n')
      : typeof rawMessage === 'string'
      ? rawMessage
      : 'Error inesperado. Intenta nuevamente.';
    return Promise.reject(new Error(message));
  }
);

/** Compress + resize an image before upload. Max 1200px on longest side, 75% JPEG quality. */
async function compressImage(uri: string): Promise<string> {
  try {
    // Skip compression for web blob/data URIs that ImageManipulator can't handle
    if (Platform.OS === 'web' && (uri.startsWith('blob:') || uri.startsWith('data:'))) {
      return uri;
    }
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1200 } }],
      { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG },
    );
    return result.uri;
  } catch {
    return uri; // fall back to original if manipulation fails
  }
}

/**
 * Upload a file to S3 via the /file-asset endpoint.
 * Images are compressed to max 1200px / 75% JPEG before sending.
 */
export async function uploadFile(
  uri: string,
  folderPath = 'clients-photos',
  identifier = '',
): Promise<string> {
  const compressedUri = await compressImage(uri);

  const token    = await AsyncStorage.getItem('auth_token');
  const filename = 'upload.jpg'; // always JPEG after compression
  const mimeType = 'image/jpeg';

  const formData = new FormData();

  // On web, { uri, name, type } is not a valid Blob — the binary never gets sent.
  // We must fetch the blob URL / data URI and append the real Blob object.
  // On native the { uri, name, type } object is understood by the RN FormData polyfill.
  if (Platform.OS === 'web') {
    const blobRes  = await fetch(compressedUri);
    const blob     = await blobRes.blob();
    formData.append('file', blob, filename);
  } else {
    formData.append('file', { uri: compressedUri, name: filename, type: mimeType } as unknown as Blob);
  }

  // The backend expects a JSON string field named "data" with the S3 path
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
  // Backend returns { data: { path: "https://..." } }
  return json.data?.path ?? json.path;
}

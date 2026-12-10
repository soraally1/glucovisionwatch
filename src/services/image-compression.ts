import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export const MAX_AVATAR_B64_CHARS = 300000;
export const MAX_GLUCOMETER_B64_CHARS = 480000;

async function compressUriOnWebCanvas(
  uri: string,
  maxWidth: number,
  quality: number,
  maxChars: number
): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob);

  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  if (dataUrl.length > maxChars) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.45);
  }
  if (dataUrl.length > maxChars) {
    throw new Error('Image exceeds Firestore limit after compression. Please use a smaller image.');
  }
  return dataUrl;
}

async function pickAndCompressImage(
  source: 'camera' | 'library',
  maxWidth: number,
  maxChars: number
): Promise<string | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Camera permission is required.');
    }
  } else {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Photo library permission is required.');
    }
  }

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.7,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.7,
        });

  if (result.canceled || !result.assets?.[0]) {
    return null;
  }

  const asset = result.assets[0];

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return compressUriOnWebCanvas(asset.uri, maxWidth, 0.65, maxChars);
  }

  const targetWidth = asset.width && asset.width > maxWidth ? maxWidth : asset.width || maxWidth;

  const firstPass = await ImageManipulator.manipulateAsync(
    asset.uri,
    [{ resize: { width: targetWidth } }],
    {
      compress: 0.65,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    }
  );

  if (firstPass.base64) {
    const dataUri = `data:image/jpeg;base64,${firstPass.base64}`;
    if (dataUri.length <= maxChars) {
      return dataUri;
    }
  }

  const secondPass = await ImageManipulator.manipulateAsync(
    asset.uri,
    [{ resize: { width: Math.min(540, maxWidth) } }],
    {
      compress: 0.45,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    }
  );

  if (!secondPass.base64) {
    throw new Error('Failed to compress image.');
  }

  const fallbackUri = `data:image/jpeg;base64,${secondPass.base64}`;
  if (fallbackUri.length > maxChars) {
    throw new Error('Image exceeds Firestore size limit after compression.');
  }

  return fallbackUri;
}

export function pickAndCompressGlucometerPhoto(
  source: 'camera' | 'library'
): Promise<string | null> {
  return pickAndCompressImage(source, 800, MAX_GLUCOMETER_B64_CHARS);
}

export function pickAndCompressAvatarPhoto(
  source: 'camera' | 'library'
): Promise<string | null> {
  return pickAndCompressImage(source, 480, MAX_AVATAR_B64_CHARS);
}

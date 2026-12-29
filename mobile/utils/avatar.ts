import { Platform } from 'react-native';
import { API_BASE_URL } from '../config/api';
import { fileToBase64 } from './media';

/** The API sends a path like "/avatars/<key>.jpg"; pictures need the full address. */
export function avatarUri(path: string | null | undefined): string | null {
  if (!path) return null;
  return path.startsWith('/') ? `${API_BASE_URL}${path}` : path;
}

export type PickResult = { uri: string } | 'cancelled' | 'denied' | 'failed';

/** Take or choose a photo; the phone's own square crop screen opens before it comes back. */
export async function pickAvatar(from: 'camera' | 'library'): Promise<PickResult> {
  try {
    const ImagePicker = require('expo-image-picker');
    const options = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 };
    if (from === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return 'denied';
      options.quality = 0.8;
    }
    const res =
      from === 'camera'
        ? await ImagePicker.launchCameraAsync({ ...options, cameraType: 'front' })
        : await ImagePicker.launchImageLibraryAsync(options);
    if (res.canceled) return 'cancelled';
    const uri = res.assets?.[0]?.uri;
    return uri ? { uri } : 'failed';
  } catch {
    return 'failed';
  }
}

/** Shrink to 640 px wide so the upload is ~100 KB. The server does the final square crop. */
export async function avatarForUpload(uri: string): Promise<string> {
  try {
    const { ImageManipulator, SaveFormat } = require('expo-image-manipulator');
    const ref = await ImageManipulator.manipulate(uri).resize({ width: 640 }).renderAsync();
    const out = await ref.saveAsync({ base64: true, compress: 0.85, format: SaveFormat.JPEG });
    if (out.base64) return out.base64;
  } catch {
    // fall back to the original file
  }
  return fileToBase64(uri);
}

export const canUseCamera = Platform.OS !== 'web';

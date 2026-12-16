// Phone (Android / iOS) versions of the storage, sharing and dialog helpers.
// The website uses platform.web.ts instead; Metro picks the right file automatically.
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

/** Moves a finished recording into the app's private folder and returns its permanent uri. */
export async function persistRecording(tempUri: string, id: string): Promise<string> {
  const source = new File(tempUri);
  if (!source.exists || !source.size) throw new Error('empty');
  const dir = new Directory(Paths.document, 'recordings');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const dest = new File(dir, `recording-${id}.m4a`);
  await source.copy(dest);
  try {
    source.delete();
  } catch {}
  return dest.uri;
}

/** True when the temporary recording file exists and has audio in it. */
export async function hasAudio(tempUri: string | null): Promise<boolean> {
  if (!tempUri) return false;
  const f = new File(tempUri);
  return f.exists && !!f.size;
}

export async function deleteRecording(uri: string | null): Promise<void> {
  if (!uri) return;
  try {
    new File(uri).delete();
  } catch {}
}

/** A uri the audio player can load. On phones the stored uri already is one. */
export async function playableUri(uri: string): Promise<string> {
  return uri;
}

/** Shares the original audio. Returns a message to show, or '' on success. */
export async function shareRecording(uri: string): Promise<string> {
  if (!(await Sharing.isAvailableAsync())) return 'Sharing is not available on this device.';
  await Sharing.shareAsync(uri, { dialogTitle: 'Save original recording', mimeType: 'audio/mp4' });
  return '';
}

/** Exports text as a file through the share sheet. */
export async function exportText(fileName: string, text: string): Promise<void> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  await Sharing.shareAsync(file.uri, { dialogTitle: 'Export typed notes', mimeType: 'text/plain' });
}

/** Asks before something destructive. Resolves true when the user confirms. */
export function confirmDestructive(title: string, message: string, action = 'Delete'): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
}

export const RECORDING_EXT = 'm4a';

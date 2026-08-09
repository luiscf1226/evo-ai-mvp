import { EncodingType, readAsStringAsync } from 'expo-file-system/legacy';

const MIME_BY_EXTENSION: Record<string, string> = {
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  '3gp': 'audio/3gpp',
  caf: 'audio/mp4',
};

export function mimeTypeFromUri(uri: string) {
  const extension = uri.split('.').pop()?.toLowerCase() ?? 'm4a';
  return MIME_BY_EXTENSION[extension] ?? 'audio/mp4';
}

export async function readRecordingAsBase64(uri: string) {
  const audioBase64 = await readAsStringAsync(uri, { encoding: EncodingType.Base64 });
  return {
    audioBase64,
    mimeType: mimeTypeFromUri(uri),
  };
}

// Website versions of the storage, sharing and dialog helpers.
// Recordings are kept in the browser's IndexedDB, on this device only; nothing is uploaded.

const DB = 'bible-year-recordings';
const STORE = 'audio';
const PREFIX = 'idb:';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function blobFor(uri: string): Promise<Blob | null> {
  if (uri.startsWith(PREFIX)) return (await tx<Blob | undefined>('readonly', (s) => s.get(uri.slice(PREFIX.length)))) ?? null;
  try {
    return await (await fetch(uri)).blob();
  } catch {
    return null;
  }
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function persistRecording(tempUri: string, id: string): Promise<string> {
  const blob = await blobFor(tempUri);
  if (!blob || !blob.size) throw new Error('empty');
  await tx('readwrite', (s) => s.put(blob, id));
  return PREFIX + id;
}

export async function hasAudio(tempUri: string | null): Promise<boolean> {
  if (!tempUri) return false;
  const blob = await blobFor(tempUri);
  return !!blob?.size;
}

export async function deleteRecording(uri: string | null): Promise<void> {
  if (!uri?.startsWith(PREFIX)) return;
  try {
    await tx('readwrite', (s) => s.delete(uri.slice(PREFIX.length)));
  } catch {}
}

const urls = new Map<string, string>();

export async function playableUri(uri: string): Promise<string> {
  if (!uri.startsWith(PREFIX)) return uri;
  const cached = urls.get(uri);
  if (cached) return cached;
  const blob = await blobFor(uri);
  if (!blob) throw new Error('missing');
  const url = URL.createObjectURL(blob);
  urls.set(uri, url);
  return url;
}

export async function shareRecording(uri: string): Promise<string> {
  const blob = await blobFor(uri);
  if (!blob) return 'This recording could not be found in the browser.';
  const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
  const name = `reflection-${uri.replace(PREFIX, '')}.${ext}`;
  const file = typeof File !== 'undefined' ? new File([blob], name, { type: blob.type }) : null;
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Original recording' });
      return '';
    }
  } catch {
    // The person closed the share sheet; fall back to a download.
  }
  download(blob, name);
  return 'Downloaded to this device.';
}

export async function exportText(fileName: string, text: string): Promise<void> {
  download(new Blob([text], { type: 'text/plain' }), fileName);
}

export async function confirmDestructive(title: string, message: string): Promise<boolean> {
  return window.confirm(`${title}\n\n${message}`);
}

export const RECORDING_EXT = 'webm';

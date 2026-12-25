// Persistent IndexedDB cache for downloaded app installers (.exe / .apk)
// Uses two separate object stores (files and meta) so metadata updates never rewrite 150+ MB blobs.

const DB_NAME = 'serverforge-downloads-cache';
const DB_VERSION = 1;
const STORE_FILES = 'files';
const STORE_META = 'meta';

export interface CachedDownloadMeta {
  target: 'win' | 'android';
  filename: string;
  sizeBytes: number;
  sha256?: string;
  version: string;
  cachedAt: number;
  saveCount: number;
}

const memoryFiles = new Map<string, Blob>();
const memoryMeta = new Map<string, CachedDownloadMeta>();
const persistentUrls = new Map<string, string>();

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_FILES)) {
          db.createObjectStore(STORE_FILES);
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function isCachedDownloadFresh(
  meta: CachedDownloadMeta | null | undefined,
  remote: { filename: string; sizeBytes: number; sha256?: string; version: string },
): boolean {
  if (!meta) return false;
  if (meta.filename !== remote.filename) return false;
  if (meta.sizeBytes !== remote.sizeBytes) return false;
  if (meta.version !== remote.version) return false;
  if (remote.sha256 && meta.sha256 !== remote.sha256) return false;
  return true;
}

export function getPersistentObjectUrl(target: 'win' | 'android', blob: Blob): string {
  const existing = persistentUrls.get(target);
  if (existing) return existing;
  const created = URL.createObjectURL(blob);
  persistentUrls.set(target, created);
  return created;
}

function revokePersistentObjectUrl(target: 'win' | 'android') {
  const existing = persistentUrls.get(target);
  if (existing) {
    URL.revokeObjectURL(existing);
    persistentUrls.delete(target);
  }
}

export async function getCachedDownload(
  target: 'win' | 'android',
): Promise<{ meta: CachedDownloadMeta; blob: Blob; objectUrl: string } | null> {
  const db = await openCacheDb();
  if (db) {
    try {
      const [meta, blob] = await Promise.all([
        new Promise<CachedDownloadMeta | null>((resolve) => {
          const tx = db.transaction(STORE_META, 'readonly');
          const req = tx.objectStore(STORE_META).get(target);
          req.onsuccess = () => resolve((req.result as CachedDownloadMeta) ?? null);
          req.onerror = () => resolve(null);
        }),
        new Promise<Blob | null>((resolve) => {
          const tx = db.transaction(STORE_FILES, 'readonly');
          const req = tx.objectStore(STORE_FILES).get(target);
          req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
          req.onerror = () => resolve(null);
        }),
      ]);
      db.close();
      if (meta && blob && blob.size === meta.sizeBytes) {
        return { meta, blob, objectUrl: getPersistentObjectUrl(target, blob) };
      }
    } catch {
      db.close();
    }
  }

  const memMeta = memoryMeta.get(target);
  const memBlob = memoryFiles.get(target);
  if (memMeta && memBlob && memBlob.size === memMeta.sizeBytes) {
    return { meta: memMeta, blob: memBlob, objectUrl: getPersistentObjectUrl(target, memBlob) };
  }
  return null;
}

export async function saveCachedDownload(
  target: 'win' | 'android',
  blob: Blob,
  meta: CachedDownloadMeta,
): Promise<string> {
  revokePersistentObjectUrl(target);
  const objectUrl = URL.createObjectURL(blob);
  persistentUrls.set(target, objectUrl);
  memoryFiles.set(target, blob);
  memoryMeta.set(target, meta);

  const db = await openCacheDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction([STORE_FILES, STORE_META], 'readwrite');
        tx.objectStore(STORE_FILES).put(blob, target);
        tx.objectStore(STORE_META).put(meta, target);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
    } catch {
      // Quiet fallback to in-memory tab cache if quota exceeded
    } finally {
      db.close();
    }
  }

  return objectUrl;
}

export async function incrementCachedSaveCount(target: 'win' | 'android'): Promise<number> {
  const existingMem = memoryMeta.get(target);
  let nextCount = (existingMem?.saveCount ?? 0) + 1;
  if (existingMem) {
    memoryMeta.set(target, { ...existingMem, saveCount: nextCount });
  }

  const db = await openCacheDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_META, 'readwrite');
        const store = tx.objectStore(STORE_META);
        const getReq = store.get(target);
        getReq.onsuccess = () => {
          const current = getReq.result as CachedDownloadMeta | undefined;
          if (current) {
            nextCount = (current.saveCount ?? 0) + 1;
            store.put({ ...current, saveCount: nextCount }, target);
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore
    } finally {
      db.close();
    }
  }

  return nextCount;
}

export async function deleteCachedDownload(target: 'win' | 'android'): Promise<void> {
  revokePersistentObjectUrl(target);
  memoryFiles.delete(target);
  memoryMeta.delete(target);

  const db = await openCacheDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction([STORE_FILES, STORE_META], 'readwrite');
        tx.objectStore(STORE_FILES).delete(target);
        tx.objectStore(STORE_META).delete(target);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore
    } finally {
      db.close();
    }
  }
}

export async function computeBlobSha256Hex(blob: Blob): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  try {
    const buf = await blob.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buf);
    const bytes = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < bytes.length; i += 1) {
      hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
  } catch {
    return null;
  }
}

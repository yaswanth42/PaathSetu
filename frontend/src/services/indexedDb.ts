import type { OfflineLessonPack, SyncQueueItem } from '../types';

const DB_NAME = 'paathasetu-offline-db';
const DB_VERSION = 1;
const LESSONS_STORE = 'lesson_packs';
const SYNC_STORE = 'sync_queue';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LESSONS_STORE)) {
        db.createObjectStore(LESSONS_STORE, { keyPath: 'lesson_id' });
      }
      if (!db.objectStoreNames.contains(SYNC_STORE)) {
        db.createObjectStore(SYNC_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLessonPackOffline(pack: OfflineLessonPack): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LESSONS_STORE, 'readwrite');
    tx.objectStore(LESSONS_STORE).put(pack);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllOfflineLessonPacks(): Promise<OfflineLessonPack[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LESSONS_STORE, 'readonly');
    const req = tx.objectStore(LESSONS_STORE).getAll();
    req.onsuccess = () => resolve((req.result as OfflineLessonPack[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function getOfflineLessonPack(lessonId: number): Promise<OfflineLessonPack | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LESSONS_STORE, 'readonly');
    const req = tx.objectStore(LESSONS_STORE).get(lessonId);
    req.onsuccess = () => resolve(req.result as OfflineLessonPack | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function removeOfflineLessonPack(lessonId: number): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LESSONS_STORE, 'readwrite');
    tx.objectStore(LESSONS_STORE).delete(lessonId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function enqueueSyncItem(item: SyncQueueItem): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SYNC_STORE, 'readwrite');
    tx.objectStore(SYNC_STORE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingSyncItems(): Promise<SyncQueueItem[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SYNC_STORE, 'readonly');
    const req = tx.objectStore(SYNC_STORE).getAll();
    req.onsuccess = () => resolve((req.result as SyncQueueItem[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function removeSyncItem(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SYNC_STORE, 'readwrite');
    tx.objectStore(SYNC_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

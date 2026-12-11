import type { DailyGoalStats, SavedCharacter, SavedCreation } from '../types/studio';

const DB_NAME = 'ai-movie-studio-db';
const DB_VERSION = 1;

const STORE_CREATIONS = 'creations';
const STORE_CHARACTERS = 'characters';
const STORE_DAILY_STATS = 'dailyStats';

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CREATIONS)) {
        const store = db.createObjectStore(STORE_CREATIONS, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CHARACTERS)) {
        const store = db.createObjectStore(STORE_CHARACTERS, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_DAILY_STATS)) {
        db.createObjectStore(STORE_DAILY_STATS, { keyPath: 'dateKey' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open IndexedDB.'));
  });
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function saveCreation(creation: SavedCreation): Promise<void> {
  const db = await openStudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_CREATIONS, STORE_DAILY_STATS], 'readwrite');
    tx.objectStore(STORE_CREATIONS).put(creation);

    if (creation.type === 'video' || creation.type === 'movie') {
      const dateKey = getTodayDateKey();
      const statsStore = tx.objectStore(STORE_DAILY_STATS);
      const getReq = statsStore.get(dateKey);
      getReq.onsuccess = () => {
        const existing = getReq.result as DailyGoalStats | undefined;
        const updated: DailyGoalStats = {
          dateKey,
          videoCount: (existing?.videoCount ?? 0) + 1,
          totalSeconds: (existing?.totalSeconds ?? 0) + Math.max(0, Math.round(creation.durationSec)),
        };
        statsStore.put(updated);
      };
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not save creation.'));
  });
}

export async function listCreations(): Promise<SavedCreation[]> {
  const db = await openStudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CREATIONS, 'readonly');
    const req = tx.objectStore(STORE_CREATIONS).getAll();
    req.onsuccess = () => {
      const items = (req.result as SavedCreation[]) ?? [];
      items.sort((a, b) => b.createdAt - a.createdAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('Could not read saved creations.'));
  });
}

export async function deleteCreation(id: string): Promise<void> {
  const db = await openStudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CREATIONS, 'readwrite');
    tx.objectStore(STORE_CREATIONS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not delete creation.'));
  });
}

export async function getTodayGoalStats(): Promise<DailyGoalStats> {
  const db = await openStudioDb();
  const dateKey = getTodayDateKey();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DAILY_STATS, 'readonly');
    const req = tx.objectStore(STORE_DAILY_STATS).get(dateKey);
    req.onsuccess = () => {
      resolve((req.result as DailyGoalStats | undefined) ?? { dateKey, videoCount: 0, totalSeconds: 0 });
    };
    req.onerror = () => reject(req.error ?? new Error('Could not read daily stats.'));
  });
}

export async function saveCharacter(character: SavedCharacter): Promise<void> {
  const db = await openStudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CHARACTERS, 'readwrite');
    tx.objectStore(STORE_CHARACTERS).put(character);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not save character.'));
  });
}

export async function listCharacters(): Promise<SavedCharacter[]> {
  const db = await openStudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CHARACTERS, 'readonly');
    const req = tx.objectStore(STORE_CHARACTERS).getAll();
    req.onsuccess = () => {
      const items = (req.result as SavedCharacter[]) ?? [];
      items.sort((a, b) => b.createdAt - a.createdAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('Could not load saved characters.'));
  });
}

export async function deleteCharacter(id: string): Promise<void> {
  const db = await openStudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CHARACTERS, 'readwrite');
    tx.objectStore(STORE_CHARACTERS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not delete character.'));
  });
}

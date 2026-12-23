import type { SoundLibraryItem } from '../types/pinball.ts';

export const SOUND_LIBRARY_STORAGE_KEY = 'pinball_foundry_sound_library_v1';
const DB_NAME = 'pinball_foundry_audio_db';
const STORE_NAME = 'sounds';
const RECORD_KEY = 'library';

export function createSoundId(): string {
  return `sound-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function processUploadedAudioFile(
  file: File
): Promise<SoundLibraryItem> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read audio file'));
    reader.readAsDataURL(file);
  });

  if (!dataUrl || !dataUrl.startsWith('data:')) {
    throw new Error('Unsupported or empty audio file');
  }

  const cleanName = (
    file.name.replace(/\.[^.]+$/, '') || 'Custom Sound'
  ).slice(0, 28);

  return {
    id: createSoundId(),
    name: cleanName,
    src: dataUrl,
  };
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open DB'));
  });
}

export async function loadSoundLibraryFromStorage(): Promise<SoundLibraryItem[]> {
  try {
    const db = await openAudioDb();
    const items = await new Promise<SoundLibraryItem[] | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () =>
        resolve(Array.isArray(req.result) ? (req.result as SoundLibraryItem[]) : null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (items && items.length > 0) {
      return items;
    }
  } catch {
    // fall back to localStorage below
  }

  try {
    const raw = localStorage.getItem(SOUND_LIBRARY_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as SoundLibraryItem[]) : [];
    if (Array.isArray(parsed) && parsed.length > 0) {
      await saveSoundLibraryToStorage(parsed);
      return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export async function saveSoundLibraryToStorage(
  items: SoundLibraryItem[]
): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(items, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // fallback
  }

  try {
    localStorage.setItem(SOUND_LIBRARY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Expected for large WAV files exceeding 5MB localStorage quota; IndexedDB already holds it
  }
}

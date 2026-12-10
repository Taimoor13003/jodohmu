"use client";

/* QUOTA (Dec 10 2026): the Call Desk and the Asanikah desk read 600–2,000 Firestore docs on a full load. Their refresh
   only asks for what changed, but that was lost every time someone left the screen, so each visit (and each page reload)
   did a full load again. This keeps the last data on screen, and when it was read, in the browser (IndexedDB, per signed-in
   user), so a visit within MAX_AGE shows it at once and fetches only the changes. Cleared on sign-out. */

const DB = "jodohmu-desk-cache";
const STORE = "desks";

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

export async function readDeskCache<T>(key: string): Promise<T | null> {
  try {
    const db = await open();
    if (!db) return null;
    return await new Promise((resolve) => {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function writeDeskCache(key: string, value: unknown) {
  try {
    const db = await open();
    db?.transaction(STORE, "readwrite").objectStore(STORE).put(value, key);
  } catch { /* a full cache only costs a full load next time */ }
}

export async function clearDeskCache() {
  try {
    const db = await open();
    db?.transaction(STORE, "readwrite").objectStore(STORE).clear();
  } catch { /* nothing to clear */ }
}

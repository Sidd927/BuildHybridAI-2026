import type { CaseRecord } from '../domain/types';

const DB_NAME = 'shielddocket_local_vault_v1';
const DB_VERSION = 1;
const STORE_CASES = 'cases';

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CASES)) {
        db.createObjectStore(STORE_CASES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open local IndexedDB vault'));
  });
}

export async function listVaultCases(): Promise<CaseRecord[]> {
  if (typeof indexedDB === 'undefined') return [];
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CASES, 'readonly');
    const store = tx.objectStore(STORE_CASES);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result as CaseRecord[]) ?? [];
      rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveVaultCase(record: CaseRecord): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CASES, 'readwrite');
    tx.objectStore(STORE_CASES).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteVaultCase(id: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CASES, 'readwrite');
    tx.objectStore(STORE_CASES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function purgeAllLocalVault(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CASES, 'readwrite');
    tx.objectStore(STORE_CASES).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

import type { LocalRoot } from '../interfaces'
import {
  HANDLE_DB_NAME,
  HANDLE_STORE,
  LEGACY_ROOT_KEY,
  LOCATIONS_KEY,
  ROOTS_KEY,
} from './constants'

/** Latitude and longitude, or null for a photo without a position. */
export type RememberedLocation = readonly [number, number] | null

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(HANDLE_DB_NAME, 1)
    request.onupgradeneeded = () =>
      request.result.createObjectStore(HANDLE_STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(
        db.transaction(HANDLE_STORE, mode).objectStore(HANDLE_STORE),
      )
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  } finally {
    db.close()
  }
}

/** The folders the user picked, in the order they were added. */
export async function loadRoots(): Promise<LocalRoot[]> {
  const saved = await run<LocalRoot[] | undefined>('readonly', (store) =>
    store.get(ROOTS_KEY),
  )
  if (saved) return saved
  // The first version kept a single folder on its own.
  const legacy = await run<FileSystemDirectoryHandle | undefined>(
    'readonly',
    (store) => store.get(LEGACY_ROOT_KEY),
  )
  if (!legacy) return []
  const migrated = [{ key: crypto.randomUUID(), name: legacy.name, handle: legacy }]
  await saveRoots(migrated)
  return migrated
}

export async function saveRoots(roots: readonly LocalRoot[]) {
  await run('readwrite', (store) => store.put(roots, ROOTS_KEY))
  await run('readwrite', (store) => store.delete(LEGACY_ROOT_KEY))
}

/** The positions read from photos before, by photo and file version. */
export async function loadLocations(): Promise<
  Record<string, RememberedLocation>
> {
  try {
    return (
      (await run<Record<string, RememberedLocation> | undefined>(
        'readonly',
        (store) => store.get(LOCATIONS_KEY),
      )) ?? {}
    )
  } catch {
    return {}
  }
}

export async function saveLocations(
  locations: Readonly<Record<string, RememberedLocation>>,
) {
  await run('readwrite', (store) => store.put(locations, LOCATIONS_KEY))
}

import {
  THUMBNAIL_CACHE_DB_NAME,
  THUMBNAIL_CACHE_MAX_ENTRIES,
  THUMBNAIL_CACHE_PRUNE_EVERY,
  THUMBNAIL_CACHE_READ_TIMEOUT_MS,
  THUMBNAIL_CACHE_STORE,
} from './constants'

interface Entry {
  blob: Blob
  at: number
}

let database: Promise<IDBDatabase> | undefined

function open() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(THUMBNAIL_CACHE_DB_NAME, 1)
    request.onupgradeneeded = () =>
      request.result
        .createObjectStore(THUMBNAIL_CACHE_STORE)
        .createIndex('at', 'at')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      database = undefined
      reject(request.error)
    }
  })
  return database
}

function request<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
) {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = action(
          db
            .transaction(THUMBNAIL_CACHE_STORE, mode)
            .objectStore(THUMBNAIL_CACHE_STORE),
        )
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      }),
  )
}

/** The picture kept for the key, if any; a failing or slow cache just means nothing is kept. */
export async function readCachedThumbnail(key: string) {
  try {
    const timeout = new Promise<undefined>((resolve) =>
      setTimeout(resolve, THUMBNAIL_CACHE_READ_TIMEOUT_MS),
    )
    const read = request<Entry | undefined>('readonly', (store) =>
      store.get(key),
    ).then((entry) => entry?.blob)
    return await Promise.race([read, timeout])
  } catch {
    return undefined
  }
}

let saved = 0

/** Drops the oldest pictures once there are more than the limit. */
async function prune() {
  const count = await request('readonly', (store) => store.count())
  let excess = count - THUMBNAIL_CACHE_MAX_ENTRIES
  if (excess <= 0) return
  const db = await open()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(THUMBNAIL_CACHE_STORE, 'readwrite')
    const cursor = tx
      .objectStore(THUMBNAIL_CACHE_STORE)
      .index('at')
      .openKeyCursor()
    cursor.onsuccess = () => {
      const found = cursor.result
      if (!found || excess-- <= 0) return
      tx.objectStore(THUMBNAIL_CACHE_STORE).delete(found.primaryKey)
      found.continue()
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function saveCachedThumbnail(key: string, blob: Blob) {
  try {
    await request('readwrite', (store) =>
      store.put({ blob, at: Date.now() } satisfies Entry, key),
    )
    if (++saved % THUMBNAIL_CACHE_PRUNE_EVERY === 0) await prune()
  } catch {
    // Not kept; it is made again next time.
  }
}

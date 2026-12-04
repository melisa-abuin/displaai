import { LOCATION_READ_CONCURRENCY } from './constants'
import {
  loadLocations,
  saveLocations,
  type RememberedLocation,
} from './handleStore'

export interface PhotoLocation {
  latitude: number
  longitude: number
}

async function readLocation(file: File): Promise<RememberedLocation> {
  if (!file.type.startsWith('image/') && file.type !== '') return null
  try {
    const { gps } = await import('exifr')
    const found = await gps(file)
    const { latitude, longitude } = found ?? {}
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
    return [latitude, longitude]
  } catch {
    return null
  }
}

/**
 * Finds where photos were taken, from the GPS data in the file. A position is only read
 * from a file once: later scans find it among the remembered ones, as long as the file
 * hasn't changed.
 */
export function createLocationFinder() {
  const remembered = loadLocations()
  // What this scan saw, so positions of photos that are gone are forgotten.
  const current: Record<string, RememberedLocation> = {}
  let running = 0
  const waiting: (() => void)[] = []

  async function slot() {
    if (running >= LOCATION_READ_CONCURRENCY)
      await new Promise<void>((resolve) => waiting.push(resolve))
    running++
  }

  function release() {
    running--
    waiting.shift()?.()
  }

  async function find(
    id: string,
    file: File,
  ): Promise<PhotoLocation | undefined> {
    const key = `${id}:${file.lastModified}:${file.size}`
    let location = (await remembered)[key]
    if (location === undefined) {
      await slot()
      try {
        location = await readLocation(file)
      } finally {
        release()
      }
    }
    current[key] = location
    return location
      ? { latitude: location[0], longitude: location[1] }
      : undefined
  }

  /** Remembers the positions seen, for the next scan. */
  async function save() {
    await saveLocations(current).catch(() => {})
  }

  return { find, save }
}

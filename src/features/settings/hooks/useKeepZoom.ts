import { useCallback, useSyncExternalStore } from 'react'
import { KEEP_ZOOM_KEY } from '../constants'
import { read, subscribe, write } from '../utils/storage'

/** Whether the lightbox keeps its zoom when moving to another photo, persisted locally. Off by default. */
export function useKeepZoom() {
  const keep =
    useSyncExternalStore(subscribe, () => read(KEEP_ZOOM_KEY)) === 'true'
  const setKeep = useCallback(
    (value: boolean) => write(KEEP_ZOOM_KEY, String(value)),
    [],
  )
  return [keep, setKeep] as const
}

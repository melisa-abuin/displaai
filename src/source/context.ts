import { createContext, useContext } from 'react'
import type { MediaSource } from '../interfaces'

export const MediaSourceContext = createContext<MediaSource | null>(null)

/** The source the library is currently read from and written to. */
export function useMediaSource(): MediaSource {
  const source = useContext(MediaSourceContext)
  if (!source)
    throw new Error('useMediaSource must be used within a MediaSourceContext')
  return source
}

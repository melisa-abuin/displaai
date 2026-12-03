import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { useMediaSource } from '../source/context'
import type { MediaSource } from '../interfaces'
import { analyzeScene, detectFaces } from './vision'
import { QUERY_OPTIONS } from './constants'

// Drive's thumbnails can't be read by script (no CORS), so the photo itself is
// downloaded through the API. It shares the lightbox's query key, so an open
// photo isn't downloaded twice.
function photoSource(
  queryClient: QueryClient,
  source: MediaSource,
  photoId: string,
) {
  return () =>
    queryClient.fetchQuery({
      queryKey: ['drive', 'photo-blob', photoId],
      queryFn: () => source.fetchBlob(photoId),
      staleTime: 1000 * 30,
      gcTime: 0,
      meta: { persist: false },
    })
}

export function useFaces(photoId: string, enabled: boolean) {
  const source = useMediaSource()
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: ['vision', 'faces', photoId],
    queryFn: ({ signal }) =>
      detectFaces(photoSource(queryClient, source, photoId), signal),
    enabled,
    ...QUERY_OPTIONS,
  })
}

/** Objects and overall labels for a photo. */
export function useScene(photoId: string, enabled: boolean) {
  const source = useMediaSource()
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: ['vision', 'scene', photoId],
    queryFn: ({ signal }) =>
      analyzeScene(photoSource(queryClient, source, photoId), signal),
    enabled,
    ...QUERY_OPTIONS,
  })
}

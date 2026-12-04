import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { isHeic, thumbnailUrl } from '../../drive/api'
import { useFreshThumbnails } from '../../drive/libraryStore'
import type { DrivePhoto } from '../../interfaces'
import { mediaKindOf } from '../../lib/mediaKind'
import { useMediaSource } from '../../source/context'
import { LIGHTBOX_PREFETCH_GC_MS } from './constants'

/** Loads the photos around the open one ahead of time, so moving to them is instant. */
export function usePrefetchNearby(photos: readonly DrivePhoto[]) {
  const source = useMediaSource()
  const queryClient = useQueryClient()
  const fresh = useFreshThumbnails(photos)
  const key = fresh
    .map((photo) => `${photo.id}:${thumbnailUrl(photo, 0) ?? ''}`)
    .join('|')

  useEffect(() => {
    // Held so the browser doesn't drop the requests before they finish.
    const images: HTMLImageElement[] = []
    for (const photo of fresh) {
      if (mediaKindOf(photo) === 'videos') continue
      if (isHeic(photo)) {
        // The lightbox shows the rendered image of a HEIC, which the browser caches by URL.
        const url = thumbnailUrl(photo, 0)
        if (!url) continue
        const image = new Image()
        image.referrerPolicy = 'no-referrer'
        image.src = url
        images.push(image)
      } else {
        // The same query the lightbox runs, so opening the photo finds it ready.
        void queryClient.prefetchQuery({
          queryKey: ['drive', 'photo-blob', photo.id],
          queryFn: () => source.fetchBlob(photo.id),
          gcTime: LIGHTBOX_PREFETCH_GC_MS,
          meta: { persist: false },
        })
      }
    }
    return () => {
      images.length = 0
    }
    // `key` stands for the photos and their links.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, source, queryClient])
}

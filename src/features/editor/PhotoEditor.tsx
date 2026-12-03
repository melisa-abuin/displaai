import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Button } from '../../ui/Button'
import { useMediaSource } from '../../source/context'
import type { DrivePhoto } from '../../interfaces'
import { decodeForEditing } from './utils/edit'
import { Editor } from './components/Editor'
import styles from './PhotoEditor.module.css'

export function PhotoEditor({
  photo,
  onClose,
}: {
  photo: DrivePhoto
  onClose: () => void
}) {
  const mediaSource = useMediaSource()
  const { data: blob, error: loadError } = useQuery({
    queryKey: ['drive', 'photo-blob', photo.id],
    queryFn: () => mediaSource.fetchBlob(photo.id),
    staleTime: 1000 * 30,
    gcTime: 0,
    meta: { persist: false },
  })
  const [source, setSource] = useState<HTMLCanvasElement>()
  const [decodeError, setDecodeError] = useState<string>()

  useEffect(() => {
    if (!blob) return
    let cancelled = false
    decodeForEditing(blob).then(
      (canvas) => !cancelled && setSource(canvas),
      (e: unknown) =>
        !cancelled &&
        setDecodeError(e instanceof Error ? e.message : 'Could not open image'),
    )
    return () => {
      cancelled = true
    }
  }, [blob])

  const failure = loadError?.message ?? decodeError

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${photo.name}`}
    >
      {source ? (
        <Editor photo={photo} source={source} onClose={onClose} />
      ) : (
        <div className={styles.loading} role="status">
          {failure ? (
            <>
              <p role="alert">Could not open the photo: {failure}</p>
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </>
          ) : (
            <>
              <span className={styles.spinner} />
              <p>Opening photo…</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

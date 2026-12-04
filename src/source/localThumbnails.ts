import { isHeic } from '../drive/api'
import {
  HEIC_JPEG_QUALITY,
  LOCAL_MIME_BY_EXTENSION,
  VIDEO_THUMBNAIL_MAX_SIDE,
  VIDEO_THUMBNAIL_QUALITY,
  VIDEO_THUMBNAIL_SEEK_SECONDS,
  VIDEO_THUMBNAIL_TIMEOUT_MS,
} from './constants'

const isVideoFile = (file: File) =>
  file.type.startsWith('video/') ||
  LOCAL_MIME_BY_EXTENSION[
    file.name.split('.').pop()?.toLowerCase() ?? ''
  ]?.startsWith('video/') === true

/** Whether browsers can't show the file as a picture by themselves: HEIC photos and videos. */
export const needsThumbnail = (file: File) =>
  isHeic({ mimeType: file.type, name: file.name }) || isVideoFile(file)

async function heicToJpeg(file: File): Promise<Blob> {
  const { heicTo } = await import('heic-to')
  return heicTo({ blob: file, type: 'image/jpeg', quality: HEIC_JPEG_QUALITY })
}

function once(target: HTMLVideoElement, event: string) {
  return new Promise<void>((resolve, reject) => {
    target.addEventListener(event, () => resolve(), { once: true })
    target.addEventListener(
      'error',
      () => reject(new Error('The video cannot be decoded')),
      { once: true },
    )
  })
}

/** A JPEG of a frame a little into the video, which usually isn't black like the first one. */
async function videoFrameToJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  const frame = (async () => {
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.src = url
    await once(video, 'loadeddata')
    const target = Math.min(VIDEO_THUMBNAIL_SEEK_SECONDS, video.duration / 2)
    if (Number.isFinite(target) && target > 0) {
      const seeked = once(video, 'seeked')
      video.currentTime = target
      await seeked
    }
    const scale = Math.min(
      1,
      VIDEO_THUMBNAIL_MAX_SIDE / Math.max(video.videoWidth, video.videoHeight),
    )
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error('No frame could be drawn')),
        'image/jpeg',
        VIDEO_THUMBNAIL_QUALITY,
      ),
    )
  })()
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error('The video took too long to load')),
      VIDEO_THUMBNAIL_TIMEOUT_MS,
    ),
  )
  try {
    return await Promise.race([frame, timeout])
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

/**
 * Pictures for the files that need one (see {@link needsThumbnail}): a JPEG copy of a HEIC
 * photo, or a frame of a video. They are made when first asked for and only live in memory;
 * the files themselves are left as they are.
 */
export function createThumbnailMaker(onReady: (id: string) => void) {
  const made = new Map<string, { stamp: string; url: string }>()
  const pending = new Set<string>()
  // Files that couldn't be decoded, so they aren't tried again.
  const failed = new Set<string>()
  // One at a time: decoding runs on the page's own thread.
  let queue: Promise<unknown> = Promise.resolve()

  async function make(id: string, file: File, stamp: string) {
    const blob = await (isVideoFile(file)
      ? videoFrameToJpeg(file)
      : heicToJpeg(file))
    const old = made.get(id)
    if (old) URL.revokeObjectURL(old.url)
    made.set(id, { stamp, url: URL.createObjectURL(blob) })
  }

  /**
   * The link of the file's picture, or undefined while it is still being made
   * (`onReady` is called when it is, so the link can be asked for again).
   */
  function linkFor(id: string, file: File): string | undefined {
    const stamp = `${file.lastModified}:${file.size}`
    const known = made.get(id)
    if (known?.stamp === stamp) return known.url
    const key = `${id}:${stamp}`
    if (pending.has(key) || failed.has(key)) return undefined
    pending.add(key)
    queue = queue
      .then(() => make(id, file, stamp))
      .then(() => onReady(id))
      .catch(() => failed.add(key))
      .finally(() => pending.delete(key))
    return undefined
  }

  return { linkFor }
}

import { isHeic } from '../drive/api'
import {
  HEIC_JPEG_QUALITY,
  LOCAL_MIME_BY_EXTENSION,
  LOCAL_THUMBNAIL_CONCURRENCY,
  LOCAL_THUMBNAIL_MIN_BYTES,
  LOCAL_THUMBNAIL_QUALITY,
  LOCAL_THUMBNAIL_WAVE_GAP_MS,
  LOCAL_THUMBNAIL_WIDTH,
  THUMBNAIL_CACHE_VERSION,
  VIDEO_THUMBNAIL_MAX_SIDE,
  VIDEO_THUMBNAIL_QUALITY,
  VIDEO_THUMBNAIL_SEEK_SECONDS,
  VIDEO_THUMBNAIL_TIMEOUT_MS,
} from './constants'
import { readCachedThumbnail, saveCachedThumbnail } from './thumbnailCache'

const isVideoFile = (file: File) =>
  file.type.startsWith('video/') ||
  LOCAL_MIME_BY_EXTENSION[
    file.name.split('.').pop()?.toLowerCase() ?? ''
  ]?.startsWith('video/') === true

const isHeicFile = (file: File) =>
  isHeic({ mimeType: file.type, name: file.name })

/** Big pictures would be decoded in full for every tile of the grid, so they get a small copy. */
const isLargeImage = (file: File) =>
  file.size >= LOCAL_THUMBNAIL_MIN_BYTES &&
  file.type.startsWith('image/') &&
  !isHeicFile(file)

/**
 * Whether the file's own URL is no good as its tile: browsers can't show HEIC photos and
 * videos as pictures, and big pictures are slow to decode.
 */
export const needsThumbnail = (file: File) =>
  isHeicFile(file) || isVideoFile(file) || isLargeImage(file)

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

/** A small copy of the picture; the file itself is used when the browser can't resize it. */
async function shrink(file: File): Promise<Blob> {
  try {
    // Resizing while decoding keeps the full-size bitmap from ever being held.
    const bitmap = await createImageBitmap(file, {
      resizeWidth: LOCAL_THUMBNAIL_WIDTH,
      resizeQuality: 'low',
    })
    try {
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
      return await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (blob) =>
            blob ? resolve(blob) : reject(new Error('No picture was made')),
          'image/webp',
          LOCAL_THUMBNAIL_QUALITY,
        ),
      )
    } finally {
      bitmap.close()
    }
  } catch {
    return file
  }
}

/**
 * Runs the tasks of the latest wave first (the tiles on screen now) and, within a wave,
 * in the order they were added, so tiles fill in from the top.
 */
function createLane(limit: number) {
  const waiting: { task: () => Promise<void>; wave: number; order: number }[] =
    []
  let active = 0
  function next() {
    let best = 0
    waiting.forEach((item, i) => {
      const top = waiting[best]
      if (
        item.wave > top.wave ||
        (item.wave === top.wave && item.order < top.order)
      )
        best = i
    })
    return waiting.splice(best, 1)[0]
  }
  function pump() {
    while (active < limit && waiting.length) {
      active++
      void next()
        .task()
        .finally(() => {
          active--
          pump()
        })
    }
  }
  return (task: () => Promise<void>, wave: number, order: number) => {
    waiting.push({ task, wave, order })
    pump()
  }
}

/**
 * Pictures for the files that need one (see {@link needsThumbnail}): a JPEG copy of a HEIC
 * photo, a frame of a video, or a small copy of a big picture. They are made when first
 * asked for and only live in memory; the files themselves are left as they are.
 */
export function createThumbnailMaker(onReady: (id: string) => void) {
  const made = new Map<string, { stamp: string; url: string }>()
  const pending = new Set<string>()
  // Files that couldn't be decoded, so they aren't tried again.
  const failed = new Set<string>()
  // Requests close together form a wave; see createLane.
  let wave = 0
  let order = 0
  let lastAskedAt = 0
  // HEIC and video decoding runs on the page's own thread, so those are made one at a time.
  const heavyLane = createLane(1)
  const imageLane = createLane(LOCAL_THUMBNAIL_CONCURRENCY)

  async function generate(file: File) {
    return isVideoFile(file)
      ? videoFrameToJpeg(file)
      : isHeicFile(file)
        ? heicToJpeg(file)
        : shrink(file)
  }

  function publish(id: string, stamp: string, blob: Blob) {
    const old = made.get(id)
    if (old) URL.revokeObjectURL(old.url)
    made.set(id, { stamp, url: URL.createObjectURL(blob) })
    onReady(id)
  }

  async function make(id: string, file: File, stamp: string, key: string) {
    const blob = await generate(file)
    // A file used as it is (the browser couldn't resize it) isn't worth keeping.
    if (blob !== file) void saveCachedThumbnail(key, blob)
    publish(id, stamp, blob)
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
    const now = Date.now()
    if (now - lastAskedAt > LOCAL_THUMBNAIL_WAVE_GAP_MS) wave++
    lastAskedAt = now
    const asked = { wave, order: order++ }
    const lane = isLargeImage(file) ? imageLane : heavyLane
    // Pictures kept from an earlier visit skip the lanes, as reading them is cheap.
    void readCachedThumbnail(`${THUMBNAIL_CACHE_VERSION}:${key}`)
      .then((cached) => {
        if (cached) {
          publish(id, stamp, cached)
          pending.delete(key)
          return
        }
        lane(
          () =>
            make(id, file, stamp, `${THUMBNAIL_CACHE_VERSION}:${key}`)
              .catch(() => {
                failed.add(key)
              })
              .finally(() => pending.delete(key)),
          asked.wave,
          asked.order,
        )
      })
    return undefined
  }

  return { linkFor }
}

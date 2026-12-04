import { HEIC_JPEG_QUALITY } from './constants'

/**
 * Browsers can't show HEIC, so photos of this type are converted to JPEG for display.
 * The files themselves are left as they are; the converted copies only live in memory.
 */
export function createHeicConverter(onReady: (id: string) => void) {
  const converted = new Map<string, { stamp: string; url: string }>()
  const pending = new Set<string>()
  // Photos the decoder gave up on, so they aren't tried again.
  const failed = new Set<string>()
  // One conversion at a time: decoding runs on the page's own thread.
  let queue: Promise<unknown> = Promise.resolve()

  async function convert(id: string, file: File, stamp: string) {
    const { heicTo } = await import('heic-to')
    const blob = await heicTo({
      blob: file,
      type: 'image/jpeg',
      quality: HEIC_JPEG_QUALITY,
    })
    const old = converted.get(id)
    if (old) URL.revokeObjectURL(old.url)
    converted.set(id, { stamp, url: URL.createObjectURL(blob) })
  }

  /**
   * The link of the photo's JPEG, or undefined while it is still being converted
   * (`onReady` is called when it is, so the link can be asked for again).
   */
  function linkFor(id: string, file: File): string | undefined {
    const stamp = `${file.lastModified}:${file.size}`
    const known = converted.get(id)
    if (known?.stamp === stamp) return known.url
    const key = `${id}:${stamp}`
    if (pending.has(key) || failed.has(key)) return undefined
    pending.add(key)
    queue = queue
      .then(() => convert(id, file, stamp))
      .then(() => onReady(id))
      .catch(() => failed.add(key))
      .finally(() => pending.delete(key))
    return undefined
  }

  return { linkFor }
}

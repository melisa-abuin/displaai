import {
  DEVICE_DIRECTORY,
  LOCAL_MIME_BY_EXTENSION,
  LOCAL_SIDECAR_NAME,
  PHOTO_PICKER_ACCEPT,
} from './constants'

/** Whether this browser has storage of its own where photos can be kept. */
export const isDeviceStorageSupported = () =>
  typeof navigator !== 'undefined' &&
  typeof navigator.storage?.getDirectory === 'function'

export async function openDeviceDirectory() {
  // Asks the browser not to clear the photos when it runs low on space.
  void navigator.storage.persist?.()
  const root = await navigator.storage.getDirectory()
  return root.getDirectoryHandle(DEVICE_DIRECTORY, { create: true })
}

/** Throws the photos away, freeing the space they took. */
export async function clearDeviceDirectory() {
  const root = await navigator.storage.getDirectory()
  try {
    await root.removeEntry(DEVICE_DIRECTORY, { recursive: true })
  } catch {
    // Nothing was added.
  }
}

/** Must be called from a click: opens the photo picker of the device. */
export function pickPhotoFiles(): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.accept = PHOTO_PICKER_ACCEPT
    input.addEventListener('change', () => resolve(Array.from(input.files ?? [])))
    input.addEventListener('cancel', () => resolve([]))
    input.click()
  })
}

const extensionOf = (name: string) =>
  name.split('.').pop()?.toLowerCase() ?? ''

/** A name the folder can list: pickers sometimes hand out files without a usable extension. */
function listableName(file: File) {
  if (extensionOf(file.name) in LOCAL_MIME_BY_EXTENSION) return file.name
  const extension = Object.keys(LOCAL_MIME_BY_EXTENSION).find(
    (ext) => LOCAL_MIME_BY_EXTENSION[ext] === file.type,
  )
  return extension ? `${file.name}.${extension}` : undefined
}

async function uniqueName(dir: FileSystemDirectoryHandle, name: string) {
  const dot = name.lastIndexOf('.')
  const stem = dot > 0 ? name.slice(0, dot) : name
  const extension = dot > 0 ? name.slice(dot) : ''
  let candidate = name
  for (let n = 2; ; n++) {
    try {
      await dir.getFileHandle(candidate)
    } catch {
      return candidate
    }
    candidate = `${stem} (${n})${extension}`
  }
}

async function write(handle: FileSystemFileHandle, data: Blob | string) {
  const writable = await handle.createWritable()
  try {
    await writable.write(data)
  } finally {
    await writable.close()
  }
}

/**
 * Copies the photos into the folder. A copy gets today's date as its modified time,
 * so the original dates are kept in the folder's sidecar, which the local source reads.
 */
export async function saveFilesTo(
  dir: FileSystemDirectoryHandle,
  files: readonly File[],
) {
  let sidecar: { modified?: Record<string, number> } = {}
  try {
    const file = await (await dir.getFileHandle(LOCAL_SIDECAR_NAME)).getFile()
    sidecar = JSON.parse(await file.text()) as typeof sidecar
  } catch {
    // No sidecar yet.
  }
  const modified = (sidecar.modified ??= {})
  let saved = 0
  for (const file of files) {
    const wanted = listableName(file)
    if (!wanted) continue
    const name = await uniqueName(dir, wanted)
    await write(await dir.getFileHandle(name, { create: true }), file)
    modified[name] = file.lastModified
    saved++
  }
  if (saved > 0)
    await write(
      await dir.getFileHandle(LOCAL_SIDECAR_NAME, { create: true }),
      JSON.stringify(sidecar),
    )
  return saved
}

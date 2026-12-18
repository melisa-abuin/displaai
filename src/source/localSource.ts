import { tagKey } from '../drive/api'
import type {
  ChangeSet,
  IndexedFolder,
  IndexedPhoto,
  LocalRoot,
  MediaSource,
  ScanProgress,
} from '../interfaces'
import { createThumbnailMaker, needsThumbnail } from './localThumbnails'
import { createLocationFinder } from './photoLocation'
import {
  LOCAL_ID_PATTERN,
  LOCAL_MIME_BY_EXTENSION,
  LOCAL_SIDECAR_NAME,
  LOCAL_SKIPPED_FOLDERS,
  LOCAL_TRASH_NAME,
} from './constants'

/** Thrown by `listChanges`: a folder has no change feed, so it is listed again instead. */
class RescanError extends Error {
  constructor() {
    super('Local folders are rescanned')
  }
}

interface Sidecar {
  /** Properties (the tags) per photo path, relative to the folder holding the sidecar. */
  photos: Record<string, Record<string, string>>
  /** Original modified time (ms) per photo path, for photos copied into the app's storage. */
  modified?: Record<string, number>
}

// Every id starts with the key of the picked folder it lives in.
const joinId = (parentId: string, name: string) => `${parentId}/${name}`

const splitId = (id: string) => {
  const slash = id.lastIndexOf('/')
  return { parentId: id.slice(0, slash), name: id.slice(slash + 1) }
}

const rootKeyOf = (id: string) => id.split('/', 1)[0]

/** Whether the id belongs to a folder on this computer (rather than to Drive). */
export const isLocalId = (id: string) => LOCAL_ID_PATTERN.test(id)

const relativePath = (id: string) => id.slice(rootKeyOf(id).length + 1)

function mimeOf(name: string): string | undefined {
  return LOCAL_MIME_BY_EXTENSION[name.split('.').pop()?.toLowerCase() ?? '']
}

async function writeFile(handle: FileSystemFileHandle, data: Blob) {
  const writable = await handle.createWritable()
  try {
    await writable.write(data)
  } finally {
    await writable.close()
  }
}

async function exists(dir: FileSystemDirectoryHandle, name: string) {
  try {
    await dir.getFileHandle(name)
    return true
  } catch {
    return false
  }
}

/** A {@link MediaSource} backed by folders on this computer. */
export function createLocalSource(
  roots: readonly LocalRoot[],
  /** Called when a photo that had no thumbnail yet (a HEIC being converted) has one. */
  onThumbnailReady: (photoId: string) => void = () => {},
): MediaSource {
  const handles = new Map(roots.map((root) => [root.key, root.handle]))
  const thumbnails = createThumbnailMaker(onThumbnailReady)
  // Ids are paths; a renamed photo keeps its id until the next scan.
  const renamed = new Map<string, string>()
  const urls = new Map<string, { url: string; stamp: string }>()
  const sidecars = new Map<string, Sidecar>()
  const saving = new Map<string, Promise<unknown>>()

  const pathOf = (id: string) => renamed.get(id) ?? id

  function rootOf(id: string) {
    const root = handles.get(rootKeyOf(id))
    if (!root) throw new Error('This folder is no longer connected.')
    return root
  }

  async function dirOf(folderId: string) {
    let dir = rootOf(folderId)
    for (const part of folderId.split('/').slice(1))
      dir = await dir.getDirectoryHandle(part)
    return dir
  }

  async function locate(id: string) {
    const { parentId, name } = splitId(pathOf(id))
    const dir = await dirOf(parentId)
    return { parentId, dir, name, handle: await dir.getFileHandle(name) }
  }

  async function loadSidecar(key: string): Promise<Sidecar> {
    const known = sidecars.get(key)
    if (known) return known
    let sidecar: Sidecar = { photos: {} }
    try {
      const file = await (
        await handles.get(key)!.getFileHandle(LOCAL_SIDECAR_NAME)
      ).getFile()
      sidecar = JSON.parse(await file.text()) as Sidecar
    } catch {
      // No sidecar yet.
    }
    sidecar.photos ??= {}
    sidecars.set(key, sidecar)
    return sidecar
  }

  // Saves are chained so concurrent tag edits can't overwrite each other.
  function saveSidecar(key: string) {
    const data = JSON.stringify(sidecars.get(key))
    const next = (saving.get(key) ?? Promise.resolve()).then(async () =>
      writeFile(
        await handles
          .get(key)!
          .getFileHandle(LOCAL_SIDECAR_NAME, { create: true }),
        new Blob([data], { type: 'application/json' }),
      ),
    )
    saving.set(key, next)
    return next
  }

  function urlFor(id: string, file: File) {
    // Browsers can't show these as pictures, so they get one made once it is needed.
    if (needsThumbnail(file)) return thumbnails.linkFor(id, file)
    const stamp = `${file.lastModified}:${file.size}`
    const known = urls.get(id)
    if (known?.stamp === stamp) return known.url
    if (known) URL.revokeObjectURL(known.url)
    const url = URL.createObjectURL(file)
    urls.set(id, { url, stamp })
    return url
  }

  async function moveFile(
    handle: FileSystemFileHandle,
    toDir: FileSystemDirectoryHandle,
    fromDir: FileSystemDirectoryHandle,
    toName: string,
  ) {
    const move = (
      handle as unknown as { move?: (...a: unknown[]) => Promise<void> }
    ).move
    if (move) {
      try {
        await move.call(handle, toDir, toName)
        return
      } catch {
        // Not supported for this folder; copy instead.
      }
    }
    const file = await handle.getFile()
    await writeFile(await toDir.getFileHandle(toName, { create: true }), file)
    await fromDir.removeEntry(handle.name)
  }

  async function scanRoot(
    root: LocalRoot,
    photos: IndexedPhoto[],
    folders: IndexedFolder[],
    locations: ReturnType<typeof createLocationFinder>,
    onProgress: () => void,
  ) {
    const { photos: tags, modified } = await loadSidecar(root.key)
    folders.push({ id: root.key, name: root.name, ownedByMe: true })
    // A folder that was picked on its own before its parent was has its own
    // sidecar; its tags move into the parent's so they aren't lost.
    const adoptNestedSidecar = async (
      dir: FileSystemDirectoryHandle,
      id: string,
    ) => {
      let nested: Sidecar
      try {
        const file = await (await dir.getFileHandle(LOCAL_SIDECAR_NAME)).getFile()
        nested = JSON.parse(await file.text()) as Sidecar
      } catch {
        return
      }
      const prefix = relativePath(id)
      for (const [path, properties] of Object.entries(nested.photos ?? {}))
        tags[`${prefix}/${path}`] ??= properties
      await saveSidecar(root.key)
      await dir.removeEntry(LOCAL_SIDECAR_NAME)
    }
    const walk = async (dir: FileSystemDirectoryHandle, id: string) => {
      if (id !== root.key) await adoptNestedSidecar(dir, id).catch(() => {})
      const files: FileSystemFileHandle[] = []
      const subfolders: FileSystemDirectoryHandle[] = []
      for await (const entry of dir.values()) {
        if (entry.name.startsWith('.')) continue
        if (entry.kind === 'directory') {
          if (!LOCAL_SKIPPED_FOLDERS.includes(entry.name.toLowerCase()))
            subfolders.push(entry as FileSystemDirectoryHandle)
        } else if (mimeOf(entry.name)) files.push(entry as FileSystemFileHandle)
      }
      await Promise.all(
        files.map(async (handle) => {
          const file = await handle.getFile()
          const photoId = joinId(id, handle.name)
          const location = await locations.find(photoId, file)
          photos.push({
            id: photoId,
            name: handle.name,
            mimeType: mimeOf(handle.name)!,
            parents: [id],
            imageMediaMetadata: location ? { location } : undefined,
            // Made when first shown, not for the whole library at once.
            thumbnailLink: needsThumbnail(file)
              ? undefined
              : urlFor(photoId, file),
            // Object URLs die with the page, so a persisted one must always be refreshed.
            thumbnailAt: 0,
            createdTime: new Date(
              modified?.[relativePath(photoId)] ?? file.lastModified,
            ).toISOString(),
            size: String(file.size),
            appProperties: tags[relativePath(photoId)],
          })
        }),
      )
      for (const sub of subfolders)
        folders.push({
          id: joinId(id, sub.name),
          name: sub.name,
          parents: [id],
          ownedByMe: true,
        })
      onProgress()
      await Promise.all(
        subfolders.map((sub) => walk(sub, joinId(id, sub.name))),
      )
    }
    await walk(root.handle, root.key)
  }

  async function scan(onProgress?: (progress: ScanProgress) => void) {
    renamed.clear()
    const photos: IndexedPhoto[] = []
    const folders: IndexedFolder[] = []
    const report = () =>
      onProgress?.({ kind: 'local', count: photos.length + folders.length })
    report()
    const locations = createLocationFinder()
    // A folder that can't be read must not hide the others.
    await Promise.all(
      roots.map((root) =>
        scanRoot(root, photos, folders, locations, report).catch(
          () => undefined,
        ),
      ),
    )
    await locations.save()
    return { photos, folders }
  }

  return {
    kind: 'local',
    getCursor: async () => String(Date.now()),
    listAll: scan,
    listChanges: (): Promise<ChangeSet> => Promise.reject(new RescanError()),
    isCursorInvalid: (error) => error instanceof RescanError,
    async fetchBlob(photoId) {
      return (await locate(photoId)).handle.getFile()
    },
    async fetchThumbnailLinks(photoIds) {
      const result = new Map<string, string | undefined>()
      // Files are opened together, so the thumbnails can all start at once.
      const files = await Promise.all(
        photoIds.map((id) =>
          locate(id)
            .then(({ handle }) => handle.getFile())
            .catch(() => undefined),
        ),
      )
      photoIds.forEach((id, i) => {
        const file = files[i]
        if (!file) return
        const link = urlFor(id, file)
        if (link) result.set(id, link)
      })
      return result
    },
    // Browsers can't decode HEIC, so there is nothing to rotate.
    fetchHeicTransform: async () => null,
    async updateTags(photoId, change) {
      const key = rootKeyOf(photoId)
      const { photos } = await loadSidecar(key)
      const path = relativePath(pathOf(photoId))
      const properties = { ...photos[path] }
      for (const tag of change.remove ?? []) delete properties[tagKey(tag)]
      for (const tag of change.add ?? []) properties[tagKey(tag)] = tag
      if (Object.keys(properties).length) photos[path] = properties
      else delete photos[path]
      await saveSidecar(key)
      return properties
    },
    async renamePhoto(photoId, name) {
      const { parentId, dir, name: current, handle } = await locate(photoId)
      if (name === current) return name
      if (await exists(dir, name))
        throw new Error(`"${name}" already exists in this folder.`)
      await moveFile(handle, dir, dir, name)
      const key = rootKeyOf(photoId)
      const from = relativePath(pathOf(photoId))
      const to = relativePath(joinId(parentId, name))
      renamed.set(photoId, joinId(parentId, name))
      const { photos, modified } = await loadSidecar(key)
      let changed = false
      if (photos[from]) {
        photos[to] = photos[from]
        delete photos[from]
        changed = true
      }
      if (modified?.[from] !== undefined) {
        modified[to] = modified[from]
        delete modified[from]
        changed = true
      }
      if (changed) await saveSidecar(key)
      return name
    },
    async trashPhoto(photoId) {
      const { dir, name, handle } = await locate(photoId)
      const key = rootKeyOf(photoId)
      const trash = await rootOf(photoId).getDirectoryHandle(LOCAL_TRASH_NAME, {
        create: true,
      })
      await moveFile(handle, trash, dir, `${Date.now()}-${name}`)
      const { photos } = await loadSidecar(key)
      const path = relativePath(pathOf(photoId))
      if (photos[path]) {
        delete photos[path]
        await saveSidecar(key)
      }
    },
    async uploadImage(file) {
      if (file.replaceId) {
        await writeFile((await locate(file.replaceId)).handle, file.blob)
        return file.replaceId
      }
      const parentId = file.parentId ?? roots[0]?.key
      if (!parentId) throw new Error('No folder is connected.')
      const dir = await dirOf(parentId)
      const dot = file.name.lastIndexOf('.')
      const stem = dot > 0 ? file.name.slice(0, dot) : file.name
      const extension = dot > 0 ? file.name.slice(dot) : ''
      let name = file.name
      for (let n = 2; await exists(dir, name); n++)
        name = `${stem} (${n})${extension}`
      await writeFile(
        await dir.getFileHandle(name, { create: true }),
        file.blob,
      )
      const id = joinId(parentId, name)
      if (file.appProperties && Object.keys(file.appProperties).length) {
        const key = rootKeyOf(id)
        ;(await loadSidecar(key)).photos[relativePath(id)] = file.appProperties
        await saveSidecar(key)
      }
      return id
    },
    getAccountLabel: async () =>
      roots.length === 1 ? roots[0].name : `${roots.length} folders`,
  }
}

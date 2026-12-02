import type {
  ChangeSet,
  IndexedFolder,
  IndexedPhoto,
  MediaSource,
  ScanProgress,
  SourceKind,
} from '../interfaces'
import { isLocalId } from './localSource'

type Cursors = Partial<Record<SourceKind, string>>

/** Thrown by `listChanges` when the cursor wasn't made by a merged source. */
class InvalidMergedCursorError extends Error {
  constructor() {
    super('The saved cursor is not a merged one')
  }
}

const OWNS: Record<SourceKind, (id: string) => boolean> = {
  local: isLocalId,
  drive: (id) => !isLocalId(id),
}

function parseCursors(cursor: string): Cursors {
  try {
    const parsed: unknown = JSON.parse(cursor)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
      return parsed as Cursors
  } catch {
    // Handled below.
  }
  throw new InvalidMergedCursorError()
}

const isPart = (
  source: MediaSource,
): source is MediaSource & { kind: SourceKind } => source.kind !== 'merged'

/**
 * Presents several sources as one library. Each keeps its own sync cursor, so
 * Drive can sync incrementally while folders on this computer are rescanned.
 */
export function createMergedSource(
  sources: readonly MediaSource[],
): MediaSource {
  const parts = sources.filter(isPart)
  const byKind = new Map(parts.map((part) => [part.kind, part]))

  /** Lists everything a part holds, then tells it is done so its count stops showing. */
  async function listPart(
    part: MediaSource & { kind: SourceKind },
    onProgress?: (progress: ScanProgress) => void,
  ) {
    let count = 0
    const all = await part.listAll((progress) => {
      count = progress.count
      onProgress?.(progress)
    })
    onProgress?.({ kind: part.kind, count, done: true })
    return all
  }

  function partOf(id: string) {
    const part = parts.find((candidate) => OWNS[candidate.kind](id))
    if (!part) throw new Error('This photo is no longer connected.')
    return part
  }

  return {
    kind: 'merged',
    async getCursor() {
      const cursors: Cursors = {}
      await Promise.all(
        parts.map(async (part) => {
          cursors[part.kind] = await part.getCursor()
        }),
      )
      return JSON.stringify(cursors)
    },
    async listAll(onProgress) {
      const all = await Promise.all(
        parts.map((part) => listPart(part, onProgress)),
      )
      return {
        photos: all.flatMap((result) => result.photos),
        folders: all.flatMap((result) => result.folders),
      }
    },
    async listChanges(cursor, onProgress): Promise<ChangeSet> {
      const saved = parseCursors(cursor)
      const next: Cursors = {}
      const photos: IndexedPhoto[] = []
      const folders: IndexedFolder[] = []
      const removedIds: string[] = []
      // What a connection that is gone, or listed afresh, left in the index must go.
      const replaced = new Set<SourceKind>(
        (Object.keys(saved) as SourceKind[]).filter(
          (kind) => !byKind.has(kind),
        ),
      )

      async function relist(part: MediaSource & { kind: SourceKind }) {
        // The cursor comes first so anything changed during the listing is replayed afterwards.
        next[part.kind] = await part.getCursor()
        const all = await listPart(part, onProgress)
        photos.push(...all.photos)
        folders.push(...all.folders)
        replaced.add(part.kind)
      }

      await Promise.all(
        parts.map(async (part) => {
          const from = saved[part.kind]
          if (from === undefined) return relist(part)
          try {
            const changes = await part.listChanges(from)
            next[part.kind] = changes.cursor
            photos.push(...changes.photos)
            folders.push(...changes.folders)
            removedIds.push(...changes.removedIds)
          } catch (error) {
            if (!part.isCursorInvalid(error)) throw error
            await relist(part)
          }
        }),
      )

      return {
        photos,
        folders,
        removedIds,
        cursor: JSON.stringify(next),
        replaced: (id) => [...replaced].some((kind) => OWNS[kind](id)),
      }
    },
    isCursorInvalid: (error) => error instanceof InvalidMergedCursorError,
    fetchBlob: (photoId) => partOf(photoId).fetchBlob(photoId),
    async fetchThumbnailLinks(photoIds) {
      const result = new Map<string, string | undefined>()
      await Promise.allSettled(
        parts.map(async (part) => {
          const ids = photoIds.filter(OWNS[part.kind])
          if (!part.fetchThumbnailLinks || ids.length === 0) return
          for (const [id, link] of await part.fetchThumbnailLinks(ids))
            result.set(id, link)
        }),
      )
      return result
    },
    fetchHeicTransform: (photoId) =>
      partOf(photoId).fetchHeicTransform(photoId),
    updateTags: (photoId, change) =>
      partOf(photoId).updateTags(photoId, change),
    renamePhoto: (photoId, name) => partOf(photoId).renamePhoto(photoId, name),
    trashPhoto: (photoId) => partOf(photoId).trashPhoto(photoId),
    uploadImage(file) {
      // Where the file goes follows its folder or the photo it replaces; otherwise the first connection.
      const target = file.replaceId ?? file.parentId
      const part = target ? partOf(target) : parts[0]
      if (!part) throw new Error('Nothing is connected.')
      return part.uploadImage(file)
    },
    async getAccountLabel() {
      const labels = await Promise.allSettled(
        parts.map((part) => part.getAccountLabel()),
      )
      return (
        labels
          .flatMap((label) =>
            label.status === 'fulfilled' && label.value ? [label.value] : [],
          )
          .join(' · ') || null
      )
    },
  }
}

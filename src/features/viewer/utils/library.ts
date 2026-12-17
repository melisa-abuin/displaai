import { descendantIds } from '../../../drive/folderTree'
import type {
  ConnectedAlbum,
  ConnectedFolder,
  CustomView,
  FolderIndex,
  LibraryAlbum,
  TagFilter,
} from '../../../interfaces'

export const ownFilter = (view: CustomView): TagFilter => ({
  tags: view.tags,
  exclude: view.exclude,
  match: view.match,
})

export const holdsPhotos = (index: FolderIndex, id: string) =>
  (index.byId.get(id)?.photoCount ?? 0) > 0

// Connected folders that still exist, with the ids of the photos' folders they cover.
export function buildAlbums(
  index: FolderIndex,
  entries: readonly ConnectedFolder[],
): ConnectedAlbum[] {
  return entries.flatMap(({ id, recursive }) => {
    const folder = index.byId.get(id)
    if (!folder) return []
    return [
      {
        folder: {
          ...folder,
          photoCount: recursive ? folder.totalCount : folder.photoCount,
        },
        ids: recursive ? descendantIds(index, id) : [id],
      },
    ]
  })
}

// The sidebar entries: connected folders, with the subfolders of recursive ones beneath them.
export function buildNavItems(
  index: FolderIndex,
  albums: readonly ConnectedAlbum[],
  entries: readonly ConnectedFolder[],
): LibraryAlbum[] {
  const topLevel = new Set(albums.map((album) => album.folder.id))
  const seen = new Set<string>()
  const items: LibraryAlbum[] = []
  const addSubfolders = (parentId: string, depth: number) => {
    for (const child of index.children.get(parentId) ?? []) {
      if (topLevel.has(child.id) || seen.has(child.id)) continue
      seen.add(child.id)
      items.push({
        folder: { ...child, photoCount: child.totalCount },
        ids: descendantIds(index, child.id),
        depth,
      })
      addSubfolders(child.id, depth + 1)
    }
  }
  const recursive = new Set(entries.filter((e) => e.recursive).map((e) => e.id))
  for (const album of albums) {
    seen.add(album.folder.id)
    items.push({ ...album, depth: 0 })
    if (recursive.has(album.folder.id)) addSubfolders(album.folder.id, 1)
  }
  return items
}

// Only folders that directly hold photos get a section, ordered by path.
export function sortedPhotoFolders(
  index: FolderIndex,
  ids: readonly string[],
): string[] {
  return ids
    .filter((id) => holdsPhotos(index, id))
    .sort((a, b) =>
      index.byId.get(a)!.path.localeCompare(index.byId.get(b)!.path),
    )
}

// A view's folders (with everything inside, only those enabled in Manage folders),
// or every enabled folder when it picked none.
export function viewFolderIds(
  index: FolderIndex,
  view: CustomView,
  allIds: readonly string[],
): string[] {
  const ids = new Set<string>()
  if (view.folders.length === 0) {
    for (const id of allIds) ids.add(id)
  } else {
    const enabled = new Set(allIds)
    for (const { id } of view.folders)
      if (index.byId.has(id))
        for (const d of descendantIds(index, id)) if (enabled.has(d)) ids.add(d)
  }
  return [...ids].filter((id) => holdsPhotos(index, id))
}

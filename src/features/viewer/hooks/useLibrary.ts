import { useMemo } from 'react'
import { buildFolderIndex } from '../../../drive/folderTree'
import { useFolders } from '../../../drive/hooks'
import type { ConnectedFolder } from '../../../interfaces'
import { buildAlbums, buildNavItems } from '../utils/library'

/** The folder index and the connected folders derived from it, ready for the sidebar and gallery. */
export function useLibrary(entries: readonly ConnectedFolder[]) {
  const folders = useFolders()

  const index = useMemo(
    () => (folders.data ? buildFolderIndex(folders.data) : undefined),
    [folders.data],
  )
  const albums = useMemo(
    () => (index ? buildAlbums(index, entries) : undefined),
    [index, entries],
  )
  const navItems = useMemo(
    () => (index && albums ? buildNavItems(index, albums, entries) : undefined),
    [index, albums, entries],
  )
  const allIds = useMemo(
    () => [...new Set((albums ?? []).flatMap((album) => album.ids))],
    [albums],
  )
  const allPhotosCount = useMemo(() => {
    if (!index || !albums) return undefined
    return allIds.reduce(
      (sum, id) => sum + (index.byId.get(id)?.photoCount ?? 0),
      0,
    )
  }, [index, albums, allIds])
  const hasConnected = albums ? albums.length > 0 : entries.length > 0

  return {
    folders,
    index,
    albums,
    navItems,
    allIds,
    allPhotosCount,
    hasConnected,
  }
}

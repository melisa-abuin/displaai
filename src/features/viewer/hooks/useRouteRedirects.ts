import { useEffect, useMemo } from 'react'
import { folderChain } from '../../../drive/folderTree'
import type { FolderIndex, LibraryAlbum } from '../../../interfaces'
import { paths, useNavigate, type Route } from '../../../lib/router'
import { routeTargets } from '../utils/routeTargets'

interface RedirectState {
  route: Route
  index: FolderIndex | undefined
  navItems: LibraryAlbum[] | undefined
  hasConnected: boolean
  hasActiveAlbum: boolean
  hasMapAlbum: boolean
  hasActiveView: boolean
  hasPeekFolder: boolean
}

/** Sends the user somewhere valid when the URL points at something missing or not yet set up. */
export function useRouteRedirects({
  route,
  index,
  navItems,
  hasConnected,
  hasActiveAlbum,
  hasMapAlbum,
  hasActiveView,
  hasPeekFolder,
}: RedirectState) {
  const navigate = useNavigate()
  const { isMapRoute, isGalleryRoute, mapFolderId, viewId } =
    routeTargets(route)
  const needsFolders = isGalleryRoute || isMapRoute
  const peekMissing = route.name === 'peek' && !!index && !hasPeekFolder
  const foldersPath = route.name === 'folders' ? route.path : undefined
  const foldersUrl = foldersPath ? paths.foldersAt(foldersPath) : undefined
  const managerFolderId = foldersPath?.at(-1) ?? null
  // The URL for the folder manager's current folder, once folders have loaded.
  const canonicalFoldersUrl = useMemo(() => {
    if (!index || managerFolderId === null) return undefined
    const chain = folderChain(index, managerFolderId)
    return paths.foldersAt(chain.map((folder) => folder.id))
  }, [index, managerFolderId])

  // Nothing is set up yet, so send the user to pick folders; unknown URLs go home.
  useEffect(() => {
    if (route.name === 'notFound') navigate(paths.gallery, { replace: true })
    else if (needsFolders && !hasConnected)
      navigate(paths.folders, { replace: true })
    else if (route.name === 'album' && navItems && !hasActiveAlbum)
      navigate(paths.gallery, { replace: true })
    else if (mapFolderId !== null && navItems && !hasMapAlbum)
      navigate(paths.map, { replace: true })
    else if (viewId !== undefined && !hasActiveView)
      navigate(isMapRoute ? paths.map : paths.gallery, { replace: true })
    else if (peekMissing) navigate(paths.folders, { replace: true })
    else if (foldersUrl && index && managerFolderId !== null) {
      // Fix stale or hand-edited folder paths.
      const target = canonicalFoldersUrl ?? paths.folders
      if (target !== foldersUrl) navigate(target, { replace: true })
    }
  }, [
    route.name,
    needsFolders,
    hasConnected,
    navItems,
    hasActiveAlbum,
    mapFolderId,
    hasMapAlbum,
    viewId,
    isMapRoute,
    hasActiveView,
    peekMissing,
    foldersUrl,
    index,
    managerFolderId,
    canonicalFoldersUrl,
    navigate,
  ])
}

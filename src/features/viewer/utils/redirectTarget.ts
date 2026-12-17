import { folderChain } from '../../../drive/folderTree'
import type { FolderIndex } from '../../../interfaces'
import { paths, type Route } from '../../../lib/router'
import { routeTargets } from './routeTargets'

export interface RedirectState {
  route: Route
  index: FolderIndex | undefined
  hasConnected: boolean
  /** The sidebar entries have loaded, so a missing album really is missing. */
  hasNavItems: boolean
  hasActiveAlbum: boolean
  hasMapAlbum: boolean
  hasActiveView: boolean
  hasPeekFolder: boolean
}

/** The page the URL should be replaced with, or undefined when it is fine as it is. */
export function redirectTarget(state: RedirectState): string | undefined {
  const { route, index } = state
  const { isMapRoute, isGalleryRoute, mapFolderId, viewId } =
    routeTargets(route)

  if (route.name === 'notFound') return paths.gallery

  // Nothing is set up yet, so send the user to pick folders.
  if ((isGalleryRoute || isMapRoute) && !state.hasConnected)
    return paths.folders

  if (route.name === 'album' && state.hasNavItems && !state.hasActiveAlbum)
    return paths.gallery
  if (mapFolderId !== null && state.hasNavItems && !state.hasMapAlbum)
    return paths.map
  if (viewId !== undefined && !state.hasActiveView)
    return isMapRoute ? paths.map : paths.gallery
  if (route.name === 'peek' && index && !state.hasPeekFolder)
    return paths.folders

  // Fix stale or hand-edited folder paths.
  if (route.name === 'folders' && index && route.path.length > 0) {
    const chain = folderChain(index, route.path.at(-1)!)
    const canonical = paths.foldersAt(chain.map((folder) => folder.id))
    if (canonical !== paths.foldersAt(route.path)) return canonical
  }
  return undefined
}

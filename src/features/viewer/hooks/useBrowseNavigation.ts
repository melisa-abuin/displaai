import { useCallback, useState } from 'react'
import type { ViewMode } from '../../../interfaces'
import { paths, useNavigate } from '../../../lib/router'

interface BrowseState {
  isGalleryRoute: boolean
  isMapRoute: boolean
  selectedAlbumId: string | null
  activeViewId: string | null
}

/** The grid/map mode and the callbacks that switch folder, view or mode. */
export function useBrowseNavigation({
  isGalleryRoute,
  isMapRoute,
  selectedAlbumId,
  activeViewId,
}: BrowseState) {
  const navigate = useNavigate()
  // The grid/map selector keeps its value on other pages, such as settings.
  const [lastMode, setLastMode] = useState<ViewMode>(
    isMapRoute ? 'map' : 'photos',
  )
  const mode = isMapRoute ? 'map' : isGalleryRoute ? 'photos' : lastMode
  if (mode !== lastMode) setLastMode(mode)

  const goToFolder = useCallback(
    (id: string | null, to: ViewMode) =>
      navigate(
        to === 'map'
          ? id === null
            ? paths.map
            : paths.folderMap(id)
          : id === null
            ? paths.gallery
            : paths.album(id),
      ),
    [navigate],
  )
  const goToView = useCallback(
    (id: string, to: ViewMode) =>
      navigate(to === 'map' ? paths.viewMap(id) : paths.view(id)),
    [navigate],
  )
  const selectFolder = useCallback(
    (id: string | null) => goToFolder(id, mode),
    [goToFolder, mode],
  )
  const selectView = useCallback(
    (id: string) => goToView(id, mode),
    [goToView, mode],
  )
  const changeMode = useCallback(
    (next: ViewMode) =>
      activeViewId !== null
        ? goToView(activeViewId, next)
        : goToFolder(selectedAlbumId, next),
    [activeViewId, selectedAlbumId, goToView, goToFolder],
  )

  return { mode, selectFolder, selectView, changeMode }
}

import { useEffect, useMemo } from 'react'
import styles from './Viewer.module.css'
import { Gallery } from '../gallery/Gallery'
import { PhotoMap } from '../map/PhotoMap'
import { FolderManager } from '../folders/FolderManager'
import { useConnectedFolders } from '../folders/connectedFolders'
import { Settings } from '../settings/Settings'
import { Sidebar } from '../sidebar/Sidebar'
import { ViewManager } from '../views/ViewManager'
import { useViews } from '../views/views'
import type { TagFilter } from '../../interfaces'
import { parseRoute, paths, useNavigate, usePathname } from '../../lib/router'
import { LoadingScreen } from './components/LoadingScreen'
import { PageHeading } from './components/PageHeading'
import { PeekPage } from './components/PeekPage'
import { useActiveFilter } from './hooks/useActiveFilter'
import { useBrowseNavigation } from './hooks/useBrowseNavigation'
import { useLibrary } from './hooks/useLibrary'
import { useRouteRedirects } from './hooks/useRouteRedirects'
import { useViewSets } from './hooks/useViewSets'
import { ownFilter, sortedPhotoFolders } from './utils/library'
import { pageTitle } from './utils/pageTitle'
import { routeTargets } from './utils/routeTargets'

export function Viewer() {
  const navigate = useNavigate()
  const route = parseRoute(usePathname())
  const connected = useConnectedFolders()
  const { views, saveView, removeView } = useViews()
  const { allTags, activeFilter } = useActiveFilter()
  const {
    folders,
    index,
    albums,
    navItems,
    allIds,
    allPhotosCount,
    hasConnected,
  } = useLibrary(connected.entries)

  const { isMapRoute, isGalleryRoute, folderId, mapFolderId, viewId } =
    routeTargets(route)
  const activeAlbum = navItems?.find((item) => item.folder.id === folderId)
  const mapAlbum = navItems?.find((item) => item.folder.id === mapFolderId)
  const activeView = views.find((view) => view.id === viewId)
  const peekFolder =
    route.name === 'peek' ? index?.byId.get(route.folderId) : undefined
  const selectedAlbumId = (activeAlbum ?? mapAlbum)?.folder.id ?? null
  const activeViewId = activeView?.id ?? null

  const { mode, selectFolder, selectView, changeMode } = useBrowseNavigation({
    isGalleryRoute,
    isMapRoute,
    selectedAlbumId,
    activeViewId,
  })
  useRouteRedirects({
    route,
    index,
    navItems,
    hasConnected,
    hasActiveAlbum: !!activeAlbum,
    hasMapAlbum: !!mapAlbum,
    hasActiveView: !!activeView,
    hasPeekFolder: !!peekFolder,
  })
  const { viewItems, viewIds } = useViewSets(
    views,
    index,
    allIds,
    activeView?.id,
  )

  const galleryIds = useMemo(
    () => (index ? sortedPhotoFolders(index, activeAlbum?.ids ?? allIds) : []),
    [index, activeAlbum, allIds],
  )
  const filters = useMemo<TagFilter[]>(
    () => (activeView ? [ownFilter(activeView), activeFilter] : [activeFilter]),
    [activeView, activeFilter],
  )

  const title = pageTitle(route, {
    viewName: activeView?.name,
    albumPath: activeAlbum?.folder.path,
    mapAlbumPath: mapAlbum?.folder.path,
    peekPath: peekFolder?.path,
  })
  useEffect(() => {
    document.title = `${title} \u2013 Displaai`
  }, [title])

  const openSettings = () => navigate(paths.settings)
  const showBack = route.name === 'folders' || route.name === 'views'

  function saveAndClose(view: Parameters<typeof saveView>[0]) {
    saveView(view)
    navigate(paths.views)
  }

  function renderPage() {
    if (route.name === 'settings') {
      return (
        <Settings
          onManageFolders={() => navigate(paths.folders)}
          connectedCount={albums?.length ?? connected.entries.length}
          onManageViews={() => navigate(paths.views)}
          viewCount={views.length}
        />
      )
    }
    if (route.name === 'views') {
      return (
        <ViewManager
          views={views}
          editingId={route.viewId}
          folders={navItems}
          tags={allTags}
          onEdit={(id) =>
            navigate(id === undefined ? paths.views : paths.editView(id))
          }
          onSave={saveAndClose}
          onRemove={removeView}
          onOpen={(id) => navigate(paths.view(id))}
        />
      )
    }
    if (route.name === 'folders') {
      return (
        <FolderManager
          index={index}
          currentId={route.path.at(-1) ?? null}
          onNavigate={(ids) => navigate(paths.foldersAt(ids))}
          isLoading={folders.isLoading}
          error={folders.error}
          entries={connected.entries}
          onSetFolder={connected.setFolder}
          onPeek={(id) => navigate(paths.peek(id))}
          onClear={connected.clear}
          onDone={() => navigate(paths.gallery)}
        />
      )
    }
    if (route.name === 'peek') {
      return index && peekFolder ? (
        <PeekPage index={index} folder={peekFolder} filters={filters} />
      ) : (
        <p>Loading&hellip;</p>
      )
    }
    if (!albums) return <LoadingScreen />
    if (route.name === 'map') {
      return (
        <PhotoMap
          folderIds={activeView ? viewIds : mapAlbum ? mapAlbum.ids : allIds}
          folders={index?.byId}
          filters={filters}
        />
      )
    }
    return (
      <Gallery
        key={
          activeView
            ? `view:${activeView.id}`
            : (activeAlbum?.folder.id ?? 'all')
        }
        folderIds={activeView ? viewIds : galleryIds}
        grouped={activeAlbum !== undefined && !activeView}
        folders={index?.byId}
        rootPath={activeAlbum?.folder.path}
        filters={filters}
        emptyMessage={activeView ? 'No photos in this view.' : undefined}
      />
    )
  }

  return (
    <div className={styles.layout}>
      <Sidebar
        albums={navItems}
        allPhotosCount={allPhotosCount}
        tags={allTags}
        views={viewItems}
        isBrowseActive={isGalleryRoute || isMapRoute}
        isSettingsOpen={
          route.name === 'settings' ||
          route.name === 'views' ||
          route.name === 'folders'
        }
        selectedId={selectedAlbumId}
        selectedViewId={activeViewId}
        mode={mode}
        onSelect={selectFolder}
        onSelectView={selectView}
        onModeChange={changeMode}
        onOpenSettings={openSettings}
      />
      <main className={styles.content}>
        <PageHeading
          title={title}
          onBack={showBack ? openSettings : undefined}
          primary={route.name === 'folders'}
        />
        {renderPage()}
      </main>
    </div>
  )
}

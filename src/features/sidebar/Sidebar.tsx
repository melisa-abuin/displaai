import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  SidebarAlbum,
  SidebarView,
  TagCount,
  ViewMode,
} from '../../interfaces'
import { DesktopSidebar } from './components/DesktopSidebar'
import { FolderList } from './components/FolderList'
import { MobileNav } from './components/MobileNav'
import { TagFilters } from './components/TagFilters'
import { useCollapsedSections } from './hooks/useCollapsedSections'
import { useExpandedFolders } from './hooks/useExpandedFolders'
import { useIsMobile } from './hooks/useIsMobile'

interface SidebarProps {
  albums: SidebarAlbum[] | undefined
  allPhotosCount: number | undefined
  tags: TagCount[] | undefined
  views: readonly SidebarView[]
  isBrowseActive: boolean
  isSettingsOpen: boolean
  selectedId: string | null
  selectedViewId: string | null
  /** Whether the folders show as a photo grid or on the map. */
  mode: ViewMode
  /** The callbacks should be stable so the lists below can skip re-rendering. */
  onSelect: (id: string | null) => void
  onSelectView: (id: string) => void
  onModeChange: (mode: ViewMode) => void
  onOpenSettings: () => void
}

export function Sidebar({
  albums,
  allPhotosCount,
  tags,
  views,
  isBrowseActive,
  isSettingsOpen,
  selectedId,
  selectedViewId,
  mode,
  onSelect,
  onSelectView,
  onModeChange,
  onOpenSettings,
}: SidebarProps) {
  const isMobile = useIsMobile()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [tagsOpen, setTagsOpen] = useState(false)
  const [expanded, toggleFolder] = useExpandedFolders(albums, selectedId)
  const [collapsedSections, toggleSection] = useCollapsedSections()
  const isDrawerOpen = isMobile && drawerOpen

  useEffect(() => {
    if (!isDrawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isDrawerOpen])

  const pickFolder = useCallback(
    (id: string | null) => {
      setDrawerOpen(false)
      onSelect(id)
    },
    [onSelect],
  )
  const pickView = useCallback(
    (id: string) => {
      setDrawerOpen(false)
      onSelectView(id)
    },
    [onSelectView],
  )
  const goHome = useCallback(() => pickFolder(null), [pickFolder])
  const toggleTags = useCallback(() => setTagsOpen((open) => !open), [])

  const tagFilters = useMemo(
    () => <TagFilters tags={tags} isOpen={tagsOpen} onToggle={toggleTags} />,
    [tags, tagsOpen, toggleTags],
  )

  const content = (
    <>
      <FolderList
        albums={albums}
        allPhotosCount={allPhotosCount}
        views={views}
        isBrowseActive={isBrowseActive}
        selectedId={selectedId}
        selectedViewId={selectedViewId}
        expanded={expanded}
        onToggle={toggleFolder}
        collapsedSections={collapsedSections}
        onToggleSection={toggleSection}
        onSelectFolder={pickFolder}
        onSelectView={pickView}
      >
        {tagFilters}
      </FolderList>
    </>
  )

  if (isMobile) {
    return (
      <MobileNav
        mode={mode}
        isSettingsOpen={isSettingsOpen}
        isDrawerOpen={isDrawerOpen}
        onDrawerOpenChange={setDrawerOpen}
        onModeChange={onModeChange}
        onOpenSettings={onOpenSettings}
        onHome={goHome}
      >
        {content}
      </MobileNav>
    )
  }

  return (
    <DesktopSidebar
      mode={mode}
      isSettingsOpen={isSettingsOpen}
      onModeChange={onModeChange}
      onOpenSettings={onOpenSettings}
      onHome={goHome}
    >
      {content}
    </DesktopSidebar>
  )
}

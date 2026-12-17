import { memo, useState, type ReactNode } from 'react'
import { useLibraryStatus } from '../../../drive/hooks'
import type { SidebarAlbum, SidebarView } from '../../../interfaces'
import { isLocalId } from '../../../source/localSource'
import { FOLDER_SECTIONS } from '../constants'
import { visibleAlbums } from '../utils/albumTree'
import { FolderRow } from './FolderRow'
import { FolderSection } from './FolderSection'
import { NavItem } from './NavItem'
import styles from '../Sidebar.module.css'

interface FolderListProps {
  albums: SidebarAlbum[] | undefined
  allPhotosCount: number | undefined
  views: readonly SidebarView[]
  /** Whether a folder or view of the browse pages is the current page. */
  isBrowseActive: boolean
  selectedId: string | null
  selectedViewId: string | null
  expanded: ReadonlySet<string>
  onToggle: (id: string) => void
  onSelectFolder: (id: string | null) => void
  onSelectView: (id: string) => void
  /** Shown under the last section, scrolling with the list. */
  children?: ReactNode
}

/** "All folders", the connected folders and the saved views. */
export const FolderList = memo(function FolderList({
  albums,
  allPhotosCount,
  views,
  isBrowseActive,
  selectedId,
  selectedViewId,
  expanded,
  onToggle,
  onSelectFolder,
  onSelectView,
  children,
}: FolderListProps) {
  const { isLoading, error } = useLibraryStatus()
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
    new Set(FOLDER_SECTIONS.map(({ kind }) => kind)),
  )
  const toggleSection = (key: string) =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })
  const visible = albums ? visibleAlbums(albums, expanded) : []

  return (
    <nav className={styles.nav}>
      <NavItem
        label="All folders"
        count={allPhotosCount}
        isCurrent={
          isBrowseActive && selectedId === null && selectedViewId === null
        }
        onClick={() => onSelectFolder(null)}
      />
      {isLoading && <p className={styles.status}>Loading albums&hellip;</p>}
      {error && (
        <p role="alert" className={styles.status}>
          Could not load albums.
        </p>
      )}
      {albums &&
        FOLDER_SECTIONS.map(({ kind, title }) => {
          const rows = visible.filter(
            ({ album }) => isLocalId(album.folder.id) === (kind === 'local'),
          )
          if (rows.length === 0) return null
          return (
            <FolderSection
              key={kind}
              title={title}
              isOpen={!collapsed.has(kind)}
              onToggle={() => toggleSection(kind)}
            >
              {rows.map(({ album, hasChildren }) => (
                <FolderRow
                  key={album.folder.id}
                  album={album}
                  hasChildren={hasChildren}
                  isOpen={expanded.has(album.folder.id)}
                  isCurrent={isBrowseActive && selectedId === album.folder.id}
                  onToggle={onToggle}
                  onSelect={onSelectFolder}
                />
              ))}
            </FolderSection>
          )
        })}
      {views.length > 0 && (
        <FolderSection
          title="Views"
          isOpen={!collapsed.has('views')}
          onToggle={() => toggleSection('views')}
        >
          {views.map((view) => (
            <NavItem
              key={view.id}
              label={view.name}
              count={view.count}
              isCurrent={selectedViewId === view.id}
              onClick={() => onSelectView(view.id)}
            />
          ))}
        </FolderSection>
      )}
      {children}
    </nav>
  )
})

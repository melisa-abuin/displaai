import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Virtuoso, type VirtuosoHandle } from 'react-virtuoso'
import { thumbnailUrl } from '../../drive/api'
import type {
  DriveFolder,
  DrivePhoto,
  TagFilter,
  TimelineMonth,
} from '../../interfaces'
import { usePhotos } from '../../drive/hooks'
import { refetchThumbnail, useFreshThumbnails } from '../../drive/libraryStore'
import { isEmptyFilter } from '../../drive/tagFilter'
import { formatNumber } from '../../lib/format'
import { mediaKindOf } from '../../lib/mediaKind'
import { monthOf, sortByDate } from '../../lib/photoSort'
import { useGallerySort } from '../settings/hooks/useGallerySort'
import { useTimeline } from '../settings/hooks/useTimeline'
import { Button } from '../../ui/Button'
import { Dropdown } from '../../ui/Dropdown'
import { Switch } from '../../ui/Switch'
import styles from './Gallery.module.css'
import { Lightbox } from '../lightbox/Lightbox'
import {
  LIGHTBOX_NO_ZOOM,
  LIGHTBOX_PREFETCH_RADIUS,
} from '../lightbox/constants'
import { TagEditor } from '../tags/TagEditor'
import { Timeline } from './Timeline'
import {
  COLLAGE_SIZE,
  DEFAULT_COLUMNS,
  GAP,
  MIN_TILE,
  MOBILE_COLUMNS,
  MOBILE_QUERY,
  VIEWPORT_BUFFER,
} from './constants'
import { SORT_OPTIONS } from '../../lib/constants'

interface PhotoEntry {
  key: string
  photo: DrivePhoto
}

/** The photos of one folder; `folderId` is unset when listing everything mixed. */
interface Section {
  folderId?: string
  photos: PhotoEntry[]
}

// The list is flat: a section is its header followed by its rows of tiles.
type ListItem =
  | { kind: 'header'; key: string; folderId: string; isFirst: boolean }
  | { kind: 'month'; key: string; label: string; isFirst: boolean }
  | { kind: 'row'; key: string; entries: PhotoEntry[] }

function SectionHeader({
  title,
  path,
  count,
  isCollapsed,
  isFirst,
  onToggle,
}: {
  title: string
  path?: string
  count?: number
  isCollapsed: boolean
  isFirst: boolean
  onToggle: () => void
}) {
  const split = title.lastIndexOf(' / ')
  const parents = split === -1 ? '' : title.slice(0, split + 3)
  const name = title.slice(parents.length)
  return (
    <div
      className={`${styles.headerRow} ${isFirst ? styles.firstHeaderRow : ''}`}
    >
      <h3 className={styles.folderHeader} title={path}>
        <button
          type="button"
          className={styles.folderToggle}
          aria-expanded={!isCollapsed}
          onClick={onToggle}
        >
          <span
            className={`${styles.chevron} ${isCollapsed ? styles.chevronCollapsed : ''}`}
            aria-hidden="true"
          />
          <span className={styles.folderName}>
            {parents}
            <span className={styles.folderLeaf}>{name}</span>
          </span>
          {count !== undefined && (
            <span className={styles.folderCount}>{formatNumber(count)}</span>
          )}
        </button>
      </h3>
    </div>
  )
}

/** Up to four of the selected photos as a mosaic, the last one showing how many more there are. */
function Collage({ photos }: { photos: DrivePhoto[] }) {
  const shown = useFreshThumbnails(photos.slice(0, COLLAGE_SIZE))
  const hidden = photos.length - shown.length
  return (
    <div className={styles.collage} aria-hidden="true">
      {shown.map((photo, i) => (
        <div key={photo.id} className={styles.collageTile}>
          {thumbnailUrl(photo) && (
            <img
              src={thumbnailUrl(photo)}
              alt=""
              referrerPolicy="no-referrer"
            />
          )}
          {hidden > 0 && i === shown.length - 1 && (
            <span className={styles.collageMore}>+{formatNumber(hidden)}</span>
          )}
        </div>
      ))}
    </div>
  )
}

function BulkTagPanel({
  photos,
  total,
}: {
  photos: DrivePhoto[]
  total: number
}) {
  return (
    <aside className={styles.panel} aria-label="Edit tags of selected photos">
      <Collage photos={photos} />
      <h3 className={styles.panelTitle}>
        {formatNumber(photos.length)} of {formatNumber(total)} selected
      </h3>
      <TagEditor photos={photos} />
    </aside>
  )
}

function PhotoRow({
  entries,
  columns,
  isSelecting,
  selectedIds,
  onSelect,
}: {
  entries: PhotoEntry[]
  columns: number
  isSelecting: boolean
  selectedIds: ReadonlySet<string>
  onSelect: (photoId: string) => void
}) {
  const photos = useFreshThumbnails(entries.map((entry) => entry.photo))
  return (
    <div
      className={styles.row}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {entries.map(({ key }, i) => {
        const photo = photos[i]
        const thumbnail = thumbnailUrl(photo)
        const isSelected = isSelecting && selectedIds.has(photo.id)
        return (
          <button
            key={key}
            type="button"
            className={`${styles.tile} ${isSelected ? styles.tileSelected : ''}`}
            onClick={() => onSelect(photo.id)}
            aria-label={photo.name}
            aria-pressed={isSelecting ? isSelected : undefined}
          >
            {thumbnail ? (
              <img
                src={thumbnail}
                alt=""
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => refetchThumbnail(photo.id)}
              />
            ) : (
              <span className={styles.noThumb} />
            )}
            {mediaKindOf(photo) === 'videos' && (
              <span
                className={`${styles.videoBadge} ${isSelecting ? styles.videoBadgeSelecting : ''}`}
                aria-hidden="true"
              >
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M7 4v16l13-8z" />
                </svg>
              </span>
            )}
            {isSelecting && (
              <span
                className={`${styles.check} ${isSelected ? styles.checkOn : ''}`}
                aria-hidden="true"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

/** How many tiles fit across the element (always MOBILE_COLUMNS on narrow screens), kept up to date on resize. */
function useColumns() {
  const [columns, setColumns] = useState(DEFAULT_COLUMNS)
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((element: HTMLElement | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!element || typeof ResizeObserver === 'undefined') return
    const update = () => {
      if (window.matchMedia?.(MOBILE_QUERY).matches) {
        setColumns(MOBILE_COLUMNS)
        return
      }
      const width = element.clientWidth
      if (width > 0)
        setColumns(Math.max(1, Math.floor((width + GAP) / (MIN_TILE + GAP))))
    }
    update()
    observer.current = new ResizeObserver(update)
    observer.current.observe(element)
  }, [])
  return [ref, columns] as const
}

export function Gallery({
  folderIds,
  grouped,
  folders,
  rootPath,
  filters,
  emptyMessage,
}: {
  folderIds: readonly string[]
  /** Show one section per folder, with its name, instead of one mixed list. */
  grouped: boolean
  folders?: ReadonlyMap<string, DriveFolder>
  /** Path of the opened folder; section titles show the path below it. */
  rootPath?: string
  /** Only photos matching every one of these filters are shown. */
  filters?: readonly TagFilter[]
  /** Shown when there are no photos and no filter is narrowing them. */
  emptyMessage?: string
}) {
  const { data, isLoading, error } = usePhotos(folderIds, grouped, filters)
  const [selected, setSelected] = useState<string | null>(null)
  // Kept here, not in the lightbox, so it stays while moving between photos.
  const [lightboxZoom, setLightboxZoom] = useState(LIGHTBOX_NO_ZOOM)
  const openLightbox = (id: string) => {
    setLightboxZoom(LIGHTBOX_NO_ZOOM)
    setSelected(id)
  }
  const closeLightbox = () => {
    setLightboxZoom(LIGHTBOX_NO_ZOOM)
    setSelected(null)
  }
  const [isSelecting, setIsSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const [containerRef, columns] = useColumns()
  const [sort, setSort] = useGallerySort()
  const [showTimeline, setShowTimeline] = useTimeline()
  const listRef = useRef<HTMLDivElement | null>(null)
  const virtuoso = useRef<VirtuosoHandle>(null)
  // The list's width (minus the timeline gutter) decides the column count.
  const listElement = useCallback(
    (element: HTMLDivElement | null) => {
      listRef.current = element
      containerRef(element)
    },
    [containerRef],
  )

  const showHeaders = grouped && folderIds.length > 1
  const sections = useMemo(() => {
    const result: Section[] = []
    for (const page of data.pages) {
      if (page.files.length === 0) continue
      const folderId = showHeaders ? page.folderId : undefined
      let section = result.at(-1)
      if (!section || section.folderId !== folderId) {
        section = { folderId, photos: [] }
        result.push(section)
      }
      for (const photo of page.files)
        section.photos.push({
          key: `${page.folderId ?? ''}:${photo.id}`,
          photo,
        })
    }
    return result
  }, [data.pages, showHeaders])

  // Rows rather than single tiles: a grid can't mix full-width section headers with tiles.
  const { items, months, monthCount } = useMemo(() => {
    const result: ListItem[] = []
    const monthMarks: TimelineMonth[] = []
    // Counted even while the timeline is off, so its switch stays available.
    const allMonthKeys = new Set<number>()
    for (const section of sections) {
      const { folderId } = section
      if (!folderId) {
        // One mixed list: ordered by date, with a heading for every month.
        const dated = sortByDate(section.photos, (entry) => entry.photo, sort)
        const keys = dated.map(({ time }) => monthOf(time))
        for (const { key } of keys) allMonthKeys.add(key)
        if (!showTimeline) {
          // Without the timeline the photos flow as one continuous grid.
          for (let i = 0; i < dated.length; i += columns) {
            const entries = dated.slice(i, i + columns).map(({ item }) => item)
            result.push({ kind: 'row', key: entries[0].key, entries })
          }
          continue
        }
        let start = 0
        while (start < dated.length) {
          const month = keys[start]
          let end = start
          while (end < dated.length && keys[end].key === month.key) end++
          monthMarks.push({
            key: month.key,
            year: month.year,
            label: month.label,
            shortLabel: month.shortLabel,
            itemIndex: result.length,
          })
          result.push({
            kind: 'month',
            key: `month:${month.key}`,
            label: month.label,
            isFirst: result.length === 0,
          })
          for (let i = start; i < end; i += columns) {
            const entries = dated
              .slice(i, Math.min(i + columns, end))
              .map(({ item }) => item)
            result.push({ kind: 'row', key: entries[0].key, entries })
          }
          start = end
        }
        continue
      }
      if (folderId)
        result.push({
          kind: 'header',
          key: `header:${folderId}`,
          folderId,
          isFirst: result.length === 0,
        })
      if (folderId && collapsed.has(folderId)) continue
      for (let i = 0; i < section.photos.length; i += columns) {
        const entries = section.photos.slice(i, i + columns)
        result.push({ kind: 'row', key: entries[0].key, entries })
      }
    }
    return { items: result, months: monthMarks, monthCount: allMonthKeys.size }
  }, [sections, collapsed, columns, sort, showTimeline])
  // Photos in display order; with folder sections, a photo's neighbours are only those of its own folder.
  const neighbourLists = useMemo(() => {
    const lists = new Map<string, DrivePhoto[]>()
    const all: DrivePhoto[] = []
    let current: DrivePhoto[] = all
    for (const item of items) {
      if (item.kind === 'header') current = []
      if (item.kind !== 'row') continue
      for (const { photo } of item.entries) {
        current.push(photo)
        if (current !== all) all.push(photo)
        lists.set(photo.id, current)
      }
    }
    return lists
  }, [items])
  const allPhotos = useMemo(() => {
    const byId = new Map<string, DrivePhoto>()
    for (const page of data.pages)
      for (const photo of page.files) byId.set(photo.id, photo)
    return [...byId.values()]
  }, [data.pages])
  const selectedPhotos = useMemo(
    () => allPhotos.filter((photo) => selectedIds.has(photo.id)),
    [allPhotos, selectedIds],
  )
  const stopSelecting = useCallback(() => {
    setIsSelecting(false)
    setSelectedIds(new Set())
  }, [])
  const toggleSelected = useCallback((photoId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (!next.delete(photoId)) next.add(photoId)
      return next
    })
  }, [])
  useEffect(() => {
    if (!isSelecting) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) stopSelecting()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isSelecting, stopSelecting])
  const toggle = useCallback((folderId: string) => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (!next.delete(folderId)) next.add(folderId)
      return next
    })
  }, [])

  if (isLoading)
    return (
      <div className={styles.status} role="status">
        <div className={styles.loader}>
          <img src={`${import.meta.env.BASE_URL}loader.gif`} alt="" />
          <p>Loading photos&hellip;</p>
        </div>
      </div>
    )
  if (error)
    return (
      <p role="alert" className={styles.status}>
        Could not load photos.
      </p>
    )

  const selectedPhoto = allPhotos.find((photo) => photo.id === selected)
  const neighbours = selectedPhoto && neighbourLists.get(selectedPhoto.id)
  const selectedIndex = neighbours ? neighbours.indexOf(selectedPhoto) : -1
  const previousPhoto = neighbours?.[selectedIndex - 1]
  const nextPhoto = neighbours?.[selectedIndex + 1]
  // The closest photos first, so the likeliest next ones load first.
  const nearby: DrivePhoto[] = []
  for (let d = 1; d <= LIGHTBOX_PREFETCH_RADIUS; d++)
    for (const photo of [
      neighbours?.[selectedIndex + d],
      neighbours?.[selectedIndex - d],
    ])
      if (photo && selectedIndex >= 0) nearby.push(photo)
  if (sections.length === 0)
    return (
      <p className={styles.status}>
        {filters?.some((filter) => !isEmptyFilter(filter))
          ? 'No photos match the selected tags.'
          : (emptyMessage ?? 'No photos in the connected folders.')}
      </p>
    )

  const isMixedByDate = sections[0].folderId === undefined
  const hasTimeline = showTimeline && months.length > 1
  const hasPanel = isSelecting && selectedPhotos.length > 0
  const allSelected = selectedPhotos.length === allPhotos.length
  function renderItem(item: ListItem) {
    if (item.kind === 'row')
      return (
        <PhotoRow
          entries={item.entries}
          columns={columns}
          isSelecting={isSelecting}
          selectedIds={selectedIds}
          onSelect={isSelecting ? toggleSelected : openLightbox}
        />
      )
    if (item.kind === 'month')
      return (
        <h3
          className={`${styles.monthTitle} ${item.isFirst ? styles.firstMonthTitle : ''}`}
        >
          {item.label}
        </h3>
      )
    const folder = folders?.get(item.folderId)
    const prefix = rootPath ? `${rootPath} / ` : undefined
    const title =
      prefix && folder?.path.startsWith(prefix)
        ? folder.path.slice(prefix.length)
        : folder?.name
    return (
      <SectionHeader
        title={title ?? 'Unknown folder'}
        path={folder?.path}
        count={folder?.photoCount}
        isCollapsed={collapsed.has(item.folderId)}
        isFirst={item.isFirst}
        onToggle={() => toggle(item.folderId)}
      />
    )
  }
  return (
    <div className={hasPanel ? styles.withPanel : undefined}>
      <div
        className={`${styles.toolbar} ${hasTimeline ? styles.withTimeline : ''}`}
      >
        {!isMixedByDate ? null : (
          <Dropdown
            className={styles.sort}
            aria-label="Sort by"
            options={SORT_OPTIONS}
            value={sort}
            onValueChange={setSort}
          />
        )}
        {isSelecting ? (
          <>
            <span className={styles.toolbarCount} role="status">
              {selectedPhotos.length === 0
                ? 'Select photos'
                : `${formatNumber(selectedPhotos.length)} selected`}
            </span>
            <Button
              small
              variant="outline"
              onClick={() =>
                setSelectedIds(
                  allSelected ? new Set() : new Set(allPhotos.map((p) => p.id)),
                )
              }
            >
              {allSelected ? 'Deselect all' : 'Select all'}
            </Button>
            <Button small onClick={stopSelecting}>
              Done
            </Button>
          </>
        ) : (
          <>
            <Button
              small
              variant="outline"
              onClick={() => setIsSelecting(true)}
            >
              Select
            </Button>
            {monthCount > 1 && (
              <span className={styles.timelineToggle}>
                <span aria-hidden="true">Timeline</span>
                <Switch
                  aria-label="Show timeline"
                  checked={showTimeline}
                  onChange={(e) => setShowTimeline(e.target.checked)}
                />
              </span>
            )}
          </>
        )}
      </div>
      <div
        ref={listElement}
        className={hasTimeline ? styles.withTimeline : undefined}
      >
        <Virtuoso
          ref={virtuoso}
          useWindowScroll
          data={items}
          increaseViewportBy={VIEWPORT_BUFFER}
          computeItemKey={(_, item) => item.key}
          itemContent={(_, item) => renderItem(item)}
        />
      </div>
      {hasTimeline && (
        <Timeline
          className={hasPanel ? styles.timelineWithPanel : undefined}
          months={months}
          itemCount={items.length}
          listRef={listRef}
          onSeek={(index) =>
            virtuoso.current?.scrollToIndex({ index, align: 'start' })
          }
        />
      )}
      {hasPanel && (
        <BulkTagPanel photos={selectedPhotos} total={allPhotos.length} />
      )}
      {selectedPhoto && (
        <Lightbox
          key={selectedPhoto.id}
          photo={selectedPhoto}
          nearby={nearby}
          folders={folders}
          hasPrevious={Boolean(previousPhoto)}
          hasNext={Boolean(nextPhoto)}
          onPrevious={() => previousPhoto && setSelected(previousPhoto.id)}
          onNext={() => nextPhoto && setSelected(nextPhoto.id)}
          onClose={closeLightbox}
          zoom={lightboxZoom}
          onZoomChange={setLightboxZoom}
        />
      )}
    </div>
  )
}

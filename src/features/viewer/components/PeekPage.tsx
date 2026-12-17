import { useMemo } from 'react'
import { Button } from '../../../ui/Button'
import { Gallery } from '../../gallery/Gallery'
import type { DriveFolder, FolderIndex, TagFilter } from '../../../interfaces'
import { descendantIds, folderChain } from '../../../drive/folderTree'
import { paths, useNavigate } from '../../../lib/router'
import { holdsPhotos } from '../utils/library'
import styles from './PeekPage.module.css'

interface PeekPageProps {
  index: FolderIndex
  folder: DriveFolder
  filters: TagFilter[]
}

/** A read-only look at a folder's photos, opened from Manage folders. */
export function PeekPage({ index, folder, filters }: PeekPageProps) {
  const navigate = useNavigate()
  const folderIds = useMemo(
    () =>
      descendantIds(index, folder.id).filter((id) => holdsPhotos(index, id)),
    [index, folder.id],
  )

  function backToFolders() {
    const parents = folderChain(index, folder.id)
      .map((f) => f.id)
      .slice(0, -1)
    navigate(paths.foldersAt(parents))
  }

  return (
    <>
      <Button
        small
        variant="outline"
        className={styles.back}
        onClick={backToFolders}
      >
        &lsaquo; Back to folders
      </Button>
      <Gallery
        key={`peek:${folder.id}`}
        folderIds={folderIds}
        grouped
        folders={index.byId}
        rootPath={folder.path}
        filters={filters}
      />
    </>
  )
}

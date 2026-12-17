import type { CustomView, TagCount, ViewFolderOption } from '../../interfaces'
import { Button } from '../../ui/Button'
import { ViewForm } from './components/ViewForm'
import { ViewList } from './components/ViewList'
import { NEW_VIEW } from './constants'
import { emptyView } from './views'
import styles from './ViewManager.module.css'

interface ViewManagerProps {
  views: readonly CustomView[]
  /** The view being edited, `NEW_VIEW` for a new one, or undefined for the list. */
  editingId: string | undefined
  /** Only the folders enabled in Manage folders, in display order. */
  folders: readonly ViewFolderOption[] | undefined
  tags: TagCount[] | undefined
  onEdit: (id: string | undefined) => void
  onSave: (view: CustomView) => void
  onRemove: (id: string) => void
  onOpen: (id: string) => void
}

export function ViewManager({
  views,
  editingId,
  folders,
  tags,
  onEdit,
  onSave,
  onRemove,
  onOpen,
}: ViewManagerProps) {
  if (editingId === undefined) {
    return (
      <div className={styles.manager}>
        <ViewList
          views={views}
          onEdit={onEdit}
          onRemove={onRemove}
          onOpen={onOpen}
        />
      </div>
    )
  }

  const existing = views.find((v) => v.id === editingId)
  if (editingId !== NEW_VIEW && !existing) {
    return (
      <div className={styles.manager}>
        <p>This view no longer exists.</p>
        <Button variant="outline" onClick={() => onEdit(undefined)}>
          Back to views
        </Button>
      </div>
    )
  }
  return (
    <div className={styles.manager}>
      <ViewForm
        key={editingId}
        initial={existing ?? emptyView()}
        options={folders}
        tags={tags}
        onSave={onSave}
        onCancel={() => onEdit(undefined)}
      />
    </div>
  )
}

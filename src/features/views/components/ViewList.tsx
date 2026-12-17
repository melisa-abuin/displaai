import type { CustomView } from '../../../interfaces'
import { Button } from '../../../ui/Button'
import { NEW_VIEW } from '../constants'
import styles from './ViewList.module.css'

interface ViewListProps {
  views: readonly CustomView[]
  onEdit: (id: string) => void
  onRemove: (id: string) => void
  onOpen: (id: string) => void
}

export function ViewList({ views, onEdit, onRemove, onOpen }: ViewListProps) {
  return (
    <>
      <p className={styles.hint}>
        Views are saved galleries in the sidebar. Each one combines folders with
        tags to include or exclude.
      </p>
      {views.length === 0 && <p>No views yet.</p>}
      <ul className={styles.list}>
        {views.map((view) => (
          <li key={view.id} className={styles.row}>
            <button
              type="button"
              className={styles.link}
              onClick={() => onOpen(view.id)}
            >
              {view.name}
            </button>
            <span className={styles.summary}>
              {view.folders.length || 'All'} folders &middot; {view.tags.length}{' '}
              tags &middot; {view.exclude.length} excluded
            </span>
            <Button small variant="outline" onClick={() => onEdit(view.id)}>
              Edit
            </Button>
            <Button
              small
              variant="outline"
              aria-label={`Delete ${view.name}`}
              onClick={() => onRemove(view.id)}
            >
              Delete
            </Button>
          </li>
        ))}
      </ul>
      <div>
        <Button onClick={() => onEdit(NEW_VIEW)}>New view</Button>
      </div>
    </>
  )
}

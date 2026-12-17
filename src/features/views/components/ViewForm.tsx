import { useMemo, useState, type FormEvent } from 'react'
import type {
  CustomView,
  TagCount,
  TagFilter,
  ViewFolderOption,
} from '../../../interfaces'
import { Button } from '../../../ui/Button'
import { coveringFolder } from '../utils/folderCoverage'
import { FolderPicker } from './FolderPicker'
import { TagPicker } from './TagPicker'
import styles from './ViewForm.module.css'

interface ViewFormProps {
  initial: CustomView
  options: readonly ViewFolderOption[] | undefined
  tags: TagCount[] | undefined
  onSave: (view: CustomView) => void
  onCancel: () => void
}

export function ViewForm({
  initial,
  options,
  tags,
  onSave,
  onCancel,
}: ViewFormProps) {
  const [name, setName] = useState(initial.name)
  const byId = useMemo(
    () => new Map((options ?? []).map(({ folder }) => [folder.id, folder])),
    [options],
  )
  // Folders that were disabled since the view was saved are dropped.
  const [folderIds, setFolderIds] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        initial.folders
          .map((f) => f.id)
          .filter((id) => !options || byId.has(id)),
      ),
  )
  const [filter, setFilter] = useState<TagFilter>({
    tags: initial.tags,
    exclude: initial.exclude,
    match: initial.match,
  })

  const toggleFolder = (id: string) => {
    const next = new Set(folderIds)
    if (!next.delete(id)) next.add(id)
    setFolderIds(next)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    // Ticked descendants of a ticked folder are redundant.
    const folders = [...folderIds]
      .filter((id) => !coveringFolder(byId, folderIds, id))
      .map((id) => ({ id, recursive: true }))
    onSave({
      ...initial,
      name: name.trim(),
      folders,
      tags: [...filter.tags],
      exclude: [...filter.exclude],
      match: filter.match,
    })
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>
        <span>Name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Holidays without screenshots"
          required
          autoFocus
        />
      </label>

      <FolderPicker
        options={options}
        byId={byId}
        selected={folderIds}
        onToggle={toggleFolder}
      />
      <TagPicker tags={tags} filter={filter} onChange={setFilter} />

      <div className={styles.actions}>
        <Button type="submit" disabled={!name.trim()}>
          Save view
        </Button>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

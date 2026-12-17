import { useMemo, useState } from 'react'
import type { DriveFolder, ViewFolderOption } from '../../../interfaces'
import { FOLDER_INDENT_PX } from '../constants'
import { coveringFolder } from '../utils/folderCoverage'
import { FormGroup } from './FormGroup'
import styles from './FolderPicker.module.css'

interface FolderPickerProps {
  options: readonly ViewFolderOption[] | undefined
  byId: ReadonlyMap<string, DriveFolder>
  selected: ReadonlySet<string>
  onToggle: (id: string) => void
}

/** The enabled folders as a searchable list of checkboxes. */
export function FolderPicker({
  options,
  byId,
  selected,
  onToggle,
}: FolderPickerProps) {
  const [search, setSearch] = useState('')

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return needle
      ? (options ?? []).filter(({ folder }) =>
          folder.path.toLowerCase().includes(needle),
        )
      : (options ?? [])
  }, [options, search])

  return (
    <FormGroup
      legend="Folders"
      hint="Pick from the folders enabled in Manage folders. Ticking a folder includes everything inside it. Leave all unticked to use every enabled folder."
    >
      <input
        type="search"
        aria-label="Search folders"
        placeholder="Search folders"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <ul className={styles.folders}>
        {shown.map(({ folder, depth }) => {
          const parent = coveringFolder(byId, selected, folder.id)
          return (
            <li
              key={folder.id}
              style={{
                paddingLeft: `${search ? 0 : depth * FOLDER_INDENT_PX}px`,
              }}
            >
              <label title={folder.path}>
                <input
                  type="checkbox"
                  checked={selected.has(folder.id) || !!parent}
                  disabled={!!parent}
                  onChange={() => onToggle(folder.id)}
                />
                <span>{search ? folder.path : folder.name}</span>
              </label>
            </li>
          )
        })}
        {options && shown.length === 0 && (
          <li>{search ? 'No folders found.' : 'No folders enabled yet.'}</li>
        )}
      </ul>
    </FormGroup>
  )
}

import type { SourceKind } from '../../interfaces'

export const CONNECTED_FOLDERS_STORAGE_KEY = 'displaai:connected-folders'

/** The folder manager's top level is split by where the folders live. */
export const FOLDER_SOURCE_SECTIONS: readonly {
  kind: SourceKind
  title: string
}[] = [
  { kind: 'drive', title: 'Google Drive' },
  { kind: 'local', title: 'This device' },
]

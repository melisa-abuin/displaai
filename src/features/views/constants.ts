import type { TagMatch } from '../../interfaces'

export const VIEWS_STORAGE_KEY = 'displaai:views'

export const NEW_VIEW = 'new'

export const VIEW_MATCH_OPTIONS: readonly { value: TagMatch; label: string }[] =
  [
    { value: 'any', label: 'Any included tag' },
    { value: 'all', label: 'All included tags' },
  ]

/** Left padding per nesting level of the folder list, in px. */
export const FOLDER_INDENT_PX = 16

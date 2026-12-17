import { useCallback, useState } from 'react'
import { FOLDER_SECTIONS } from '../constants'

/** Which folder sections are collapsed; the sources start collapsed, and it lives above the lists so it survives leaving the browse pages. */
export function useCollapsedSections() {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
    () => new Set(FOLDER_SECTIONS.map(({ kind }) => kind)),
  )
  const toggle = useCallback(
    (key: string) =>
      setCollapsed((current) => {
        const next = new Set(current)
        if (!next.delete(key)) next.add(key)
        return next
      }),
    [],
  )
  return [collapsed, toggle] as const
}

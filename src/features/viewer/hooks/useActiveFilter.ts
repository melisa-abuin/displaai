import { useEffect, useMemo } from 'react'
import { useTags } from '../../../drive/hooks'
import { pruneFilter } from '../../../drive/tagFilter'
import { useFilters } from '../../../lib/router'

/** The tag filter from the URL, minus tags that no longer exist. */
export function useActiveFilter() {
  const [selectedFilter, setSelectedFilter] = useFilters()
  const { data: allTags } = useTags()

  // Tags that no longer exist (e.g. a stale link, or their last photo was untagged) are ignored.
  const activeFilter = useMemo(() => {
    if (!allTags) return selectedFilter
    return pruneFilter(selectedFilter, new Set(allTags.map((tag) => tag.name)))
  }, [allTags, selectedFilter])

  useEffect(() => {
    if (activeFilter !== selectedFilter) setSelectedFilter(activeFilter)
  }, [activeFilter, selectedFilter, setSelectedFilter])

  return { allTags, activeFilter }
}

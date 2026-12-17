import { useMemo } from 'react'
import { usePhotoCounts } from '../../../drive/hooks'
import type { CustomView, FolderIndex } from '../../../interfaces'
import { ownFilter, viewFolderIds } from '../utils/library'

/** Each view's folders and photo count, plus the folders of the open view. */
export function useViewSets(
  views: readonly CustomView[],
  index: FolderIndex | undefined,
  allIds: readonly string[],
  activeViewId: string | undefined,
) {
  const viewSets = useMemo(() => {
    if (!index) return []
    return views.map((view) => ({
      view,
      folderIds: viewFolderIds(index, view, allIds),
      filters: [ownFilter(view)],
    }))
  }, [views, index, allIds])
  const viewCounts = usePhotoCounts(viewSets)

  const viewItems = useMemo(
    () =>
      viewSets.map(({ view }, i) => ({
        id: view.id,
        name: view.name,
        count: viewCounts?.[i],
      })),
    [viewSets, viewCounts],
  )
  const viewIds = useMemo(
    () => viewSets.find((set) => set.view.id === activeViewId)?.folderIds ?? [],
    [viewSets, activeViewId],
  )

  return { viewItems, viewIds }
}

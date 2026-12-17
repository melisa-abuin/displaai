import type { DriveFolder } from '../../../interfaces'

/** The ticked ancestor that already covers a folder, since a ticked folder includes everything inside it. */
export function coveringFolder(
  byId: ReadonlyMap<string, DriveFolder>,
  selected: ReadonlySet<string>,
  id: string,
): DriveFolder | undefined {
  const seen = new Set<string>()
  let parentId = byId.get(id)?.parentId
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId)
    if (selected.has(parentId)) return byId.get(parentId)
    parentId = byId.get(parentId)?.parentId
  }
  return undefined
}

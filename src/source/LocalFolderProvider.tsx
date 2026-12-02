import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { LocalFolderState, LocalRoot } from '../interfaces'
import { LocalFolderContext } from './localFolderContext'
import {
  hasFolderAccess,
  isFolderPickerSupported,
  pickFolder,
  requestFolderAccess,
} from './fileAccess'
import { loadRoots, saveRoots } from './handleStore'

const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : 'Could not open the folder'

export function LocalFolderProvider({ children }: { children: ReactNode }) {
  const supported = isFolderPickerSupported()
  const [loading, setLoading] = useState(supported)
  // Folders that can be used right away, and remembered ones that need the user to allow access again.
  const [roots, setRoots] = useState<LocalRoot[]>([])
  const [pending, setPending] = useState<LocalRoot[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!supported) return
    let cancelled = false
    void (async () => {
      try {
        const saved = await loadRoots()
        const access = await Promise.all(
          saved.map((root) => hasFolderAccess(root.handle)),
        )
        if (cancelled) return
        setRoots(saved.filter((_, i) => access[i]))
        setPending(saved.filter((_, i) => !access[i]))
      } catch {
        // No usable remembered folders.
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [supported])

  const add = useCallback(async () => {
    setError(null)
    try {
      const handle = await pickFolder()
      const all = [...roots, ...pending]
      const same = await Promise.all(
        all.map((root) => root.handle.isSameEntry(handle)),
      )
      const known = all.find((_, i) => same[i])
      if (known) {
        setError(`"${known.name}" is already added.`)
        return null
      }
      // `resolve` is null unless one folder is inside the other.
      const inside = await Promise.all(
        all.map(async (root) => (await root.handle.resolve(handle)) !== null),
      )
      const parent = all.find((_, i) => inside[i])
      if (parent) {
        setError(`"${handle.name}" is already included in "${parent.name}".`)
        return null
      }
      const covered = await Promise.all(
        all.map(async (root) => (await handle.resolve(root.handle)) !== null),
      )
      // Folders inside the new one are covered by it, so they are dropped.
      const keep = (list: LocalRoot[]) =>
        list.filter((root) => !covered[all.indexOf(root)])
      const root = { key: crypto.randomUUID(), name: handle.name, handle }
      await saveRoots([...keep(all), root])
      setRoots([...keep(roots), root])
      setPending(keep(pending))
      return root
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setError(errorMessage(e))
      return null
    }
  }, [roots, pending])

  const remove = useCallback(
    async (key: string) => {
      const keep = (list: LocalRoot[]) => list.filter((r) => r.key !== key)
      await saveRoots([...keep(roots), ...keep(pending)])
      setRoots(keep(roots))
      setPending(keep(pending))
    },
    [roots, pending],
  )

  const reconnect = useCallback(async () => {
    setError(null)
    const granted: LocalRoot[] = []
    try {
      for (const root of pending)
        if (await requestFolderAccess(root.handle)) granted.push(root)
    } catch (e) {
      setError(errorMessage(e))
    }
    if (granted.length === 0) {
      if (pending.length > 0) setError('Access to the folder was not allowed.')
      return false
    }
    setRoots([...roots, ...granted])
    setPending(pending.filter((root) => !granted.includes(root)))
    return true
  }, [roots, pending])

  const forgetAll = useCallback(async () => {
    setRoots([])
    setPending([])
    await saveRoots([])
  }, [])

  const value = useMemo<LocalFolderState>(
    () => ({
      supported,
      loading,
      roots,
      pending,
      error,
      add,
      remove,
      reconnect,
      forgetAll,
    }),
    [supported, loading, roots, pending, error, add, remove, reconnect, forgetAll],
  )

  return (
    <LocalFolderContext.Provider value={value}>
      {children}
    </LocalFolderContext.Provider>
  )
}

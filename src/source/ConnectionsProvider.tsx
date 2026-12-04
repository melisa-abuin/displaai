import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useCallback, useMemo } from 'react'
import { useAuth } from '../auth/context'
import { createDriveSource } from '../drive/driveSource'
import { clearIndex, refetchThumbnail } from '../drive/libraryStore'
import type { ConnectionsState, MediaSource, SourceKind } from '../interfaces'
import { connectNewLocalRoots } from '../features/folders/connectedFolders'
import { ConnectionsContext } from './connectionsContext'
import { DRIVE_CONNECTION_NAME, LOCAL_CONNECTION_NAME } from './constants'
import { useLocalFolder } from './localFolderContext'
import { createLocalSource } from './localSource'
import { createMergedSource } from './mergedSource'

/** Reads photos from every connection at once, as one library. */
export function ConnectionsProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const auth = useAuth()
  const local = useLocalFolder()

  const driveConnected = auth.token !== null
  const localConnected = local.roots.length > 0

  const source = useMemo<MediaSource | null>(() => {
    if (local.loading) return null
    const parts: MediaSource[] = []
    if (auth.token) parts.push(createDriveSource(auth.token))
    if (local.roots.length > 0)
      parts.push(createLocalSource(local.roots, refetchThumbnail))
    return parts.length > 0 ? createMergedSource(parts) : null
  }, [local.loading, local.roots, auth.token])

  // Connections that are left out of the source are dropped from the index by its next sync;
  // with none left there is no sync, so the stored library is forgotten here.
  const reset = useCallback(async () => {
    queryClient.clear()
    await clearIndex()
  }, [queryClient])

  const connectDrive = useCallback(async () => {
    // Another account's library must not linger, so the old one is left first.
    if (driveConnected) {
      await auth.signOut()
      await reset()
    }
    await auth.signIn(driveConnected)
  }, [auth, driveConnected, reset])

  const addFolder = useCallback(async () => {
    const root = await local.add()
    if (root) connectNewLocalRoots([root.key])
  }, [local])

  const addPhotos = useCallback(async () => {
    const root = await local.addPhotos()
    if (root) connectNewLocalRoots([root.key])
  }, [local])

  const removeFolder = useCallback(
    async (key: string) => {
      await local.remove(key)
      const remaining = local.roots.filter((root) => root.key !== key)
      if (!driveConnected && remaining.length === 0) await reset()
    },
    [local, driveConnected, reset],
  )

  const reconnectFolder = useCallback(async () => {
    await local.reconnect()
  }, [local])

  const disconnect = useCallback(
    async (kind: SourceKind) => {
      if (kind === 'drive') {
        await auth.signOut()
        if (!localConnected) await reset()
      } else {
        await local.forgetAll()
        if (!driveConnected) await reset()
      }
    },
    [auth, local, driveConnected, localConnected, reset],
  )

  const disconnectAll = useCallback(async () => {
    await auth.signOut()
    await local.forgetAll()
    await reset()
  }, [auth, local, reset])

  const value = useMemo<ConnectionsState>(
    () => ({
      connections: [
        {
          kind: 'drive',
          name: DRIVE_CONNECTION_NAME,
          connected: driveConnected,
          folders: [],
          needsAccess: false,
          supported: true,
          canPickFolder: false,
          canAddPhotos: false,
        },
        {
          kind: 'local',
          name: LOCAL_CONNECTION_NAME,
          connected: localConnected,
          folders: [
            ...local.roots.map(({ key, name }) => ({
              key,
              name,
              needsAccess: false,
            })),
            ...local.pending.map(({ key, name }) => ({
              key,
              name,
              needsAccess: true,
            })),
          ],
          needsAccess: local.pending.length > 0,
          supported: local.supported || local.canAddPhotos,
          canPickFolder: local.supported,
          canAddPhotos: local.canAddPhotos,
        },
      ],
      source,
      loading: local.loading,
      error: auth.error ?? local.error,
      connectDrive,
      addFolder,
      addPhotos,
      removeFolder,
      reconnectFolder,
      disconnect,
      disconnectAll,
    }),
    [
      driveConnected,
      localConnected,
      local.roots,
      local.pending,
      local.supported,
      local.canAddPhotos,
      local.loading,
      local.error,
      auth.error,
      source,
      connectDrive,
      addFolder,
      addPhotos,
      removeFolder,
      reconnectFolder,
      disconnect,
      disconnectAll,
    ],
  )

  return (
    <ConnectionsContext.Provider value={value}>
      {children}
    </ConnectionsContext.Provider>
  )
}

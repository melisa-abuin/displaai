import { createContext, useContext } from 'react'
import type { ConnectionsState } from '../interfaces'

export const ConnectionsContext = createContext<ConnectionsState | null>(null)

export function useConnections(): ConnectionsState {
  const ctx = useContext(ConnectionsContext)
  if (!ctx)
    throw new Error('useConnections must be used within a ConnectionsProvider')
  return ctx
}

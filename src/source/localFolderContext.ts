import { createContext, useContext } from 'react'
import type { LocalFolderState } from '../interfaces'

export const LocalFolderContext = createContext<LocalFolderState | null>(null)

export function useLocalFolder(): LocalFolderState {
  const ctx = useContext(LocalFolderContext)
  if (!ctx)
    throw new Error('useLocalFolder must be used within a LocalFolderProvider')
  return ctx
}

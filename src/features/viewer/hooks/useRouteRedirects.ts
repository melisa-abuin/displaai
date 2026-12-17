import { useEffect } from 'react'
import type { FolderIndex, LibraryAlbum } from '../../../interfaces'
import { useNavigate, type Route } from '../../../lib/router'
import { redirectTarget } from '../utils/redirectTarget'

interface RouteRedirectsProps {
  route: Route
  index: FolderIndex | undefined
  navItems: LibraryAlbum[] | undefined
  hasConnected: boolean
  hasActiveAlbum: boolean
  hasMapAlbum: boolean
  hasActiveView: boolean
  hasPeekFolder: boolean
}

/** Sends the user somewhere valid when the URL points at something missing or not yet set up. */
export function useRouteRedirects({ navItems, ...state }: RouteRedirectsProps) {
  const navigate = useNavigate()
  const target = redirectTarget({ ...state, hasNavItems: !!navItems })

  useEffect(() => {
    if (target !== undefined) navigate(target, { replace: true })
  }, [target, navigate])
}

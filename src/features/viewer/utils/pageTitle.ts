import type { Route } from '../../../lib/router'

interface PageTitleContext {
  viewName: string | undefined
  albumPath: string | undefined
  mapAlbumPath: string | undefined
  peekPath: string | undefined
}

export function pageTitle(
  route: Route,
  { viewName, albumPath, mapAlbumPath, peekPath }: PageTitleContext,
): string {
  switch (route.name) {
    case 'settings':
      return 'Settings'
    case 'map':
      return `Map: ${viewName ?? mapAlbumPath ?? 'All photos'}`
    case 'folders':
      return 'Manage folders'
    case 'peek':
      return `Peek: ${peekPath ?? ''}`
    case 'views':
      return 'Manage views'
    default:
      return viewName ?? albumPath ?? 'All photos'
  }
}

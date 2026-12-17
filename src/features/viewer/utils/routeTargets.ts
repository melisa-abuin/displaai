import type { Route } from '../../../lib/router'

/** What a route points at: the folder or view it opens, and whether it browses photos. */
export function routeTargets(route: Route) {
  const isMapRoute = route.name === 'map'
  const isGalleryRoute =
    route.name === 'gallery' || route.name === 'album' || route.name === 'view'
  return {
    isMapRoute,
    isGalleryRoute,
    folderId: route.name === 'album' ? route.folderId : null,
    mapFolderId: isMapRoute ? (route.folderId ?? null) : null,
    viewId: route.name === 'view' || isMapRoute ? route.viewId : undefined,
  }
}

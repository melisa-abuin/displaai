import type { LightboxZoom } from '../../interfaces'

export const LIGHTBOX_PREFETCH_RADIUS = 3

/** How long a prefetched photo is kept if it isn't opened. */
export const LIGHTBOX_PREFETCH_GC_MS = 1000 * 60 * 2

export const LIGHTBOX_NO_ZOOM: LightboxZoom = { scale: 1, x: 0, y: 0 }
export const LIGHTBOX_MAX_ZOOM = 8
/** Scale a double click or double tap zooms in to. */
export const LIGHTBOX_DOUBLE_CLICK_ZOOM = 2.5
/** Factor for each press of the + and - keys. */
export const LIGHTBOX_KEY_ZOOM_STEP = 1.5
export const LIGHTBOX_WHEEL_ZOOM_SPEED = 0.002
/** Trackpad pinch gestures arrive as ctrl+wheel with much smaller deltas. */
export const LIGHTBOX_PINCH_WHEEL_ZOOM_SPEED = 0.01
/** Time constant of the glide towards the zoom a wheel, key or button asked for. */
export const LIGHTBOX_ZOOM_SMOOTHING_MS = 80
/** Longest frame step the glide accounts for, so a stalled tab doesn't jump. */
export const LIGHTBOX_ZOOM_MAX_FRAME_MS = 50
/** The glide ends once the scale and offsets are this close to their target. */
export const LIGHTBOX_ZOOM_SETTLE_SCALE = 0.001
export const LIGHTBOX_ZOOM_SETTLE_PIXELS = 0.5
/** Resolution of the zoom slider, which runs over the logarithm of the scale. */
export const LIGHTBOX_ZOOM_SLIDER_STEPS = 1000
/** Pixels a pointer must move before it counts as a drag rather than a click. */
export const LIGHTBOX_DRAG_THRESHOLD = 4

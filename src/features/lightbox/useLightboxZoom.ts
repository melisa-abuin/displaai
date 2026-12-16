import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'
import type { LightboxZoom } from '../../interfaces'
import {
  LIGHTBOX_DOUBLE_CLICK_ZOOM,
  LIGHTBOX_DRAG_THRESHOLD,
  LIGHTBOX_KEY_ZOOM_STEP,
  LIGHTBOX_MAX_ZOOM,
  LIGHTBOX_NO_ZOOM,
  LIGHTBOX_PINCH_WHEEL_ZOOM_SPEED,
  LIGHTBOX_WHEEL_ZOOM_SPEED,
  LIGHTBOX_ZOOM_MAX_FRAME_MS,
  LIGHTBOX_ZOOM_SETTLE_PIXELS,
  LIGHTBOX_ZOOM_SETTLE_SCALE,
  LIGHTBOX_ZOOM_SMOOTHING_MS,
} from './constants'

interface Point {
  x: number
  y: number
}

/** Keeps the image from being dragged further than its edge reaching the opposite edge of the stage. */
function clampPan(zoom: LightboxZoom, stage: DOMRect): LightboxZoom {
  const maxX = ((zoom.scale - 1) * stage.width) / 2
  const maxY = ((zoom.scale - 1) * stage.height) / 2
  return {
    scale: zoom.scale,
    x: Math.min(maxX, Math.max(-maxX, zoom.x)),
    y: Math.min(maxY, Math.max(-maxY, zoom.y)),
  }
}

/** Changes the scale while the point `at` (from the stage centre) stays under the same spot of the image. */
function zoomAt(
  zoom: LightboxZoom,
  scale: number,
  at: Point,
  stage: DOMRect,
): LightboxZoom {
  const next = Math.min(LIGHTBOX_MAX_ZOOM, Math.max(1, scale))
  if (next === 1) return LIGHTBOX_NO_ZOOM
  const ratio = next / zoom.scale
  return clampPan(
    {
      scale: next,
      x: at.x - ratio * (at.x - zoom.x),
      y: at.y - ratio * (at.y - zoom.y),
    },
    stage,
  )
}

/**
 * Wheel, pinch, drag, double click and +/-/0 zooming of the stage's image.
 * The zoom itself is owned by the caller so it can outlive the photo being shown.
 */
export function useLightboxZoom(
  stageRef: RefObject<HTMLElement | null>,
  zoom: LightboxZoom,
  onZoomChange: (zoom: LightboxZoom) => void,
  enabled: boolean,
) {
  const latest = useRef(zoom)
  // Where a running glide is heading; equals `latest` when none is running.
  const target = useRef(zoom)
  const frame = useRef<number | undefined>(undefined)
  const lastFrame = useRef(0)
  const pointers = useRef(new Map<number, Point>())
  const dragStart = useRef<Point | null>(null)
  const dragged = useRef(false)

  function emit(next: LightboxZoom) {
    latest.current = next
    onZoomChange(next)
  }

  function stopGlide() {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current)
    frame.current = undefined
  }

  /** Jumps straight to `next`, dropping any glide. */
  function apply(next: LightboxZoom) {
    stopGlide()
    target.current = next
    emit(next)
  }

  function glideStep(time: number) {
    const elapsed = Math.min(
      Math.max(time - lastFrame.current, 0),
      LIGHTBOX_ZOOM_MAX_FRAME_MS,
    )
    lastFrame.current = time
    const share = 1 - Math.exp(-elapsed / LIGHTBOX_ZOOM_SMOOTHING_MS)
    const from = latest.current
    const to = target.current
    if (
      Math.abs(to.scale - from.scale) < LIGHTBOX_ZOOM_SETTLE_SCALE &&
      Math.abs(to.x - from.x) < LIGHTBOX_ZOOM_SETTLE_PIXELS &&
      Math.abs(to.y - from.y) < LIGHTBOX_ZOOM_SETTLE_PIXELS
    ) {
      frame.current = undefined
      emit(to)
      return
    }
    // Scale and offsets move by the same share, which keeps the point being zoomed on under the cursor.
    emit({
      scale: from.scale + (to.scale - from.scale) * share,
      x: from.x + (to.x - from.x) * share,
      y: from.y + (to.y - from.y) * share,
    })
    frame.current = requestAnimationFrame(glideStep)
  }

  function glideTo(next: LightboxZoom) {
    target.current = next
    if (frame.current !== undefined) return
    lastFrame.current = performance.now() - 16
    frame.current = requestAnimationFrame(glideStep)
  }

  useEffect(() => stopGlide, [])

  function stageBox() {
    return stageRef.current?.getBoundingClientRect()
  }

  function fromCentre(point: Point, stage: DOMRect): Point {
    return {
      x: point.x - (stage.left + stage.width / 2),
      y: point.y - (stage.top + stage.height / 2),
    }
  }

  const zoomBy = (factor: number, point?: Point) => {
    const stage = stageBox()
    if (!stage) return
    const at = point ? fromCentre(point, stage) : { x: 0, y: 0 }
    // Built on the glide's target so quick successive wheel ticks add up.
    glideTo(zoomAt(target.current, target.current.scale * factor, at, stage))
  }

  const resetZoom = () => glideTo(LIGHTBOX_NO_ZOOM)

  /** Follows a slider, so it applies at once instead of gliding. */
  const zoomTo = (scale: number) => {
    const stage = stageBox()
    if (stage) apply(zoomAt(latest.current, scale, { x: 0, y: 0 }, stage))
  }

  useEffect(() => {
    const stageElement = stageRef.current
    if (!enabled || !stageElement) return
    // Not a React prop: those are passive and couldn't stop the browser's own page zoom.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      const speed = e.ctrlKey
        ? LIGHTBOX_PINCH_WHEEL_ZOOM_SPEED
        : LIGHTBOX_WHEEL_ZOOM_SPEED
      zoomBy(Math.exp(-delta * speed), { x: e.clientX, y: e.clientY })
    }
    stageElement.addEventListener('wheel', onWheel, { passive: false })
    return () => stageElement.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, stageRef])

  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      const target = e.target as HTMLElement
      if (
        target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      )
        return
      if (e.key === '+' || e.key === '=') zoomBy(LIGHTBOX_KEY_ZOOM_STEP)
      else if (e.key === '-') zoomBy(1 / LIGHTBOX_KEY_ZOOM_STEP)
      else if (e.key === '0') resetZoom()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled])

  function onPointerDown(e: PointerEvent) {
    if (!enabled) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    dragStart.current = { x: e.clientX, y: e.clientY }
  }

  function onPointerMove(e: PointerEvent) {
    const previous = pointers.current.get(e.pointerId)
    const stage = stageBox()
    if (!previous || !stage) return
    const point = { x: e.clientX, y: e.clientY }
    if (pointers.current.size === 2) {
      const other = [...pointers.current.entries()].find(
        ([id]) => id !== e.pointerId,
      )![1]
      const distance = Math.hypot(point.x - other.x, point.y - other.y)
      const previousDistance = Math.hypot(
        previous.x - other.x,
        previous.y - other.y,
      )
      const middle = { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 }
      const previousMiddle = {
        x: (previous.x + other.x) / 2,
        y: (previous.y + other.y) / 2,
      }
      const zoomed = zoomAt(
        latest.current,
        previousDistance
          ? (latest.current.scale * distance) / previousDistance
          : latest.current.scale,
        fromCentre(middle, stage),
        stage,
      )
      apply(
        zoomed.scale === 1
          ? zoomed
          : clampPan(
              {
                scale: zoomed.scale,
                x: zoomed.x + middle.x - previousMiddle.x,
                y: zoomed.y + middle.y - previousMiddle.y,
              },
              stage,
            ),
      )
      dragged.current = true
    } else if (latest.current.scale > 1 && dragStart.current) {
      if (
        !dragged.current &&
        Math.hypot(
          point.x - dragStart.current.x,
          point.y - dragStart.current.y,
        ) < LIGHTBOX_DRAG_THRESHOLD
      )
        return
      dragged.current = true
      apply(
        clampPan(
          {
            scale: latest.current.scale,
            x: latest.current.x + point.x - previous.x,
            y: latest.current.y + point.y - previous.y,
          },
          stage,
        ),
      )
    }
    pointers.current.set(e.pointerId, point)
  }

  function onPointerEnd(e: PointerEvent) {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size > 0) return
    dragStart.current = null
    // The click that follows a drag arrives right after this event.
    setTimeout(() => {
      dragged.current = false
    })
  }

  function onDoubleClick(e: { clientX: number; clientY: number }) {
    if (!enabled) return
    if (target.current.scale > 1) resetZoom()
    else zoomBy(LIGHTBOX_DOUBLE_CLICK_ZOOM, { x: e.clientX, y: e.clientY })
  }

  /** Stops the end of a drag from also closing the lightbox. */
  function onClickCapture(e: { stopPropagation: () => void }) {
    if (dragged.current) e.stopPropagation()
  }

  return {
    stageProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onClickCapture,
    },
    onDoubleClick,
    zoomIn: () => zoomBy(LIGHTBOX_KEY_ZOOM_STEP),
    zoomOut: () => zoomBy(1 / LIGHTBOX_KEY_ZOOM_STEP),
    resetZoom,
    zoomTo,
  }
}

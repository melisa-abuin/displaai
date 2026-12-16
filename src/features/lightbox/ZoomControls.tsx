import { ICON_PROPS } from '../../ui/constants'
import { Switch } from '../../ui/Switch'
import { LIGHTBOX_MAX_ZOOM, LIGHTBOX_ZOOM_SLIDER_STEPS } from './constants'
import styles from './ZoomControls.module.css'

const MAX_LOG = Math.log(LIGHTBOX_MAX_ZOOM)

export function ZoomControls({
  scale,
  onZoomIn,
  onZoomOut,
  onReset,
  onScaleChange,
  keepZoom,
  onKeepZoomChange,
}: {
  scale: number
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
  onScaleChange: (scale: number) => void
  keepZoom: boolean
  onKeepZoomChange: (keep: boolean) => void
}) {
  // The slider runs over the logarithm so every part of it feels equally fast.
  const position = Math.round(
    (Math.log(scale) / MAX_LOG) * LIGHTBOX_ZOOM_SLIDER_STEPS,
  )

  function onSlide(value: string) {
    onScaleChange(
      Math.exp((Number(value) / LIGHTBOX_ZOOM_SLIDER_STEPS) * MAX_LOG),
    )
  }

  return (
    <div className={styles.controls} role="group" aria-label="Zoom">
      <button
        type="button"
        className={styles.button}
        aria-label="Zoom out"
        disabled={scale <= 1}
        onClick={onZoomOut}
      >
        <svg {...ICON_PROPS} aria-hidden="true">
          <path d="M5 12h14" />
        </svg>
      </button>
      <input
        type="range"
        className={styles.slider}
        aria-label="Zoom level"
        min={0}
        max={LIGHTBOX_ZOOM_SLIDER_STEPS}
        value={position}
        onChange={(e) => onSlide(e.target.value)}
      />
      <button
        type="button"
        className={styles.button}
        aria-label="Zoom in"
        disabled={scale >= LIGHTBOX_MAX_ZOOM}
        onClick={onZoomIn}
      >
        <svg {...ICON_PROPS} aria-hidden="true">
          <path d="M5 12h14M12 5v14" />
        </svg>
      </button>
      <button
        type="button"
        className={styles.percent}
        aria-label="Reset zoom"
        title="Reset zoom"
        onClick={onReset}
      >
        {Math.round(scale * 100)}%
      </button>
      <div
        className={styles.keep}
        title="Keep the zoom when moving to another photo"
      >
        <span className={styles.keepLabel}>Keep zoom</span>
        <Switch
          aria-label="Keep zoom between photos"
          checked={keepZoom}
          onChange={(e) => onKeepZoomChange(e.target.checked)}
        />
      </div>
    </div>
  )
}

/** Tags of local photos, kept in the picked folder since files can't hold custom properties. */
export const LOCAL_SIDECAR_NAME = '.displaai.json'

/** Where "deleted" local photos are moved, so they can still be restored by hand. */
export const LOCAL_TRASH_NAME = '.displaai-trash'

export const LOCAL_MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
  heic: 'image/heic',
  heif: 'image/heif',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
}

export const HANDLE_DB_NAME = 'displaai-local'

export const HANDLE_STORE = 'handles'

/** Folders that are never scanned: system or tool folders that hold no photos of the user's. */
export const LOCAL_SKIPPED_FOLDERS = [
  'node_modules',
  '$recycle.bin',
  'system volume information',
]

export const ROOTS_KEY = 'roots'

/** Where the GPS position found in each photo is remembered, so photos are only read once. */
export const LOCATIONS_KEY = 'locations'

/** How many photos are read for their position at once. */
export const LOCATION_READ_CONCURRENCY = 6

/** Where the single folder of the first version was kept. */
export const LEGACY_ROOT_KEY = 'root'

/** The key of a picked folder (a UUID) and, after a slash, the path inside it; no Drive id looks like this. */
export const LOCAL_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\/|$)/i

export const DRIVE_CONNECTION_NAME = 'Google Drive'

export const LOCAL_CONNECTION_NAME = 'This device'

/** The folder of the app's own storage holding the photos added with the file picker. */
export const DEVICE_DIRECTORY = 'photos'

export const DEVICE_ROOT_NAME = 'Photos on this device'

/** What the file picker offers. */
export const PHOTO_PICKER_ACCEPT = 'image/*,video/*'

/** Quality (0 to 1) of the JPEG copies made of HEIC photos for display. */
export const HEIC_JPEG_QUALITY = 0.9

/** Local videos get a picture from a frame this many seconds in (or halfway, if shorter). */
export const VIDEO_THUMBNAIL_SEEK_SECONDS = 1

export const VIDEO_THUMBNAIL_MAX_SIDE = 640

export const VIDEO_THUMBNAIL_QUALITY = 0.8

/** Local pictures of at least this many bytes get a small copy for the grid instead of being decoded in full. */
export const LOCAL_THUMBNAIL_MIN_BYTES = 300_000

/** Width of those small copies, in pixels. */
export const LOCAL_THUMBNAIL_WIDTH = 480

export const LOCAL_THUMBNAIL_QUALITY = 0.8

/** How many small copies are made at once, following the processor; the decoding itself happens off the page's thread. */
export const LOCAL_THUMBNAIL_CONCURRENCY = Math.min(
  8,
  Math.max(4, globalThis.navigator?.hardwareConcurrency ?? 4),
)

/** Thumbnail requests further apart than this belong to different screens of the gallery; the newest screen goes first. */
export const LOCAL_THUMBNAIL_WAVE_GAP_MS = 250

/** Where the pictures made for local files are kept, so they are only made once. */
export const THUMBNAIL_CACHE_DB_NAME = 'displaai-thumbnails'

export const THUMBNAIL_CACHE_STORE = 'thumbnails'

/** The oldest pictures are dropped beyond this many. */
export const THUMBNAIL_CACHE_MAX_ENTRIES = 5000

/** How many pictures are saved between checks of the limit. */
export const THUMBNAIL_CACHE_PRUNE_EVERY = 100

/** A saved picture that takes longer to read than this is made again instead. */
export const THUMBNAIL_CACHE_READ_TIMEOUT_MS = 1500

/** Changing the size or format of the pictures must change this, so old ones aren't reused. */
export const THUMBNAIL_CACHE_VERSION = 1

/** A video that takes longer than this to load gets no picture, so it can't hold up the others. */
export const VIDEO_THUMBNAIL_TIMEOUT_MS = 15_000

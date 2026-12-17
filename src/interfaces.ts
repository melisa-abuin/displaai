/** Shared interfaces and types used across the app. */

export interface AccessToken {
  value: string
  expiresAt: number
}

export interface AuthState {
  token: string | null
  error: string | null
  isConfigured: boolean
  /** Resolves with whether a token was obtained. */
  /** Opens the account chooser when chooseAccount is set. */
  signIn: (chooseAccount?: boolean) => Promise<boolean>
  signOut: () => Promise<void>
}

export interface DriveFolder {
  id: string
  name: string
  parentId?: string
  path: string
  /** False for folders other people shared with you. */
  ownedByMe: boolean
  /** Images directly inside this folder (not in subfolders). */
  photoCount: number
  /** Images in this folder and all of its subfolders. */
  totalCount: number
}

export interface DrivePhoto {
  id: string
  name: string
  mimeType: string
  /** Ids of the folders containing the photo; always present for photos from the local index. */
  parents?: string[]
  thumbnailLink?: string
  /** When `thumbnailLink` was fetched (ms); the link expires after a while. */
  thumbnailAt?: number
  /** Present only when the image has EXIF data (GPS may be missing). */
  imageMediaMetadata?: {
    location?: { latitude: number; longitude: number; altitude?: number }
    time?: string
    width?: number
    height?: number
  }
  createdTime?: string
  /** Bytes, as a string (Drive's format). */
  size?: string
  /** Custom properties private to this app; tags are stored as 'tag.<hash>' keys holding the tag name. */
  appProperties?: Record<string, string>
}

export interface TagCount {
  name: string
  count: number
}

export interface Library {
  folders: DriveFolder[]
  /** Every distinct tag used by any photo in the Drive. */
  tags: TagCount[]
}

/** A photo as kept in the local index. */
export interface IndexedPhoto extends DrivePhoto {
  parents: string[]
}

/** A folder as kept in the local index. */
export interface IndexedFolder {
  id: string
  name: string
  parents?: string[]
  ownedByMe: boolean
}

export interface PhotoPage {
  /** The folder all the photos of this page are in. */
  folderId?: string
  files: DrivePhoto[]
}

export interface PhotoLocation {
  id: string
  name: string
  latitude: number
  longitude: number
  thumbnailLink?: string
  thumbnailAt?: number
  /** The folder (album) the photo is in. */
  parentId?: string
  /** EXIF capture time, falling back to when the file was added. */
  date?: string
}

/** How far the lightbox photo is magnified, and where it was dragged to (px from centre). */
export interface LightboxZoom {
  scale: number
  x: number
  y: number
}

export interface ConnectedFolder {
  id: string
  /** Also show everything inside the folder's subfolders. */
  recursive: boolean
}

export interface FolderIndex {
  byId: Map<string, DriveFolder>
  /** Non-empty folders grouped by parent; top-level folders are under `null`. */
  children: Map<string | null, DriveFolder[]>
}

export interface TagChange {
  photoId: string
  add: string[]
  remove: string[]
}

/** `any` keeps photos with at least one selected tag, `all` those with every one. */
export type TagMatch = 'any' | 'all'

export interface TagFilter {
  /** Tags to include, combined according to `match`. */
  tags: readonly string[]
  /** Photos with any of these tags are always left out. */
  exclude: readonly string[]
  match: TagMatch
}

interface ViewFolder {
  id: string
  /** Also include everything inside the folder's subfolders. */
  recursive: boolean
}

/** A saved gallery: photos from some folders (all connected ones if none), narrowed by tags. */
export interface CustomView {
  id: string
  name: string
  folders: ViewFolder[]
  tags: string[]
  exclude: string[]
  match: TagMatch
}

export interface Crop {
  x: number
  y: number
  w: number
  h: number
}

type OverlayStyle = 'plain' | 'outline' | 'band'

/** Text or an emoji sticker; position and size are fractions of the output. */
export interface Overlay {
  id: number
  kind: 'text' | 'emoji'
  text: string
  x: number
  y: number
  /** Font size as a fraction of the output height. */
  size: number
  color: string
  style: OverlayStyle
  bold: boolean
}

export type FaceMode = 'none' | 'blur' | 'pixelate' | 'emoji'

export interface Tint {
  color: string
  alpha: number
  mode: GlobalCompositeOperation
}

export interface FilterPreset {
  id: string
  name: string
  brightness?: number
  contrast?: number
  saturate?: number
  sepia?: number
  grayscale?: number
  hue?: number
  fade?: number
  vignette?: number
  grain?: number
  glow?: number
  tint?: Tint
}

type FrameStyle = 'none' | 'solid' | 'polaroid'

export interface Adjust {
  brightness: number
  contrast: number
  saturation: number
  warmth: number
  fade: number
  glow: number
  blur: number
  vignette: number
  grain: number
}

export interface EditState {
  /** Quarter turns clockwise. */
  rotate: number
  flipX: boolean
  flipY: boolean
  /** Straighten angle in degrees. */
  angle: number
  /** Fractions of the rotated image. */
  crop: Crop
  /** Output width in pixels before the frame (height follows the crop); null keeps the cropped size. */
  width: number | null
  filter: string
  filterAmount: number
  adjust: Adjust
  faces: FaceMode
  faceEmoji: string
  frame: { style: FrameStyle; color: string; size: number }
  overlays: Overlay[]
}

/** A region of an image; every coordinate is a 0-1 fraction of the image's size. */
export interface Region {
  x: number
  y: number
  width: number
  height: number
  score: number
  label?: string
}

export type MediaKind = 'images' | 'gifs' | 'videos'

export type SortOrder = 'taken-desc' | 'taken-asc' | 'added-desc' | 'added-asc'

export interface TimelineMonth {
  key: number
  year?: number
  label: string
  shortLabel: string
  /** Index of the month's heading in the list. */
  itemIndex: number
}

/** Whether the folders show as a photo grid or on the map. */
export type ViewMode = 'photos' | 'map'

/** A folder enabled in Manage folders; depth is its nesting below the connected folder. */
export interface ViewFolderOption {
  folder: DriveFolder
  depth: number
}

export interface SidebarView {
  id: string
  name: string
  /** Photos the view shows; unset until the library has loaded. */
  count: number | undefined
}

/** A connected folder and the ids of the folders holding the photos it covers. */
export interface ConnectedAlbum {
  folder: DriveFolder
  ids: string[]
}

/** A connected folder, or a subfolder of a recursive one, as listed in the sidebar. */
export interface LibraryAlbum extends ConnectedAlbum {
  /** 0 for connected folders; subfolders are nested beneath them. */
  depth: number
}

export interface SidebarAlbum {
  folder: DriveFolder
  /** 0 for connected folders; subfolders are nested beneath them. */
  depth: number
}

/** How many items a source has found so far while it lists everything it holds. */
export interface ScanProgress {
  kind: SourceKind
  count: number
  /** The source has listed everything it holds. */
  done?: boolean
}

/** Everything that changed in a media source since a sync cursor. */
export interface ChangeSet {
  photos: IndexedPhoto[]
  folders: IndexedFolder[]
  /** Ids that are gone, trashed, or no longer an image, video or folder. */
  removedIds: string[]
  /** Pass to the next `listChanges` call. */
  cursor: string
  /** Ids this change set lists in full: indexed ones it doesn't contain are gone too. */
  replaced?: (id: string) => boolean
}

/** CSS transform that turns a HEIC's stored pixels upright. */
export interface HeicTransform {
  css: string
  /** Whether width and height end up swapped. */
  sideways: boolean
}

/** An edited image to save: as a new file, or (with `replaceId`) over an existing one. */
export interface UploadFile {
  name: string
  blob: Blob
  parentId?: string
  appProperties?: Record<string, string>
  replaceId?: string
}

/** Where photos come from (Google Drive, a folder on this computer, ...). */
export interface MediaSource {
  /** `merged` for a source that combines the others. */
  kind: SourceKind | 'merged'
  /** Marks the current state of the source; taken before a full listing. */
  getCursor(): Promise<string>
  listAll(
    onProgress?: (progress: ScanProgress) => void,
  ): Promise<{ photos: IndexedPhoto[]; folders: IndexedFolder[] }>
  /** Everything changed since `cursor`; rejects when the cursor is no longer valid. */
  listChanges(
    cursor: string,
    onProgress?: (progress: ScanProgress) => void,
  ): Promise<ChangeSet>
  /** Whether a rejection of `listChanges` means a full listing is needed. */
  isCursorInvalid(error: unknown): boolean
  fetchBlob(photoId: string): Promise<Blob>
  /** Fresh thumbnail links; ids missing from the result failed. Absent when links never expire. */
  fetchThumbnailLinks?(
    photoIds: readonly string[],
  ): Promise<Map<string, string | undefined>>
  fetchHeicTransform(photoId: string): Promise<HeicTransform | null>
  /** Resolves with the photo's resulting properties. */
  updateTags(
    photoId: string,
    change: { add?: string[]; remove?: string[] },
  ): Promise<Record<string, string>>
  renamePhoto(photoId: string, name: string): Promise<string>
  trashPhoto(photoId: string): Promise<void>
  /** Resolves with the saved file's id. */
  uploadImage(file: UploadFile): Promise<string>
  /** Who is signed in, if the source has accounts. */
  getAccountLabel(): Promise<string | null>
}

/** A folder on this computer the user picked, or the photos added to this device with the file picker. */
export interface LocalRoot {
  /** Stable id; prefixes the ids of everything inside the folder. */
  key: string
  name: string
  handle: FileSystemDirectoryHandle
  /** Photos copied into the app's own storage (for browsers that can't open folders). */
  device?: boolean
}

/** The folders on this computer, as a connection the user can switch to. */
export interface LocalFolderState {
  /** Whether this browser can open folders (Chrome and other Chromium browsers). */
  supported: boolean
  /** Whether photos can be added with the file picker and kept in the app's storage. */
  canAddPhotos: boolean
  /** The remembered folders are still being looked up. */
  loading: boolean
  /** Folders in use. */
  roots: LocalRoot[]
  /** Remembered folders that need the user to allow access again. */
  pending: LocalRoot[]
  error: string | null
  /** Asks the user for a folder and remembers it; resolves with it, or null if none was added. */
  add: () => Promise<LocalRoot | null>
  /** Asks the user for photos and keeps copies of them; resolves with where they are, or null if none was added. */
  addPhotos: () => Promise<LocalRoot | null>
  remove: (key: string) => Promise<void>
  /** Resolves with whether the user allowed access to any remembered folder. */
  reconnect: () => Promise<boolean>
  forgetAll: () => Promise<void>
}

export type SourceKind = 'drive' | 'local'

export interface ConnectionFolder {
  key: string
  name: string
  needsAccess: boolean
}

/** One place photos can come from, as listed in the settings. */
export interface Connection {
  kind: SourceKind
  name: string
  connected: boolean
  /** The picked folders of a local connection. */
  folders: ConnectionFolder[]
  /** Remembered folders must be allowed again before they can be used. */
  needsAccess: boolean
  /** Whether photos can be brought in at all, by folder or with the file picker. */
  supported: boolean
  /** Whether this browser can open whole folders. */
  canPickFolder: boolean
  /** Whether photos can be added with the file picker. */
  canAddPhotos: boolean
}

export interface ConnectionsState {
  connections: Connection[]
  /** Reads from every connected connection at once; null when none is usable and the sign-in page is shown. */
  source: MediaSource | null
  /** The remembered folders are still being looked up. */
  loading: boolean
  error: string | null
  connectDrive: () => Promise<void>
  /** Adds another folder from this computer. */
  addFolder: () => Promise<void>
  /** Adds photos picked with the file picker, for browsers that can't open folders. */
  addPhotos: () => Promise<void>
  removeFolder: (key: string) => Promise<void>
  reconnectFolder: () => Promise<void>
  disconnect: (kind: SourceKind) => Promise<void>
  disconnectAll: () => Promise<void>
}
import type { MediaSource } from '../interfaces'
import {
  DriveHttpError,
  fetchHeicTransform,
  fetchPhotoBlob,
  fetchThumbnailLinks,
  getStartPageToken,
  getUserEmail,
  listAllFolders,
  listAllPhotos,
  listChanges,
  renamePhoto,
  trashPhoto,
  updatePhotoTags,
  uploadImage,
} from './api'
import { INVALID_CURSOR_STATUSES } from './constants'

/** A {@link MediaSource} backed by Google Drive, using an OAuth access token. */
export function createDriveSource(token: string): MediaSource {
  return {
    kind: 'drive',
    getCursor: () => getStartPageToken(token),
    async listAll(onProgress) {
      // Photos and folders are listed side by side, so their counts are added up.
      let photoCount = 0
      let folderCount = 0
      const report = () =>
        onProgress?.({ kind: 'drive', count: photoCount + folderCount })
      report()
      const [photos, folders] = await Promise.all([
        listAllPhotos(token, (count) => {
          photoCount = count
          report()
        }),
        listAllFolders(token, (count) => {
          folderCount = count
          report()
        }),
      ])
      return { photos, folders }
    },
    async listChanges(cursor) {
      const { newStartPageToken, ...rest } = await listChanges(token, cursor)
      return { ...rest, cursor: newStartPageToken }
    },
    isCursorInvalid: (error) =>
      error instanceof DriveHttpError &&
      INVALID_CURSOR_STATUSES.includes(error.status),
    fetchBlob: (photoId) => fetchPhotoBlob(token, photoId),
    fetchThumbnailLinks: (photoIds) => fetchThumbnailLinks(token, photoIds),
    fetchHeicTransform: (photoId) => fetchHeicTransform(token, photoId),
    updateTags: (photoId, change) => updatePhotoTags(token, photoId, change),
    renamePhoto: (photoId, name) => renamePhoto(token, photoId, name),
    trashPhoto: (photoId) => trashPhoto(token, photoId),
    uploadImage: (file) => uploadImage(token, file),
    async getAccountLabel() {
      return (await getUserEmail(token)) ?? null
    },
  }
}

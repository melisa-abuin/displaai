const OPTIONS = { mode: 'readwrite' } as const

// The permission methods and the picker are not in TypeScript's DOM types yet.
type PermissionedHandle = FileSystemDirectoryHandle & {
  queryPermission(options: typeof OPTIONS): Promise<PermissionState>
  requestPermission(options: typeof OPTIONS): Promise<PermissionState>
}

export const isFolderPickerSupported = () => 'showDirectoryPicker' in window

export function pickFolder(): Promise<FileSystemDirectoryHandle> {
  return (
    window as unknown as {
      showDirectoryPicker(options: typeof OPTIONS): Promise<FileSystemDirectoryHandle>
    }
  ).showDirectoryPicker(OPTIONS)
}

/** Whether the folder can be read and written without asking the user again. */
export async function hasFolderAccess(handle: FileSystemDirectoryHandle) {
  const { queryPermission } = handle as Partial<PermissionedHandle>
  // Browsers without the permission methods only hold folders of their own storage.
  if (!queryPermission) return true
  return (await queryPermission.call(handle, OPTIONS)) === 'granted'
}

/** Must be called from a click: asks the user to allow the remembered folder again. */
export async function requestFolderAccess(handle: FileSystemDirectoryHandle) {
  return (await (handle as PermissionedHandle).requestPermission(OPTIONS)) === 'granted'
}

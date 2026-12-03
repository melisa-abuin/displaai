import { useScanCounts } from '../../../drive/libraryStore'
import type { Connection } from '../../../interfaces'
import { formatNumber } from '../../../lib/format'
import { useConnections } from '../../../source/connectionsContext'
import { Button } from '../../../ui/Button'
import styles from '../Settings.module.css'

function status(connection: Connection, scanned: number | undefined): string {
  if (!connection.supported) return 'Not supported by this browser'
  if (!connection.connected && !connection.needsAccess) return 'Not connected'
  const count = connection.folders.length
  const base =
    connection.kind === 'local'
      ? `${count} ${count === 1 ? 'folder' : 'folders'}`
      : 'Connected'
  // The total isn't known until the listing ends, so only a count is shown.
  return scanned === undefined
    ? base
    : `${base} · Loading… ${formatNumber(scanned)} found`
}

export function ConnectionRow({ connection }: { connection: Connection }) {
  const {
    connectDrive,
    addFolder,
    addPhotos,
    removeFolder,
    reconnectFolder,
    disconnect,
  } = useConnections()
  const scanned = useScanCounts()[connection.kind]
  const { kind, connected, needsAccess, supported, folders, canPickFolder } =
    connection
  const isDrive = kind === 'drive'
  const hasAny = connected || needsAccess
  const connectLabel = !hasAny
    ? 'Connect'
    : isDrive
      ? 'Switch account'
      : canPickFolder
        ? 'Add folder'
        : 'Add photos'
  const connect = () => {
    if (isDrive) void connectDrive()
    else if (canPickFolder) void addFolder()
    else void addPhotos()
  }
  return (
    <>
      <div className={styles.row}>
        <div className={styles.connection}>
          <span>{connection.name}</span>
          <span
            className={styles.hint}
            role={scanned === undefined ? undefined : 'status'}
          >
            {status(connection, scanned)}
          </span>
        </div>
        {supported && (
          <div className={styles.actions}>
            {needsAccess && (
              <Button small onClick={() => void reconnectFolder()}>
                Reopen
              </Button>
            )}
            <Button
              small
              variant={hasAny ? 'outline' : undefined}
              onClick={connect}
            >
              {connectLabel}
            </Button>
            {hasAny && (
              <Button
                small
                variant="outline"
                onClick={() => void disconnect(kind)}
              >
                Disconnect
              </Button>
            )}
          </div>
        )}
      </div>
      {folders.map((folder) => (
        <div key={folder.key} className={`${styles.row} ${styles.subRow}`}>
          <div className={styles.connection}>
            <span>{folder.name}</span>
            {folder.needsAccess && (
              <span className={styles.hint}>Needs access</span>
            )}
          </div>
          <Button
            small
            variant="outline"
            aria-label={`Remove ${folder.name}`}
            onClick={() => void removeFolder(folder.key)}
          >
            Remove
          </Button>
        </div>
      ))}
    </>
  )
}

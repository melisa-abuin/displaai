import type { SourceKind } from '../../../interfaces'
import { useConnections } from '../../../source/connectionsContext'
import styles from '../Sidebar.module.css'

function Link({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={styles.connectLink} onClick={onClick}>
      {label}
    </button>
  )
}

/** Shown in place of a source's folders when it has none: a link to connect it. */
export function ConnectPrompt({ kind }: { kind: SourceKind }) {
  const { connections, connectDrive, addFolder, addPhotos, reconnectFolder } =
    useConnections()
  const connection = connections.find((c) => c.kind === kind)
  if (!connection) return null
  const { connected, needsAccess, supported, canPickFolder } = connection

  if (!supported)
    return <p className={styles.status}>Not supported by this browser.</p>
  if (needsAccess)
    return (
      <Link label="Reopen folders" onClick={() => void reconnectFolder()} />
    )
  if (connected)
    return <p className={styles.status}>No folders connected yet.</p>

  if (kind === 'drive')
    return (
      <Link label="Sign in with Google" onClick={() => void connectDrive()} />
    )
  if (canPickFolder)
    return <Link label="Open a folder" onClick={() => void addFolder()} />
  return <Link label="Add photos" onClick={() => void addPhotos()} />
}

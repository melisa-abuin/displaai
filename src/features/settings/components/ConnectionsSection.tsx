import { useConnections } from '../../../source/connectionsContext'
import styles from '../Settings.module.css'
import { ConnectionRow } from './ConnectionRow'
import { SettingsSection } from './SettingsSection'

/** Every place photos can come from, with the one in use marked. */
export function ConnectionsSection() {
  const { connections, error } = useConnections()
  return (
    <SettingsSection
      id="connections"
      title="Connections"
      hint="Photos from every connection are shown together."
    >
      {connections.map((connection) => (
        <ConnectionRow key={connection.kind} connection={connection} />
      ))}
      {error && (
        <p role="alert" className={styles.hint}>
          {error}
        </p>
      )}
    </SettingsSection>
  )
}

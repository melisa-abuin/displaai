import { reloadApp } from '../../../queryClient'
import { useConnections } from '../../../source/connectionsContext'
import { Button } from '../../../ui/Button'
import styles from '../Settings.module.css'

export function SettingsFooter() {
  const { disconnectAll } = useConnections()
  const logOut = () => void disconnectAll()
  return (
    <div className={styles.footer}>
      <Button onClick={logOut}>Log out</Button>
      {import.meta.env.DEV && (
        <Button
          onClick={reloadApp}
          title="Reloading can help with issues like outdated cache or version conflicts."
        >
          Reload App
        </Button>
      )}
    </div>
  )
}

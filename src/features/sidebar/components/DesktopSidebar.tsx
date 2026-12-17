import type { ReactNode } from 'react'
import type { ViewMode } from '../../../interfaces'
import { SettingsIcon } from '../../../ui/icons/Icons'
import { VIEW_MODE_OPTIONS } from '../constants'
import { NavItem } from './NavItem'
import styles from '../Sidebar.module.css'

function Account({
  isSettingsOpen,
  onOpenSettings,
}: Pick<DesktopSidebarProps, 'isSettingsOpen' | 'onOpenSettings'>) {
  return (
    <div className={styles.account}>
      <button
        type="button"
        className={styles.settingsButton}
        aria-current={isSettingsOpen ? 'page' : undefined}
        onClick={onOpenSettings}
      >
        <span className={styles.settingsLabel}>Configuration</span>
        <SettingsIcon width="20" height="20" />
      </button>
    </div>
  )
}

interface DesktopSidebarProps {
  mode: ViewMode
  isSettingsOpen: boolean
  onModeChange: (mode: ViewMode) => void
  onOpenSettings: () => void
  /** Goes to all folders, like the first item of the list. */
  onHome: () => void
  /** The folders and tags. */
  children: ReactNode
}

export function DesktopSidebar({
  mode,
  isSettingsOpen,
  onModeChange,
  onOpenSettings,
  onHome,
  children,
}: DesktopSidebarProps) {
  return (
    <aside className={styles.sidebar} aria-label="Albums">
      <h1 className={styles.brand}>
        <button type="button" className={styles.brandButton} onClick={onHome}>
          <img
            className={styles.logo}
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt=""
          />
          <span className={styles.title}>Displaai</span>
        </button>
      </h1>
      {isSettingsOpen ? (
        <nav className={styles.nav}>
          <NavItem
            label="Gallery"
            count={undefined}
            isCurrent={false}
            onClick={onHome}
          />
          <NavItem
            label="Configuration"
            count={undefined}
            isCurrent
            onClick={onOpenSettings}
          />
        </nav>
      ) : (
        <>
          <div className={styles.mode} role="group" aria-label="View">
            {VIEW_MODE_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={styles.modeOption}
                aria-pressed={mode === value}
                onClick={() => onModeChange(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {children}
          <Account
            isSettingsOpen={isSettingsOpen}
            onOpenSettings={onOpenSettings}
          />
        </>
      )}
    </aside>
  )
}

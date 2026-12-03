import type { ReactNode } from 'react'
import { ChevronIcon } from '../../../ui/icons/Icons'
import styles from '../Sidebar.module.css'

interface FolderSectionProps {
  title: string
  isOpen: boolean
  onToggle: () => void
  children: ReactNode
}

/** A collapsible group of folders from one source, headed like the tags. */
export function FolderSection({
  title,
  isOpen,
  onToggle,
  children,
}: FolderSectionProps) {
  return (
    <section className={styles.section} aria-label={title}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>
          <button
            type="button"
            className={styles.sectionToggle}
            aria-expanded={isOpen}
            onClick={onToggle}
          >
            <ChevronIcon className={isOpen ? styles.chevronOpen : undefined} />
            {title}
          </button>
        </h2>
      </div>
      {isOpen && children}
    </section>
  )
}

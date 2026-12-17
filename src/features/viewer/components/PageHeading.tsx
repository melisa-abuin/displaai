import styles from './PageHeading.module.css'

interface PageHeadingProps {
  title: string
  /** Shows a back arrow that calls this. */
  onBack?: () => void
  primary?: boolean
}

export function PageHeading({ title, onBack, primary }: PageHeadingProps) {
  return (
    <div className={styles.row}>
      {onBack && (
        <button
          type="button"
          className={styles.backArrow}
          aria-label="Back to settings"
          onClick={onBack}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </button>
      )}
      <h2 className={`${styles.heading} ${primary ? styles.primary : ''}`}>
        {title}
      </h2>
    </div>
  )
}

import styles from './LoadingScreen.module.css'

export function LoadingScreen() {
  return (
    <div className={styles.loader} role="status">
      <img src={`${import.meta.env.BASE_URL}loader.gif`} alt="" />
      <p>Organizing your pictures&hellip;</p>
      <div className={styles.progress} aria-hidden="true">
        <div className={styles.progressBar} />
      </div>
    </div>
  )
}

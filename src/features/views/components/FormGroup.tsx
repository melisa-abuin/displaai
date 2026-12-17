import type { ReactNode } from 'react'
import styles from './FormGroup.module.css'

interface FormGroupProps {
  legend: string
  hint: string
  children: ReactNode
}

/** A titled section of the view form, with a line explaining it. */
export function FormGroup({ legend, hint, children }: FormGroupProps) {
  return (
    <fieldset className={styles.group}>
      <legend>{legend}</legend>
      <p className={styles.hint}>{hint}</p>
      {children}
    </fieldset>
  )
}

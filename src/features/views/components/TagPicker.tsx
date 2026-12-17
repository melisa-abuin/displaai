import type { TagCount, TagFilter } from '../../../interfaces'
import { cycleTag, tagState } from '../../../drive/tagFilter'
import { VIEW_MATCH_OPTIONS } from '../constants'
import { FormGroup } from './FormGroup'
import styles from './TagPicker.module.css'

interface TagPickerProps {
  tags: TagCount[] | undefined
  filter: TagFilter
  onChange: (filter: TagFilter) => void
}

/** Tags to include or exclude; each click cycles a tag through include, exclude and off. */
export function TagPicker({ tags, filter, onChange }: TagPickerProps) {
  return (
    <FormGroup
      legend="Tags"
      hint="Click a tag once to include it, twice to exclude it, three times to clear it."
    >
      {filter.tags.length > 1 && (
        <div className={styles.match} role="group" aria-label="Match">
          {VIEW_MATCH_OPTIONS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter.match === value}
              onClick={() => onChange({ ...filter, match: value })}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className={styles.tags}>
        {(tags ?? []).map((tag) => {
          const state = tagState(filter, tag.name)
          return (
            <button
              key={tag.name}
              type="button"
              className={styles.tag}
              data-state={state}
              aria-pressed={state !== 'off'}
              onClick={() => onChange(cycleTag(filter, tag.name))}
            >
              {state === 'exclude' ? 'Not ' : ''}
              {tag.name}
            </button>
          )
        })}
        {tags?.length === 0 && <span>No tags yet.</span>}
      </div>
    </FormGroup>
  )
}

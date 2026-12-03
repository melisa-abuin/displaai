import type { DrivePhoto, SortOrder } from '../interfaces'
import { parseDate } from './format'
import { SORT_OPTIONS } from './constants'

export function isSortOrder(value: unknown): value is SortOrder {
  return SORT_OPTIONS.some((option) => option.value === value)
}

/** The moment a photo is placed at for the order: capture time falls back to the added time. */
function photoTime(photo: DrivePhoto, order: SortOrder): number | undefined {
  const raw = order.startsWith('taken')
    ? (photo.imageMediaMetadata?.time ?? photo.createdTime)
    : photo.createdTime
  return parseDate(raw)?.getTime()
}

export interface Dated<T> {
  item: T
  /** Epoch ms; unset when the photo has no usable date. */
  time?: number
}

/** Sorts by date, keeping undated photos last whichever the direction. */
export function sortByDate<T>(
  items: readonly T[],
  getPhoto: (item: T) => DrivePhoto,
  order: SortOrder,
): Dated<T>[] {
  const direction = order.endsWith('asc') ? 1 : -1
  return items
    .map((item) => ({ item, time: photoTime(getPhoto(item), order) }))
    .sort((a, b) => {
      if (a.time === undefined || b.time === undefined)
        return (a.time === undefined ? 1 : 0) - (b.time === undefined ? 1 : 0)
      return (a.time - b.time) * direction
    })
}

export interface MonthKey {
  /** Unique and ordered per calendar month; -1 for undated. */
  key: number
  year?: number
  label: string
  /** The month alone, abbreviated (e.g. "Dec"). */
  shortLabel: string
}

const NO_DATE: MonthKey = { key: -1, label: 'No date', shortLabel: 'No date' }
// Formatting a label is slow and a library has few months, so each is made once.
const months = new Map<number, MonthKey>()

export function monthOf(time: number | undefined): MonthKey {
  if (time === undefined) return NO_DATE
  const date = new Date(time)
  const key = date.getFullYear() * 12 + date.getMonth()
  let month = months.get(key)
  if (!month) {
    month = {
      key,
      year: date.getFullYear(),
      label: date.toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      }),
      shortLabel: date.toLocaleDateString(undefined, { month: 'short' }),
    }
    months.set(key, month)
  }
  return month
}

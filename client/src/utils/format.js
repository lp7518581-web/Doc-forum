import { formatDistanceToNowStrict, format, isValid } from 'date-fns'
import { vi } from 'date-fns/locale'

const toDate = (value) => {
  const date = value ? new Date(value) : null
  return date && isValid(date) ? date : null
}

export const timeAgo = (value) => {
  const date = toDate(value)
  return date ? formatDistanceToNowStrict(date, { addSuffix: true, locale: vi }) : ''
}

export const dateTime = (value) => {
  const date = toDate(value)
  return date ? format(date, 'HH:mm · dd/MM/yyyy') : ''
}

export const clock = (value) => {
  const date = toDate(value)
  return date ? format(date, 'HH:mm') : ''
}

export const dayMonthYear = (value) => {
  const date = toDate(value)
  return date ? format(date, 'dd/MM/yyyy') : ''
}

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || '?'

// Hai chữ số như số thứ tự bài trên bìa băng: 01, 02 ...
export const trackNo = (index) => String(index + 1).padStart(2, '0')

export const sameId = (a, b) => a != null && b != null && String(a) === String(b)

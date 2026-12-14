import { CLASS_SUBJECTS } from '../config/subjects.js'
import { blankRow, normalize, parseHomework } from './parseHomework.js'

export const sample = `English: Read chapter 4 and underline the nouns.
Urdu: سبق نمبر ۵ پڑھیں اور مشکل الفاظ لکھیں۔
Maths: Solve exercise 3.2, questions 1–5.
Science: Draw and label the parts of a plant.
Computer: Learn the names of five input devices.
Islamiat: Memorize the five pillars of Islam.`

export const themes = {
  teal: ['Teal', '#12675d', '#edf7f2'],
  blue: ['Blue', '#2456ae', '#eaf4ff'],
  plum: ['Purple', '#7049a8', '#f4effb'],
  rose: ['Rose', '#a03f62', '#fff1f4'],
  ink: ['Navy', '#293c57', '#f2f5f9'],
}
export const demoSchool = {
  school: 'Greenwood Public School',
  campus: 'Main Campus, Lahore',
  logo: '',
  theme: 'teal',
  motto: '',
  address: '',
  phone: '',
  email: '',
  website: '',
  session: '',
  signatures: true,
}
export const templates = { campus: 'Campus', classic: 'Classic', orbit: 'Original Orbit' }
export const defaults = {
  template: 'campus',
  urduFont: 'nastaliq',
  fontSize: 16,
  showClasswork: null,
}

export const schoolFields = [
  { key: 'school', label: 'School or college name', required: true, maxLength: 80 },
  { key: 'campus', label: 'Campus or branch', placeholder: 'Main Campus', maxLength: 100 },
  { key: 'motto', label: 'School motto', placeholder: 'Learning for life', maxLength: 120 },
  { key: 'session', label: 'Academic session', placeholder: '2026–27', maxLength: 32 },
  {
    key: 'address',
    label: 'Full address',
    placeholder: 'Street, city and postal code',
    maxLength: 180,
    full: true,
  },
  { key: 'phone', label: 'Phone number', type: 'tel', placeholder: '+92 300 1234567', maxLength: 45 },
  { key: 'email', label: 'Email', type: 'email', placeholder: 'office@example.edu', maxLength: 100 },
  { key: 'website', label: 'Website', placeholder: 'www.example.edu', maxLength: 100 },
]

export function today(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((v) => String(v).padStart(2, '0'))
    .join('-')
}
export function dateInfo(date) {
  const day = new Date(date + 'T12:00:00')
  const format = (options) => day.toLocaleDateString('en-GB', options)
  return {
    dateStr: date.split('-').reverse().join('/'),
    dayName: format({ weekday: 'long' }),
    longDate: format({ day: 'numeric', month: 'short', year: 'numeric' }),
  }
}
export function classLabel(cls, section = '') {
  return (/^\d/.test(cls) ? 'Class ' : '') + cls + (section.trim() ? ' · ' + section.trim() : '')
}

// Keep the class order, then append subjects outside the standard list.
export function classRows(cls, text) {
  return arrangeRows(cls, parseHomework(text))
}

export function arrangeRows(cls, assignments) {
  const remaining = [...assignments]
  const rows = CLASS_SUBJECTS[cls].map(({ name }) => {
    const index = remaining.findIndex((row) => normalize(row.name) === normalize(name))
    return index === -1 ? blankRow(name) : remaining.splice(index, 1)[0]
  })
  return [...rows, ...remaining]
}

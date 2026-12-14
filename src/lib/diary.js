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
  showClasswork: false,
}

export const schoolKey = 'diary.school.v1'
export function loadSchool() {
  try {
    const profile = JSON.parse(localStorage.getItem(schoolKey))
    if (
      profile &&
      typeof profile.school === 'string' &&
      profile.school.trim() &&
      typeof profile.campus === 'string' &&
      typeof profile.signatures === 'boolean' &&
      Object.hasOwn(themes, profile.theme) &&
      typeof profile.logo === 'string' &&
      (!profile.logo || profile.logo === 'none' || profile.logo.startsWith('data:image/png;base64,'))
    ) {
      const saved = { ...demoSchool }
      for (const key of Object.keys(saved)) {
        if (typeof profile[key] === typeof saved[key]) saved[key] = profile[key]
      }
      // Old profiles used blue by default and had no separate contact fields.
      if (!Object.hasOwn(profile, 'address') && saved.theme === 'blue') saved.theme = 'teal'
      return saved
    }
  } catch {
    // A blocked or corrupt local store should not prevent generating a diary.
  }
  return demoSchool
}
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

export const categories = {
  STREET_LIGHTS: 'Street Lights',
  ROADS_AND_POTHOLES: 'Roads & Potholes',
  GARBAGE_AND_CLEANLINESS: 'Garbage & Cleanliness',
  WATER_SUPPLY: 'Water Supply',
  DRAINAGE: 'Drainage',
  PARKS_AND_GREEN_SPACES: 'Parks & Green Spaces',
  ENCROACHMENT: 'Encroachment',
  OTHER_ISSUES: 'Other Issues',
} as const

export const emptyComplaint = { title: '', description: '', category: '', address: '', city: '', pinCode: '' }
export type ComplaintFields = typeof emptyComplaint
export type ComplaintErrors = Partial<Record<keyof ComplaintFields, string>>
export const textFields = {
  title: { label: 'Title', min: 5, max: 150, multiline: false },
  description: { label: 'Description', min: 20, max: 2000, multiline: true },
  address: { label: 'Address', min: 5, max: 300, multiline: true },
  city: { label: 'City', min: 2, max: 100, multiline: false },
} as const
export type TextField = keyof typeof textFields

export function normalizedText(value: string) {
  return value.replace(/\r\n/g, '\n').replace(/^\p{White_Space}+|\p{White_Space}+$/gu, '')
}

export function validateComplaint(fields: ComplaintFields) {
  const payload = { ...fields, pinCode: normalizedText(fields.pinCode) }
  const errors: ComplaintErrors = {}
  for (const key of Object.keys(textFields) as TextField[]) {
    const { min, max, multiline } = textFields[key]
    const value = normalizedText(fields[key])
    payload[key] = value
    const count = [...value].length
    const checked = multiline ? value.replace(/\n/g, '') : value
    if (count < min || count > max || /[\p{Cc}\p{Cs}]/u.test(checked)) {
      errors[key] = 'Enter ' + min + ' to ' + max + ' characters without unsupported controls'
    }
  }
  if (!Object.hasOwn(categories, payload.category)) errors.category = 'Select a supported category'
  if (!/^[1-9][0-9]{5}$/.test(payload.pinCode)) errors.pinCode = 'Enter a six-digit PIN code'
  return { payload, errors }
}

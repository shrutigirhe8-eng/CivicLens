import { trimOutside } from './identity-email'

export type ProfileFields = { fullName: string; phoneNumber: string }
export type ProfileErrors = Partial<Record<keyof ProfileFields, string>>

export function validateProfileFields(fields: ProfileFields): ProfileErrors {
  const errors: ProfileErrors = {}
  const name = trimOutside(fields.fullName)
  const phone = trimOutside(fields.phoneNumber)
  if (!name) errors.fullName = 'Full name is required'
  else if ([...name].length < 2 || [...name].length > 100 || /\p{Cc}/u.test(name)) {
    errors.fullName = 'Full name must contain 2 to 100 characters and no control characters'
  }
  if (!phone) errors.phoneNumber = 'Mobile number is required'
  else if (!/^[6-9][0-9]{9}$/.test(phone)) errors.phoneNumber = 'Invalid mobile number'
  return errors
}

export function profileInitials(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean)
  const selected = words.length > 1 ? [words[0], words[words.length - 1]] : words
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return selected.map(word => segmenter.segment(word)[Symbol.iterator]().next().value?.segment ?? '')
    .join('').toLocaleUpperCase()
}

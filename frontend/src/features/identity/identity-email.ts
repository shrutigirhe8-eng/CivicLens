const pattern = /^[A-Za-z0-9!#$%&'*+/=?^`{|}~_-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^`{|}~_-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/

export const trimOutside = (value: string) => value.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, '')

export function emailError(value: string): string | undefined {
  const email = trimOutside(value)
  if (!email) return 'Email is required'
  if (email.length > 254 || email.indexOf('@') > 64 || !pattern.test(email)) return 'Invalid email address'
}

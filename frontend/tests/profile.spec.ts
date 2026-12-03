import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const authPath = '**/api/v1/auth/me'
const profilePath = '**/api/v1/citizens/me/profile'
const key = 'civiclens.accessToken'
const citizen = { id: 1, fullName: 'Aarav Sharma', email: 'aarav@example.com', role: 'CITIZEN' }
const original = { ...citizen, phoneNumber: '9876543210', createdAt: '2026-11-27T06:00:00Z' }

async function storeToken(page: Page) {
  const expiration = Math.floor(Date.now() / 1000) + 1800
  const token = `fixture.${Buffer.from(JSON.stringify({ exp: expiration })).toString('base64url')}.signature`
  await page.goto('/')
  await page.evaluate(({ key, token }) => sessionStorage.setItem(key, token), { key, token })
  return token
}

test('updates profile and shared name while an older auth check is pending', async ({ page }) => {
  const token = await storeToken(page)
  let delayVerification = false
  let authorize!: () => void
  const authGate = new Promise<void>(resolve => { authorize = resolve })
  await page.route(authPath, async route => {
    expect(route.request().headers().authorization).toBe(`Bearer ${token}`)
    if (delayVerification) await authGate
    await route.fulfill({ json: { success: true, data: citizen } })
  })
  let saves = 0
  let finishSave!: () => void
  const saveGate = new Promise<void>(resolve => { finishSave = resolve })
  await page.route(profilePath, async route => {
    expect(route.request().headers().authorization).toBe(`Bearer ${token}`)
    if (route.request().method() === 'PATCH') {
      saves++
      expect(route.request().postDataJSON()).toEqual({ fullName: 'Mira' })
      await saveGate
      await route.fulfill({ json: { success: true, message: 'Citizen profile updated successfully', data: { ...original, fullName: 'Mira' } } })
    } else {
      await route.fulfill({ json: { success: true, data: original } })
    }
  })

  await page.goto('/dashboard')
  const avatar = page.getByRole('banner').getByRole('button', { name: 'Citizen account' })
  await expect(avatar).toHaveText('AS')
  await page.getByRole('navigation', { name: 'Dashboard navigation' }).getByRole('link', { name: 'Profile' }).click()
  await expect(page).toHaveURL('/profile')
  await expect(page.locator('.profile-summary-avatar')).toHaveText('AS')
  const emailField = page.getByLabel('Email address', { exact: true })
  await expect(emailField).toHaveValue('aarav@example.com')
  await expect(emailField).not.toBeEditable()
  await expect(page.getByRole('main').getByText('Citizen account', { exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Dashboard navigation' }).getByRole('link', { name: 'Profile' }))
    .toHaveAttribute('aria-current', 'page')
  await expect(page.getByText('Account ID', { exact: true })).toHaveCount(0)
  await expect(page.locator('time')).toContainText(/November/)
  await expect(page.locator('time')).toHaveAttribute('datetime', original.createdAt)
  await expect(page.getByText('View and manage your personal information.')).toHaveCount(0)
  const brand = page.getByRole('banner').getByRole('link', { name: 'CivicLens' })
  await expect(brand).toHaveAttribute('href', '/dashboard')
  await expect(page.getByLabel('Mobile number', { exact: true })).toHaveValue('9876543210')
  for (const width of [1280, 768, 360]) {
    await page.setViewportSize({ width, height: 760 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  for (const viewport of [{ width: 1366, height: 600 }, { width: 390, height: 650 }]) {
    await page.setViewportSize(viewport)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(viewport.height)
  }
  await expect(page.getByRole('textbox')).toHaveCount(3)
  const field = page.getByLabel('Full name', { exact: true })
  await field.fill('x')
  await page.getByRole('button', { name: 'Save Changes' }).click()
  await expect(field).toBeFocused()
  await expect(field).toHaveAccessibleDescription(/2 to 100 characters/)
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(field).toHaveValue('Aarav Sharma')
  expect(saves).toBe(0)

  delayVerification = true
  const recheck = page.waitForRequest(request => request.url().endsWith('/api/v1/auth/me'))
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await recheck
  await field.fill('Mira')
  await page.getByRole('button', { name: 'Save Changes' }).click()
  await expect(page.getByRole('button', { name: 'Saving…' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  await page.locator('form').evaluate(form => (form as HTMLFormElement).requestSubmit())
  finishSave()
  await expect(page.getByRole('status')).toHaveText('Citizen profile updated successfully')
  await expect(avatar).toHaveText('M')
  await expect(page.locator('.profile-summary-avatar')).toHaveText('M')
  const authResponse = page.waitForResponse(response => response.url().endsWith('/api/v1/auth/me'))
  authorize()
  await authResponse
  await brand.click()
  await expect(page).toHaveURL('/dashboard')
  await expect(page.getByRole('heading', { name: 'Welcome, Mira' })).toBeVisible()
  expect(saves).toBe(1)
})

test('preserves drafts on retryable failures and respects 401 and 403', async ({ page }) => {
  await page.goto('/profile')
  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('banner').getByRole('link', { name: 'CivicLens' })).toHaveAttribute('href', '/')
  const token = await storeToken(page)
  let verifyStatus = 200
  await page.route(authPath, route => route.fulfill({
    status: verifyStatus, json: verifyStatus === 200 ? { success: true, data: citizen } : { success: false },
  }))
  let readStatus = 500
  let writeStatus = 409
  await page.route(profilePath, route => {
    const isWrite = route.request().method() === 'PATCH'
    const status = isWrite ? writeStatus : readStatus
    const message = status === 409 ? 'An account with this mobile number already exists' :
      status === 403 ? 'Access denied' : status === 401 ? 'Authentication required' : 'An unexpected error occurred'
    return route.fulfill({ status, json: status === 200 ? { success: true, data: original } : { success: false, message } })
  })
  await page.goto('/profile')
  await expect(page.getByRole('button', { name: 'Retry loading profile' })).toBeVisible()
  expect(await page.evaluate(k => sessionStorage.getItem(k), key)).toBe(token)
  readStatus = 200
  await page.getByRole('button', { name: 'Retry loading profile' }).click()
  const mobile = page.getByLabel('Mobile number', { exact: true })
  await mobile.fill('9876543211')
  verifyStatus = 500
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible()
  await expect(mobile).toBeHidden()
  verifyStatus = 200
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(mobile).toHaveValue('9876543211')
  await page.getByRole('button', { name: 'Save Changes' }).click()
  await expect(mobile).toHaveAccessibleDescription(/An account with this mobile number already exists/)
  await expect(mobile).toHaveValue('9876543211')
  writeStatus = 500
  await page.getByRole('button', { name: 'Save Changes' }).click()
  await expect(page.getByRole('button', { name: 'Retry save' })).toBeVisible()
  await expect(mobile).toHaveValue('9876543211')
  writeStatus = 403
  await page.getByRole('button', { name: 'Retry save' }).click()
  await expect(page.getByRole('alert')).toHaveText('Access denied')
  await expect(mobile).toHaveCount(0)
  expect(await page.evaluate(k => sessionStorage.getItem(k), key)).toBe(token)

  readStatus = 401
  await page.reload()
  await expect(page).toHaveURL('/login')
  expect(await page.evaluate(k => sessionStorage.getItem(k), key)).toBeNull()
})

test('a late save cannot restore citizen access after a newer auth denial', async ({ page }) => {
  const token = await storeToken(page)
  let authStatus = 200
  await page.route(authPath, route => route.fulfill({
    status: authStatus, json: authStatus === 200 ? { success: true, data: citizen } : { success: false },
  }))
  let finish!: () => void
  const saveGate = new Promise<void>(resolve => { finish = resolve })
  await page.route(profilePath, async route => {
    if (route.request().method() === 'PATCH') await saveGate
    await route.fulfill({ json: { success: true, data: original } })
  })
  await page.goto('/profile')
  await page.getByLabel('Full name', { exact: true }).fill('Late Response')
  const pending = page.waitForRequest(request => request.method() === 'PATCH')
  await page.getByRole('button', { name: 'Save Changes' }).click()
  await pending
  authStatus = 403
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('alert')).toHaveText('Access denied')
  const completed = page.waitForResponse(response => response.request().method() === 'PATCH')
  finish()
  await completed
  await expect(page.getByRole('alert')).toHaveText('Access denied')
  await expect(page.getByLabel('Full name', { exact: true })).toHaveCount(0)
  expect(await page.evaluate(k => sessionStorage.getItem(k), key)).toBe(token)
})

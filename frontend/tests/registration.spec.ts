import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const password = 'Example@123'
const endpoint = '**/api/v1/auth/register'

async function fill(page: Page, email = 'citizen@example.com', phone = '9876543210') {
  await page.getByLabel('Full name').fill('Citizen Test')
  await page.getByLabel('Email address', { exact: true }).fill(email)
  await page.getByLabel('Mobile number').fill(phone)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByLabel('Confirm password', { exact: true }).fill(password)
}

test('validates locally, supports keyboard access, and announces success after navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 880 })
  await page.goto('/register')
  await expect(page.locator('.account-card')).toBeInViewport({ ratio: 1 })
  for (const viewport of [{ width: 1366, height: 650 }, { width: 390, height: 640 }]) {
    await page.setViewportSize(viewport)
    await expect(page.locator('.account-card')).toBeInViewport({ ratio: 1 })
    const name = await page.getByLabel('Full name', { exact: true }).boundingBox()
    const email = await page.getByLabel('Email address', { exact: true }).boundingBox()
    expect(name?.y).toBe(email?.y)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(viewport.height)
  }
  await page.setViewportSize({ width: 320, height: 780 })
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'CivicLens' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('.account-help summary')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Full name')).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)

  let attempts = 0
  let release!: () => void
  const responseReady = new Promise<void>(resolve => { release = resolve })
  await page.route(endpoint, async route => {
    attempts++
    expect(route.request().postDataJSON()).toEqual({
      fullName: 'Citizen Test', email: 'citizen@example.com', phoneNumber: '9876543210', password,
    })
    await responseReady
    await route.fulfill({ status: 201, json: { success: true, message: 'Citizen registered successfully' } })
  })
  await fill(page)
  await page.getByRole('button', { name: 'Show password', exact: true }).click()
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text')
  await page.getByLabel('Confirm password', { exact: true }).fill('does not match')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByLabel('Confirm password', { exact: true })).toHaveAccessibleDescription('Passwords must match')
  await expect(page.getByLabel('Confirm password', { exact: true })).toBeFocused()
  expect(attempts).toBe(0)

  await page.getByLabel('Confirm password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('button', { name: 'Creating account…' })).toBeDisabled()
  await page.locator('form').evaluate(form => (form as HTMLFormElement).requestSubmit())
  release()
  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('status')).toHaveText('Citizen registered successfully')
  expect(attempts).toBe(1)
  await page.getByRole('link', { name: 'Sign Up' }).click()
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('')
})

test('presents field, throttling, and network errors', async ({ page }) => {
  await page.goto('/register')
  await fill(page)
  const submit = page.getByRole('button', { name: 'Create account' })
  await page.route(endpoint, route => route.fulfill({
    status: 409, json: { success: false, message: 'An account with this email already exists' },
  }), { times: 1 })
  await submit.click()
  await expect(page.getByLabel('Email address', { exact: true }))
    .toHaveAccessibleDescription('An account with this email already exists')

  await page.route(endpoint, route => route.fulfill({
    status: 429, headers: { 'Retry-After': '900' },
    json: { success: false, message: 'Too many registration attempts. Please try again later.' },
  }), { times: 1 })
  await submit.click()
  await expect(page.getByText('Too many registration attempts. Please try again later.')).toBeVisible()

  await page.route(endpoint, route => route.abort(), { times: 1 })
  await submit.click()
  await expect(page.getByText('Unable to reach CivicLens. Please try again.')).toBeVisible()
})

test('registers against the real API through the same-origin development proxy', async ({ page }) => {
  test.skip(process.env.CIVICLENS_E2E_BACKEND !== '1', 'Requires a backend connected to isolated PostgreSQL')
  await page.goto('/register')
  const email = `${crypto.randomUUID()}@example.com`
  const phone = String(6_000_000_000 + Math.floor(Math.random() * 4_000_000_000))
  await fill(page, email, phone)
  const response = page.waitForResponse(result => result.url().endsWith('/api/v1/auth/register'))
  await page.getByRole('button', { name: 'Create account' }).click()
  const result = await response
  expect(result.status()).toBe(201)
  expect(await result.json()).toMatchObject({ data: { email, phoneNumber: phone, role: 'CITIZEN' } })
  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('status')).toHaveText('Citizen registered successfully')
})

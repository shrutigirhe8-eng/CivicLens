import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const key = 'civiclens.accessToken'
const current = '**/api/v1/auth/me'
const loginEndpoint = '**/api/v1/auth/login'
const citizen = { id: 1, fullName: 'Aarav Sharma', email: 'aarav@example.com', role: 'CITIZEN' }

async function fillLogin(page: Page, email = citizen.email, password = 'FixtureLogin@123') {
  await page.getByLabel('Email address', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
}

test('validates login, protects dashboard, and handles restoration and authorization transitions', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL('/login')
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page.getByLabel('Email address')).toHaveAccessibleDescription('Email is required')
  await expect(page.getByLabel('Password', { exact: true })).toHaveAccessibleDescription('Password is required')

  const token = `fixture.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 1800 })).toString('base64url')}.signature`
  let calls = 0
  let release!: () => void
  const ready = new Promise<void>(resolve => { release = resolve })
  await page.route(loginEndpoint, async route => {
    calls++
    expect(route.request().headers().authorization).toBeUndefined()
    expect(route.request().postDataJSON()).toEqual({ email: citizen.email, password: 'FixtureLogin@123' })
    await ready
    await route.fulfill({ status: 200, json: { success: true, data: { ...citizen, accessToken: token, tokenType: 'Bearer', expiresIn: 1800 } } })
  })
  let status = 200
  let verifyRequests = 0
  await page.route(current, route => {
    verifyRequests++
    expect(route.request().headers().authorization).toBe(`Bearer ${token}`)
    if (status === 0) return route.abort()
    return route.fulfill({ status, json: status === 200 ? { success: true, data: citizen } : { success: false } })
  })
  await fillLogin(page)
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Logging in…' })).toBeDisabled()
  await page.locator('form').evaluate(form => (form as HTMLFormElement).requestSubmit())
  release()
  await expect(page).toHaveURL('/dashboard')
  await expect(page.getByRole('heading', { name: 'Welcome, Aarav Sharma' })).toBeVisible()
  await expect(page.getByText(/Preview data/)).toBeVisible()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(6)
  await page.getByRole('button', { name: 'View CL-7K9M2X4R8T6P' }).click()
  await expect(page.getByRole('dialog', { name: 'Street light not working near City Park' })).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.setViewportSize({ width: 360, height: 760 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await page.setViewportSize({ width: 1280, height: 720 })
  await expect(page.getByRole('link', { name: 'Report a complaint' })).toHaveAttribute('href', '/complaints/new')
  await expect(page.getByRole('navigation', { name: 'Dashboard navigation' }).getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile')
  expect(calls).toBe(1)
  expect(await page.evaluate(k => sessionStorage.getItem(k), key)).toBe(token)
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Welcome, Aarav Sharma' })).toBeVisible()
  expect(verifyRequests).toBeGreaterThan(0)
  await page.goto('/login')
  await expect(page).toHaveURL('/dashboard')
  await expect(page.getByRole('heading', { name: 'Welcome, Aarav Sharma' })).toBeVisible()

  status = 403
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('alert')).toHaveText('Access denied')
  await expect(page.getByRole('heading', { name: 'Welcome, Aarav Sharma' })).toHaveCount(0)
  expect(await page.evaluate(k => sessionStorage.getItem(k), key)).toBe(token)
  for (const failure of [0, 500]) {
    status = failure
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible()
    expect(await page.evaluate(k => sessionStorage.getItem(k), key)).toBe(token)
  }
  status = 200
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome, Aarav Sharma' })).toBeVisible()
  status = 401
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page).toHaveURL('/login')
  expect(await page.evaluate(k => sessionStorage.getItem(k), key)).toBeNull()
})

test('shows login throttling feedback and expires browser authentication without polling', async ({ page }) => {
  await page.clock.install()
  await page.goto('/login')
  const token = `fixture.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 12 })).toString('base64url')}.signature`
  await page.route(loginEndpoint, route => route.fulfill({
    status: 200, json: { success: true, data: { ...citizen, accessToken: token, tokenType: 'Bearer', expiresIn: 1800 } },
  }))
  await page.route(loginEndpoint, route => route.fulfill({
    status: 429, headers: { 'Retry-After': '123' },
    json: { success: false, message: 'Too many login attempts. Please try again later.' },
  }), { times: 1 })
  await fillLogin(page)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Retry after 123 seconds.')
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page).toHaveURL('/dashboard')
  await page.clock.fastForward(15_000)
  await expect(page).toHaveURL('/login')
  expect(await page.evaluate(k => sessionStorage.getItem(k), key)).toBeNull()
})

test('logs in and restores the dashboard through the live API and Vite proxy', async ({ page }) => {
  test.skip(process.env.CIVICLENS_E2E_BACKEND !== '1', 'Requires a backend connected to isolated PostgreSQL')
  const email = `${crypto.randomUUID()}@example.com`
  const phoneNumber = String(6_000_000_000 + Math.floor(Math.random() * 4_000_000_000))
  const created = await page.request.post('/api/v1/auth/register', {
    data: { email, phoneNumber, password: 'FixtureLogin@123', fullName: 'Browser Citizen' },
  })
  expect(created.status()).toBe(201)
  await page.goto('/login')
  await fillLogin(page, email)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Welcome, Browser Citizen' })).toBeVisible()
  const verified = page.waitForResponse(response => response.url().endsWith('/api/v1/auth/me'))
  await page.reload()
  expect((await verified).status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'Welcome, Browser Citizen' })).toBeVisible()
})

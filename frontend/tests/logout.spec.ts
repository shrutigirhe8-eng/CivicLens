import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

test.use({
  launchOptions: {
    executablePath: process.env.CIVICLENS_BROWSER_PATH,
    ignoreDefaultArgs: ['--disable-back-forward-cache'],
  },
})

const key = 'civiclens.accessToken'
const citizen = { id: 1, fullName: 'Aarav Sharma', email: 'aarav@example.com', role: 'CITIZEN' }
const nextCitizen = { id: 2, fullName: 'Mira Patel', email: 'mira@example.com', role: 'CITIZEN' }
const profile = { ...citizen, phoneNumber: '9876543210', createdAt: '2026-11-27T06:00:00Z' }

function tokenFor(subject: number, lifetime = 1800) {
  return `fixture.${Buffer.from(JSON.stringify({ sub: subject, exp: Math.floor(Date.now() / 1000) + lifetime })).toString('base64url')}.signature`
}

async function signIn(page: Page, path = '/dashboard', token = tokenFor(1)) {
  await page.route('**/api/v1/auth/me', route => route.fulfill({ json: { success: true, data: citizen } }))
  await page.route('**/api/v1/citizens/me/profile', route => route.fulfill({ json: { success: true, data: profile } }))
  await page.goto('/')
  await page.evaluate(({ key, token }) => {
    sessionStorage.setItem(key, token)
    sessionStorage.setItem('unrelated', 'keep')
  }, { key, token })
  await page.goto(path)
  await expect(account(page)).toHaveText('AS')
  return token
}

function account(page: Page) {
  return page.getByRole('button', { name: 'Citizen account' })
}

async function openDialog(page: Page) {
  await account(page).click()
  await page.getByRole('button', { name: 'Logout', exact: true }).click()
  return page.getByRole('dialog', { name: 'Log out of CivicLens?' })
}

test('discloses account actions and confirms with keyboard and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const token = await signIn(page)
  for (const width of [1280, 768, 360]) {
    await page.setViewportSize({ width, height: 760 })
    await account(page).focus()
    await page.keyboard.press('Enter')
    await expect(account(page)).toHaveAttribute('aria-expanded', 'true')
    const profileLink = page.locator('#citizen-account-links').getByRole('link', { name: 'Profile' })
    const box = await profileLink.boundingBox()
    expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true)
    await page.keyboard.press('Escape')
    await expect(account(page)).toBeFocused()
  }
  await account(page).click()
  await page.locator('#citizen-account-links').getByRole('link', { name: 'Profile' }).click()
  await expect(page).toHaveURL('/profile')
  await account(page).click()
  await page.mouse.click(2, 2)
  await expect(account(page)).toHaveAttribute('aria-expanded', 'false')
  const dialog = await openDialog(page)
  await expect(dialog.getByRole('button', { name: 'Close logout confirmation' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Logout', exact: true })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Close logout confirmation' })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Logout', exact: true })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Close logout confirmation' })).toBeFocused()
  await page.mouse.click(2, 2)
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(account(page)).toBeFocused()
  await (await openDialog(page)).getByRole('button', { name: 'Close logout confirmation' }).click()
  await expect(account(page)).toBeFocused()
  await expect(page).toHaveURL('/profile')
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBe(token)
})

test('opens on avatar hover and stays open while moving into the wider dropdown', async ({ page }) => {
  await signIn(page)
  await account(page).hover()
  const profileLink = page.locator('#citizen-account-links').getByRole('link', { name: 'Profile' })
  await expect(profileLink).toBeVisible()
  expect((await profileLink.boundingBox())?.width).toBeGreaterThan(128)
  await profileLink.hover()
  await expect(account(page)).toHaveAttribute('aria-expanded', 'true')
  await page.mouse.move(2, 150)
  await expect(profileLink).toBeHidden()
})

test.describe('touch controls', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 760 } })

  test('opens and cancels the confirmation on a touch viewport', async ({ page }) => {
    await signIn(page)
    await account(page).tap()
    await page.getByRole('button', { name: 'Logout', exact: true }).tap()
    await page.getByRole('button', { name: 'Close logout confirmation' }).tap()
    await expect(account(page)).toBeFocused()
  })
})

test('logs out offline in the current tab and guards history and direct entry', async ({ page, context }) => {
  await signIn(page)
  const other = await context.newPage()
  await signIn(other)
  await page.bringToFront()
  await account(page).click()
  await page.locator('#citizen-account-links').getByRole('link', { name: 'Profile' }).click()
  const dialog = await openDialog(page)
  const requests: string[] = []
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/api/')) requests.push(request.url()) })
  await context.setOffline(true)
  await dialog.getByRole('button', { name: 'Logout', exact: true }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('status')).toHaveText('You’ve been logged out.')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Login' })).toBeVisible()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign Up' })).toBeVisible()
  await expect(account(page)).toHaveCount(0)
  expect(await page.evaluate(key => [sessionStorage.getItem(key), sessionStorage.getItem('unrelated')], key)).toEqual([null, 'keep'])
  expect(await other.evaluate(key => sessionStorage.getItem(key), key)).toBeTruthy()
  expect(requests).toEqual([])
  await page.goBack()
  await expect(page).toHaveURL('/login')
  await expect(account(page)).toHaveCount(0)
  await context.setOffline(false)
  await page.goto('/')
  await expect(page.getByText('You’ve been logged out.')).toHaveCount(0)
  for (const path of ['/dashboard', '/profile']) {
    await page.goto(path)
    await expect(page).toHaveURL('/login')
    await page.reload()
    await expect(account(page)).toHaveCount(0)
  }
})

test('reports storage failure and retries without restoring the old account', async ({ page }) => {
  const token = await signIn(page)
  await page.evaluate(key => {
    const remove = Storage.prototype.removeItem
    let failed = false
    Storage.prototype.removeItem = function (name) {
      if (name === key && !failed) {
        failed = true
        throw new Error('Fixture storage failure')
      }
      return remove.call(this, name)
    }
  }, key)
  await (await openDialog(page)).getByRole('button', { name: 'Logout', exact: true }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('alert')).toHaveText('Saved sign-in could not be cleared.')
  await expect(account(page)).toHaveCount(0)
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBe(token)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(account(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Retry clearing saved sign-in' }).click()
  await expect(page.getByRole('status')).toHaveText('You’ve been logged out.')
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBeNull()
})

test('old verification, a dispatched update and the old expiry cannot affect a new login', async ({ page }) => {
  await page.clock.install()
  await signIn(page, '/profile', tokenFor(1, 60))
  let finishWrite!: () => void
  const writeGate = new Promise<void>(resolve => { finishWrite = resolve })
  let writing = false
  await page.route('**/api/v1/citizens/me/profile', async route => {
    if (route.request().method() !== 'PATCH') return route.fallback()
    writing = true
    await writeGate
    await route.fulfill({ status: 401, json: { success: false } })
  })
  await page.getByLabel('Full name').fill('Aarav Kumar')
  await page.getByRole('button', { name: 'Save Changes' }).click()
  await expect.poll(() => writing).toBe(true)
  let finishVerify!: () => void
  const verifyGate = new Promise<void>(resolve => { finishVerify = resolve })
  let verifying = false
  await page.route('**/api/v1/auth/me', async route => {
    verifying = true
    await verifyGate
    await route.fulfill({ json: { success: true, data: citizen } }).catch(() => {})
  })
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect.poll(() => verifying).toBe(true)
  await (await openDialog(page)).getByRole('button', { name: 'Logout', exact: true }).click()
  await expect(page).toHaveURL('/')
  const newToken = tokenFor(2)
  await page.route('**/api/v1/auth/login', route => route.fulfill({
    json: { success: true, data: { ...nextCitizen, accessToken: newToken, tokenType: 'Bearer', expiresIn: 1800 } },
  }))
  await page.getByRole('banner').getByRole('link', { name: 'Login' }).click()
  await page.getByLabel('Email address').fill(nextCitizen.email)
  await page.getByLabel('Password', { exact: true }).fill('FixtureLogin@123')
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await expect(account(page)).toHaveText('MP')
  const writeResponse = page.waitForResponse(response => response.request().method() === 'PATCH')
  finishVerify()
  finishWrite()
  await writeResponse
  await page.clock.fastForward(61_000)
  await expect(page).toHaveURL('/dashboard')
  await expect(account(page)).toHaveText('MP')
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBe(newToken)
})

test('aborts a pending protected profile read on logout', async ({ page }) => {
  await page.addInitScript(() => {
    const fetch = window.fetch
    window.fetch = (input, init) => {
      if (input === '/api/v1/citizens/me/profile' && init?.method === 'GET') {
        init.signal?.addEventListener('abort', () => { document.body.dataset.profileReadAborted = 'yes' })
      }
      return fetch(input, init)
    }
  })
  await signIn(page)
  let finishRead!: () => void
  const readGate = new Promise<void>(resolve => { finishRead = resolve })
  await page.route('**/api/v1/citizens/me/profile', async route => {
    await readGate
    await route.fulfill({ json: { success: true, data: profile } }).catch(() => {})
  })
  const requested = page.waitForRequest('**/api/v1/citizens/me/profile')
  await account(page).click()
  await page.locator('#citizen-account-links').getByRole('link', { name: 'Profile' }).click()
  await requested
  try {
    await (await openDialog(page)).getByRole('button', { name: 'Logout', exact: true }).click()
    await expect(page.locator('body')).toHaveAttribute('data-profile-read-aborted', 'yes')
    await expect(page).toHaveURL('/')
    await expect(page.getByText(citizen.fullName)).toHaveCount(0)
  } finally {
    finishRead()
  }
})

test('guards a protected snapshot when restored without its stored token', async ({ page }) => {
  await signIn(page)
  await page.evaluate(key => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
    sessionStorage.removeItem(key)
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
  }, key)
  await expect(page).toHaveURL('/login')
  await expect(account(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test.describe('real browser history', () => {
  test('keeps an earlier protected document guarded after logout', async ({ page }, info) => {
    await page.addInitScript(() => {
      window.addEventListener('pageshow', event => {
        if (event.persisted && location.pathname === '/dashboard') sessionStorage.setItem('logout-test-restored', 'yes')
      })
    })
    await signIn(page)
    await page.goto('/')
    await page.goto('/dashboard')
    await expect(account(page)).toHaveText('AS')
    await (await openDialog(page)).getByRole('button', { name: 'Logout', exact: true }).click()
    await expect(page).toHaveURL('/')
    await page.goBack({ waitUntil: 'commit' })
    await page.goBack({ waitUntil: 'commit' })
    await expect(page).toHaveURL('/login')
    await expect(account(page)).toHaveCount(0)
    const restored = await page.evaluate(() => sessionStorage.getItem('logout-test-restored') === 'yes')
    info.annotations.push({ type: 'back-forward cache', description: restored ? 'Observed persisted pageshow' : 'Browser reloaded the document' })
    console.log(`Browser history coverage: ${restored ? 'persisted pageshow observed' : 'document reload'}`)
  })
})

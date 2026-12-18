import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { categories, textFields, validateComplaint } from '../src/features/complaints/complaint-fields'
import type { TextField } from '../src/features/complaints/complaint-fields'

const citizen = { id: 1, fullName: 'Aarav Sharma', email: 'aarav@example.com', role: 'CITIZEN' }
const token = 'fixture.' + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 1800 })).toString('base64url') + '.signature'
const path = '**/api/v1/complaints'
const receipt = { success: true, message: 'Complaint submitted successfully', data: { status: 'SUBMITTED', referenceNumber: 'CL-23456789ABCD' } }

test('validates normalized Unicode and all bounded fields', () => {
  const valid = {
    title: 'Broken streetlight', description: 'The public light has stopped working.',
    address: '123 Example Road', city: 'Pune', pinCode: '411001', category: 'STREET_LIGHTS',
  }
  for (const field of Object.keys(textFields) as TextField[]) {
    const { min, max } = textFields[field]
    for (const length of [min, max]) expect(validateComplaint({ ...valid, [field]: 'x'.repeat(length) }).errors).toEqual({})
    for (const length of [min - 1, max + 1]) {
      expect(validateComplaint({ ...valid, [field]: 'x'.repeat(length) }).errors[field]).toBeTruthy()
    }
  }
  expect(validateComplaint({ ...valid, title: ' 😀😀😀😀😀 ', address: '123\r\nExample Road' }).payload)
    .toMatchObject({ title: '😀😀😀😀😀', address: '123\nExample Road' })
  expect(validateComplaint({ ...valid, city: 'Pu\nne', pinCode: '４１１００１' }).errors).toHaveProperty('pinCode')
  expect(validateComplaint({ ...valid, city: 'Pu\nne' }).errors).toHaveProperty('city')
})

async function mockLogin(page: Page) {
  await page.route('**/api/v1/auth/login', route => route.fulfill({
    json: { success: true, data: { ...citizen, accessToken: token, tokenType: 'Bearer', expiresIn: 1800 } },
  }))
  await page.route('**/api/v1/auth/me', route => route.fulfill({ json: { success: true, data: citizen } }))
}

async function fillComplaint(page: Page) {
  await page.getByLabel('Title', { exact: true }).fill('Broken streetlight')
  await page.getByLabel('Description', { exact: true }).fill('The public light has stopped working.')
  await page.getByLabel('Category', { exact: true }).selectOption('STREET_LIGHTS')
  await page.getByLabel('Address', { exact: true }).fill('123 Example Road')
  await page.getByLabel('City', { exact: true }).fill('Pune')
  await page.getByLabel('PIN code', { exact: true }).fill('411001')
}

async function addRequiredEvidence(page: Page, lookup = false, live = false) {
  if (!lookup && !live) {
    await page.route('**/api/v1/complaints/address-lookup', route => route.fulfill({
      json: { success: true, data: { address: '123 Example Road', city: 'Pune', pinCode: '411001' } },
    }))
  }
  const fixture = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1])
  await page.getByLabel('Upload Images').setInputFiles({
    name: 'fixture.png', mimeType: 'image/png', buffer: Buffer.from(fixture, 'base64'),
  })
  await expect(page.getByAltText('Preview of fixture.png')).toBeVisible()
  await page.getByText('Enter known coordinates', { exact: true }).click()
  await page.getByLabel('Latitude', { exact: true }).fill('21.146')
  await page.getByLabel('Longitude', { exact: true }).fill('79.088')
  await page.getByRole('button', { name: 'Confirm Issue Location' }).click()
  if (!lookup) {
    await expect(page.getByLabel('Address', { exact: true })).toBeEnabled()
    for (const [label, value] of [['Address', '123 Example Road'], ['City', 'Pune'], ['PIN code', '411001']]) {
      await page.getByLabel(label, { exact: true }).fill(value)
    }
  }
}

test('automatically replaces address values after a deliberate location selection', async ({ page }) => {
  await mockLogin(page)
  await page.goto('/complaints/new')
  await login(page)
  await page.getByLabel('Address', { exact: true }).fill('Citizen edited address')
  await page.route('**/api/v1/complaints/address-lookup', async route => {
    expect(route.request().postDataJSON()).toEqual({ latitude: 21.146, longitude: 79.088 })
    await route.fulfill({ json: { success: true, data: {
      address: 'Provider address', city: 'Nagpur', pinCode: '440001',
    } } })
  })
  await addRequiredEvidence(page, true)
  await expect(page.getByLabel('City', { exact: true })).toHaveValue('Nagpur')
  await expect(page.getByLabel('PIN code', { exact: true })).toHaveValue('440001')
  await expect(page.getByLabel('Address', { exact: true })).toHaveValue('Provider address')
})

test('discards stale lookup results and requires both evidence and a confirmed pin', async ({ page }) => {
  await mockLogin(page)
  await page.goto('/complaints/new')
  await login(page)
  await fillComplaint(page)
  let finish!: () => void
  const gate = new Promise<void>(resolve => { finish = resolve })
  let lookups = 0
  await page.route('**/api/v1/complaints/address-lookup', async route => {
    lookups++
    const first = route.request().postDataJSON().latitude === 21.146
    if (first) await gate
    await route.fulfill({ json: { success: true, data: first
      ? { city: 'Stale city', pinCode: '440001' }
      : { address: 'New issue address', city: 'New city' } } })
  })
  await addRequiredEvidence(page, true)
  await expect.poll(() => lookups).toBe(1)
  await page.getByLabel('Latitude', { exact: true }).fill('21.5')
  await page.getByRole('button', { name: 'Confirm Issue Location' }).click()
  await expect(page.getByRole('button', { name: 'Submit Complaint' })).toBeDisabled()
  await expect(page.getByLabel('City', { exact: true })).toHaveValue('New city')
  finish()
  await expect(page.getByLabel('City', { exact: true })).toHaveValue('New city')
  await expect(page.getByLabel('PIN code', { exact: true })).toHaveValue('')
  await page.getByLabel('PIN code', { exact: true }).fill('440001')
  await page.getByRole('button', { name: 'Remove photo 1' }).click()
  await page.getByRole('button', { name: 'Submit Complaint' }).click()
  await expect(page.getByText('Add at least one photo.', { exact: true })).toBeVisible()
})

async function login(page: Page, email = citizen.email) {
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill('FixtureLogin@123')
  await page.getByRole('button', { name: 'Login', exact: true }).click()
}

test('refreshes addresses on map click and drag end without looking up on zoom or pan', async ({ page }) => {
  await mockLogin(page)
  await page.route('https://tile.openstreetmap.org/**', route => route.fulfill({
    contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
  }))
  const locations: { latitude: number; longitude: number }[] = []
  await page.route('**/api/v1/complaints/address-lookup', route => {
    locations.push(route.request().postDataJSON())
    const index = locations.length
    return route.fulfill({ json: { success: true, data: {
      address: 'Issue address ' + index, city: 'Issue city ' + index, pinCode: '44000' + index,
    } } })
  })
  await page.goto('/complaints/new')
  await login(page)
  await page.getByRole('button', { name: 'Open Map' }).click()
  const map = page.getByLabel('Issue location map')
  await map.click({ position: { x: 150, y: 120 } })
  await map.click({ position: { x: 170, y: 125 } })
  await expect(page.getByLabel('Address', { exact: true })).toHaveValue('Issue address 1')
  await page.getByLabel('Address', { exact: true }).fill('Edited street address')
  const pin = page.locator('.complaint-issue-pin')
  await pin.scrollIntoViewIfNeeded()
  const bounds = (await pin.boundingBox())!
  await page.mouse.move(bounds.x + 12, bounds.y + 12)
  await page.mouse.down()
  await page.mouse.move(bounds.x + 55, bounds.y + 32, { steps: 5 })
  expect(locations).toHaveLength(1)
  await page.mouse.up()
  await expect(page.getByLabel('Address', { exact: true })).toHaveValue('Issue address 2')
  await expect(page.getByLabel('City', { exact: true })).toHaveValue('Issue city 2')
  await expect(page.getByLabel('PIN code', { exact: true })).toHaveValue('440002')
  expect(locations[0]).not.toEqual(locations[1])
  await map.getByRole('button', { name: 'Zoom in' }).click()
  await map.press('ArrowRight')
  await page.getByLabel('City', { exact: true }).fill('Edited city')
  await page.waitForTimeout(450)
  expect(locations).toHaveLength(2)
})

test('protects deep links, supports manual replay and confirms the committed complaint', async ({ page }) => {
  await mockLogin(page)
  await page.goto('/complaints/new')
  await expect(page).toHaveURL('/login')
  await login(page)
  await expect(page).toHaveURL('/complaints/new')
  const submit = page.getByRole('button', { name: 'Submit Complaint' })
  const navigation = page.getByRole('navigation', { name: 'Dashboard navigation' })
  await expect(navigation.getByRole('link')).toHaveText(['Dashboard', 'Report Issue', 'My Complaints', 'Profile'])
  await expect(navigation.getByRole('link', { name: 'Report Issue' })).toHaveAttribute('aria-current', 'page')
  await page.setViewportSize({ width: 1366, height: 650 })
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeInViewport()
  await submit.click()
  await expect(page.getByLabel('Title', { exact: true })).toBeFocused()
  await expect(page.getByLabel('Category', { exact: true }).locator('option')).toHaveCount(9)
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await fillComplaint(page)
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
  })
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('')
  await fillComplaint(page)
  await addRequiredEvidence(page)
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Discard this draft?' })).toBeVisible()
  await page.getByRole('button', { name: 'Go back' }).click()
  const requests: { key?: string; body: unknown }[] = []
  let finish!: () => void
  const gate = new Promise<void>(resolve => { finish = resolve })
  await page.route(path, async route => {
    const body = route.request().postData() ?? ''
    requests.push({ key: route.request().headers()['idempotency-key'], body: body.match(/\{"title".*\}/)?.[0] })
    expect(route.request().headers().authorization).toBe('Bearer ' + token)
    if (requests.length === 1) {
      await gate
      await route.abort()
    } else await route.fulfill({ status: 201, json: receipt })
  })
  await submit.click()
  await expect(submit).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled()
  await page.locator('form').dispatchEvent('submit')
  finish()
  await expect(page.getByRole('alert')).toContainText('may already exist')
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Broken streetlight')
  expect(requests).toHaveLength(1)
  await page.getByRole('button', { name: 'Retry original submission' }).click()
  await expect(page.getByRole('heading', { name: 'Complaint submitted' })).toBeFocused()
  await expect(page.getByRole('status')).toContainText('CL-23456789ABCD')
  await expect(page.getByRole('status')).toContainText('SUBMITTED')
  expect(requests).toHaveLength(2)
  expect(requests[0].key).toMatch(/^[0-9a-f-]{36}$/)
  expect(requests[1]).toEqual(requests[0])
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith('civiclens.'))))
    .toEqual(['civiclens.accessToken'])
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('civiclens.')))).toEqual([])
  await page.getByRole('button', { name: 'Report Another Issue' }).click()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('')
  await fillComplaint(page)
  await addRequiredEvidence(page)
  await page.getByRole('button', { name: 'Submit Complaint' }).click()
  await expect(page.getByRole('heading', { name: 'Complaint submitted' })).toBeVisible()
  expect(requests).toHaveLength(2)
  expect(requests[1].key).toMatch(/^[0-9a-f-]{36}$/)
  expect(requests[1].key).not.toBe(requests[0].key)
  await page.reload()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('')
})

test('requires acknowledgement before a revised submission and ignores a response from a departed form', async ({ page }) => {
  await mockLogin(page)
  await page.goto('/login')
  await login(page)
  await expect(page).toHaveURL('/dashboard')
  await page.getByRole('link', { name: 'Report a complaint' }).click()
  await fillComplaint(page)
  await addRequiredEvidence(page)
  const keys: (string | undefined)[] = []
  let release!: () => void
  const responseGate = new Promise<void>(resolve => { release = resolve })
  await page.route(path, async route => {
    keys.push(route.request().headers()['idempotency-key'])
    if (keys.length === 1) await route.abort()
    else {
      await responseGate
      await route.fulfill({ status: 401, json: { success: false } }).catch(() => {})
    }
  })
  const submit = page.getByRole('button', { name: 'Submit Complaint' })
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('may already exist')
  await page.getByLabel('City', { exact: true }).fill('Mumbai')
  await submit.click()
  await expect(page.getByRole('dialog')).toContainText('original complaint may already exist')
  expect(keys).toHaveLength(1)
  await page.getByRole('button', { name: 'Acknowledge and submit' }).click()
  await expect.poll(() => keys.length).toBe(2)
  // A duplicate-warning acknowledgement is a retry of the same logical
  // submission and therefore reuses its original idempotency key.
  expect(keys[1]).toBe(keys[0])
  await page.getByRole('banner').getByRole('link', { name: 'CivicLens' }).click()
  await expect(page).toHaveURL('/dashboard')
  const received = page.waitForResponse(path)
  release()
  await received
  await expect(page).toHaveURL('/dashboard')
  await expect(page.getByRole('heading', { name: 'Welcome, Aarav Sharma' })).toBeVisible()
})

test('does not show geographical duplicate UI for a generic server failure', async ({ page }) => {
  await mockLogin(page)
  await page.goto('/complaints/new')
  await login(page)
  await fillComplaint(page)
  await addRequiredEvidence(page)
  await page.route(path, route => route.fulfill({ status: 500,
    json: { success: false, message: 'An unexpected error occurred' } }))
  await page.getByRole('button', { name: 'Submit Complaint' }).click()
  await expect(page.getByRole('alert')).toContainText('Please retry the original submission.')
  await expect(page.getByRole('heading', { name: 'A similar issue was reported nearby' })).toHaveCount(0)
})

test('restores both report actions on landing after verification', async ({ page }) => {
  await mockLogin(page)
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Report Issue', exact: true })).toHaveCount(0)
  await page.evaluate(accessToken => sessionStorage.setItem('civiclens.accessToken', accessToken), token)
  await page.reload()
  const actions = page.getByRole('main').getByRole('link', { name: 'Report Issue', exact: true })
  await expect(actions).toHaveCount(2)
  await expect(actions.first()).toHaveAttribute('href', '/complaints/new')
  await actions.last().click()
  await expect(page).toHaveURL('/complaints/new')
})

test('keeps selected evidence and deliberate coordinates in the multipart draft', async ({ page }) => {
  await page.addInitScript(() => {
    let calls = 0
    Object.defineProperty(navigator, 'geolocation', { value: {
      getCurrentPosition: (success: PositionCallback, _error: PositionErrorCallback, options: PositionOptions) => {
        document.body.dataset.positionCalls = String(++calls)
        document.body.dataset.positionTimeout = String(options.timeout)
        success({ coords: { latitude: calls === 1 ? 21.146 : 21.147, longitude: 79.088, accuracy: 18 } } as GeolocationPosition)
      },
    } })
  })
  await mockLogin(page)
  await page.goto('/complaints/new')
  await login(page)
  await fillComplaint(page)
  let tiles = 0
  await page.route('https://tile.openstreetmap.org/**', route => {
    tiles++
    return route.abort()
  })
  expect(tiles).toBe(0)
  await expect(page.locator('body')).not.toHaveAttribute('data-position-calls', '1')
  await page.route('**/api/v1/complaints/address-lookup', route => route.fulfill({
    json: { success: true, data: { address: '123 Example Road', city: 'Pune', pinCode: '411001' } },
  }))
  await page.getByRole('button', { name: 'Use Current Location' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-position-calls', '1')
  await expect(page.locator('body')).toHaveAttribute('data-position-timeout', '10000')
  await expect(page.getByText(/accurate to about 18 m/)).toBeVisible()
  await expect(page.locator('p').filter({ hasText: /Selected issue location/ })).toBeVisible()
  await expect(page.getByLabel('Address', { exact: true })).toHaveValue('123 Example Road')
  await expect(page.getByLabel('City', { exact: true })).toHaveValue('Pune')
  await expect(page.getByLabel('PIN code', { exact: true })).toHaveValue('411001')
  await page.getByRole('button', { name: 'Clear Issue Location' }).click()
  await expect(page.locator('.leaflet-control-attribution').getByText('© OpenStreetMap contributors')).toBeVisible()
  await expect(page.getByText(/Map tiles are unavailable/)).toBeVisible()
  await page.getByRole('button', { name: 'Use Current Location' }).click()
  await expect(page.locator('p').filter({ hasText: /Selected issue location/ })).toContainText('21.147000')
  await expect(page.getByLabel('City', { exact: true })).toHaveValue('Pune')

  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 2
    return canvas.toDataURL().split(',')[1]
  })
  const photo = (name: string) => ({ name, mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  const picker = page.getByLabel('Upload Images')
  await picker.setInputFiles([photo('first.png'), photo('second.png')])
  await expect(page.getByAltText('Preview of second.png')).toBeVisible()
  await page.getByRole('button', { name: 'Remove photo 1' }).click()
  await expect(page.getByAltText('Preview of first.png')).toHaveCount(0)
  await page.route(path, async route => {
    const request = route.request()
    expect(request.headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/)
    expect(request.headers()['idempotency-key']).toBeTruthy()
    const body = request.postDataBuffer()?.toString() ?? ''
    expect(body).toContain('name="complaint"')
    expect(body).toContain('"latitude":21.147')
    expect(body).toContain('name="images"; filename="second.png"')
    expect(body).not.toContain('first.png')
    await route.fulfill({ status: 201, json: receipt })
  })
  await page.getByRole('button', { name: 'Submit Complaint' }).click()
  await expect(page.getByRole('heading', { name: 'Complaint submitted' })).toBeVisible()
})

test('keeps manual submission available on a narrow screen after permission denial', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', { value: {
      getCurrentPosition: (_success: PositionCallback, failure: PositionErrorCallback) =>
        failure({ code: 1 } as GeolocationPositionError),
    } })
  })
  await mockLogin(page)
  await page.goto('/complaints/new')
  await login(page)
  await fillComplaint(page)
  await page.getByRole('button', { name: 'Use Current Location' }).click()
  await page.getByRole('button', { name: 'Submit Complaint' }).click()
  await expect(page.getByText('Confirm the issue location.', { exact: true })).toBeVisible()
  await page.route('**/api/v1/complaints/address-lookup', route => route.fulfill({ status: 503, json: { success: false } }))
  await addRequiredEvidence(page, true)
  await expect(page.getByText('Address lookup is unavailable. Enter the address manually.')).toBeVisible()
  await expect(page.getByLabel('PIN code', { exact: true })).toHaveValue('')
  await fillComplaint(page)
  await expect(page.getByLabel('Upload Images')).toBeAttached()
  await page.route(path, route => {
    expect(route.request().headers()['content-type']).toContain('multipart/form-data')
    expect(route.request().postData()).toContain('"latitude":21.146')
    return route.fulfill({ status: 201, json: receipt })
  })
  await page.getByRole('button', { name: 'Submit Complaint' }).click()
  await expect(page.getByRole('heading', { name: 'Complaint submitted' })).toBeVisible()
})

test('does not apply a delayed complaint success after logout and another login', async ({ page }) => {
  await mockLogin(page)
  await page.goto('/complaints/new')
  await login(page)
  await fillComplaint(page)
  await addRequiredEvidence(page)
  let release!: () => void
  const delayed = new Promise<void>(resolve => { release = resolve })
  await page.route(path, async route => {
    await delayed
    await route.fulfill({ status: 201, json: receipt }).catch(() => {})
  })
  const request = page.waitForRequest(path)
  await page.getByRole('button', { name: 'Submit Complaint' }).click()
  await request
  try {
    await page.getByRole('button', { name: 'Citizen account' }).click()
    await page.getByRole('button', { name: 'Logout', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Logout', exact: true }).click()
    await expect(page).toHaveURL('/')
    const next = { ...citizen, id: 2, fullName: 'Mira Patel', email: 'mira@example.com' }
    await page.route('**/api/v1/auth/login', route => route.fulfill({
      json: { success: true, data: { ...next, accessToken: token + 'next', tokenType: 'Bearer', expiresIn: 1800 } },
    }))
    await page.getByRole('banner').getByRole('link', { name: 'Login' }).click()
    await login(page, next.email)
    await expect(page.getByRole('heading', { name: 'Welcome, Mira Patel' })).toBeVisible()
    await page.getByRole('link', { name: 'Report a complaint' }).click()
    const response = page.waitForResponse(path)
    release()
    await response
    await expect(page.getByRole('heading', { name: 'Report an Issue' })).toBeVisible()
    await expect(page.getByLabel('Title', { exact: true })).toHaveValue('')
    await expect(page.getByText('CL-23456789ABCD')).toHaveCount(0)
  } finally {
    release()
  }
})

test('keeps gallery fallback and stops a started camera when closed or when leaving', async ({ page }) => {
  await page.addInitScript(() => {
    let denied = true
    let count = 0
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => {
      if (denied) {
        denied = false
        throw new DOMException('Denied', 'NotAllowedError')
      }
      const canvas = document.createElement('canvas')
      canvas.width = 2
      canvas.height = 2
      const stream = canvas.captureStream(0)
      const track = stream.getVideoTracks()[0]
      const stop = track.stop.bind(track)
      track.stop = () => {
        stop()
        document.body.dataset.stoppedTracks = String(++count)
      }
      return stream
    } })
  })
  await mockLogin(page)
  await page.goto('/complaints/new')
  await login(page)
  const takePhoto = page.getByRole('button', { name: 'Take Photo' })
  await takePhoto.click()
  await expect(page.getByRole('alert')).toContainText('Camera access unavailable')
  await expect(page.getByLabel('Upload Images')).toBeEnabled()
  await takePhoto.click()
  await expect.poll(() => page.locator('video').evaluate(video => Boolean(video.srcObject))).toBe(true)
  await page.getByRole('button', { name: 'Close Camera' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-stopped-tracks', '1')
  await takePhoto.click()
  await expect.poll(() => page.locator('video').evaluate(video => Boolean(video.srcObject))).toBe(true)
  await page.getByRole('navigation', { name: 'Dashboard navigation' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-stopped-tracks', '2')
})

test('submits through the live API and Vite proxy', async ({ page }) => {
  test.skip(process.env.CIVICLENS_E2E_BACKEND !== '1', 'Requires a backend connected to isolated PostgreSQL')
  const email = crypto.randomUUID() + '@example.com'
  const phoneNumber = String(6_000_000_000 + Math.floor(Math.random() * 4_000_000_000))
  const registration = await page.request.post('/api/v1/auth/register', {
    data: { fullName: 'Test Citizen', email, phoneNumber, password: 'FixtureLogin@123' },
  })
  expect(registration.status()).toBe(201)
  await page.goto('/login')
  await login(page, email)
  await page.getByRole('link', { name: 'Report a complaint' }).click()
  await fillComplaint(page)
  await addRequiredEvidence(page, false, true)
  const response = page.waitForResponse(path)
  await page.getByRole('button', { name: 'Submit Complaint' }).click()
  const submitted = await response
  expect(submitted.status()).toBe(201)
  const body = await submitted.json()
  await expect(page.getByRole('status')).toContainText(body.data.referenceNumber)
  const accessToken = await page.evaluate(() => sessionStorage.getItem('civiclens.accessToken'))
  const legacy = await page.request.post('/api/v1/complaints', {
    headers: { Authorization: 'Bearer ' + accessToken, 'Idempotency-Key': crypto.randomUUID() },
    data: { category: 'STREET_LIGHTS', title: 'Example complaint', description: 'A description for the civic issue.',
      address: '123 Example Road', city: 'Pune', pinCode: '411001' },
  })
  expect(legacy.status()).toBe(400)
  await page.getByRole('button', { name: 'Report Another Issue' }).click()
  await fillComplaint(page)
  await addRequiredEvidence(page, false, true)
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 2
    return canvas.toDataURL().split(',')[1]
  })
  for (const category of Object.keys(categories)) {
    const result = await page.request.post('/api/v1/complaints', {
      headers: { Authorization: 'Bearer ' + accessToken, 'Idempotency-Key': crypto.randomUUID() },
      multipart: {
        complaint: { name: 'complaint.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
          category, title: 'Example complaint', description: 'A description for the civic issue.',
          address: '123 Example Road', city: 'Pune', pinCode: '411001', latitude: 21.146, longitude: 79.088,
        })) },
        images: { name: 'fixture.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') },
      },
    })
    expect(result.status()).toBe(201)
    expect((await result.json()).data.category).toBe(category)
  }
  await page.getByLabel('Upload Images').setInputFiles({
    name: 'live-fixture.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64'),
  })
  await expect(page.getByAltText('Preview of live-fixture.png')).toBeVisible()
  const evidenceResponse = page.waitForResponse(path)
  await page.getByRole('button', { name: 'Submit Complaint' }).click()
  const enriched = await evidenceResponse
  expect(enriched.status(), await enriched.text()).toBe(201)
  await expect(page.getByRole('status')).toContainText((await enriched.json()).data.referenceNumber)
})

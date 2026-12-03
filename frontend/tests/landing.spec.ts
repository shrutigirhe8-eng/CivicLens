import { expect, test } from '@playwright/test'

test('landing links open the existing account pages', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Report Civic Issues/ })).toBeVisible()
  const illustration = page.getByRole('img', { name: /neighborhood park/ })
  await expect.poll(() => illustration.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  const header = page.getByRole('banner')
  const brand = header.getByRole('link', { name: 'CivicLens' })
  const originalHeader = await header.boundingBox()
  const originalBrand = await brand.boundingBox()
  expect((await page.locator('.landing-hero-grid').boundingBox())?.x).toBe(originalBrand?.x)

  const links = [
    ['Login', '/login', 'Welcome back'],
    ['Sign Up', '/register', 'Create your account'],
    ['Login to Your Account', '/login', 'Welcome back'],
    ['Get Started — Sign Up', '/register', 'Create your account'],
  ]
  for (const [name, path, heading] of links) {
    const source = name === 'Login' || name === 'Sign Up' ? header : page
    await source.getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveURL(path)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    expect(await header.boundingBox()).toEqual(originalHeader)
    expect(await brand.boundingBox()).toEqual(originalBrand)
    await page.goBack()
  }

  await page.setViewportSize({ width: 320, height: 760 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.getByLabel('Open page navigation').click()
  await header.getByRole('link', { name: 'FAQs', exact: true }).click()
  await expect(page).toHaveURL(/#faqs$/)
  await page.getByText('What can I use today?', { exact: true }).click()
  await expect(page.getByText(/submit a civic complaint. Tracking is planned/)).toBeVisible()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: 'Show Street lighting' }).click()
  await page.getByRole('button', { name: 'Next example', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Show Road maintenance' })).toHaveAttribute('aria-pressed', 'true')
})

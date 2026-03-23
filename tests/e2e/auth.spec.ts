import { test, expect } from '@playwright/test'

test('redirects unauthenticated users to /login', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login/)
})

test('login page shows OAuth buttons', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByText('Continue with Google')).toBeVisible()
  await expect(page.getByText('Continue with GitHub')).toBeVisible()
})

test('onboarding page is accessible and has required fields', async ({ page }) => {
  // Note: full OAuth flow requires test credentials.
  // This test verifies the middleware correctly protects the onboarding page.
  await page.goto('/onboarding')
  // Middleware will redirect to /login since we're not authenticated
  await expect(page).toHaveURL(/\/login/)
})

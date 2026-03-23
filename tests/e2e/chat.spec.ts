import { test, expect } from '@playwright/test'

// These tests verify UI behavior and redirects without requiring live OAuth.
// Full integration tests with real auth require Supabase test user setup (out of scope for prototype).

test('unauthenticated access to group chat redirects to login', async ({ page }) => {
  await page.goto('/groups/some-group-id/some-channel-id')
  await expect(page).toHaveURL(/\/login/)
})

test('login page is the entry point for unauthenticated users', async ({ page }) => {
  await page.goto('/groups')
  await expect(page).toHaveURL(/\/login/)
})

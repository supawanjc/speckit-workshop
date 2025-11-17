/**
 * Sample E2E test
 * Demonstrates Playwright test structure
 */

import { test, expect } from '@playwright/test';

test.describe('Photo Albums App', () => {
  test('should load the application', async ({ page }) => {
    await page.goto('http://localhost:5173/src/index.html');

    // Check header is visible
    await expect(page.locator('h1')).toContainText('Photo Albums');

    // Check import button exists
    const importBtn = page.locator('#btn-import');
    await expect(importBtn).toBeVisible();
  });

  test('should show empty state when no albums', async ({ page }) => {
    await page.goto('http://localhost:5173/src/index.html');

    // Wait for albums list to load
    await page.waitForSelector('#albums-list');

    // Check for empty state message
    const emptyText = page.locator('.empty-state-text');
    await expect(emptyText).toContainText('No albums yet');
  });

  test('should have responsive layout', async ({ page }) => {
    await page.goto('http://localhost:5173/src/index.html');

    // Check that main layout elements exist
    await expect(page.locator('.app-header')).toBeVisible();
    await expect(page.locator('.app-main')).toBeVisible();
    await expect(page.locator('.app-footer')).toBeVisible();
  });
});

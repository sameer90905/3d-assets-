import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const QA_DIR = path.resolve('qa/milestone001');
fs.mkdirSync(QA_DIR, { recursive: true });

test('Milestone 001 Live Acceptance Suite', async ({ page }) => {
  const pageErrors = [];
  const failedRequests = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('requestfailed', (req) => failedRequests.push(`${req.url()}: ${req.failure()?.errorText}`));

  // A & B. Startup & Backend Communication
  await page.goto('/');
  await expect(page.getByText('ANANDARA', { exact: true })).toBeVisible();
  await expect(page.getByText('Components (13)')).toBeVisible();
  await page.screenshot({ path: path.join(QA_DIR, 'dashboard.png') });

  // C. 3D Viewer (Input/Output GLBs, Camera Presets, Wireframe, Mesh Visibility)
  await page.getByRole('button', { name: 'Hair' }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(QA_DIR, 'input_output.png') });

  await page.getByRole('button', { name: 'front' }).first().click();
  await page.getByRole('button', { name: 'Wire' }).first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(QA_DIR, 'character_viewer.png') });

  // Component management screenshot
  await page.screenshot({ path: path.join(QA_DIR, 'components.png') });

  // D. Image Comparison
  await page.getByRole('button', { name: 'Image Comparison' }).click();
  await expect(page.getByText('BEFORE:')).toBeVisible();
  await page.getByRole('button', { name: 'Slider' }).click();
  await expect(page.locator('input[type="range"]')).toBeVisible();

  // E. QA & Approval + Persistence
  await page.getByRole('button', { name: 'QA & Approval' }).click();
  await expect(page.getByText('PASS (WT=ok)')).toBeVisible();
  await page.locator('textarea').fill('Playwright M001.2 verified');
  await page.getByRole('button', { name: 'Approve' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(QA_DIR, 'qa_dashboard.png') });

  // Reload & verify persistence
  await page.reload();
  await page.getByRole('button', { name: 'Hair' }).click();
  await page.getByRole('button', { name: 'QA & Approval' }).click();
  await expect(page.locator('textarea')).toHaveValue('Playwright M001.2 verified');

  // Reset back to pending_review so we don't leave test state
  await page.getByRole('button', { name: 'Reset Pending' }).click();
  await page.waitForTimeout(300);

  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});

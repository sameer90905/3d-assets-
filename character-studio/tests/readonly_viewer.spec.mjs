import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const QA_DIR = path.resolve('qa/milestone002_03_readonly');
fs.mkdirSync(QA_DIR, { recursive: true });

test('Read-Only Output Viewer Acceptance Suite', async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // Verify backend is strictly read-only
  const postRes = await request.post('http://127.0.0.1:3001/api/projects', { data: { name: 'x' } });
  expect(postRes.status()).toBe(405);

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await expect(page.getByText('READ-ONLY')).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(QA_DIR, 'viewer_3d_1920.png') });

  // Test Image Viewer
  await page.getByRole('button', { name: /char001_hair_411_front\.png/ }).click();
  await expect(page.locator('img[alt="char001_hair_411_front.png"]')).toBeVisible();
  await page.getByTitle('Zoom In').click();
  await expect(page.getByText('1.25x')).toBeVisible();
  await page.screenshot({ path: path.join(QA_DIR, 'viewer_image_1920.png') });

  // Test Report Viewer
  await page.getByRole('button', { name: /CHARACTER_001_STAGE_3_2_REPORT\.md/ }).click();
  await expect(page.getByText(/ANANDARA — CHARACTER 001: STAGE 3\.2 REPORT/)).toBeVisible();
  await page.screenshot({ path: path.join(QA_DIR, 'viewer_report_1920.png') });

  // Test Refresh & 1366x768
  await page.getByRole('button', { name: 'Refresh' }).click();
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(QA_DIR, 'viewer_1366x768.png') });

  expect(errors).toEqual([]);
});

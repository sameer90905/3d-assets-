import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const QA_DIR = path.resolve('qa/milestone001_3');
fs.mkdirSync(QA_DIR, { recursive: true });

test.use({ viewport: { width: 1920, height: 1080 } });

test('Milestone 001.3 Professional 3D Workstation QA', async ({ page }) => {
  const pageErrors = [];
  const failedRequests = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('requestfailed', (req) => failedRequests.push(`${req.url()}: ${req.failure()?.errorText}`));

  await page.goto('/');
  await expect(page.getByText('ANANDARA', { exact: true })).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(QA_DIR, 'workstation_overview.png') });

  await page.getByRole('button', { name: 'Create' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(QA_DIR, 'create_workspace.png') });

  await page.getByRole('button', { name: 'Design' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(QA_DIR, 'design_workspace.png') });

  await page.getByRole('button', { name: 'Segmentation' }).click();
  await page.getByRole('button', { name: /Hair/ }).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(QA_DIR, 'segmentation_workspace.png') });

  await page.getByRole('button', { name: '3D Build' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(QA_DIR, 'three_d_workspace.png') });
  await page.screenshot({ path: path.join(QA_DIR, 'character001_viewport.png') });

  await page.getByRole('button', { name: 'Inspection' }).click();
  await expect(page.getByText('PASS (WT=ok)')).toBeVisible();
  await page.screenshot({ path: path.join(QA_DIR, 'inspection_workspace.png') });

  await page.getByRole('button', { name: 'Assistant' }).click();
  await expect(page.getByText('ACP Status: Disconnected / Unavailable')).toBeVisible();
  await page.screenshot({ path: path.join(QA_DIR, 'assistant_panel.png') });

  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});

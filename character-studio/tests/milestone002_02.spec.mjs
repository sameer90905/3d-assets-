import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const QA_DIR = path.resolve('qa/milestone002_02');
fs.mkdirSync(QA_DIR, { recursive: true });

test('Milestone 002.0.2 Redesigned Workstation & Functional Suite', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await expect(page.getByText('ANANDARA', { exact: true })).toBeVisible();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(QA_DIR, 'main_workstation_1920.png') });

  // 3D Viewport
  await page.getByRole('button', { name: '3D Build' }).click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(QA_DIR, '3d_viewport.png') });

  // Create & Decomposition workflow
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByPlaceholder('New character name...').fill('Char 003 Redesign');
  await page.getByRole('button', { name: 'Create Character' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(QA_DIR, 'character_creation.png') });

  const refPath = path.resolve('D:\\ANANDARA_ENGINE\\char001_stage3_2_front.png');
  await page.locator('input[type="file"]').setInputFiles(refPath);
  await expect(page.getByRole('button', { name: 'Analyze & Decompose' })).toBeEnabled({ timeout: 5000 });
  await page.screenshot({ path: path.join(QA_DIR, 'reference_upload.png') });

  await page.getByRole('button', { name: 'Analyze & Decompose' }).click();
  await expect(page.getByText('Components (3)')).toBeVisible({ timeout: 5000 });
  await page.screenshot({ path: path.join(QA_DIR, 'decomposition.png') });

  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByText('Components (4)')).toBeVisible();
  await page.screenshot({ path: path.join(QA_DIR, 'component_editing.png') });

  await page.getByRole('button', { name: 'APPROVE DECOMPOSITION' }).click();
  await expect(page.getByText('Approved — Ready for Design')).toBeVisible();
  await page.screenshot({ path: path.join(QA_DIR, 'approval.png') });

  await page.getByRole('button', { name: 'Assistant' }).click();
  await expect(page.getByText('ACP Connected')).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: path.join(QA_DIR, 'assistant_panel.png') });

  // 1600x900 & 1366x768 responsive checks
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(QA_DIR, 'workstation_1600x900.png') });

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(QA_DIR, 'workstation_1366x768.png') });
});

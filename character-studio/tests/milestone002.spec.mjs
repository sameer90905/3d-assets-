import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const QA_DIR = path.resolve('qa/milestone002');
fs.mkdirSync(QA_DIR, { recursive: true });

test.use({ viewport: { width: 1920, height: 1080 } });

test('Milestone 002 Reference Analysis & Decomposition Workflow', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Decomposition' }).click();

  // 1. Create New Character Project
  await page.getByPlaceholder('Character name (e.g. Character 002)').fill('Character 002 Test');
  await page.getByRole('button', { name: 'Create Character' }).click();
  await expect(page.getByText('Project: Character 002 Test')).toBeVisible();

  // 2. Upload Reference Image
  const refPath = path.resolve('D:\\ANANDARA_ENGINE\\char001_stage3_2_front.png');
  await page.locator('input[type="file"]').setInputFiles(refPath);
  await expect(page.getByRole('button', { name: 'Analyze & Decompose' })).toBeEnabled({ timeout: 5000 });

  // 3. Analyze & Decompose
  await page.getByRole('button', { name: 'Analyze & Decompose' }).click();
  await expect(page.getByText('Components (3)')).toBeVisible({ timeout: 5000 });
  await page.screenshot({ path: path.join(QA_DIR, 'decomposition_sheet.png') });

  // 4. Add Component
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByText('Components (4)')).toBeVisible();

  // 5. Request Changes & Approve
  await page.getByPlaceholder('Correction notes for Antigravity...').fill('Adjust cape boundary');
  await page.getByRole('button', { name: 'REQUEST CHANGES' }).click();
  await expect(page.getByText('v2')).toBeVisible();

  await page.getByRole('button', { name: 'APPROVE DECOMPOSITION' }).click();
  await expect(page.getByText('Approved — Ready for Design Sheets')).toBeVisible();
  await page.screenshot({ path: path.join(QA_DIR, 'decomposition_approved.png') });
});

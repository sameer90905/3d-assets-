import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const QA_DIR = path.resolve('qa/milestone001_4');
fs.mkdirSync(QA_DIR, { recursive: true });

test.use({ viewport: { width: 1920, height: 1080 } });

test('Milestone 001.4 Live Antigravity ACP Chat', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Assistant' }).click();
  await expect(page.getByText('ACP Connected (Session Active)')).toBeVisible({ timeout: 15000 });

  const input = page.getByPlaceholder('Ask Antigravity...');
  await input.fill('Inspect the ANANDARA Character 001 project structure and summarize the current modelling stage. Do not modify files.');
  await input.press('Enter');

  // Wait for streaming response/tool activity to appear
  await page.waitForTimeout(15000);
  await page.screenshot({ path: path.join(QA_DIR, 'acp_live_chat.png') });
});

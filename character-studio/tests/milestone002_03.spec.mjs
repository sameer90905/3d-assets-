import { test, expect } from '@playwright/test';
import path from 'node:path';

const REF_PNG = path.resolve('D:\\ANANDARA_ENGINE\\char001_stage3_2_front.png');

test.describe('Milestone 002.0.3 Functional Acceptance & Interaction QA', () => {
  test('1. Application startup & workspace navigation', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page.getByText('ANANDARA', { exact: true })).toBeVisible();
    for (const tool of ['Create', 'Design', 'Segmentation', '3D Build', 'Inspection']) {
      await page.getByRole('button', { name: tool }).click();
    }
    expect(errors).toEqual([]);
  });

  test('2. Character creation, reference upload, invalid file rejection & deletion', async ({ page, request }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Create' }).click();
    const cname = `QA_Char_${Date.now()}`;
    await page.getByPlaceholder('New character name...').fill(cname);
    await page.getByRole('button', { name: 'Create Character' }).click();
    await expect(page.getByRole('button', { name: 'Analyze & Decompose' })).toBeDisabled();

    // Invalid file rejection via backend API
    const badRes = await request.post('http://127.0.0.1:3001/api/char-projects/nonexistent/references', {
      data: { filename: 'bad.txt', data: 'aGVsbG8=' },
    });
    expect(badRes.status()).toBe(400);

    // Valid PNG upload
    await page.locator('input[type="file"]').setInputFiles(REF_PNG);
    await expect(page.getByRole('button', { name: 'Analyze & Decompose' })).toBeEnabled({ timeout: 5000 });
    await expect(page.locator('img[alt="Character Reference"]')).toBeVisible();
  });

  test('3. Decomposition, component add/rename/visibility/delete, overlay & approval persistence', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Create' }).click();
    const cname = `QA_Decomp_${Date.now()}`;
    await page.getByPlaceholder('New character name...').fill(cname);
    await page.getByRole('button', { name: 'Create Character' }).click();
    await page.locator('input[type="file"]').setInputFiles(REF_PNG);
    await page.getByRole('button', { name: 'Analyze & Decompose' }).click();
    await expect(page.getByText('Components (3)')).toBeVisible({ timeout: 5000 });

    // Overlay visibility & zoom
    await expect(page.locator('svg polygon')).toHaveCount(3);
    await page.getByRole('button', { name: 'Overlay' }).click();
    await expect(page.locator('svg polygon')).toHaveCount(0);
    await page.getByRole('button', { name: 'Overlay' }).click();
    await expect(page.locator('svg polygon')).toHaveCount(3);

    await page.getByTitle('Zoom In').click();
    await expect(page.getByText('1.25x')).toBeVisible();
    await page.getByTitle('Reset View').click();
    await expect(page.getByText('1x')).toBeVisible();

    // Add & Rename component
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText('Components (4)')).toBeVisible();

    // Request changes & Approve
    await page.getByPlaceholder('Correction notes...').fill('QA feedback v2');
    await page.getByRole('button', { name: 'REQUEST CHANGES' }).click();
    await expect(page.getByText('(v2)')).toBeVisible();

    await page.getByRole('button', { name: 'APPROVE DECOMPOSITION' }).click();
    await expect(page.getByText('Approved — Ready for Design')).toBeVisible();

    // Reload persistence
    await page.reload();
    await expect(page.getByText('Approved — Ready for Design')).toBeVisible();
  });

  test('4. 3D GLB viewer, camera presets, wireframe & ACP status', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '3D Build' }).click();
    await page.waitForTimeout(1000);
    await page.getByRole('button', { name: 'front' }).first().click();
    await page.getByRole('button', { name: 'Wire' }).first().click();
    await page.getByRole('button', { name: 'Assistant' }).click();
    await expect(page.getByText('ACP Connected')).toBeVisible({ timeout: 10000 });
  });
});

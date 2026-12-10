import { test } from '@playwright/test';
import path from 'node:path';

/**
 * 视觉检查：把各个界面截图到 shots/ 目录，供 Lead 人工审阅版式与氛围。
 * 这些测试不做断言，只产出图片。
 */
const shots = (name: string) => path.join('shots', `${name}.png`);

test('截图：开场引导', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('onboarding').waitFor();
  await page.screenshot({ path: shots('01-onboarding') });
});

test('截图：档案室阅读与证据提取', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('onboarding-start').click();
  await page.getByTestId('archive-item-lavoisier-tin-1774').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: shots('02-archive') });

  await page.getByTestId('extract-ev-lavoisier-calx-heavier').click();
  await page.getByTestId('pin-ev-lavoisier-calx-heavier').click();
  await page.getByTestId('extract-ev-lavoisier-closed-mass').click();
  await page.getByTestId('pin-ev-lavoisier-closed-mass').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: shots('03-archive-extracted') });
});

test('截图：调查墙与假设', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('onboarding-start').click();

  await page.getByTestId('archive-item-priestley-1775').click();
  await page.getByTestId('extract-ev-priestley-candle-bright').click();
  await page.getByTestId('pin-ev-priestley-candle-bright').click();
  await page.getByTestId('extract-ev-priestley-identify-by-burning').click();
  await page.getByTestId('pin-ev-priestley-identify-by-burning').click();
  await page.getByTestId('archive-item-scheele-fire-air-1777').click();
  await page.getByTestId('extract-ev-scheele-prep-fire-air').click();
  await page.getByTestId('pin-ev-scheele-prep-fire-air').click();
  await page.getByTestId('extract-ev-scheele-candle-bright').click();
  await page.getByTestId('pin-ev-scheele-candle-bright').click();

  await page.getByRole('tab', { name: /调查墙/ }).click();
  await page.waitForTimeout(600);

  await page.getByTestId('add-hypothesis-button').click();
  await page.getByLabel('假设标题').fill('这是一种新的空气成分');
  await page.getByLabel('假设内容').fill('这种气体不是普通空气的一部分，而是一种可以独立制备和识别的成分。');
  await page.getByRole('button', { name: '建立假设' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: shots('04-board') });
});

test('截图：索引与思想日志', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('onboarding-start').click();
  await page.getByRole('tab', { name: /索引/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: shots('05-index-timeline') });

  await page.getByRole('tab', { name: /思想日志/ }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: shots('06-thought-log') });
});

test('截图：认识网络（结案）面板', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('onboarding-start').click();
  await page.getByRole('button', { name: /认识网络/ }).click();
  await page.getByTestId('ending-panel').waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: shots('07-ending') });
});

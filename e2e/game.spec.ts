import { test, expect } from '@playwright/test';
import { enterGame } from './helpers';

/**
 * 一次完整的调查旅程：首页 → 开场 → 读档案 → 提取证据 → 钉到调查墙 → 建立假设 → 查看认识网络。
 * 使用任务契约中约定的 data-testid。
 */
test('第一章 Demo：从首页进入，走完一次完整调查旅程', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => consoleErrors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.goto('/');
  await enterGame(page);

  // 档案室：默认应选中一份档案
  await expect(page.getByTestId('archive-room')).toBeVisible();
  await page.getByTestId('archive-item-scheele-fire-air-1777').click();
  await expect(page.getByTestId('archive-title')).toContainText('火与空气');
  await expect(page.getByTestId('archive-reader')).toContainText('卡尔·威廉·舍勒');

  // 提取证据并钉到调查墙
  await page.getByTestId('extract-ev-scheele-prep-fire-air').click();
  await page.getByTestId('pin-ev-scheele-prep-fire-air').click();

  await page.getByTestId('archive-item-priestley-1775').click();
  await page.getByTestId('extract-ev-priestley-candle-bright').click();
  await page.getByTestId('pin-ev-priestley-candle-bright').click();

  await page.getByTestId('archive-item-lavoisier-tin-1774').click();
  await page.getByTestId('extract-ev-lavoisier-calx-heavier').click();
  await page.getByTestId('pin-ev-lavoisier-calx-heavier').click();

  // 调查墙
  await page.getByRole('tab', { name: /调查墙/ }).click();
  await expect(page.getByTestId('board-root')).toBeVisible();
  await expect(page.getByTestId('evidence-node-ev-lavoisier-calx-heavier')).toBeVisible();

  await page.getByTestId('add-hypothesis-button').click();
  await page.getByLabel('假设标题').fill('煅烧是金属与空气成分结合');
  await page.getByLabel('假设内容').fill('金属煅烧后增重，说明它吸收了空气中的某种成分，而不是失去燃素。');
  await page.getByRole('button', { name: '建立假设' }).click();
  await expect(page.getByTestId('hypothesis-panel')).toContainText('煅烧是金属与空气成分结合');

  // 思想日志自动记录了假设
  await page.getByRole('tab', { name: /思想日志/ }).click();
  await expect(page.getByText('提出假设「煅烧是金属与空气成分结合」')).toBeVisible();

  // 认识网络面板：六条完成条件都在
  await page.getByRole('button', { name: /认识网络/ }).click();
  await expect(page.getByTestId('ending-panel')).toBeVisible();
  for (const id of [
    'contributions',
    'oxygen-process',
    'phlogiston',
    'difficulties',
    'lavoisier-evidence',
    'fact-vs-interpretation',
  ]) {
    await expect(page.getByTestId(`criterion-${id}`)).toBeVisible();
  }
  await expect(page.getByTestId('ending-complete')).toBeHidden();

  expect(consoleErrors, `页面报错：${consoleErrors.join('\n')}`).toEqual([]);
});

test('刷新后回到首页，已有存档不丢失', async ({ page }) => {
  await page.goto('/');
  await enterGame(page);

  await page.getByTestId('archive-item-priestley-1775').click();
  await page.getByTestId('extract-ev-priestley-candle-bright').click();
  await page.getByTestId('pin-ev-priestley-candle-bright').click();

  await page.reload();

  // 首页会重新出现，并显示「继续调查」与已有进度
  await expect(page.getByTestId('home-page')).toBeVisible();
  await expect(page.getByTestId('begin-investigation')).toContainText('CONTINUE');
  await expect(page.getByTestId('chapter-progress')).toContainText('1');

  // 进入游戏后证据仍在墙上
  await page.getByTestId('begin-investigation').click();
  await expect(page.getByTestId('archive-room')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: /调查墙/ }).click();
  await expect(page.getByTestId('evidence-node-ev-priestley-candle-bright')).toBeVisible();

  // 顶栏可以回到首页，且存档仍在
  await page.getByTestId('go-home').click();
  await expect(page.getByTestId('home-page')).toBeVisible();
  await expect(page.getByTestId('begin-investigation')).toContainText('CONTINUE');
});

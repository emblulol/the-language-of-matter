import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 完成状态验收：注入一个满足全部六项条件的存档（introSeen=true），验证
 * - 首页显示「继续调查」
 * - 顶栏进度显示 6/6
 * - 结案面板出现「认识网络已建立」
 * - 调查墙上假设与关系边正常渲染
 */
const SAVE_KEY = 'the-language-of-matter/save-v1';
const savePath = path.join(process.cwd(), 'test-results', 'complete-save.json');

test('完成状态：六项条件全部达成时结案面板成立', async ({ page }) => {
  const save = fs.readFileSync(savePath, 'utf8');

  await page.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
    },
    [SAVE_KEY, save],
  );

  await page.goto('/');

  // 首页：已有进度 → 继续调查
  await expect(page.getByTestId('home-page')).toBeVisible();
  await expect(page.getByTestId('begin-investigation')).toContainText('CONTINUE INVESTIGATION');
  await page.getByTestId('begin-investigation').click();

  // 开局引导已看过，直接进入工作区
  await expect(page.getByTestId('onboarding')).toBeHidden();
  await expect(page.getByTestId('archive-room')).toBeVisible({ timeout: 20_000 });

  // 顶栏进度 6/6
  await expect(page.getByRole('button', { name: /认识网络/ })).toContainText('6');

  // 调查墙：假设节点与关系边
  await page.getByRole('tab', { name: /调查墙/ }).click();
  await expect(page.getByTestId('board-root')).toBeVisible();
  await expect(page.getByTestId('hypothesis-node-hyp-demo-complete')).toBeVisible();
  await expect(page.locator('.react-flow__edge')).toHaveCount(8);

  // 结案面板
  await page.getByRole('button', { name: /认识网络/ }).click();
  await expect(page.getByTestId('ending-panel')).toBeVisible();
  await expect(page.getByTestId('ending-complete')).toBeVisible();
  for (const id of [
    'contributions',
    'oxygen-process',
    'phlogiston',
    'difficulties',
    'lavoisier-evidence',
    'fact-vs-interpretation',
  ]) {
    await expect(page.getByTestId(`criterion-${id}`)).toContainText('已达成');
  }
  await page.screenshot({ path: 'shots/17-ending-complete.png' });
});

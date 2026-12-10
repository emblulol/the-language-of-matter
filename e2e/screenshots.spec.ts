import { test } from '@playwright/test';
import path from 'node:path';
import { enterGameFromHome, completeOnboarding } from './helpers';

/**
 * 视觉检查：把首页与游戏内部各界面截图到 shots/ 目录，供 Lead 人工审阅版式与氛围。
 * 这些测试不做断言，只产出图片。
 */
const shots = (name: string) => path.join('shots', `${name}.png`);

test('截图：首页 Hero / 未知物质 / 历史旅程 / 第一章入口', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByTestId('home-page').waitFor();
  await page.waitForTimeout(1400); // 等 Hero 的淡入动画完成与图片加载
  await page.screenshot({ path: shots('01-home-hero') });

  await page.getByTestId('home-nav-unknown').click();
  await page.getByTestId('specimens-section').waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: shots('02-home-unknown') });

  await page.getByTestId('specimen-card-specimen-001').click();
  await page.getByTestId('specimen-panel').waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: shots('03-home-specimen-panel') });
  await page.getByTestId('specimen-panel-close').click();

  await page.getByTestId('home-nav-timeline').click();
  await page.getByTestId('timeline-section').waitFor();
  await page.getByTestId('timeline-stage-eighteenth').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: shots('04-home-timeline') });

  await page.getByTestId('home-nav-investigation').click();
  await page.getByTestId('investigation-section').waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: shots('05-home-investigation') });

  await page.getByTestId('home-nav-about').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: shots('06-home-footer') });
});

test('截图：移动端首页', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByTestId('home-page').waitFor();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: shots('07-home-mobile-hero') });

  await page.getByTestId('home-nav-toggle').click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: shots('08-home-mobile-menu') });
  await page.getByTestId('home-nav-unknown').click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: shots('09-home-mobile-unknown') });
});

test('截图：开场引导', async ({ page }) => {
  await page.goto('/');
  await enterGameFromHome(page);
  await page.screenshot({ path: shots('10-onboarding') });
});

test('截图：档案室阅读与证据提取', async ({ page }) => {
  await page.goto('/');
  await enterGameFromHome(page);
  await completeOnboarding(page);

  await page.getByTestId('archive-item-lavoisier-tin-1774').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: shots('11-archive') });

  await page.getByTestId('extract-ev-lavoisier-calx-heavier').click();
  await page.getByTestId('pin-ev-lavoisier-calx-heavier').click();
  await page.getByTestId('extract-ev-lavoisier-closed-mass').click();
  await page.getByTestId('pin-ev-lavoisier-closed-mass').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: shots('12-archive-extracted') });
});

test('截图：调查墙与假设', async ({ page }) => {
  await page.goto('/');
  await enterGameFromHome(page);
  await completeOnboarding(page);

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
  await page.waitForTimeout(700);

  await page.getByTestId('add-hypothesis-button').click();
  await page.getByLabel('假设标题').fill('这是一种新的空气成分');
  await page.getByLabel('假设内容').fill('这种气体不是普通空气的一部分，而是一种可以独立制备和识别的成分。');
  await page.getByRole('button', { name: '建立假设' }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: shots('13-board') });
});

test('截图：索引与思想日志', async ({ page }) => {
  await page.goto('/');
  await enterGameFromHome(page);
  await completeOnboarding(page);

  await page.getByRole('tab', { name: /索引/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: shots('14-index-timeline') });

  await page.getByRole('tab', { name: /思想日志/ }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: shots('15-thought-log') });
});

test('截图：ARG 调查（摘录 → 线索板 → 调查墙）', async ({ page }) => {
  await page.goto('/');
  await enterGameFromHome(page);
  await completeOnboarding(page);

  await page.getByTestId('archive-item-lavoisier-tin-1774').click();
  await page.evaluate(() => {
    const block = document.querySelector('[data-testid="translation-block-0"]');
    if (!block) throw new Error('missing block');
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && (node.textContent?.length ?? 0) < 34) node = walker.nextNode();
    if (!node) throw new Error('short block');
    const range = document.createRange();
    range.setStart(node, 2);
    range.setEnd(node, 34);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  });
  await page.getByTestId('excerpt-selected').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: shots('16-arg-extract') });

  await page.getByTestId('toggle-clue-board').click();
  await page.getByTestId('clue-board').waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: shots('17-arg-clue-board') });

  await page.locator('[data-testid^="pin-excerpt-"]').first().click();
  await page.getByTestId('clue-board-close').click();
  await page.getByRole('tab', { name: /调查墙/ }).click();
  await page.locator('[data-testid^="excerpt-node-"]').first().waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: shots('18-arg-board-excerpt') });
});

test('截图：认识网络（未完成）', async ({ page }) => {
  await page.goto('/');
  await enterGameFromHome(page);
  await completeOnboarding(page);
  await page.getByRole('button', { name: /认识网络/ }).click();
  await page.getByTestId('ending-panel').waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: shots('16-ending') });
});

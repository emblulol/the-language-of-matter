import { test, expect, type Page } from '@playwright/test';
import { enterGame } from './helpers';

/**
 * ARG 式调查 P0 的端到端验收：
 * 文献摘录（普通选区 + 摘录按钮）→ 线索板 → 回到原文高亮 → 拖/钉到调查墙 → 刷新后仍在。
 * 右键拖动无法在 Playwright 中稳定模拟，这里走文档要求的键盘/普通选区替代路径
 * （同一套摘录入口，右键拖动由组件单测覆盖）。
 */
async function selectInBlock(page: Page, blockTestId: string, start = 2, end = 34): Promise<void> {
  await page.evaluate(
    ({ blockTestId: id, start: s, end: e }) => {
      const block = document.querySelector(`[data-testid="${id}"]`);
      if (!block) throw new Error(`找不到段落 ${id}`);
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node && (node.textContent?.length ?? 0) < e) node = walker.nextNode();
      if (!node) throw new Error('段落里没有足够的文字');
      const range = document.createRange();
      range.setStart(node, s);
      range.setEnd(node, e);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
    },
    { blockTestId, start, end },
  );
}

test('从文献摘录一句话，进入线索板，再回到原文高亮', async ({ page }) => {
  await page.goto('/');
  await enterGame(page);

  await page.getByTestId('archive-item-lavoisier-tin-1774').click();
  await expect(page.getByTestId('translation-block-0')).toBeVisible();

  await selectInBlock(page, 'translation-block-0');
  await page.getByTestId('excerpt-selected').click();
  await expect(page.getByTestId('excerpt-toast')).toBeVisible();
  await expect(page.getByTestId('toggle-clue-board')).toContainText('1');

  // 从提示进入线索板
  await page.getByTestId('excerpt-toast-open').click();
  await expect(page.getByTestId('clue-board')).toBeVisible();
  await expect(page.getByTestId('clue-board-count')).toContainText('1');
  const excerptCard = page.locator('[data-testid^="excerpt-card-"]').first();
  await expect(excerptCard).toBeVisible();
  const quoteText = (await excerptCard.innerText()).replace(/\s+/g, '');
  expect(quoteText.length).toBeGreaterThan(4);

  // 回到原文：抽屉关闭、切到档案室并高亮命中片段
  await page.locator('[data-testid^="trace-excerpt-"]').first().click();
  await expect(page.getByTestId('clue-board')).toBeHidden();
  const highlight = page.getByTestId('archive-highlight').first();
  await expect(highlight).toBeVisible({ timeout: 15_000 });
  const highlighted = (await highlight.innerText()).replace(/\s+/g, '');
  expect(highlighted.length).toBeGreaterThan(2);
  expect(page.getByTestId('archive-reader')).toBeVisible();
});

test('摘录钉到调查墙，成为可连线的摘录卡片，并可回到原文', async ({ page }) => {
  await page.goto('/');
  await enterGame(page);

  await page.getByTestId('archive-item-priestley-1775').click();
  await selectInBlock(page, 'translation-block-0', 0, 24);
  await page.getByTestId('excerpt-selected').click();
  await expect(page.getByTestId('excerpt-toast')).toBeVisible();

  await page.getByTestId('toggle-clue-board').click();
  await expect(page.getByTestId('clue-board')).toBeVisible();
  await page.locator('[data-testid^="pin-excerpt-"]').first().click();
  await expect(page.getByTestId('clue-board')).toContainText('已在墙上');

  // 抽屉是模态的，先关掉再切页签
  await page.getByTestId('clue-board-close').click();
  await expect(page.getByTestId('clue-board')).toBeHidden();

  await page.getByRole('tab', { name: /调查墙/ }).click();
  await expect(page.getByTestId('board-root')).toBeVisible();
  const excerptNode = page.locator('[data-testid^="excerpt-node-"]').first();
  await expect(excerptNode).toBeVisible({ timeout: 15_000 });

  // 卡片上的「回到原文」触发追溯
  await excerptNode.getByRole('button', { name: '回到原文' }).click();
  await expect(page.getByTestId('archive-highlight').first()).toBeVisible({ timeout: 15_000 });
});

test('预置证据也能从线索板回到原文核对原句', async ({ page }) => {
  await page.goto('/');
  await enterGame(page);

  await page.getByTestId('archive-item-priestley-1775').click();
  await page.getByTestId('extract-ev-priestley-candle-bright').click();

  await page.getByTestId('toggle-clue-board').click();
  await expect(page.getByTestId('clue-board')).toBeVisible();
  const evidenceCard = page
    .getByTestId('clue-board')
    .getByTestId('evidence-card-ev-priestley-candle-bright');
  await expect(evidenceCard).toBeVisible();

  // 切换到一个不相关的档案，再回来核对：定位应跳回来源档案
  await page.getByTestId('clue-board-close').click();
  await page.getByTestId('archive-item-black-1756').click();
  await page.getByTestId('toggle-clue-board').click();
  await page.getByTestId('trace-evidence-ev-priestley-candle-bright').click();
  await expect(page.getByTestId('archive-highlight').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('archive-title')).toContainText('各类空气');
});

test('摘录与线索板状态在刷新后保留', async ({ page }) => {
  await page.goto('/');
  await enterGame(page);

  await page.getByTestId('archive-item-lavoisier-tin-1774').click();
  await selectInBlock(page, 'translation-block-0', 0, 22);
  await page.getByTestId('excerpt-selected').click();
  await expect(page.getByTestId('excerpt-toast')).toBeVisible();

  // 刷新：回到首页 → 继续调查 → 线索板里仍有摘录
  await page.reload();
  await expect(page.getByTestId('home-page')).toBeVisible();
  await page.getByTestId('begin-investigation').click();
  await expect(page.getByTestId('archive-room')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('toggle-clue-board').click();
  await expect(page.getByTestId('clue-board-count')).toContainText('1');
  await expect(page.locator('[data-testid^="excerpt-card-"]').first()).toBeVisible();
});

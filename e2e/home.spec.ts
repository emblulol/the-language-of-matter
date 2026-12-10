import { test, expect } from '@playwright/test';
import { goToHomeSection } from './helpers';

test('首页：世界观、导航与页脚完整', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');

  // Hero：主标题、副标题、主按钮
  await expect(page.getByTestId('home-hero')).toBeVisible();
  await expect(page.getByTestId('hero-title')).toContainText('Before things had names.');
  await expect(page.getByTestId('hero-title')).toContainText('在物质拥有名字之前');

  // 导航五项
  for (const id of ['hero', 'unknown', 'timeline', 'investigation', 'about']) {
    await expect(page.getByTestId(`home-nav-${id}`)).toBeVisible();
  }

  // 导航滚动到未知物质与历史旅程
  await goToHomeSection(page, 'unknown');
  await expect(page.getByTestId('specimens-section')).toBeVisible();
  await goToHomeSection(page, 'timeline');
  await expect(page.getByTestId('timeline-section')).toBeVisible();

  // 页脚：理念、仓库链接、图片致谢、返回顶部
  await goToHomeSection(page, 'about');
  await expect(page.getByTestId('home-footer')).toBeVisible();
  await expect(page.getByTestId('home-footer')).toContainText('物质的语言');
  await expect(page.getByTestId('footer-credits')).toContainText('Wellcome');
  await expect(page.locator('a[href*="github.com/emblulol/the-language-of-matter"]').first()).toBeVisible();
  await page.getByTestId('footer-to-top').click();
  await expect(page.getByTestId('home-hero')).toBeInViewport();

  expect(errors, `页面报错：${errors.join('\n')}`).toEqual([]);
});

test('首页：未知物质卡片打开观察面板，可跳进第一章对应档案', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('home-nav-unknown').click();
  await expect(page.getByTestId('specimen-card-specimen-001')).toBeVisible();

  // 四个样本
  for (const id of ['specimen-001', 'specimen-002', 'specimen-003', 'specimen-004']) {
    await expect(page.getByTestId(`specimen-card-${id}`)).toBeVisible();
  }

  // 打开样本 001，看到真实证据与「尚未解释的问题」
  await page.getByTestId('specimen-card-specimen-001').click();
  await expect(page.getByTestId('specimen-panel')).toBeVisible();
  await expect(page.getByTestId('specimen-panel')).toContainText('What is it?');
  await expect(page.getByTestId('specimen-evidence-ev-priestley-candle-bright')).toBeVisible();

  // 关闭面板
  await page.getByTestId('specimen-panel-close').click();
  await expect(page.getByTestId('specimen-panel')).toBeHidden();

  // 再次打开，直接进入调查
  await page.getByTestId('specimen-card-specimen-002').click();
  await expect(page.getByTestId('specimen-panel')).toBeVisible();
  await page.getByTestId('specimen-open-archive').click();
  await expect(page.getByTestId('onboarding')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('onboarding-start').click();
  await expect(page.getByTestId('archive-room')).toBeVisible();
  // 打开的是样本关联的档案（拉瓦锡锡煅烧记录）
  await expect(page.getByTestId('archive-title')).toContainText('金属煅烧');
});

test('首页：历史时间线展开阶段，并从 18 世纪进入第一章', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('home-nav-timeline').click();

  for (const id of ['ancient', 'medieval', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth']) {
    await expect(page.getByTestId(`timeline-stage-${id}`)).toBeVisible();
  }

  await page.getByTestId('timeline-stage-ancient').click();
  await expect(page.getByTestId('timeline-detail')).toContainText('万物由什么构成');
  await expect(page.getByTestId('timeline-detail')).toContainText('尚未开放');

  await page.getByTestId('timeline-stage-eighteenth').click();
  await expect(page.getByTestId('timeline-detail')).toContainText('空气被拆开');
  await page.getByTestId('timeline-enter-chapter').click();
  await expect(page.getByTestId('onboarding')).toBeVisible({ timeout: 20_000 });
});

test('首页：第一章入口显示进度、进入游戏并保留存档', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('home-nav-investigation').click();
  await expect(page.getByTestId('investigation-section')).toBeVisible();
  await expect(page.getByTestId('begin-investigation')).toContainText('BEGIN INVESTIGATION');

  await page.getByTestId('begin-investigation').click();
  await expect(page.getByTestId('onboarding')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('onboarding-start').click();

  // 做一点调查，然后回首页：入口应变成继续调查
  await page.getByTestId('archive-item-priestley-1775').click();
  await page.getByTestId('extract-ev-priestley-candle-bright').click();
  await page.getByTestId('go-home').click();

  await expect(page.getByTestId('home-page')).toBeVisible();
  await page.getByTestId('home-nav-investigation').click();
  await expect(page.getByTestId('begin-investigation')).toContainText('CONTINUE INVESTIGATION');
  await expect(page.getByTestId('chapter-progress')).toContainText('1');
});

test.describe('首页：移动端', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('移动端导航折叠、内容单列、无横向溢出', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('home-hero')).toBeVisible();

    // 折叠菜单
    await page.getByTestId('home-nav-toggle').click();
    await expect(page.getByTestId('home-nav-unknown')).toBeVisible();
    await page.getByTestId('home-nav-unknown').click();
    await expect(page.getByTestId('specimens-section')).toBeVisible();
    await expect(page.getByTestId('specimen-card-specimen-001')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

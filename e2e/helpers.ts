import { expect, type Page } from '@playwright/test';

/** 从首页点击第一章入口进入游戏，并等待开场引导出现（首次访问）。 */
export async function enterGameFromHome(page: Page): Promise<void> {
  await expect(page.getByTestId('home-page')).toBeVisible();
  await page.getByTestId('begin-investigation').click();
  // HomePage 有 620ms 过渡层，然后挂载游戏工作区
  await expect(page.getByTestId('onboarding')).toBeVisible({ timeout: 20_000 });
}

/** 关掉开场引导（如果出现）。 */
export async function completeOnboarding(page: Page): Promise<void> {
  const onboarding = page.getByTestId('onboarding');
  if (await onboarding.isVisible().catch(() => false)) {
    await page.getByTestId('onboarding-start').click();
    await expect(onboarding).toBeHidden();
  }
}

/** 完整进入游戏：首页 → 过渡 → 开场引导 → 档案室。 */
export async function enterGame(page: Page): Promise<void> {
  await enterGameFromHome(page);
  await completeOnboarding(page);
  await expect(page.getByTestId('archive-room')).toBeVisible();
}

/** 从首页导航滚动到某个区域并等待其可见。 */
export async function goToHomeSection(page: Page, sectionId: string): Promise<void> {
  await page.getByTestId(`home-nav-${sectionId}`).click();
  await expect(page.locator(`#${sectionId}`)).toBeInViewport({ timeout: 10_000 });
}

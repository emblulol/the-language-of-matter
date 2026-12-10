/**
 * 首页 Header / Hero / Footer 测试（设计文档 §2.1 / §2.2 / §2.6 / §10.1）。
 *
 * 覆盖：
 * - 导航五项存在且 anchor 指向 HOME_SECTIONS 的 id，当前区域高亮、滚动后变毛玻璃。
 * - 移动端折叠菜单展开 / 收起、点击项后滚动到目标并收起、Escape 收起。
 * - Hero 标题 / 副标题 / 背景图 alt 与两个入口触发 onEnterUnknown。
 * - Footer 理念、项目链接、图片致谢（CC BY 4.0 许可链接）、版本与返回顶部。
 *
 * useScrolled / useScrollSpy 通过 mock homeHooks 控制（jsdom 没有 IntersectionObserver，
 * 真实实现会固定返回首项，无法验证高亮切换）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  HOME_IMAGE_CREDITS,
  HOME_IMAGES,
  HOME_SECTIONS,
  HOME_VERSION,
} from '../../data/home';

const hookState = vi.hoisted(() => ({ scrolled: false, active: 'hero' as string }));

vi.mock('../../lib/homeHooks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/homeHooks')>();
  return {
    ...actual,
    useScrolled: () => hookState.scrolled,
    useScrollSpy: () => hookState.active,
  };
});

import HomeHeader from './HomeHeader';
import HomeHero from './HomeHero';
import HomeFooter from './HomeFooter';

const REPO_URL = 'https://github.com/emblulol/the-language-of-matter';
const SITE_URL = 'https://emblulol.github.io/the-language-of-matter/';

/** Hero/Footer 滚动目标依赖页面上存在对应 id 的区域，测试里用占位 section 代替。 */
function headerAndSections() {
  return (
    <>
      <HomeHeader />
      {HOME_SECTIONS.map((section) => (
        <section key={section.id} id={section.id} />
      ))}
    </>
  );
}

let scrollIntoView: ReturnType<typeof vi.fn>;

beforeEach(() => {
  hookState.scrolled = false;
  hookState.active = 'hero';
  scrollIntoView = vi.fn();
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    value: scrollIntoView,
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('首页 Header 导航', () => {
  it('渲染五项导航，href 指向对应区域 id，并高亮当前区域', () => {
    const view = render(headerAndSections());

    expect(screen.getByTestId('home-header')).toBeInTheDocument();
    for (const section of HOME_SECTIONS) {
      const link = screen.getByTestId(`home-nav-${section.id}`);
      expect(link).toHaveAttribute('href', `#${section.id}`);
      expect(link).toHaveTextContent(section.label);
    }

    // 当前区域轻微强调（无 IntersectionObserver 时首项为 hero，mock 同理）
    expect(screen.getByTestId('home-nav-hero')).toHaveAttribute('aria-current', 'location');
    expect(screen.getByTestId('home-nav-timeline')).not.toHaveAttribute('aria-current');

    hookState.active = 'timeline';
    view.rerender(headerAndSections());

    const timeline = screen.getByTestId('home-nav-timeline');
    expect(timeline).toHaveAttribute('aria-current', 'location');
    expect(timeline).toHaveClass('home-header__link--active');
    expect(screen.getByTestId('home-nav-hero')).not.toHaveClass('home-header__link--active');
  });

  it('页面顶部透明、滚动后进入毛玻璃状态类', () => {
    const view = render(headerAndSections());

    expect(screen.getByTestId('home-header')).not.toHaveClass('home-header--scrolled');

    hookState.scrolled = true;
    view.rerender(headerAndSections());

    expect(screen.getByTestId('home-header')).toHaveClass('home-header--scrolled');
  });

  it('移动端折叠菜单：展开、点击导航项后收起并平滑滚动，Escape 也可收起', async () => {
    const user = userEvent.setup();
    render(headerAndSections());

    const toggle = screen.getByTestId('home-nav-toggle');
    const nav = document.getElementById('home-nav');
    expect(nav).not.toBeNull();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveTextContent('MENU');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveTextContent('CLOSE');
    expect(nav).toHaveClass('home-header__nav--open');

    await user.click(screen.getByTestId('home-nav-timeline'));

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(nav).not.toHaveClass('home-header__nav--open');
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    const target = scrollIntoView.mock.instances[0] as HTMLElement;
    expect(target.id).toBe('timeline');
    expect(scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: 'smooth', block: 'start' }),
    );

    // 折叠面板打开时按 Escape 收起
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('首页 Hero', () => {
  it('渲染标题、中文副标题与背景图，主按钮与滚动提示都进入 Unknown 区域', async () => {
    const user = userEvent.setup();
    const onEnterUnknown = vi.fn();
    render(<HomeHero onEnterUnknown={onEnterUnknown} />);

    expect(screen.getByTestId('home-hero')).toHaveAttribute('id', 'hero');
    const title = screen.getByTestId('hero-title');
    expect(title).toHaveTextContent('Before things had names.');
    expect(title).toHaveTextContent('在物质拥有名字之前，世界已经存在。');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Before things had names.');

    const image = screen.getByAltText(HOME_IMAGES.hero.alt);
    expect(image).toHaveAttribute('src', HOME_IMAGES.hero.src);
    expect(image).toHaveAttribute('loading', 'eager');
    expect(image).toHaveAttribute('decoding', 'async');

    const enter = screen.getByTestId('hero-enter');
    expect(enter).toHaveTextContent('ENTER THE UNKNOWN');
    await user.click(enter);
    expect(onEnterUnknown).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId('hero-scroll'));
    expect(onEnterUnknown).toHaveBeenCalledTimes(2);

    // 底部图片出处（creator / license）
    expect(screen.getByText(/CC BY 4\.0/)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(HOME_IMAGES.hero.creator.replace(/[()]/g, '\\$&')))).toBeInTheDocument();
  });
});

describe('首页 Footer', () => {
  it('渲染设计理念、项目介绍与仓库 / 线上地址', () => {
    render(<HomeFooter />);

    const footer = screen.getByTestId('home-footer');
    expect(footer).toHaveAttribute('id', 'about');
    expect(screen.getByText(/人类从观察物质开始/)).toBeInTheDocument();
    expect(screen.getByText(HOME_VERSION)).toBeInTheDocument();

    expect(screen.getByRole('link', { name: /github\.com\/emblulol\/the-language-of-matter/ })).toHaveAttribute(
      'href',
      REPO_URL,
    );
    expect(
      screen.getByRole('link', { name: /emblulol\.github\.io\/the-language-of-matter/ }),
    ).toHaveAttribute('href', SITE_URL);
  });

  it('逐条渲染图片致谢，CC BY 4.0 的图链接到 licenseUrl', () => {
    render(<HomeFooter />);

    const credits = screen.getByTestId('footer-credits');
    const items = within(credits).getAllByRole('listitem');
    expect(items).toHaveLength(HOME_IMAGE_CREDITS.length);

    for (const image of HOME_IMAGE_CREDITS) {
      expect(within(credits).getByText(image.title)).toBeInTheDocument();
      expect(within(credits).getAllByText(new RegExp(escapeRegExp(image.creator))).length).toBeGreaterThan(0);
    }

    const licensed = HOME_IMAGE_CREDITS.filter((image) => image.licenseUrl);
    expect(licensed.length).toBeGreaterThan(0);
    for (const image of licensed) {
      const link = within(credits).getByRole('link', { name: new RegExp(escapeRegExp(image.license)) });
      expect(link).toHaveAttribute('href', image.licenseUrl);
    }
  });

  it('返回顶部按钮平滑滚动到页面顶部', async () => {
    const user = userEvent.setup();
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    render(<HomeFooter />);

    const toTop = screen.getByTestId('footer-to-top');
    expect(toTop).toBeInTheDocument();

    await user.click(toTop);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });
});

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

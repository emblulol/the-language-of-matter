/**
 * 首页固定顶部导航（设计文档 §2.1 / §9.2 / §10.1）。
 *
 * 行为：
 * - 页面顶部时背景透明，滚动超过阈值后变为半透明深色毛玻璃（useScrolled）。
 * - 当前浏览区域对应导航项轻微强调（useScrollSpy）。
 * - 点击 / 键盘激活导航项平滑滚动到对应区域（useScrollToSection，尊重 reduce-motion）。
 * - <900px 收成一个 MONO 风格折叠按钮 + 折叠面板（不是全屏弹窗），
 *   点击项后收起并滚动；Escape 收起。
 */
import { useCallback, useEffect, useState } from 'react';
import { HOME_SECTIONS } from '../../data/home';
import { useScrollSpy, useScrolled, useScrollToSection } from '../../lib/homeHooks';
import './home-chrome.css';

/** 固定引用，避免每次渲染重建数组导致 scrollspy 反复 observe。 */
const SECTION_IDS = HOME_SECTIONS.map((section) => section.id);

export function HomeHeader() {
  const scrolled = useScrolled(48);
  const active = useScrollSpy(SECTION_IDS);
  const scrollToSection = useScrollToSection();
  const [menuOpen, setMenuOpen] = useState(false);

  const goTo = useCallback(
    (id: string) => {
      scrollToSection(id);
      setMenuOpen(false);
    },
    [scrollToSection],
  );

  /* 折叠面板打开时支持 Escape 收起（键盘可达） */
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <header
      className={`home-header${scrolled ? ' home-header--scrolled' : ''}`}
      data-testid="home-header"
    >
      <div className="home-container home-header__inner">
        <a
          className="home-header__brand"
          href="#hero"
          aria-label="物质的语言 · 返回顶部"
          onClick={(event) => {
            event.preventDefault();
            goTo('hero');
          }}
        >
          <span className="home-header__brand-cn">物质的语言</span>
          <span className="home-header__brand-en" aria-hidden="true">
            THE LANGUAGE OF MATTER
          </span>
        </a>

        <button
          type="button"
          className="home-header__toggle"
          data-testid="home-nav-toggle"
          aria-expanded={menuOpen}
          aria-controls="home-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? 'CLOSE' : 'MENU'}
        </button>

        <nav
          id="home-nav"
          className={`home-header__nav${menuOpen ? ' home-header__nav--open' : ''}`}
          aria-label="首页导航"
        >
          <ul className="home-header__list">
            {HOME_SECTIONS.map((section) => {
              const isActive = active === section.id;
              return (
                <li key={section.id}>
                  <a
                    className={`home-header__link${isActive ? ' home-header__link--active' : ''}`}
                    data-testid={`home-nav-${section.id}`}
                    href={`#${section.id}`}
                    aria-current={isActive ? 'location' : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      goTo(section.id);
                    }}
                  >
                    {section.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}

export default HomeHeader;

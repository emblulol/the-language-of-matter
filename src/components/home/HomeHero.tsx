/**
 * 首页 Hero：世界先于我们的理解而存在（设计文档 §2.2 / §9.2）。
 *
 * - 首屏铺满（min-height:100svh），背景为 1760 年巴黎化学实验室版画。
 * - 主标题 / 中文副标题 / 主按钮 / 次级滚动提示。
 * - 首次进入只做一次轻微显现（标题 700ms、背景 1200ms），减少动态时关闭。
 */
import { HOME_IMAGES, HOME_SECTIONS } from '../../data/home';
import './home-chrome.css';

export interface HomeHeroProps {
  /** 进入「未知物质」区域（由 HomePage 负责实际滚动） */
  onEnterUnknown: () => void;
}

const heroImage = HOME_IMAGES.hero;
const section = HOME_SECTIONS[0];

export function HomeHero({ onEnterUnknown }: HomeHeroProps) {
  return (
    <section
      id="hero"
      className="home-hero"
      data-testid="home-hero"
      aria-labelledby="hero-heading"
    >
      <div className="home-hero__media">
        <img
          className="home-hero__image"
          src={heroImage.src}
          alt={heroImage.alt}
          loading="eager"
          decoding="async"
        />
      </div>
      <div className="home-hero__veil" aria-hidden="true" />

      <div className="home-hero__inner">
        <p className="home-eyebrow home-hero__eyebrow">{section.label}</p>
        {/* hero-title 同时承载英文主标题与中文副标题（e2e 契约） */}
        <div className="home-hero__headings" data-testid="hero-title">
          <h1 id="hero-heading" className="home-display home-hero__title">
            Before things had names.
          </h1>
          <p className="home-hero__subtitle">在物质拥有名字之前，世界已经存在。</p>
        </div>

        <div className="home-hero__actions">
          <button
            type="button"
            className="home-btn home-btn--primary"
            data-testid="hero-enter"
            onClick={onEnterUnknown}
          >
            ENTER THE UNKNOWN
          </button>
          <button
            type="button"
            className="home-hero__scroll"
            data-testid="hero-scroll"
            onClick={onEnterUnknown}
          >
            <span>SCROLL TO EXPLORE</span>
            <span className="home-hero__scroll-arrow" aria-hidden="true">
              ↓
            </span>
          </button>
        </div>

        <p className="home-hero__credit">
          {heroImage.title} · {heroImage.creator} · {heroImage.license}
        </p>
      </div>
    </section>
  );
}

export default HomeHero;

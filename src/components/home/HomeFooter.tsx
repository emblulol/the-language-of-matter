/**
 * 首页页脚：收束叙事（设计文档 §2.6 / §9.6 / §10.5）。
 *
 * 包含：游戏名（中英）、设计理念、项目介绍（第一章 Demo / 技术栈 / 仓库与线上地址）、
 * 图片致谢（逐条 title / creator / institution / license，CC BY 4.0 可点 licenseUrl）、
 * 版本信息与返回顶部按钮。
 */
import { HOME_IMAGE_CREDITS, HOME_VERSION } from '../../data/home';
import { usePrefersReducedMotion } from '../../lib/homeHooks';
import './home-chrome.css';

const REPO_URL = 'https://github.com/emblulol/the-language-of-matter';
const SITE_URL = 'https://emblulol.github.io/the-language-of-matter/';

export function HomeFooter() {
  const reducedMotion = usePrefersReducedMotion();

  const backToTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <footer id="about" className="home-section home-footer" data-testid="home-footer">
      <div className="home-container home-footer__inner">
        <div>
          <p className="home-eyebrow">ABOUT / 关于</p>
          <h2 className="home-h2 home-footer__title">
            物质的语言
            <span className="home-footer__en">THE LANGUAGE OF MATTER</span>
          </h2>
        </div>

        <div className="home-footer__cols">
          <section aria-labelledby="footer-principle-title">
            <h3 id="footer-principle-title" className="home-footer__h3">
              设计理念 / DESIGN PRINCIPLE
            </h3>
            <p className="home-lead home-footer__philosophy">
              人类从观察物质开始：看见颜色、重量与变化，提出问题，建立概念，最终创造出描述自然世界的语言。
            </p>
            <p className="home-lead home-footer__philosophy">
              这款游戏不提供答案，而是重建认识的过程——让你回到那些名字尚未出现、结论尚未写下的时刻，亲手完成观察、怀疑与命名。
            </p>
            <p className="home-lead home-footer__philosophy">
              每一次实验、每一份档案、每一个尚未解决的问题，都属于这门语言逐渐成形的历史。
            </p>
          </section>

          <section className="home-footer__project" aria-labelledby="footer-project-title">
            <h3 id="footer-project-title" className="home-footer__h3">
              项目 / THE PROJECT
            </h3>
            <p>
              第一章 Demo《失踪的空气》：以 18 世纪气体化学为背景，档案室、证据提取、调查墙与假设日志共同构成一次可重玩的非线性调查。
            </p>
            <p className="home-mono home-dim home-footer__stack">
              技术栈：React 18 · TypeScript · Vite · Zustand · React Flow
            </p>
            <div className="home-footer__project-links">
              <a
                className="home-link"
                href={REPO_URL}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={`GitHub 仓库：${REPO_URL}`}
              >
                GitHub 仓库 ↗
              </a>
              <a
                className="home-link"
                href={SITE_URL}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={`线上版本：${SITE_URL}`}
              >
                线上版本 ↗
              </a>
            </div>
          </section>
        </div>

        <section aria-labelledby="footer-credits-title">
          <h3 id="footer-credits-title" className="home-footer__h3">
            图片来源 / IMAGE CREDITS
          </h3>
          <ul className="home-footer__credits" data-testid="footer-credits">
            {HOME_IMAGE_CREDITS.map((image) => (
              <li key={image.id} className="home-footer__credit">
                <span className="home-footer__credit-title">{image.title}</span>
                <span className="home-footer__credit-meta">
                  {image.creator} · {image.institution} · {image.license}
                </span>
                {image.licenseUrl ? (
                  <a
                    className="home-footer__license-link"
                    href={image.licenseUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {image.license} · 查看许可 ↗
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <div className="home-footer__bottom">
          <p className="home-footer__version">{HOME_VERSION}</p>
          <button
            type="button"
            className="home-btn home-btn--ghost home-footer__to-top"
            data-testid="footer-to-top"
            onClick={backToTop}
          >
            返回顶部 ↑
          </button>
        </div>
      </div>
    </footer>
  );
}

export default HomeFooter;

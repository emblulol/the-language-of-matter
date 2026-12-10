/**
 * 游戏首页（设计文档《主页面改版设计方案与交互流程 V1.1》）。
 *
 * 职责：建立世界观 → 激发好奇 → 交代历史纵深 → 引导进入第一章。
 * 首页只负责让玩家产生问题，真正解决问题的是游戏内部的档案室与调查墙。
 */
import { Suspense, lazy, useCallback, useState } from 'react';
import HomeHeader from './HomeHeader';
import HomeHero from './HomeHero';
import HomeFooter from './HomeFooter';
import type { HomeProgress } from './FeaturedInvestigation';
import HomeTransition from './HomeTransition';
import { usePrefersReducedMotion, useScrolled } from '../../lib/homeHooks';
import '../../styles/home.css';

const SpecimensSection = lazy(() => import('./SpecimensSection'));
const TimelineSection = lazy(() => import('./TimelineSection'));
const FeaturedInvestigation = lazy(() => import('./FeaturedInvestigation'));

export interface HomePageProps {
  /** 进入游戏；可指定要打开的档案 */
  onEnterGame: (options?: { archiveId?: string }) => void;
  progress: HomeProgress;
}

const sectionFallback = <div className="home-section home-container" aria-hidden="true" />;

export function HomePage({ onEnterGame, progress }: HomePageProps) {
  const [transitioning, setTransitioning] = useState(false);
  const scrolled = useScrolled(64);
  const reducedMotion = usePrefersReducedMotion();

  const scrollTo = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  }, []);

  const beginInvestigation = useCallback(() => {
    if (transitioning) return;
    if (reducedMotion) {
      onEnterGame();
      return;
    }
    setTransitioning(true);
    window.setTimeout(() => onEnterGame(), 620);
  }, [onEnterGame, reducedMotion, transitioning]);

  const openArchive = useCallback(
    (archiveId: string) => {
      onEnterGame({ archiveId });
    },
    [onEnterGame],
  );

  return (
    <div className="home" data-testid="home-page">
      <a className="home-skip-link" href="#unknown">
        跳到未知物质
      </a>

      <HomeHeader />

      <main id="home-main">
        <HomeHero onEnterUnknown={() => scrollTo('unknown')} />

        <Suspense fallback={sectionFallback}>
          <SpecimensSection onOpenArchive={openArchive} />
        </Suspense>

        <Suspense fallback={sectionFallback}>
          <TimelineSection onEnterChapter={beginInvestigation} />
        </Suspense>

        <Suspense fallback={sectionFallback}>
          <FeaturedInvestigation onBegin={beginInvestigation} progress={progress} />
        </Suspense>
      </main>

      <HomeFooter />

      {scrolled && (
        <button
          type="button"
          className="home-to-top"
          aria-label="返回顶部"
          onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })}
        >
          ↑
        </button>
      )}

      {transitioning && <HomeTransition />}
    </div>
  );
}

export default HomePage;

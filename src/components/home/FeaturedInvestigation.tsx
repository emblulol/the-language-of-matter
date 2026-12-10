/**
 * 第一章入口（Featured Investigation）—— 首页的高潮，但要克制。
 *
 * 职责：把「失踪的空气」这一章呈现为可进入的调查入口。
 * 存档进度由 App → HomePage 以 props 传入（只读），组件不读也不写 store，
 * 因此绝不会新建或覆盖玩家真正的游戏存档（设计文档 §12）。
 * 真正的「首页 → 游戏」过渡由 HomePage 的 HomeTransition 负责，
 * 这里只负责点按后的短暂反馈状态（设计文档 §9.5 / §10.4）。
 */
import { useCallback, useState } from 'react';
import { CHAPTER_PREVIEW } from '../../data/home';
import { content } from '../../data';
import { useReveal } from '../../lib/homeHooks';
import './chapter.css';

/** 首页展示所需的存档摘要 —— 由 App 计算后传入，首页只读。 */
export interface HomeProgress {
  hasProgress: boolean;
  readCount: number;
  extractedCount: number;
  hypothesisCount: number;
  boardCount: number;
}

export interface FeaturedInvestigationProps {
  onBegin: () => void;
  progress: HomeProgress;
}

/** 规模数字一律从内容数据取，避免首页与游戏内容脱节。 */
const archiveTotal = content.archives.length;
const evidenceTotal = content.evidence.length;
const questionClusters = content.chapter.questionClusters;

export function FeaturedInvestigation({ onBegin, progress }: FeaturedInvestigationProps) {
  const [opening, setOpening] = useState(false);
  const { ref, visible } = useReveal<HTMLDivElement>({ threshold: 0.12 });
  const { image } = CHAPTER_PREVIEW;

  const begin = useCallback(() => {
    if (opening) return;
    // 先进入「正在打开」状态，让按钮立刻有反馈；跳转由 HomePage 处理。
    setOpening(true);
    onBegin();
  }, [onBegin, opening]);

  const label = opening
    ? 'OPENING DOSSIER…'
    : progress.hasProgress
      ? 'CONTINUE INVESTIGATION'
      : 'BEGIN INVESTIGATION';

  return (
    <section
      id="investigation"
      className="home-section chapter"
      data-testid="investigation-section"
      aria-labelledby="chapter-heading"
    >
      <div className="home-container">
        <div
          ref={ref}
          className={`chapter__reveal home-reveal${visible ? ' home-reveal--visible' : ''}`}
        >
          <div className="chapter__card">
            <div className="chapter__body">
              <p className="chapter__number home-mono">{CHAPTER_PREVIEW.number}</p>

              <h2 id="chapter-heading" className="chapter__heading">
                <span className="chapter__english">{CHAPTER_PREVIEW.englishTitle}</span>
                <span className="chapter__title">{CHAPTER_PREVIEW.title}</span>
              </h2>
              <p className="chapter__subtitle home-mono">{CHAPTER_PREVIEW.subtitle}</p>

              <div className="chapter__lines">
                {CHAPTER_PREVIEW.lines.map((line) => (
                  <p key={line} className="chapter__line">
                    {line}
                  </p>
                ))}
              </div>

              <div className="chapter__questions-block">
                <p className="chapter__label home-mono">CORE QUESTIONS · 核心问题</p>
                <ol className="chapter__questions" data-testid="chapter-questions">
                  {questionClusters.map((cluster, index) => (
                    <li key={cluster.id} className="chapter__question">
                      <span className="chapter__question-index home-mono" aria-hidden="true">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="chapter__question-title">{cluster.title}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="chapter__cta">
                <div className="chapter__progress" data-testid="chapter-progress">
                  {progress.hasProgress && (
                    <p className="chapter__resume">
                      已有调查记录：已读 {progress.readCount} 份档案 · 已提取{' '}
                      {progress.extractedCount} 条证据 · {progress.hypothesisCount} 个假设
                    </p>
                  )}
                  <p className="chapter__scale">
                    本章共 {archiveTotal} 份档案 · {evidenceTotal} 条证据
                  </p>
                </div>

                <button
                  type="button"
                  className="home-btn home-btn--primary chapter__begin"
                  data-testid="begin-investigation"
                  onClick={begin}
                  disabled={opening}
                  aria-busy={opening || undefined}
                >
                  {label}
                  {!opening && (
                    <span className="chapter__begin-arrow" aria-hidden="true">
                      →
                    </span>
                  )}
                </button>
              </div>

              <p className="chapter__status" role="status" aria-live="polite">
                {opening ? '正在打开第一章档案……' : ''}
              </p>
            </div>

            <figure className="chapter__media">
              <div className="home-figure home-figure--paper chapter__figure">
                <div className="chapter__plate">
                  <img src={image.src} alt={image.alt} loading="lazy" decoding="async" />
                </div>
                <figcaption className="home-caption chapter__caption">
                  {image.title} · {image.creator} · {image.license}
                </figcaption>
              </div>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}

export default FeaturedInvestigation;

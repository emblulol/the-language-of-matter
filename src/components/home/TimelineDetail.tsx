/**
 * 历史阶段档案卡：时间线节点展开后的详情（设计文档 §9.4 / §10.3）。
 *
 * 像从档案柜里抽出一张卡片：年代与编号、历史图像与出处、当时的简短介绍、
 * 长文说明、相关人物，以及——如果该时期已有章节——进入调查的入口。
 * 当前只有 18 世纪关联第一章；其余阶段只说明「尚未开放」，不虚构入口。
 */
import type { TimelineStage } from '../../data/home';

export interface TimelineDetailProps {
  stage: TimelineStage;
  /** 阶段在时间线中的位置（0 起），用于档案编号 */
  index: number;
  total: number;
  onClose: () => void;
  onEnterChapter: () => void;
  /** 系统开启减少动态时跳过展开动画 */
  reducedMotion?: boolean;
}

const pad = (value: number): string => String(value).padStart(2, '0');

export function TimelineDetail({
  stage,
  index,
  total,
  onClose,
  onEnterChapter,
  reducedMotion = false,
}: TimelineDetailProps) {
  const chapterOpen = Boolean(stage.chapterId);

  const detailClass = [
    'home-timeline-detail',
    reducedMotion ? 'home-timeline-detail--instant' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      id="timeline-detail"
      className={detailClass}
      data-testid="timeline-detail"
      aria-labelledby="timeline-detail-title"
    >
      <header className="home-timeline-detail__bar">
        <p className="home-timeline-detail__file">
          FILE {pad(index + 1)} / {pad(total)}
          <span className="home-timeline-detail__bar-sep" aria-hidden="true">
            ·
          </span>
          {stage.years}
        </p>
        <button
          type="button"
          className="home-timeline-detail__close"
          data-testid="timeline-detail-close"
          onClick={onClose}
          aria-label={`收起「${stage.title}」档案`}
        >
          收起档案 <span aria-hidden="true">✕</span>
        </button>
      </header>

      <div className="home-timeline-detail__grid">
        <div className="home-timeline-detail__media">
          <figure className="home-figure home-figure--paper home-timeline-detail__figure">
            <img
              src={stage.image.src}
              alt={stage.image.alt}
              loading="lazy"
              decoding="async"
            />
          </figure>
          <p className="home-caption home-timeline-detail__caption">
            {stage.image.title} · {stage.image.creator} · {stage.image.institution} ·{' '}
            {stage.image.license}
          </p>
        </div>

        <div className="home-timeline-detail__body">
          <p className="home-timeline-detail__era">
            <span className="home-timeline-detail__label">{stage.label}</span>
            <span>{stage.years}</span>
          </p>
          <h3 id="timeline-detail-title" className="home-timeline-detail__title">
            {stage.title}
          </h3>
          <p className="home-timeline-detail__question">「{stage.coreQuestion}」</p>
          <p className="home-timeline-detail__summary">{stage.summary}</p>
          <p className="home-timeline-detail__text">{stage.detail}</p>

          <div className="home-timeline-detail__people">
            <span className="home-timeline-detail__people-label">相关人物</span>
            <ul className="home-timeline-detail__chips" aria-label="这一时期的代表人物">
              {stage.people.map((person) => (
                <li key={person} className="home-timeline-person">
                  {person}
                </li>
              ))}
            </ul>
          </div>

          <div className="home-timeline-detail__actions">
            {chapterOpen ? (
              <button
                type="button"
                className="home-btn home-btn--primary"
                data-testid="timeline-enter-chapter"
                onClick={onEnterChapter}
              >
                进入第一章调查
              </button>
            ) : (
              <button
                type="button"
                className="home-btn"
                data-testid="timeline-enter-chapter"
                disabled
                aria-disabled="true"
              >
                这一时期的调查章节尚未开放
              </button>
            )}
            <span className="home-timeline-detail__action-hint">
              {chapterOpen ? 'CHAPTER 01 · THE MISSING AIR' : 'FUTURE CHAPTER · 尚未开放'}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export default TimelineDetail;

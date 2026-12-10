/**
 * 历史旅程：知识的历史（设计文档 §2.4 / §9.4 / §10.3）。
 *
 * 这一段不罗列「谁在什么时候发现了什么」，而是让玩家看到同一个问题
 * ——「物质是什么？」——在每个时代如何被重新回答：
 * 四元素 → 炼金术与转化 → 怀疑与实验 → 空气被拆开 → 原子与周期律 → 原子内部。
 *
 * 交互：桌面为横向时间轴（6 个节点沿一条细线排列），<900px 变为纵向；
 * 点击 / Enter / Space 展开阶段档案卡（内联在时间线下方），并把该阶段写入
 * store.seenStages。动画克制，只做滚动显现与详情展开，全程尊重 prefers-reduced-motion。
 */
import { useCallback, useState } from 'react';
import { TIMELINE_STAGES } from '../../data/home';
import type { TimelineStage } from '../../data/home';
import { usePrefersReducedMotion, useReveal } from '../../lib/homeHooks';
import { useGameStore } from '../../store/gameStore';
import TimelineDetail from './TimelineDetail';
import './timeline.css';

export interface TimelineSectionProps {
  onEnterChapter: () => void;
}

/** 强调「认识如何改变」，而不是年代知识清单 */
const LEAD =
  '不是发现清单，而是一连串对「物质是什么」的重新回答。每个时代都以为自己的解释已经足够，然后被下一个时代改写。';

interface TimelineStageNodeProps {
  stage: TimelineStage;
  index: number;
  active: boolean;
  onSelect: (stageId: string) => void;
}

/**
 * 单个时间节点。独立组件以便每个节点各自做滚动显现（useReveal 不能在循环里调用）。
 * 使用原生 <button>：天然可聚焦，并保留 Enter / Space 的可访问语义。
 */
function TimelineStageNode({ stage, index, active, onSelect }: TimelineStageNodeProps) {
  const { ref, visible } = useReveal<HTMLLIElement>();
  const delay = (index % 3) + 1;

  const itemClass = [
    'home-timeline__item',
    'home-reveal',
    `home-reveal--delay-${delay}`,
    visible ? 'home-reveal--visible' : '',
    active ? 'home-timeline__item--active' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <li ref={ref} className={itemClass}>
      <button
        type="button"
        className="home-timeline__node"
        data-testid={`timeline-stage-${stage.id}`}
        aria-expanded={active}
        aria-controls={active ? 'timeline-detail' : undefined}
        onClick={() => onSelect(stage.id)}
        onKeyDown={(event) => {
          // 显式处理，保证 Enter / Space 在任何测试与环境中都能打开详情
          if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
            event.preventDefault();
            onSelect(stage.id);
          }
        }}
      >
        <span className="home-timeline__years">{stage.years}</span>
        <span className="home-timeline__label">{stage.label}</span>
        <span className="home-timeline__title">{stage.title}</span>
        <span className="home-timeline__question">{stage.coreQuestion}</span>
      </button>
    </li>
  );
}

export function TimelineSection({ onEnterChapter }: TimelineSectionProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const markStageSeen = useGameStore((state) => state.markStageSeen);
  const reducedMotion = usePrefersReducedMotion();
  const headReveal = useReveal<HTMLDivElement>();

  const headingClass = [
    'home-timeline__head',
    'home-reveal',
    headReveal.visible ? 'home-reveal--visible' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const handleSelect = useCallback(
    (stageId: string) => {
      setActiveId((current) => (current === stageId ? null : stageId));
      // 首页浏览状态不覆盖游戏进度：只记录「看过」，不推进调查
      markStageSeen(stageId);
    },
    [markStageSeen],
  );

  const handleClose = useCallback(() => setActiveId(null), []);

  const activeIndex = activeId
    ? TIMELINE_STAGES.findIndex((stage) => stage.id === activeId)
    : -1;
  const activeStage = activeIndex >= 0 ? TIMELINE_STAGES[activeIndex] : null;

  return (
    <section
      id="timeline"
      className="home-section home-timeline"
      data-testid="timeline-section"
    >
      <div className="home-container">
        <div ref={headReveal.ref} className={headingClass}>
          <div className="home-timeline__intro">
            <p className="home-eyebrow">TIMELINE</p>
            <h2 className="home-h2">知识的历史</h2>
            <p className="home-lead">{LEAD}</p>
          </div>
          <p className="home-timeline__hint">点击节点展开档案</p>
        </div>

        <ol className="home-timeline__track" aria-label="物质思想史阶段">
          {TIMELINE_STAGES.map((stage, index) => (
            <TimelineStageNode
              key={stage.id}
              stage={stage}
              index={index}
              active={stage.id === activeId}
              onSelect={handleSelect}
            />
          ))}
        </ol>

        {activeStage ? (
          <TimelineDetail
            stage={activeStage}
            index={activeIndex}
            total={TIMELINE_STAGES.length}
            onClose={handleClose}
            onEnterChapter={onEnterChapter}
            reducedMotion={reducedMotion}
          />
        ) : (
          <p className="home-timeline__prompt">选择一个阶段，展开那个时代的档案卡。</p>
        )}
      </div>
    </section>
  );
}

export default TimelineSection;

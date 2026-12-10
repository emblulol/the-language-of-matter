import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import TimelineSection from './TimelineSection';
import { TIMELINE_STAGES } from '../../data/home';
import { useGameStore } from '../../store/gameStore';

function renderTimeline() {
  const onEnterChapter = vi.fn();
  render(<TimelineSection onEnterChapter={onEnterChapter} />);
  return { onEnterChapter };
}

beforeEach(() => {
  localStorage.clear();
  useGameStore.getState().resetGame();
});

describe('历史旅程时间线', () => {
  it('渲染时间线区域与六个历史阶段节点', () => {
    renderTimeline();

    expect(screen.getByTestId('timeline-section')).toBeInTheDocument();
    expect(TIMELINE_STAGES).toHaveLength(6);

    for (const stage of TIMELINE_STAGES) {
      const node = screen.getByTestId(`timeline-stage-${stage.id}`);
      expect(node).toBeInTheDocument();
      expect(node.tagName).toBe('BUTTON');
      // 节点同时显示年代、阶段名、标题与当时的核心问题
      expect(node).toHaveTextContent(stage.years);
      expect(node).toHaveTextContent(stage.label);
      expect(node).toHaveTextContent(stage.title);
      expect(node).toHaveTextContent(stage.coreQuestion);
    }

    // 默认不展开档案，只显示提示
    expect(screen.queryByTestId('timeline-detail')).not.toBeInTheDocument();
    expect(screen.getByText(/选择一个阶段/)).toBeInTheDocument();
  });

  it('点击阶段展开档案卡，显示标题、摘要、核心问题、人物与图片来源', () => {
    renderTimeline();

    const ancient = TIMELINE_STAGES[0];
    fireEvent.click(screen.getByTestId(`timeline-stage-${ancient.id}`));

    const detail = screen.getByTestId('timeline-detail');
    expect(detail).toHaveTextContent(ancient.title);
    expect(within(detail).getByText(ancient.summary)).toBeInTheDocument();
    expect(detail).toHaveTextContent(ancient.coreQuestion);
    expect(detail).toHaveTextContent(ancient.detail);
    for (const person of ancient.people) {
      expect(within(detail).getByText(person)).toBeInTheDocument();
    }

    // 图片来自 stage.image，懒加载并带出处说明
    const image = within(detail).getByAltText(ancient.image.alt);
    expect(image).toHaveAttribute('src', ancient.image.src);
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('decoding', 'async');
    expect(detail).toHaveTextContent(ancient.image.title);

    // 节点进入激活态
    expect(screen.getByTestId(`timeline-stage-${ancient.id}`)).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    // 关闭按钮收起档案卡
    fireEvent.click(screen.getByTestId('timeline-detail-close'));
    expect(screen.queryByTestId('timeline-detail')).not.toBeInTheDocument();
  });

  it('18 世纪阶段提供进入第一章的入口，点击后调用 onEnterChapter', () => {
    const { onEnterChapter } = renderTimeline();

    fireEvent.click(screen.getByTestId('timeline-stage-eighteenth'));

    const detail = screen.getByTestId('timeline-detail');
    expect(detail).toHaveTextContent('空气被拆开');
    const enterChapter = within(detail).getByTestId('timeline-enter-chapter');
    expect(enterChapter).toBeEnabled();
    expect(enterChapter).toHaveTextContent('进入第一章调查');

    fireEvent.click(enterChapter);
    expect(onEnterChapter).toHaveBeenCalledTimes(1);
  });

  it('没有对应章节的阶段显示禁用提示', () => {
    renderTimeline();

    fireEvent.click(screen.getByTestId('timeline-stage-nineteenth'));

    const detail = screen.getByTestId('timeline-detail');
    const unavailable = within(detail).getByTestId('timeline-enter-chapter');
    expect(unavailable).toBeDisabled();
    expect(unavailable).toHaveTextContent('这一时期的调查章节尚未开放');
    expect(detail).toHaveTextContent('尚未开放');
  });

  it('展开阶段会写入 store 的 seenStages，且切换阶段时更新档案内容', () => {
    renderTimeline();

    fireEvent.click(screen.getByTestId('timeline-stage-ancient'));
    expect(useGameStore.getState().seenStages).toContain('ancient');
    expect(screen.getByTestId('timeline-detail')).toHaveTextContent('万物由什么构成');

    // 切换到 18 世纪：档案卡内容整体替换，而不是叠加
    fireEvent.click(screen.getByTestId('timeline-stage-eighteenth'));
    const detail = screen.getByTestId('timeline-detail');
    expect(detail).toHaveTextContent('空气被拆开');
    expect(detail).not.toHaveTextContent('万物由什么构成');

    expect(useGameStore.getState().seenStages).toEqual(['ancient', 'eighteenth']);
    expect(within(detail).getByTestId('timeline-enter-chapter')).toBeEnabled();
  });

  it('键盘 Enter / Space 可以展开阶段', () => {
    renderTimeline();

    const node = screen.getByTestId('timeline-stage-twentieth');
    fireEvent.keyDown(node, { key: 'Enter' });
    expect(screen.getByTestId('timeline-detail')).toHaveTextContent('原子的内部世界');

    fireEvent.click(screen.getByTestId('timeline-detail-close'));
    expect(screen.queryByTestId('timeline-detail')).not.toBeInTheDocument();

    fireEvent.keyDown(node, { key: ' ' });
    expect(screen.getByTestId('timeline-detail')).toHaveTextContent('原子的内部世界');
  });
});
